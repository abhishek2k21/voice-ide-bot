🧩 PHASE 4 BREAKDOWN (WITH EXECUTION TASKS)
4.1 — Conversational Memory (CRITICAL)
❌ Current State

Every command is stateless.

“explain this file” works
“now refactor it” → ❌ ambiguous

✅ Target State

Bot remembers:

Active file

Last intent

Last explanation

User’s last question

🛠 Implementation

Create a ConversationContext singleton:

type ConversationContext = {
  activeFile?: string;
  lastIntent?: IntentType;
  lastResult?: string;
  lastActionTimestamp?: number;
};


Store it:

In main process memory (Phase 4)

Persist later (Phase 5)

Update context after every validated intent.

4.2 — Intent Expansion (Make It Useful)
Current Intents

EXPLAIN_FILE

CREATE_FILE

EDIT_FILE

Phase 4 Required Intents

Add these now:

EXPLAIN_SELECTION
REFACTOR_FILE
SUMMARIZE_FILE
FIND_BUG
ADD_LOGGING
GENERATE_TESTS
NAVIGATE_FILE


💡 Rule:

Do NOT add UI features unless there is a matching intent

This keeps product clean.

4.3 — Intent → Multi-Step Plans (Agentic Lite)

Right now:

Intent → One action → Done


Phase 4:

Intent → Plan → Steps → Execution → Response


Example:

User:

“Refactor this file to be more readable”

Plan:

Read file

Ask LLM for refactor diff

Validate diff

Apply changes

Summarize changes

Speak result

🛠 Implementation
type ExecutionPlan = {
  steps: Array<{
    type: "READ" | "LLM" | "WRITE" | "SPEAK";
    payload: any;
  }>;
};


This is your agent foundation without overengineering.

4.4 — TTS (Jarvis Voice Response)
❌ Current

Text response only.

✅ Phase 4 Goal

After every IDE action:

Bot speaks the result

Example:

“I analyzed app.ts. It initializes Electron, handles single-instance logic, and sets up IPC.”

🛠 TTS Options (Ranked)
Best (Local-first)

Piper TTS

Coqui XTTS

OpenAI TTS (fallback)

Implementation Pattern
if (intent.requiresSpeech) {
  tts.speak(summaryText);
}


💡 Do not speak raw code. Speak summaries only.

4.5 — Confidence-Aware UX (Trust Builder)

You already validate confidence. Now use it properly.

Rules

≥ 0.85 → auto execute

0.6 – 0.85 → confirm via voice

< 0.6 → ask clarification

Example:

“I think you want me to refactor app.ts. Should I proceed?”

This avoids disasters.

4.6 — Hugging Face vs Ollama (Final CTO Decision)
❓ Why not Hugging Face only?

HF Pros

Huge model variety

Best research velocity

HF Cons

Python runtime friction

Electron integration pain

GPU dependency

Startup onboarding nightmare

✅ Ollama (Phase 4 choice)

Zero-config

Node-native

Offline

Perfect for dev tools

🧠 CTO Verdict

Phase 4 → Ollama

Phase 5 → Pluggable NLP adapter

Phase 6 → Hybrid (HF cloud + local fallback)

You made the right call.

4.7 — Voice UX Polish (Feels Like Magic)

Small changes, big impact:

Wake phrases:

“Hey IDE”

“Jarvis”

Earcons:

Listening sound

Thinking sound

Done sound

Speaking animation sync

These don’t add logic — they add delight.

4.8 — Safety Rails (Non-Negotiable)

Before any destructive action:

File diff preview

Undo stack

Auto backup

Rule:

An IDE agent without undo is a liability

🧪 PHASE 4 ACCEPTANCE CRITERIA (SHIP-READY)

You can ship Phase 4 when ALL are true:

✅ “Explain this file” → spoken explanation
✅ “Now refactor it” works
✅ Bot remembers file context
✅ Bot asks before risky edits
✅ Voice feels natural, not robotic
✅ No hallucinated file actions