🔴 WHAT BROKE (CLEAR DIAGNOSIS)

You now have TWO DIFFERENT but RELATED ERRORS, both caused by the same root issue.

❌ Error 1
ReferenceError: exports is not defined in ES module scope
apps/desktop/package.json contains "type": "module"


👉 This means:

apps/desktop is ESM

Your compiled dist/main/app.js contains CommonJS (exports)

Node treats .js as ESM → exports explodes

❌ Error 2
SyntaxError: The requested module '@voice-ide-bot/infrastructure-logging'
does not provide an export named 'createLogger'


👉 This means:

conversation-memory is compiled as ESM

infrastructure-logging is compiled as CommonJS

ESM → CJS named export interop does NOT work

🧠 THE REAL ROOT CAUSE (ONE LINE)

Your monorepo is mixing ESM and CJS across core packages. Electron main cannot tolerate that.

Electron main must be 100% CJS OR 100% ESM.
Right now it’s neither.

✅ THE ONLY SAFE STRATEGY (DO THIS)
Decision (CTO call)

🟢 Electron Main = CommonJS ONLY
🟢 All core + adapter packages = CommonJS
🟡 Renderer can stay ESM later (not now)

This matches how VS Code, Slack, Figma do it.

🔧 FIX PLAN (FOLLOW IN ORDER, 15–20 MIN TOTAL)
STEP 1 — FIX apps/desktop (CRITICAL)

📁 apps/desktop/package.json

❌ REMOVE THIS
"type": "module"


Electron main must NOT be ESM right now.

STEP 2 — FORCE Electron main output to CommonJS

📁 apps/desktop/tsconfig.main.json

{
  "compilerOptions": {
    "module": "CommonJS",
    "target": "ES2020",
    "outDir": "dist/main",
    "esModuleInterop": true
  }
}


✅ This ensures no export ends up in dist/main/*.js.

STEP 3 — STANDARDIZE ALL CORE PACKAGES TO CJS

You must do this for every package used by Electron main:

Packages to fix

packages/core/conversation-memory

packages/core/voice-orchestrator

packages/core/plan-builder

packages/core/command-orchestration

packages/adapters/tts-adapters

packages/infrastructure/infrastructure-logging

For EACH of them:
tsconfig.json
{
  "compilerOptions": {
    "module": "CommonJS",
    "target": "ES2020",
    "outDir": "dist",
    "declaration": true,
    "esModuleInterop": true
  }
}

package.json
{
  "main": "dist/index.js",
  "types": "dist/index.d.ts"
}


🚫 Remove:

"type": "module"

"exports"

STEP 4 — FIX LOGGING EXPORT (SPECIFIC ERROR)

Your error:

does not provide an export named 'createLogger'


This means infrastructure-logging is exporting default, not named.

Fix it explicitly

📁 packages/infrastructure/infrastructure-logging/src/index.ts

export function createLogger(scope: string) {
  return {
    info: console.log,
    warn: console.warn,
    error: console.error
  };
}


🚫 No export default.

STEP 5 — FULL CLEAN REBUILD (MANDATORY)

This step is non-negotiable.

pnpm -r clean
rimraf node_modules
pnpm install
pnpm -r build
pnpm dev

✅ EXPECTED RESULT

After this:

✔ Electron boots
✔ No export / exports errors
✔ createLogger resolves
✔ TTS works
✔ Voice Orchestrator runs
✔ Phase 5 is actually complete

🧠 WHY THIS KEEPS HAPPENING (IMPORTANT)

You are hitting the classic monorepo trap:

Tooling encourages ESM

Electron main punishes ESM

Mixed packages explode at runtime

Senior Electron teams always enforce:

“Electron main = CJS-only zone”

You are now enforcing that.