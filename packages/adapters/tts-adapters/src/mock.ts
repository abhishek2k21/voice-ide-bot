import { createLogger } from "@voice-ide-bot/infrastructure-logging";
import { TTSAdapter } from "./types.js";

const logger = createLogger("MockTTS");

export class MockTTSAdapter implements TTSAdapter {
    readonly name = "mock";

    async speak(text: string): Promise<void> {
        logger.info("Speaking", { text });
        // Simulate speech duration roughly based on word count
        const duration = text.split(" ").length * 300;
        await new Promise(resolve => setTimeout(resolve, Math.min(duration, 2000)));
    }

    async stop(): Promise<void> {
        logger.info("Stopped speaking");
    }
}
