/**
 * Audio Processing Module
 *
 * Audio utilities, VAD, and normalization for voice robustness.
 */

export * from "./vad.js";
export * from "./normalization.js";

// Re-export main exports
export { getVAD, resetVAD, VoiceActivityDetector } from "./vad.js";
export type { VADOptions, VADEvent, VADState } from "./vad.js";

export {
    normalizeTranscript,
    likelyContainsCommand,
    extractEntityName,
} from "./normalization.js";
export type { NormalizationResult, NormalizationOptions } from "./normalization.js";
