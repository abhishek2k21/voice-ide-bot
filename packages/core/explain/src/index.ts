/**
 * Explain Service
 *
 * LLM-powered read-only code explanation.
 * Phase 2 Epic 2.5 - Add value without risk.
 */

import { createLogger } from "@voice-ide-bot/infrastructure-logging";

const logger = createLogger("Explain");

// ============================================================================
// Types
// ============================================================================

export interface ExplainRequest {
    /** Type of explanation */
    type: "file" | "function" | "component" | "folder";
    /** File path */
    filePath: string;
    /** File content */
    content: string;
    /** Language */
    language?: string;
    /** Framework */
    framework?: string;
    /** Cursor line (for function explanation) */
    cursorLine?: number;
}

export interface ExplainResult {
    /** Short summary (1-2 sentences) */
    summary: string;
    /** Detailed breakdown */
    details: string[];
    /** Key points */
    keyPoints: string[];
    /** Suggested next actions (read-only) */
    suggestions?: string[];
    /** Formatted for speech output */
    speechText: string;
}

// ============================================================================
// Explanation Templates
// ============================================================================

const EXPLAIN_PROMPTS: Record<string, string> = {
    file: `Analyze this {language} file and provide:
1. A one-sentence summary of what this file does
2. Main responsibilities (2-3 bullet points)
3. Key exports or components
Keep it concise and developer-friendly.

File: {fileName}
Content:
{content}`,

    component: `Analyze this {framework} component and explain:
1. What this component renders
2. Its props/state
3. Key functionality
Keep it very brief, suitable for voice output.

Component: {fileName}
Content:
{content}`,

    function: `Explain what this function does:
1. Purpose (one sentence)
2. Parameters and return value
3. Side effects if any

Code around line {cursorLine}:
{content}`,

    folder: `Based on these file names, describe the folder's purpose:
Files: {content}
Provide a one-sentence summary.`,
};

// ============================================================================
// Content Analysis (Local, No LLM)
// ============================================================================

/**
 * Analyze file content locally without LLM.
 */
export function analyzeFileLocally(
    content: string,
    language: string,
    fileName: string
): ExplainResult {
    const lines = content.split("\n");
    const lineCount = lines.length;

    // Extract imports
    const imports = lines.filter((l) =>
        l.match(/^(import|from|require|using|include)/i)
    );

    // Extract exports
    const exports = lines.filter((l) =>
        l.match(/^export|module\.exports/i)
    );

    // Extract functions/classes
    const functions = lines.filter((l) =>
        l.match(/^(function|const\s+\w+\s*=|class\s+\w+|def\s+|fn\s+)/i)
    );

    // Detect component patterns
    const isComponent =
        fileName.match(/\.(tsx|jsx|vue|svelte)$/i) ||
        content.includes("React") ||
        content.includes("<template>");

    // Build summary
    let summary = "";
    if (isComponent) {
        const componentName = fileName.replace(/\.\w+$/, "");
        summary = `${componentName} is a ${language} component with ${lineCount} lines.`;
    } else {
        summary = `This ${language} file has ${lineCount} lines, ${imports.length} imports, and ${functions.length} functions.`;
    }

    // Key points
    const keyPoints: string[] = [];
    if (imports.length > 0) {
        keyPoints.push(`Uses ${imports.length} imports`);
    }
    if (exports.length > 0) {
        keyPoints.push(`Exports ${exports.length} items`);
    }
    if (functions.length > 0) {
        keyPoints.push(`Defines ${functions.length} functions`);
    }

    // Details
    const details: string[] = [];
    if (isComponent) {
        details.push("This appears to be a UI component");
        if (content.includes("useState") || content.includes("ref(")) {
            details.push("Uses reactive state management");
        }
        if (content.includes("useEffect") || content.includes("onMounted")) {
            details.push("Has lifecycle hooks");
        }
    }

    // Speech-friendly format
    const speechText = `${summary} ${keyPoints.join(". ")}.`;

    return {
        summary,
        details,
        keyPoints,
        speechText,
    };
}

/**
 * Detect the type of file.
 */
export function detectFileType(
    fileName: string,
    content: string
): "component" | "utility" | "config" | "test" | "style" | "unknown" {
    const lower = fileName.toLowerCase();

    if (lower.match(/\.(test|spec)\./)) return "test";
    if (lower.match(/\.(css|scss|sass|less)$/)) return "style";
    if (lower.match(/(config|rc|settings)\./)) return "config";
    if (lower.match(/\.(tsx|jsx|vue|svelte)$/)) return "component";

    if (content.includes("export function") || content.includes("export const")) {
        return "utility";
    }

    return "unknown";
}

/**
 * Generate explanation for voice output.
 */
export function generateExplanation(
    content: string,
    language: string,
    fileName: string,
    framework?: string
): ExplainResult {
    logger.info("Generating explanation", { fileName, language, framework });

    const fileType = detectFileType(fileName, content);
    const analysis = analyzeFileLocally(content, language, fileName);

    // Enhance based on file type
    switch (fileType) {
        case "component":
            analysis.details.unshift(
                `This is a ${framework || language} component named ${fileName.replace(/\.\w+$/, "")}`
            );
            break;
        case "test":
            analysis.details.unshift("This is a test file");
            break;
        case "config":
            analysis.details.unshift("This is a configuration file");
            break;
        case "style":
            analysis.details.unshift("This is a stylesheet");
            break;
    }

    return analysis;
}

// ============================================================================
// LLM-Powered Explanation (Optional Enhancement)
// ============================================================================

export interface LLMExplainOptions {
    /** Ollama endpoint */
    baseUrl?: string;
    /** Model to use */
    model?: string;
}

/**
 * Get explanation from LLM (optional, for richer explanations).
 */
export async function explainWithLLM(
    request: ExplainRequest,
    options: LLMExplainOptions = {}
): Promise<ExplainResult> {
    const baseUrl = options.baseUrl ?? "http://localhost:11434";
    const model = options.model ?? "mistral";

    const promptTemplate = EXPLAIN_PROMPTS[request.type] || EXPLAIN_PROMPTS.file;
    const prompt = promptTemplate
        .replace("{language}", request.language || "code")
        .replace("{framework}", request.framework || "")
        .replace("{fileName}", request.filePath.split(/[/\\]/).pop() || "file")
        .replace("{content}", request.content.slice(0, 2000)) // Limit context
        .replace("{cursorLine}", String(request.cursorLine || 1));

    try {
        const response = await fetch(`${baseUrl}/api/generate`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                model,
                prompt: `You are a helpful coding assistant. ${prompt}`,
                stream: false,
                options: { temperature: 0.3 },
            }),
        });

        if (!response.ok) {
            throw new Error(`LLM request failed: ${response.status}`);
        }

        const data = await response.json() as { response?: string };
        const explanation = data.response || "";

        // Parse into structured result
        const lines = explanation.split("\n").filter((l: string) => l.trim());
        const summary = lines[0] || "File analyzed.";
        const details = lines.slice(1, 4);
        const keyPoints = lines.slice(0, 3).map((l: string) => l.replace(/^\d+\.\s*/, ""));

        return {
            summary,
            details,
            keyPoints,
            speechText: summary,
        };
    } catch (error) {
        logger.warn("LLM explanation failed, using local analysis", { error });
        return generateExplanation(
            request.content,
            request.language || "code",
            request.filePath,
            request.framework
        );
    }
}
