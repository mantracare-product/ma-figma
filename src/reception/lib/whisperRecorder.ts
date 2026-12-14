/**
 * Browser-side audio recorder with Voice Activity Detection (VAD)
 * Features:
 * - Dynamic AudioContext sample rate detection with client-side 16kHz mono downsampling
 * - Mono audio channel mixing for minimal payload size (~250 KB for 8s clip vs 4.5MB Vercel limit)
 * - Mute node isolation to prevent speaker feedback loop
 * - Adaptive noise floor calibration for soft mics & noisy rooms
 * - 600ms rolling pre-buffer so initial syllables are never clipped
 * - Responsive 750ms speech pause detector with 8s maximum window
 * - Robust 8-second request timeout with explicit error handling & Web Speech API fallback triggering
 */

export interface WhisperRecorderOptions {
  language?: 'en' | 'hi' | 'auto';
  silenceThreshold?: number; // Base RMS energy threshold
  silenceDurationMs?: number; // Milliseconds of silence to trigger transcription
  maxDurationMs?: number; // Max speech window before force-transcribing
  onTranscript?: (transcript: string) => void;
  onError?: (err: Error, isServerUnavailable?: boolean) => void;
  onListeningStateChange?: (isListening: boolean) => void;
  onAudioLevel?: (level: number) => void; // Normalized 0..1 for UI animation
}

export class WhisperAudioRecorder {
  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private gainNode: GainNode | null = null;
  private muteNode: GainNode | null = null;

  private isRecording = false;
  /** Set by stop(), including one that lands while the mic is still opening. */
  private cancelled = false;
  private speechDetected = false;
  private rollingPreBuffer: Float32Array[] = [];
  private collectedSamples: Float32Array[] = [];
  private lastSoundTime = 0;
  private speechStartTime = 0;
  private noiseFloor = 0.005; // Adaptive noise baseline
  private sampleRate = 16000;

  private options: WhisperRecorderOptions;

  constructor(options: WhisperRecorderOptions = {}) {
    this.options = {
      language: 'en',
      silenceThreshold: 0.020,
      silenceDurationMs: 800,
      maxDurationMs: 8000,
      ...options,
    };
  }

  public setLanguage(lang: 'en' | 'hi' | 'auto') {
    this.options.language = lang;
    console.log(`[Whisper Client] 🌐 Language set to: ${lang}`);
  }

  public async start(): Promise<boolean> {
    if (this.isRecording) return true;
    if (typeof window === 'undefined') return false;
    this.cancelled = false;

    try {
      console.log('[Whisper Client] 🎤 Requesting microphone stream...');
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      if (this.cancelled) {
        stream.getTracks().forEach((t) => t.stop());
        return false;
      }
      this.mediaStream = stream;
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      this.audioContext = new AudioCtx();
      this.sampleRate = this.audioContext.sampleRate || 44100;
      console.log(`[Whisper Client] 🎚️ AudioContext active at ${this.sampleRate}Hz (will downsample to 16kHz mono)`);

      this.sourceNode = this.audioContext.createMediaStreamSource(stream);

      // Add Pre-amplifier GainNode
      this.gainNode = this.audioContext.createGain();
      this.gainNode.gain.value = 1.5;

      // 4096 buffer size
      this.processorNode = this.audioContext.createScriptProcessor(4096, 1, 1);

      // Create MUTE gain node to prevent speaker feedback loop
      this.muteNode = this.audioContext.createGain();
      this.muteNode.gain.value = 0;

      this.rollingPreBuffer = [];
      this.collectedSamples = [];
      this.speechDetected = false;
      this.isRecording = true;
      this.noiseFloor = 0.005;

      this.processorNode.onaudioprocess = (e) => {
        if (!this.isRecording) return;
        const inputData = e.inputBuffer.getChannelData(0);
        this.processAudioChunk(inputData);
      };

      // Pipeline: Source -> Gain (1.5x) -> ScriptProcessor -> MuteNode (0.0x) -> Destination
      this.sourceNode.connect(this.gainNode);
      this.gainNode.connect(this.processorNode);
      this.processorNode.connect(this.muteNode);
      this.muteNode.connect(this.audioContext.destination);

      console.log('[Whisper Client] ✅ Audio pipeline active with zero-feedback routing & listening for voice...');
      this.options.onListeningStateChange?.(true);
      return true;
    } catch (err: any) {
      console.warn('[Whisper Client] ❌ Failed to start audio capture:', err);
      this.options.onError?.(err, false);
      return false;
    }
  }

