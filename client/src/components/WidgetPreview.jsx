import { useEffect, useRef, useState } from 'react';
import { API_BASE } from '../api/client.js';

function ensureWidgetScript(widgetSrc) {
  if (window.SupportBotWidget?.mountSupportWidget) {
    return Promise.resolve(window.SupportBotWidget);
  }
  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-sbb-loader="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.SupportBotWidget), { once: true });
      existing.addEventListener('error', reject, { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = widgetSrc;
    script.async = true;
    script.setAttribute('data-sbb-loader', 'true');
    script.onload = () => resolve(window.SupportBotWidget);
    script.onerror = () => reject(new Error('Failed to load widget bundle (/widget.js)'));
    document.head.appendChild(script);
  });
}

export default function WidgetPreview({ bot }) {
  const containerRef = useRef(null);
  const [error, setError] = useState('');

  const apiBase = API_BASE || window.location.origin;
  const widgetScriptUrl = `${API_BASE}/widget.js`;

  useEffect(() => {
    let cancelled = false;
    let instance = null;

    async function mountPreview() {
      if (!containerRef.current || !bot?.id) return;
      setError('');
      containerRef.current.innerHTML = '';

      try {
        const lib = await ensureWidgetScript(widgetScriptUrl);
        if (cancelled || !lib?.mountSupportWidget) return;

        instance = await lib.mountSupportWidget({
          botId: bot.id,
          apiBase,
          container: containerRef.current,
          inline: true,
          defaultOpen: true,
          configOverride: {
            businessName: bot.businessName,
            greetingMessage: bot.greetingMessage,
            brandColor: bot.brandColor,
            logoUrl: bot.logoUrl,
            quickReplies: bot.quickReplies || [],
          },
        });
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    }

    mountPreview();

    return () => {
      cancelled = true;
      instance?.destroy?.();
    };
  }, [
    bot.id,
    bot.businessName,
    bot.greetingMessage,
    bot.brandColor,
    bot.logoUrl,
    JSON.stringify(bot.quickReplies || []),
    apiBase,
    widgetScriptUrl,
  ]);

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5">
      <div className="mb-3">
        <h3 className="text-sm font-semibold text-slate-900">Live Widget Preview</h3>
        <p className="text-xs text-slate-500">
          Updates in real time inside a Shadow DOM. Chat below to test your saved knowledge base.
        </p>
      </div>

      {error ? (
        <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
          {error}. Make sure you ran <code>npm run build:widget</code>.
        </div>
      ) : (
        <div
          ref={containerRef}
          className="rounded-xl bg-slate-100 border border-slate-200 p-4 flex justify-center min-h-[540px]"
        />
      )}
    </div>
  );
}
