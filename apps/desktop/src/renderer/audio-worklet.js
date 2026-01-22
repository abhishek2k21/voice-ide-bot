/**
 * Audio Worklet Processor
 *
 * Runs in a separate audio rendering thread for efficient audio processing.
 * Buffers audio data and sends chunks to main thread.
 */

class AudioChunkProcessor extends AudioWorkletProcessor {
    constructor() {
        super();
        this.bufferSize = 16000 * 3; // 3 seconds at 16kHz
        this.buffer = new Float32Array(this.bufferSize);
        this.writeIndex = 0;
        this.isRecording = true;
    }

    process(inputs, outputs, parameters) {
        const input = inputs[0];
        if (!input || !input[0] || !this.isRecording) {
            return true;
        }

        const samples = input[0];

        // Copy samples to buffer
        for (let i = 0; i < samples.length; i++) {
            this.buffer[this.writeIndex++] = samples[i];

            // When buffer is full, send chunk and reset
            if (this.writeIndex >= this.bufferSize) {
                this.port.postMessage({
                    type: "audio-chunk",
                    data: this.buffer.slice(0),
                    sampleRate: sampleRate,
                });
                this.writeIndex = 0;
            }
        }

        return true;
    }
}

registerProcessor("audio-chunk-processor", AudioChunkProcessor);
