/**
 * @the-magic-tower/fixhive-shared
 *
 * Shared utilities for FixHive packages (CodeCaseDB v2.0)
 */

// Types
export * from './types/index.js';

// Device ID
export { getDeviceId, getDeviceIdPath, hasDeviceId } from './device/device-id.js';

// Cloud
export { createCloudClient } from './cloud/index.js';
export type { CloudClient, CloudClientConfig } from './cloud/index.js';
export {
  calculateEnvironmentMatch,
  calculateFinalScore,
  rankVariants,
  generateMatchReason,
} from './cloud/index.js';

// Normalizer
export {
  PLACEHOLDERS,
  isValidNormalizedSignature,
  extractPlaceholders,
  signatureSimilarity,
  normalizeSignature,
  NORMALIZATION_GUIDE,
} from './normalizer/signature.js';

// Utils
export {
  sha256,
  hashEnvironment,
  hashSignature,
  shortHash,
  filterSensitiveData,
  containsSensitiveData,
  sanitizeStackTrace,
} from './utils/index.js';
export type { FilterResult } from './utils/index.js';
