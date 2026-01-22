🧠 PHASE 2 — Intelligence, Context & Trust
Phase Name

Phase 2: Context-Aware Intelligence (Non-Destructive)

Phase 2 North Star

Make the system feel “aware” and helpful without increasing its power or risk.

Phase 1 proved:

Voice → IDE execution works

Offline-first is viable

Safety boundaries are real

Phase 2 is about:

Understanding more

Asking before acting

Reducing user effort

Increasing trust

⚠️ Phase 2 is NOT about adding more commands.

What Phase 2 Is (Very Important)
✅ Phase 2 IS

Context awareness

Better interpretation

Clarification flows

Robustness to accents & noise

Intelligence inside guardrails

❌ Phase 2 IS NOT

More destructive commands

Auto-refactoring

Running shell commands

Multi-file edits

“Agentic” autonomy

If something increases blast radius → not Phase 2

Phase 2 Core Outcomes (User Perspective)

By the end of Phase 2, a developer should feel:

“It knows where I am in the project”

“It understands what file I mean”

“It asks before doing something risky”

“It works better with my accent”

“I trust it more than before”

Canonical Phase 2 Architecture Additions
Phase 1 Pipeline
+ 
Context Layer
+
Clarification Layer
+
Robustness Layer


Visually:

🎤 Audio
 → 📝 STT
 → 🧠 LLM (intent)
 → 🛡️ Validator
 → 🧠 Context Resolver   ← NEW
 → 🤔 Clarifier          ← NEW
 → 🎯 IDE Adapter

PHASE 2 EPICS (High-Level)

Phase 2 is split into 5 Epics.

You will execute them sequentially, not in parallel.

EPIC 2.1 — IDE Context Awareness
Goal

The system knows where the developer is working.

Context Signals (Read-Only)

Active file

Cursor position

Selected text

Project root

Language / framework (best-effort)

New Capability Examples

“Explain this file” → current active file

“Create component here” → correct folder

“Open utils” → resolves nearest match

Hard Rules

Context is read-only

Context never executes actions

Context never modifies state

New Core Module
packages/core/context-management/

Output Example
{
  "activeFile": "src/components/Navbar.tsx",
  "language": "typescript",
  "framework": "react",
  "cursorLine": 12
}

EPIC 2.2 — Intent Clarification Flow (Human-in-the-Loop)
Goal

Never guess when ambiguity exists.

When Clarification Triggers

Confidence between 0.5 – 0.7

Multiple matching files

Missing required params

Ambiguous references (“that file”, “this component”)

Example Flow

User: “Open utils”
System:

“I found 3 files: utils.ts, utils.test.ts, utils/helpers.ts. Which one?”

Rules

No execution during clarification

Clarification state blocks pipeline

User response resumes pipeline

This Is Critical

This is where trust increases dramatically.

EPIC 2.3 — Voice Robustness & UX Quality
Goal

Make voice interaction feel smooth, not brittle.

Improvements

Voice Activity Detection (VAD)

Auto stop on silence

Cancel on interruption

Noise tolerance improvements

Why Now?

Phase 1 proved correctness

Phase 2 improves comfort

Explicitly Not Doing

No streaming partial execution

No mid-command execution

EPIC 2.4 — Indian Accent & Language Robustness
Goal

Reduce friction for Indian English speakers.

Scope

Kannada-English

Hindi-English

Tamil-English

Techniques

Post-STT normalization rules

Common pronunciation maps

Command-template matching before LLM

Example
“component banana” → “component banana”


↓ normalization

“component banana” → CREATE_COMPONENT(name=Banana)


⚠️ Still no model training yet
We optimize inputs, not models.

EPIC 2.5 — Explain Mode (Read-Only Intelligence)
Goal

Add value without risk.

Allowed Explain Actions

Explain file

Explain function at cursor

Summarize component

Describe folder purpose

Rules

Read-only

No edits

No code generation

No refactors

This becomes your daily-use killer feature.

Phase 2 Intent Policy (Locked)
No New Execution Intents

Phase 2 does NOT add:

DELETE_FILE

RENAME_FILE

MOVE_FILE

REFACTOR

RUN_COMMAND

All execution remains Phase 1 scope.

Phase 2 Acceptance Criteria (CTO Sign-Off)

Phase 2 is complete only if:

✅ Commands work without specifying full paths
✅ Ambiguous commands ask questions
✅ System never “guesses”
✅ Accent errors are reduced
✅ Explain mode is genuinely useful
✅ No new destructive capability added

Phase 2 Deliverables (Artifacts)

You must have:

Context schema docs

Clarification state machine

UX flows for ambiguity

Updated README

Markdown report per epic