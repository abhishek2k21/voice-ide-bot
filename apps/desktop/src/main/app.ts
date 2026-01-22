/**
 * Voice-Activated IDE Bot - Main Process Entry Point
 *
 * This is the main entry point for the Electron application.
 * It initializes the app lifecycle and creates the main window.
 */

import { app } from "electron";
import { createMainWindow, getMainWindow } from "./lifecycle.js";
import { registerIpcHandlers } from "./ipc-handlers.js";

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (process.platform === "win32") {
    app.setAppUserModelId("com.voice-ide-bot.desktop");
}

// Prevent multiple instances
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
    app.quit();
} else {
    app.on("second-instance", () => {
        // If user tries to open a second instance, focus the existing window
        const mainWindow = getMainWindow();
        if (mainWindow) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.focus();
        }
    });

    // App lifecycle events
    app.whenReady().then(async () => {
        // Register IPC handlers before creating windows
        registerIpcHandlers();

        // Create the main window
        await createMainWindow();

        app.on("activate", async () => {
            // On macOS, re-create window when dock icon is clicked and no windows are open
            if (!getMainWindow()) {
                await createMainWindow();
            }
        });
    });

    // Quit when all windows are closed, except on macOS
    app.on("window-all-closed", () => {
        if (process.platform !== "darwin") {
            app.quit();
        }
    });
}
