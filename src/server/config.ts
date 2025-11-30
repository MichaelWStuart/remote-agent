import { randomBytes } from 'crypto';
import { AppConfig } from './types.js';

function generatePairingCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

function generateSessionSecret(): string {
  return randomBytes(32).toString('hex');
}

export function loadConfig(cliOptions: Partial<AppConfig> = {}): AppConfig {
  const port = cliOptions.port ?? parseInt(process.env.PORT || '4123', 10);
  const agentName = cliOptions.agentName ?? process.env.AGENT_NAME ?? 'claude';
  const useNgrok = cliOptions.useNgrok ?? (process.env.USE_NGROK !== 'false');
  const sttProvider = (cliOptions.sttProvider ?? process.env.STT_PROVIDER ?? 'noop') as AppConfig['sttProvider'];

  const webPushVapidPublicKey = process.env.WEB_PUSH_VAPID_PUBLIC_KEY || undefined;
  const webPushVapidPrivateKey = process.env.WEB_PUSH_VAPID_PRIVATE_KEY || undefined;
  const webPushVapidSubject = process.env.WEB_PUSH_VAPID_SUBJECT || 'mailto:example@example.com';

  const sessionSecret = process.env.SESSION_SECRET || generateSessionSecret();
  const pairingCode = generatePairingCode();

  return {
    port,
    agentName,
    useNgrok,
    sttProvider,
    webPushVapidPublicKey,
    webPushVapidPrivateKey,
    webPushVapidSubject,
    sessionSecret,
    pairingCode,
  };
}
