/**
 * Plan Builder Module
 *
 * Converts intents into explicit execution plans.
 * Phase 3 Epic 3.2 - No execution without a plan.
 * Phase 4.3 - Agentic Lite (Multi-Step Plans)
 */

import { createLogger } from "@voice-ide-bot/infrastructure-logging";
import type {
    Intent,
    IntentType,
    ExecutionPlan,
    PlanStep
} from "@voice-ide-bot/shared-types";

const logger = createLogger("PlanBuilder");

// ============================================================================
// Step Generators
// ============================================================================

const DESTRUCTIVE_INTENTS: IntentType[] = [
    "CREATE_FILE",
    "CREATE_COMPONENT",
    "REFACTOR_FILE",
    "GENERATE_TESTS"
];

// ============================================================================
// Plan Builder
// ============================================================================

/**
 * Build an execution plan from a single intent
 */
export function buildPlan(intent: Intent): ExecutionPlan {
    const planId = `plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const steps: PlanStep[] = [];
    const params = intent.params as any;

    // Common Step: Read File (if applicable)
    if (params.filePath || params.fileName) {
        steps.push({
            id: `${planId}-step-read`,
            type: "READ_FILE",
            description: `Read content of ${params.filePath || params.fileName}`,
            params: { filePath: params.filePath || params.fileName },
            status: "pending"
        });
    }

    // Phase 4 Extensions
    // Special handling for Control Intents - they shouldn't generate execution plans
    if (intent.intent === "CONFIRM" || intent.intent === "CANCEL") {
        return {
            id: planId,
            intent,
            steps: [],
            status: "completed", // Immediate completion
            requiresConfirmation: false
        };
    }

    switch (intent.intent) {
        case "SUMMARIZE_FILE":
            steps.push({
                id: `${planId}-step-llm`,
                type: "LLM_CALL",
                description: `Generate ${params.style || "brief"} summary`,
                params: { promptType: "SUMMARIZE", style: params.style },
                status: "pending"
            });
            steps.push({
                id: `${planId}-step-speak`,
                type: "SPEAK",
                description: "Speak summary result",
                params: { textSource: "step-llm" },
                status: "pending"
            });
            break;

        case "REFACTOR_FILE":
            steps.push({
                id: `${planId}-step-llm`,
                type: "LLM_CALL",
                description: "Generate refactored code",
                params: { promptType: "REFACTOR", instructions: params.instructions },
                status: "pending"
            });
            steps.push({
                id: `${planId}-step-write`,
                type: "WRITE_FILE",
                description: "Apply refactoring changes",
                params: { filePath: params.filePath, contentSource: "step-llm" },
                status: "pending"
            });
            steps.push({
                id: `${planId}-step-speak`,
                type: "SPEAK",
                description: "Confirm refactoring complete",
                params: { text: "Refactoring applied successfully." },
                status: "pending"
            });
            break;

        case "FIND_BUGS":
            steps.push({
                id: `${planId}-step-llm`,
                type: "LLM_CALL",
                description: "Analyze file for bugs",
                params: { promptType: "FIND_BUGS", description: params.description },
                status: "pending"
            });
            steps.push({
                id: `${planId}-step-speak`,
                type: "SPEAK",
                description: "Report findings",
                params: { textSource: "step-llm" },
                status: "pending"
            });
            break;

        case "GENERATE_TESTS":
            steps.push({
                id: `${planId}-step-llm`,
                type: "LLM_CALL",
                description: `Generate ${params.framework || "jest"} tests`,
                params: { promptType: "GENERATE_TESTS", framework: params.framework },
                status: "pending"
            });
            steps.push({
                id: `${planId}-step-write`,
                type: "WRITE_FILE",
                description: "Save generated tests",
                params: {
                    filePath: params.filePath?.replace(/\.(ts|js|tsx|jsx)$/, ".test.$1") || "tests.ts",
                    contentSource: "step-llm"
                },
                status: "pending"
            });
            steps.push({
                id: `${planId}-step-speak`,
                type: "SPEAK",
                description: "Confirm tests generated",
                params: { text: "Test file created." },
                status: "pending"
            });
            break;

        // Default / Simple Intents (Phase 1 behavior preserved via steps)
        case "EXPLAIN_FILE":
            steps.push({
                id: `${planId}-step-llm`,
                type: "LLM_CALL",
                description: "Explain file content",
                params: { promptType: "EXPLAIN" },
                status: "pending"
            });
            steps.push({
                id: `${planId}-step-speak`,
                type: "SPEAK",
                description: "Speak explanation",
                params: { textSource: "step-llm" },
                status: "pending"
            });
            break;
    }

    const plan: ExecutionPlan = {
        id: planId,
        intent,
        steps,
        status: "pending",
        requiresConfirmation: (intent.confidence < 0.85 && intent.confidence >= 0.6) || DESTRUCTIVE_INTENTS.includes(intent.intent)
    };

    // If low confidence (< 0.6), normally we wouldn't even build a plan, 
    // but if we do, it definitely needs confirmation (or clarification strategy).

    return plan;
}

// ============================================================================
// Plan Formatting
// ============================================================================

/**
 * Format plan for display.
 */
export function formatPlanForDisplay(plan: ExecutionPlan): string {
    const lines: string[] = [
        `📋 Execution Plan (${plan.steps.length} steps)`,
        "",
    ];

    plan.steps.forEach((step, index) => {
        lines.push(`▶️ Step ${index + 1}: ${step.description}`);
    });

    return lines.join("\n");
}

/**
 * Format plan for speech output.
 */
export function formatPlanForSpeech(plan: ExecutionPlan): string {
    if (plan.steps.length === 1) {
        return `I will ${plan.steps[0].description.toLowerCase()}.`;
    }

    const actions = plan.steps.map((s, i) => `${i + 1}: ${s.description}`).join(", ");
    return `I will do ${plan.steps.length} things: ${actions}.`;
}

// ============================================================================
// Plan Validation
// ============================================================================

/**
 * Validate a plan before execution.
 */
export function validatePlan(plan: ExecutionPlan): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (plan.steps.length === 0) {
        errors.push("Plan has no steps");
    }

    if (plan.steps.length > 5) { // Increased limit for complex tasks
        errors.push("Plan exceeds maximum of 5 steps");
    }

    if (plan.status !== "pending") {
        errors.push(`Cannot execute plan in status: ${plan.status}`);
    }

    return {
        valid: errors.length === 0,
        errors,
    };
}

/**
 * Confirm a plan for execution.
 */
export function confirmPlan(plan: ExecutionPlan): ExecutionPlan {
    // Simplified for Phase 4.3 - no explicit confirmation state in shared types yet
    // logic kept for interface stability but just passing through
    logger.info("Plan ready for execution", { id: plan.id });
    return plan;
}

/**
 * Cancel a plan.
 */
export function cancelPlan(plan: ExecutionPlan): ExecutionPlan {
    logger.info("Plan cancelled", { id: plan.id });
    return {
        ...plan,
        status: "failed" // Mapping 'cancelled' to 'failed' as simple status
    };
}

/**
 * Mark plan step as completed.
 */
export function updatePlanStep(
    plan: ExecutionPlan,
    stepIndex: number,
    status: PlanStep["status"],
    error?: string
): ExecutionPlan {
    const steps = plan.steps.map((step, i) =>
        i === stepIndex ? { ...step, status, error } : step
    );

    const allCompleted = steps.every((s) => s.status === "completed");
    const anyFailed = steps.some((s) => s.status === "failed");

    return {
        ...plan,
        steps,
        status: anyFailed ? "failed" : allCompleted ? "completed" : plan.status,
    };
}
