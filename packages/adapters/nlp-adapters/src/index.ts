/**
 * NLP/LLM Adapters
 *
 * Provides intent parsing through local LLMs via Ollama.
 * Phase 1 uses Mistral or LLaMA models.
 */

import { createLogger } from "@voice-ide-bot/infrastructure-logging";
import type { Intent, IntentType } from "@voice-ide-bot/shared-types";

const logger = createLogger("NLP");

export interface NLPAdapter {
    /** Provider name */
    readonly name: string;
    /** Initialize the adapter */
    initialize(): Promise<void>;
    /** Parse transcript into intent */
    parseIntent(transcript: string): Promise<Intent>;
    /** Check if adapter is ready */
    isReady(): boolean;
    /** Cleanup resources */
    dispose(): Promise<void>;
}

export interface OllamaOptions {
    /** Ollama server URL (default: http://localhost:11434) */
    baseUrl?: string;
    /** Model name (default: mistral) */
    model?: string;
    /** Request timeout in ms (default: 30000) */
    timeout?: number;
}

/** Allowed intents for Phase 4 */
const ALLOWED_INTENTS: IntentType[] = [
    "CREATE_FILE",
    "CREATE_COMPONENT",
    "EXPLAIN_FILE",
    "OPEN_FILE",
    "SUMMARIZE_FILE",
    "REFACTOR_FILE",
    "FIND_BUGS",
    "GENERATE_TESTS",
    "CONFIRM",
    "CANCEL",
    "UNKNOWN",
];

/**
 * Normalize transcript before NLP processing.
 * Handles common voice recognition variations.
 */
function normalizeTranscript(text: string): string {
    return text
        .replace(/\bexplain about\b/gi, "explain")
        .replace(/\btell me about\b/gi, "explain")
        .replace(/\bdescribe\b/gi, "explain")
        .replace(/\bdot\s+(\w+)/gi, ".$1")
        .trim();
}

/** System prompt for intent parsing - STRICT JSON ONLY */
const INTENT_SYSTEM_PROMPT = `You are a machine that outputs ONLY JSON. No explanations. No markdown. No backticks.

RULES:
- Output ONLY valid JSON
- No text before or after JSON
- If unsure, return {"intent":"UNKNOWN","confidence":0.0,"params":{}}

SCHEMA:
{
  "intent": "CREATE_FILE" | "CREATE_COMPONENT" | "EXPLAIN_FILE" | "OPEN_FILE" | "SUMMARIZE_FILE" | "REFACTOR_FILE" | "FIND_BUGS" | "GENERATE_TESTS" | "CONFIRM" | "CANCEL" | "UNKNOWN",
  "confidence": number between 0 and 1,
  "params": {
    "fileName"?: string,
    "filePath"?: string,
    "name"?: string,
    "framework"?: "react" | "vue" | "angular",
    "language"?: "typescript" | "javascript",
    "style"?: "brief" | "detailed",
    "instructions"?: string,
    "description"?: string
  }
}

EXAMPLES:
Input: "explain this file"
{"intent":"EXPLAIN_FILE","confidence":0.95,"params":{}}

Input: "summarize this file briefly"
{"intent":"SUMMARIZE_FILE","confidence":0.92,"params":{"style":"brief"}}

Input: "refactor this to extract interface"
{"intent":"REFACTOR_FILE","confidence":0.90,"params":{"instructions":"extract interface"}}

Input: "find bugs in this file"
{"intent":"FIND_BUGS","confidence":0.95,"params":{}}

Input: "generate tests for this"
{"intent":"GENERATE_TESTS","confidence":0.93,"params":{}}

Input: "yes do it"
{"intent":"CONFIRM","confidence":0.98,"params":{}}

Input: "no cancel"
{"intent":"CANCEL","confidence":0.98,"params":{}}

Input: "create a file called utils.ts"
{"intent":"CREATE_FILE","confidence":0.92,"params":{"fileName":"utils.ts"}}

Input: "open app.tsx"
{"intent":"OPEN_FILE","confidence":0.90,"params":{"fileName":"app.tsx"}}

Input: "create react component navbar"
{"intent":"CREATE_COMPONENT","confidence":0.88,"params":{"name":"navbar","framework":"react","language":"typescript"}}

Input: "something unclear"
{"intent":"UNKNOWN","confidence":0.10,"params":{}}`;

/**
 * Ollama NLP Adapter
 *
 * Uses local Ollama server for intent parsing.
 */
export class OllamaAdapter implements NLPAdapter {
    readonly name = "ollama";
    private ready = false;
    private options: Required<OllamaOptions>;

    constructor(options: OllamaOptions = {}) {
        this.options = {
            baseUrl: options.baseUrl ?? "http://localhost:11434",
            model: options.model ?? "mistral",
            timeout: options.timeout ?? 30000,
        };
    }

    async initialize(): Promise<void> {
        logger.info("Initializing Ollama NLP adapter", {
            baseUrl: this.options.baseUrl,
            model: this.options.model,
        });

        // Check if Ollama is available
        try {
            const response = await fetch(`${this.options.baseUrl}/api/tags`, {
                signal: AbortSignal.timeout(5000),
            });

            if (response.ok) {
                const data = await response.json() as { models?: { name: string }[] };
                const models = data.models?.map((m) => m.name) ?? [];
                logger.info("Ollama server connected", { models });

                if (!models.some((m: string) => m.includes(this.options.model))) {
                    logger.warn(`Model ${this.options.model} not found, available: ${models.join(", ")}`);
                }
            } else {
                logger.warn("Ollama server responded with error", { status: response.status });
            }

            this.ready = true;
        } catch (error) {
            logger.warn("Ollama server not available, will retry on first request", { error });
            this.ready = true; // Still mark ready, will fail gracefully on parse
        }

        logger.info("Ollama NLP adapter initialized");
    }

