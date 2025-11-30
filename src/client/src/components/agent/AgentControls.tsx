import React from 'react';
import { Button } from '@/components/ui/Button';
import type { AgentStatus } from '@/lib/api';

interface AgentControlsProps {
  agentState: AgentStatus['state'];
  onStart: () => void;
  onStop: () => void;
  disabled?: boolean;
}

export function AgentControls({
  agentState,
  onStart,
  onStop,
  disabled = false,
}: AgentControlsProps) {
  const canStart = agentState === 'idle' || agentState === 'error';
  const canStop = agentState === 'running' || agentState === 'starting';

  return (
    <div className="flex gap-2 p-2">
      <Button
        onClick={onStart}
        disabled={!canStart || disabled}
        className="flex-1"
      >
        Start Agent
      </Button>
      <Button
        onClick={onStop}
        disabled={!canStop || disabled}
        variant="destructive"
        className="flex-1"
      >
        Stop Agent
      </Button>
    </div>
  );
}
