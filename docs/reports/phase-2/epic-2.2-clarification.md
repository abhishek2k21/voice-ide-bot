# Phase 2 Epic 2.2 — Intent Clarification Flow

**Status**: ✅ Complete  
**Date**: 2026-01-22

## Goal

Never guess when ambiguity exists. **Human-in-the-loop.**

## Deliverables

### ✅ Clarification Triggers

| Trigger | Description |
|---------|-------------|
| Low Confidence | 0.5-0.7 confidence → ask "Did you mean?" |
| Multiple Files | 3+ matches → show options |
| Missing Params | Required param missing → ask |

### ✅ State Machine

```
IDLE → PENDING (waiting) → RESOLVED/CANCELLED → IDLE
```

- Pipeline **blocked** during clarification
- Audio ignored while pending
- User response resumes flow

### ✅ UI Dialog

- Option buttons for file selection
- Confirm/Cancel for low confidence
- Pink accent color for visibility

## Files Created/Modified

| File | Change |
|------|--------|
| `packages/core/clarification/` | NEW module |
| `apps/desktop/src/main/ipc-handlers.ts` | Clarification IPC |
| `apps/desktop/src/main/audio-recorder.ts` | Blocking + flow |
| `apps/desktop/src/preload/preload.ts` | Clarification API |
| `apps/desktop/src/renderer/index.ts` | Dialog UI |
| `apps/desktop/src/renderer/index.html` | Dialog styling |

## Example Flow

**Say**: "Open utils"  
**System**: "Found 3 files. Which one?"  
**UI shows**: `utils.ts` | `utils.test.ts` | `helpers.ts` | Cancel  
**User clicks**: `utils.ts`  
**Result**: File opens

## Next

**Epic 2.3**: Voice Robustness & UX Quality
