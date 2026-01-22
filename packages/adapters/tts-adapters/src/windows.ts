import { spawn } from "child_process";
import { createLogger } from "@voice-ide-bot/infrastructure-logging";
import { TTSAdapter } from "./types.js";

const logger = createLogger("WindowsTTS");

export class WindowsTTSAdapter implements TTSAdapter {
    readonly name = "windows-sapi";
    private activeProcess: any = null;

    async speak(text: string): Promise<void> {
        return new Promise((resolve, reject) => {
            // Escape special characters for PowerShell string
            const safeText = text.replace(/'/g, "''").replace(/"/g, '`"');

            const psCommand = `
                Add-Type -AssemblyName System.Speech;
                $synth = New-Object System.Speech.Synthesis.SpeechSynthesizer;
                $synth.Speak('${safeText}');
            `;

            logger.info("Speaking via SAPI", { textPreview: text.substring(0, 50) });

            this.activeProcess = spawn("powershell", ["-Command", psCommand]);

            this.activeProcess.on("close", (code: number) => {
                this.activeProcess = null;
                if (code === 0) {
                    resolve();
                } else {
                    reject(new Error(`PowerShell exited with code ${code}`));
                }
            });

            this.activeProcess.on("error", (err: Error) => {
                this.activeProcess = null;
                reject(err);
            });
        });
    }

    async stop(): Promise<void> {
        if (this.activeProcess) {
            this.activeProcess.kill();
            this.activeProcess = null;
        }
    }
}
