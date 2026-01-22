# Phase 4.5: Confidence-Aware UX (Trust Builder)

## Summary
Implemented the "Safety Valve" and "Trust Builder" mechanisms. The system now evaluates intent confidence and risk level to decide whether to auto-execute or ask for confirmation.

## Logic Implemented

### 1. Confidence Thresholds
- **High Confidence (≥ 0.85)**: Auto-execute (unless destructive).
- **Medium Confidence (0.6 - 0.85)**: Requires Voice Confirmation.
- **Low Confidence (< 0.6)**: Rejected (or asks for clarification).

### 2. Risk Assessment
Defined `DESTRUCTIVE_INTENTS` that *always* require confirmation regardless of confidence:
- `CREATE_FILE`
- `CREATE_COMPONENT`
- `REFACTOR_FILE`
- `GENERATE_TESTS`
- `FIND_BUGS` (Expensive operation)

### 3. Implementation Details
**Location:** `packages/core/plan-builder/src/index.ts`
- Added `requiresConfirmation` flag to `ExecutionPlan`.
- Logic: `requiresConfirmation: (confidence < 0.85 && confidence >= 0.6) || DESTRUCTIVE_INTENTS.includes(intent)`

**Shared Types:** `packages/shared/types/src/index.ts`
- Added `CONFIRM` and `CANCEL` intents for the voice loop.
- Updated `ExecutionPlan` interface.

## Voice Loop Strategy (Phase 5 Integration)
The orchestration layer (`AudioRecorder`) will:
1.  Receive `INTENT_PARSED`.
2.  Call `buildPlan(intent)`.
3.  Check `plan.requiresConfirmation`.
4.  If `true`:
    - Speak: "I am about to [description]. Should I proceed?"
    - Enter State: `WAITING_FOR_CONFIRMATION`.
    - Listen for `CONFIRM` ("Yes") or `CANCEL` ("No").
5.  If `false`: Execute immediately.

## Verification
- [x] Types updated (`requiresConfirmation`, `CONFIRM`, `CANCEL`).
- [x] `PlanBuilder` correctly flags low-confidence or destructive plans.
- [x] Builds passed.
