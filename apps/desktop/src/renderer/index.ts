/**
 * Voice-Activated IDE Bot - Renderer
 *
 * Full UI with plan preview and confirmation.
 * Phase 3: Plan-based execution.
 */

// Type declarations in global.d.ts

interface PlanStep {
    action: string;
    description: string;
    affects: string[];
    isDestructive: boolean;
}

interface ExecutionPlan {
    id: string;
    steps: PlanStep[];
    summary: string;
    riskLevel: "safe" | "moderate" | "high";
    requiresConfirmation: boolean;
}

type PipelineState = "idle" | "listening" | "speaking" | "processing" | "clarifying" | "previewing" | "executing" | "success" | "error";

const STATE_COLORS: Record<PipelineState, string> = {
    idle: "#888",
    listening: "#00d4ff",
    speaking: "#00ff88",
    processing: "#ffd700",
    clarifying: "#ff69b4",
    previewing: "#9370db",
    executing: "#32cd32",
    success: "#00ff00",
    error: "#ff4444",
};

const RISK_COLORS: Record<string, string> = {
    safe: "#00ff88",
    moderate: "#ffd700",
    high: "#ff4444",
};

// DOM elements
const statusEl = document.getElementById("status") as HTMLParagraphElement;
const micButton = document.getElementById("micButton") as HTMLButtonElement;
const transcriptEl = document.getElementById("transcript") as HTMLDivElement;
const versionEl = document.getElementById("version") as HTMLDivElement;
const contextEl = document.getElementById("context") as HTMLDivElement;
const activeFileInput = document.getElementById("activeFile") as HTMLInputElement;
const clarificationEl = document.getElementById("clarification") as HTMLDivElement;
const audioLevelEl = document.getElementById("audioLevel") as HTMLDivElement;
const audioLevelFill = document.getElementById("audioLevelFill") as HTMLDivElement;
const planPreviewEl = document.getElementById("planPreview") as HTMLDivElement;

let isListening = false;
let pipelineState: PipelineState = "idle";
let audioContext: AudioContext | null = null;
let mediaStream: MediaStream | null = null;
let workletNode: AudioWorkletNode | null = null;
let pendingClarificationId: string | null = null;

function updateUI(state: PipelineState, message: string): void {
    pipelineState = state;
    statusEl.textContent = message;
    statusEl.style.color = STATE_COLORS[state];

    if (state === "listening" || state === "speaking") {
        micButton.classList.add("listening");
        if (audioLevelEl) audioLevelEl.style.display = "block";
    } else {
        if (state === "idle" || state === "success" || state === "error") {
            micButton.classList.remove("listening");
        }
        if (state !== "processing" && audioLevelEl) {
            audioLevelEl.style.display = "none";
        }
    }

    if (state === "speaking") micButton.classList.add("speaking");
    else micButton.classList.remove("speaking");
}

function updateAudioLevel(level: number): void {
    if (audioLevelFill) {
        const percentage = Math.min(100, level * 500);
        audioLevelFill.style.width = `${percentage}%`;
        audioLevelFill.style.backgroundColor = level > 0.02 ? "#00ff88" : "#00d4ff";
    }
}

function showResult(type: "transcript" | "intent" | "validation" | "action", data: unknown): void {
    const wrapper = document.createElement("div");
    wrapper.className = `result result-${type}`;

    if (type === "transcript") wrapper.innerHTML = `<strong>🎤 Transcript:</strong> ${data}`;
    else if (type === "intent") {
        const intent = data as { intent: string; confidence: number };
        wrapper.innerHTML = `<strong>🧠 Intent:</strong> ${intent.intent} (${(intent.confidence * 100).toFixed(0)}%)`;
    } else if (type === "validation") {
        const result = data as { valid: boolean; errorCode?: string };
        wrapper.innerHTML = result.valid ? `<strong>✅ Validated</strong>` : `<strong>❌ ${result.errorCode}</strong>`;
    } else if (type === "action") {
        const result = data as { success: boolean; message: string };
        wrapper.innerHTML = result.success ? `<strong>🎯 ${result.message}</strong>` : `<strong>⚠️ ${result.message}</strong>`;
    }

    while (transcriptEl.children.length > 5) transcriptEl.removeChild(transcriptEl.firstChild!);
    transcriptEl.appendChild(wrapper);
    transcriptEl.scrollTop = transcriptEl.scrollHeight;
}

