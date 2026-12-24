import { useState } from 'react';

export default function BotSettingsForm({
  bot,
  onDraftChange,
  onSave,
  saving,
  onRegenerateWebhookSecret,
  regeneratingSecret = false,
  onSendTestNotification,
  testingNotification = false,
  testResult = null,
}) {
  const [newChip, setNewChip] = useState('');
  const [newDomain, setNewDomain] = useState('');

  function updateField(field, value) {
    onDraftChange({ ...bot, [field]: value });
  }

  function addQuickReply() {
    const trimmed = newChip.trim();
    if (!trimmed) return;
    if ((bot.quickReplies || []).length >= 6) return;
    updateField('quickReplies', [...(bot.quickReplies || []), trimmed]);
    setNewChip('');
  }

  function removeQuickReply(idx) {
    updateField(
      'quickReplies',
      (bot.quickReplies || []).filter((_, i) => i !== idx)
    );
  }

  function addDomain() {
    const trimmed = newDomain.trim();
    if (!trimmed) return;
    if ((bot.allowedDomains || []).includes(trimmed)) return;
    updateField('allowedDomains', [...(bot.allowedDomains || []), trimmed]);
    setNewDomain('');
  }

  function removeDomain(idx) {
    updateField(
      'allowedDomains',
      (bot.allowedDomains || []).filter((_, i) => i !== idx)
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave();
      }}
      className="bg-white rounded-xl border border-slate-200 p-6 space-y-5"
    >
      <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Bot Identity &amp; Widget Style</h2>
          <p className="text-xs text-slate-500">
            Customize your assistant&apos;s tone, greeting, colors, and allowed embed domains.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 px-4 py-2 text-sm font-semibold text-white shrink-0"
        >
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Business Name</label>
          <input
            type="text"
            required
            maxLength={120}
            value={bot.businessName || ''}
            onChange={(e) => updateField('businessName', e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Assistant Tone</label>
          <select
            value={bot.tone || 'friendly'}
            onChange={(e) => updateField('tone', e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-blue-500 focus:outline-none"
          >
            <option value="friendly">Friendly (Warm &amp; welcoming)</option>
            <option value="professional">Professional (Clear &amp; formal)</option>
            <option value="casual">Casual (Relaxed &amp; conversational)</option>
          </select>
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          Short Business Description
        </label>
        <input
          type="text"
          maxLength={500}
          value={bot.description || ''}
          onChange={(e) => updateField('description', e.target.value)}
          placeholder="e.g. Neighborhood artisan sourdough bakery in Portland"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">Greeting Message</label>
        <textarea
          rows={2}
          maxLength={300}
          value={bot.greetingMessage || ''}
          onChange={(e) => updateField('greetingMessage', e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Brand Color</label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={bot.brandColor || '#2563eb'}
              onChange={(e) => updateField('brandColor', e.target.value)}
              className="h-9 w-12 rounded border border-slate-300 cursor-pointer p-0.5 bg-white"
            />
            <input
              type="text"
              value={bot.brandColor || '#2563eb'}
              onChange={(e) => updateField('brandColor', e.target.value)}
              pattern="^#[0-9a-fA-F]{6}$"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Logo URL (optional)
          </label>
          <input
            type="url"
            value={bot.logoUrl || ''}
            onChange={(e) => updateField('logoUrl', e.target.value)}
            placeholder="https://example.com/logo.png"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          Quick-Reply Suggestions (up to 6)
        </label>
        <div className="flex gap-2 mb-2">
          <input
            type="text"
            value={newChip}
            onChange={(e) => setNewChip(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addQuickReply();
              }
            }}
            placeholder="e.g. What are your opening hours?"
            className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={addQuickReply}
            className="rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700"
          >
            Add
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {(bot.quickReplies || []).map((chip, idx) => (
            <span
              key={`${chip}-${idx}`}
              className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700"
            >
              {chip}
              <button
                type="button"
                onClick={() => removeQuickReply(idx)}
                className="text-slate-400 hover:text-red-600 font-bold"
                aria-label="Remove suggestion"
              >
                ×
              </button>
            </span>
          ))}
          {(bot.quickReplies || []).length === 0 && (
            <span className="text-xs text-slate-400">No quick-reply chips added yet.</span>
          )}
        </div>
      </div>

      <div className="border-t border-slate-100 pt-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Lead Notifications</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Get notified when a visitor submits the &ldquo;Talk to a human&rdquo; form.
          </p>
        </div>

        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={bot.notifyEmailEnabled !== false}
            onChange={(e) => updateField('notifyEmailEnabled', e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <span>
            <span className="block text-sm font-medium text-slate-800">Email me new leads</span>
            <span className="block text-xs text-slate-500">
              Send lead details and a dashboard conversation link by email. If SMTP is not configured
              on the server, the notification is logged there instead.
            </span>
          </span>
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Notification Email
            </label>
            <input
              type="email"
              maxLength={180}
              value={bot.notifyEmail || ''}
              onChange={(e) => updateField('notifyEmail', e.target.value)}
              placeholder="Defaults to your login email"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
            <p className="text-xs text-slate-500 mt-1">
              Leave blank to use the account owner&apos;s login email.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Webhook URL (optional)
            </label>
            <input
              type="url"
              maxLength={2000}
              value={bot.notifyWebhookUrl || ''}
              onChange={(e) => updateField('notifyWebhookUrl', e.target.value)}
              placeholder="https://example.com/hooks/leads"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
            <p className="text-xs text-slate-500 mt-1">
              Receives a signed <code>lead.created</code> POST. Private and local addresses are blocked.
            </p>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Webhook Signing Secret
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              readOnly
              value={bot.notifyWebhookSecret || ''}
              onFocus={(e) => e.target.select()}
              aria-label="Webhook signing secret"
              className="flex-1 min-w-0 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-700 focus:border-blue-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={onRegenerateWebhookSecret}
              disabled={regeneratingSecret}
              className="rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 disabled:opacity-50 px-3 py-2 text-xs font-semibold text-slate-700 shrink-0"
            >
              {regeneratingSecret ? 'Regenerating...' : 'Regenerate Secret'}
            </button>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Verify deliveries with the <code>X-SupportBot-Signature</code> header:{' '}
            <code>sha256=HMAC_SHA256(secret, rawBody)</code>. Regenerating invalidates the old secret
            immediately.
          </p>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            onClick={onSendTestNotification}
            disabled={testingNotification || saving}
            className="rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 disabled:opacity-50 px-3 py-2 text-xs font-semibold text-blue-700"
          >
            {testingNotification ? 'Sending test notification...' : 'Send test notification'}
          </button>
          <p className="text-xs text-slate-500">
            Saves these settings, then sends a sample email and signs a sample webhook (if enabled).
          </p>
          {testResult && (
            <p
              role="status"
              className={`rounded-lg border px-3 py-2 text-xs ${
                testResult.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-red-700'
              }`}
            >
              {testResult.text}
            </p>
          )}
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          Allowed Website Domains (CORS Security)
        </label>
        <p className="text-xs text-slate-500 mb-2">
          Only websites listed here (e.g. <code>https://hearthandcrumb.com</code> or{' '}
          <code>*.myshop.com</code>) can connect to this bot&apos;s chat API.
        </p>
        <div className="flex gap-2 mb-2">
          <input
            type="text"
            value={newDomain}
            onChange={(e) => setNewDomain(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addDomain();
              }
            }}
            placeholder="https://yourwebsite.com"
            className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={addDomain}
            className="rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700"
          >
            Add Domain
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {(bot.allowedDomains || []).map((domain, idx) => (
            <span
              key={`${domain}-${idx}`}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 border border-blue-200 px-2.5 py-1 text-xs font-mono text-blue-800"
            >
              {domain}
              <button
                type="button"
                onClick={() => removeDomain(idx)}
                className="text-blue-400 hover:text-red-600 font-bold"
                aria-label="Remove domain"
              >
                ×
              </button>
            </span>
          ))}
          {(bot.allowedDomains || []).length === 0 && (
            <span className="text-xs text-amber-600">
              No external domains added yet — only this dashboard preview can chat until you add your website origin.
            </span>
          )}
        </div>
      </div>
    </form>
  );
}
