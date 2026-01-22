# Phase 5.1: Voice Orchestrator (The Brain)

## Goal
To implement a centralized, stateful controller (`VoiceOrchestrator`) that manages the entire voice interaction loop, enforcing safety and consistency.

## Implementation Details

### 1. Architecture
- **Package**: `@voice-ide-bot/voice-orchestrator`
- **Location**: `packages/core/voice-orchestrator`
- **Dependencies**: Integrated with NLP, Plan Builder, Plan Executor, and TTS.

### 2. State Machine
We implemented a strict state machine to manage the bot's lifecycle:

| State | Description |
|---|---|
| `IDLE` | Waiting for activation (Voice Start). |
| `LISTENING` | Recording and processing active speech. |
| `PROCESSING` | Sending audio to STT, then Text to NLP, then Intent to PlanBuilder. |
| `WAITING_FOR_CONFIRMATION` | Safety pause. Waiting for "Yes" or "No". |
| `EXECUTING` | Running the `ExecutionPlan` |
| `SPEAKING` | Providing TTS feedback. |
| `ERROR` | Handling and speaking errors. |

### 3. Logic Flow
1.  **Event**: `TRANSCRIPT` -> `processTranscript()`
2.  **NLP**: Parses intent (e.g., `REFACTOR_FILE`).
3.  **Plan**: Builds execution plan.
4.  **Confirm**: Checks `plan.requiresConfirmation` (Phase 4.5 logic).
    -   If `true`: Enters `WAITING_FOR_CONFIRMATION`, speaks prompt.
    -   If `false`: Auto-executes.
5.  **Execute**: Runs command via `PlanExecutor`.
6.  **Speak**: Announces result.

## Verification
- [x] Package compiles successfully.
- [x] Unused code cleaned up.
- [x] Circular dependencies avoided by using dependency injection in constructor.

## Next Steps (Phase 5.2)
- Add timeout logic (auto-cancel after 10s of silence).
- Refine confirmation prompts.
