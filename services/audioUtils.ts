// Decodes Base64 string to Uint8Array
export function decodeBase64(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

// Decodes raw PCM data into an AudioBuffer using the browser's AudioContext
export async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number = 24000,
  numChannels: number = 1
): Promise<AudioBuffer> {
  try {
    const bufferCopy = (data.buffer as ArrayBuffer).slice(0);
    return await ctx.decodeAudioData(bufferCopy);
  } catch (e) {
    const dataInt16 = new Int16Array(data.buffer);
    const frameCount = dataInt16.length / numChannels;
    const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

    for (let channel = 0; channel < numChannels; channel++) {
      const channelData = buffer.getChannelData(channel);
      for (let i = 0; i < frameCount; i++) {
        channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
      }
    }
    return buffer;
  }
}

export const fileToBase64 = (blob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(blob);
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = (error) => reject(error);
  });
};

// Optimizes a media file: if > 20MB, extracts first 60s of audio and converts to WAV
export async function optimizeMediaFile(file: File): Promise<{ base64: string, mimeType: string }> {
  // If file is small enough (< 20MB), return original
  if (file.size < 20 * 1024 * 1024) {
    const base64 = await fileToBase64(file);
    // Use existing type or fallback logic from FileUpload will handle specifics, 
    // but we return the file's type here.
    let mimeType = file.type;
    if (!mimeType) {
      // Basic fallback inference if missing
      const name = file.name.toLowerCase();
      if (name.endsWith('.mp3')) mimeType = 'audio/mp3';
      else if (name.endsWith('.wav')) mimeType = 'audio/wav';
      else mimeType = 'audio/mp3';
    }
    return { base64, mimeType };
  }

  // File is large, extract audio and trim
  try {
    const arrayBuffer = await file.arrayBuffer();
    // Using a standard sample rate for compatibility
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });

    // decodeAudioData extracts audio from video/audio files
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);

    // Trim to max 60 seconds
    const maxDuration = 60;
    const duration = Math.min(audioBuffer.duration, maxDuration);
    const length = Math.floor(duration * audioBuffer.sampleRate);

    // Create mono buffer to save space
    const trimmedBuffer = ctx.createBuffer(1, length, audioBuffer.sampleRate);
    const channelData = audioBuffer.getChannelData(0); // Take first channel
    const trimmedData = trimmedBuffer.getChannelData(0);

    for (let i = 0; i < length; i++) {
      trimmedData[i] = channelData[i];
    }

    const wavBlob = encodeWAV(trimmedBuffer);
    const base64 = await fileToBase64(wavBlob);

    ctx.close();

    return { base64, mimeType: 'audio/wav' };
  } catch (error) {
    console.error("Optimization failed:", error);
    throw new Error("Could not process this large file. The format might not be supported for browser decoding.");
  }
}

function encodeWAV(buffer: AudioBuffer): Blob {
  const numChannels = 1;
  const sampleRate = buffer.sampleRate;
  const format = 1; // PCM
  const bitDepth = 16;
  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;

  const dataLength = buffer.length * blockAlign;
  const bufferLength = 44 + dataLength;

  const arrayBuffer = new ArrayBuffer(bufferLength);
  const view = new DataView(arrayBuffer);

  const writeString = (view: DataView, offset: number, string: string) => {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  };

  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, format, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeString(view, 36, 'data');
  view.setUint32(40, dataLength, true);

  const channelData = buffer.getChannelData(0);
  let offset = 44;
  for (let i = 0; i < buffer.length; i++) {
    const sample = Math.max(-1, Math.min(1, channelData[i]));
    const int16 = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
    view.setInt16(offset, int16, true);
    offset += 2;
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export type DetectedLanguage = 'Urdu' | 'English' | 'Roman Urdu' | 'Other';

export function detectLanguage(text: string): DetectedLanguage {
  // Arabic/Urdu unicode range: \u0600-\u06FF
  const urduRegex = /[\u0600-\u06FF]/;
  if (urduRegex.test(text)) {
    return 'Urdu';
  }

  // Roman Urdu detection - common words
  const romanUrduWords = [
    'mein', 'apko', 'sekhaunga', 'toh', 'hai', 'hain', 'ka', 'ki', 'ke', 'ne',
    'se', 'ko', 'par', 'liye', 'aur', 'bhi', 'hi', 'lekin', 'magar', 'hum',
    'tum', 'aap', 'woh', 'yeh', 'ab', 'kab', 'tab', 'jab', 'yahan', 'wahan',
    'kahan', 'kese', 'kyun', 'kya', 'nhi', 'nahi', 'kar', 'raha', 'hoon', 'rahe', 'rahi'
  ];

  const words = text.toLowerCase().split(/\s+/);
  const romanUrduMatches = words.filter(word => romanUrduWords.includes(word));

  // If more than 10% of words or at least 2 words match common Roman Urdu, classify as Roman Urdu
  if (romanUrduMatches.length >= 2 || (words.length > 0 && romanUrduMatches.length / words.length > 0.1)) {
    return 'Roman Urdu';
  }

  // Basic check for Latin characters
  const englishRegex = /[a-zA-Z]/;
  if (englishRegex.test(text)) {
    return 'English';
  }
  return 'Other';
}