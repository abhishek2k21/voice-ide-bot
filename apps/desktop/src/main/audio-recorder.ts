/**
 * Voice-Activated IDE Bot - Audio Recorder
 *
 * Full pipeline with Indian accent normalization.
 * Phase 2: Context + Clarification + Robustness + Accent Support.
 */

import { createLogger } from "@voice-ide-bot/infrastructure-logging";
import {
    createLocalWhisperAdapter,
    STTAdapter,
} from "@voice-ide-bot/adapters-stt";
import { createOllamaAdapter, NLPAdapter } from "@voice-ide-bot/adapters-nlp";
import {
    createAntigravityAdapter,
    IDEAdapter,
    IDEActionResult,
} from "@voice-ide-bot/adapters-ide";
import {
    validateIntent,
    ValidationResult,
    PlanExecutor,
} from "@voice-ide-bot/core-command-orchestration";
import { VoiceOrchestrator } from "@voice-ide-bot/voice-orchestrator";
import { createTTSAdapter } from "@voice-ide-bot/tts-adapters";
import {
    getContextManager,
    IDEContext,
} from "@voice-ide-bot/core-context-management";
import {
    getClarificationManager,
    checkNeedsClarification,
    applyClarification,
} from "@voice-ide-bot/core-clarification";
import { getConversationMemory } from "@voice-ide-bot/core-conversation-memory";
import {
    getVAD,
    resetVAD,
    VADEvent,
    VADState,
    normalizeTranscript,
    likelyContainsCommand,
} from "@voice-ide-bot/core-audio-processing";
import type { Intent } from "@voice-ide-bot/shared-types";
import path from "node:path";
import fs from "node:fs/promises";
import { app, BrowserWindow } from "electron";

const logger = createLogger("AudioRecorder");

export interface AudioChunk {
    data: Float32Array;
    sampleRate: number;
    timestamp: number;
}

export interface AudioRecorderOptions {
    chunkDurationMs?: number;
    saveAudioSamples?: boolean;
    audioSamplesDir?: string;
    workspaceRoot?: string;
    enableVAD?: boolean;
    vadSilenceTimeoutMs?: number;
    /** Enable Indian accent normalization */
    enableNormalization?: boolean;
}

export class AudioRecorder {
    private isRecording = false;
    private audioBuffer: Float32Array[] = [];
    private options: Required<AudioRecorderOptions>;
    private onTranscriptCallback?: (transcript: string) => void;
    private onIntentCallback?: (intent: Intent) => void;
    private onValidatedIntentCallback?: (result: ValidationResult) => void;
    private onActionCallback?: (result: IDEActionResult) => void;
    private onVADStateCallback?: (state: VADState) => void;
    private sttAdapter: STTAdapter | null = null;
    private nlpAdapter: NLPAdapter | null = null;
    private ideAdapter: IDEAdapter | null = null;
    private orchestrator: VoiceOrchestrator | null = null;
    private initPromise: Promise<void> | null = null;
    private speechDetected = false;
    private lastSampleRate = 16000;
    private sttAvailable = false;
    private nlpAvailable = false;

    constructor(options: AudioRecorderOptions = {}) {
        this.options = {
            chunkDurationMs: options.chunkDurationMs ?? 3000,
            saveAudioSamples: options.saveAudioSamples ?? true,
            audioSamplesDir:
                options.audioSamplesDir ??
                path.join(app.getPath("userData"), "audio-samples"),
            workspaceRoot: options.workspaceRoot ?? process.cwd(),
            enableVAD: options.enableVAD ?? true,
            vadSilenceTimeoutMs: options.vadSilenceTimeoutMs ?? 1500,
            enableNormalization: options.enableNormalization ?? true,
        };

        if (this.options.enableVAD) {
            const vad = getVAD({ silenceTimeoutMs: this.options.vadSilenceTimeoutMs });
            vad.onEvent((event: VADEvent) => this.handleVADEvent(event));
        }
    }

