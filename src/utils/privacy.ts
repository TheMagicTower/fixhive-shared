/**
 * 프라이버시 필터 - 민감 정보 제거
 */

/**
 * 민감 정보 패턴
 */
const SENSITIVE_PATTERNS: Array<{
  pattern: RegExp;
  replacement: string;
  name: string;
}> = [
  // API Keys
  {
    pattern: /sk-[a-zA-Z0-9]{20,}/g,
    replacement: '[OPENAI_KEY_REDACTED]',
    name: 'openai_key',
  },
  {
    pattern: /ghp_[a-zA-Z0-9]{36,}/g,
    replacement: '[GITHUB_TOKEN_REDACTED]',
    name: 'github_token',
  },
  {
    pattern: /gho_[a-zA-Z0-9]{36,}/g,
    replacement: '[GITHUB_OAUTH_REDACTED]',
    name: 'github_oauth',
  },
  {
    pattern: /ghs_[a-zA-Z0-9]{36,}/g,
    replacement: '[GITHUB_APP_REDACTED]',
    name: 'github_app',
  },
  {
    pattern: /AKIA[A-Z0-9]{16}/g,
    replacement: '[AWS_KEY_REDACTED]',
    name: 'aws_key',
  },
  {
    pattern: /xox[baprs]-[a-zA-Z0-9-]+/g,
    replacement: '[SLACK_TOKEN_REDACTED]',
    name: 'slack_token',
  },

  // Bearer Tokens
  {
    pattern: /Bearer\s+[a-zA-Z0-9._-]{20,}/gi,
    replacement: 'Bearer [TOKEN_REDACTED]',
    name: 'bearer_token',
  },

  // JWT
  {
    pattern: /eyJ[a-zA-Z0-9_-]*\.eyJ[a-zA-Z0-9_-]*\.[a-zA-Z0-9_-]*/g,
    replacement: '[JWT_REDACTED]',
    name: 'jwt',
  },

  // Connection Strings
  {
    pattern: /mongodb(\+srv)?:\/\/[^@\s]+@[^\s]+/gi,
    replacement: '[MONGODB_URI_REDACTED]',
    name: 'mongodb_uri',
  },
  {
    pattern: /postgres(ql)?:\/\/[^@\s]+@[^\s]+/gi,
    replacement: '[POSTGRES_URI_REDACTED]',
    name: 'postgres_uri',
  },
  {
    pattern: /mysql:\/\/[^@\s]+@[^\s]+/gi,
    replacement: '[MYSQL_URI_REDACTED]',
    name: 'mysql_uri',
  },
  {
    pattern: /redis:\/\/[^@\s]*@?[^\s]+/gi,
    replacement: '[REDIS_URI_REDACTED]',
    name: 'redis_uri',
  },

  // Email
  {
    pattern: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
    replacement: '[EMAIL_REDACTED]',
    name: 'email',
  },

  // IP Addresses (private ranges)
  {
    pattern: /\b(?:192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})\b/g,
    replacement: '[PRIVATE_IP_REDACTED]',
    name: 'private_ip',
  },

  // File Paths (home directories)
  {
    pattern: /\/Users\/[a-zA-Z0-9_-]+/g,
    replacement: '~',
    name: 'mac_home',
  },
  {
    pattern: /\/home\/[a-zA-Z0-9_-]+/g,
    replacement: '~',
    name: 'linux_home',
  },
  {
    pattern: /C:\\Users\\[a-zA-Z0-9_-]+/gi,
    replacement: '%USERPROFILE%',
    name: 'windows_home',
  },

  // Environment Variables with values
  {
    pattern: /(?:DATABASE_URL|SECRET_KEY|API_KEY|PRIVATE_KEY|PASSWORD|TOKEN|CREDENTIAL)[=:]\s*['"]?[^\s'"]+['"]?/gi,
    replacement: '[ENV_VAR_REDACTED]',
    name: 'env_var',
  },

  // SSH Private Keys
  {
    pattern: /-----BEGIN\s+(?:RSA\s+)?PRIVATE\s+KEY-----[\s\S]*?-----END\s+(?:RSA\s+)?PRIVATE\s+KEY-----/g,
    replacement: '[PRIVATE_KEY_REDACTED]',
    name: 'ssh_key',
  },

  // Generic API Key patterns
  {
    pattern: /['"][a-zA-Z0-9]{32,}['"]/g,
    replacement: '"[API_KEY_REDACTED]"',
    name: 'generic_key',
  },
];

/**
 * 필터 결과
 */
export interface FilterResult {
  filtered: string;
  redactedCount: number;
  redactedTypes: string[];
  containsSensitive: boolean;
}

/**
 * 민감 정보 필터링
 */
export function filterSensitiveData(input: string): FilterResult {
  let filtered = input;
  const redactedTypes: Set<string> = new Set();
  let redactedCount = 0;

  for (const { pattern, replacement, name } of SENSITIVE_PATTERNS) {
    // 패턴 상태 초기화
    pattern.lastIndex = 0;

    const matches = filtered.match(pattern);
    if (matches) {
      redactedCount += matches.length;
      redactedTypes.add(name);
      filtered = filtered.replace(pattern, replacement);
    }

    // 패턴 상태 초기화 (ReDoS 방지)
    pattern.lastIndex = 0;
  }

  return {
    filtered,
    redactedCount,
    redactedTypes: Array.from(redactedTypes),
    containsSensitive: redactedCount > 0,
  };
}

/**
 * 민감 정보 포함 여부 확인
 */
export function containsSensitiveData(input: string): boolean {
  for (const { pattern } of SENSITIVE_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(input)) {
      pattern.lastIndex = 0;
      return true;
    }
    pattern.lastIndex = 0;
  }
  return false;
}

/**
 * 스택 트레이스에서 민감 정보 제거
 */
export function sanitizeStackTrace(stackTrace: string): string {
  return filterSensitiveData(stackTrace).filtered;
}
