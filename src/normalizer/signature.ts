/**
 * 에러 시그니처 정규화
 *
 * CodeCaseDB v2.0에서는 AI가 CLAUDE.md 지침에 따라 정규화합니다.
 * 이 모듈은 서버 측 검증 및 유틸리티를 제공합니다.
 */

/**
 * 플레이스홀더 정의
 */
export const PLACEHOLDERS = {
  class: '{class}',
  file: '{file}',
  id: '{id}',
  uuid: '{uuid}',
  timestamp: '{timestamp}',
  path: '{path}',
  table_column: '{table}.{column}',
  route: '{route}',
  view: '{view}',
} as const;

/**
 * 허용된 플레이스홀더 목록
 */
const ALLOWED_PLACEHOLDERS = new Set([
  '{class}',
  '{file}',
  '{id}',
  '{uuid}',
  '{timestamp}',
  '{path}',
  '{table}',
  '{column}',
  '{route}',
  '{view}',
]);

/**
 * 정규화된 시그니처 유효성 검사
 */
export function isValidNormalizedSignature(signature: string): boolean {
  if (!signature || signature.length < 5) {
    return false;
  }

  // 플레이스홀더 추출
  const placeholders = signature.match(/\{[^}]+\}/g) || [];

  // 허용되지 않은 플레이스홀더 확인
  for (const ph of placeholders) {
    if (!ALLOWED_PLACEHOLDERS.has(ph)) {
      return false;
    }
  }

  return true;
}

/**
 * 시그니처에서 플레이스홀더 추출
 */
export function extractPlaceholders(signature: string): string[] {
  const matches = signature.match(/\{[^}]+\}/g) || [];
  return [...new Set(matches)];
}

/**
 * 시그니처 유사도 계산 (단순 비교)
 */
export function signatureSimilarity(sig1: string, sig2: string): number {
  if (sig1 === sig2) return 1;

  // 플레이스홀더를 공통 토큰으로 치환
  const normalize = (s: string) =>
    s
      .replace(/\{[^}]+\}/g, '{{PH}}')
      .toLowerCase()
      .trim();

  const n1 = normalize(sig1);
  const n2 = normalize(sig2);

  if (n1 === n2) return 0.95;

  // 단어 기반 유사도
  const words1 = new Set(n1.split(/\s+/));
  const words2 = new Set(n2.split(/\s+/));

  const intersection = [...words1].filter((w) => words2.has(w)).length;
  const union = new Set([...words1, ...words2]).size;

  return intersection / union;
}

/**
 * CLAUDE.md에 포함될 정규화 지침
 */
export const NORMALIZATION_GUIDE = `
## 에러 시그니처 정규화 규칙

search_cases 또는 report_resolution 호출 시, error_signature 필드에 정규화된 에러를 작성하세요.

### 추상화 대상 (플레이스홀더로 치환)

| 대상 | 플레이스홀더 | 예시 |
|------|--------------|------|
| 사용자 정의 클래스명 | \`{class}\` | \`App\\Models\\User\` → \`App\\Models\\{class}\` |
| 사용자 정의 파일명 | \`{file}\` | \`UserController.php\` → \`{file}\` |
| 숫자 ID (4자리+) | \`{id}\` | \`user_id: 12345\` → \`user_id: {id}\` |
| UUID | \`{uuid}\` | \`550e8400-e29b-...\` → \`{uuid}\` |
| 타임스탬프 | \`{timestamp}\` | \`2025-01-15 10:30:00\` → \`{timestamp}\` |
| 사용자 경로 | \`{path}\` | \`/home/john/project/\` → \`{path}\` |
| 테이블.컬럼 | \`{table}.{column}\` | \`users.deleted_at\` → \`{table}.{column}\` |
| 라우트명 | \`{route}\` | \`admin.users.show\` → \`{route}\` |
| 뷰 이름 | \`{view}\` | \`admin.users.index\` → \`{view}\` |

### 유지 대상 (절대 치환하지 않음)

- **프레임워크 코어**: \`Illuminate\\*\`, \`Laravel\\*\`, \`django.*\`, \`next/*\`, \`react/*\`
- **에러 코드**: \`SQLSTATE[42S22]\`, \`TypeError\`, \`E_WARNING\`
- **패키지명**: \`lodash\`, \`guzzlehttp/guzzle\`

### 판단 기준

**"이 값이 다른 프로젝트에서도 동일할까?"**
- Yes → 유지
- No → 플레이스홀더

### 예시

| 원본 | 정규화 |
|------|--------|
| \`Class 'App\\Models\\User' not found\` | \`Class 'App\\Models\\{class}' not found\` |
| \`Class 'Illuminate\\Support\\Facades\\Cache' not found\` | (유지) |
| \`SQLSTATE[42S22]: Column 'users.deleted_at' not found\` | \`SQLSTATE[42S22]: Column '{table}.{column}' not found\` |
| \`Route [admin.users.show] not defined\` | \`Route [{route}] not defined\` |
| \`Cannot find module '/home/john/app/utils'\` | \`Cannot find module '{path}'\` |
| \`Cannot find module 'lodash'\` | (유지) |
`;

/**
 * 서버 측 정규화 (폴백용)
 * AI가 정규화하지 않은 경우에만 사용
 */
export function normalizeSignature(rawMessage: string): string {
  let normalized = rawMessage;

  // UUID
  normalized = normalized.replace(
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,
    '{uuid}'
  );

  // 타임스탬프
  normalized = normalized.replace(
    /\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?/g,
    '{timestamp}'
  );

  // 숫자 ID (4자리 이상)
  normalized = normalized.replace(/\b\d{4,}\b/g, '{id}');

  // 파일 경로
  normalized = normalized.replace(/(?:\/[\w.-]+){3,}/g, '{path}');
  normalized = normalized.replace(/(?:[A-Z]:\\[\w.-]+){2,}/gi, '{path}');

  // 홈 디렉토리
  normalized = normalized.replace(/\/Users\/\w+/g, '{path}');
  normalized = normalized.replace(/\/home\/\w+/g, '{path}');
  normalized = normalized.replace(/C:\\Users\\\w+/gi, '{path}');

  return normalized;
}
