# 🎙️ Voice-Activated IDE Bot

A **developer productivity platform** that allows programmers to **control their IDE using natural voice commands**.

## Features

- **Offline-first** speech-to-text using local Whisper
- **Local LLM** intent parsing via Ollama (Mistral/LLaMA)
- **Safe, deterministic** IDE automation
- **Optimized for Indian accents** and network conditions

## Quick Start

### Prerequisites

- Node.js 20+
- pnpm 9+
- Ollama (for local LLM)

### Installation

```bash
# Install dependencies
pnpm install

# Build all packages
pnpm build

# Run the desktop app
pnpm dev
```

## Project Structure

```
voice-ide-bot/
├── apps/
│   └── desktop/          # Electron desktop application
├── packages/
│   ├── core/             # Business logic
│   │   ├── audio-processing/
│   │   ├── command-orchestration/
│   │   ├── context-management/
│   │   └── error-handling/
│   ├── adapters/         # Provider implementations
│   │   ├── stt-adapters/     # Speech-to-text
│   │   ├── nlp-adapters/     # NLP/LLM
│   │   └── ide-adapters/     # IDE automation
│   ├── infrastructure/   # Cross-cutting concerns
│   │   ├── config/
│   │   └── logging/
│   └── shared/           # Reusable utilities
│       ├── types/
│       ├── utils/
│       └── constants/
```

## Phase 1 Commands

| Intent | Voice Examples |
|--------|---------------|
| CREATE_FILE | "create a file called utils.ts" |
| CREATE_COMPONENT | "create react component navbar" |
| EXPLAIN_FILE | "explain this file" |
| OPEN_FILE | "open app dot tsx" |

## Architecture

```
Audio → Local Whisper (STT) → Transcript → Local LLM (Intent) → Validator → IDE Adapter → IDE Action
```

## Development

```bash
# Typecheck all packages
pnpm typecheck

# Lint
pnpm lint

# Clean build artifacts
pnpm clean
```

## License

MIT
