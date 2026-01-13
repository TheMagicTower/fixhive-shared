/**
 * 해시 유틸리티
 */

import { createHash } from 'node:crypto';

/**
 * SHA-256 해시 생성
 */
export function sha256(input: string): string {
  return createHash('sha256').update(input).digest('hex');
}

/**
 * 환경 해시 생성
 * 환경 정보를 정렬된 JSON으로 직렬화하여 해시
 */
export function hashEnvironment(environment: {
  language: string;
  language_version?: string;
  framework?: string;
  framework_version?: string;
  packages?: Record<string, string>;
}): string {
  // 정렬된 객체 생성
  const sorted: Record<string, unknown> = {
    language: environment.language.toLowerCase(),
  };

  if (environment.language_version) {
    sorted.language_version = environment.language_version;
  }

  if (environment.framework) {
    sorted.framework = environment.framework.toLowerCase();
  }

  if (environment.framework_version) {
    sorted.framework_version = environment.framework_version;
  }

  if (environment.packages && Object.keys(environment.packages).length > 0) {
    // 패키지 이름으로 정렬
    const sortedPackages: Record<string, string> = {};
    Object.keys(environment.packages)
      .sort()
      .forEach((key) => {
        sortedPackages[key] = environment.packages![key];
      });
    sorted.packages = sortedPackages;
  }

  return sha256(JSON.stringify(sorted)).slice(0, 16);
}

/**
 * 에러 시그니처 해시 생성
 */
export function hashSignature(signature: string): string {
  // 공백 정규화 후 해시
  const normalized = signature.trim().toLowerCase().replace(/\s+/g, ' ');
  return sha256(normalized);
}

/**
 * 짧은 해시 생성 (표시용)
 */
export function shortHash(input: string, length: number = 8): string {
  return sha256(input).slice(0, length);
}
