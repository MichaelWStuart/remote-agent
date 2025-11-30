import { spawn, ChildProcess } from 'child_process';
import { log } from './logging.js';

export interface TunnelHandle {
  url: string;
  stop(): Promise<void>;
}

export async function startTunnel(port: number): Promise<TunnelHandle> {
  return new Promise((resolve, reject) => {
    log.info('Starting ngrok tunnel', { port });

    const authtoken = process.env.NGROK_AUTHTOKEN;
    if (!authtoken) {
      reject(new Error('NGROK_AUTHTOKEN not set in environment. Add it to your .env file.'));
      return;
    }

    const args = ['http', port.toString(), '--log=stdout', '--log-format=json', `--authtoken=${authtoken}`];
    const child: ChildProcess = spawn('ngrok', args, {
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let resolved = false;
    let tunnelUrl = '';

    const timeout = setTimeout(() => {
      if (!resolved) {
        child.kill();
        reject(new Error('Timeout waiting for ngrok tunnel URL'));
      }
    }, 30000);

    child.stdout?.on('data', (data: Buffer) => {
      const lines = data.toString().split('\n').filter(Boolean);

      for (const line of lines) {
        try {
          const parsed = JSON.parse(line);

          if (parsed.url && parsed.url.startsWith('https://')) {
            tunnelUrl = parsed.url;
            log.info('Ngrok tunnel established', { url: tunnelUrl });

            if (!resolved) {
              resolved = true;
              clearTimeout(timeout);

              resolve({
                url: tunnelUrl,
                stop: async () => {
                  return new Promise((res) => {
                    child.once('exit', () => res());
                    child.kill('SIGTERM');
                    setTimeout(() => {
                      if (!child.killed) {
                        child.kill('SIGKILL');
                      }
                      res();
                    }, 3000);
                  });
                },
              });
            }
          }
        } catch {
          // Not JSON, might be regular log output
          if (line.includes('https://') && line.includes('.ngrok')) {
            const match = line.match(/https:\/\/[^\s]+\.ngrok[^\s]*/);
            if (match && !resolved) {
              tunnelUrl = match[0];
              resolved = true;
              clearTimeout(timeout);
              log.info('Ngrok tunnel established', { url: tunnelUrl });

              resolve({
                url: tunnelUrl,
                stop: async () => {
                  return new Promise((res) => {
                    child.once('exit', () => res());
                    child.kill('SIGTERM');
                    setTimeout(() => {
                      if (!child.killed) {
                        child.kill('SIGKILL');
                      }
                      res();
                    }, 3000);
                  });
                },
              });
            }
          }
        }
      }
    });

    child.stderr?.on('data', (data: Buffer) => {
      const msg = data.toString();
      log.debug('Ngrok stderr', { message: msg });
    });

    child.on('error', (err) => {
      clearTimeout(timeout);
      log.error('Ngrok process error', { error: err.message });
      if (!resolved) {
        reject(err);
      }
    });

    child.on('exit', (code) => {
      clearTimeout(timeout);
      if (!resolved) {
        reject(new Error(`Ngrok exited with code ${code}`));
      }
    });
  });
}
