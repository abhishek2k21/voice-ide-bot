import { TTSAdapter } from "./types.js";
export declare class MockTTSAdapter implements TTSAdapter {
    readonly name = "mock";
    speak(text: string): Promise<void>;
    stop(): Promise<void>;
}
//# sourceMappingURL=mock.d.ts.map