/**
 * Speech-to-Text Adapters
 *
 * Provides a unified interface for STT providers.
 * Phase 1 uses local Whisper via whisper-node.
 */

import { createLogger } from "@voice-ide-bot/infrastructure-logging";
import path from "node:path";
import fs from "node:fs/promises";
const logger = createLogger("STT");

export interface STTResult {
    /** Transcribed text */
    text: string;
    /** Confidence score (0-1) */
    confidence: number;
    /** Language detected */
    language?: string;
    /** Processing duration in ms */
    processingTimeMs?: number;
}

export interface STTAdapter {
    /** Provider name */
    readonly name: string;
    /** Initialize the adapter */
    initialize(): Promise<void>;
    /** Transcribe audio to text */
    transcribe(audioData: Float32Array, sampleRate: number): Promise<STTResult>;
    /** Check if adapter is ready */
    isReady(): boolean;
    /** Cleanup resources */
    dispose(): Promise<void>;
}

export interface LocalWhisperOptions {
    /** Model size: tiny, base, small, medium, large */
    modelSize?: "tiny" | "base" | "small" | "medium" | "large";
    /** Path to model files */
    modelPath?: string;
    /** Language hint */
    language?: string;
    /** Path to whisper executable (if using CLI) */
    whisperPath?: string;
}

/**
 * Local Whisper STT Adapter
 *
 * Uses whisper-node for local transcription.
 */
export class LocalWhisperAdapter implements STTAdapter {
    readonly name = "local-whisper";
    private ready = false;
    private options: Required<LocalWhisperOptions>;
    private whisper: any = null;

    constructor(options: LocalWhisperOptions = {}) {
        this.options = {
            modelSize: options.modelSize ?? "base",
            modelPath: options.modelPath ?? "",
            language: options.language ?? "en",
            whisperPath: options.whisperPath ?? "",
        };
    }

    async initialize(): Promise<void> {
        logger.info("Initializing Whisper STT adapter", {
            modelSize: this.options.modelSize,
        });

        // Skip whisper-node on Windows due to native binary issues
        // Use mock STT instead - text commands will work
        const isWindows = process.platform === "win32";

        if (isWindows) {
            logger.warn("Skipping whisper-node on Windows (native build required). Using mock STT.");
            this.whisper = null;
            this.ready = true;
            logger.info("Whisper STT adapter initialized (mock mode)");
            return;
        }

        try {
            // Try to import whisper-node
            // @ts-ignore
            const whisperModule = await import("whisper-node").catch(() => null);

            if (whisperModule) {
                this.whisper = whisperModule;
                logger.info("whisper-node loaded successfully");
            } else {
                logger.warn("whisper-node not available, will use fallback");
            }

            this.ready = true;
            logger.info("Whisper STT adapter initialized");
        } catch (error) {
            logger.error("Failed to initialize Whisper", { error });
            // Still mark as ready - we'll use a mock/fallback
            this.ready = true;
        }
    }

    async transcribe(audioData: Float32Array, sampleRate: number): Promise<STTResult> {
        if (!this.ready) {
            throw new Error("Whisper adapter not initialized");
        }

        const startTime = Date.now();
        logger.info("Starting transcription", {
            samples: audioData.length,
            sampleRate,
            durationMs: (audioData.length / sampleRate) * 1000,
        });

        try {
            // If whisper-node is available, use it
            if (this.whisper) {
                return await this.transcribeWithWhisperNode(audioData, sampleRate, startTime);
            }

            // Fallback: return placeholder result
            return this.createFallbackResult(audioData, sampleRate, startTime);
        } catch (error) {
            logger.error("Transcription failed", { error });
            return this.createFallbackResult(audioData, sampleRate, startTime);
        }
    }

    private async transcribeWithWhisperNode(
        audioData: Float32Array,
        sampleRate: number,
        startTime: number
    ): Promise<STTResult> {
        // Save audio to temp WAV file (whisper-node requires file input)
        const tempDir = process.env.TEMP || "/tmp";
        const tempFile = path.join(tempDir, `whisper-${Date.now()}.wav`);

        try {
            // Convert Float32 to WAV format
            await this.saveAsWav(audioData, sampleRate, tempFile);

            // Run whisper transcription
            const result = await (this.whisper.whisper(tempFile, {
                modelName: this.options.modelSize,
                language: this.options.language,
            }) as Promise<unknown>);

            const processingTimeMs = Date.now() - startTime;

            // Parse result
            const text = Array.isArray(result)
                ? (result as any[]).map((r: any) => r.speech).join(" ")
                : String(result);

            logger.info("Transcription complete", { text, processingTimeMs });

            return {
                text: text.trim(),
                confidence: 0.9, // whisper-node doesn't provide confidence
                language: this.options.language,
                processingTimeMs,
            };
        } finally {
            // Cleanup temp file
            try {
                await fs.unlink(tempFile);
            } catch {
                // Ignore cleanup errors
            }
        }
    }

    private createFallbackResult(
        audioData: Float32Array,
        sampleRate: number,
        startTime: number
    ): STTResult {
        const durationSec = audioData.length / sampleRate;
        const processingTimeMs = Date.now() - startTime;

        logger.warn("Using fallback transcription result");

        return {
            text: `[Audio captured: ${durationSec.toFixed(1)}s - Whisper not configured]`,
            confidence: 0.0,
            language: this.options.language,
            processingTimeMs,
        };
    }

    private async saveAsWav(
        audioData: Float32Array,
        sampleRate: number,
        filepath: string
    ): Promise<void> {
        // Simple WAV file format
        const numChannels = 1;
        const bitsPerSample = 16;
        const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
        const blockAlign = numChannels * (bitsPerSample / 8);

        // Convert Float32 to Int16
        const int16Data = new Int16Array(audioData.length);
        for (let i = 0; i < audioData.length; i++) {
            const sample = Math.max(-1, Math.min(1, audioData[i]));
            int16Data[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
        }

        const dataSize = int16Data.length * 2;
        const buffer = Buffer.alloc(44 + dataSize);

        // RIFF header
        buffer.write("RIFF", 0);
        buffer.writeUInt32LE(36 + dataSize, 4);
        buffer.write("WAVE", 8);

        // fmt chunk
        buffer.write("fmt ", 12);
        buffer.writeUInt32LE(16, 16);
        buffer.writeUInt16LE(1, 20); // PCM format
        buffer.writeUInt16LE(numChannels, 22);
        buffer.writeUInt32LE(sampleRate, 24);
        buffer.writeUInt32LE(byteRate, 28);
        buffer.writeUInt16LE(blockAlign, 30);
        buffer.writeUInt16LE(bitsPerSample, 32);

        // data chunk
        buffer.write("data", 36);
        buffer.writeUInt32LE(dataSize, 40);

        // Audio data
        const dataBuffer = Buffer.from(int16Data.buffer);
        dataBuffer.copy(buffer, 44);

        await fs.writeFile(filepath, buffer);
    }

    isReady(): boolean {
        return this.ready;
    }

    async dispose(): Promise<void> {
        this.ready = false;
        this.whisper = null;
        logger.info("Whisper STT adapter disposed");
    }
}

/**
 * Create a local Whisper STT adapter.
 */
export function createLocalWhisperAdapter(
    options?: LocalWhisperOptions
): STTAdapter {
    return new LocalWhisperAdapter(options);
}

// Re-export for convenience
export { createLocalWhisperAdapter as createDefaultSTTAdapter };
