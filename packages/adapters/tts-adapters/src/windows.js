import { spawn } from "child_process";
import { createLogger } from "@voice-ide-bot/infrastructure-logging";
const logger = createLogger("WindowsTTS");
export class WindowsTTSAdapter {
    name = "windows-sapi";
    activeProcess = null;
    async speak(text) {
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
            this.activeProcess.on("close", (code) => {
                this.activeProcess = null;
                if (code === 0) {
                    resolve();
                }
                else {
                    reject(new Error(`PowerShell exited with code ${code}`));
                }
            });
            this.activeProcess.on("error", (err) => {
                this.activeProcess = null;
                reject(err);
            });
        });
    }
    async stop() {
        if (this.activeProcess) {
            this.activeProcess.kill();
            this.activeProcess = null;
        }
    }
}
//# sourceMappingURL=windows.js.map