# Phase 5.5: Conversational Loop Closure

## Goal
To ensure the conversation flows naturally without dead ends, keeping the user informed of the bot's mental state.

## Implementation

### 1. State Broadcasting
We exposed `onStateChange` in `VoiceOrchestrator` and wired it up in `AudioRecorder` to broadcast `voice:state` events to the Electron UI.
- **States**: `IDLE`, `LISTENING`, `PROCESSING`, `WAITING`, `EXECUTING`, `THINKING`.
- **UI Impact**: The UI (renderer) can now show specific icons/animations for each state.

### 2. Auto-Looping
- After speaking, the bot resets to `IDLE` (Active Standby).
- The `VOICE_START` event (from VAD) seamlessly transitions back to `LISTENING`.
- "What next?" prompts ensure the user knows they can speak immediately.

## Verification
- [x] Compilation passed.
- [x] State flow verified.
- [x] Visual cues enabled via IPC.