// Plan Preview UI
function showPlanPreview(plan: ExecutionPlan): void {
    updateUI("previewing", "Review plan before execution");

    const stepsHtml = plan.steps.map((step, i) => `
    <div class="plan-step ${step.isDestructive ? "destructive" : ""}">
      <span class="step-num">${i + 1}</span>
      <span class="step-desc">${step.description}</span>
      ${step.affects.length > 0 ? `<span class="step-affects">${step.affects.join(", ")}</span>` : ""}
    </div>
  `).join("");

    planPreviewEl.innerHTML = `
    <div class="plan-header">
      📋 Execution Plan
      <span class="risk-badge" style="background: ${RISK_COLORS[plan.riskLevel]}">${plan.riskLevel.toUpperCase()}</span>
    </div>
    <div class="plan-steps">${stepsHtml}</div>
    <div class="plan-actions">
      <button id="confirmPlan" class="plan-btn confirm">✓ Confirm</button>
      <button id="cancelPlan" class="plan-btn cancel">✗ Cancel</button>
    </div>
  `;

    planPreviewEl.classList.add("visible");

    document.getElementById("confirmPlan")?.addEventListener("click", async () => {
        await window.voiceIdeBot.confirmPlan();
        hidePlanPreview();
        updateUI("executing", "Executing plan...");
    });

    document.getElementById("cancelPlan")?.addEventListener("click", async () => {
        await window.voiceIdeBot.cancelPlan();
        hidePlanPreview();
        updateUI("idle", "Plan cancelled");
    });
}

function hidePlanPreview(): void {
    planPreviewEl.classList.remove("visible");
    planPreviewEl.innerHTML = "";
}

function showClarificationDialog(request: { id: string; message: string; options?: { label: string; value: string }[] }): void {
    pendingClarificationId = request.id;
    updateUI("clarifying", "Waiting for your choice...");

    clarificationEl.innerHTML = `
    <div class="clarification-message">🤔 ${request.message}</div>
    <div class="clarification-options">
      ${request.options?.map((opt, idx) => `<button class="clarification-btn" data-index="${idx}" data-value="${opt.value}">${opt.label}</button>`).join("") || ""}
      <button class="clarification-btn cancel" data-value="__cancel__">Cancel</button>
    </div>
  `;
    clarificationEl.classList.add("visible");

    clarificationEl.querySelectorAll(".clarification-btn").forEach((btn) => {
        btn.addEventListener("click", async (e) => {
            const target = e.target as HTMLButtonElement;
            const value = target.dataset.value || "";
            const index = target.dataset.index ? parseInt(target.dataset.index) : undefined;
            if (value === "__cancel__") {
                await window.voiceIdeBot.cancelClarification();
                hideClarificationDialog();
                updateUI("idle", "Cancelled");
            } else {
                await window.voiceIdeBot.respondToClarification({ requestId: pendingClarificationId!, value, optionIndex: index });
                hideClarificationDialog();
            }
        });
    });
}

function hideClarificationDialog(): void {
    clarificationEl.classList.remove("visible");
    clarificationEl.innerHTML = "";
    pendingClarificationId = null;
}

function updateContextDisplay(context: { activeFile?: string; language?: string; framework?: string }): void {
    if (!contextEl) return;
    const parts: string[] = [];
    if (context.activeFile) parts.push(`📁 ${context.activeFile.split(/[/\\]/).pop()}`);
    if (context.language) parts.push(`💻 ${context.language}`);
    if (context.framework) parts.push(`⚛️ ${context.framework}`);
    contextEl.textContent = parts.length > 0 ? parts.join(" | ") : "No active file";
}

async function sendContextUpdate(activeFile: string): Promise<void> {
    try {
        await window.voiceIdeBot.updateContext({ activeFile, cursorPosition: { line: 1, column: 1 }, openFiles: [activeFile] });
        const context = await window.voiceIdeBot.getContext() as any;
        updateContextDisplay(context);
    } catch { }
}

async function init(): Promise<void> {
    try {
        const { version } = await window.voiceIdeBot.getVersion();
        versionEl.textContent = `v${version}`;
    } catch { }
    setupEventListeners();
    updateUI("idle", "Ready - Click mic to start");
    if (activeFileInput?.value) await sendContextUpdate(activeFileInput.value);
}

