/**
 * Context Management Module
 *
 * Manages IDE context for intent parsing (current file, project state, etc.).
 * Phase 2 Implementation - Read-only context awareness.
 */

import { createLogger } from "@voice-ide-bot/infrastructure-logging";
import path from "node:path";

const logger = createLogger("Context");

// ============================================================================
// Context Types
// ============================================================================

export interface CursorPosition {
    line: number;
    column: number;
}

export interface IDEContext {
    /** Currently active file path (absolute) */
    activeFile?: string;
    /** Active file name only */
    activeFileName?: string;
    /** Current cursor position */
    cursorPosition?: CursorPosition;
    /** Current project/workspace root */
    projectRoot?: string;
    /** List of open files */
    openFiles?: string[];
    /** Current text selection */
    selectedText?: string;
    /** Detected programming language */
    language?: string;
    /** Detected framework (react, vue, angular, etc.) */
    framework?: string;
    /** Last updated timestamp */
    updatedAt?: number;
}

// ============================================================================
// Language Detection
// ============================================================================

const EXTENSION_TO_LANGUAGE: Record<string, string> = {
    ".ts": "typescript",
    ".tsx": "typescript",
    ".js": "javascript",
    ".jsx": "javascript",
    ".py": "python",
    ".java": "java",
    ".go": "go",
    ".rs": "rust",
    ".cpp": "cpp",
    ".c": "c",
    ".cs": "csharp",
    ".rb": "ruby",
    ".php": "php",
    ".swift": "swift",
    ".kt": "kotlin",
    ".vue": "vue",
    ".svelte": "svelte",
    ".html": "html",
    ".css": "css",
    ".scss": "scss",
    ".json": "json",
    ".yaml": "yaml",
    ".yml": "yaml",
    ".md": "markdown",
};

/**
 * Detect programming language from file path.
 */
export function detectLanguage(filePath: string): string | undefined {
    if (!filePath) return undefined;
    const ext = path.extname(filePath).toLowerCase();
    return EXTENSION_TO_LANGUAGE[ext];
}

/**
 * Detect framework from file path and content hints.
 */
export function detectFramework(
    filePath: string,
    _content?: string
): string | undefined {
    if (!filePath) return undefined;

    const ext = path.extname(filePath).toLowerCase();
    const fileName = path.basename(filePath).toLowerCase();

    // Check by extension
    if (ext === ".tsx" || ext === ".jsx") return "react";
    if (ext === ".vue") return "vue";
    if (ext === ".svelte") return "svelte";

    // Check by file name
    if (fileName.includes("angular")) return "angular";
    if (fileName.includes("next.config")) return "next";

    return undefined;
}

// ============================================================================
// Context Resolver
// ============================================================================

export interface ResolvedReference {
    /** Resolved absolute path */
    path?: string;
    /** Confidence of resolution */
    confidence: number;
    /** Multiple matches found */
    alternatives?: string[];
}

/**
 * Resolve a file reference (partial name, "this file", etc.) to actual path.
 */
export function resolveFileReference(
    reference: string,
    context: IDEContext
): ResolvedReference {
    const lower = reference.toLowerCase().trim();

    // "this file", "current file", "active file"
    if (
        lower === "this file" ||
        lower === "current file" ||
        lower === "active file" ||
        lower === "this" ||
        lower === "it"
    ) {
        if (context.activeFile) {
            return { path: context.activeFile, confidence: 1.0 };
        }
        return { confidence: 0 };
    }

    // "here" → current directory
    if (lower === "here" || lower === "current folder" || lower === "this folder") {
        if (context.activeFile) {
            return { path: path.dirname(context.activeFile), confidence: 1.0 };
        }
        if (context.projectRoot) {
            return { path: context.projectRoot, confidence: 0.7 };
        }
        return { confidence: 0 };
    }

    // Partial file name match in open files
    if (context.openFiles && context.openFiles.length > 0) {
        const matches = context.openFiles.filter((f) =>
            path.basename(f).toLowerCase().includes(lower)
        );

        if (matches.length === 1) {
            return { path: matches[0], confidence: 0.9 };
        }
        if (matches.length > 1) {
            return { path: matches[0], confidence: 0.5, alternatives: matches };
        }
    }

    // Direct path (assume it's relative to project root)
    if (context.projectRoot) {
        const resolved = path.resolve(context.projectRoot, reference);
        return { path: resolved, confidence: 0.6 };
    }

    return { confidence: 0 };
}

// ============================================================================
// Context Manager
// ============================================================================

export interface ContextManager {
    /** Get current IDE context */
    getContext(): IDEContext;
    /** Update context (called from renderer) */
    updateContext(partial: Partial<IDEContext>): void;
    /** Refresh context (auto-detect language/framework) */
    refresh(): void;
    /** Resolve a file reference */
    resolveFile(reference: string): ResolvedReference;
    /** Check if context is stale */
    isStale(maxAgeMs?: number): boolean;
}

/**
 * Create a context manager instance.
 */
export function createContextManager(initialContext?: Partial<IDEContext>): ContextManager {
    let context: IDEContext = {
        projectRoot: process.cwd(),
        ...initialContext,
        updatedAt: Date.now(),
    };

    return {
        getContext(): IDEContext {
            return { ...context };
        },

        updateContext(partial: Partial<IDEContext>): void {
            context = {
                ...context,
                ...partial,
                updatedAt: Date.now(),
            };

            // Auto-detect language and framework
            if (partial.activeFile) {
                context.activeFileName = path.basename(partial.activeFile);
                context.language = detectLanguage(partial.activeFile);
                context.framework = detectFramework(partial.activeFile);
            }

            logger.debug("Context updated", {
                activeFile: context.activeFileName,
                language: context.language,
                framework: context.framework,
            });
        },

        refresh(): void {
            if (context.activeFile) {
                context.language = detectLanguage(context.activeFile);
                context.framework = detectFramework(context.activeFile);
            }
            context.updatedAt = Date.now();
        },

        resolveFile(reference: string): ResolvedReference {
            return resolveFileReference(reference, context);
        },

        isStale(maxAgeMs = 30000): boolean {
            if (!context.updatedAt) return true;
            return Date.now() - context.updatedAt > maxAgeMs;
        },
    };
}

// Singleton instance
let contextManagerInstance: ContextManager | null = null;

export function getContextManager(): ContextManager {
    if (!contextManagerInstance) {
        contextManagerInstance = createContextManager();
    }
    return contextManagerInstance;
}
