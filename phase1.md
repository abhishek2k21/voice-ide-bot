PHASE 1 — MVP: Voice → Intent → Antigravity IDE
Role Definition

CTO / Execution Architect: Defines architecture, guardrails, acceptance criteria

Copilot Pro: Implements code + produces markdown task reports

Scope Rule:

If it does not directly enable voice → IDE action, it does NOT belong in Phase 1.

Phase 1 Objective (Non-Negotiable)

A developer can speak a command and see a safe, deterministic change inside Antigravity IDE — fully offline for speech, using an open-source LLM for intent parsing.

No dashboards.
No analytics.
No training pipelines.
No cloud LLMs.

System Capabilities at End of Phase 1
Must Work

🎙️ Microphone input

🧠 Local speech-to-text (offline)

🧩 Open-source LLM for intent parsing

🛡️ Strict intent validation

🧑‍💻 Antigravity IDE automation

🔁 Undo / safe failure

Must NOT Exist

❌ Cloud LLM dependency

❌ Free-form LLM execution

❌ Multi-IDE support

❌ Web dashboard

❌ Model training

Canonical Phase-1 Architecture
Audio
 ↓
Local Whisper (STT)
 ↓
Transcript (plain text)
 ↓
Open-Source LLM (Intent JSON only)
 ↓
Intent Validator (core)
 ↓
Antigravity IDE Adapter
 ↓
IDE Action + Feedback

Technology Decisions (Locked for Phase 1)
Layer	Choice	Reason
STT	Whisper (local / faster-whisper)	Best offline accuracy
LLM	LLaMA / Mistral (local via Ollama)	Open-source, deterministic
Runtime	Node.js + TypeScript	IDE automation ecosystem
App	Electron	Desktop + system access
IDE	Antigravity	Primary integration target
Phase-1 Command Scope (STRICT)

Only these commands are allowed:

Intent	Voice Examples
CREATE_FILE	“create a file called utils.ts”
CREATE_COMPONENT	“create react component navbar”
EXPLAIN_FILE	“explain this file”
OPEN_FILE	“open app dot tsx”

Anything else → rejected safely.

Canonical Intent Schema (LLM Output Contract)
{
  "intent": "CREATE_COMPONENT",
  "confidence": 0.91,
  "params": {
    "name": "Navbar",
    "framework": "react",
    "language": "typescript"
  }
}

Hard Rules

JSON only

No markdown

No prose

Confidence required

Intent must be whitelisted

Execution Tasks (Copilot-Ready)

Each task MUST produce a markdown report at:

docs/reports/phase-1/<task-name>.md

🔹 TASK 1 — Monorepo + Project Skeleton

Objective

Initialize pnpm monorepo

Electron app

Core + adapters structure

Deliverables

Working Electron shell

Folder structure created

README updated

Copilot Instructions

Do not add unused packages

No web dashboard

Output task-1-setup.md

🔹 TASK 2 — Audio Capture + Local STT

Objective

Capture microphone audio

Transcribe using local Whisper

Deliverables

Transcript printed to console

Offline only

Tech

faster-whisper OR whisper.cpp

Copilot Instructions

No NLP yet

Save audio samples locally

Output task-2-stt.md

🔹 TASK 3 — Open-Source LLM Adapter (Intent Only)

Objective

Convert transcript → Intent JSON

Tech Options (Choose One)

Mistral 7B via Ollama

LLaMA 3 via Ollama

Deliverables

NLPAdapter interface

Local LLM implementation

Strict JSON schema enforcement

Copilot Instructions

LLM must NOT execute actions

JSON schema validation mandatory

Output task-3-llm-adapter.md

🔹 TASK 4 — Intent Validation Layer

Objective

Block unsafe or low-confidence intents

Rules

confidence < 0.7 → reject

unknown intent → reject

Deliverables

Validator module

Error types

Logs

Copilot Instructions

No IDE calls here

Output task-4-validator.md

🔹 TASK 5 — Antigravity IDE Adapter

Objective

Execute validated commands inside Antigravity

Scope

File creation

Component scaffold

File open

Explain file (read-only)

Deliverables

Antigravity adapter

Safe file operations

Undo support

Copilot Instructions

No dynamic eval

No shell injection

Output task-5-antigravity.md

🔹 TASK 6 — End-to-End Wiring

Objective

Connect all components

Deliverables

Voice command → IDE action

Visible feedback

Error recovery

Copilot Instructions

Log every step

Fail safely

Output task-6-e2e.md

Acceptance Criteria (CTO Sign-Off)

Phase 1 is complete only if:

I can say:

“Create a React component called Navbar”

And Antigravity creates the file

Offline

With deterministic behavior

With a markdown report of all tasks

What Happens After Phase 1 (Explicitly Not Now)

Accent fine-tuning

Multi-IDE support

Cloud LLM fallback

UI dashboard

Telemetry