    async parseIntent(transcript: string): Promise<Intent> {
        // Normalize transcript to handle common voice recognition variations
        const normalizedTranscript = normalizeTranscript(transcript);
        logger.info("Parsing intent from transcript", {
            original: transcript,
            normalized: normalizedTranscript
        });

        try {
            const prompt = `${INTENT_SYSTEM_PROMPT}\n\nVOICE COMMAND: "${normalizedTranscript}"\n\nJSON RESPONSE:`;

            const response = await fetch(`${this.options.baseUrl}/api/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    model: this.options.model,
                    prompt,
                    stream: false,
                    options: {
                        temperature: 0.1, // Low temperature for deterministic output
                    },
                }),
                signal: AbortSignal.timeout(this.options.timeout),
            });

            if (!response.ok) {
                throw new Error(`Ollama API error: ${response.status}`);
            }

            const data = await response.json() as { response?: string };
            const rawResponse = data.response?.trim() ?? "";

            // RAW RESPONSE LOGGING - CRITICAL FOR DEBUGGING
            console.log("==== RAW OLLAMA RESPONSE START ====");
            console.log(rawResponse);
            console.log("==== RAW OLLAMA RESPONSE END ====");

            logger.info("Ollama raw response", { rawResponse });

            // Extract and parse JSON
            const intent = this.extractIntent(rawResponse);
            logger.info("Intent parsed", { intent });

            return intent;
        } catch (error) {
            logger.error("Failed to parse intent", { error, transcript });

            // Return low-confidence UNKNOWN fallback (never default to an action intent)
            return {
                intent: "UNKNOWN",
                confidence: 0.0,
                params: {},
            };
        }
    }

    /**
     * Extract and validate intent JSON from LLM response.
     * Uses battle-tested strict JSON extraction.
     */
    private extractIntent(response: string): Intent {
        // Step 1: Remove code fences if present
        let text = response.replace(/```json|```/gi, "").trim();

        // Step 2: Find JSON object boundaries
        const firstBrace = text.indexOf("{");
        const lastBrace = text.lastIndexOf("}");

        if (firstBrace === -1 || lastBrace === -1 || lastBrace < firstBrace) {
            logger.warn("No JSON object found in response", { response });
            return {
                intent: "UNKNOWN",
                confidence: 0.0,
                params: {},
            };
        }

        // Step 3: Extract and parse JSON
        const jsonText = text.slice(firstBrace, lastBrace + 1);

        // Parse JSON
        let parsed: any;
        try {
            parsed = JSON.parse(jsonText);
        } catch {
            logger.warn("Failed to parse JSON from response", { response });
            return {
                intent: "UNKNOWN",
                confidence: 0.0,
                params: {},
            };
        }

        // Validate intent type
        const intentType = parsed.intent?.toUpperCase() as IntentType;
        if (!ALLOWED_INTENTS.includes(intentType) || intentType === "UNKNOWN") {
            logger.warn("Unknown or unhandled intent type", { intent: parsed.intent });
            return {
                intent: "UNKNOWN",
                confidence: parsed.confidence ?? 0.0,
                params: parsed.params ?? {},
            };
        }

        // Validate confidence
        let confidence = parseFloat(parsed.confidence);
        if (isNaN(confidence) || confidence < 0 || confidence > 1) {
            confidence = 0.5;
        }

        // Validate params based on intent type
        const params = this.validateParams(intentType, parsed.params ?? {});

        return {
            intent: intentType,
            confidence,
            params,
        };
    }

    /**
     * Validate and sanitize intent parameters.
     */
    private validateParams(intent: IntentType, params: any): any {
        switch (intent) {
            case "CREATE_FILE":
                return {
                    fileName: this.sanitizeFileName(params.fileName ?? "untitled.ts"),
                    directory: params.directory,
                };

            case "CREATE_COMPONENT":
                return {
                    name: this.sanitizeComponentName(params.name ?? "Component"),
                    framework: ["react", "vue", "angular"].includes(params.framework)
                        ? params.framework
                        : "react",
                    language: ["typescript", "javascript"].includes(params.language)
                        ? params.language
                        : "typescript",
                };

            case "EXPLAIN_FILE":
                return {
                    filePath: params.filePath,
                };

            case "OPEN_FILE":
                return {
                    fileName: this.sanitizeFileName(params.fileName ?? ""),
                    directory: params.directory,
                };

            default:
                return params;
        }
    }

    /**
     * Sanitize a file name.
     */
    private sanitizeFileName(name: string): string {
        // Convert spoken formats like "dot ts" to ".ts"
        return name
            .replace(/\s+dot\s+/gi, ".")
            .replace(/\s+/g, "-")
            .replace(/[<>:"/\\|?*]/g, "")
            .toLowerCase();
    }

    /**
     * Sanitize a component name to PascalCase.
     */
    private sanitizeComponentName(name: string): string {
        return name
            .split(/[\s_-]+/)
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
            .join("");
    }

    isReady(): boolean {
        return this.ready;
    }

    async dispose(): Promise<void> {
        this.ready = false;
        logger.info("Ollama NLP adapter disposed");
    }
}

/**
 * Create an Ollama NLP adapter.
 */
export function createOllamaAdapter(options?: OllamaOptions): NLPAdapter {
    return new OllamaAdapter(options);
}

// Export for convenience
export { createOllamaAdapter as createDefaultNLPAdapter };
export { INTENT_SYSTEM_PROMPT };
