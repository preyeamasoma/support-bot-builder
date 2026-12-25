import { buildStyles } from './styles.js';
import {
  fetchChatHistory,
  fetchWidgetConfig,
  streamChatMessage,
  submitHumanLead,
} from './api.js';

function getOrCreateSessionId(botId) {
  const key = `sbb_session_${botId}`;
  try {
    let existing = window.localStorage.getItem(key);
    if (!existing) {
      existing =
        (typeof crypto !== 'undefined' && crypto.randomUUID)
          ? crypto.randomUUID()
          : `sbb-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(key, existing);
    }
    return existing;
  } catch {
    return `sbb-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

function getInitials(name = 'Support') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('') || 'SB';
}

export async function mountSupportWidget({
  botId,
  apiBase,
  container = null,
  inline = false,
  defaultOpen = false,
  configOverride = null,
}) {
  const host = document.createElement('div');
  host.className = 'support-bot-widget-host';
  const targetParent = container || document.body;
  targetParent.appendChild(host);

  const shadow = host.attachShadow({ mode: 'open' });

  let config = {
    botId,
    businessName: 'Customer Support',
    greetingMessage: 'Hi! How can I help you today?',
    brandColor: '#2563eb',
    logoUrl: '',
    quickReplies: [],
    ...(configOverride || {}),
  };

  try {
    const remoteConfig = await fetchWidgetConfig(apiBase, botId);
    config = { ...remoteConfig, ...(configOverride || {}) };
  } catch (err) {
    console.warn('[SupportBotWidget] Could not load remote config:', err.message);
  }

  const sessionId = getOrCreateSessionId(botId);

  const styleEl = document.createElement('style');
  styleEl.textContent = buildStyles(config.brandColor);
  shadow.appendChild(styleEl);

  const root = document.createElement('div');
  root.className = inline ? 'sbb-root sbb-inline' : 'sbb-root';
  shadow.appendChild(root);

  let isOpen = Boolean(defaultOpen);
  let isStreaming = false;
  let showHandoff = false;
  let messages = [];
  let activeAssistantBubble = null;

  // Build DOM skeleton
  const panel = document.createElement('div');
  panel.className = isOpen ? 'sbb-panel' : 'sbb-panel sbb-hidden';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', `${config.businessName} support chat`);

  const header = document.createElement('div');
  header.className = 'sbb-header';

  const headerLeft = document.createElement('div');
  headerLeft.className = 'sbb-header-left';

  const avatar = document.createElement('div');
  avatar.className = 'sbb-avatar';
  if (config.logoUrl) {
    const img = document.createElement('img');
    img.src = config.logoUrl;
    img.alt = config.businessName;
    avatar.appendChild(img);
  } else {
    avatar.textContent = getInitials(config.businessName);
  }

  const titleWrap = document.createElement('div');
  titleWrap.style.minWidth = '0';
  const titleEl = document.createElement('div');
  titleEl.className = 'sbb-title';
  titleEl.textContent = config.businessName;
  const subEl = document.createElement('div');
  subEl.className = 'sbb-subtitle';
  subEl.innerHTML = '<span class="sbb-dot"></span><span>AI Support Assistant</span>';
  titleWrap.append(titleEl, subEl);
  headerLeft.append(avatar, titleWrap);

  const headerActions = document.createElement('div');
  headerActions.className = 'sbb-header-actions';
  const humanBtn = document.createElement('button');
  humanBtn.type = 'button';
  humanBtn.className = 'sbb-human-btn';
  humanBtn.textContent = 'Talk to a human';
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'sbb-icon-btn';
  closeBtn.setAttribute('aria-label', 'Close chat');
  closeBtn.textContent = '×';
  headerActions.append(humanBtn, closeBtn);
  header.append(headerLeft, headerActions);

  const messagesEl = document.createElement('div');
  messagesEl.className = 'sbb-messages';
  messagesEl.setAttribute('aria-live', 'polite');

  const quickRepliesEl = document.createElement('div');
  quickRepliesEl.className = 'sbb-quick-replies sbb-hidden';

  const formEl = document.createElement('form');
  formEl.className = 'sbb-form';
  const inputEl = document.createElement('input');
  inputEl.type = 'text';
  inputEl.className = 'sbb-input';
  inputEl.placeholder = 'Ask a question...';
  inputEl.maxLength = 1500;
  const sendBtn = document.createElement('button');
  sendBtn.type = 'submit';
  sendBtn.className = 'sbb-send';
  sendBtn.textContent = 'Send';
  formEl.append(inputEl, sendBtn);

  // Human handoff view
  const handoffEl = document.createElement('div');
  handoffEl.className = 'sbb-handoff-view sbb-hidden';
  handoffEl.innerHTML = `
    <h3>Talk to our team</h3>
    <p data-el="intro"></p>
    <div class="sbb-error sbb-hidden" data-el="err"></div>
    <div class="sbb-success sbb-hidden" data-el="ok">Thanks! Your message has been sent to our team. We'll follow up soon.</div>
    <form data-el="leadForm" style="display:flex;flex-direction:column;gap:10px;">
      <div class="sbb-field">
        <label>Your name</label>
        <input class="sbb-input" name="name" required maxlength="120" placeholder="Jane Doe" />
      </div>
      <div class="sbb-field">
        <label>Email address</label>
        <input class="sbb-input" name="email" type="email" required maxlength="180" placeholder="jane@example.com" />
      </div>
      <div class="sbb-field">
        <label>How can we help?</label>
        <textarea class="sbb-textarea" name="message" maxlength="1500" placeholder="Share a quick detail..."></textarea>
      </div>
      <div class="sbb-btn-row">
        <button type="submit" class="sbb-send" style="padding:9px 14px;">Request follow-up</button>
        <button type="button" class="sbb-secondary-btn" data-el="back">Back to chat</button>
      </div>
    </form>
  `;
  handoffEl.querySelector('[data-el="intro"]').textContent =
    `Leave your contact info and a brief note. Someone from ${config.businessName} will reach out by email.`;

  panel.append(header, messagesEl, quickRepliesEl, formEl, handoffEl);

  const launcher = document.createElement('button');
  launcher.type = 'button';
  launcher.className = 'sbb-launcher';
  launcher.setAttribute('aria-label', `Open ${config.businessName} support chat`);
  launcher.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2Zm-2 10H6v-2h12v2Zm0-3H6V7h12v2Z"/></svg>`;

  root.append(panel, launcher);

  function renderQuickReplies() {
    quickRepliesEl.innerHTML = '';
    const hasUserMessage = messages.some((m) => m.role === 'user');
    const chips = Array.isArray(config.quickReplies) ? config.quickReplies.filter(Boolean) : [];
    if (showHandoff || hasUserMessage || chips.length === 0) {
      quickRepliesEl.classList.add('sbb-hidden');
      return;
    }
    quickRepliesEl.classList.remove('sbb-hidden');
    for (const label of chips) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sbb-chip';
      btn.textContent = label;
      btn.addEventListener('click', () => {
        if (!isStreaming) handleSend(label);
      });
      quickRepliesEl.appendChild(btn);
    }
  }

  function renderMessages() {
    messagesEl.innerHTML = '';
    activeAssistantBubble = null;

    // Always display greeting at top of thread
    const greetRow = document.createElement('div');
    greetRow.className = 'sbb-msg-row assistant';
    const greetBubble = document.createElement('div');
    greetBubble.className = 'sbb-bubble';
    greetBubble.textContent = config.greetingMessage;
    greetRow.appendChild(greetBubble);
    messagesEl.appendChild(greetRow);

    for (const msg of messages) {
      const row = document.createElement('div');
      row.className = `sbb-msg-row ${msg.role}`;
      const bubble = document.createElement('div');
      bubble.className = 'sbb-bubble';

      if (msg.pending && !msg.content) {
        bubble.innerHTML = '<span class="sbb-typing"><span></span><span></span><span></span></span>';
      } else {
        bubble.textContent = msg.content;
      }
      row.appendChild(bubble);
      if (msg.role === 'assistant') {
        activeAssistantBubble = bubble;
      }

      if (msg.unanswered) {
        const cta = document.createElement('button');
        cta.type = 'button';
        cta.className = 'sbb-handoff-inline';
        cta.textContent = 'Talk to a human →';
        cta.addEventListener('click', () => setHandoffMode(true));
        row.appendChild(cta);
      }

      messagesEl.appendChild(row);
    }

    messagesEl.scrollTop = messagesEl.scrollHeight;
    renderQuickReplies();
  }

  // Streaming fast path: update only the last assistant bubble instead of
  // rebuilding the entire message list on every token.
  function updateActiveAssistantBubble(msg) {
    if (!activeAssistantBubble) {
      renderMessages();
      return;
    }
    activeAssistantBubble.textContent = msg.content;
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function setHandoffMode(next) {
    showHandoff = next;
    if (showHandoff) {
      messagesEl.classList.add('sbb-hidden');
      quickRepliesEl.classList.add('sbb-hidden');
      formEl.classList.add('sbb-hidden');
      handoffEl.classList.remove('sbb-hidden');
    } else {
      handoffEl.classList.add('sbb-hidden');
      messagesEl.classList.remove('sbb-hidden');
      formEl.classList.remove('sbb-hidden');
      renderQuickReplies();
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }
  }

  function toggleOpen(forceState) {
    isOpen = typeof forceState === 'boolean' ? forceState : !isOpen;
    panel.classList.toggle('sbb-hidden', !isOpen);
    if (isOpen) {
      messagesEl.scrollTop = messagesEl.scrollHeight;
      if (!showHandoff) inputEl.focus();
    }
  }

  function handleDocumentKeydown(e) {
    if (e.key === 'Escape' && isOpen) {
      e.preventDefault();
      toggleOpen(false);
      launcher.focus();
    }
  }

  launcher.addEventListener('click', () => toggleOpen());
  closeBtn.addEventListener('click', () => toggleOpen(false));
  humanBtn.addEventListener('click', () => setHandoffMode(!showHandoff));
  document.addEventListener('keydown', handleDocumentKeydown);

  const leadForm = handoffEl.querySelector('[data-el="leadForm"]');
  const leadErr = handoffEl.querySelector('[data-el="err"]');
  const leadOk = handoffEl.querySelector('[data-el="ok"]');
  const leadBack = handoffEl.querySelector('[data-el="back"]');

  leadBack.addEventListener('click', () => setHandoffMode(false));

  leadForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    leadErr.classList.add('sbb-hidden');
    leadOk.classList.add('sbb-hidden');

    const fd = new FormData(leadForm);
    const submitBtn = leadForm.querySelector('button[type="submit"]');
    submitBtn.disabled = true;

    try {
      await submitHumanLead({
        apiBase,
        botId,
        sessionId,
        name: String(fd.get('name') || ''),
        email: String(fd.get('email') || ''),
        message: String(fd.get('message') || ''),
      });
      leadForm.reset();
      leadOk.classList.remove('sbb-hidden');
    } catch (err) {
      leadErr.textContent = err.message;
      leadErr.classList.remove('sbb-hidden');
    } finally {
      submitBtn.disabled = false;
    }
  });

  async function handleSend(text) {
    const trimmed = text.trim();
    if (!trimmed || isStreaming) return;

    isStreaming = true;
    sendBtn.disabled = true;
    inputEl.value = '';

    messages.push({ role: 'user', content: trimmed });
    const assistantMsg = { role: 'assistant', content: '', pending: true, unanswered: false };
    messages.push(assistantMsg);
    renderMessages();

    try {
      await streamChatMessage({
        apiBase,
        botId,
        sessionId,
        message: trimmed,
        onToken(chunk) {
          assistantMsg.pending = false;
          assistantMsg.content += chunk;
          updateActiveAssistantBubble(assistantMsg);
        },
        onDone(meta) {
          assistantMsg.pending = false;
          assistantMsg.unanswered = Boolean(meta?.unanswered);
          renderMessages();
          if (meta?.showLeadForm) {
            setHandoffMode(true);
          }
        },
        onError(err) {
          assistantMsg.pending = false;
          assistantMsg.content = err.message || 'Sorry, something went wrong.';
          renderMessages();
        },
      });
    } catch (err) {
      assistantMsg.pending = false;
      assistantMsg.content = err.message || 'Unable to reach support right now.';
      renderMessages();
    } finally {
      isStreaming = false;
      sendBtn.disabled = false;
      inputEl.focus();
    }
  }

  formEl.addEventListener('submit', (e) => {
    e.preventDefault();
    handleSend(inputEl.value);
  });

  // Restore visitor conversation history if available
  try {
    const history = await fetchChatHistory(apiBase, botId, sessionId);
    if (Array.isArray(history.messages) && history.messages.length > 0) {
      messages = history.messages.map((m) => ({
        role: m.role,
        content: m.content,
        unanswered: m.role === 'assistant' && Boolean(m.unanswered),
      }));
    }
  } catch {
    // Ignore restore failure and show greeting
  }

  renderMessages();

  return {
    destroy() {
      document.removeEventListener('keydown', handleDocumentKeydown);
      host.remove();
    },
    open() {
      toggleOpen(true);
    },
    close() {
      toggleOpen(false);
    },
  };
}