    private async initializeAdapters(): Promise<void> {
        if (
            this.sttAdapter?.isReady() &&
            this.nlpAdapter?.isReady() &&
            this.ideAdapter?.isConnected()
        ) {
            return;
        }

        if (!this.initPromise) {
            this.initPromise = (async () => {
                // STT initialization (non-fatal on failure)
                try {
                    this.sttAdapter = createLocalWhisperAdapter({ modelSize: "base", language: "en" });
                    await this.sttAdapter.initialize();
                    this.sttAvailable = true;
                    logger.info("[STT] Whisper available");
                } catch (err) {
                    this.sttAvailable = false;
                    logger.warn("[STT] Whisper unavailable, continuing WITHOUT voice", {
                        error: err instanceof Error ? err.message : String(err)
                    });
                }

                // NLP initialization (non-fatal on failure)
                try {
                    this.nlpAdapter = createOllamaAdapter({ model: "mistral", baseUrl: "http://localhost:11434" });
                    await this.nlpAdapter.initialize();
                    this.nlpAvailable = this.nlpAdapter.isReady();
                    logger.info("[NLP] Ollama adapter initialized", { available: this.nlpAvailable });
                } catch (err) {
                    this.nlpAvailable = false;
                    logger.warn("[NLP] Ollama unavailable, will use mock intents", {
                        error: err instanceof Error ? err.message : String(err)
                    });
                }

                // IDE adapter (non-fatal on failure)
                try {
                    this.ideAdapter = createAntigravityAdapter();
                    await this.ideAdapter.initialize(this.options.workspaceRoot);
                    logger.info("[IDEAdapter] Antigravity adapter initialized");
                } catch (err) {
                    logger.warn("[IDEAdapter] Failed to initialize", {
                        error: err instanceof Error ? err.message : String(err)
                    });
                }

                // Phase 5: Voice Orchestrator Initialization
                try {
                    // 1. TTS
                    const ttsAdapter = createTTSAdapter();

                    // 2. Executor
                    if (this.nlpAdapter && this.ideAdapter) {
                        const executor = new PlanExecutor({
                            nlpAdapter: this.nlpAdapter,
                            ideAdapter: this.ideAdapter,
                            ttsAdapter
                        });

                        // 3. Orchestrator
                        this.orchestrator = new VoiceOrchestrator({
                            nlp: this.nlpAdapter,
                            executor,
                            tts: ttsAdapter
                        });

                        // Wire up state changes to UI
                        this.orchestrator.onStateChange((state) => {
                            BrowserWindow.getAllWindows().forEach((win) => {
                                win.webContents.send("voice:state", state);
                            });
                        });

                        logger.info("[VoiceOrchestrator] Initialized successfully");
                    } else {
                        logger.warn("[VoiceOrchestrator] Skipped - dependencies missing", {
                            hasNLP: !!this.nlpAdapter,
                            hasIDE: !!this.ideAdapter
                        });
                    }
                } catch (err) {
                    logger.error("[VoiceOrchestrator] Failed to initialize", { error: err });
                }

                logger.info("All adapters initialized", {
                    sttAvailable: this.sttAvailable,
                    nlpAvailable: this.nlpAvailable
                });
            })();
        }

        await this.initPromise;
    }

    async start(): Promise<void> {
        this.isRecording = true;
        this.audioBuffer = [];
        this.speechDetected = false;
        resetVAD();
        logger.info("Audio recording started");
        await this.initializeAdapters();

        if (this.options.saveAudioSamples) {
            try {
                await fs.mkdir(this.options.audioSamplesDir, { recursive: true });
            } catch { }
        }
    }

    async stop(): Promise<void> {
        this.isRecording = false;
        this.audioBuffer = [];
        this.speechDetected = false;
        resetVAD();
        logger.info("Audio recording stopped");
    }

    isActive(): boolean {
        return this.isRecording;
    }

    async addChunk(chunk: AudioChunk): Promise<void> {
        if (!this.isRecording) return;

        const clarificationManager = getClarificationManager();
        if (clarificationManager.isPending()) return;

        this.lastSampleRate = chunk.sampleRate;

        if (this.options.enableVAD) {
            const vad = getVAD();
            const state = vad.processAudio(chunk.data);

            if (this.onVADStateCallback) this.onVADStateCallback(state);

            BrowserWindow.getAllWindows().forEach((win) => {
                win.webContents.send("vad:state", state);
            });

            if (state.isSpeaking || this.speechDetected) {
                this.audioBuffer.push(chunk.data);
                this.speechDetected = true;
            }
        } else {
            this.audioBuffer.push(chunk.data);
            const totalSamples = this.audioBuffer.reduce((sum, buf) => sum + buf.length, 0);
            const durationMs = (totalSamples / chunk.sampleRate) * 1000;
            if (durationMs >= this.options.chunkDurationMs) {
                await this.processBufferedAudio(chunk.sampleRate);
            }
        }
    }

