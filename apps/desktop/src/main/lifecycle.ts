/**
 * Voice-Activated IDE Bot - App Lifecycle Management
 *
 * Handles window creation and lifecycle events.
 */

import { BrowserWindow } from "electron";
import path from "node:path";

// __dirname is available in CommonJS

let mainWindow: BrowserWindow | null = null;

/**
 * Creates the main application window.
 */
export async function createMainWindow(): Promise<BrowserWindow> {
    mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        minWidth: 800,
        minHeight: 600,
        title: "Voice-Activated IDE Bot",
        webPreferences: {
            preload: path.join(__dirname, "../preload/preload.js"),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
        },
        show: true, // Show immediately for debugging
    });

    // Show window when ready to prevent visual flash
    mainWindow.once("ready-to-show", () => {
        mainWindow?.show();
        mainWindow?.focus();
    });

    // Load the renderer HTML
    const rendererPath = path.join(__dirname, "../renderer/index.html");
    await mainWindow.loadFile(rendererPath);

    // Ensure window is shown after load (fallback)
    mainWindow.show();
    mainWindow.focus();

    // Handle window closed
    mainWindow.on("closed", () => {
        mainWindow = null;
    });

    return mainWindow;
}

/**
 * Returns the main window instance.
 */
export function getMainWindow(): BrowserWindow | null {
    return mainWindow;
}
