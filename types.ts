export interface ReferenceMedia {
  file: File;
  base64: string;
  mimeType: string;
}

export enum AppStep {
  UPLOAD = 'UPLOAD',
  SCRIPT = 'SCRIPT',
  PROCESSING = 'PROCESSING',
  RESULT = 'RESULT',
}

export interface GeneratedAudio {
  audioBuffer: AudioBuffer | null;
  duration: number;
}
