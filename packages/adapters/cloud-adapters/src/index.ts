/**
 * Cloud Intelligence Module
 *
 * Optional cloud fallback for complex cases.
 * Phase 3 Epic 3.5 - Local-first, cloud assists.
 *
 * RULES:
 * - Cloud is opt-in
 * - Cloud never executes
 * - Cloud only assists planning/explanation
 */

import { createLogger } from "@voice-ide-bot/infrastructure-logging";
import type { Intent } from "@voice-ide-bot/shared-types";

const logger = createLogger("Cloud");

// ============================================================================
// Types
// ============================================================================

export interface CloudConfig {
    /** Enable cloud fallback */
    enabled: boolean;
    /** Cloud provider */
    provider: "openai" | "anthropic" | "google";
    /** API key (stored securely) */
    apiKey?: string;
    /** API endpoint (for custom deployments) */
    endpoint?: string;
    /** Timeout in ms */
    timeout?: number;
}

export interface CloudResult {
    /** Whether cloud was used */
    usedCloud: boolean;
    /** Result data */
    data: unknown;
    /** Fallback reason (if cloud was used) */
    fallbackReason?: string;
    /** Latency in ms */
    latencyMs: number;
}

// ============================================================================
// Default Config
// ============================================================================

const DEFAULT_CONFIG: CloudConfig = {
    enabled: false, // Disabled by default
    provider: "openai",
    timeout: 15000,
};

let cloudConfig: CloudConfig = { ...DEFAULT_CONFIG };

/**
 * Configure cloud intelligence.
 */
export function configureCloud(config: Partial<CloudConfig>): void {
    cloudConfig = { ...cloudConfig, ...config };
    logger.info("Cloud config updated", { enabled: cloudConfig.enabled, provider: cloudConfig.provider });
}

/**
 * Check if cloud is available.
 */
export function isCloudEnabled(): boolean {
    return cloudConfig.enabled && !!cloudConfig.apiKey;
}

// ============================================================================
// Cloud Intent Parsing
// ============================================================================

/**
 * Parse intent using cloud (fallback only).
 * Only called when local parsing fails or has low confidence.
 */
export async function parseIntentWithCloud(
    transcript: string,
    localResult?: Intent
): Promise<CloudResult> {
    if (!isCloudEnabled()) {
        return {
            usedCloud: false,
            data: localResult,
            latencyMs: 0,
        };
    }

    const startTime = Date.now();
    const fallbackReason = localResult
        ? `Local confidence too low (${localResult.confidence})`
        : "Local parsing failed";

    logger.info("Using cloud fallback for intent parsing", { fallbackReason });

    try {
        const intent = await callCloudAPI("parse", { transcript });

        return {
            usedCloud: true,
            data: intent,
            fallbackReason,
            latencyMs: Date.now() - startTime,
        };
    } catch (error) {
        logger.warn("Cloud fallback failed", { error });
        return {
            usedCloud: false,
            data: localResult,
            latencyMs: Date.now() - startTime,
        };
    }
}

// ============================================================================
// Cloud Explanation
// ============================================================================

/**
 * Get enhanced explanation from cloud (for large/complex files).
 */
export async function explainWithCloud(
    content: string,
    filePath: string,
    language: string
): Promise<CloudResult> {
    if (!isCloudEnabled()) {
        return {
            usedCloud: false,
            data: null,
            latencyMs: 0,
        };
    }

    // Only use cloud for large files
    if (content.length < 5000) {
        logger.debug("File too small for cloud explain, using local");
        return { usedCloud: false, data: null, latencyMs: 0 };
    }

    const startTime = Date.now();
    logger.info("Using cloud for file explanation", { filePath, size: content.length });

    try {
        const explanation = await callCloudAPI("explain", {
            content: content.slice(0, 10000), // Limit context
            filePath,
            language,
        });

        return {
            usedCloud: true,
            data: explanation,
            fallbackReason: "Large file",
            latencyMs: Date.now() - startTime,
        };
    } catch (error) {
        logger.warn("Cloud explanation failed", { error });
        return { usedCloud: false, data: null, latencyMs: Date.now() - startTime };
    }
}

// ============================================================================
// Cloud API Call (Abstracted)
// ============================================================================

async function callCloudAPI(
    action: "parse" | "explain",
    payload: Record<string, unknown>
): Promise<unknown> {
    if (!cloudConfig.apiKey) {
        throw new Error("Cloud API key not configured");
    }

    const endpoint = getCloudEndpoint();
    const systemPrompt = getSystemPrompt(action);

    const response = await fetch(endpoint, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${cloudConfig.apiKey}`,
        },
        body: JSON.stringify({
            model: getModel(),
            messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: JSON.stringify(payload) },
            ],
            temperature: 0.1,
        }),
        signal: AbortSignal.timeout(cloudConfig.timeout || 15000),
    });

    if (!response.ok) {
        throw new Error(`Cloud API error: ${response.status}`);
    }

    const data = await response.json();
    return parseCloudResponse(data, action);
}

function getCloudEndpoint(): string {
    if (cloudConfig.endpoint) return cloudConfig.endpoint;

    switch (cloudConfig.provider) {
        case "openai":
            return "https://api.openai.com/v1/chat/completions";
        case "anthropic":
            return "https://api.anthropic.com/v1/messages";
        case "google":
            return "https://generativelanguage.googleapis.com/v1/models/gemini-pro:generateContent";
        default:
            return "https://api.openai.com/v1/chat/completions";
    }
}

function getModel(): string {
    switch (cloudConfig.provider) {
        case "openai":
            return "gpt-4o-mini";
        case "anthropic":
            return "claude-3-haiku-20240307";
        case "google":
            return "gemini-pro";
        default:
            return "gpt-4o-mini";
    }
}

function getSystemPrompt(action: string): string {
    if (action === "parse") {
        return `Parse voice commands into JSON intents. Allowed intents: CREATE_FILE, CREATE_COMPONENT, EXPLAIN_FILE, OPEN_FILE, RENAME_SYMBOL, EXTRACT_FUNCTION, REFORMAT_FILE. Return only JSON: {"intent": "...", "confidence": 0-1, "params": {...}}`;
    }
    return `Explain code concisely for voice output. Focus on what the code does, not how.`;
}

function parseCloudResponse(data: any, action: string): unknown {
    // Extract content from different provider formats
    const content =
        data.choices?.[0]?.message?.content ||
        data.content?.[0]?.text ||
        data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!content) return null;

    if (action === "parse") {
        try {
            return JSON.parse(content);
        } catch {
            return null;
        }
    }

    return content;
}

// ============================================================================
// Export
// ============================================================================

export { cloudConfig, DEFAULT_CONFIG };
