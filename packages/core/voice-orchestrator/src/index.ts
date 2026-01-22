/**
 * Voice Orchestrator
 *
 * The central brain that coordinates voice input, NLP, planning, and execution.
 * Phase 5.1
 */

import { createLogger } from "@voice-ide-bot/infrastructure-logging";
import {
    AppEvent,
    ExecutionPlan,
} from "@voice-ide-bot/shared-types";
import { NLPAdapter } from "@voice-ide-bot/adapters-nlp";
import { buildPlan } from "@voice-ide-bot/core-plan-builder";
import { PlanExecutor } from "@voice-ide-bot/core-command-orchestration";
import { TTSAdapter } from "@voice-ide-bot/tts-adapters";

const logger = createLogger("VoiceOrchestrator");

export enum VoiceState {
    IDLE = "IDLE",
    LISTENING = "LISTENING",
    PROCESSING = "PROCESSING",
    WAITING_FOR_CONFIRMATION = "WAITING_FOR_CONFIRMATION",
    EXECUTING = "EXECUTING",
    SPEAKING = "SPEAKING",
    ERROR = "ERROR"
}

export interface OrchestratorOptions {
    nlp: NLPAdapter;
    executor: PlanExecutor;
    tts: TTSAdapter;
}

export class VoiceOrchestrator {
    private state: VoiceState = VoiceState.IDLE;
    private dependencies: OrchestratorOptions;
    private currentPlan: ExecutionPlan | null = null;
    private confirmationTimeout: NodeJS.Timeout | null = null;
    private readonly CONFIRMATION_TIMEOUT_MS = 10000; // 10 seconds
    private onStateChangeCallback?: (state: VoiceState) => void;

    constructor(options: OrchestratorOptions) {
        this.dependencies = options;
        logger.info("VoiceOrchestrator initialized");
    }

    public onStateChange(callback: (state: VoiceState) => void) {
        this.onStateChangeCallback = callback;
    }

    public getState(): VoiceState {
        return this.state;
    }

    /**
     * Main event handler for the state machine
     */
    public async handleEvent(event: AppEvent): Promise<void> {
        logger.info(`Handling event: ${event.type}`, { currentState: this.state });

        switch (event.type) {
            case "VOICE_START":
                if (this.state === VoiceState.IDLE || this.state === VoiceState.SPEAKING) {
                    this.transitionTo(VoiceState.LISTENING);
                }
                break;

            case "VOICE_STOP":
                // Usually followed by TRANSCRIPT or silence
                break;

            case "TRANSCRIPT":
                if (this.state === VoiceState.LISTENING || this.state === VoiceState.WAITING_FOR_CONFIRMATION) {
                    await this.processTranscript(event.payload);
                }
                break;

            case "ERROR":
                this.handleError(event.payload.message);
                break;
        }
    }

    private transitionTo(newState: VoiceState) {
        // Cleanup on exit of WAITING_FOR_CONFIRMATION
        if (this.state === VoiceState.WAITING_FOR_CONFIRMATION && newState !== VoiceState.WAITING_FOR_CONFIRMATION) {
            this.clearConfirmationTimeout();
        }

        logger.info(`State Transition: ${this.state} -> ${newState}`);
        this.state = newState;
        if (this.onStateChangeCallback) {
            this.onStateChangeCallback(newState);
        }
    }

    private async processTranscript(text: string) {
        if (!text.trim()) return;

        // If waiting for confirmation, check for yes/no
        if (this.state === VoiceState.WAITING_FOR_CONFIRMATION) {
            await this.handleConfirmationResponse(text);
            return;
        }

        this.transitionTo(VoiceState.PROCESSING);

        try {
            // 1. NLP
            const intent = await this.dependencies.nlp.parseIntent(text);

            if (intent.intent === "UNKNOWN") {
                await this.speak("I didn't understand that command.");
                this.transitionTo(VoiceState.IDLE);
                return;
            }

            // 2. Build Plan
            const plan = buildPlan(intent);
            this.currentPlan = plan;

            // 3. Check Confirmation
            if (plan.requiresConfirmation) {
                await this.askForConfirmation(plan);
            } else {
                await this.executePlan(plan);
            }

        } catch (error: any) {
            await this.handleError(error.message || "Error processing command");
        }
    }

    private startConfirmationTimeout() {
        this.clearConfirmationTimeout();
        this.confirmationTimeout = setTimeout(async () => {
            if (this.state === VoiceState.WAITING_FOR_CONFIRMATION) {
                logger.info("Confirmation timeout");
                this.currentPlan = null;
                // Transition first to clear state
                this.transitionTo(VoiceState.IDLE);
                // Then speak (async)
                await this.dependencies.tts.speak("I didn't hear a confirmation, so I won't make any changes.");
            }
        }, this.CONFIRMATION_TIMEOUT_MS);
    }