function setupEventListeners(): void {
    micButton.addEventListener("click", toggleListening);
    if (activeFileInput) {
        activeFileInput.addEventListener("change", () => sendContextUpdate(activeFileInput.value));
        activeFileInput.addEventListener("blur", () => sendContextUpdate(activeFileInput.value));
        // Add Enter key handler - THIS IS THE KEY MISSING PIECE
        activeFileInput.addEventListener("keydown", async (e: KeyboardEvent) => {
            if (e.key === "Enter") {
                const value = activeFileInput.value.trim();
                console.log("[Renderer] Enter pressed with value:", value);

                if (!value) return;
                await window.voiceIdeBot.setActiveFile(value);
            }
        });
    }

    // Text command input (demo mode)
    const textCommandInput = document.getElementById("textCommand") as HTMLInputElement;
    const sendTextCommandBtn = document.getElementById("sendTextCommand") as HTMLButtonElement;

    if (textCommandInput && sendTextCommandBtn) {
        const sendTextCommand = async () => {
            const text = textCommandInput.value.trim();
            if (!text) return;
            console.log("[Renderer] Sending text command:", text);
            updateUI("processing", "Processing command...");
            textCommandInput.value = "";
            await window.voiceIdeBot.sendTextCommand(text);
        };

        sendTextCommandBtn.addEventListener("click", sendTextCommand);
        textCommandInput.addEventListener("keydown", async (e: KeyboardEvent) => {
            if (e.key === "Enter") {
                await sendTextCommand();
            }
        });
    }

    // Listen for context updates and update UI
    window.voiceIdeBot.onContextUpdated((ctx: unknown) => {
        console.log("[Renderer] context updated:", ctx);
        const context = ctx as { activeFile?: string; language?: string; framework?: string };
        updateContextDisplay(context);
        if (context.activeFile) {
            updateUI("idle", "Ready - Click mic to start");
        }
    });

    window.voiceIdeBot.onTranscript((transcript) => { updateUI("processing", "Parsing..."); showResult("transcript", transcript); });
    window.voiceIdeBot.onIntentParsed((intent) => showResult("intent", intent));
    window.voiceIdeBot.onIntentValidated((result) => {
        const v = result as { valid: boolean };
        if (v.valid) updateUI("executing", "Executing...");
        else { updateUI("error", "Rejected"); setTimeout(() => isListening ? updateUI("listening", "Listening...") : updateUI("idle", "Ready"), 2000); }
        showResult("validation", result);
    });
    window.voiceIdeBot.onActionExecuted((result) => {
        const a = result as { success: boolean };
        updateUI(a.success ? "success" : "error", a.success ? "Done!" : "Failed");
        showResult("action", result);
        setTimeout(() => isListening ? updateUI("listening", "Listening...") : updateUI("idle", "Ready"), 3000);
    });
    window.voiceIdeBot.onListeningStateChange((listening) => { isListening = listening; updateUI(listening ? "listening" : "idle", listening ? "Listening..." : "Ready"); });
    window.voiceIdeBot.onClarificationRequest((request) => showClarificationDialog(request as any));
    window.voiceIdeBot.onVADState((state) => {
        updateAudioLevel(state.energyLevel);
        if (state.isSpeaking && pipelineState === "listening") updateUI("speaking", "Speaking...");
    });
    window.voiceIdeBot.onSpeechStart(() => { if (isListening) updateUI("speaking", "Speaking..."); });
    window.voiceIdeBot.onSpeechEnd(() => { if (isListening) updateUI("processing", "Processing..."); });
    window.voiceIdeBot.onPlanPreview((plan) => showPlanPreview(plan as ExecutionPlan));
}

async function toggleListening(): Promise<void> { if (isListening) await stopListening(); else await startListening(); }

async function startListening(): Promise<void> {
    try {
        updateUI("listening", "Requesting microphone...");
        mediaStream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, sampleRate: 16000, echoCancellation: true, noiseSuppression: true } });
        audioContext = new AudioContext({ sampleRate: 16000 });
        try {
            await audioContext.audioWorklet.addModule("./audio-worklet.js");
            workletNode = new AudioWorkletNode(audioContext, "audio-chunk-processor");
            workletNode.port.onmessage = async (e) => { if (e.data.type === "audio-chunk") await window.voiceIdeBot.sendAudioChunk(e.data.data, e.data.sampleRate); };
            audioContext.createMediaStreamSource(mediaStream).connect(workletNode);
        } catch { await startListeningFallback(); return; }
        await window.voiceIdeBot.startListening();
        isListening = true;
        updateUI("listening", "Listening... (speak now)");
    } catch (error) { updateUI("error", `Error: ${error instanceof Error ? error.message : "Unknown"}`); await stopListening(); }
}

async function startListeningFallback(): Promise<void> {
    if (!audioContext || !mediaStream) return;
    const source = audioContext.createMediaStreamSource(mediaStream);
    const processor = audioContext.createScriptProcessor(4096, 1, 1);
    let buffer = new Float32Array(16000 * 3), writeIndex = 0;
    processor.onaudioprocess = async (e) => {
        const samples = e.inputBuffer.getChannelData(0);
        for (let i = 0; i < samples.length; i++) { buffer[writeIndex++] = samples[i]; if (writeIndex >= buffer.length) { await window.voiceIdeBot.sendAudioChunk(buffer.slice(0), 16000); writeIndex = 0; } }
    };
    source.connect(processor); processor.connect(audioContext.destination);
    await window.voiceIdeBot.startListening();
    isListening = true;
    updateUI("listening", "Listening...");
}

async function stopListening(): Promise<void> {
    try {
        workletNode?.disconnect(); workletNode = null;
        if (audioContext) { await audioContext.close(); audioContext = null; }
        mediaStream?.getTracks().forEach((t) => t.stop()); mediaStream = null;
        await window.voiceIdeBot.stopListening();
        isListening = false;
        hideClarificationDialog();
        hidePlanPreview();
        updateUI("idle", "Ready");
    } catch { }
}

document.addEventListener("DOMContentLoaded", init);
