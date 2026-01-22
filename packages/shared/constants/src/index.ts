/**
 * Shared Constants
 *
 * Application-wide constants.
 */

// ============================================================================
// Intent Constants
// ============================================================================

/** Allowed intents for Phase 1 */
export const ALLOWED_INTENTS = [
    "CREATE_FILE",
    "CREATE_COMPONENT",
    "EXPLAIN_FILE",
    "OPEN_FILE",
] as const;

/** Minimum confidence threshold for accepting intents */
export const MIN_CONFIDENCE_THRESHOLD = 0.7;

// ============================================================================
// Audio Constants
// ============================================================================

/** Default sample rate for audio capture (Hz) */
export const DEFAULT_SAMPLE_RATE = 16000;

/** Default number of audio channels */
export const DEFAULT_CHANNELS = 1;

/** Default audio chunk duration (ms) */
export const DEFAULT_CHUNK_DURATION_MS = 3000;

// ============================================================================
// Timeouts
// ============================================================================

/** Default timeout for STT operations (ms) */
export const STT_TIMEOUT_MS = 30000;

/** Default timeout for NLP operations (ms) */
export const NLP_TIMEOUT_MS = 10000;

/** Default timeout for IDE operations (ms) */
export const IDE_TIMEOUT_MS = 10000;

// ============================================================================
// IPC Channels
// ============================================================================

/** IPC channel names */
export const IPC_CHANNELS = {
    APP_PING: "app:ping",
    APP_VERSION: "app:version",
    VOICE_START: "voice:start-listening",
    VOICE_STOP: "voice:stop-listening",
    VOICE_TRANSCRIPT: "voice:transcript",
    INTENT_PARSED: "intent:parsed",
    IDE_EXECUTE: "ide:execute-intent",
    ACTION_EXECUTED: "action:executed",
} as const;

// ============================================================================
// Component Templates
// ============================================================================

/** React component template */
export const REACT_COMPONENT_TEMPLATE = `import React from 'react';

interface {{name}}Props {
  // Add props here
}

export function {{name}}({ }: {{name}}Props) {
  return (
    <div>
      <h1>{{name}}</h1>
    </div>
  );
}
`;
