# @the-magic-tower/fixhive-shared

Shared utilities for FixHive packages (CodeCaseDB v2.0).

## Installation

### From GitHub

```bash
npm install github:TheMagicTower/fixhive-shared
```

### From npm (if published)

```bash
npm install @the-magic-tower/fixhive-shared
```

## Exports

### Types

```typescript
import type {
  CaseGroup,
  CaseVariant,
  Resolution,
  Vote,
  Device,
  Environment,
  SearchCasesInput,
  SearchCasesOutput,
  ReportResolutionInput,
  ReportResolutionOutput,
  VoteInput,
  VoteOutput,
  RankedVariant,
  FilterResult,
  CloudClient,
} from '@the-magic-tower/fixhive-shared';
```

### Device ID

```typescript
import { getDeviceId } from '@the-magic-tower/fixhive-shared';

const deviceId = getDeviceId(); // Returns persistent UUID from ~/.codecasedb/device_id
```

### Cloud Client

```typescript
import { createCloudClient } from '@the-magic-tower/fixhive-shared';

const client = createCloudClient({
  supabaseUrl: 'https://your-project.supabase.co',
  supabaseKey: 'your-anon-key',
  deviceId: 'your-device-id',
});

// Search for solutions
const results = await client.searchCases({
  error_message: 'Error message',
  error_signature: 'Error {id}',
  environment: { language: 'typescript', framework: 'react' },
});

// Report resolution
await client.reportResolution({
  error_message: 'Error message',
  error_signature: 'Error {id}',
  solution: 'How it was fixed',
  environment: { language: 'typescript' },
});

// Vote on solution
await client.vote({
  variant_id: 'var-123',
  value: 'up',
});
```

### Utilities

```typescript
import {
  hashSignature,
  filterSensitiveData,
  sanitizeStackTrace,
  containsSensitiveData,
  NORMALIZATION_GUIDE,
} from '@the-magic-tower/fixhive-shared';

// Hash a signature for database lookup
const hash = hashSignature('Error {id}');

// Filter sensitive data from text
const { filtered, containsSensitive } = filterSensitiveData('API key: sk-abc123');

// Sanitize stack traces
const sanitized = sanitizeStackTrace(stackTrace);
```

## Used By

- [@the-magic-tower/fixhive-opencode-plugin](https://github.com/TheMagicTower/FixHive) - OpenCode plugin
- [@the-magic-tower/fixhive-claude-code](https://github.com/TheMagicTower/FixHive-ClaudeCode) - Claude Code MCP server

## License

MIT
