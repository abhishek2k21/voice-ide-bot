# Task 2 — Audio Capture + Local STT

**Status**: ✅ Complete  
**Date**: 2026-01-22

## Objective

Capture microphone audio and transcribe using local Whisper (offline).

## Deliverables

### ✅ Audio Capture

- **Renderer**: Web Audio API with AudioWorklet for efficient processing
- **IPC**: Audio chunks streamed from renderer to main process
- **Preload**: Secure bridge for audio data transfer

### ✅ Local Whisper Integration

- `whisper-node` 1.1.1 installed and configured
- `LocalWhisperAdapter` with WAV file conversion
- Fallback handling when Whisper unavailable

### ✅ Audio Sample Saving

- Samples saved to `%APPDATA%/voice-ide-bot/audio-samples/`
- Raw Float32 format for debugging

## Files Modified/Created

| File | Action |
|------|--------|
| `apps/desktop/src/renderer/index.ts` | Modified - Audio capture |
| `apps/desktop/src/renderer/audio-worklet.js` | New - AudioWorklet processor |
| `apps/desktop/src/main/audio-recorder.ts` | New - Audio buffering + STT |
| `apps/desktop/src/main/ipc-handlers.ts` | Modified - Audio IPC |
| `apps/desktop/src/preload/preload.ts` | Modified - Audio API |
| `packages/adapters/stt-adapters/src/index.ts` | Modified - Whisper adapter |
| `data/audio-samples/.gitkeep` | New - Audio samples dir |

## Tech Stack

- **Audio Capture**: Web Audio API + AudioWorklet
- **STT**: whisper-node 1.1.1 (wraps whisper.cpp)
- **Model**: base.en (default, ~150MB)

## Verification

```powershell
cd C:\Users\kumar\Desktop\WorkSpace\audiotor\apps\desktop
pnpm dev
```

1. Click microphone button
2. Grant microphone permission
3. Speak a command
4. View transcript in UI

## Next Steps

- **Task 3**: Open-Source LLM Adapter (transcript → intent JSON)
