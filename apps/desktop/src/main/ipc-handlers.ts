/**
 * Voice-Activated IDE Bot - IPC Handlers
 *
 * Full pipeline IPC events with plan preview.
 * Phase 3: Added plan-based execution.
 */

import { ipcMain, BrowserWindow } from "electron";
import { createLogger } from "@voice-ide-bot/infrastructure-logging";
import { getContextManager, IDEContext } from "@voice-ide-bot/core-context-management";
import {
    getClarificationManager,
    ClarificationResponse,
} from "@voice-ide-bot/core-clarification";
import { getAudioRecorder, AudioChunk } from "./audio-recorder.js";

const logger = createLogger("IPC");

// Plan storage for confirmation flow
let pendingPlan: unknown = null;

/**
 * Registers all IPC handlers for the application.
 */
export function registerIpcHandlers(): void {
    const contextManager = getContextManager();
    const clarificationManager = getClarificationManager();

    // ============================================================================
    // App IPC
    // ============================================================================

    ipcMain.handle("app:ping", () => {
        return { status: "ok", timestamp: Date.now() };
    });

    ipcMain.handle("app:version", () => {
        return { version: "0.3.0" }; // Phase 3
    });

    // ============================================================================
    // Context IPC (Phase 2)
    // ============================================================================

    ipcMain.handle("context:update", (_event, partial: Partial<IDEContext>) => {
        logger.debug("Context update received", partial);
        contextManager.updateContext(partial);
        return { status: "updated" };
    });

    ipcMain.handle("context:get", () => {
        return contextManager.getContext();
    });

    ipcMain.handle("context:setActiveFile", (_event, filePath: string) => {
        console.log("[Main] context:setActiveFile received:", filePath);
        logger.info("Setting active file", { filePath });
        contextManager.updateContext({ activeFile: filePath });
        const updatedContext = contextManager.getContext();

        // Broadcast context update to all windows
        BrowserWindow.getAllWindows().forEach((win) => {
            win.webContents.send("context:updated", updatedContext);
        });

        return { status: "updated", context: updatedContext };
    });

    // ============================================================================
    // Clarification IPC (Phase 2)
    // ============================================================================

    clarificationManager.onRequest((request: any) => {
        logger.info("Sending clarification request to renderer", { id: request.id });
        BrowserWindow.getAllWindows().forEach((win) => {
            win.webContents.send("clarification:request", request);
        });
    });

    ipcMain.handle("clarification:respond", (_event, response: ClarificationResponse) => {
        logger.info("Clarification response received", { ...response });
        clarificationManager.respond(response);
        return { status: "received" };
    });

    ipcMain.handle("clarification:cancel", () => {
        logger.info("Clarification cancelled");
        clarificationManager.cancel();
        return { status: "cancelled" };
    });

    // ============================================================================
    // Plan IPC (Phase 3 Epic 3.2)
    // ============================================================================

    ipcMain.handle("plan:confirm", () => {
        if (!pendingPlan) {
            return { status: "no-plan" };
        }
        logger.info("Plan confirmed by user");
        const plan = pendingPlan;
        pendingPlan = null;
        return { status: "confirmed", plan };
    });

    ipcMain.handle("plan:cancel", () => {
        logger.info("Plan cancelled by user");
        pendingPlan = null;
        return { status: "cancelled" };
    });

    ipcMain.handle("plan:get", () => {
        return pendingPlan;
    });

    // ============================================================================
    // Voice IPC
    // ============================================================================

    ipcMain.handle("voice:start-listening", async () => {
        logger.info("Voice listening started");
        const recorder = getAudioRecorder();

        recorder.onTranscript((transcript) => {
            BrowserWindow.getAllWindows().forEach((win) => {
                win.webContents.send("voice:transcript", transcript);
            });
        });

        recorder.onIntent((intent) => {
            BrowserWindow.getAllWindows().forEach((win) => {
                win.webContents.send("intent:parsed", intent);
            });
        });

        recorder.onValidatedIntent((result) => {
            BrowserWindow.getAllWindows().forEach((win) => {
                win.webContents.send("intent:validated", result);
            });
        });

        recorder.onAction((result) => {
            logger.info("IDE action completed", { ...result });
            BrowserWindow.getAllWindows().forEach((win) => {
                win.webContents.send("action:executed", result);
            });
        });

        await recorder.start();

        BrowserWindow.getAllWindows().forEach((win) => {
            win.webContents.send("voice:listening-state", true);
        });

        return { status: "listening" };
    });

    ipcMain.handle("voice:stop-listening", async () => {
        logger.info("Voice listening stopped");
        const recorder = getAudioRecorder();
        await recorder.stop();
        clarificationManager.cancel();
        pendingPlan = null;

        BrowserWindow.getAllWindows().forEach((win) => {
            win.webContents.send("voice:listening-state", false);
        });

        return { status: "stopped" };
    });

    ipcMain.handle(
        "voice:audio-chunk",
        async (_event, data: number[], sampleRate: number) => {
            const recorder = getAudioRecorder();
            const float32Data = new Float32Array(data);

            const chunk: AudioChunk = {
                data: float32Data,
                sampleRate,
                timestamp: Date.now(),
            };

            await recorder.addChunk(chunk);
            return { status: "received" };
        }
    );

    ipcMain.handle("ide:execute-intent", async (_event, _intent) => {
        return { status: "use-voice-command" };
    });

    // ============================================================================
    // Text Command IPC (Text-only demo mode)
    // ============================================================================

    ipcMain.handle("text:command", async (_event, text: string) => {
        logger.info("Text command received", { text });
        const recorder = getAudioRecorder();

        // Wire up callbacks if not already
        recorder.onTranscript((transcript) => {
            BrowserWindow.getAllWindows().forEach((win) => {
                win.webContents.send("voice:transcript", transcript);
            });
        });

        recorder.onIntent((intent) => {
            BrowserWindow.getAllWindows().forEach((win) => {
                win.webContents.send("intent:parsed", intent);
            });
        });

        recorder.onValidatedIntent((result) => {
            BrowserWindow.getAllWindows().forEach((win) => {
                win.webContents.send("intent:validated", result);
            });
        });

        recorder.onAction((result) => {
            logger.info("IDE action completed from text command", { ...result });
            BrowserWindow.getAllWindows().forEach((win) => {
                win.webContents.send("action:executed", result);
            });
        });

        await recorder.processTextCommand(text);
        return { status: "processed" };
    });
}

/**
 * Set pending plan for confirmation.
 */
export function setPendingPlan(plan: unknown): void {
    pendingPlan = plan;
    BrowserWindow.getAllWindows().forEach((win) => {
        win.webContents.send("plan:preview", plan);
    });
}
