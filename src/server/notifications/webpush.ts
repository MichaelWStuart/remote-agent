import webpush from 'web-push';
import { PushSubscription, AppConfig } from '../types.js';
import { log } from '../logging.js';

const subscriptions = new Map<string, PushSubscription[]>();

let vapidPublicKey: string | undefined;
let isInitialized = false;

export function initWebPush(config: AppConfig): void {
  if (config.webPushVapidPublicKey && config.webPushVapidPrivateKey) {
    webpush.setVapidDetails(
      config.webPushVapidSubject || 'mailto:example@example.com',
      config.webPushVapidPublicKey,
      config.webPushVapidPrivateKey
    );
    vapidPublicKey = config.webPushVapidPublicKey;
    isInitialized = true;
    log.info('Web push initialized with existing VAPID keys');
  } else {
    const vapidKeys = webpush.generateVAPIDKeys();
    webpush.setVapidDetails(
      config.webPushVapidSubject || 'mailto:example@example.com',
      vapidKeys.publicKey,
      vapidKeys.privateKey
    );
    vapidPublicKey = vapidKeys.publicKey;
    isInitialized = true;
    log.info('Web push initialized with generated VAPID keys');
    log.info('VAPID Public Key (save for production):', { publicKey: vapidKeys.publicKey });
  }
}

export function getVapidPublicKey(): string | undefined {
  return vapidPublicKey;
}

export function addSubscription(sessionId: string, sub: PushSubscription): void {
  const existing = subscriptions.get(sessionId) || [];
  const alreadyExists = existing.some((s) => s.endpoint === sub.endpoint);

  if (!alreadyExists) {
    existing.push(sub);
    subscriptions.set(sessionId, existing);
    log.info('Push subscription added', { sessionId, endpoint: sub.endpoint });
  }
}

export function removeSubscription(sessionId: string, endpoint: string): void {
  const existing = subscriptions.get(sessionId) || [];
  const filtered = existing.filter((s) => s.endpoint !== endpoint);
  subscriptions.set(sessionId, filtered);
  log.info('Push subscription removed', { sessionId, endpoint });
}

export async function notifyAgentIdle(sessionId: string): Promise<void> {
  if (!isInitialized) {
    log.warn('Web push not initialized, skipping notification');
    return;
  }

  const subs = subscriptions.get(sessionId) || [];

  const payload = JSON.stringify({
    title: 'Remote Agent',
    body: 'Agent is idle or done.',
    tag: 'agent-state',
  });

  for (const sub of subs) {
    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: sub.keys,
        },
        payload
      );
      log.info('Push notification sent', { sessionId, endpoint: sub.endpoint });
    } catch (err) {
      const error = err as Error & { statusCode?: number };
      log.error('Failed to send push notification', {
        endpoint: sub.endpoint,
        error: error.message,
        statusCode: error.statusCode,
      });

      if (error.statusCode === 410 || error.statusCode === 404) {
        removeSubscription(sessionId, sub.endpoint);
      }
    }
  }
}
