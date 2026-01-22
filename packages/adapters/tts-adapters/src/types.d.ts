export interface TTSAdapter {
    name: string;
    speak(text: string): Promise<void>;
    stop(): Promise<void>;
}
//# sourceMappingURL=types.d.ts.map