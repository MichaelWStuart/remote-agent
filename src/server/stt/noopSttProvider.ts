import { STTProvider, STTSession } from './sttProvider.js';
import { log } from '../logging.js';

class NoopSTTSession implements STTSession {
  private chunkCount = 0;

  pushAudioChunk(chunk: Buffer): void {
    this.chunkCount++;
    log.debug('Received audio chunk', { size: chunk.length, chunkNumber: this.chunkCount });
  }

  async end(): Promise<string> {
    log.info('STT session ended', { totalChunks: this.chunkCount });
    return '[[voice input placeholder]]';
  }
}

export class NoopSTTProvider implements STTProvider {
  async startSession(): Promise<STTSession> {
    log.info('Starting noop STT session');
    return new NoopSTTSession();
  }
}
