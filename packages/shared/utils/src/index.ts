/**
 * Shared Utilities
 *
 * Common utility functions used across the application.
 */

/**
 * Delay execution for a specified number of milliseconds.
 */
export function delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Retry a function with exponential backoff.
 */
export async function retry<T>(
    fn: () => Promise<T>,
    options: { maxRetries?: number; baseDelayMs?: number } = {}
): Promise<T> {
    const { maxRetries = 3, baseDelayMs = 1000 } = options;

    let lastError: Error | undefined;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
            return await fn();
        } catch (error) {
            lastError = error instanceof Error ? error : new Error(String(error));

            if (attempt < maxRetries - 1) {
                const delayMs = baseDelayMs * Math.pow(2, attempt);
                await delay(delayMs);
            }
        }
    }

    throw lastError;
}

/**
 * Create a debounced version of a function.
 */
export function debounce<T extends (...args: unknown[]) => unknown>(
    fn: T,
    delayMs: number
): (...args: Parameters<T>) => void {
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    return (...args: Parameters<T>) => {
        if (timeoutId) {
            clearTimeout(timeoutId);
        }
        timeoutId = setTimeout(() => fn(...args), delayMs);
    };
}

/**
 * Sanitize a filename by removing invalid characters.
 */
export function sanitizeFilename(name: string): string {
    return name
        .replace(/[<>:"/\\|?*]/g, "")
        .replace(/\s+/g, "-")
        .toLowerCase();
}

/**
 * Check if a string looks like a valid file path.
 */
export function isValidFilePath(path: string): boolean {
    if (!path || path.length === 0) return false;
    if (path.length > 260) return false; // Windows MAX_PATH

    // Check for invalid characters
    const invalidChars = /[<>"|?*]/;
    return !invalidChars.test(path);
}