  public stop(): void {
    this.cancelled = true;
    if (!this.isRecording) return;
    this.isRecording = false;

    try {
      this.processorNode?.disconnect();
      this.muteNode?.disconnect();
      this.gainNode?.disconnect();
      this.sourceNode?.disconnect();
      this.mediaStream?.getTracks().forEach((t) => t.stop());
      this.audioContext?.close();
    } catch {}

    this.processorNode = null;
    this.muteNode = null;
    this.gainNode = null;
    this.sourceNode = null;
    this.mediaStream = null;
    this.audioContext = null;

    console.log('[Whisper Client] ⏹️ Stopped audio recording.');
    this.options.onListeningStateChange?.(false);
  }

  private processAudioChunk(samples: Float32Array) {
    // 1. Calculate RMS energy of chunk
    let sum = 0;
    for (let i = 0; i < samples.length; i++) {
      sum += samples[i] * samples[i];
    }
    const rms = Math.sqrt(sum / samples.length);
    const normalizedLevel = Math.min(1, rms * 25);
    this.options.onAudioLevel?.(normalizedLevel);

    const now = Date.now();

    // 2. Adaptive noise floor calibration
    if (!this.speechDetected) {
      this.noiseFloor = this.noiseFloor * 0.9 + rms * 0.1;
    }

    // Dynamic threshold based on calibrated ambient noise
    const dynamicThreshold = Math.max(
      this.options.silenceThreshold || 0.020,
      this.noiseFloor * 2.8
    );

    // Maintain rolling ~600ms pre-buffer
    const maxPreBufferChunks = Math.max(3, Math.round((this.sampleRate * 0.6) / samples.length));
    const chunkCopy = new Float32Array(samples);
    if (!this.speechDetected) {
      this.rollingPreBuffer.push(chunkCopy);
      if (this.rollingPreBuffer.length > maxPreBufferChunks) {
        this.rollingPreBuffer.shift();
      }
    }

    // 3. Detect speech start
    if (rms > dynamicThreshold) {
      if (!this.speechDetected) {
        this.speechDetected = true;
        this.speechStartTime = now;
        this.collectedSamples = [...this.rollingPreBuffer, chunkCopy];
        this.rollingPreBuffer = [];
        console.log(
          `[Whisper Client] 🔊 Speech started (RMS: ${rms.toFixed(4)} > Threshold: ${dynamicThreshold.toFixed(4)}). Capturing...`
        );
      } else {
        this.collectedSamples.push(chunkCopy);
      }
      this.lastSoundTime = now;
    } else if (this.speechDetected) {
      this.collectedSamples.push(chunkCopy);

      // 4. Check for natural silence pause or max duration
      const silenceElapsed = now - this.lastSoundTime;
      const totalElapsed = now - this.speechStartTime;
      const silenceLimit = this.options.silenceDurationMs || 800;
      const maxLimit = this.options.maxDurationMs || 8000;

      if ((silenceElapsed >= silenceLimit && totalElapsed >= 400) || totalElapsed >= maxLimit) {
        console.log(
          `[Whisper Client] ⏱️ Speech finished (${(silenceElapsed / 1000).toFixed(2)}s silence, ${(totalElapsed / 1000).toFixed(2)}s total). Transcribing...`
        );
        this.speechDetected = false;
        this.triggerTranscription();
      }
    }
  }

