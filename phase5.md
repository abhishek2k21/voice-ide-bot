🎯 Phase 5 Goals (Non-Negotiable)

By the end of Phase 5, the system must:

Hold multi-turn conversations

Ask for confirmation when needed

Execute plans safely

Speak results clearly

Recover gracefully from silence, ambiguity, or failure

This is the phase where your product becomes sticky.

Phase 5 Architecture (Big Picture)
🎤 Voice
 ↓
🧠 NLP + Memory
 ↓
📋 Plan Builder
 ↓
🧭 Voice Orchestrator (STATEFUL)
 ↓
⚙️ Executor
 ↓
🔊 TTS Response
 ↓
🎤 Listening Again


Key change:
Everything is now coordinated by a single state machine.

Phase 5.1 — Voice Orchestrator (Core Brain)
Objective

Centralize all decision-making into one stateful controller.

New Package
packages/core/voice-orchestrator/

States (Must Be Explicit)
enum VoiceState {
  IDLE,
  LISTENING,
  PROCESSING,
  WAITING_FOR_CONFIRMATION,
  EXECUTING,
  SPEAKING,
  ERROR
}

Responsibilities

Own the current state

Accept events (voice/text/timeout)

Decide next action

Block unsafe transitions

Events It Handles
Event	Source
VOICE_START	Mic
TRANSCRIPT_READY	STT
INTENT_PARSED	NLP
PLAN_BUILT	PlanBuilder
CONFIRM / CANCEL	Voice
EXECUTION_DONE	Executor
TIMEOUT	Timer
ERROR	Anywhere
Phase 5.2 — Confirmation Dialogue Engine
Objective

Make confirmations clear, safe, and human-friendly.

Rules (Strict)

No vague confirmations

Always mention:

Action

File(s)

Impact

Example Prompt Builder
buildConfirmationPrompt(plan): string


Output example:

“I’m about to refactor app.ts to extract interfaces and improve structure. Should I proceed?”

Confirmation Handling
User Says	Result
Yes / Confirm	Execute plan
No / Cancel	Abort + speak confirmation
Silence (10s)	Auto-cancel
Phase 5.3 — Voice Timeout & Safety Guards
Objective

Prevent accidental or delayed execution.

Timeouts
Situation	Timeout	Action
Waiting confirmation	8–10 sec	Cancel
Speaking result	End of TTS	Resume listening
Error state	Immediate	Speak error + reset
Spoken Timeout Response

“I didn’t hear a confirmation, so I won’t make any changes.”

Phase 5.4 — Full Speak-Back Strategy (Jarvis Effect)
Objective

The bot always talks back like a teammate.

When the Bot Must Speak

After plan preview

After confirmation

After execution

After cancel

After error

Response Templates
Situation	Example
Success	“Refactoring complete. The file is cleaner now.”
Explain	“This file defines the app lifecycle and window management.”
Cancel	“Okay, I won’t make any changes.”
Error	“I ran into an issue while analyzing the file.”
Phase 5.5 — Conversational Loop Closure
Objective

Never leave the user guessing what to do next.

After every response:

Return to listening

Visual cue: mic active

Spoken cue (optional): “What would you like to do next?”

This creates a flow state.

Phase 5.6 — Antigravity IDE Integration (Final Form)
Objective

Antigravity becomes the execution surface, not the brain.

Responsibilities

Execute file operations

Apply refactors

Open files

Provide file content

Forbidden

No planning

No confirmation logic

No memory

Antigravity = hands
Your agent = brain

Phase 5.7 — Golden Demo Scenarios (Must Pass)

These are release blockers.

1️⃣ Explain → Follow-up
User: Explain this file
Bot: (Explains)
User: Now refactor it
Bot: (Asks confirmation)

2️⃣ Destructive Cancel
User: Generate tests
Bot: Should I proceed?
User: No
Bot: Okay, I won’t make changes.

3️⃣ Silence Safety
Bot: Should I proceed?
(User silent)
Bot: I won’t proceed without confirmation.

4️⃣ Multi-Turn Memory
User: Open app.ts
User: Explain it
User: Summarize briefly

Phase 5 Deliverables Checklist
Item	Status
VoiceOrchestrator	⬜
State machine	⬜
Confirmation flow	⬜
Timeout handling	⬜
TTS integration	⬜
End-to-end loop	⬜
Demo scenarios	⬜