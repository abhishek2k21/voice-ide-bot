/**
 * Command Orchestration Module
 *
 * Validates intents and orchestrates command execution.
 * This module bridges NLP output with IDE adapters.
 * Phase 3: Added command chaining support.
 */

import { createLogger } from "@voice-ide-bot/infrastructure-logging";
import type { Intent, ValidatedIntent, IntentType } from "@voice-ide-bot/shared-types";

// Export chaining module (Phase 3)
export * from "./chaining.js";

// Export executor module (Phase 4.3)
export * from "./executor.js";

const logger = createLogger("Validator");

/** Minimum confidence threshold for accepting intents */
export const MIN_CONFIDENCE_THRESHOLD = 0.7;

/** Allowed intents for Phase 1-3 */
export const ALLOWED_INTENTS: IntentType[] = [
    // Phase 1: Core actions
    "CREATE_FILE",
    "CREATE_COMPONENT",
    "EXPLAIN_FILE",
    "OPEN_FILE",
    // Phase 3: Safer refactors
    "RENAME_SYMBOL",
    "EXTRACT_FUNCTION",
    "REFORMAT_FILE",
];

export type AllowedIntent = (typeof ALLOWED_INTENTS)[number];

/** Validation error codes */
export type ValidationErrorCode =
    | "LOW_CONFIDENCE"
    | "UNKNOWN_INTENT"
    | "INVALID_PARAMS"
    | "MISSING_PARAMS";

export interface ValidationResult {
    valid: boolean;
    intent?: ValidatedIntent;
    error?: string;
    errorCode?: ValidationErrorCode;
}

/**
 * Validates an intent from the NLP adapter.
 * Returns a validated intent or an error.
 */
export function validateIntent(intent: Intent): ValidationResult {
    logger.info("Validating intent", {
        intent: intent.intent,
        confidence: intent.confidence,
    });

    // Check confidence threshold
    if (intent.confidence < MIN_CONFIDENCE_THRESHOLD) {
        const result: ValidationResult = {
            valid: false,
            error: `Confidence ${(intent.confidence * 100).toFixed(0)}% is below threshold ${MIN_CONFIDENCE_THRESHOLD * 100}%`,
            errorCode: "LOW_CONFIDENCE",
        };
        logger.warn("Intent rejected: low confidence", { ...result });
        return result;
    }

    // Check if intent is allowed
    if (!ALLOWED_INTENTS.includes(intent.intent)) {
        const result: ValidationResult = {
            valid: false,
            error: `Unknown or unsupported intent: ${intent.intent}`,
            errorCode: "UNKNOWN_INTENT",
        };
        logger.warn("Intent rejected: unknown intent", { ...result });
        return result;
    }

    // Validate parameters based on intent type
    const paramsResult = validateParams(intent);
    if (!paramsResult.valid) {
        logger.warn("Intent rejected: invalid params", { ...paramsResult });
        return paramsResult;
    }

    // Intent is valid
    const validatedIntent: ValidatedIntent = {
        ...intent,
        validatedAt: Date.now(),
    };

    logger.info("Intent validated successfully", {
        intent: validatedIntent.intent,
        confidence: validatedIntent.confidence,
    });

    return {
        valid: true,
        intent: validatedIntent,
    };
}

/**
 * Validates intent parameters based on intent type.
 */
function validateParams(intent: Intent): ValidationResult {
    const params = intent.params;

    switch (intent.intent) {
        case "CREATE_FILE": {
            if (!params || !("fileName" in params)) {
                return {
                    valid: false,
                    error: "CREATE_FILE requires fileName parameter",
                    errorCode: "MISSING_PARAMS",
                };
            }
            const fileName = (params as any).fileName;
            if (typeof fileName !== "string" || fileName.trim() === "") {
                return {
                    valid: false,
                    error: "CREATE_FILE fileName must be a non-empty string",
                    errorCode: "INVALID_PARAMS",
                };
            }
            break;
        }

        case "CREATE_COMPONENT": {
            if (!params || !("name" in params)) {
                return {
                    valid: false,
                    error: "CREATE_COMPONENT requires name parameter",
                    errorCode: "MISSING_PARAMS",
                };
            }
            const name = (params as any).name;
            if (typeof name !== "string" || name.trim() === "") {
                return {
                    valid: false,
                    error: "CREATE_COMPONENT name must be a non-empty string",
                    errorCode: "INVALID_PARAMS",
                };
            }
            // Validate framework if provided
            const framework = (params as any).framework;
            if (framework && !["react", "vue", "angular"].includes(framework)) {
                return {
                    valid: false,
                    error: `Invalid framework: ${framework}. Must be react, vue, or angular`,
                    errorCode: "INVALID_PARAMS",
                };
            }
            break;
        }

        case "OPEN_FILE": {
            if (!params || !("fileName" in params)) {
                return {
                    valid: false,
                    error: "OPEN_FILE requires fileName parameter",
                    errorCode: "MISSING_PARAMS",
                };
            }
            const fileName = (params as any).fileName;
            if (typeof fileName !== "string" || fileName.trim() === "") {
                return {
                    valid: false,
                    error: "OPEN_FILE fileName must be a non-empty string",
                    errorCode: "INVALID_PARAMS",
                };
            }
            break;
        }

        case "EXPLAIN_FILE":
            // No required params, filePath is optional
            break;

        default:
            return {
                valid: false,
                error: `Unknown intent type: ${intent.intent}`,
                errorCode: "UNKNOWN_INTENT",
            };
    }

    return { valid: true };
}

/**
 * Intent validator class with configurable options.
 */
export class IntentValidator {
    private confidenceThreshold: number;

    constructor(options: {
        confidenceThreshold?: number;
        allowedIntents?: IntentType[];
    } = {}) {
        this.confidenceThreshold = options.confidenceThreshold ?? MIN_CONFIDENCE_THRESHOLD;
    }

    /**
     * Validate an intent.
     */
    validate(intent: Intent): ValidationResult {
        try {
            if (intent.confidence < this.confidenceThreshold) {
                return {
                    valid: false,
                    error: `Confidence ${(intent.confidence * 100).toFixed(0)}% is below threshold ${this.confidenceThreshold * 100}%`,
                    errorCode: "LOW_CONFIDENCE",
                };
            }
            return validateIntent(intent);
        } finally {
            // Restore (not needed but good practice)
        }
    }
}

/**
 * Create an intent validator instance.
 */
export function createIntentValidator(options?: {
    confidenceThreshold?: number;
    allowedIntents?: IntentType[];
}): IntentValidator {
    return new IntentValidator(options);
}
