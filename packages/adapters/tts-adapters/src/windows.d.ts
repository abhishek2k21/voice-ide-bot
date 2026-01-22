import { TTSAdapter } from "./types.js";
export declare class WindowsTTSAdapter implements TTSAdapter {
    readonly name = "windows-sapi";
    private activeProcess;
    speak(text: string): Promise<void>;
    stop(): Promise<void>;
}
//# sourceMappingURL=windows.d.ts.map