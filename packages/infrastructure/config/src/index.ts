/**
 * Configuration Management
 *
 * Handles application configuration loading and validation.
 */

export interface AppConfig {
    /** STT configuration */
    stt: {
        provider: "local-whisper";
        modelSize: "tiny" | "base" | "small" | "medium" | "large";
        language?: string;
    };
    /** NLP configuration */
    nlp: {
        provider: "ollama";
        model: string;
        baseUrl: string;
    };
    /** IDE configuration */
    ide: {
        provider: "antigravity";
        timeout: number;
    };
    /** General settings */
    general: {
        confidenceThreshold: number;
        logLevel: "debug" | "info" | "warn" | "error";
    };
}

/** Default configuration */
export const defaultConfig: AppConfig = {
    stt: {
        provider: "local-whisper",
        modelSize: "base",
        language: "en",
    },
    nlp: {
        provider: "ollama",
        model: "mistral",
        baseUrl: "http://localhost:11434",
    },
    ide: {
        provider: "antigravity",
        timeout: 10000,
    },
    general: {
        confidenceThreshold: 0.7,
        logLevel: "info",
    },
};

let currentConfig: AppConfig = { ...defaultConfig };

/**
 * Get the current configuration.
 */
export function getConfig(): AppConfig {
    return currentConfig;
}

/**
 * Update configuration with partial values.
 */
export function updateConfig(partial: Partial<AppConfig>): AppConfig {
    currentConfig = { ...currentConfig, ...partial };
    return currentConfig;
}

/**
 * Reset configuration to defaults.
 */
export function resetConfig(): AppConfig {
    currentConfig = { ...defaultConfig };
    return currentConfig;
}
