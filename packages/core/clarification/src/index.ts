/**
 * Clarification Flow Module
 *
 * Human-in-the-loop for ambiguous intents.
 * Phase 2 Epic 2.2 - Never guess when ambiguity exists.
 */

import { createLogger } from "@voice-ide-bot/infrastructure-logging";
import type { Intent } from "@voice-ide-bot/shared-types";

const logger = createLogger("Clarifier");

// ============================================================================
// Types
// ============================================================================

export type ClarificationType =
    | "LOW_CONFIDENCE"
    | "MULTIPLE_FILES"
    | "MISSING_PARAMS"
    | "AMBIGUOUS_REFERENCE";

export interface ClarificationOption {
    /** Display label */
    label: string;
    /** Value to use if selected */
    value: string;
    /** Optional description */
    description?: string;
}

export interface ClarificationRequest {
    /** Unique ID for this request */
    id: string;
    /** Type of clarification needed */
    type: ClarificationType;
    /** Message to display to user */
    message: string;
    /** Options to choose from (if applicable) */
    options?: ClarificationOption[];
    /** Allow free text input */
    allowFreeText?: boolean;
    /** Original intent being clarified */
    originalIntent: Intent;
    /** Parameter being clarified */
    targetParam?: string;
    /** Timestamp */
    createdAt: number;
}

export interface ClarificationResponse {
    /** Request ID being responded to */
    requestId: string;
    /** Selected option value or free text */
    value: string;
    /** Index of selected option (if applicable) */
    optionIndex?: number;
    /** Whether user cancelled */
    cancelled?: boolean;
}

export interface ClarificationResult {
    /** Whether clarification was needed */
    needsClarification: boolean;
    /** Clarification request (if needed) */
    request?: ClarificationRequest;
    /** Resolved intent (if no clarification needed) */
    resolvedIntent?: Intent;
}

// ============================================================================
// Clarification State Machine
// ============================================================================

export type ClarificationState = "IDLE" | "PENDING" | "RESOLVED" | "CANCELLED";

interface PendingClarification {
    request: ClarificationRequest;
    resolve: (response: ClarificationResponse) => void;
}

class ClarificationManager {
    private state: ClarificationState = "IDLE";
    private pending: PendingClarification | null = null;
    private onRequestCallback?: (request: ClarificationRequest) => void;

    /**
     * Get current state.
     */
    getState(): ClarificationState {
        return this.state;
    }

    /**
     * Check if clarification is pending.
     */
    isPending(): boolean {
        return this.state === "PENDING" && this.pending !== null;
    }

    /**
     * Set callback for clarification requests.
     */
    onRequest(callback: (request: ClarificationRequest) => void): void {
        this.onRequestCallback = callback;
    }

    /**
     * Request clarification from user.
     * Returns a promise that resolves when user responds.
     */
    async requestClarification(
        request: ClarificationRequest
    ): Promise<ClarificationResponse> {
        if (this.state === "PENDING") {
            logger.warn("Already pending clarification, cancelling previous");
            this.cancel();
        }

        this.state = "PENDING";

        logger.info("Requesting clarification", {
            id: request.id,
            type: request.type,
            message: request.message,
        });

        // Notify UI
        if (this.onRequestCallback) {
            this.onRequestCallback(request);
        }

        // Wait for user response
        return new Promise((resolve) => {
            this.pending = { request, resolve };
        });
    }

    /**
     * Respond to pending clarification.
     */
    respond(response: ClarificationResponse): void {
        if (!this.pending) {
            logger.warn("No pending clarification to respond to");
            return;
        }

        if (this.pending.request.id !== response.requestId) {
            logger.warn("Response ID mismatch", {
                expected: this.pending.request.id,
                received: response.requestId,
            });
            return;
        }

        logger.info("Clarification response received", {
            requestId: response.requestId,
            value: response.value,
            cancelled: response.cancelled,
        });

        this.state = response.cancelled ? "CANCELLED" : "RESOLVED";
        this.pending.resolve(response);
        this.pending = null;
    }

