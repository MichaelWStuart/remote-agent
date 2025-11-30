import { createHmac, randomUUID, randomBytes } from 'crypto';
import type { FastifyRequest, FastifyReply } from 'fastify';
import { SessionData, AppConfig } from './types.js';

let config: AppConfig;
let currentSession: SessionData | null = null;
let urlToken: string = '';

export function initAuth(appConfig: AppConfig): void {
  config = appConfig;
  currentSession = null;
  // Generate a random URL token (16 bytes = 32 hex chars)
  urlToken = randomBytes(16).toString('hex');
}

export function getUrlToken(): string {
  return urlToken;
}

function signToken(sessionId: string): string {
  const hmac = createHmac('sha256', config.sessionSecret);
  hmac.update(sessionId);
  const signature = hmac.digest('hex');
  return `${sessionId}.${signature}`;
}

function verifyToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [sessionId, signature] = parts;
  const hmac = createHmac('sha256', config.sessionSecret);
  hmac.update(sessionId);
  const expectedSignature = hmac.digest('hex');

  if (signature !== expectedSignature) return null;
  return sessionId;
}

export function createSession(userAgent?: string, ip?: string): SessionData {
  const session: SessionData = {
    id: randomUUID(),
    createdAt: new Date(),
    userAgent,
    ip,
  };
  currentSession = session;
  return session;
}

export function validateSessionToken(token: string | undefined): SessionData | null {
  if (!token) return null;
  const sessionId = verifyToken(token);
  if (!sessionId) return null;
  if (!currentSession || currentSession.id !== sessionId) return null;
  return currentSession;
}

export function getSessionToken(session: SessionData): string {
  return signToken(session.id);
}

export function isPaired(): boolean {
  return currentSession !== null;
}

export function validateUrlToken(token: string | undefined): boolean {
  return token === urlToken;
}

export function resetSession(): void {
  currentSession = null;
}

export async function requireAuth(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  const token = request.cookies?.session;
  const session = validateSessionToken(token);

  if (!session) {
    reply.status(401).send({ error: 'Unauthorized' });
    return;
  }

  (request as FastifyRequest & { session: SessionData }).session = session;
}

export function requireWsAuth(request: FastifyRequest): SessionData | null {
  const token = request.cookies?.session;
  return validateSessionToken(token);
}
