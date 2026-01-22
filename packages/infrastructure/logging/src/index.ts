/**
 * Logging Infrastructure
 *
 * Provides structured logging for the application.
 */

export type LogLevel = "debug" | "info" | "warn" | "error";

export interface LogEntry {
    level: LogLevel;
    message: string;
    timestamp: number;
    context?: Record<string, unknown>;
}

export interface Logger {
    debug(message: string, context?: Record<string, unknown>): void;
    info(message: string, context?: Record<string, unknown>): void;
    warn(message: string, context?: Record<string, unknown>): void;
    error(message: string, context?: Record<string, unknown>): void;
}

const LOG_LEVELS: Record<LogLevel, number> = {
    debug: 0,
    info: 1,
    warn: 2,
    error: 3,
};

let currentLogLevel: LogLevel = "info";

function shouldLog(level: LogLevel): boolean {
    return LOG_LEVELS[level] >= LOG_LEVELS[currentLogLevel];
}

function formatLog(level: LogLevel, message: string, context?: Record<string, unknown>): string {
    const timestamp = new Date().toISOString();
    const contextStr = context ? ` ${JSON.stringify(context)}` : "";
    return `[${timestamp}] [${level.toUpperCase()}] ${message}${contextStr}`;
}

/**
 * Create a logger instance with optional namespace.
 */
export function createLogger(namespace?: string): Logger {
    const prefix = namespace ? `[${namespace}] ` : "";

    return {
        debug(message: string, context?: Record<string, unknown>) {
            if (shouldLog("debug")) {
                console.debug(formatLog("debug", prefix + message, context));
            }
        },
        info(message: string, context?: Record<string, unknown>) {
            if (shouldLog("info")) {
                console.info(formatLog("info", prefix + message, context));
            }
        },
        warn(message: string, context?: Record<string, unknown>) {
            if (shouldLog("warn")) {
                console.warn(formatLog("warn", prefix + message, context));
            }
        },
        error(message: string, context?: Record<string, unknown>) {
            if (shouldLog("error")) {
                console.error(formatLog("error", prefix + message, context));
            }
        },
    };
}

/**
 * Set the global log level.
 */
export function setLogLevel(level: LogLevel): void {
    currentLogLevel = level;
}

/**
 * Get the current log level.
 */
export function getLogLevel(): LogLevel {
    return currentLogLevel;
}