    /**
     * Cancel pending clarification.
     */
    cancel(): void {
        if (this.pending) {
            this.pending.resolve({
                requestId: this.pending.request.id,
                value: "",
                cancelled: true,
            });
            this.pending = null;
        }
        this.state = "IDLE";
    }

    /**
     * Reset to idle state.
     */
    reset(): void {
        this.cancel();
        this.state = "IDLE";
    }
}

// ============================================================================
// Clarification Detection
// ============================================================================

const CONFIDENCE_CLARIFICATION_THRESHOLD = 0.7;
const CONFIDENCE_REJECTION_THRESHOLD = 0.5;

/**
 * Check if intent needs clarification.
 */
export function checkNeedsClarification(
    intent: Intent,
    context: {
        alternatives?: string[];
        missingParams?: string[];
    } = {}
): ClarificationResult {
    const requestId = `clarify-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    // Check confidence level
    if (
        intent.confidence >= CONFIDENCE_REJECTION_THRESHOLD &&
        intent.confidence < CONFIDENCE_CLARIFICATION_THRESHOLD
    ) {
        return {
            needsClarification: true,
            request: {
                id: requestId,
                type: "LOW_CONFIDENCE",
                message: `Did you mean "${formatIntentForDisplay(intent)}"?`,
                options: [
                    { label: "Yes, proceed", value: "confirm" },
                    { label: "No, cancel", value: "cancel" },
                ],
                originalIntent: intent,
                createdAt: Date.now(),
            },
        };
    }

    // Check multiple file matches
    if (context.alternatives && context.alternatives.length > 1) {
        return {
            needsClarification: true,
            request: {
                id: requestId,
                type: "MULTIPLE_FILES",
                message: `Found ${context.alternatives.length} matching files. Which one?`,
                options: context.alternatives.map((file) => ({
                    label: file.split(/[/\\]/).pop() || file,
                    value: file,
                    description: file,
                })),
                originalIntent: intent,
                targetParam: "fileName",
                createdAt: Date.now(),
            },
        };
    }

    // Check missing required params
    if (context.missingParams && context.missingParams.length > 0) {
        const param = context.missingParams[0];
        return {
            needsClarification: true,
            request: {
                id: requestId,
                type: "MISSING_PARAMS",
                message: `What ${param} would you like?`,
                allowFreeText: true,
                originalIntent: intent,
                targetParam: param,
                createdAt: Date.now(),
            },
        };
    }

    // No clarification needed
    return {
        needsClarification: false,
        resolvedIntent: intent,
    };
}

/**
 * Apply clarification response to intent.
 */
export function applyClarification(
    response: ClarificationResponse,
    request: ClarificationRequest
): Intent | null {
    if (response.cancelled) {
        return null;
    }

    const intent = { ...request.originalIntent };

    switch (request.type) {
        case "LOW_CONFIDENCE":
            if (response.value === "confirm") {
                return { ...intent, confidence: 1.0 }; // User confirmed
            }
            return null; // User cancelled

        case "MULTIPLE_FILES":
        case "MISSING_PARAMS":
            if (request.targetParam && response.value) {
                return {
                    ...intent,
                    params: {
                        ...intent.params,
                        [request.targetParam]: response.value,
                    },
                };
            }
            return null;

        default:
            return intent;
    }
}

/**
 * Format intent for display.
 */
function formatIntentForDisplay(intent: Intent): string {
    switch (intent.intent) {
        case "CREATE_FILE":
            return `Create file "${(intent.params as { fileName?: string }).fileName}"`;
        case "CREATE_COMPONENT":
            return `Create ${(intent.params as { framework?: string }).framework || "React"} component "${(intent.params as { name?: string }).name}"`;
        case "OPEN_FILE":
            return `Open file "${(intent.params as { fileName?: string }).fileName}"`;
        case "EXPLAIN_FILE":
            return `Explain file`;
        default:
            return intent.intent;
    }
}

// ============================================================================
// Singleton
// ============================================================================

let clarificationManagerInstance: ClarificationManager | null = null;

export function getClarificationManager(): ClarificationManager {
    if (!clarificationManagerInstance) {
        clarificationManagerInstance = new ClarificationManager();
    }
    return clarificationManagerInstance;
}

export { ClarificationManager };
