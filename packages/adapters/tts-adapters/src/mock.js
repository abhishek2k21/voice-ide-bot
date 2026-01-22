import { createLogger } from "@voice-ide-bot/infrastructure-logging";
const logger = createLogger("MockTTS");
export class MockTTSAdapter {
    name = "mock";
    async speak(text) {
        logger.info("Speaking", { text });
        // Simulate speech duration roughly based on word count
        const duration = text.split(" ").length * 300;
        await new Promise(resolve => setTimeout(resolve, Math.min(duration, 2000)));
    }
    async stop() {
        logger.info("Stopped speaking");
    }
}
//# sourceMappingURL=mock.js.map