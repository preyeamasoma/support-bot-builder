import { useState } from 'react';
import { API_BASE } from '../api/client.js';

export default function EmbedCodeCard({ bot }) {
  const [copied, setCopied] = useState(false);

  const serverOrigin = API_BASE || 'http://localhost:4001';
  const snippet = `<script src="${serverOrigin}/widget.js" data-bot-id="${bot.id}" async></script>`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5 max-w-3xl">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Embed on Your Website</h2>
        <p className="text-sm text-slate-500 mt-1">
          Paste this single script tag before the closing <code>&lt;/body&gt;</code> tag on your website.
          The widget renders inside a Shadow DOM so your site&apos;s CSS won&apos;t break its layout.
        </p>
      </div>

      <div className="relative rounded-xl bg-slate-900 text-slate-100 p-4 font-mono text-xs overflow-x-auto">
        <pre className="pr-24 whitespace-pre-wrap break-all">{snippet}</pre>
        <button
          type="button"
          onClick={handleCopy}
          className="absolute top-3 right-3 rounded-lg bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-xs font-sans font-semibold text-white transition"
        >
          {copied ? 'Copied!' : 'Copy Snippet'}
        </button>
      </div>

      <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs text-slate-600">
        <div className="font-semibold text-slate-800">Checklist before going live:</div>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            Add your production website origin (e.g. <code>https://yourbakery.com</code>) under{' '}
            <strong>Settings &rarr; Allowed Website Domains</strong> so CORS allows visitor requests.
          </li>
          <li>
            Keep your business hours, pricing, and FAQs updated in the <strong>Knowledge Base</strong> tab.
          </li>
          <li>
            Check the <strong>Leads</strong> tab regularly for visitors who clicked &ldquo;Talk to a human&rdquo;.
          </li>
        </ul>
      </div>
    </div>
  );
}