    private handleVADEvent(event: VADEvent): void {
        if (event.type === "speech-end") {
            BrowserWindow.getAllWindows().forEach((win) => {
                win.webContents.send("vad:speech-end", { durationMs: event.durationMs });
            });
            this.processBufferedAudio(this.lastSampleRate);
            this.speechDetected = false;
        } else if (event.type === "speech-start") {
            if (this.orchestrator) {
                this.orchestrator.handleEvent({ type: "VOICE_START" });
            }
            BrowserWindow.getAllWindows().forEach((win) => {
                win.webContents.send("vad:speech-start");
            });
        } else if (event.type === "noise-rejected") {
            this.audioBuffer = [];
            this.speechDetected = false;
        }
    }

    onTranscript(callback: (transcript: string) => void): void {
        this.onTranscriptCallback = callback;
    }

    onIntent(callback: (intent: Intent) => void): void {
        this.onIntentCallback = callback;
    }

    onValidatedIntent(callback: (result: ValidationResult) => void): void {
        this.onValidatedIntentCallback = callback;
    }

    onAction(callback: (result: IDEActionResult) => void): void {
        this.onActionCallback = callback;
    }

    onVADState(callback: (state: VADState) => void): void {
        this.onVADStateCallback = callback;
    }

    /**
     * Process a text command directly (bypasses voice/STT).
     * Used for text-only demo mode when Whisper is unavailable.
     */
    async processTextCommand(text: string): Promise<void> {
        if (!text || text.trim().length === 0) {
            logger.warn("Empty text command received");
            return;
        }

        logger.info("Processing text command", { text });

        // Ensure adapters are initialized
        await this.initializeAdapters();

        // Apply normalization if enabled
        let normalizedText = text;
        if (this.options.enableNormalization) {
            const normResult = normalizeTranscript(text);
            normalizedText = normResult.normalized;
            if (normResult.changed) {
                logger.info("Text normalized", { original: text, normalized: normalizedText });
            }
        }

        // Emit as transcript
        if (this.onTranscriptCallback) {
            this.onTranscriptCallback(normalizedText);
        }

        // Check if likely a command
        if (!likelyContainsCommand(normalizedText)) {
            logger.info("Text doesn't appear to contain command, trying anyway");
        }

        // Get context
        const contextManager = getContextManager();
        const context = contextManager.getContext();

        // Get conversation memory and resolve pronouns (Phase 4.1)
        const conversationMemory = getConversationMemory();
        const resolvedText = conversationMemory.resolvePronoun(normalizedText);
        if (resolvedText !== normalizedText) {
            logger.info("Resolved pronouns", { original: normalizedText, resolved: resolvedText });
            normalizedText = resolvedText;
        }

        // NLP parsing
        let intent: Intent | null = null;
        try {
            if (this.nlpAdapter?.isReady()) {
                intent = await this.nlpAdapter.parseIntent(normalizedText);
                if (this.onIntentCallback && intent) {
                    this.onIntentCallback(intent);
                }
            } else {
                logger.warn("NLP adapter not ready - Ollama may not be running");
                // Emit a mock intent for demo
                intent = this.createMockIntent(normalizedText);
                if (intent && this.onIntentCallback) {
                    this.onIntentCallback(intent);
                }
            }
        } catch (error) {
            logger.error("Intent parsing failed", { error });
            // Fallback to mock intent
            intent = this.createMockIntent(normalizedText);
            if (intent && this.onIntentCallback) {
                this.onIntentCallback(intent);
            }
        }

        if (!intent) {
            logger.warn("No intent parsed from text");
            return;
        }

        // Context resolution
        intent = this.resolveContextReferences(intent, context);

        // Clarification check
        const clarificationManager = getClarificationManager();
        const resolved = contextManager.resolveFile(
            (intent.params as { fileName?: string })?.fileName || ""
        );

        const clarificationCheck = checkNeedsClarification(intent, {
            alternatives: resolved.alternatives,
        });

        if (clarificationCheck.needsClarification && clarificationCheck.request) {
            const response = await clarificationManager.requestClarification(clarificationCheck.request);
            if (response.cancelled) return;
            const clarifiedIntent = applyClarification(response, clarificationCheck.request);
            if (!clarifiedIntent) return;
            intent = clarifiedIntent;
        }

        // Validation
        if (!intent) {
            logger.warn("No intent to validate");
            return;
        }
        const validationResult = validateIntent(intent);
        if (this.onValidatedIntentCallback) {
            this.onValidatedIntentCallback(validationResult);
        }

        // Execution
        if (validationResult.valid && validationResult.intent) {
            try {
                if (this.ideAdapter?.isConnected()) {
                    const actionResult = await this.ideAdapter.execute(validationResult.intent);
                    if (this.onActionCallback) {
                        this.onActionCallback(actionResult);
                    }

                    // Record intent in conversation memory (Phase 4.1)
                    conversationMemory.recordIntent(
                        normalizedText,
                        validationResult.intent.intent,
                        actionResult.message
                    );

                    // Update active file if relevant
                    const params = validationResult.intent.params as { filePath?: string; fileName?: string };
                    if (params.filePath) {
                        conversationMemory.setActiveFile(params.filePath);
                    } else if (params.fileName) {
                        conversationMemory.setActiveFile(params.fileName);
                    }
                }
            } catch (error) {
                logger.error("IDE action failed", { error });
            }
        }
    }

