/**
 * Voice Activity Detection (VAD) Module
 *
 * Detects speech start/end for auto-stop functionality.
 * Phase 2 Epic 2.3 - Voice Robustness.
 */

import { createLogger } from "@voice-ide-bot/infrastructure-logging";

const logger = createLogger("VAD");

// ============================================================================
// Types
// ============================================================================

export interface VADOptions {
    /** Energy threshold for speech detection (0-1) */
    energyThreshold?: number;
    /** Silence duration to trigger speech end (ms) */
    silenceTimeoutMs?: number;
    /** Minimum speech duration to be valid (ms) */
    minSpeechDurationMs?: number;
    /** Sample rate for audio */
    sampleRate?: number;
    /** Window size for energy calculation (samples) */
    windowSize?: number;
}

export type VADEvent =
    | { type: "speech-start" }
    | { type: "speech-end"; durationMs: number }
    | { type: "silence" }
    | { type: "noise-rejected"; reason: string };

export interface VADState {
    /** Whether speech is currently detected */
    isSpeaking: boolean;
    /** Current audio energy level (0-1) */
    energyLevel: number;
    /** Timestamp when speech started */
    speechStartTime: number | null;
    /** Time since last speech detected */
    silenceDurationMs: number;
}

// ============================================================================
// VAD Implementation
// ============================================================================

export class VoiceActivityDetector {
    private options: Required<VADOptions>;
    private isSpeaking = false;
    private speechStartTime: number | null = null;
    private lastSpeechTime: number | null = null;
    private eventCallback?: (event: VADEvent) => void;
    private energyLevel = 0;

    constructor(options: VADOptions = {}) {
        this.options = {
            energyThreshold: options.energyThreshold ?? 0.02,
            silenceTimeoutMs: options.silenceTimeoutMs ?? 1500,
            minSpeechDurationMs: options.minSpeechDurationMs ?? 300,
            sampleRate: options.sampleRate ?? 16000,
            windowSize: options.windowSize ?? 1024,
        };
    }

    /**
     * Set callback for VAD events.
     */
    onEvent(callback: (event: VADEvent) => void): void {
        this.eventCallback = callback;
    }

    /**
     * Process audio samples and detect speech activity.
     */
    processAudio(samples: Float32Array): VADState {
        const energy = this.calculateEnergy(samples);
        this.energyLevel = energy;
        const now = Date.now();

        const isSpeech = energy > this.options.energyThreshold;

        if (isSpeech) {
            if (!this.isSpeaking) {
                // Speech started
                this.isSpeaking = true;
                this.speechStartTime = now;
                logger.debug("Speech started", { energy });
                this.emit({ type: "speech-start" });
            }
            this.lastSpeechTime = now;
        } else if (this.isSpeaking) {
            // Check for silence timeout
            const silenceDuration = now - (this.lastSpeechTime || now);

            if (silenceDuration >= this.options.silenceTimeoutMs) {
                // Speech ended
                const speechDuration = now - (this.speechStartTime || now);

                if (speechDuration >= this.options.minSpeechDurationMs) {
                    logger.info("Speech ended", { durationMs: speechDuration });
                    this.emit({ type: "speech-end", durationMs: speechDuration });
                } else {
                    logger.debug("Noise rejected - too short", { durationMs: speechDuration });
                    this.emit({ type: "noise-rejected", reason: "too-short" });
                }

                this.isSpeaking = false;
                this.speechStartTime = null;
                this.emit({ type: "silence" });
            }
        }

        return this.getState();
    }

    /**
     * Get current VAD state.
     */
    getState(): VADState {
        const now = Date.now();
        return {
            isSpeaking: this.isSpeaking,
            energyLevel: this.energyLevel,
            speechStartTime: this.speechStartTime,
            silenceDurationMs: this.lastSpeechTime ? now - this.lastSpeechTime : 0,
        };
    }

    /**
     * Reset VAD state.
     */
    reset(): void {
        this.isSpeaking = false;
        this.speechStartTime = null;
        this.lastSpeechTime = null;
        this.energyLevel = 0;
    }

    /**
     * Calculate RMS energy of audio samples.
     */
    private calculateEnergy(samples: Float32Array): number {
        if (samples.length === 0) return 0;

        let sum = 0;
        for (let i = 0; i < samples.length; i++) {
            sum += samples[i] * samples[i];
        }

        const rms = Math.sqrt(sum / samples.length);
        return Math.min(1, rms); // Normalize to 0-1
    }

    /**
     * Emit VAD event.
     */
    private emit(event: VADEvent): void {
        if (this.eventCallback) {
            this.eventCallback(event);
        }
    }
}

// ============================================================================
// Singleton
// ============================================================================

let vadInstance: VoiceActivityDetector | null = null;

export function getVAD(options?: VADOptions): VoiceActivityDetector {
    if (!vadInstance) {
        vadInstance = new VoiceActivityDetector(options);
    }
    return vadInstance;
}

export function resetVAD(): void {
    if (vadInstance) {
        vadInstance.reset();
    }
}
