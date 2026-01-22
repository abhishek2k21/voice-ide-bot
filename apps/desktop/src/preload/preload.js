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
    sendAudioChunk: (chunk, sampleRate) => ipcRenderer.invoke("voice:audio-chunk", Array.from(chunk), sampleRate),
    // Context
    updateContext: (context) => ipcRenderer.invoke("context:update", context),
    getContext: () => ipcRenderer.invoke("context:get"),
    // Clarification
    respondToClarification: (response) => ipcRenderer.invoke("clarification:respond", response),
    cancelClarification: () => ipcRenderer.invoke("clarification:cancel"),
    // Plan (Phase 3)
    confirmPlan: () => ipcRenderer.invoke("plan:confirm"),
    cancelPlan: () => ipcRenderer.invoke("plan:cancel"),
    getPlan: () => ipcRenderer.invoke("plan:get"),
    // Event listeners
    onTranscript: (callback) => {
        const handler = (_event, transcript) => callback(transcript);
        ipcRenderer.on("voice:transcript", handler);
        return () => ipcRenderer.removeListener("voice:transcript", handler);
    },
    onIntentParsed: (callback) => {
        const handler = (_event, intent) => callback(intent);
        ipcRenderer.on("intent:parsed", handler);
        return () => ipcRenderer.removeListener("intent:parsed", handler);
    },
    onIntentValidated: (callback) => {
        const handler = (_event, result) => callback(result);
        ipcRenderer.on("intent:validated", handler);
        return () => ipcRenderer.removeListener("intent:validated", handler);
    },
    onActionExecuted: (callback) => {
        const handler = (_event, result) => callback(result);
        ipcRenderer.on("action:executed", handler);
        return () => ipcRenderer.removeListener("action:executed", handler);
    },
    onListeningStateChange: (callback) => {
        const handler = (_event, isListening) => callback(isListening);
        ipcRenderer.on("voice:listening-state", handler);
        return () => ipcRenderer.removeListener("voice:listening-state", handler);
    },
    onClarificationRequest: (callback) => {
        const handler = (_event, request) => callback(request);
        ipcRenderer.on("clarification:request", handler);
        return () => ipcRenderer.removeListener("clarification:request", handler);
    },
    onVADState: (callback) => {
        const handler = (_event, state) => callback(state);
        ipcRenderer.on("vad:state", handler);
        return () => ipcRenderer.removeListener("vad:state", handler);
    },
    onSpeechStart: (callback) => {
        const handler = () => callback();
        ipcRenderer.on("vad:speech-start", handler);
        return () => ipcRenderer.removeListener("vad:speech-start", handler);
    },
    onSpeechEnd: (callback) => {
        const handler = (_event, data) => callback(data);
        ipcRenderer.on("vad:speech-end", handler);
        return () => ipcRenderer.removeListener("vad:speech-end", handler);
    },
    // Plan preview (Phase 3)
    onPlanPreview: (callback) => {
        const handler = (_event, plan) => callback(plan);
        ipcRenderer.on("plan:preview", handler);
        return () => ipcRenderer.removeListener("plan:preview", handler);
    },
};
contextBridge.exposeInMainWorld("voiceIdeBot", voiceIdeBotAPI);
//# sourceMappingURL=preload.js.map