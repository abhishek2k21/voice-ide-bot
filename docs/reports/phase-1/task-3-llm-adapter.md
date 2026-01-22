# Task 3 — Open-Source LLM Adapter

**Status**: ✅ Complete  
**Date**: 2026-01-22

## Objective

Convert voice transcripts to validated Intent JSON using local LLM via Ollama.

## Deliverables

### ✅ OllamaAdapter Implementation

- HTTP client for local Ollama API (`http://localhost:11434`)
- Configurable model selection (default: Mistral)
- Low temperature (0.1) for deterministic output

### ✅ Intent Parsing System Prompt

- Strict JSON output format
- Covers all Phase 1 intents: CREATE_FILE, CREATE_COMPONENT, EXPLAIN_FILE, OPEN_FILE
- Handles spoken file extensions ("dot ts" → ".ts")

### ✅ JSON Schema Validation

- Extracts JSON from raw LLM response (handles markdown code blocks)
- Validates intent type against whitelist
- Sanitizes file names and component names
- Returns low-confidence fallback on errors

### ✅ Pipeline Integration

- STT → NLP adapter wired in audio recorder
- Intent events emitted via IPC to renderer

## Files Modified/Created

| File | Action |
|------|--------|
| `packages/adapters/nlp-adapters/src/index.ts` | Modified - OllamaAdapter |
| `apps/desktop/src/main/audio-recorder.ts` | Modified - NLP integration |
| `apps/desktop/src/main/ipc-handlers.ts` | Modified - Intent events |

## Prerequisites

Ollama must be running with Mistral:
```bash
ollama run mistral
```

## Verification

1. Start Ollama: `ollama run mistral`
2. Run app: `cd apps/desktop && pnpm dev`
3. Speak: "Create a React component called Navbar"
4. Expected intent:
```json
{
  "intent": "CREATE_COMPONENT",
  "confidence": 0.95,
  "params": { "name": "Navbar", "framework": "react", "language": "typescript" }
}
```

## Next Steps

- **Task 4**: Intent Validation Layer
