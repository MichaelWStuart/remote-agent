import React, { useEffect, useState, useCallback } from 'react';
import { Header } from './Header';
import { HtmlTerminalView, setSnapshot, clearText } from '@/components/agent/HtmlTerminalView';
import { AgentControls } from '@/components/agent/AgentControls';
import { InputBar } from '@/components/agent/InputBar';
import { NotificationSetup } from '@/components/notifications/NotificationSetup';
import { wsClient } from '@/lib/wsClient';
import { startAgent, stopAgent, sendInput, type AgentStatus } from '@/lib/api';

export function Shell() {
  const [connected, setConnected] = useState(false);
  const [agentState, setAgentState] = useState<AgentStatus['state']>('idle');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    wsClient.connect();

    const checkConnection = setInterval(() => {
      setConnected(wsClient.isConnected());
    }, 1000);

    const unsubscribe = wsClient.onMessage((message) => {
      switch (message.type) {
        case 'agent_output':
          setSnapshot(message.text, message.isActive ?? false);
          break;

        case 'agent_status':
          setAgentState(message.data.state);
          break;
      }
    });

    return () => {
      clearInterval(checkConnection);
      unsubscribe();
      wsClient.disconnect();
    };
  }, []);

  const handleStart = useCallback(async () => {
    setLoading(true);
    clearText();
    try {
      await startAgent();
    } catch (err) {
      console.error('Failed to start agent:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleStop = useCallback(async () => {
    setLoading(true);
    try {
      await stopAgent();
    } catch (err) {
      console.error('Failed to stop agent:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleSend = useCallback(async (text: string) => {
    try {
      await sendInput(text);
    } catch (err) {
      console.error('Failed to send input:', err);
    }
  }, []);

  return (
    <div className="flex flex-col h-full">
      <Header connected={connected} agentState={agentState} />
      <NotificationSetup />
      <HtmlTerminalView />
      <AgentControls
        agentState={agentState}
        onStart={handleStart}
        onStop={handleStop}
        disabled={loading}
      />
      <InputBar
        onSend={handleSend}
        disabled={agentState !== 'running'}
      />
    </div>
  );
}
