export * from "./types.js";
export * from "./mock.js";
export * from "./windows.js";

import { TTSAdapter } from "./types.js";
import { MockTTSAdapter } from "./mock.js";
import { WindowsTTSAdapter } from "./windows.js";

/**
 * Factory to get appropriate TTS adapter
 */
export function createTTSAdapter(): TTSAdapter {
    if (process.platform === "win32") {
        return new WindowsTTSAdapter();
    }
    return new MockTTSAdapter();
}
