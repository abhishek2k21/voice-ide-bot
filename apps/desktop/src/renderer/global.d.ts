/**
 * Global type declarations for Voice IDE Bot renderer
 * This file provides type safety for window.voiceIdeBot
 */

interface VoiceIdeBotAPI {
    ping: () => Promise<{ status: string; timestamp: number }>;
    getVersion: () => Promise<{ version: string }>;
    startListening: () => Promise<{ status: string }>;
    stopListening: () => Promise<{ status: string }>;
    sendAudioChunk: (chunk: Float32Array, sampleRate: number) => Promise<void>;
    sendTextCommand: (text: string) => Promise<{ status: string }>;
    updateContext: (context: unknown) => Promise<{ status: string }>;
    getContext: () => Promise<unknown>;
    setActiveFile: (filePath: string) => Promise<{ status: string; context?: unknown }>;
    onContextUpdated: (callback: (ctx: unknown) => void) => () => void;
    respondToClarification: (response: {
        requestId: string;
        value: string;
        optionIndex?: number;
        cancelled?: boolean;
    }) => Promise<{ status: string }>;
    cancelClarification: () => Promise<{ status: string }>;
    confirmPlan: () => Promise<{ status: string }>;
    cancelPlan: () => Promise<{ status: string }>;
    getPlan: () => Promise<unknown>;
    onTranscript: (callback: (transcript: string) => void) => () => void;
    onIntentParsed: (callback: (intent: unknown) => void) => () => void;
    onIntentValidated: (callback: (result: unknown) => void) => () => void;
    onActionExecuted: (callback: (result: unknown) => void) => () => void;
    onListeningStateChange: (callback: (isListening: boolean) => void) => () => void;
    onClarificationRequest: (callback: (request: unknown) => void) => () => void;
    onVADState: (callback: (state: { isSpeaking: boolean; energyLevel: number }) => void) => () => void;
    onSpeechStart: (callback: () => void) => () => void;
    onSpeechEnd: (callback: (data: { durationMs: number }) => void) => () => void;
    onPlanPreview: (callback: (plan: unknown) => void) => () => void;
}

interface Window {
    voiceIdeBot: VoiceIdeBotAPI;
}
