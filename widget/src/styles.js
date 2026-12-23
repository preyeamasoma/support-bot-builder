export function buildStyles(brandColor = '#2563eb') {
  return `
    :host {
      all: initial;
      --sbb-brand: ${brandColor};
      --sbb-bg: #ffffff;
      --sbb-surface: #f8fafc;
      --sbb-border: #e2e8f0;
      --sbb-text: #0f172a;
      --sbb-muted: #64748b;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, Helvetica, Arial, sans-serif;
      font-size: 14px;
      line-height: 1.45;
      color: var(--sbb-text);
    }

    *, *::before, *::after {
      box-sizing: border-box;
    }

    .sbb-root {
      position: fixed;
      right: 20px;
      bottom: 20px;
      z-index: 2147483640;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 12px;
    }

    .sbb-root.sbb-inline {
      position: relative;
      right: auto;
      bottom: auto;
      z-index: 1;
      width: 100%;
      align-items: flex-end;
    }

    .sbb-launcher {
      width: 58px;
      height: 58px;
      border-radius: 9999px;
      border: none;
      background: var(--sbb-brand);
      color: #ffffff;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 12px 28px rgba(15, 23, 42, 0.24);
      transition: transform 0.16s ease, box-shadow 0.16s ease;
      padding: 0;
    }

    .sbb-launcher:hover {
      transform: translateY(-2px) scale(1.03);
      box-shadow: 0 16px 34px rgba(15, 23, 42, 0.28);
    }

    .sbb-launcher svg {
      width: 26px;
      height: 26px;
      fill: currentColor;
    }

    .sbb-panel {
      width: 376px;
      max-width: calc(100vw - 24px);
      height: 540px;
      max-height: calc(100vh - 104px);
      background: var(--sbb-bg);
      border: 1px solid var(--sbb-border);
      border-radius: 16px;
      box-shadow: 0 20px 50px rgba(15, 23, 42, 0.2);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      animation: sbb-pop 0.18s ease-out;
    }

    .sbb-inline .sbb-panel {
      width: 100%;
      max-width: 380px;
      height: 500px;
      max-height: 500px;
    }

    @keyframes sbb-pop {
      from { opacity: 0; transform: translateY(10px) scale(0.98); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }

    .sbb-hidden {
      display: none !important;
    }

    .sbb-header {
      background: var(--sbb-brand);
      color: #ffffff;
      padding: 14px 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-shrink: 0;
    }

    .sbb-header-left {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }

    .sbb-avatar {
      width: 34px;
      height: 34px;
      border-radius: 9999px;
      background: rgba(255, 255, 255, 0.2);
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-size: 14px;
      flex-shrink: 0;
      overflow: hidden;
    }

    .sbb-avatar img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .sbb-title {
      font-weight: 600;
      font-size: 15px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .sbb-subtitle {
      font-size: 11px;
      opacity: 0.9;
      display: flex;
      align-items: center;
      gap: 5px;
    }

    .sbb-dot {
      width: 7px;
      height: 7px;
      border-radius: 9999px;
      background: #4ade80;
      display: inline-block;
    }

    .sbb-header-actions {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
    }

    .sbb-human-btn {
      background: rgba(255, 255, 255, 0.18);
      color: #ffffff;
      border: 1px solid rgba(255, 255, 255, 0.28);
      border-radius: 9999px;
      padding: 4px 10px;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
    }

    .sbb-human-btn:hover {
      background: rgba(255, 255, 255, 0.28);
    }

    .sbb-icon-btn {
      background: transparent;
      border: none;
      color: #ffffff;
      cursor: pointer;
      width: 28px;
      height: 28px;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 18px;
      line-height: 1;
    }

    .sbb-icon-btn:hover {
      background: rgba(255, 255, 255, 0.16);
    }

    .sbb-messages {
      flex: 1;
      overflow-y: auto;
      padding: 14px;
      background: var(--sbb-surface);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .sbb-msg-row {
      display: flex;
      flex-direction: column;
      max-width: 85%;
      gap: 4px;
    }

    .sbb-msg-row.user {
      align-self: flex-end;
      align-items: flex-end;
    }

    .sbb-msg-row.assistant {
      align-self: flex-start;
      align-items: flex-start;
    }

    .sbb-bubble {
      padding: 10px 13px;
      border-radius: 14px;
      word-wrap: break-word;
      white-space: pre-wrap;
      font-size: 13.5px;
    }

    .sbb-msg-row.user .sbb-bubble {
      background: var(--sbb-brand);
      color: #ffffff;
      border-bottom-right-radius: 4px;
    }

    .sbb-msg-row.assistant .sbb-bubble {
      background: #ffffff;
      color: var(--sbb-text);
      border: 1px solid var(--sbb-border);
      border-bottom-left-radius: 4px;
    }

    .sbb-handoff-inline {
      margin-top: 2px;
      background: #ffffff;
      color: var(--sbb-brand);
      border: 1px solid var(--sbb-brand);
      border-radius: 9999px;
      padding: 4px 11px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }

    .sbb-handoff-inline:hover {
      background: var(--sbb-surface);
    }

    .sbb-quick-replies {
      padding: 8px 14px 4px;
      background: var(--sbb-surface);
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      border-top: 1px solid var(--sbb-border);
    }

    .sbb-chip {
      background: #ffffff;
      color: var(--sbb-text);
      border: 1px solid var(--sbb-border);
      border-radius: 9999px;
      padding: 5px 10px;
      font-size: 12px;
      cursor: pointer;
      transition: border-color 0.15s ease, background 0.15s ease;
      text-align: left;
    }

    .sbb-chip:hover {
      border-color: var(--sbb-brand);
      background: #f1f5f9;
    }

    .sbb-form {
      display: flex;
      gap: 8px;
      padding: 10px 12px;
      background: #ffffff;
      border-top: 1px solid var(--sbb-border);
      flex-shrink: 0;
    }

    .sbb-input {
      flex: 1;
      border: 1px solid var(--sbb-border);
      border-radius: 10px;
      padding: 9px 12px;
      font-size: 13.5px;
      font-family: inherit;
      outline: none;
      color: var(--sbb-text);
      background: #ffffff;
    }

    .sbb-input:focus {
      border-color: var(--sbb-brand);
    }

    .sbb-send {
      border: none;
      border-radius: 10px;
      background: var(--sbb-brand);
      color: #ffffff;
      padding: 0 14px;
      font-weight: 600;
      font-size: 13px;
      cursor: pointer;
      flex-shrink: 0;
    }

    .sbb-send:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }

    .sbb-handoff-view {
      flex: 1;
      padding: 16px;
      background: var(--sbb-surface);
      display: flex;
      flex-direction: column;
      gap: 10px;
      overflow-y: auto;
    }

    .sbb-handoff-view h3 {
      margin: 0;
      font-size: 15px;
      color: var(--sbb-text);
    }

    .sbb-handoff-view p {
      margin: 0;
      font-size: 13px;
      color: var(--sbb-muted);
    }

    .sbb-field {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .sbb-field label {
      font-size: 12px;
      font-weight: 600;
      color: var(--sbb-text);
    }

    .sbb-textarea {
      border: 1px solid var(--sbb-border);
      border-radius: 10px;
      padding: 9px 12px;
      font-size: 13.5px;
      font-family: inherit;
      resize: vertical;
      min-height: 76px;
      outline: none;
      color: var(--sbb-text);
      background: #ffffff;
    }

    .sbb-textarea:focus {
      border-color: var(--sbb-brand);
    }

    .sbb-error {
      background: #fef2f2;
      color: #b91c1c;
      border: 1px solid #fecaca;
      border-radius: 8px;
      padding: 8px 10px;
      font-size: 12.5px;
    }

    .sbb-success {
      background: #ecfdf5;
      color: #065f46;
      border: 1px solid #a7f3d0;
      border-radius: 10px;
      padding: 12px;
      font-size: 13px;
    }

    .sbb-btn-row {
      display: flex;
      gap: 8px;
      margin-top: 4px;
    }

    .sbb-secondary-btn {
      border: 1px solid var(--sbb-border);
      background: #ffffff;
      color: var(--sbb-text);
      border-radius: 10px;
      padding: 8px 12px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }

    .sbb-typing {
      display: inline-flex;
      gap: 4px;
      align-items: center;
      padding: 4px 2px;
    }

    .sbb-typing span {
      width: 6px;
      height: 6px;
      border-radius: 9999px;
      background: var(--sbb-muted);
      animation: sbb-bounce 1s infinite ease-in-out;
    }

    .sbb-typing span:nth-child(2) { animation-delay: 0.15s; }
    .sbb-typing span:nth-child(3) { animation-delay: 0.3s; }

    @keyframes sbb-bounce {
      0%, 80%, 100% { transform: scale(0.7); opacity: 0.5; }
      40% { transform: scale(1); opacity: 1; }
    }

    .sbb-launcher:focus-visible {
      outline: 2px solid var(--sbb-brand);
      outline-offset: 3px;
      box-shadow: 0 0 0 3px #ffffff, 0 12px 28px rgba(15, 23, 42, 0.24);
    }

    .sbb-human-btn:focus-visible,
    .sbb-icon-btn:focus-visible {
      outline: 2px solid #ffffff;
      outline-offset: 2px;
    }

    .sbb-handoff-inline:focus-visible,
    .sbb-chip:focus-visible,
    .sbb-send:focus-visible,
    .sbb-secondary-btn:focus-visible {
      outline: 2px solid var(--sbb-brand);
      outline-offset: 2px;
    }

    .sbb-input:focus-visible,
    .sbb-textarea:focus-visible {
      outline: 2px solid var(--sbb-brand);
      outline-offset: 1px;
    }

    @media (max-width: 480px) {
      .sbb-root:not(.sbb-inline) {
        right: 12px;
        bottom: 12px;
        left: 12px;
      }

      .sbb-root:not(.sbb-inline) .sbb-panel {
        width: 100%;
        max-width: 100%;
        height: 78vh;
        max-height: calc(100vh - 90px);
      }
    }
  `;
}
