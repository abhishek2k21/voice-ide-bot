/**
 * Conversation Memory Manager
 *
 * Maintains conversational context for stateful voice commands.
 * Enables commands like "now refactor it" to reference the previously discussed file.
 */

import { createLogger } from "@voice-ide-bot/infrastructure-logging";
import type {
    ConversationContext,
    ConversationHistoryEntry,
    IntentType,
} from "@voice-ide-bot/shared-types";

const logger = createLogger("ConversationMemory");

/** Maximum number of history entries to retain */
const MAX_HISTORY_SIZE = 5;

/** Timeout for context relevance (5 minutes) */
const CONTEXT_TIMEOUT_MS = 5 * 60 * 1000;

/**
 * Singleton manager for conversation memory.
 */
class ConversationMemoryManager {
    private context: ConversationContext = {
        recentHistory: [],
    };

    /**
     * Get the current conversation context.
     */
    getContext(): Readonly<ConversationContext> {
        return { ...this.context };
    }

    /**
     * Get the active file (considering timeout).
     */
    getActiveFile(): string | undefined {
        if (!this.context.activeFile) return undefined;

        // Check if context is still relevant
        if (this.isContextStale()) {
            logger.info("Context is stale, clearing active file");
            return undefined;
        }

        return this.context.activeFile;
    }

    /**
     * Get the last intent (if still relevant).
     */
    getLastIntent(): IntentType | undefined {
        if (this.isContextStale()) return undefined;
        return this.context.lastIntent;
    }

    /**
     * Get the last result (if still relevant).
     */
    getLastResult(): string | undefined {
        if (this.isContextStale()) return undefined;
        return this.context.lastResult;
    }

    /**
     * Update the active file.
     */
    setActiveFile(filePath: string): void {
        logger.info("Setting active file", { filePath });
        this.context.activeFile = filePath;
        this.context.lastActionTimestamp = Date.now();
    }

    /**
     * Record a completed intent execution.
     */
    recordIntent(
        transcript: string,
        intent: IntentType,
        result?: string
    ): void {
        const entry: ConversationHistoryEntry = {
            transcript,
            intent,
            result,
            timestamp: Date.now(),
        };

        logger.info("Recording intent in memory", { intent, transcript });

        this.context.lastIntent = intent;
        this.context.lastResult = result;
        this.context.lastActionTimestamp = Date.now();

        // Add to history
        this.context.recentHistory.push(entry);

        // Trim history if needed
        if (this.context.recentHistory.length > MAX_HISTORY_SIZE) {
            this.context.recentHistory = this.context.recentHistory.slice(-MAX_HISTORY_SIZE);
        }
    }

    /**
     * Check if the context is stale (too old).
     */
    isContextStale(): boolean {
        if (!this.context.lastActionTimestamp) return true;
        return Date.now() - this.context.lastActionTimestamp > CONTEXT_TIMEOUT_MS;
    }

    /**
     * Clear all conversation memory.
     */
    clear(): void {
        logger.info("Clearing conversation memory");
        this.context = {
            recentHistory: [],
        };
    }

    /**
     * Resolve pronoun references like "it", "this", "that" to actual targets.
     */
    resolvePronoun(transcript: string): string {
        const lowerTranscript = transcript.toLowerCase();

        // Check for pronoun patterns
        const hasIt = /\bit\b/.test(lowerTranscript);
        const hasThis = /\bthis\b/.test(lowerTranscript) && !lowerTranscript.includes("this file");
        const hasThat = /\bthat\b/.test(lowerTranscript);

        if ((hasIt || hasThis || hasThat) && this.context.activeFile) {
            const fileName = this.context.activeFile.split(/[/\\]/).pop() || this.context.activeFile;

            // Replace pronouns with actual file reference
            let resolved = transcript;
            if (hasIt) resolved = resolved.replace(/\bit\b/gi, fileName);
            if (hasThis && !transcript.toLowerCase().includes("this file")) {
                resolved = resolved.replace(/\bthis\b/gi, fileName);
            }
            if (hasThat) resolved = resolved.replace(/\bthat\b/gi, fileName);

            logger.info("Resolved pronouns in transcript", {
                original: transcript,
                resolved,
                activeFile: this.context.activeFile
            });

            return resolved;
        }

        return transcript;
    }

    /**
     * Get context summary for NLP prompt injection.
     */
    getContextSummary(): string {
        const parts: string[] = [];

        if (this.context.activeFile && !this.isContextStale()) {
            parts.push(`Active file: ${this.context.activeFile}`);
        }

        if (this.context.lastIntent && !this.isContextStale()) {
            parts.push(`Last action: ${this.context.lastIntent}`);
        }

        if (parts.length === 0) {
            return "";
        }

        return parts.join("\n");
    }
}

// Singleton instance
let instance: ConversationMemoryManager | null = null;

/**
 * Get the conversation memory manager singleton.
 */
export function getConversationMemory(): ConversationMemoryManager {
    if (!instance) {
        instance = new ConversationMemoryManager();
        logger.info("ConversationMemoryManager initialized");
    }
    return instance;
}

/**
 * Create a new conversation memory manager (for testing).
 */
export function createConversationMemory(): ConversationMemoryManager {
    return new ConversationMemoryManager();
}

export { ConversationMemoryManager };
