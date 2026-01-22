/**
 * IDE Adapters
 *
 * Provides a unified interface for IDE automation.
 * Phase 1 targets file operations via the Electron file system.
 */

import { createLogger } from "@voice-ide-bot/infrastructure-logging";
import type {
    ValidatedIntent,
    CreateFileParams,
    CreateComponentParams,
    OpenFileParams,
    ExplainFileParams,
} from "@voice-ide-bot/shared-types";
import { shell } from "electron";
import path from "node:path";
import fs from "node:fs/promises";
import { existsSync } from "node:fs";

const logger = createLogger("IDEAdapter");

export interface IDEActionResult {
    /** Whether the action succeeded */
    success: boolean;
    /** Description of what was done */
    message: string;
    /** Created/modified file path if applicable */
    filePath?: string;
    /** File content if applicable (for EXPLAIN_FILE) */
    content?: string;
    /** Undo action if available */
    undoAction?: () => Promise<void>;
}

export interface IDEAdapter {
    /** Adapter name */
    readonly name: string;
    /** Initialize the adapter */
    initialize(workspaceRoot: string): Promise<void>;
    /** Execute an intent in the IDE */
    execute(intent: ValidatedIntent): Promise<IDEActionResult>;
    /** Check if connected to IDE */
    isConnected(): boolean;
    /** Disconnect from IDE */
    disconnect(): Promise<void>;
    /** Read file content (for PlanExecutor) */
    readFile?(filePath: string): Promise<string>;
    /** Write file content (for PlanExecutor) */
    writeFile?(filePath: string, content: string): Promise<void>;
}

export interface AntigravityOptions {
    /** Workspace root directory */
    workspaceRoot?: string;
    /** Timeout for operations (ms) */
    timeout?: number;
}

/** React component template */
const REACT_COMPONENT_TEMPLATE = `import React from 'react';

interface {{name}}Props {
  // Add props here
}

export function {{name}}({ }: {{name}}Props): JSX.Element {
  return (
    <div className="{{kebabName}}">
      <h1>{{name}}</h1>
    </div>
  );
}

export default {{name}};
`;

/** Vue component template */
const VUE_COMPONENT_TEMPLATE = `<template>
  <div class="{{kebabName}}">
    <h1>{{name}}</h1>
  </div>
</template>

<script setup lang="ts">
// Component logic here
</script>

<style scoped>
.{{kebabName}} {
  /* Styles here */
}
</style>
`;

/**
 * Antigravity IDE Adapter
 *
 * Executes validated intents via file system operations.
 */
export class AntigravityAdapter implements IDEAdapter {
    readonly name = "antigravity";
    private connected = false;
    private workspaceRoot = "";
    private createdFiles: string[] = [];

    constructor(private options: AntigravityOptions = {}) { }

    async initialize(workspaceRoot?: string): Promise<void> {
        this.workspaceRoot =
            workspaceRoot ?? this.options.workspaceRoot ?? process.cwd();

        logger.info("Initializing Antigravity adapter", {
            workspaceRoot: this.workspaceRoot,
        });

        // Verify workspace exists
        if (!existsSync(this.workspaceRoot)) {
            throw new Error(`Workspace root does not exist: ${this.workspaceRoot}`);
        }

        this.connected = true;
        logger.info("Antigravity adapter initialized");
    }

    async execute(intent: ValidatedIntent): Promise<IDEActionResult> {
        if (!this.connected) {
            return {
                success: false,
                message: "IDE adapter not connected",
            };
        }

        logger.info("Executing intent", { intent: intent.intent });

        switch (intent.intent) {
            case "CREATE_FILE":
                return this.executeCreateFile(intent.params as CreateFileParams);

            case "CREATE_COMPONENT":
                return this.executeCreateComponent(
                    intent.params as CreateComponentParams
                );

            case "OPEN_FILE":
                return this.executeOpenFile(intent.params as OpenFileParams);

            case "EXPLAIN_FILE":
                return this.executeExplainFile(intent.params as ExplainFileParams);

            default:
                return {
                    success: false,
                    message: `Unknown intent: ${intent.intent}`,
                };
        }
    }

    /**
     * CREATE_FILE: Create a new file with optional content.
     */
    private async executeCreateFile(
        params: CreateFileParams
    ): Promise<IDEActionResult> {
        const fileName = this.sanitizeFileName(params.fileName);
        const directory = params.directory
            ? this.sanitizePath(params.directory)
            : "";
        const filePath = this.resolveSafePath(directory, fileName);

        if (!filePath) {
            return {
                success: false,
                message: "Invalid file path - outside workspace boundary",
            };
        }

        logger.info("Creating file", { filePath });

        try {
            // Check if file already exists
            if (existsSync(filePath)) {
                return {
                    success: false,
                    message: `File already exists: ${fileName}`,
                    filePath,
                };
            }

            // Ensure directory exists
            const dir = path.dirname(filePath);
            await fs.mkdir(dir, { recursive: true });

            // Create file with content or empty
            const content = params.content ?? "";
            await fs.writeFile(filePath, content, "utf-8");

            // Track for undo
            this.createdFiles.push(filePath);

            return {
                success: true,
                message: `Created file: ${fileName}`,
                filePath,
                undoAction: async () => {
                    await fs.unlink(filePath);
                    logger.info("Undo: deleted file", { filePath });
                },
            };
        } catch (error) {
            logger.error("Failed to create file", { error, filePath });
            return {
                success: false,
                message: `Failed to create file: ${error instanceof Error ? error.message : "Unknown error"}`,
            };
        }
    }

