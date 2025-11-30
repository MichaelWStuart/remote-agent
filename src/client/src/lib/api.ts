export interface AgentStatus {
  state: 'idle' | 'starting' | 'running' | 'stopping' | 'error';
  lastExitCode?: number | null;
  lastError?: string | null;
}

export interface StatusResponse {
  paired: boolean;
  agent: AgentStatus;
}

export interface UploadedFileInfo {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
}

async function fetchWithError<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...options,
    credentials: 'include',
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(error.error || `HTTP ${response.status}`);
  }

  return response.json();
}

export async function checkPairing(): Promise<{ paired: boolean }> {
  return fetchWithError('/api/pairing');
}

export async function pair(pairingCode: string): Promise<void> {
  await fetchWithError('/api/pair', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pairingCode }),
  });
}

export async function getStatus(): Promise<StatusResponse> {
  return fetchWithError('/api/status');
}

export async function startAgent(): Promise<void> {
  await fetchWithError('/api/agent/start', { method: 'POST' });
}

export async function stopAgent(): Promise<void> {
  await fetchWithError('/api/agent/stop', { method: 'POST' });
}

export async function sendInput(text: string): Promise<void> {
  await fetchWithError('/api/agent/input', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
}

export async function uploadFiles(files: FileList | File[]): Promise<UploadedFileInfo[]> {
  const formData = new FormData();
  const fileArray = Array.from(files);

  for (const file of fileArray) {
    formData.append('files', file);
  }

  const response = await fetchWithError<{ files: UploadedFileInfo[] }>('/api/upload', {
    method: 'POST',
    body: formData,
  });

  return response.files;
}

export async function getVapidPublicKey(): Promise<string | null> {
  const response = await fetchWithError<{ publicKey?: string }>('/api/vapid-public-key');
  return response.publicKey || null;
}

export async function registerPushSubscription(subscription: PushSubscription): Promise<void> {
  await fetchWithError('/api/notifications/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(subscription.toJSON()),
  });
}

export async function startVoiceSession(): Promise<string> {
  const response = await fetchWithError<{ voiceSessionId: string }>('/api/voice/start', {
    method: 'POST',
  });
  return response.voiceSessionId;
}

export async function sendVoiceChunk(voiceSessionId: string, data: string): Promise<void> {
  await fetchWithError('/api/voice/chunk', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ voiceSessionId, data }),
  });
}

export async function endVoiceSession(voiceSessionId: string): Promise<string> {
  const response = await fetchWithError<{ text: string }>('/api/voice/end', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ voiceSessionId }),
  });
  return response.text;
}
