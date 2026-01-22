# Phase 3 Epic 3.5 — Cloud Intelligence

**Status**: ✅ Complete  
**Date**: 2026-01-22

## Goal

Optional cloud fallback. Local-first **always**.

## Rules (Non-Negotiable)

| Rule | Status |
|------|--------|
| Cloud is opt-in | ✅ Disabled by default |
| Cloud never executes | ✅ Read-only assistance |
| Cloud only assists | ✅ Planning/explanation only |
| Local-first | ✅ Cloud is fallback |

## Deliverables

### ✅ Cloud Providers

| Provider | Model |
|----------|-------|
| OpenAI | gpt-4o-mini |
| Anthropic | claude-3-haiku |
| Google | gemini-pro |

### ✅ Configuration

```typescript
configureCloud({
  enabled: true,
  provider: "openai",
  apiKey: "sk-..."
});
```

### ✅ Use Cases

| Case | Trigger |
|------|---------|
| Large files | Content > 5000 chars |
| Low confidence | Local < 0.5 |
| Complex parsing | Fallback on failure |

## Files Created

| File | Description |
|------|-------------|
| `packages/adapters/cloud-adapters/` | NEW: Cloud module |

## What Cloud Can Do

- ✅ Assist with intent parsing
- ✅ Explain large files
- ✅ Complex refactor planning

## What Cloud Cannot Do

- ❌ Execute any action
- ❌ Modify files
- ❌ Run commands

## Next

**Epic 3.6**: Team & Enterprise Readiness