    /**
     * CREATE_COMPONENT: Create a React/Vue/Angular component file.
     */
    private async executeCreateComponent(
        params: CreateComponentParams
    ): Promise<IDEActionResult> {
        const componentName = this.sanitizeComponentName(params.name);
        const framework = params.framework ?? "react";
        const language = params.language ?? "typescript";

        // Determine file extension
        const ext =
            framework === "vue" ? ".vue" : language === "typescript" ? ".tsx" : ".jsx";
        const fileName = `${componentName}${ext}`;

        // Determine directory
        const directory =
            framework === "vue" ? "components" : `components/${componentName}`;
        const filePath = this.resolveSafePath(directory, fileName);

        if (!filePath) {
            return {
                success: false,
                message: "Invalid file path - outside workspace boundary",
            };
        }

        logger.info("Creating component", { componentName, framework, filePath });

        try {
            // Check if file already exists
            if (existsSync(filePath)) {
                return {
                    success: false,
                    message: `Component already exists: ${componentName}`,
                    filePath,
                };
            }

            // Ensure directory exists
            const dir = path.dirname(filePath);
            await fs.mkdir(dir, { recursive: true });

            // Generate component content
            const content = this.generateComponentContent(
                componentName,
                framework,
                language
            );
            await fs.writeFile(filePath, content, "utf-8");

            // Track for undo
            this.createdFiles.push(filePath);

            return {
                success: true,
                message: `Created ${framework} component: ${componentName}`,
                filePath,
                undoAction: async () => {
                    await fs.unlink(filePath);
                    // Try to remove empty directory
                    try {
                        await fs.rmdir(dir);
                    } catch {
                        // Directory not empty, ignore
                    }
                    logger.info("Undo: deleted component", { filePath });
                },
            };
        } catch (error) {
            logger.error("Failed to create component", { error, filePath });
            return {
                success: false,
                message: `Failed to create component: ${error instanceof Error ? error.message : "Unknown error"}`,
            };
        }
    }

    /**
     * OPEN_FILE: Open a file in the default editor.
     */
    private async executeOpenFile(
        params: OpenFileParams
    ): Promise<IDEActionResult> {
        const fileName = this.sanitizeFileName(params.fileName);
        const directory = params.directory
            ? this.sanitizePath(params.directory)
            : "";
        const filePath = this.resolveSafePath(directory, fileName);

        if (!filePath) {
            return {
                success: false,
                message: "Invalid file path - outside workspace boundary",
            };
        }

        logger.info("Opening file", { filePath });

        try {
            // Check if file exists
            if (!existsSync(filePath)) {
                return {
                    success: false,
                    message: `File not found: ${fileName}`,
                };
            }

            // Open file with default application
            await shell.openPath(filePath);

            return {
                success: true,
                message: `Opened file: ${fileName}`,
                filePath,
            };
        } catch (error) {
            logger.error("Failed to open file", { error, filePath });
            return {
                success: false,
                message: `Failed to open file: ${error instanceof Error ? error.message : "Unknown error"}`,
            };
        }
    }

