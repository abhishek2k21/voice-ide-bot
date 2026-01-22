# Phase 3 Epic 3.4 — Safer Refactors

**Status**: ✅ Complete  
**Date**: 2026-01-22

## Goal

Code modification without breaking trust. Single-file, previewed, undoable.

## Deliverables

### ✅ New Refactor Intents

| Intent | Description |
|--------|-------------|
| `RENAME_SYMBOL` | Rename variable/function in single file |
| `EXTRACT_FUNCTION` | Extract lines into new function |
| `REFORMAT_FILE` | Trim whitespace, clean blank lines |

### ✅ Safety Features

| Feature | Status |
|---------|--------|
| Single-file only | ✅ |
| Always previewed | ✅ |
| Always undoable | ✅ |
| Never silent | ✅ |

### ✅ Preview System

```
🔧 Refactor Preview: RENAME_SYMBOL
📄 File: utils.ts

Rename "oldName" → "newName" (5 occurrences)

Changes (5):
  L12: const oldName = ...
       → const newName = ...
```

## Files Created

| File | Description |
|------|-------------|
| `packages/core/refactoring/` | NEW: Refactor module |
| `packages/shared/types/src/index.ts` | Updated IntentType |
| `packages/core/command-orchestration/src/index.ts` | Whitelist updated |

## Hard Limits (Per phase3.md)

- ❌ Multi-file refactor
- ❌ Delete operations
- ❌ Shell commands

## Next

**Epic 3.5**: Cloud Intelligence (Optional)
