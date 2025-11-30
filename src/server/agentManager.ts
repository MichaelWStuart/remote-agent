import * as pty from 'node-pty';
import pkg from '@xterm/headless';
const { Terminal } = pkg;
import { AgentState, AgentStatus } from './types.js';
import { log } from './logging.js';

export interface AgentOutput {
  text: string;
  isActive: boolean; // true = still receiving output
}

type OutputCallback = (output: AgentOutput) => void;
type ExitCallback = (status: AgentStatus) => void;

let agentProcess: pty.IPty | null = null;
let agentState: AgentState = 'idle';
let lastExitCode: number | null = null;
let lastError: string | null = null;
let startedAt: Date | undefined;
let stoppedAt: Date | undefined;

const outputCallbacks: Set<OutputCallback> = new Set();
const exitCallbacks: Set<ExitCallback> = new Set();

// Headless terminal for screen state
let headlessTerminal: InstanceType<typeof Terminal> | null = null;
const COLS = 80;
const ROWS = 50; // Taller to capture more content

// Activity tracking
let lastDataTime = 0;
let snapshotInterval: NodeJS.Timeout | null = null;
let lastSnapshot = '';

function getSnapshot(): string {
  if (!headlessTerminal) return '';

  const buffer = headlessTerminal.buffer.active;
  const lines: string[] = [];

  // Get all lines from scrollback + active
  const totalRows = buffer.length;
  for (let i = 0; i < totalRows; i++) {
    const line = buffer.getLine(i);
    if (line) {
      lines.push(line.translateToString(true));
    }
  }

  // Trim trailing empty lines
  while (lines.length > 0 && lines[lines.length - 1].trim() === '') {
    lines.pop();
  }

  return lines.join('\n');
}

function sendSnapshot(): void {
  const snapshot = getSnapshot();
  const now = Date.now();
  const isActive = (now - lastDataTime) < 500; // Active if data received in last 500ms

  // Only send if content changed or activity state changed
  if (snapshot !== lastSnapshot || isActive) {
    lastSnapshot = snapshot;
    outputCallbacks.forEach((cb) => cb({ text: snapshot, isActive }));
  }
}

export function initAgentManager(_agentName: string): void {
  log.info('Agent manager initialized');
}

export async function startAgent(): Promise<void> {
  if (agentProcess) {
    throw new Error('Agent is already running');
  }

  log.info('Starting Claude Code');
  agentState = 'starting';
  lastError = null;
  startedAt = new Date();
  stoppedAt = undefined;
  lastSnapshot = '';
  lastDataTime = Date.now();

  // Create headless terminal
  headlessTerminal = new Terminal({
    cols: COLS,
    rows: ROWS,
    scrollback: 5000,
    allowProposedApi: true,
  });

  try {
    agentProcess = pty.spawn('claude', ['--dangerously-skip-permissions'], {
      name: 'xterm-256color',
      cols: COLS,
      rows: ROWS,
      cwd: process.cwd(),
      env: process.env as { [key: string]: string },
    });

    agentState = 'running';

    agentProcess.onData((data: string) => {
      // Echo to local terminal
      process.stdout.write(data);

      // Feed to headless terminal
      headlessTerminal?.write(data);
      lastDataTime = Date.now();
    });

    // Send snapshots periodically
    snapshotInterval = setInterval(sendSnapshot, 150);

    agentProcess.onExit(({ exitCode }) => {
      log.info('Claude Code exited', { exitCode });
      lastExitCode = exitCode;
      agentState = 'idle';
      stoppedAt = new Date();
      agentProcess = null;

      if (snapshotInterval) {
        clearInterval(snapshotInterval);
        snapshotInterval = null;
      }

      // Send final snapshot
      sendSnapshot();

      headlessTerminal?.dispose();
      headlessTerminal = null;

      const status = getStatus();
      exitCallbacks.forEach((cb) => cb(status));
    });
  } catch (err) {
    const error = err as Error;
    log.error('Failed to start Claude Code', { error: error.message });
    lastError = error.message;
    agentState = 'error';
    stoppedAt = new Date();
    throw err;
  }
}

export async function stopAgent(): Promise<void> {
  if (!agentProcess) return;

  log.info('Stopping Claude Code');
  agentState = 'stopping';

  if (snapshotInterval) {
    clearInterval(snapshotInterval);
    snapshotInterval = null;
  }

  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      if (agentProcess) {
        agentProcess.kill('SIGKILL');
      }
    }, 5000);

    agentProcess!.onExit(() => {
      clearTimeout(timeout);
      resolve();
    });

    agentProcess!.kill('SIGINT');
  });
}

export function getStatus(): AgentStatus {
  return { state: agentState, lastExitCode, lastError, startedAt, stoppedAt };
}

export function sendInput(input: string): void {
  if (!agentProcess) {
    throw new Error('Agent is not running');
  }
  agentProcess.write(input);
  setTimeout(() => {
    if (agentProcess) {
      agentProcess.write('\r');
    }
  }, 50);
}

export function onOutput(callback: OutputCallback): () => void {
  outputCallbacks.add(callback);
  // Send current snapshot to new subscriber
  if (lastSnapshot) {
    callback({ text: lastSnapshot, isActive: (Date.now() - lastDataTime) < 500 });
  }
  return () => outputCallbacks.delete(callback);
}

export function onExit(callback: ExitCallback): () => void {
  exitCallbacks.add(callback);
  return () => exitCallbacks.delete(callback);
}

export function isRunning(): boolean {
  return agentProcess !== null;
}

export function resizePty(cols: number, rows: number): void {
  if (agentProcess) {
    agentProcess.resize(cols, rows);
  }
  if (headlessTerminal) {
    headlessTerminal.resize(cols, rows);
  }
}
