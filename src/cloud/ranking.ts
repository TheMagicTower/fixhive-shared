/**
 * 랭킹 알고리즘
 * 최종 점수 = env_match × 0.4 + success_rate × 0.3 + vote_score × 0.2 + report_factor × 0.1
 */

import type { CaseVariant, Environment, RankingParams, RankedVariant } from '../types/index.js';

/**
 * 버전 근접도 계산 (0-1)
 * 예: "18.2.0" vs "18.3.0" = 0.9
 */
export function versionProximity(v1: string, v2: string): number {
  const parse = (v: string) => v.split('.').map((n) => parseInt(n, 10) || 0);
  const p1 = parse(v1);
  const p2 = parse(v2);

  // 메이저 버전이 다르면 낮은 점수
  if (p1[0] !== p2[0]) {
    return 0.3;
  }

  // 마이너 버전 차이
  const minorDiff = Math.abs((p1[1] || 0) - (p2[1] || 0));
  if (minorDiff > 5) {
    return 0.5;
  }

  // 패치 버전 차이
  const patchDiff = Math.abs((p1[2] || 0) - (p2[2] || 0));

  return Math.max(0.6, 1 - minorDiff * 0.05 - patchDiff * 0.01);
}

/**
 * 패키지 매칭 확인
 */
export function packageMatches(pkg1: string, pkg2: string): boolean {
  // 패키지 이름만 비교 (버전 무시)
  const name1 = pkg1.split('@')[0] || pkg1;
  const name2 = pkg2.split('@')[0] || pkg2;
  return name1.toLowerCase() === name2.toLowerCase();
}

/**
 * 환경 매칭 점수 계산 (0-1)
 * language: 40%, framework: 40%, packages: 10%
 */
export function calculateEnvironmentMatch(
  variantEnv: Environment,
  userEnv: Environment
): number {
  let score = 0;

  // 언어 매칭 (40%)
  if (variantEnv.language.toLowerCase() === userEnv.language.toLowerCase()) {
    score += 0.4;

    // 버전 근접도 보너스 (+10%)
    if (variantEnv.language_version && userEnv.language_version) {
      score += 0.1 * versionProximity(variantEnv.language_version, userEnv.language_version);
    }
  }

  // 프레임워크 매칭 (40%)
  if (variantEnv.framework && userEnv.framework) {
    if (variantEnv.framework.toLowerCase() === userEnv.framework.toLowerCase()) {
      score += 0.3;

      // 버전 근접도 보너스 (+10%)
      if (variantEnv.framework_version && userEnv.framework_version) {
        score += 0.1 * versionProximity(variantEnv.framework_version, userEnv.framework_version);
      }
    }
  }

  // 패키지 오버랩 (10%)
  if (variantEnv.packages && userEnv.packages) {
    const variantPkgs = Object.keys(variantEnv.packages);
    const userPkgs = Object.keys(userEnv.packages);

    if (variantPkgs.length > 0 && userPkgs.length > 0) {
      const intersection = variantPkgs.filter((p) =>
        userPkgs.some((up) => packageMatches(p, up))
      );
      score += 0.1 * (intersection.length / variantPkgs.length);
    }
  }

  return Math.min(score, 1);
}

/**
 * 성공률 정규화 (0-1)
 */
export function normalizeSuccessRate(successRate: number): number {
  return Math.min(Math.max(successRate, 0), 1);
}

/**
 * 투표 점수 정규화 (0-1)
 * score = upvotes - downvotes
 */
export function normalizeVoteScore(score: number, maxScore: number = 10): number {
  if (score <= 0) return 0;
  return Math.min(score / maxScore, 1);
}

/**
 * 보고 횟수 정규화 (0-1)
 */
export function normalizeReportCount(count: number, maxCount: number = 100): number {
  return Math.min(count / maxCount, 1);
}

/**
 * 최종 랭킹 점수 계산
 * env_match × 0.4 + success_rate × 0.3 + vote_score × 0.2 + report_factor × 0.1
 */
export function calculateFinalScore(
  envMatch: number,
  successRate: number,
  voteScore: number,
  reportCount: number
): number {
  return (
    envMatch * 0.4 +
    normalizeSuccessRate(successRate) * 0.3 +
    normalizeVoteScore(voteScore) * 0.2 +
    normalizeReportCount(reportCount) * 0.1
  );
}

/**
 * 변형 목록 랭킹
 */
export function rankVariants(
  variants: CaseVariant[],
  userEnv: Environment
): RankedVariant[] {
  return variants
    .map((v) => {
      const envMatch = calculateEnvironmentMatch(v.environment, userEnv);
      const finalScore = calculateFinalScore(
        envMatch,
        v.success_rate,
        v.score,
        v.report_count
      );

      return {
        ...v,
        environment_match: envMatch,
        final_score: finalScore,
      };
    })
    .sort((a, b) => b.final_score - a.final_score);
}

/**
 * 매칭 이유 생성
 */
export function generateMatchReason(
  variantEnv: Environment,
  userEnv: Environment,
  envMatch: number
): string {
  const reasons: string[] = [];

  if (variantEnv.language.toLowerCase() === userEnv.language.toLowerCase()) {
    reasons.push(`Language: ${variantEnv.language}`);
  }

  if (
    variantEnv.framework &&
    userEnv.framework &&
    variantEnv.framework.toLowerCase() === userEnv.framework.toLowerCase()
  ) {
    reasons.push(`Framework: ${variantEnv.framework}`);
  }

  if (envMatch >= 0.8) {
    reasons.push('High environment match');
  } else if (envMatch >= 0.5) {
    reasons.push('Partial environment match');
  }

  return reasons.join(', ') || 'Similar error pattern';
}
