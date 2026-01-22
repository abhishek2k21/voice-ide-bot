/**
 * Voice-Activated IDE Bot - Preload Script
 *
 * Full API with plan preview support.
 * Phase 3: Plan-based execution.
 */

import { contextBridge, ipcRenderer } from "electron";

const voiceIdeBotAPI = {
    // App utilities
    ping: () => ipcRenderer.invoke("app:ping"),
    getVersion: () => ipcRenderer.invoke("app:version"),

    // Voice control
    startListening: () => ipcRenderer.invoke("voice:start-listening"),
    stopListening: () => ipcRenderer.invoke("voice:stop-listening"),
    sendAudioChunk: (chunk: Float32Array, sampleRate: number) =>
        ipcRenderer.invoke("voice:audio-chunk", Array.from(chunk), sampleRate),

    // Text command (for demo mode when voice/Whisper unavailable)
    sendTextCommand: (text: string) => {
        console.log("[Preload] sendTextCommand called with:", text);
        return ipcRenderer.invoke("text:command", text);
    },

    // Context
    updateContext: (context: {
        activeFile?: string;
        cursorPosition?: { line: number; column: number };
        selectedText?: string;
        openFiles?: string[];
    }) => ipcRenderer.invoke("context:update", context),
    getContext: () => ipcRenderer.invoke("context:get"),
    setActiveFile: (filePath: string) => {
        console.log("[Preload] setActiveFile called with:", filePath);
        return ipcRenderer.invoke("context:setActiveFile", filePath);
    },

    // Context change event
    onContextUpdated: (callback: (ctx: unknown) => void) => {
        const handler = (_event: unknown, ctx: unknown) => callback(ctx);
        ipcRenderer.on("context:updated", handler);
        return () => ipcRenderer.removeListener("context:updated", handler);
    },

    // Clarification
    respondToClarification: (response: {
        requestId: string;
        value: string;
        optionIndex?: number;
        cancelled?: boolean;
    }) => ipcRenderer.invoke("clarification:respond", response),
    cancelClarification: () => ipcRenderer.invoke("clarification:cancel"),

    // Plan (Phase 3)
    confirmPlan: () => ipcRenderer.invoke("plan:confirm"),
    cancelPlan: () => ipcRenderer.invoke("plan:cancel"),
    getPlan: () => ipcRenderer.invoke("plan:get"),

    // Event listeners
    onTranscript: (callback: (transcript: string) => void) => {
        const handler = (_event: unknown, transcript: string) => callback(transcript);
        ipcRenderer.on("voice:transcript", handler);
        return () => ipcRenderer.removeListener("voice:transcript", handler);
    },

    onIntentParsed: (callback: (intent: unknown) => void) => {
        const handler = (_event: unknown, intent: unknown) => callback(intent);
        ipcRenderer.on("intent:parsed", handler);
        return () => ipcRenderer.removeListener("intent:parsed", handler);
    },

    onIntentValidated: (callback: (result: unknown) => void) => {
        const handler = (_event: unknown, result: unknown) => callback(result);
        ipcRenderer.on("intent:validated", handler);
        return () => ipcRenderer.removeListener("intent:validated", handler);
    },

    onActionExecuted: (callback: (result: unknown) => void) => {
        const handler = (_event: unknown, result: unknown) => callback(result);
        ipcRenderer.on("action:executed", handler);
        return () => ipcRenderer.removeListener("action:executed", handler);
    },

    onListeningStateChange: (callback: (isListening: boolean) => void) => {
        const handler = (_event: unknown, isListening: boolean) => callback(isListening);
        ipcRenderer.on("voice:listening-state", handler);
        return () => ipcRenderer.removeListener("voice:listening-state", handler);
    },

    onClarificationRequest: (callback: (request: unknown) => void) => {
        const handler = (_event: unknown, request: unknown) => callback(request);
        ipcRenderer.on("clarification:request", handler);
        return () => ipcRenderer.removeListener("clarification:request", handler);
    },

    onVADState: (callback: (state: { isSpeaking: boolean; energyLevel: number }) => void) => {
        const handler = (_event: unknown, state: { isSpeaking: boolean; energyLevel: number }) => callback(state);
        ipcRenderer.on("vad:state", handler);
        return () => ipcRenderer.removeListener("vad:state", handler);
    },

    onSpeechStart: (callback: () => void) => {
        const handler = () => callback();
        ipcRenderer.on("vad:speech-start", handler);
        return () => ipcRenderer.removeListener("vad:speech-start", handler);
    },

    onSpeechEnd: (callback: (data: { durationMs: number }) => void) => {
        const handler = (_event: unknown, data: { durationMs: number }) => callback(data);
        ipcRenderer.on("vad:speech-end", handler);
        return () => ipcRenderer.removeListener("vad:speech-end", handler);
    },

    // Plan preview (Phase 3)
    onPlanPreview: (callback: (plan: unknown) => void) => {
        const handler = (_event: unknown, plan: unknown) => callback(plan);
        ipcRenderer.on("plan:preview", handler);
        return () => ipcRenderer.removeListener("plan:preview", handler);
    },
};

contextBridge.exposeInMainWorld("voiceIdeBot", voiceIdeBotAPI);
// Type exported for renderer usage (compile-time only, not runtime)
