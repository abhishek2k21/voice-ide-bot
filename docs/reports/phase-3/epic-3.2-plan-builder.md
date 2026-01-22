# Phase 3 Epic 3.2 — Plan Builder

**Status**: ✅ Complete  
**Date**: 2026-01-22

## Goal

No execution without a plan. User sees exactly what will happen.

## Deliverables

### ✅ ExecutionPlan Schema

```json
{
  "id": "plan-123",
  "steps": [
    { "action": "CREATE_COMPONENT", "description": "Create React component Navbar" },
    { "action": "OPEN_FILE", "description": "Open file Navbar.tsx" }
  ],
  "summary": "2 actions: CREATE_COMPONENT → OPEN_FILE",
  "riskLevel": "moderate",
  "requiresConfirmation": true
}
```

### ✅ Plan Features

| Feature | Description |
|---------|-------------|
| Immutable | Cannot modify after creation |
| Visible | User sees all steps |
| Validated | Checked before execution |
| Risk-labeled | safe / moderate / high |

### ✅ Plan Formatting

- `formatPlanForDisplay()` - Human-readable text
- `formatPlanForSpeech()` - TTS-ready output

### ✅ IPC Events

| Event | Description |
|-------|-------------|
| `plan:preview` | Show plan to user |
| `plan:confirm` | User confirms execution |
| `plan:cancel` | User rejects plan |

## Files Created

| File | Description |
|------|-------------|
| `packages/core/plan-builder/` | NEW: Plan builder module |
| `apps/desktop/src/main/ipc-handlers.ts` | Plan IPC |

## Example Speech

> "I will do 2 things: Create React component Navbar, Open file Navbar.tsx. Say yes to confirm."

## Next

**Epic 3.3**: Preview & Confirmation UX
