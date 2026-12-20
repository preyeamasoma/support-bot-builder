export async function fetchWidgetConfig(apiBase, botId) {
  const res = await fetch(`${apiBase}/api/widget/${encodeURIComponent(botId)}/config`);
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Failed to load widget (${res.status})`);
  }
  return res.json();
}

export async function fetchChatHistory(apiBase, botId, sessionId) {
  const url = `${apiBase}/api/chat/${encodeURIComponent(botId)}/history?sessionId=${encodeURIComponent(sessionId)}`;
  const res = await fetch(url);
  if (!res.ok) return { messages: [] };
  return res.json();
}

export async function streamChatMessage({
  apiBase,
  botId,
  sessionId,
  message,
  onToken,
  onDone,
  onError,
}) {
  const res = await fetch(`${apiBase}/api/chat/${encodeURIComponent(botId)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId, message }),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `Request failed (${res.status})`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const frames = buffer.split('\n\n');
    buffer = frames.pop() || '';

    for (const frame of frames) {
      const line = frame
        .split('\n')
        .find((l) => l.startsWith('data:'));
      if (!line) continue;

      let event;
      try {
        event = JSON.parse(line.slice(5).trim());
      } catch {
        continue;
      }

      if (event.type === 'token' && event.text) {
        onToken?.(event.text);
      } else if (event.type === 'done') {
        onDone?.(event);
      } else if (event.type === 'error') {
        onError?.(new Error(event.error || 'Chat stream error'));
      }
    }
  }
}

export async function submitHumanLead({ apiBase, botId, sessionId, name, email, message }) {
  const res = await fetch(`${apiBase}/api/widget/${encodeURIComponent(botId)}/leads`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId, name, email, message }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Could not submit contact request (${res.status})`);
  }
  return data;
}
