/**
 * Safer Refactors Module
 *
 * Single-file refactoring with preview and undo.
 * Phase 3 Epic 3.4 - Code modification without breaking trust.
 */

import { createLogger } from "@voice-ide-bot/infrastructure-logging";
import fs from "node:fs/promises";
import path from "node:path";

const logger = createLogger("Refactor");

// ============================================================================
// Types
// ============================================================================

export type RefactorType = "RENAME_SYMBOL" | "EXTRACT_FUNCTION" | "REFORMAT_FILE";

export interface RefactorPreview {
    /** Type of refactor */
    type: RefactorType;
    /** File being refactored */
    filePath: string;
    /** Original content */
    originalContent: string;
    /** New content after refactor */
    newContent: string;
    /** Change summary */
    summary: string;
    /** Diff lines */
    changes: RefactorChange[];
}

export interface RefactorChange {
    /** Line number */
    line: number;
    /** Change type */
    type: "add" | "remove" | "modify";
    /** Original line (if remove/modify) */
    original?: string;
    /** New line (if add/modify) */
    replacement?: string;
}

export interface RefactorResult {
    success: boolean;
    message: string;
    filePath: string;
    undoAction?: () => Promise<void>;
}

// ============================================================================
// Rename Symbol
// ============================================================================

export interface RenameParams {
    filePath: string;
    oldName: string;
    newName: string;
}

/**
 * Preview renaming a symbol in a file.
 */
export async function previewRenameSymbol(params: RenameParams): Promise<RefactorPreview> {
    const { filePath, oldName, newName } = params;

    logger.info("Previewing rename", { filePath, oldName, newName });

    const originalContent = await fs.readFile(filePath, "utf-8");
    const lines = originalContent.split("\n");
    const changes: RefactorChange[] = [];

    // Simple word-boundary replacement
    const regex = new RegExp(`\\b${escapeRegex(oldName)}\\b`, "g");
    const newLines = lines.map((line, i) => {
        if (regex.test(line)) {
            const newLine = line.replace(regex, newName);
            changes.push({
                line: i + 1,
                type: "modify",
                original: line,
                replacement: newLine,
            });
            return newLine;
        }
        return line;
    });

    return {
        type: "RENAME_SYMBOL",
        filePath,
        originalContent,
        newContent: newLines.join("\n"),
        summary: `Rename "${oldName}" → "${newName}" (${changes.length} occurrences)`,
        changes,
    };
}

// ============================================================================
// Extract Function
// ============================================================================

export interface ExtractParams {
    filePath: string;
    startLine: number;
    endLine: number;
    functionName: string;
}

/**
 * Preview extracting lines into a new function.
 */
export async function previewExtractFunction(params: ExtractParams): Promise<RefactorPreview> {
    const { filePath, startLine, endLine, functionName } = params;

    logger.info("Previewing extract", { filePath, startLine, endLine, functionName });

    const originalContent = await fs.readFile(filePath, "utf-8");
    const lines = originalContent.split("\n");

    // Extract the lines
    const extractedLines = lines.slice(startLine - 1, endLine);
    const indent = extractedLines[0]?.match(/^\s*/)?.[0] || "";

    // Create new function
    const newFunction = [
        "",
        `${indent}function ${functionName}() {`,
        ...extractedLines.map((l) => `  ${l}`),
        `${indent}}`,
        "",
    ];

    // Replace original lines with function call
    const callLine = `${indent}${functionName}();`;
    const newLines = [
        ...lines.slice(0, startLine - 1),
        callLine,
        ...lines.slice(endLine),
        ...newFunction,
    ];

    const changes: RefactorChange[] = [
        { line: startLine, type: "modify", original: extractedLines.join("\n"), replacement: callLine },
        { line: newLines.length - newFunction.length, type: "add", replacement: newFunction.join("\n") },
    ];

    return {
        type: "EXTRACT_FUNCTION",
        filePath,
        originalContent,
        newContent: newLines.join("\n"),
        summary: `Extract lines ${startLine}-${endLine} into "${functionName}()"`,
        changes,
    };
}

// ============================================================================
// Reformat File
// ============================================================================

/**
 * Preview reformatting a file (basic).
 */
export async function previewReformatFile(filePath: string): Promise<RefactorPreview> {
    logger.info("Previewing reformat", { filePath });

    const originalContent = await fs.readFile(filePath, "utf-8");
    const lines = originalContent.split("\n");
    const changes: RefactorChange[] = [];

    // Basic formatting: trim trailing whitespace, normalize indentation
    const newLines = lines.map((line, i) => {
        const trimmed = line.trimEnd();
        if (trimmed !== line) {
            changes.push({ line: i + 1, type: "modify", original: line, replacement: trimmed });
        }
        return trimmed;
    });

    // Remove multiple consecutive blank lines
    const dedupedLines: string[] = [];
    let prevBlank = false;
    for (let i = 0; i < newLines.length; i++) {
        const isBlank = newLines[i].trim() === "";
        if (isBlank && prevBlank) {
            changes.push({ line: i + 1, type: "remove", original: newLines[i] });
            continue;
        }
        dedupedLines.push(newLines[i]);
        prevBlank = isBlank;
    }

    return {
        type: "REFORMAT_FILE",
        filePath,
        originalContent,
        newContent: dedupedLines.join("\n"),
        summary: `Reformat file (${changes.length} changes)`,
        changes,
    };
}

// ============================================================================
// Apply Refactor
// ============================================================================

/**
 * Apply a previewed refactor.
 */
export async function applyRefactor(preview: RefactorPreview): Promise<RefactorResult> {
    const { filePath, originalContent, newContent, summary } = preview;

    logger.info("Applying refactor", { filePath, type: preview.type });

    try {
        // Write new content
        await fs.writeFile(filePath, newContent, "utf-8");

        return {
            success: true,
            message: summary,
            filePath,
            undoAction: async () => {
                logger.info("Undoing refactor", { filePath });
                await fs.writeFile(filePath, originalContent, "utf-8");
            },
        };
    } catch (error) {
        logger.error("Failed to apply refactor", { error, filePath });
        return {
            success: false,
            message: `Failed: ${error instanceof Error ? error.message : "Unknown error"}`,
            filePath,
        };
    }
}

// ============================================================================
// Format Preview for Display
// ============================================================================

/**
 * Format refactor preview for display.
 */
export function formatRefactorPreview(preview: RefactorPreview): string {
    const lines: string[] = [
        `🔧 Refactor Preview: ${preview.type}`,
        `📄 File: ${path.basename(preview.filePath)}`,
        "",
        preview.summary,
        "",
        `Changes (${preview.changes.length}):`,
    ];

    for (const change of preview.changes.slice(0, 5)) {
        if (change.type === "modify") {
            lines.push(`  L${change.line}: ${change.original?.slice(0, 40)}...`);
            lines.push(`       → ${change.replacement?.slice(0, 40)}...`);
        } else if (change.type === "add") {
            lines.push(`  L${change.line}: + (new content)`);
        } else {
            lines.push(`  L${change.line}: - (removed)`);
        }
    }

    if (preview.changes.length > 5) {
        lines.push(`  ... and ${preview.changes.length - 5} more changes`);
    }

    return lines.join("\n");
}

// ============================================================================
// Helpers
// ============================================================================

function escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
