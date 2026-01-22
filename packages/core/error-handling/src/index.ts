/**
 * Error Handling Module
 *
 * Provides structured error types and recovery mechanisms.
 */

/** Base error class for Voice IDE Bot */
export class VoiceIdeBotError extends Error {
    constructor(
        message: string,
        public readonly code: string,
        public readonly recoverable: boolean = true
    ) {
        super(message);
        this.name = "VoiceIdeBotError";
    }
}

/** Speech-to-text related errors */
export class STTError extends VoiceIdeBotError {
    constructor(message: string, recoverable = true) {
        super(message, "STT_ERROR", recoverable);
        this.name = "STTError";
    }
}

/** NLP/Intent parsing errors */
export class NLPError extends VoiceIdeBotError {
    constructor(message: string, recoverable = true) {
        super(message, "NLP_ERROR", recoverable);
        this.name = "NLPError";
    }
}

/** Intent validation errors */
export class ValidationError extends VoiceIdeBotError {
    constructor(
        message: string,
        public readonly errorCode:
            | "LOW_CONFIDENCE"
            | "UNKNOWN_INTENT"
            | "INVALID_PARAMS"
    ) {
        super(message, "VALIDATION_ERROR", true);
        this.name = "ValidationError";
    }
}

/** IDE action execution errors */
export class IDEError extends VoiceIdeBotError {
    constructor(message: string, recoverable = true) {
        super(message, "IDE_ERROR", recoverable);
        this.name = "IDEError";
    }
}

/**
 * Try to execute a function with error recovery.
 */
export async function withErrorRecovery<T>(
    fn: () => Promise<T>,
    fallback: T,
    onError?: (error: Error) => void
): Promise<T> {
    try {
        return await fn();
    } catch (error) {
        if (onError && error instanceof Error) {
            onError(error);
        }
        return fallback;
    }
}
