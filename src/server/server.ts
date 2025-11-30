import Fastify, { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import fastifyCookie from '@fastify/cookie';
import fastifyCors from '@fastify/cors';
import fastifyMultipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import fastifyWebsocket from '@fastify/websocket';
import { WebSocket } from 'ws';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

import { AppConfig, SessionData, PushSubscription } from './types.js';
import { log } from './logging.js';
import {
  initAuth,
  requireAuth,
  requireWsAuth,
  isPaired,
  createSession,
  getSessionToken,
  getUrlToken,
  validateUrlToken,
} from './auth.js';
import {
  initAgentManager,
  startAgent,
  stopAgent,
  getStatus,
  sendInput,
  onOutput,
  onExit,
} from './agentManager.js';
import { handleUpload } from './uploads.js';
import { NoopSTTProvider } from './stt/noopSttProvider.js';
import { STTProvider, STTSession } from './stt/sttProvider.js';
import {
  initWebPush,
  addSubscription,
  notifyAgentIdle,
  getVapidPublicKey,
} from './notifications/webpush.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

interface AuthenticatedRequest extends FastifyRequest {
  session: SessionData;
}

const connectedClients = new Set<WebSocket>();
const voiceSessions = new Map<string, STTSession>();

let sttProvider: STTProvider;

function broadcastToClients(message: object): void {
  const data = JSON.stringify(message);
  for (const client of connectedClients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(data);
    }
  }
}

