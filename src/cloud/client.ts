/**
 * Supabase 클라이언트 - CodeCaseDB v2.0
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type {
  CaseGroup,
  CaseVariant,
  Resolution,
  Device,
  Environment,
  SearchCasesInput,
  SearchCasesOutput,
  ReportResolutionInput,
  ReportResolutionOutput,
  VoteInput,
  VoteOutput,
  SearchResultVariant,
} from '../types/index.js';
import { hashSignature, hashEnvironment } from '../utils/hash.js';
import { rankVariants, generateMatchReason } from './ranking.js';

/**
 * 클라이언트 설정
 */
export interface CloudClientConfig {
  supabaseUrl: string;
  supabaseKey: string;
  deviceId: string;
}

/**
 * 클라우드 클라이언트 인터페이스
 */
export interface CloudClient {
  searchCases(input: SearchCasesInput): Promise<SearchCasesOutput>;
  reportResolution(input: ReportResolutionInput): Promise<ReportResolutionOutput>;
  vote(input: VoteInput): Promise<VoteOutput>;
  registerDevice(): Promise<Device>;
  getDeviceStats(): Promise<{ contributions: number; helpful: number }>;
}

/**
 * 클라우드 클라이언트 생성
 */
export function createCloudClient(config: CloudClientConfig): CloudClient {
  const supabase: SupabaseClient = createClient(config.supabaseUrl, config.supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const deviceId = config.deviceId;

  return {
    /**
     * 케이스 검색
     */
    async searchCases(input: SearchCasesInput): Promise<SearchCasesOutput> {
      const signatureHash = input.error_signature
        ? hashSignature(input.error_signature)
        : null;

      // 1. 정확한 시그니처 해시로 검색
      if (signatureHash) {
        const { data: exactMatch } = await supabase
          .from('case_groups')
          .select('*')
          .eq('error_signature_hash', signatureHash)
          .single();

        if (exactMatch) {
          const variants = await getVariantsForGroup(supabase, exactMatch.id, input.environment);
          return formatSearchOutput(exactMatch, variants, input.environment);
        }
      }

      // 2. 언어/프레임워크로 필터링된 그룹 검색
      let query = supabase
        .from('case_groups')
        .select('*')
        .eq('language', input.environment.language.toLowerCase());

      if (input.environment.framework) {
        query = query.eq('framework', input.environment.framework.toLowerCase());
      }

      const { data: groups } = await query.order('total_reports', { ascending: false }).limit(20);

      if (!groups || groups.length === 0) {
        return { group: null, variants: [] };
      }

      // 3. 첫 번째 매칭 그룹의 변형 가져오기
      const bestGroup = groups[0];
      const variants = await getVariantsForGroup(supabase, bestGroup.id, input.environment);

      return formatSearchOutput(bestGroup, variants, input.environment);
    },

    /**
     * 해결책 보고
     */
    async reportResolution(input: ReportResolutionInput): Promise<ReportResolutionOutput> {
      const signatureHash = hashSignature(input.error_signature);
      const envHash = hashEnvironment(input.environment);

      // 1. 디바이스 등록/업데이트
      await supabase
        .from('devices')
        .upsert(
          { id: deviceId, last_seen_at: new Date().toISOString() },
          { onConflict: 'id' }
        );

      // 2. 그룹 찾기 또는 생성
      let { data: group } = await supabase
        .from('case_groups')
        .select('id')
        .eq('error_signature_hash', signatureHash)
        .single();

      let isNewCase = false;

      if (!group) {
        const { data: newGroup, error } = await supabase
          .from('case_groups')
          .insert({
            error_signature: input.error_signature,
            error_signature_hash: signatureHash,
            language: input.environment.language.toLowerCase(),
            framework: input.environment.framework?.toLowerCase(),
          })
          .select('id')
          .single();

        if (error) throw new Error(`Failed to create group: ${error.message}`);
        group = newGroup;
        isNewCase = true;
      }

      // 3. 변형 찾기 또는 생성
      let { data: variant } = await supabase
        .from('case_variants')
        .select('id')
        .eq('group_id', group.id)
        .eq('environment_hash', envHash)
        .single();

      if (!variant) {
        const { data: newVariant, error } = await supabase
          .from('case_variants')
          .insert({
            group_id: group.id,
            environment: input.environment,
            environment_hash: envHash,
            cause: input.cause,
            solution: input.solution,
            conditions: input.conditions?.map((c) => ({ condition: c, frequency: 1 })),
          })
          .select('id')
          .single();

        if (error) throw new Error(`Failed to create variant: ${error.message}`);
        variant = newVariant;
      }

      // 4. Resolution 저장
      const { data: resolution, error: resError } = await supabase
        .from('resolutions')
        .insert({
          group_id: group.id,
          variant_id: variant.id,
          device_id: deviceId,
          error_message: input.error_message,
          error_signature: input.error_signature,
          stack_trace: input.stack_trace,
          environment: input.environment,
          cause: input.cause,
          solution: input.solution,
          conditions: input.conditions,
          what_was_tried: input.what_was_tried,
          solved: input.solved,
          time_spent: input.time_spent,
          used_variant_id: input.used_variant_id,
        })
        .select('id')
        .single();

      if (resError) throw new Error(`Failed to create resolution: ${resError.message}`);

      // 5. 통계 업데이트
      if (input.solved) {
        await supabase.rpc('increment_variant_stats', {
          p_variant_id: variant.id,
          p_report_count: 1,
          p_resolved_count: 1,
        });
      }

      // 6. 기존 변형 사용 시 success_count 증가
      if (input.used_variant_id && input.solved) {
        await supabase.rpc('increment_variant_success', {
          p_variant_id: input.used_variant_id,
        });
      }

      // 7. 디바이스 기여도 업데이트
      await supabase.rpc('increment_device_contributions', { p_device_id: deviceId });

      return {
        success: true,
        resolution_id: resolution.id,
        group_id: group.id,
        variant_id: variant.id,
        is_new_group: isNewCase,
        is_new_variant: !variant || isNewCase,
      };
    },

    /**
     * 투표
     */
    async vote(input: VoteInput): Promise<VoteOutput> {
      // report는 별도 처리 (신고)
      if (input.value === 'report') {
        // TODO: 신고 처리 구현
        return {
          success: true,
          current_score: 0,
        };
      }

      const voteValue = input.value === 'up' ? 1 : -1;

      // 기존 투표 확인
      const { data: existing } = await supabase
        .from('votes')
        .select('id, vote')
        .eq('variant_id', input.variant_id)
        .eq('device_id', deviceId)
        .single();

      let previousVote: 'up' | 'down' | null = null;
      let voteId: string | undefined;

      if (existing) {
        previousVote = existing.vote === 1 ? 'up' : 'down';

        if (existing.vote === voteValue) {
          // 같은 투표 - 취소
          await supabase.from('votes').delete().eq('id', existing.id);
          await updateVoteCount(supabase, input.variant_id, -voteValue);
        } else {
          // 다른 투표 - 변경
          await supabase.from('votes').update({ vote: voteValue }).eq('id', existing.id);
          await updateVoteCount(supabase, input.variant_id, voteValue * 2);
          voteId = existing.id;
        }
      } else {
        // 새 투표
        const { data: newVote } = await supabase
          .from('votes')
          .insert({
            variant_id: input.variant_id,
            device_id: deviceId,
            vote: voteValue,
          })
          .select('id')
          .single();

        await updateVoteCount(supabase, input.variant_id, voteValue);
        voteId = newVote?.id;
      }

      // 새 점수 가져오기
      const { data: variant } = await supabase
        .from('case_variants')
        .select('upvotes, downvotes')
        .eq('id', input.variant_id)
        .single();

      return {
        success: true,
        vote_id: voteId,
        previous_vote: previousVote,
        current_score: (variant?.upvotes || 0) - (variant?.downvotes || 0),
      };
    },

    /**
     * 디바이스 등록
     */
    async registerDevice(): Promise<Device> {
      const { data, error } = await supabase
        .from('devices')
        .upsert(
          {
            id: deviceId,
            created_at: new Date().toISOString(),
            last_seen_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        )
        .select('*')
        .single();

      if (error) throw new Error(`Failed to register device: ${error.message}`);

      return {
        id: data.id,
        created_at: new Date(data.created_at),
        last_seen_at: new Date(data.last_seen_at),
        total_contributions: data.total_contributions || 0,
        total_helpful: data.total_helpful || 0,
      };
    },

    /**
     * 디바이스 통계
     */
    async getDeviceStats(): Promise<{ contributions: number; helpful: number }> {
      const { data } = await supabase
        .from('devices')
        .select('total_contributions, total_helpful')
        .eq('id', deviceId)
        .single();

      return {
        contributions: data?.total_contributions || 0,
        helpful: data?.total_helpful || 0,
      };
    },
  };
}

/**
 * 그룹의 변형 가져오기
 */
async function getVariantsForGroup(
  supabase: SupabaseClient,
  groupId: string,
  userEnv: Environment
): Promise<CaseVariant[]> {
  const { data } = await supabase
    .from('case_variants')
    .select('*')
    .eq('group_id', groupId)
    .eq('status', 'active')
    .order('score', { ascending: false })
    .limit(10);

  return (data || []).map(mapVariant);
}

/**
 * 투표 수 업데이트
 */
async function updateVoteCount(
  supabase: SupabaseClient,
  variantId: string,
  delta: number
): Promise<void> {
  if (delta > 0) {
    await supabase.rpc('increment_upvotes', { p_variant_id: variantId, p_count: delta });
  } else {
    await supabase.rpc('increment_downvotes', { p_variant_id: variantId, p_count: -delta });
  }
}

/**
 * DB 행을 CaseVariant로 변환
 */
function mapVariant(row: Record<string, unknown>): CaseVariant {
  return {
    id: row.id as string,
    group_id: row.group_id as string,
    environment: row.environment as Environment,
    environment_hash: row.environment_hash as string,
    cause: row.cause as string | undefined,
    solution: row.solution as string | undefined,
    solution_steps: row.solution_steps as string[] | undefined,
    conditions: row.conditions as { condition: string; frequency: number }[] | undefined,
    report_count: (row.report_count as number) || 0,
    resolved_count: (row.resolved_count as number) || 0,
    success_rate: (row.success_rate as number) || 0,
    upvotes: (row.upvotes as number) || 0,
    downvotes: (row.downvotes as number) || 0,
    score: (row.score as number) || 0,
    status: (row.status as 'active' | 'hidden' | 'flagged') || 'active',
    created_at: new Date(row.created_at as string),
    updated_at: new Date(row.updated_at as string),
  };
}

/**
 * 검색 결과 포맷팅
 */
function formatSearchOutput(
  group: Record<string, unknown>,
  variants: CaseVariant[],
  userEnv: Environment
): SearchCasesOutput {
  const rankedVariants = rankVariants(variants, userEnv);

  return {
    group: {
      id: group.id as string,
      error_signature: group.error_signature as string,
      total_reports: (group.total_reports as number) || 0,
    },
    variants: rankedVariants.map((v, i) => ({
      id: v.id,
      rank: i + 1,
      environment_match: v.environment_match,
      match_reason: generateMatchReason(v.environment, userEnv, v.environment_match),
      cause: v.cause,
      solution: v.solution,
      solution_steps: v.solution_steps,
      conditions: v.conditions,
      report_count: v.report_count,
      success_rate: v.success_rate,
      score: v.score,
    })),
  };
}
