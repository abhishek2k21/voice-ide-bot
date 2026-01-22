/**
 * Indian Accent Normalization Module
 *
 * Post-STT text normalization for Indian English speakers.
 * Phase 2 Epic 2.4 - Reduce friction for regional accents.
 */

import { createLogger } from "@voice-ide-bot/infrastructure-logging";

const logger = createLogger("AccentNorm");

// ============================================================================
// Types
// ============================================================================

export interface NormalizationResult {
    /** Original transcript */
    original: string;
    /** Normalized transcript */
    normalized: string;
    /** Whether any changes were made */
    changed: boolean;
    /** Applied rules */
    appliedRules: string[];
}

export interface NormalizationOptions {
    /** Enable phonetic corrections */
    phoneticCorrections?: boolean;
    /** Enable command keyword expansion */
    keywordExpansion?: boolean;
    /** Enable filler word removal */
    removeFillers?: boolean;
}

// ============================================================================
// Pronunciation Maps (Indian English → Standard)
// ============================================================================

/**
 * Common phonetic substitutions for Indian English accents.
 * Maps STT output → intended word.
 */
const PHONETIC_CORRECTIONS: Record<string, string> = {
    // Programming terms often mispronounced
    "componant": "component",
    "componet": "component",
    "compnent": "component",
    "compoment": "component",
    "compont": "component",

    // File/folder terms
    "phile": "file",
    "pile": "file",
    "fyle": "file",
    "pholder": "folder",
    "polder": "folder",

    // Create variations
    "creat": "create",
    "crate": "create",
    "kreat": "create",
    "kreate": "create",

    // Open variations
    "oppen": "open",
    "opan": "open",

    // React/framework terms
    "reakt": "react",
    "reeact": "react",
    "vew": "vue",
    "vyou": "vue",
    "angulaar": "angular",
    "svelt": "svelte",

    // Common tech terms
    "scrip": "script",
    "styel": "style",
    "stail": "style",
    "index": "index",
    "indeks": "index",
    "buttn": "button",
    "buttan": "button",
    "navbaar": "navbar",
    "navber": "navbar",
    "headar": "header",
    "hedder": "header",
    "futer": "footer",
    "footar": "footer",

    // TypeScript terms
    "typscript": "typescript",
    "typeskript": "typescript",
    "javaskript": "javascript",
    "javascrip": "javascript",

    // Action words
    "eksplain": "explain",
    "explane": "explain",
    "explein": "explain",
    "delet": "delete",
    "deleet": "delete",
    "renam": "rename",
    "renem": "rename",

    // Common words
    "called": "called",
    "calld": "called",
    "kalled": "called",
    "named": "named",
    "nemd": "named",
};

/**
 * Word boundary variations (Hindi-English code-mixing).
 */
const HINDI_ENGLISH_MAP: Record<string, string> = {
    "banao": "create",
    "bana": "create",
    "kholo": "open",
    "kholdo": "open",
    "batao": "explain",
    "samjhao": "explain",
    "dikhao": "show",
    "naya": "new",
    "purana": "old",
};

/**
 * Kannada-English code-mixing.
 */
const KANNADA_ENGLISH_MAP: Record<string, string> = {
    "maadu": "create",
    "madi": "create",
    "togo": "open",
    "heli": "explain",
    "hosu": "new",
};

/**
 * Tamil-English code-mixing.
 */
const TAMIL_ENGLISH_MAP: Record<string, string> = {
    "pannu": "create",
    "panna": "create",
    "thora": "open",
    "sollu": "explain",
    "pudhusu": "new",
};

/**
 * Common filler words to remove.
 */
const FILLER_WORDS = [
    "umm", "uh", "uhh", "um", "ah", "ahh",
    "basically", "actually", "like", "you know",
    "so", "well", "okay so", "right so",
    "please", "kindly", "can you", "could you",
    "i want to", "i want you to", "i need to",
];

/**
 * Command keyword synonyms for fuzzy matching.
 */
const KEYWORD_SYNONYMS: Record<string, string[]> = {
    "create": ["make", "build", "generate", "add", "new"],
    "open": ["show", "display", "view", "go to", "goto"],
    "explain": ["describe", "tell me about", "what is", "analyze"],
    "component": ["comp", "widget", "element", "ui"],
    "file": ["document", "doc"],
};

// ============================================================================
// Normalization Functions
// ============================================================================

