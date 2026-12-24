import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client.js';
import Layout from '../components/Layout.jsx';
import BotSettingsForm from '../components/BotSettingsForm.jsx';
import KnowledgeBaseEditor from '../components/KnowledgeBaseEditor.jsx';
import WidgetPreview from '../components/WidgetPreview.jsx';
import EmbedCodeCard from '../components/EmbedCodeCard.jsx';
import ConversationsView from '../components/ConversationsView.jsx';
import LeadsView from '../components/LeadsView.jsx';
import AnalyticsView from '../components/AnalyticsView.jsx';
import UnansweredView from '../components/UnansweredView.jsx';

const TABS = [
  { id: 'settings', label: 'Settings & Preview' },
  { id: 'knowledge', label: 'Knowledge Base' },
  { id: 'embed', label: 'Embed Code' },
  { id: 'conversations', label: 'Conversations' },
  { id: 'unanswered', label: 'Unanswered' },
  { id: 'leads', label: 'Leads' },
  { id: 'analytics', label: 'Analytics' },
];

export default function DashboardPage() {
  const [bots, setBots] = useState([]);
  const [selectedBotId, setSelectedBotId] = useState('');
  const [draftBot, setDraftBot] = useState(null);
  const [faqs, setFaqs] = useState([]);
  const [activeTab, setActiveTab] = useState('settings');
  const [initialConversationId, setInitialConversationId] = useState(null);

  const [loadingBots, setLoadingBots] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newBusinessName, setNewBusinessName] = useState('');
  const [creating, setCreating] = useState(false);
  const [regeneratingSecret, setRegeneratingSecret] = useState(false);
  const [testingNotification, setTestingNotification] = useState(false);
  const [notificationTest, setNotificationTest] = useState(null);

  async function loadBots(preferredId = null) {
    setLoadingBots(true);
    setErrorMsg('');
    try {
      const data = await apiRequest('/api/bots');
      const list = data.bots || [];
      setBots(list);
      if (list.length > 0) {
        const nextId = preferredId && list.some((b) => b.id === preferredId) ? preferredId : list[0].id;
        setSelectedBotId(nextId);
      } else {
        setSelectedBotId('');
        setDraftBot(null);
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoadingBots(false);
    }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const queryTab = params.get('tab');
    if (queryTab && TABS.some((tab) => tab.id === queryTab)) {
      setActiveTab(queryTab);
    }
    setInitialConversationId(params.get('conversation') || null);
    loadBots(params.get('bot'));
  }, []);

  useEffect(() => {
    if (!selectedBotId) return;
    let active = true;
    setErrorMsg('');

    apiRequest(`/api/bots/${selectedBotId}`)
      .then((data) => {
        if (!active) return;
        setDraftBot(data.bot);
        setFaqs(data.faqs || []);
      })
      .catch((err) => {
        if (active) setErrorMsg(err.message);
      });

    return () => {
      active = false;
    };
  }, [selectedBotId]);

  async function saveDraftBot(options = {}) {
    if (!draftBot) return null;
    const silent = options?.silent === true;
    setSaving(true);
    setErrorMsg('');
    if (!silent) setStatusMsg('');
    try {
      const data = await apiRequest(`/api/bots/${draftBot.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          businessName: draftBot.businessName,
          description: draftBot.description,
          tone: draftBot.tone,
          greetingMessage: draftBot.greetingMessage,
          brandColor: draftBot.brandColor,
          logoUrl: draftBot.logoUrl,
          businessInfo: draftBot.businessInfo,
          quickReplies: draftBot.quickReplies,
          allowedDomains: draftBot.allowedDomains,
          notifyEmail: draftBot.notifyEmail,
          notifyEmailEnabled: draftBot.notifyEmailEnabled,
          notifyWebhookUrl: draftBot.notifyWebhookUrl,
        }),
      });
      setDraftBot(data.bot);
      setBots((prev) => prev.map((b) => (b.id === data.bot.id ? data.bot : b)));
      if (!silent) {
        setStatusMsg('Changes saved.');
        setTimeout(() => setStatusMsg(''), 2500);
      }
      return data.bot;
    } catch (err) {
      setErrorMsg(err.message);
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function sendTestNotification() {
    if (!draftBot) return;
    setTestingNotification(true);
    setNotificationTest(null);
    setErrorMsg('');
    try {
      const saved = await saveDraftBot({ silent: true });
      if (!saved) return;
      const data = await apiRequest(`/api/bots/${saved.id}/notifications/test`, {
        method: 'POST',
      });
      const parts = [];
      const email = data.results?.email;
      const webhook = data.results?.webhook;
      if (email && !email.skipped) {
        if (email.ok && email.mode === 'console') {
          parts.push('Email: SMTP is not configured, so the test notification was logged to the server console.');
        } else if (email.ok) {
          parts.push('Email: test message sent.');
        } else {
          parts.push(`Email failed: ${email.error || 'unknown error'}`);
        }
      } else {
        parts.push('Email: skipped.');
      }
      if (webhook && !webhook.skipped) {
        if (webhook.ok) {
          parts.push(`Webhook: test delivered (HTTP ${webhook.status}).`);
        } else {
          parts.push(`Webhook failed: ${webhook.error || 'unknown error'}`);
        }
      } else {
        parts.push('Webhook: skipped.');
      }
      setNotificationTest({ ok: Boolean(data.ok), text: parts.join(' ') });
      setStatusMsg(data.ok ? 'Test notification complete.' : 'Test notification finished with errors.');
      setTimeout(() => setStatusMsg(''), 3000);
    } catch (err) {
      setErrorMsg(err.message);
      setNotificationTest({ ok: false, text: err.message });
    } finally {
      setTestingNotification(false);
    }
  }

  async function regenerateWebhookSecret() {
    if (!draftBot) return;
    const confirmed = window.confirm(
      'Regenerate the webhook signing secret? Deliveries signed with the old secret will fail immediately.'
    );
    if (!confirmed) return;
    setRegeneratingSecret(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const data = await apiRequest(`/api/bots/${draftBot.id}/notifications/regenerate-secret`, {
        method: 'POST',
      });
      setDraftBot((prev) =>
        prev && prev.id === data.bot.id
          ? { ...prev, notifyWebhookSecret: data.bot.notifyWebhookSecret }
          : data.bot
      );
      setBots((prev) =>
        prev.map((b) =>
          b.id === data.bot.id ? { ...b, notifyWebhookSecret: data.bot.notifyWebhookSecret } : b
        )
      );
      setStatusMsg('Webhook signing secret regenerated.');
      setTimeout(() => setStatusMsg(''), 2500);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setRegeneratingSecret(false);
    }
  }

  async function handleCreateBot(e) {
    e.preventDefault();
    if (!newBusinessName.trim()) return;
    setCreating(true);
    setErrorMsg('');
    try {
      const data = await apiRequest('/api/bots', {
        method: 'POST',
        body: JSON.stringify({
          businessName: newBusinessName.trim(),
          allowedDomains: [window.location.origin],
        }),
      });
      setNewBusinessName('');
      setShowCreateModal(false);
      await loadBots(data.bot.id);
      setActiveTab('settings');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <Layout
      bots={bots}
      selectedBotId={selectedBotId}
      onSelectBot={(id) => {
        setSelectedBotId(id);
        setInitialConversationId(null);
        setStatusMsg('');
      }}
      onCreateBotClick={() => setShowCreateModal(true)}
    >
      {errorMsg && (
        <div className="mb-4 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div className="mb-4 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-800">
          {statusMsg}
        </div>
      )}

      {loadingBots ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-sm text-slate-500">
          Loading your workspace...
        </div>
      ) : !draftBot ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center max-w-lg mx-auto mt-8">
          <h2 className="text-xl font-bold text-slate-900">Create your first support bot</h2>
          <p className="text-sm text-slate-500 mt-2">
            Add your business details and FAQs to generate an embeddable AI chat widget.
          </p>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="mt-5 rounded-lg bg-blue-600 hover:bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white"
          >
            + Create Support Bot
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Navigation Tabs */}
          <div className="border-b border-slate-200 flex items-center gap-1 overflow-x-auto">
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap transition ${
                    active
                      ? 'border-blue-600 text-blue-600'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {activeTab === 'settings' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <div className="xl:col-span-7">
                <BotSettingsForm
                  bot={draftBot}
                  onDraftChange={setDraftBot}
                  onSave={saveDraftBot}
                  saving={saving}
                  onRegenerateWebhookSecret={regenerateWebhookSecret}
                  regeneratingSecret={regeneratingSecret}
                  onSendTestNotification={sendTestNotification}
                  testingNotification={testingNotification}
                  testResult={notificationTest}
                />
              </div>
              <div className="xl:col-span-5 xl:sticky xl:top-20">
                <WidgetPreview bot={draftBot} />
              </div>
            </div>
          )}

          {activeTab === 'knowledge' && (
            <KnowledgeBaseEditor
              bot={draftBot}
              faqs={faqs}
              onDraftChange={setDraftBot}
              onSaveBusinessInfo={saveDraftBot}
              onFaqsChanged={setFaqs}
              savingInfo={saving}
            />
          )}

          {activeTab === 'embed' && <EmbedCodeCard bot={draftBot} />}

          {activeTab === 'conversations' && (
            <ConversationsView
              botId={draftBot.id}
              initialConversationId={initialConversationId}
            />
          )}

          {activeTab === 'unanswered' && (
            <UnansweredView
              botId={draftBot.id}
              onFaqAdded={(faq) => setFaqs((prev) => [...prev, faq])}
            />
          )}

          {activeTab === 'leads' && <LeadsView botId={draftBot.id} />}

          {activeTab === 'analytics' && <AnalyticsView botId={draftBot.id} />}
        </div>
      )}

      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md p-6">
            <h3 className="text-lg font-bold text-slate-900">New Support Bot</h3>
            <p className="text-xs text-slate-500 mt-1">
              Enter the business or website name for this assistant.
            </p>
            <form onSubmit={handleCreateBot} className="mt-4 space-y-4">
              <input
                type="text"
                required
                autoFocus
                maxLength={120}
                value={newBusinessName}
                onChange={(e) => setNewBusinessName(e.target.value)}
                placeholder="e.g. Oakwood Dental Studio"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 px-4 py-2 text-sm font-semibold text-white"
                >
                  {creating ? 'Creating...' : 'Create Bot'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
