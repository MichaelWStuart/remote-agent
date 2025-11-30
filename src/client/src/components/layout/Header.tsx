import React from 'react';
import { cn } from '@/lib/cn';
import type { AgentStatus } from '@/lib/api';

interface HeaderProps {
  connected: boolean;
  agentState: AgentStatus['state'];
}

const stateLabels: Record<AgentStatus['state'], string> = {
  idle: 'Idle',
  starting: 'Starting...',
  running: 'Running',
  stopping: 'Stopping...',
  error: 'Error',
};

const stateColors: Record<AgentStatus['state'], string> = {
  idle: 'bg-gray-500',
  starting: 'bg-yellow-500',
  running: 'bg-green-500',
  stopping: 'bg-yellow-500',
  error: 'bg-red-500',
};

export function Header({ connected, agentState }: HeaderProps) {
  return (
    <header className="flex items-center justify-between px-4 py-3 border-b border-border bg-card">
      <h1 className="text-lg font-semibold">Remote Agent</h1>
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <div
            className={cn(
              'w-2 h-2 rounded-full',
              connected ? 'bg-green-500' : 'bg-gray-500'
            )}
          />
          <span className="text-sm text-muted-foreground">
            {connected ? 'Connected' : 'Disconnected'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div className={cn('w-2 h-2 rounded-full', stateColors[agentState])} />
          <span className="text-sm text-muted-foreground">
            {stateLabels[agentState]}
          </span>
        </div>
      </div>
    </header>
  );
}
