# Phase 4.2: Intent Expansion Report

## Summary
Expanded the intent system to include advanced development capabilities. The bot now recognizes and parses commands for summarizing files, refactoring code, finding bugs, and generating tests.

## New Intents Added

### 1. SUMMARIZE_FILE
- **Goal:** Get a concise or detailed summary of a file.
- **Params:** `style?: "brief" | "detailed"`
- **Example:** "summarize this file briefly"

### 2. REFACTOR_FILE
- **Goal:** Request code refactoring with specific instructions.
- **Params:** `instructions: string`
- **Example:** "refactor this to extract interface"

### 3. FIND_BUGS
- **Goal:** analyze code for potential bugs.
- **Params:** `description?: string`
- **Example:** "find bugs in this file"

### 4. GENERATE_TESTS
- **Goal:** detailed test generation for the active file.
- **Params:** `framework?: "jest" | "vitest" | "mocha"`
- **Example:** "generate tests for this"

## Changes Made

### Shared Types
**Location:** `packages/shared/types/src/index.ts`
- Added `SummarizeFileParams`, `RefactorFileParams`, `FindBugParams`, `GenerateTestsParams` interfaces.
- Updated `IntentType` and `IntentParams` unions.

### NLP Adapter
**Location:** `packages/adapters/nlp-adapters/src/index.ts`
- Updated `INTENT_SYSTEM_PROMPT` with:
  - New intents in SCHEMA
  - Examples for each new intent to guide the LLM

## Verification status
- [x] Compilation success
- [x] Types integration
- [ ] Runtime testing (Requires Phase 4.3 execution engine)

## Next Steps
Implement the execution logic for these intents in Phase 4.3 (Plan Builder & Execution Engine).
