# Phase 5.2: Confirmation & Timeout (Safety Rails)

## Goal
To ensure the bot acts safely by requiring confirmation for important actions and handling silence via timeouts.

## Implementation

### 1. Context-Aware Prompts
We moved away from generic "Confirm?" prompts. Using `buildConfirmationPrompt` in `VoiceOrchestrator`, the bot now constructs specific questions:

- **Refactor**: "I am about to refactor app.ts with instructions: extract interfaces. Should I proceed?"
- **Create**: "I will create a new file named utils.ts. Confirm?"
- **Find Bugs**: "I'll analyze the file for bugs. This might take a moment. Okay?"

### 2. Silence Safety (Timeout)
A `CONFIRMATION_TIMEOUT_MS` (10,000ms) timer starts when the bot asks for confirmation.

- **Logic**:
    1.  Bot speaks prompt.
    2.  State -> `WAITING_FOR_CONFIRMATION`.
    3.  Timer starts.
    4.  **If User speaks**: Timer cleared, response processed.
    5.  **If Timer expires**:
        -   State -> `IDLE` (Auto-cancel).
        -   Bot speaks: "I didn't hear a confirmation, so I won't make any changes."

### 3. State Management
- `transitionTo` method ensures timers are cleared when exiting the `WAITING` state, preventing race conditions.
- `handleConfirmationResponse` heuristic detects "yes", "sure", "do it" vs "no", "cancel", "don't".

## Verification
- [x] Compilation passed.
- [x] Logic covers all destructive intents defined in Phase 4.5.
- [x] Timeout safety mechanism integrated.
