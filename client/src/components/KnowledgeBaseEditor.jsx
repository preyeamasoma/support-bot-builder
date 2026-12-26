import { useState } from 'react';
import { apiRequest } from '../api/client.js';

export default function KnowledgeBaseEditor({
  bot,
  faqs,
  onDraftChange,
  onSaveBusinessInfo,
  onFaqsChanged,
  savingInfo,
}) {
  const [newQ, setNewQ] = useState('');
  const [newA, setNewA] = useState('');
  const [newKeywords, setNewKeywords] = useState('');
  const [addingFaq, setAddingFaq] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editQ, setEditQ] = useState('');
  const [editA, setEditA] = useState('');
  const [editKeywords, setEditKeywords] = useState('');

  const [importUrl, setImportUrl] = useState('');
  const [importing, setImporting] = useState(false);
  const [kbError, setKbError] = useState('');
  const [kbNotice, setKbNotice] = useState('');

  async function handleAddFaq(e) {
    e.preventDefault();
    if (!newQ.trim() || !newA.trim()) return;
    setKbError('');
    setAddingFaq(true);
    try {
      const data = await apiRequest(`/api/bots/${bot.id}/faqs`, {
        method: 'POST',
        body: JSON.stringify({
          question: newQ.trim(),
          answer: newA.trim(),
          keywords: newKeywords.trim(),
        }),
      });
      onFaqsChanged([...faqs, data.faq]);
      setNewQ('');
      setNewA('');
      setNewKeywords('');
    } catch (err) {
      setKbError(err.message);
    } finally {
      setAddingFaq(false);
    }
  }

  async function handleSaveEdit(faqId) {
    setKbError('');
    try {
      const data = await apiRequest(`/api/bots/${bot.id}/faqs/${faqId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          question: editQ.trim(),
          answer: editA.trim(),
          keywords: editKeywords.trim(),
        }),
      });
      onFaqsChanged(faqs.map((f) => (f.id === faqId ? data.faq : f)));
      setEditingId(null);
    } catch (err) {
      setKbError(err.message);
    }
  }

  async function handleDeleteFaq(faqId) {
    setKbError('');
    try {
      await apiRequest(`/api/bots/${bot.id}/faqs/${faqId}`, { method: 'DELETE' });
      onFaqsChanged(faqs.filter((f) => f.id !== faqId));
    } catch (err) {
      setKbError(err.message);
    }
  }

  async function handleImportUrl(e) {
    e.preventDefault();
    if (!importUrl.trim()) return;
    setKbError('');
    setKbNotice('');
    setImporting(true);
    try {
      const data = await apiRequest(`/api/bots/${bot.id}/import-url`, {
        method: 'POST',
        body: JSON.stringify({ url: importUrl.trim() }),
      });
      const prefix = bot.businessInfo?.trim() ? `${bot.businessInfo.trim()}\n\n` : '';
      const importedBlock = `--- Imported from ${data.sourceUrl} ---\n${data.text}`;
      onDraftChange({
        ...bot,
        businessInfo: `${prefix}${importedBlock}`.slice(0, 15000),
      });
      setImportUrl('');
      setKbNotice('Imported page text into Business Info below. Click "Save Business Info" to keep it.');
    } catch (err) {
      setKbError(err.message);
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="space-y-6">
      {kbError && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-2.5 text-sm text-red-700">
          {kbError}
        </div>
      )}
      {kbNotice && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-800">
          {kbNotice}
        </div>
      )}

      {/* Business Info & URL Importer */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Business Knowledge</h2>
            <p className="text-xs text-slate-500">
              Add hours, pricing, location, allergen/refund policies, or anything your assistant should know.
            </p>
          </div>
          <button
            type="button"
            disabled={savingInfo}
            onClick={onSaveBusinessInfo}
            className="rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 px-4 py-2 text-sm font-semibold text-white"
          >
            {savingInfo ? 'Saving...' : 'Save Business Info'}
          </button>
        </div>

        <form onSubmit={handleImportUrl} className="flex flex-col sm:flex-row gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
          <input
            type="url"
            value={importUrl}
            onChange={(e) => setImportUrl(e.target.value)}
            placeholder="Optional: paste a public webpage URL (e.g. https://yourbusiness.com/about) to import text"
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={importing}
            className="rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-50 px-3.5 py-1.5 text-xs font-semibold text-slate-700 whitespace-nowrap"
          >
            {importing ? 'Importing...' : 'Import from URL'}
          </button>
        </form>

        <textarea
          rows={10}
          maxLength={15000}
          value={bot.businessInfo || ''}
          onChange={(e) => onDraftChange({ ...bot, businessInfo: e.target.value })}
          placeholder="Example: Open Tue-Sun 8am-5pm. Located at 123 Main St. Free Wi-Fi available. Refunds accepted within 14 days..."
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm font-normal leading-relaxed focus:border-blue-500 focus:outline-none"
        />
        <div className="text-right text-xs text-slate-400">
          {(bot.businessInfo || '').length} / 15,000 characters
        </div>
      </div>

      {/* FAQs */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Frequently Asked Questions ({faqs.length})</h2>
          <p className="text-xs text-slate-500">
            Exact Q&amp;A pairs give the assistant crisp, reliable answers for common visitor questions.
          </p>
        </div>

        <form onSubmit={handleAddFaq} className="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">Add New FAQ</h3>
          <input
            type="text"
            required
            maxLength={300}
            value={newQ}
            onChange={(e) => setNewQ(e.target.value)}
            placeholder="Question (e.g. Do you accept walk-ins or reservations?)"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
          <textarea
            required
            rows={2}
            maxLength={2000}
            value={newA}
            onChange={(e) => setNewA(e.target.value)}
            placeholder="Answer (only facts you want the bot to share)"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Keywords &amp; alternative wordings (optional)
            </label>
            <input
              type="text"
              maxLength={1000}
              value={newKeywords}
              onChange={(e) => setNewKeywords(e.target.value)}
              placeholder="e.g. delivery, courier, drop off"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
            <p className="mt-1 text-xs text-slate-500">
              Comma-separated aliases or phrasings visitors may use for this question. They help the bot find the right answer.
            </p>
          </div>
          <button
            type="submit"
            disabled={addingFaq}
            className="rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-white"
          >
            {addingFaq ? 'Adding...' : 'Add FAQ Pair'}
          </button>
        </form>

        {faqs.length === 0 ? (
          <div className="text-center py-8 border border-dashed border-slate-200 rounded-xl text-sm text-slate-500">
            No FAQs added yet. Add your first question above.
          </div>
        ) : (
          <div className="space-y-3">
            {faqs.map((faq) => {
              const isEditing = editingId === faq.id;
              return (
                <div key={faq.id} className="rounded-xl border border-slate-200 p-4 bg-white">
                  {isEditing ? (
                    <div className="space-y-2.5">
                      <input
                        type="text"
                        value={editQ}
                        onChange={(e) => setEditQ(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium"
                      />
                      <textarea
                        rows={3}
                        value={editA}
                        onChange={(e) => setEditA(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                      />
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Keywords &amp; alternative wordings (optional)
                        </label>
                        <input
                          type="text"
                          maxLength={1000}
                          value={editKeywords}
                          onChange={(e) => setEditKeywords(e.target.value)}
                          placeholder="e.g. delivery, courier, drop off"
                          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                        />
                        <p className="mt-1 text-xs text-slate-500">
                          Comma-separated aliases or phrasings visitors may use for this question. They help the bot find the right answer.
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(faq.id)}
                          className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="font-semibold text-sm text-slate-900">{faq.question}</div>
                        <div className="text-sm text-slate-600 whitespace-pre-wrap">{faq.answer}</div>
                        {faq.keywords && (
                          <div className="text-xs text-slate-400">Keywords: {faq.keywords}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(faq.id);
                            setEditQ(faq.question);
                            setEditA(faq.answer);
                            setEditKeywords(faq.keywords || '');
                          }}
                          className="text-xs font-medium text-blue-600 hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteFaq(faq.id)}
                          className="text-xs font-medium text-red-600 hover:underline"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