    /**
     * Create a mock intent from text for demo when NLP is unavailable.
     */
    private createMockIntent(text: string): Intent | null {
        const lowerText = text.toLowerCase();

        if (lowerText.includes("explain") && (lowerText.includes("file") || lowerText.includes("this"))) {
            const contextManager = getContextManager();
            const context = contextManager.getContext();
            return {
                intent: "EXPLAIN_FILE",
                confidence: 0.9,
                params: { filePath: context.activeFile || "current" },
            };
        }

        if (lowerText.includes("create") && lowerText.includes("file")) {
            const match = lowerText.match(/create\s+(?:a\s+)?(?:new\s+)?file\s+(?:called\s+)?(\w+(?:\.\w+)?)/);
            return {
                intent: "CREATE_FILE",
                confidence: 0.85,
                params: { fileName: match?.[1] || "untitled.ts", directory: "." },
            };
        }

        if (lowerText.includes("open") && lowerText.includes("file")) {
            const match = lowerText.match(/open\s+(?:the\s+)?(?:file\s+)?(\w+(?:\.\w+)?)/);
            return {
                intent: "OPEN_FILE",
                confidence: 0.85,
                params: { fileName: match?.[1] || "index.ts" },
            };
        }

        logger.warn("Could not create mock intent from text", { text });
        return null;
    }


