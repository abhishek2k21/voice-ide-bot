/**
 * Shared Types
 *
 * Core type definitions used across the application.
 */

// ============================================================================
// Intent Types
// ============================================================================

/** Allowed intent types for Phase 1-4 */
export type IntentType =
    // Phase 1: Core actions
    | "CREATE_FILE"
    | "CREATE_COMPONENT"
    | "EXPLAIN_FILE"
    | "OPEN_FILE"
    // Phase 3: Safer refactors
    | "RENAME_SYMBOL"
    | "EXTRACT_FUNCTION"
    | "REFORMAT_FILE"
    // Phase 4: Advanced intents
    | "SUMMARIZE_FILE"
    | "REFACTOR_FILE"
    | "FIND_BUGS"
    | "GENERATE_TESTS"
    // Phase 4.5: Confirmation
    | "CONFIRM"
    | "CANCEL"
    // Fallback for unrecognized intents
    | "UNKNOWN";

/** Parameters for CREATE_FILE intent */
export interface CreateFileParams {
    fileName: string;
    directory?: string;
    content?: string;
}

/** Parameters for CREATE_COMPONENT intent */
export interface CreateComponentParams {
    name: string;
    framework: "react" | "vue" | "angular";
    language: "typescript" | "javascript";
}

/** Parameters for EXPLAIN_FILE intent */
export interface ExplainFileParams {
    filePath?: string;
}

/** Parameters for OPEN_FILE intent */
export interface OpenFileParams {
    fileName: string;
    directory?: string;
}

/** Union of all intent params */
export type IntentParams =
    | CreateFileParams
    | CreateComponentParams
    | ExplainFileParams
    | OpenFileParams
    | SummarizeFileParams
    | RefactorFileParams
    | FindBugsParams
    | GenerateTestsParams;

/** Parameters for SUMMARIZE_FILE intent */
export interface SummarizeFileParams {
    filePath?: string;
    style?: "brief" | "detailed";
}

/** Parameters for REFACTOR_FILE intent */
export interface RefactorFileParams {
    filePath?: string;
    instructions: string; // e.g., "extract interface", "improve readability"
}

/** Parameters for FIND_BUGS intent */
export interface FindBugsParams {
    filePath?: string;
    description?: string; // Optional user hint about the bug
}

/** Parameters for GENERATE_TESTS intent */
export interface GenerateTestsParams {
    filePath?: string;
    framework?: "jest" | "vitest" | "mocha";
}

/** Raw intent from NLP adapter */
export interface Intent {
    intent: IntentType;
    confidence: number;
    params: IntentParams;
}

/** Validated intent ready for execution */
export interface ValidatedIntent extends Intent {
    validatedAt: number;
}

// ============================================================================
// Command Types
// ============================================================================

/** Command execution status */
export type CommandStatus = "pending" | "executing" | "completed" | "failed";

/** Command execution result */
export interface CommandResult {
    status: CommandStatus;
    success: boolean;
    message: string;
    data?: unknown;
    error?: string;
}

// ============================================================================
// Audio Types
// ============================================================================

/** Audio format specification */
export interface AudioFormat {
    sampleRate: number;
    channels: number;
    bitsPerSample: number;
}

// ============================================================================
// Execution Plans (Phase 4.3)
// ============================================================================

export type PlanStepType = "READ_FILE" | "WRITE_FILE" | "LLM_CALL" | "SPEAK";

export interface PlanStep {
    id: string;
    type: PlanStepType;
    description: string;
    params: any;
    status: "pending" | "running" | "completed" | "failed";
    result?: any;
}

export interface ExecutionPlan {
    id: string;
    intent: Intent; // Source intent
    steps: PlanStep[];
    status: "pending" | "running" | "completed" | "failed";
    requiresConfirmation?: boolean;
}

// ============================================================================
// Event Types
// ============================================================================

/** Application events */
export type AppEvent =
    | { type: "VOICE_START" }
    | { type: "VOICE_STOP" }
    | { type: "TRANSCRIPT"; payload: string }
    | { type: "INTENT_PARSED"; payload: Intent }
    | { type: "INTENT_VALIDATED"; payload: ValidatedIntent }
    | { type: "COMMAND_EXECUTED"; payload: CommandResult }
    | { type: "EXECUTION_PLAN_CREATED"; payload: ExecutionPlan } // New event
    | { type: "ERROR"; payload: { code: string; message: string } };

// ============================================================================
// Conversational Memory (Phase 4)
// ============================================================================

/** Single conversation history entry */
export interface ConversationHistoryEntry {
    transcript: string;
    intent: IntentType;
    result?: string;
    timestamp: number;
}

/** Conversation context for stateful commands */
export interface ConversationContext {
    /** Currently active file path */
    activeFile?: string;
    /** Last executed intent type */
    lastIntent?: IntentType;
    /** Last action result/response */
    lastResult?: string;
    /** Timestamp of last action */
    lastActionTimestamp?: number;
    /** Recent conversation history (last 5 exchanges) */
    recentHistory: ConversationHistoryEntry[];
}
