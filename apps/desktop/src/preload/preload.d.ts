/**
 * Voice-Activated IDE Bot - Preload Script
 *
 * Full API with plan preview support.
 * Phase 3: Plan-based execution.
 */
declare const voiceIdeBotAPI: {
    ping: () => Promise<any>;
    getVersion: () => Promise<any>;
    startListening: () => Promise<any>;
    stopListening: () => Promise<any>;
    sendAudioChunk: (chunk: Float32Array, sampleRate: number) => Promise<any>;
    updateContext: (context: {
        activeFile?: string;
        cursorPosition?: {
            line: number;
            column: number;
        };
        selectedText?: string;
        openFiles?: string[];
    }) => Promise<any>;
    getContext: () => Promise<any>;
    respondToClarification: (response: {
        requestId: string;
        value: string;
        optionIndex?: number;
        cancelled?: boolean;
    }) => Promise<any>;
    cancelClarification: () => Promise<any>;
    confirmPlan: () => Promise<any>;
    cancelPlan: () => Promise<any>;
    getPlan: () => Promise<any>;
    onTranscript: (callback: (transcript: string) => void) => () => Electron.IpcRenderer;
    onIntentParsed: (callback: (intent: unknown) => void) => () => Electron.IpcRenderer;
    onIntentValidated: (callback: (result: unknown) => void) => () => Electron.IpcRenderer;
    onActionExecuted: (callback: (result: unknown) => void) => () => Electron.IpcRenderer;
    onListeningStateChange: (callback: (isListening: boolean) => void) => () => Electron.IpcRenderer;
    onClarificationRequest: (callback: (request: unknown) => void) => () => Electron.IpcRenderer;
    onVADState: (callback: (state: {
        isSpeaking: boolean;
        energyLevel: number;
    }) => void) => () => Electron.IpcRenderer;
    onSpeechStart: (callback: () => void) => () => Electron.IpcRenderer;
    onSpeechEnd: (callback: (data: {
        durationMs: number;
    }) => void) => () => Electron.IpcRenderer;
    onPlanPreview: (callback: (plan: unknown) => void) => () => Electron.IpcRenderer;
};
export type VoiceIdeBotAPI = typeof voiceIdeBotAPI;
export {};
//# sourceMappingURL=preload.d.ts.map