    private async processBufferedAudio(sampleRate: number): Promise<void> {
        if (this.audioBuffer.length === 0) return;

        const totalLength = this.audioBuffer.reduce((sum, buf) => sum + buf.length, 0);
        const mergedAudio = new Float32Array(totalLength);
        let offset = 0;
        for (const chunk of this.audioBuffer) {
            mergedAudio.set(chunk, offset);
            offset += chunk.length;
        }
        this.audioBuffer = [];

        if (this.options.saveAudioSamples) {
            await this.saveAudioSample(mergedAudio, sampleRate);
        }

        // Step 1: STT
        let transcript = "";
        try {
            if (this.sttAdapter?.isReady()) {
                const result = await this.sttAdapter.transcribe(mergedAudio, sampleRate);
                transcript = result.text;
            } else {
                return;
            }
        } catch (error) {
            logger.error("Transcription failed", { error });
            return;
        }

        if (!transcript || transcript.startsWith("[")) return;

        // Step 2: Indian Accent Normalization (Epic 2.4)
        let normalizedTranscript = transcript;
        if (this.options.enableNormalization) {
            const normResult = normalizeTranscript(transcript);
            normalizedTranscript = normResult.normalized;

            if (normResult.changed) {
                logger.info("Transcript normalized", {
                    original: transcript,
                    normalized: normalizedTranscript,
                    rules: normResult.appliedRules,
                });

                // Send both original and normalized to UI
                BrowserWindow.getAllWindows().forEach((win) => {
                    win.webContents.send("transcript:normalized", {
                        original: transcript,
                        normalized: normalizedTranscript,
                    });
                });
            }
        }

        // Emit transcript (normalized)
        if (this.onTranscriptCallback) {
            this.onTranscriptCallback(normalizedTranscript);
        }

        // Quick check if likely a command
        if (!likelyContainsCommand(normalizedTranscript)) {
            logger.debug("Transcript doesn't appear to contain command, skipping NLP");
            return;
        }

        // Step 3: Context
        const contextManager = getContextManager();
        const context = contextManager.getContext();

        // PHASE 5: DELEGATE TO ORCHESTRATOR
        if (this.orchestrator) {
            logger.info("Delegating to VoiceOrchestrator");
            await this.orchestrator.handleEvent({
                type: "TRANSCRIPT",
                payload: normalizedTranscript
            });
            return;
        }

        // --- LEGACY PATH (Phase 1-4) ---

        // Step 4: NLP (with normalized transcript)
        let intent: Intent | null = null;
        try {
            if (this.nlpAdapter?.isReady()) {
                intent = await this.nlpAdapter.parseIntent(normalizedTranscript);
                if (this.onIntentCallback) this.onIntentCallback(intent);
            } else {
                return;
            }
        } catch (error) {
            logger.error("Intent parsing failed", { error });
            return;
        }

        if (!intent) return;

        // Step 5: Context resolution
        intent = this.resolveContextReferences(intent, context);

        // Step 6: Clarification
        const clarificationManager = getClarificationManager();
        const resolved = contextManager.resolveFile(
            (intent.params as { fileName?: string })?.fileName || ""
        );

        const clarificationCheck = checkNeedsClarification(intent, {
            alternatives: resolved.alternatives,
        });

        if (clarificationCheck.needsClarification && clarificationCheck.request) {
            const response = await clarificationManager.requestClarification(clarificationCheck.request);
            if (response.cancelled) return;
            const clarifiedIntent = applyClarification(response, clarificationCheck.request);
            if (!clarifiedIntent) return;
            intent = clarifiedIntent;
        }

        // Step 7: Validation
        if (!intent) {
            logger.warn("No intent to validate");
            return;
        }
        const validationResult = validateIntent(intent);
        if (this.onValidatedIntentCallback) this.onValidatedIntentCallback(validationResult);

        // Step 8: Execution
        if (validationResult.valid && validationResult.intent) {
            try {
                if (this.ideAdapter?.isConnected()) {
                    const actionResult = await this.ideAdapter.execute(validationResult.intent);
                    if (this.onActionCallback) this.onActionCallback(actionResult);
                }
            } catch (error) {
                logger.error("IDE action failed", { error });
            }
        }
    }

    private resolveContextReferences(intent: Intent, context: IDEContext): Intent {
        const contextManager = getContextManager();

        if (intent.intent === "EXPLAIN_FILE") {
            const params = intent.params as { filePath?: string };
            if (!params.filePath || params.filePath === "current" || params.filePath === "this") {
                if (context.activeFile) {
                    return { ...intent, params: { ...params, filePath: context.activeFile } };
                }
            } else {
                const resolved = contextManager.resolveFile(params.filePath);
                if (resolved.path && resolved.confidence > 0.5) {
                    return { ...intent, params: { ...params, filePath: resolved.path } };
                }
            }
        }

        if (intent.intent === "OPEN_FILE") {
            const params = intent.params as { fileName?: string };
            if (params.fileName) {
                const resolved = contextManager.resolveFile(params.fileName);
                if (resolved.path && resolved.confidence > 0.7) {
                    return {
                        ...intent,
                        params: { ...params, fileName: path.basename(resolved.path), directory: path.dirname(resolved.path) },
                    };
                }
            }
        }

        if (intent.intent === "CREATE_FILE") {
            const params = intent.params as { directory?: string };
            if (params.directory === "here" || params.directory === "current") {
                if (context.activeFile) {
                    const fileParams = params as any;
                    return { ...intent, params: { ...params, directory: path.dirname(context.activeFile), fileName: fileParams.fileName || "untitled" } };
                }
            }
        }

        return intent;
    }

    private async saveAudioSample(audio: Float32Array, _sampleRate: number): Promise<void> {
        try {
            const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
            const filepath = path.join(this.options.audioSamplesDir, `sample-${timestamp}.raw`);
            await fs.writeFile(filepath, Buffer.from(audio.buffer));
        } catch { }
    }
}

let recorderInstance: AudioRecorder | null = null;

export function getAudioRecorder(options?: AudioRecorderOptions): AudioRecorder {
    if (!recorderInstance) {
        recorderInstance = new AudioRecorder(options);
    }
    return recorderInstance;
}
