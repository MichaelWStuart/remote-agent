#!/usr/bin/env node
import { Command } from 'commander';
import { loadConfig } from './config.js';
import { log } from './logging.js';
import { startServer } from './server.js';
import { startTunnel, TunnelHandle } from './tunnel.js';
import { getUrlToken } from './auth.js';

const program = new Command();

program
  .name('remote-agent')
  .description('Control a local terminal-based LLM agent from your phone')
  .version('1.0.0')
  .option('-a, --agent <name>', 'Agent name (claude, echo, or custom)', 'claude')
  .option('-p, --port <number>', 'Port to listen on', '4123')
  .option('--ngrok', 'Enable ngrok tunnel', true)
  .option('--no-ngrok', 'Disable ngrok tunnel')
  .option('--stt-provider <name>', 'STT provider (noop, deepgram, openai)', 'noop')
  .option('-v, --verbose', 'Show verbose output')
  .action(async (options) => {
    if (options.verbose) {
      log.setLevel('debug');
    } else {
      log.setLevel('error'); // Only show errors
    }

    const config = loadConfig({
      port: parseInt(options.port, 10),
      agentName: options.agent,
      useNgrok: options.ngrok,
      sttProvider: options.sttProvider,
    });

    let tunnel: TunnelHandle | null = null;
    let server: { close(): Promise<void> } | null = null;

    // Graceful shutdown
    const shutdown = async (signal: string) => {
      console.log('\nShutting down...');

      if (server) {
        await server.close();
      }

      if (tunnel) {
        await tunnel.stop();
      }

      process.exit(0);
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));

    try {
      // Start the server
      server = await startServer(config);

      const token = getUrlToken();

      // Start ngrok tunnel if enabled
      if (config.useNgrok) {
        try {
          tunnel = await startTunnel(config.port);
          // Clean output: just the URL with token
          console.log(`${tunnel.url}/?token=${token}`);
        } catch (err) {
          console.error('ngrok failed:', (err as Error).message);
          console.log(`http://localhost:${config.port}/?token=${token}`);
        }
      } else {
        console.log(`http://localhost:${config.port}/?token=${token}`);
      }
    } catch (err) {
      console.error('Failed to start:', (err as Error).message);
      process.exit(1);
    }
  });

program.parse();
