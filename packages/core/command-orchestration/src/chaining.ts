/**
 * Command Chaining Module
 *
 * Parse and execute multiple commands from a single sentence.
 * Phase 3 Epic 3.1 - Multi-step execution.
 */

import { createLogger } from "@voice-ide-bot/infrastructure-logging";
import type { Intent } from "@voice-ide-bot/shared-types";
// Use relative import to avoid circular dependency
import { validateIntent, type ValidationResult } from "./index.js";

const logger = createLogger("Chain");

// Local type for IDE adapter (avoid circular dep on adapters-ide)
export interface IDEAdapter {
    execute(intent: unknown): Promise<IDEActionResult>;
}

export interface IDEActionResult {
    success: boolean;
    message: string;
    filePath?: string;
}

// ============================================================================
// Types
// ============================================================================

export interface ChainStep {
    /** Step index (0-based) */
    index: number;
    /** Raw intent for this step */
    intent: Intent;
    /** Validation result */
    validation?: ValidationResult;
    /** Execution result */
    result?: IDEActionResult;
    /** Step status */
    status: "pending" | "validating" | "executing" | "success" | "failed" | "skipped";
}

export interface CommandChain {
    /** Chain ID */
    id: string;
    /** Original transcript */
    originalText: string;
    /** Parsed steps */
    steps: ChainStep[];
    /** Overall chain status */
    status: "parsing" | "validating" | "executing" | "completed" | "failed";
    /** Error message if failed */
    error?: string;
    /** Completed step count */
    completedSteps: number;
}

export interface ChainResult {
    /** Chain that was executed */
    chain: CommandChain;
    /** Whether all steps succeeded */
    success: boolean;
    /** Summary message */
    message: string;
}

// ============================================================================
// Chain Detection
// ============================================================================

/** Connectors that indicate command chaining */
const CHAIN_CONNECTORS = [
    " and then ",
    " then ",
    " and also ",
    " also ",
    " and ",
    ", then ",
    ", and ",
];

/** Max steps per chain */
const MAX_CHAIN_STEPS = 3;

/**
 * Detect if transcript contains chained commands.
 */
export function detectChain(transcript: string): boolean {
    const lower = transcript.toLowerCase();
    return CHAIN_CONNECTORS.some((c) => lower.includes(c));
}

/**
 * Split transcript into individual command segments.
 */
export function splitChainedCommands(transcript: string): string[] {
    let segments = [transcript];

    // Split by connectors (longest first to avoid partial matches)
    const sortedConnectors = [...CHAIN_CONNECTORS].sort((a, b) => b.length - a.length);

    for (const connector of sortedConnectors) {
        const newSegments: string[] = [];
        for (const segment of segments) {
            const parts = segment.toLowerCase().split(connector);
            if (parts.length > 1) {
                // Reconstruct with original casing
                let pos = 0;
                for (const part of parts) {
                    const original = segment.substring(pos, pos + part.length);
                    if (original.trim()) {
                        newSegments.push(original.trim());
                    }
                    pos += part.length + connector.length;
                }
            } else {
                newSegments.push(segment);
            }
        }
        segments = newSegments;
    }

    // Limit to max steps
    return segments.slice(0, MAX_CHAIN_STEPS).filter((s) => s.trim().length > 0);
}

// ============================================================================
// Reference Resolution Between Steps
// ============================================================================

/**
 * Resolve "it" or implicit references based on previous step.
 */
export function resolveStepReferences(
    currentIntent: Intent,
    previousStep?: ChainStep
): Intent {
    if (!previousStep?.result?.filePath) {
        return currentIntent;
    }

    const prevPath = previousStep.result.filePath;

    // If OPEN_FILE with no fileName, use previous file
    if (currentIntent.intent === "OPEN_FILE") {
        const params = currentIntent.params as { fileName?: string };
        if (!params.fileName || params.fileName === "it") {
            const fileName = prevPath.split(/[/\\]/).pop() || "";
            return {
                ...currentIntent,
                params: { ...params, fileName },
            };
        }
    }

    // If EXPLAIN_FILE with no filePath, use previous file
    if (currentIntent.intent === "EXPLAIN_FILE") {
        const params = currentIntent.params as { filePath?: string };
        if (!params.filePath || params.filePath === "it") {
            return {
                ...currentIntent,
                params: { ...params, filePath: prevPath },
            };
        }
    }

    return currentIntent;
}