export async function startServer(config: AppConfig): Promise<{ close(): Promise<void> }> {
  const app: FastifyInstance = Fastify({ logger: false });

  // Initialize modules
  initAuth(config);
  initAgentManager(config.agentName);
  initWebPush(config);

  // Initialize STT provider
  switch (config.sttProvider) {
    case 'noop':
    default:
      sttProvider = new NoopSTTProvider();
  }

  // Register plugins
  await app.register(fastifyCookie, {
    secret: config.sessionSecret,
    parseOptions: {},
  });

  await app.register(fastifyCors, {
    origin: true,
    credentials: true,
  });

  await app.register(fastifyMultipart, {
    limits: {
      fileSize: 50 * 1024 * 1024, // 50MB
    },
  });

  await app.register(fastifyWebsocket);

  // Serve static files in production
  const clientDistPath = join(__dirname, '../../dist/client');
  try {
    await app.register(fastifyStatic, {
      root: clientDistPath,
      prefix: '/',
    });
  } catch {
    log.debug('Static files not available, running in dev mode');
  }

  // Subscribe to agent events
  onOutput((output) => {
    broadcastToClients({
      type: 'agent_output',
      text: output.text,
      isActive: output.isActive,
    });
  });

  onExit((status) => {
    broadcastToClients({ type: 'agent_status', data: status });
    // Send push notification when agent becomes idle
    for (const client of connectedClients) {
      const session = (client as WebSocket & { session?: SessionData }).session;
      if (session) {
        notifyAgentIdle(session.id);
      }
    }
  });

  // Routes

  // Auto-auth via URL token: /?token=xxx
  app.get('/api/auth', async (request: FastifyRequest, reply: FastifyReply) => {
    const query = request.query as { token?: string };

    if (!validateUrlToken(query.token)) {
      return reply.status(401).send({ error: 'Invalid token' });
    }

    // Create session and set cookie
    const session = createSession(
      request.headers['user-agent'],
      request.ip
    );

    const sessionToken = getSessionToken(session);

    reply.setCookie('session', sessionToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/',
      maxAge: 60 * 60 * 24, // 24 hours
    });

    return { success: true };
  });

  // Public routes
  app.get('/api/pairing', async () => {
    return { paired: isPaired() };
  });

  app.get('/api/vapid-public-key', async () => {
    return { publicKey: getVapidPublicKey() };
  });

  // Protected routes
  app.get('/api/status', { preHandler: requireAuth }, async (request) => {
    const status = getStatus();
    return {
      paired: true,
      agent: {
        state: status.state,
        lastExitCode: status.lastExitCode,
        lastError: status.lastError,
      },
    };
  });

  app.post('/api/agent/start', { preHandler: requireAuth }, async (request, reply) => {
    try {
      await startAgent();
      const status = getStatus();
      broadcastToClients({ type: 'agent_status', data: status });
      return { success: true, status };
    } catch (err) {
      const error = err as Error;
      return reply.status(500).send({ error: error.message });
    }
  });

  app.post('/api/agent/stop', { preHandler: requireAuth }, async (request, reply) => {
    try {
      await stopAgent();
      const status = getStatus();
      broadcastToClients({ type: 'agent_status', data: status });
      return { success: true, status };
    } catch (err) {
      const error = err as Error;
      return reply.status(500).send({ error: error.message });
    }
  });

  app.post('/api/agent/input', { preHandler: requireAuth }, async (request, reply) => {
    const body = request.body as { text?: string };

    if (!body.text) {
      return reply.status(400).send({ error: 'Missing text' });
    }

    try {
      sendInput(body.text);
      return { success: true };
    } catch (err) {
      const error = err as Error;
      return reply.status(500).send({ error: error.message });
    }
  });

  app.post('/api/upload', { preHandler: requireAuth }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const files = request.files();
      const session = (request as AuthenticatedRequest).session;
      const uploadedFiles = await handleUpload(files, session);

      return {
        files: uploadedFiles.map((f) => ({
          id: f.id,
          originalName: f.originalName,
          mimeType: f.mimeType,
          size: f.size,
        })),
      };
    } catch (err) {
      const error = err as Error;
      return reply.status(500).send({ error: error.message });
    }
  });

  app.post('/api/voice/start', { preHandler: requireAuth }, async () => {
    const session = await sttProvider.startSession();
    const voiceSessionId = crypto.randomUUID();
    voiceSessions.set(voiceSessionId, session);
    return { voiceSessionId };
  });

  app.post('/api/voice/chunk', { preHandler: requireAuth }, async (request: FastifyRequest, reply: FastifyReply) => {
    const body = request.body as { voiceSessionId?: string; data?: string };

    if (!body.voiceSessionId || !body.data) {
      return reply.status(400).send({ error: 'Missing voiceSessionId or data' });
    }

    const session = voiceSessions.get(body.voiceSessionId);
    if (!session) {
      return reply.status(404).send({ error: 'Voice session not found' });
    }

    const chunk = Buffer.from(body.data, 'base64');
    session.pushAudioChunk(chunk);
    return { success: true };
  });

  app.post('/api/voice/end', { preHandler: requireAuth }, async (request: FastifyRequest, reply: FastifyReply) => {
    const body = request.body as { voiceSessionId?: string };

    if (!body.voiceSessionId) {
      return reply.status(400).send({ error: 'Missing voiceSessionId' });
    }

    const session = voiceSessions.get(body.voiceSessionId);
    if (!session) {
      return reply.status(404).send({ error: 'Voice session not found' });
    }

    const text = await session.end();
    voiceSessions.delete(body.voiceSessionId);

    // Send transcribed text to agent
    try {
      sendInput(text);
    } catch {
      // Agent might not be running
    }

    return { text };
  });

  app.post('/api/notifications/register', { preHandler: requireAuth }, async (request: FastifyRequest) => {
    const session = (request as AuthenticatedRequest).session;
    const sub = request.body as PushSubscription;
    addSubscription(session.id, sub);
    return { success: true };
  });

  // WebSocket endpoint
  app.register(async function (fastify) {
    fastify.get('/ws', { websocket: true }, (socket, request) => {
      const session = requireWsAuth(request);

      if (!session) {
        socket.close(4001, 'Unauthorized');
        return;
      }

      log.info('WebSocket client connected', { sessionId: session.id });
      (socket as WebSocket & { session: SessionData }).session = session;
      connectedClients.add(socket);

      // Send current status on connect
      const status = getStatus();
      socket.send(JSON.stringify({ type: 'agent_status', data: status }));

      socket.on('message', (data: Buffer | ArrayBuffer | Buffer[]) => {
        try {
          const message = JSON.parse(data.toString());

          switch (message.type) {
            case 'input':
              if (message.data) {
                sendInput(message.data);
              }
              break;

            case 'voice_chunk':
              if (message.voiceSessionId && message.data) {
                const voiceSession = voiceSessions.get(message.voiceSessionId);
                if (voiceSession) {
                  const chunk = Buffer.from(message.data, 'base64');
                  voiceSession.pushAudioChunk(chunk);
                }
              }
              break;

          }
        } catch (err) {
          log.error('Failed to parse WebSocket message', { error: (err as Error).message });
        }
      });

      socket.on('close', () => {
        log.info('WebSocket client disconnected', { sessionId: session.id });
        connectedClients.delete(socket);
      });
    });
  });

  // Fallback route for SPA
  app.setNotFoundHandler(async (request, reply) => {
    if (request.url.startsWith('/api/') || request.url === '/ws') {
      return reply.status(404).send({ error: 'Not found' });
    }
    // Serve index.html for SPA routes
    return reply.sendFile('index.html');
  });

  // Start server
  await app.listen({ port: config.port, host: '0.0.0.0' });

  return {
    async close() {
      for (const client of connectedClients) {
        client.close();
      }
      connectedClients.clear();
      await app.close();
    },
  };
}
