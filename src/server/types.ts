export type AgentState = 'idle' | 'starting' | 'running' | 'stopping' | 'error';

export interface AgentStatus {
  state: AgentState;
  lastExitCode?: number | null;
  lastError?: string | null;
  startedAt?: Date;
  stoppedAt?: Date;
}

export interface SessionData {
  id: string;
  createdAt: Date;
  userAgent?: string;
  ip?: string;
}

export interface UploadedFileInfo {
  id: string;
  originalName: string;
  path: string;
  mimeType: string;
  size: number;
  createdAt: Date;
}

export interface PushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface AppConfig {
  port: number;
  agentName: string;
  useNgrok: boolean;
  sttProvider: 'noop' | 'deepgram' | 'openai';
  webPushVapidPublicKey?: string;
  webPushVapidPrivateKey?: string;
  webPushVapidSubject?: string;
  sessionSecret: string;
  pairingCode: string;
}
