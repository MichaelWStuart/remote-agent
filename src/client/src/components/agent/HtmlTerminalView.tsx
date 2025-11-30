import { useEffect, useRef, useState } from 'react';

interface TerminalState {
  content: string;
  isActive: boolean;
}

let state: TerminalState = { content: '', isActive: false };
let updateCallback: (() => void) | null = null;

export function HtmlTerminalView() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [, forceUpdate] = useState({});

  useEffect(() => {
    updateCallback = () => forceUpdate({});
    return () => {
      updateCallback = null;
    };
  }, []);

  // Auto-scroll to bottom when content changes
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [state.content]);

  return (
    <div
      ref={containerRef}
      className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden relative"
      style={{
        backgroundColor: '#0d1117',
        WebkitOverflowScrolling: 'touch',
      }}
    >
      {/* Loading indicator */}
      {state.isActive && (
        <div className="absolute top-2 right-2 flex items-center gap-2 bg-gray-800/80 px-2 py-1 rounded text-xs">
          <div className="w-2 h-2 bg-yellow-400 rounded-full animate-pulse" />
          <span className="text-gray-300">Working...</span>
        </div>
      )}

      <pre
        className="text-gray-200 text-sm m-0 p-3 whitespace-pre-wrap break-words select-text"
        style={{
          fontFamily: 'Menlo, Monaco, "Courier New", monospace',
          lineHeight: '1.4',
          minHeight: '100%',
        }}
      >
        {state.content || 'Waiting for agent...'}
      </pre>
    </div>
  );
}

export function setSnapshot(text: string, isActive: boolean): void {
  state = { content: text, isActive };
  updateCallback?.();
}

// Backwards compat
export function appendText(text: string): void {
  setSnapshot(text, state.isActive);
}

export function clearText(): void {
  state = { content: '', isActive: false };
  updateCallback?.();
}