/**
 * Apply phonetic corrections for common mispronunciations.
 */
function applyPhoneticCorrections(text: string, appliedRules: string[]): string {
    let result = text.toLowerCase();

    // Apply all phonetic maps
    const allMaps = {
        ...PHONETIC_CORRECTIONS,
        ...HINDI_ENGLISH_MAP,
        ...KANNADA_ENGLISH_MAP,
        ...TAMIL_ENGLISH_MAP,
    };

    for (const [wrong, correct] of Object.entries(allMaps)) {
        const regex = new RegExp(`\\b${wrong}\\b`, "gi");
        if (regex.test(result)) {
            result = result.replace(regex, correct);
            appliedRules.push(`phonetic:${wrong}→${correct}`);
        }
    }

    return result;
}

/**
 * Expand keyword synonyms to standard forms.
 */
function expandKeywords(text: string, appliedRules: string[]): string {
    let result = text;

    for (const [standard, synonyms] of Object.entries(KEYWORD_SYNONYMS)) {
        for (const synonym of synonyms) {
            const regex = new RegExp(`\\b${synonym}\\b`, "gi");
            if (regex.test(result)) {
                result = result.replace(regex, standard);
                appliedRules.push(`synonym:${synonym}→${standard}`);
            }
        }
    }

    return result;
}

/**
 * Remove filler words.
 */
function removeFillers(text: string, appliedRules: string[]): string {
    let result = text;

    for (const filler of FILLER_WORDS) {
        const regex = new RegExp(`\\b${filler}\\b`, "gi");
        if (regex.test(result)) {
            result = result.replace(regex, " ");
            appliedRules.push(`filler:${filler}`);
        }
    }

    // Clean up extra spaces
    result = result.replace(/\s+/g, " ").trim();

    return result;
}

/**
 * Extract component/file name from transcript.
 * Handles patterns like "called X", "named X", "X component".
 */
function extractEntityName(text: string): string | null {
    // Pattern: "called/named X"
    const calledMatch = text.match(/(?:called|named)\s+(\w+)/i);
    if (calledMatch) return calledMatch[1];

    // Pattern: "X component/file"
    const entityMatch = text.match(/(\w+)\s+(?:component|file|button|navbar|header)/i);
    if (entityMatch) return entityMatch[1];

    // Pattern: "create component X"
    const createMatch = text.match(/(?:create|make|build)\s+(?:component|file)\s+(\w+)/i);
    if (createMatch) return createMatch[1];

    return null;
}

// ============================================================================
// Main Normalizer
// ============================================================================

/**
 * Normalize transcript for Indian English accents.
 */
export function normalizeTranscript(
    transcript: string,
    options: NormalizationOptions = {}
): NormalizationResult {
    const opts = {
        phoneticCorrections: options.phoneticCorrections ?? true,
        keywordExpansion: options.keywordExpansion ?? true,
        removeFillers: options.removeFillers ?? true,
    };

    const appliedRules: string[] = [];
    let normalized = transcript.trim();

    // Step 1: Remove fillers
    if (opts.removeFillers) {
        normalized = removeFillers(normalized, appliedRules);
    }

    // Step 2: Apply phonetic corrections
    if (opts.phoneticCorrections) {
        normalized = applyPhoneticCorrections(normalized, appliedRules);
    }

    // Step 3: Expand keywords
    if (opts.keywordExpansion) {
        normalized = expandKeywords(normalized, appliedRules);
    }

    // Clean up
    normalized = normalized.replace(/\s+/g, " ").trim();

    const changed = normalized.toLowerCase() !== transcript.toLowerCase();

    if (changed) {
        logger.debug("Transcript normalized", {
            original: transcript,
            normalized,
            rulesApplied: appliedRules.length,
        });
    }

    return {
        original: transcript,
        normalized,
        changed,
        appliedRules,
    };
}

/**
 * Check if transcript likely contains a valid command.
 * Fast pre-filter before sending to LLM.
 */
export function likelyContainsCommand(transcript: string): boolean {
    const lower = transcript.toLowerCase();

    const commandPatterns = [
        /\b(create|make|build|generate|add)\b/,
        /\b(open|show|display|view)\b/,
        /\b(explain|describe|what is)\b/,
        /\b(component|file|folder)\b/,
    ];

    return commandPatterns.some((pattern) => pattern.test(lower));
}

export { extractEntityName };
