import React, { useEffect, useState } from 'react';
import { Shell } from '@/components/layout/Shell';

type AppState = 'loading' | 'error' | 'ready';

function App() {
  const [state, setState] = useState<AppState>('loading');
  const [error, setError] = useState<string>('');

  useEffect(() => {
    const authenticate = async () => {
      // Check if we have a token in the URL
      const params = new URLSearchParams(window.location.search);
      const token = params.get('token');

      if (token) {
        try {
          const response = await fetch(`/api/auth?token=${token}`, {
            credentials: 'include',
          });

          if (response.ok) {
            // Remove token from URL for cleanliness
            window.history.replaceState({}, '', '/');
            setState('ready');
            return;
          }
        } catch {
          // Auth failed, fall through
        }
      }

      // Check if we already have a valid session
      try {
        const response = await fetch('/api/status', {
          credentials: 'include',
        });

        if (response.ok) {
          setState('ready');
          return;
        }
      } catch {
        // No session
      }

      setError('Invalid or missing token. Get the URL from the server.');
      setState('error');
    };

    authenticate();
  }, []);

  if (state === 'loading') {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-muted-foreground">Connecting...</div>
      </div>
    );
  }

  if (state === 'error') {
    return (
      <div className="flex items-center justify-center h-full p-4">
        <div className="text-center">
          <div className="text-destructive mb-2">Access Denied</div>
          <div className="text-muted-foreground text-sm">{error}</div>
        </div>
      </div>
    );
  }

  return <Shell />;
}

export default App;