    /**
     * EXPLAIN_FILE: Read file and provide intelligent explanation.
     * Phase 2 Epic 2.5 - Read-only intelligence.
     */
    private async executeExplainFile(
        params: ExplainFileParams
    ): Promise<IDEActionResult> {
        const filePath = params.filePath
            ? this.resolveSafePath("", params.filePath)
            : null;

        if (!filePath) {
            return {
                success: false,
                message: "No file specified and no current file context available",
            };
        }

        logger.info("Explaining file", { filePath });

        try {
            if (!existsSync(filePath)) {
                return {
                    success: false,
                    message: `File not found: ${params.filePath}`,
                };
            }

            const content = await fs.readFile(filePath, "utf-8");
            const fileName = path.basename(filePath);
            const ext = path.extname(filePath).toLowerCase();

            // Detect language
            const langMap: Record<string, string> = {
                ".ts": "TypeScript", ".tsx": "TypeScript React",
                ".js": "JavaScript", ".jsx": "JavaScript React",
                ".py": "Python", ".go": "Go", ".rs": "Rust",
                ".vue": "Vue", ".svelte": "Svelte",
            };
            const language = langMap[ext] || "code";

            // Local analysis for explanation
            const lines = content.split("\n");
            const imports = lines.filter(l => l.match(/^(import|from|require)/i)).length;
            const exports = lines.filter(l => l.match(/^export/i)).length;
            const functions = lines.filter(l => l.match(/^(function|const\s+\w+\s*=.*=>|class\s+)/i)).length;

            // Detect if component
            const isComponent = ext.match(/\.(tsx|jsx|vue|svelte)$/);
            const hasState = content.includes("useState") || content.includes("ref(");
            const hasEffects = content.includes("useEffect") || content.includes("onMounted");

            // Build explanation
            let explanation = "";
            if (isComponent) {
                const componentName = fileName.replace(/\.\w+$/, "");
                explanation = `${componentName} is a ${language} component with ${lines.length} lines.`;
                if (hasState) explanation += " Uses reactive state.";
                if (hasEffects) explanation += " Has lifecycle effects.";
            } else {
                explanation = `${fileName} is a ${language} file with ${lines.length} lines, ${imports} imports, and ${functions} functions.`;
            }

            if (exports > 0) explanation += ` Exports ${exports} items.`;

            return {
                success: true,
                message: explanation,
                filePath,
                content,
            };
        } catch (error) {
            logger.error("Failed to explain file", { error, filePath });
            return {
                success: false,
                message: `Failed to explain file: ${error instanceof Error ? error.message : "Unknown error"}`,
            };
        }
    }

    /**
     * Resolve a path safely within the workspace boundary.
     */
    private resolveSafePath(
        directory: string,
        fileName: string
    ): string | null {
        const fullPath = path.resolve(this.workspaceRoot, directory, fileName);

        // Ensure path is within workspace (prevent path traversal)
        if (!fullPath.startsWith(this.workspaceRoot)) {
            logger.warn("Path traversal attempt blocked", { fullPath });
            return null;
        }

        return fullPath;
    }

    /**
     * Sanitize a file name.
     */
    private sanitizeFileName(name: string): string {
        return name
            .replace(/[<>:"/\\|?*]/g, "")
            .replace(/\s+/g, "-")
            .trim();
    }

    /**
     * Sanitize a path component.
     */
    private sanitizePath(pathStr: string): string {
        return pathStr
            .replace(/\.\./g, "") // Remove parent refs
            .replace(/[<>:"|?*]/g, "")
            .trim();
    }

    /**
     * Sanitize and format component name as PascalCase.
     */
    private sanitizeComponentName(name: string): string {
        return name
            .replace(/[^a-zA-Z0-9\s_-]/g, "")
            .split(/[\s_-]+/)
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
            .join("");
    }

    /**
     * Convert PascalCase to kebab-case.
     */
    private toKebabCase(name: string): string {
        return name
            .replace(/([a-z])([A-Z])/g, "$1-$2")
            .replace(/[\s_]+/g, "-")
            .toLowerCase();
    }

    /**
     * Generate component file content.
     */
    private generateComponentContent(
        name: string,
        framework: string,
        _language: string
    ): string {
        const kebabName = this.toKebabCase(name);

        let template: string;
        switch (framework) {
            case "vue":
                template = VUE_COMPONENT_TEMPLATE;
                break;
            case "react":
            default:
                template = REACT_COMPONENT_TEMPLATE;
                break;
        }

        return template
            .replace(/\{\{name\}\}/g, name)
            .replace(/\{\{kebabName\}\}/g, kebabName);
    }

    isConnected(): boolean {
        return this.connected;
    }

    async disconnect(): Promise<void> {
        this.connected = false;
        this.createdFiles = [];
        logger.info("Antigravity adapter disconnected");
    }

    async readFile(filePath: string): Promise<string> {
        if (!this.connected) throw new Error("IDE not connected");
        const safePath = this.resolveSafePath("", filePath);
        if (!safePath) throw new Error("Invalid file path");
        if (!existsSync(safePath)) throw new Error("File not found");
        return fs.readFile(safePath, "utf-8");
    }

    async writeFile(filePath: string, content: string): Promise<void> {
        if (!this.connected) throw new Error("IDE not connected");
        const safePath = this.resolveSafePath("", filePath);
        if (!safePath) throw new Error("Invalid file path");

        // Construct dir if needed
        const dir = path.dirname(safePath);
        if (!existsSync(dir)) {
            await fs.mkdir(dir, { recursive: true });
        }

        await fs.writeFile(safePath, content, "utf-8");
        logger.info("Wrote file", { safePath });
    }
}

/**
 * Create an Antigravity IDE adapter.
 */
export function createAntigravityAdapter(
    options?: AntigravityOptions
): IDEAdapter {
    return new AntigravityAdapter(options);
}

// Re-export for convenience
export { createAntigravityAdapter as createDefaultIDEAdapter };
