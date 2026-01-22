/**
 * Enterprise Policy Module
 *
 * Policy engine for team and enterprise environments.
 * Phase 3 Epic 3.6 - Safe in shared environments.
 */

import { createLogger } from "@voice-ide-bot/infrastructure-logging";
import type { IntentType } from "@voice-ide-bot/shared-types";

const logger = createLogger("Policy");

// ============================================================================
// Types
// ============================================================================

export type PolicyMode = "full" | "restricted" | "readonly" | "disabled";

export interface PolicyConfig {
    /** Policy mode */
    mode: PolicyMode;
    /** Allowed intents (empty = all allowed for mode) */
    allowedIntents?: IntentType[];
    /** Blocked intents (overrides allowed) */
    blockedIntents?: IntentType[];
    /** Require confirmation for all actions */
    requireConfirmation?: boolean;
    /** Enable audit logging */
    auditLogging?: boolean;
    /** Max chain length */
    maxChainLength?: number;
    /** Organization name */
    organization?: string;
}

export interface AuditEntry {
    /** Entry ID */
    id: string;
    /** Timestamp */
    timestamp: number;
    /** User ID (if available) */
    userId?: string;
    /** Action attempted */
    action: string;
    /** Intent type */
    intentType?: IntentType;
    /** Parameters */
    params?: Record<string, unknown>;
    /** Whether allowed by policy */
    allowed: boolean;
    /** Reason if blocked */
    blockReason?: string;
    /** Result */
    result?: "success" | "failure" | "blocked";
}

// ============================================================================
// Default Policies
// ============================================================================

const MODE_DEFAULTS: Record<PolicyMode, Partial<PolicyConfig>> = {
    full: {
        allowedIntents: undefined, // All allowed
        requireConfirmation: false,
        maxChainLength: 3,
    },
    restricted: {
        allowedIntents: ["CREATE_FILE", "CREATE_COMPONENT", "EXPLAIN_FILE", "OPEN_FILE"],
        blockedIntents: ["RENAME_SYMBOL", "EXTRACT_FUNCTION", "REFORMAT_FILE"],
        requireConfirmation: true,
        maxChainLength: 2,
    },
    readonly: {
        allowedIntents: ["EXPLAIN_FILE", "OPEN_FILE"],
        blockedIntents: ["CREATE_FILE", "CREATE_COMPONENT", "RENAME_SYMBOL", "EXTRACT_FUNCTION", "REFORMAT_FILE"],
        requireConfirmation: false,
        maxChainLength: 1,
    },
    disabled: {
        allowedIntents: [],
        blockedIntents: undefined,
        requireConfirmation: false,
        maxChainLength: 0,
    },
};

// ============================================================================
// Policy Engine
// ============================================================================

let currentPolicy: PolicyConfig = { mode: "full", auditLogging: false };
const auditLog: AuditEntry[] = [];

/**
 * Configure policy.
 */
export function configurePolicy(config: Partial<PolicyConfig>): void {
    const modeDefaults = config.mode ? MODE_DEFAULTS[config.mode] : {};
    currentPolicy = { ...currentPolicy, ...modeDefaults, ...config };
    logger.info("Policy configured", { mode: currentPolicy.mode, org: currentPolicy.organization });
}

/**
 * Get current policy.
 */
export function getPolicy(): PolicyConfig {
    return { ...currentPolicy };
}

/**
 * Check if intent is allowed by policy.
 */
export function isIntentAllowed(intentType: IntentType): { allowed: boolean; reason?: string } {
    // Disabled mode blocks everything
    if (currentPolicy.mode === "disabled") {
        return { allowed: false, reason: "Voice commands disabled" };
    }

    // Check blocked list first
    if (currentPolicy.blockedIntents?.includes(intentType)) {
        return { allowed: false, reason: `Intent "${intentType}" is blocked by policy` };
    }

    // Check allowed list
    if (currentPolicy.allowedIntents && !currentPolicy.allowedIntents.includes(intentType)) {
        return { allowed: false, reason: `Intent "${intentType}" not in allowed list` };
    }

    return { allowed: true };
}

/**
 * Check if chain length is allowed.
 */
export function isChainLengthAllowed(length: number): { allowed: boolean; reason?: string } {
    const max = currentPolicy.maxChainLength ?? 3;
    if (length > max) {
        return { allowed: false, reason: `Chain length ${length} exceeds maximum ${max}` };
    }
    return { allowed: true };
}

/**
 * Check if confirmation is required.
 */
export function isConfirmationRequired(): boolean {
    return currentPolicy.requireConfirmation ?? false;
}

// ============================================================================
// Audit Logging
// ============================================================================

/**
 * Log an action for audit.
 */
export function logAuditEntry(entry: Omit<AuditEntry, "id" | "timestamp">): void {
    if (!currentPolicy.auditLogging) return;

    const fullEntry: AuditEntry = {
        id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: Date.now(),
        ...entry,
    };

    auditLog.push(fullEntry);
    logger.info("Audit entry", { id: fullEntry.id, action: fullEntry.action, allowed: fullEntry.allowed });

    // Keep last 1000 entries
    while (auditLog.length > 1000) {
        auditLog.shift();
    }
}

/**
 * Get audit log.
 */
export function getAuditLog(limit = 100): AuditEntry[] {
    return auditLog.slice(-limit);
}

/**
 * Export audit log as JSON.
 */
export function exportAuditLog(): string {
    return JSON.stringify(auditLog, null, 2);
}

/**
 * Clear audit log.
 */
export function clearAuditLog(): void {
    auditLog.length = 0;
    logger.info("Audit log cleared");
}

// ============================================================================
// Preset Policies
// ============================================================================

export const PRESET_POLICIES = {
    /** Full access - default */
    FULL_ACCESS: { mode: "full" as PolicyMode, auditLogging: false },

    /** Read-only - safe for demos */
    READ_ONLY: { mode: "readonly" as PolicyMode, auditLogging: true },

    /** Restricted - team environment */
    TEAM: { mode: "restricted" as PolicyMode, auditLogging: true, requireConfirmation: true },

    /** Enterprise - full audit, strict */
    ENTERPRISE: {
        mode: "restricted" as PolicyMode,
        auditLogging: true,
        requireConfirmation: true,
        maxChainLength: 1,
    },
};

// ============================================================================
// Policy Enforcement Middleware
// ============================================================================

/**
 * Enforce policy on intent.
 */
export function enforcePolicy(
    intentType: IntentType,
    params?: Record<string, unknown>
): { proceed: boolean; blocked: boolean; reason?: string } {
    const check = isIntentAllowed(intentType);

    // Log the attempt
    logAuditEntry({
        action: "INTENT_CHECK",
        intentType,
        params,
        allowed: check.allowed,
        blockReason: check.reason,
        result: check.allowed ? undefined : "blocked",
    });

    if (!check.allowed) {
        return { proceed: false, blocked: true, reason: check.reason };
    }

    return { proceed: true, blocked: false };
}