// ============================================================================
// Chain Executor
// ============================================================================

export class ChainExecutor {
    private ideAdapter: IDEAdapter;

    constructor(ideAdapter: IDEAdapter) {
        this.ideAdapter = ideAdapter;
    }

    /**
     * Execute a command chain sequentially.
     */
    async executeChain(
        chain: CommandChain,
        onStepUpdate?: (step: ChainStep) => void
    ): Promise<ChainResult> {
        logger.info("Executing chain", { id: chain.id, steps: chain.steps.length });

        chain.status = "validating";
        let previousStep: ChainStep | undefined;

        for (const step of chain.steps) {
            // Resolve references from previous step
            if (previousStep) {
                step.intent = resolveStepReferences(step.intent, previousStep);
            }

            // Validate step
            step.status = "validating";
            onStepUpdate?.(step);

            const validation = validateIntent(step.intent);
            step.validation = validation;

            if (!validation.valid) {
                step.status = "failed";
                chain.status = "failed";
                chain.error = `Step ${step.index + 1} validation failed: ${validation.errorCode}`;
                onStepUpdate?.(step);

                logger.warn("Chain failed at validation", {
                    step: step.index,
                    error: validation.errorCode,
                });

                return {
                    chain,
                    success: false,
                    message: chain.error,
                };
            }

            // Execute step
            step.status = "executing";
            chain.status = "executing";
            onStepUpdate?.(step);

            try {
                const result = await this.ideAdapter.execute(validation.intent!);
                step.result = result;

                if (!result.success) {
                    step.status = "failed";
                    chain.status = "failed";
                    chain.error = `Step ${step.index + 1} failed: ${result.message}`;
                    onStepUpdate?.(step);

                    logger.warn("Chain failed at execution", {
                        step: step.index,
                        error: result.message,
                    });

                    return {
                        chain,
                        success: false,
                        message: chain.error,
                    };
                }

                step.status = "success";
                chain.completedSteps++;
                onStepUpdate?.(step);

                logger.info("Chain step completed", {
                    step: step.index,
                    message: result.message,
                });

                previousStep = step;
            } catch (error) {
                step.status = "failed";
                chain.status = "failed";
                chain.error = `Step ${step.index + 1} error: ${error instanceof Error ? error.message : "Unknown"}`;
                onStepUpdate?.(step);

                return {
                    chain,
                    success: false,
                    message: chain.error,
                };
            }
        }

        chain.status = "completed";

        const successMessage = `Completed ${chain.completedSteps} action${chain.completedSteps > 1 ? "s" : ""}`;
        logger.info("Chain completed", { id: chain.id, steps: chain.completedSteps });

        return {
            chain,
            success: true,
            message: successMessage,
        };
    }
}

// ============================================================================
// Chain Builder
// ============================================================================

/**
 * Create a command chain from parsed intents.
 */
export function createChain(
    originalText: string,
    intents: Intent[]
): CommandChain {
    return {
        id: `chain-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        originalText,
        steps: intents.map((intent, index) => ({
            index,
            intent,
            status: "pending" as const,
        })),
        status: "parsing",
        completedSteps: 0,
    };
}

/**
 * Format chain for display.
 */
export function formatChainSummary(chain: CommandChain): string {
    const stepSummaries = chain.steps.map((step, i) => {
        const intent = step.intent;
        const icon = step.status === "success" ? "✅" : step.status === "failed" ? "❌" : "⏳";
        return `${icon} Step ${i + 1}: ${intent.intent}`;
    });

    return stepSummaries.join("\n");
}
