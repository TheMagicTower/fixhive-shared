/**
 * CodeCaseDB v2.0 타입 정의
 */

// ================================
// 데이터베이스 엔티티
// ================================

/**
 * 디바이스 - 고유 식별자
 */
export interface Device {
  id: string;
  created_at: Date;
  last_seen_at: Date;
  total_contributions: number;
  total_helpful: number;
}

/**
 * 케이스 그룹 - 정규화된 에러 시그니처
 */
export interface CaseGroup {
  id: string;
  error_signature: string;
  error_signature_hash: string;
  language: string;
  framework?: string;
  title?: string;
  category?: string;
  embedding?: number[];
  total_variants: number;
  total_reports: number;
  created_at: Date;
  updated_at: Date;
}

/**
 * 케이스 변형 - 환경별 변형
 */
export interface CaseVariant {
  id: string;
  group_id: string;
  environment: Environment;
  environment_hash: string;
  cause?: string;
  solution?: string;
  solution_steps?: string[];
  conditions?: VariantCondition[];
  report_count: number;
  resolved_count: number;
  success_rate: number;
  upvotes: number;
  downvotes: number;
  score: number;
  status: 'active' | 'hidden' | 'flagged';
  created_at: Date;
  updated_at: Date;
}

/**
 * 환경 정보
 */
export interface Environment {
  language: string;
  language_version?: string;
  framework?: string;
  framework_version?: string;
  packages?: Record<string, string>;
}

/**
 * 변형 조건
 */
export interface VariantCondition {
  condition: string;
  frequency: number;
}

/**
 * 해결책 보고
 */
export interface Resolution {
  id: string;
  group_id?: string;
  variant_id?: string;
  device_id: string;
  error_message: string;
  error_signature: string;
  stack_trace?: string;
  environment: Environment;
  cause?: string;
  solution?: string;
  conditions?: string[];
  what_was_tried?: string;
  solved: boolean;
  time_spent?: number;
  used_variant_id?: string;
  processed: boolean;
  embedding?: number[];
  created_at: Date;
}

/**
 * 투표
 */
export interface Vote {
  id: string;
  variant_id: string;
  device_id: string;
  vote: -1 | 1;
  created_at: Date;
}

/**
 * 외부 소스 (GitHub Issues, StackOverflow 등)
 */
export interface ExternalSource {
  id: string;
  source: 'github' | 'stackoverflow' | 'other';
  external_id: string;
  url: string;
  title?: string;
  content?: string;
  status?: string;
  linked_group_id?: string;
  relevance_score?: number;
  fetched_at: Date;
  expires_at?: Date;
}

// ================================
// API 요청/응답 타입
// ================================

/**
 * 검색 요청
 */
export interface SearchCasesInput {
  error_message: string;
  error_signature?: string;
  environment: Environment;
  signature_hash?: string;
  include_external?: boolean;
  limit?: number;
}

/**
 * 검색 응답 (단일 그룹)
 */
export interface SearchCasesOutput {
  group: {
    id: string;
    error_signature: string;
    total_reports: number;
  } | null;
  variants: SearchResultVariant[];
  external?: ExternalSearchResult[];
}

/**
 * 검색 결과 (클라이언트용 - 여러 그룹)
 */
export interface SearchCasesResult {
  found: boolean;
  cases: Array<{
    group: CaseGroup;
    variants: CaseVariant[];
    similarity: number;
  }>;
}

/**
 * 검색 결과 변형
 */
export interface SearchResultVariant {
  id: string;
  rank: number;
  environment_match: number;
  match_reason: string;
  cause?: string;
  solution?: string;
  solution_steps?: string[];
  conditions?: VariantCondition[];
  report_count: number;
  success_rate: number;
  score: number;
}

/**
 * 외부 검색 결과
 */
export interface ExternalSearchResult {
  source: string;
  title: string;
  url: string;
  relevance: number;
}

/**
 * 해결책 보고 요청
 */
export interface ReportResolutionInput {
  error_message: string;
  error_signature: string;
  stack_trace?: string;
  environment: Environment;
  cause?: string;
  solution?: string;
  solution_steps?: string[];
  code_diff?: string;
  conditions?: string[];
  what_was_tried?: string;
  solved: boolean;
  time_spent?: number;
  used_variant_id?: string;
}

/**
 * 해결책 보고 응답
 */
export interface ReportResolutionOutput {
  success: boolean;
  resolution_id?: string;
  group_id?: string;
  variant_id?: string;
  is_new_group?: boolean;
  is_new_variant?: boolean;
  error?: string;
}

/**
 * 투표 요청
 */
export interface VoteInput {
  variant_id: string;
  value: 'up' | 'down' | 'report';
  reason?: string;
}

/**
 * 투표 응답
 */
export interface VoteOutput {
  success: boolean;
  vote_id?: string;
  previous_vote?: 'up' | 'down' | null;
  current_score?: number;
  error?: string;
}

// ================================
// 설정 타입
// ================================

/**
 * FixHive 설정
 */
export interface FixHiveConfig {
  supabaseUrl?: string;
  supabaseKey?: string;
  openaiApiKey?: string;
  deviceId: string;
  localDbPath: string;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
}

// ================================
// 유틸리티 타입
// ================================

/**
 * 랭킹 파라미터
 */
export interface RankingParams {
  query_language?: string;
  query_framework?: string;
  query_packages?: Record<string, string>;
}

/**
 * 랭킹 결과
 */
export interface RankedVariant extends CaseVariant {
  environment_match: number;
  final_score: number;
}