    private clearConfirmationTimeout() {
        if (this.confirmationTimeout) {
            clearTimeout(this.confirmationTimeout);
            this.confirmationTimeout = null;
        }
    }

    private buildConfirmationPrompt(plan: ExecutionPlan): string {
        const intent = plan.intent;
        const params = intent.params as any;

        switch (intent.intent) {
            case "REFACTOR_FILE":
                return `I am about to refactor ${params.filePath || "the file"} with instructions: ${params.instructions}. Should I proceed?`;
            case "GENERATE_TESTS":
                return `I will generate ${params.framework || "test"} files for ${params.filePath || "this code"}. Ready?`;
            case "FIND_BUGS":
                return `I'll analyze ${params.filePath || "the file"} for bugs. This might take a moment. Okay?`;
            case "CREATE_FILE":
                return `I will create a new file named ${params.fileName}. Confirm?`;
            case "create_component" as any: // Type case correction if needed, checking shared-types
            case "CREATE_COMPONENT":
                return `I'm creating a ${params.framework} component named ${params.name}. Should I do it?`;
            default:
                return "Should I proceed with this action?";
        }
    }

    private async askForConfirmation(plan: ExecutionPlan) {
        const prompt = this.buildConfirmationPrompt(plan);
        await this.speak(prompt);

        this.transitionTo(VoiceState.WAITING_FOR_CONFIRMATION);
        this.startConfirmationTimeout();
    }

    private async handleConfirmationResponse(text: string) {
        // Simple heuristic for now, better NLP later
        const lower = text.toLowerCase();
        const isYes = lower.includes("yes") || lower.includes("sure") || lower.includes("proceed") || lower.includes("confirm") || lower.includes("do it");
        const isNo = lower.includes("no") || lower.includes("cancel") || lower.includes("stop") || lower.includes("don't");

        if (isYes) {
            if (this.currentPlan) {
                await this.speak("Proceeding.");
                await this.executePlan(this.currentPlan);
            } else {
                this.transitionTo(VoiceState.IDLE);
            }
        } else if (isNo) {
            const response = this.generateResponse("CANCEL");
            await this.speak(response);
            this.currentPlan = null;
            this.transitionTo(VoiceState.IDLE);
        } else {
            // Unclear response
            await this.speak("Please say yes or no.");
            // Stay in WAITING
        }
    }

    private async executePlan(plan: ExecutionPlan) {
        this.transitionTo(VoiceState.EXECUTING);

        try {
            const result = await this.dependencies.executor.executePlan(plan);

            this.transitionTo(VoiceState.IDLE);

            if (result.status === "completed") {
                const response = this.generateResponse("SUCCESS", plan, result.message);
                await this.speak(response);
            } else {
                await this.handleError(result.message);
            }
        } catch (error: any) {
            await this.handleError(error.message);
        }
    }

    private generateResponse(type: "SUCCESS" | "CANCEL" | "ERROR", plan?: ExecutionPlan, detail?: string): string {
        if (type === "CANCEL") {
            return "Okay, I won't make any changes. What would you like to do instead?";
        }

        if (type === "ERROR") {
            return `I ran into an issue: ${detail}. Should I try something else?`;
        }

        if (type === "SUCCESS" && plan) {
            const intent = plan.intent;
            const params = intent.params as any;

            switch (intent.intent) {
                case "REFACTOR_FILE":
                    return `Refactoring complete. ${detail || "The file is updated."} Anything else?`;
                case "GENERATE_TESTS":
                    return `Tests generated for ${params.filePath || "the file"}. Would you like to run them?`;
                case "FIND_BUGS":
                    return `I've finished analyzing. ${detail || "Check the output window."}`;
                case "CREATE_FILE":
                    return `File ${params.fileName} created. Ready for next instructions.`;
                case "CREATE_COMPONENT":
                    return `${params.name} component is ready. What's next?`;
                default:
                    return `Done. ${detail || ""} What's next?`;
            }
        }

        return "Done.";
    }

    private async speak(text: string) {
        // const previousState = this.state; // Unused for now
        this.transitionTo(VoiceState.SPEAKING);
        await this.dependencies.tts.speak(text);

        // Return to IDLE after speaking to close the loop
        // But if we called speak from within a transition logic, we need to be careful.
        // For now, assume speak blocks and then we are IDLE unless waiting.
        if (this.state === VoiceState.SPEAKING) {
            this.transitionTo(VoiceState.IDLE);
        }
    }

    private async handleError(message: string) {
        logger.error("Orchestrator Error", { message });
        this.transitionTo(VoiceState.ERROR);
        await this.speak(`Error: ${message}`);
        this.transitionTo(VoiceState.IDLE);
    }
}
