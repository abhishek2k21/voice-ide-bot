# Phase 4.6: NLP Strategy & Model Decision

## Decision: Ollama as the Phase 4 Engine

As outlined in `phase4.md`, we have finalized **Ollama** as the NLP engine for Phase 4.

### Reasoning
1.  **Zero-Config**: Users download one installer, run `ollama serve`, and it works.
2.  **Node-Native Integration**: Simple REST API calls, no complex Python/Torch integration required in Electron.
3.  **Offline Capability**: Essential for a privacy-focused IDE tool.
4.  **Model Flexibility**: Can swap Mistral for Llama 3 or CodeLlama easily via config.

## Architecture: Pluggable Adapter
While we chose Ollama, the architecture is **Adapter-Based**.
- **Interface**: `NLPAdapter` (defined in `packages/adapters/nlp-adapters/src/index.ts`).
- **Current Implementation**: `OllamaAdapter` implements `NLPAdapter`.
- **Future-Proofing**: This allows us to swap in `HuggingFaceAdapter` or `OpenAIAdapter` in Phase 5/6 without changing the core or orchestration logic.

## Verification
- [x] `OllamaAdapter` fully implements `CONFIRM`, `CANCEL`, `REFACTOR_FILE`, etc.
- [x] Strict JSON parsing guarantees robust intent extraction.
- [x] `ALLOWED_INTENTS` list updated to include all Phase 4 capabilities.
- [x] Adapter passes `pnpm build`.

## Status
✅ Phase 4 NLP Strategy is Confirmed and Implemented.