  private async triggerTranscription() {
    if (this.collectedSamples.length === 0) return;

    // Combine all chunks into one buffer
    const totalLength = this.collectedSamples.reduce((acc, c) => acc + c.length, 0);
    const durationSec = (totalLength / this.sampleRate).toFixed(2);

    // Discard short bursts / mouth clicks (< 0.40s)
    if (totalLength < this.sampleRate * 0.40) {
      console.log(`[Whisper Client] ℹ️ Discarded short noise burst (${durationSec}s)`);
      this.collectedSamples = [];
      return;
    }

    const merged = new Float32Array(totalLength);
    let offset = 0;
    for (const chunk of this.collectedSamples) {
      merged.set(chunk, offset);
      offset += chunk.length;
    }
    this.collectedSamples = [];

    // Downsample from AudioContext sample rate (e.g. 48kHz/44.1kHz) to 16kHz mono
    const downsampled16k = downsampleAudio(merged, this.sampleRate, 16000);
    const wavBase64 = encodeWAVBase64(downsampled16k, 16000);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      controller.abort();
    }, 8000);

    try {
      console.log(
        `[Whisper Client] 🚀 Sending ${downsampled16k.length} samples (${durationSec}s @ 16kHz mono, payload: ~${Math.round(wavBase64.length / 1024)} KB) to /api/stt/transcribe...`
      );
      const res = await fetch('/api/stt/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: wavBase64,
          language: this.options.language === 'hi' ? 'hi' : 'en',
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        const message = errorData?.detail || errorData?.error || `STT endpoint responded with HTTP ${res.status}`;
        const err = new Error(message);
        (err as any).status = res.status;
        (err as any).isServerUnavailable = true;
        throw err;
      }

      const data = await res.json();
      if (data.unconfigured) {
        console.log('[Whisper Client] ℹ️ STT server is unconfigured on server. Switching to browser Web Speech API.');
        const err = new Error('GROQ_API_KEY is not configured on the server');
        (err as any).isServerUnavailable = true;
        this.stop();
        this.options.onError?.(err, true);
        return;
      }

      if (data.isNoise) {
        console.log('[Whisper Client] 🔇 Non-speech noise detected, continuing active listening.');
        return;
      }

      const text = (data.text || '').trim();
      if (text) {
        console.log(`[Whisper Client] 📥 STT Output: "${text}" (audio: ${durationSec}s)`);
        this.options.onTranscript?.(text);
      } else {
        console.log('[Whisper Client] ℹ️ STT returned empty text');
      }
    } catch (err: any) {
      clearTimeout(timeoutId);
      const isTimeout = err.name === 'AbortError';
      const customErr = isTimeout
        ? new Error('STT request timed out after 8 seconds')
        : err;
      (customErr as any).isServerUnavailable = true;
      console.error('[Whisper Client] ❌ STT Request Error:', customErr);
      this.options.onError?.(customErr, true);
    }
  }
}

/**
 * Downsamples Float32Array PCM samples to 16kHz mono using linear interpolation
 */
function downsampleAudio(inputSamples: Float32Array, inputRate: number, targetRate = 16000): Float32Array {
  if (inputRate === targetRate || targetRate <= 0) {
    return inputSamples;
  }
  if (inputSamples.length === 0) {
    return new Float32Array(0);
  }

  const ratio = inputRate / targetRate;
  const targetLength = Math.round(inputSamples.length / ratio);
  const result = new Float32Array(targetLength);

  for (let i = 0; i < targetLength; i++) {
    const origIndex = i * ratio;
    const indexFloor = Math.floor(origIndex);
    const indexCeil = Math.min(inputSamples.length - 1, indexFloor + 1);
    const weight = origIndex - indexFloor;
    result[i] = inputSamples[indexFloor] * (1 - weight) + inputSamples[indexCeil] * weight;
  }

  return result;
}

/**
 * Encodes Float32Array PCM samples into a standard 16-bit PCM WAV base64 string
 */
function encodeWAVBase64(samples: Float32Array, sampleRate = 16000): string {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  // RIFF chunk descriptor
  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(view, 8, 'WAVE');

  // fmt sub-chunk
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // Subchunk1Size (16 for PCM)
  view.setUint16(20, 1, true); // AudioFormat (1 for PCM)
  view.setUint16(22, 1, true); // NumChannels (1 mono)
  view.setUint32(24, sampleRate, true); // SampleRate
  view.setUint32(28, sampleRate * 2, true); // ByteRate (SampleRate * NumChannels * BitsPerSample/8)
  view.setUint16(32, 2, true); // BlockAlign
  view.setUint16(34, 16, true); // BitsPerSample (16 bits)

  // data sub-chunk
  writeString(view, 36, 'data');
  view.setUint32(40, samples.length * 2, true);

  // Write PCM audio samples (clamp -1.0 to 1.0 -> -32768 to 32767)
  let offset = 44;
  for (let i = 0; i < samples.length; i++, offset += 2) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }

  // Convert ArrayBuffer to Base64
  let binary = '';
  const bytes = new Uint8Array(buffer);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function writeString(view: DataView, offset: number, string: string) {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}
