export interface STTSession {
  pushAudioChunk(chunk: Buffer): void;
  end(): Promise<string>;
}

export interface STTProvider {
  startSession(): Promise<STTSession>;
}
