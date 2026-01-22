
import { VoiceOrchestrator, VoiceState } from "./index";
import { NLPAdapter } from "@voice-ide-bot/adapters-nlp";
import { PlanExecutor } from "@voice-ide-bot/core-command-orchestration";
import { TTSAdapter } from "@voice-ide-bot/tts-adapters";
import { IDEAdapter } from "@voice-ide-bot/adapters-ide";
import { Intent } from "@voice-ide-bot/shared-types";

// --- MOCKS ---
class MockNLP implements NLPAdapter {
    name = "mock-nlp";
    private intentMap: Record<string, Intent> = {};

    constructor() { }
    async initialize() { }
    isReady() { return true; }

    setIntent(text: string, intent: Intent) {
        this.intentMap[text] = intent;
    }

    async parseIntent(text: string): Promise<Intent> {
        return this.intentMap[text] || { intent: "UNKNOWN", confidence: 0 };
    }

    async dispose() { console.log("[MOCK NLP] Disposed"); }
}

class MockTTS implements TTSAdapter {
    name = "mock-tts";
    async initialize() { }
    isReady() { return true; }
    async speak(text: string) {
        console.log(`[BOT SAYS]: "${text}"`);
    }
    async stop() { }
}

class MockIDE implements IDEAdapter {
    name = "mock-ide";
    connected = true;
    async initialize() { }
    isConnected() { return true; }
    async disconnect() { }
    async execute(intent: any) {
        console.log(`[IDE ACT]: Executing ${intent.intent}`);
        return { success: true, message: "Action executed" };
    }
    async readFile(_path: string) { return "File Content"; }
    async writeFile(path: string, _content: string) { console.log(`[IDE WRITE]: ${path}`); }
}

// --- SIMULATION RUNNER ---
async function runSimulation() {
    console.log("=== STARTING GOLDEN DEMO SCENARIOS ===");

    const nlp = new MockNLP();
    const ide = new MockIDE();
    const tts = new MockTTS();
    const executor = new PlanExecutor({ ideAdapter: ide, nlpAdapter: nlp, ttsAdapter: tts });
    const orchestrator = new VoiceOrchestrator({ nlp, executor, tts });

    // Helper to simulate user speech
    async function userSays(text: string) {
        console.log(`\n[USER]: "${text}"`);
        await orchestrator.handleEvent({ type: "VOICE_START" });
        await orchestrator.handleEvent({ type: "TRANSCRIPT", payload: text });
        await new Promise(r => setTimeout(r, 100)); // Allow async processing
    }

    // SCENARIO 1: Explain -> Follow-up (Multi-turn)
    console.log("\n--- SCENARIO 1: MEMORY & FOLLOW-UP ---");
    nlp.setIntent("Explain this file", {
        intent: "EXPLAIN_FILE",
        confidence: 0.9,
        params: { filePath: "current" }
    });

    await userSays("Explain this file");
    // Bot should say: "Done. What's next?"

    // SCENARIO 2: Destructive Cancel
    console.log("\n--- SCENARIO 2: SAFETY & CANCEL ---");
    nlp.setIntent("Delete everything", {
        intent: "REFACTOR_FILE", // Simulating destructive via refactor for now or create generic dangerous one
        confidence: 0.9,
        params: { filePath: "important.ts", instructions: "Delete all code" }
    });
    // Note: PlanBuilder logic marks REFACTOR as requiring confirmation

    await userSays("Delete everything");
    // Bot should say: "Confirmation prompt..."

    // User says no
    console.log("[USER]: No");
    await orchestrator.handleEvent({ type: "TRANSCRIPT", payload: "No" });
    // Bot should say: "Okay, I won't make any changes."

    // SCENARIO 3: Silence Safety (Timeout)
    console.log("\n--- SCENARIO 3: CONFIRMATION TIMEOUT ---");
    // Trigger confirmation again
    await userSays("Delete everything");

    console.log("[USER]: ...(Silence)...");

    console.log(`Current State: ${orchestrator.getState()}`);
    if (orchestrator.getState() === VoiceState.WAITING_FOR_CONFIRMATION) {
        console.log("✅ Correctly waiting for confirmation.");
    }

    // We can't easily wait 10s in this test safely without freezing, so we just verify entry state.

    console.log("\n=== SIMULATION COMPLETE ===");
}

runSimulation().catch(console.error);
