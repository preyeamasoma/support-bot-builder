import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client.js';

export default function UnansweredView({ botId, onFaqAdded }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeId, setActiveId] = useState(null);
  const [draftQuestion, setDraftQuestion] = useState('');
  const [draftAnswer, setDraftAnswer] = useState('');
  const [savingId, setSavingId] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setActiveId(null);

    apiRequest(`/api/bots/${botId}/unanswered`)
      .then((data) => {
        if (active) setItems(data.items || []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [botId]);

  function openAnswerForm(item) {
    setActiveId(item.id);
    setDraftQuestion(item.question);
    setDraftAnswer('');
    setError('');
  }

  async function handleResolve(e, item) {
    e.preventDefault();
    if (!draftQuestion.trim() || !draftAnswer.trim()) return;
    setSavingId(item.id);
    setError('');

    try {
      const data = await apiRequest(`/api/bots/${botId}/unanswered/${item.id}/resolve`, {
        method: 'POST',
        body: JSON.stringify({
          question: draftQuestion.trim(),
          answer: draftAnswer.trim(),
          messageIds: item.messageIds,
        }),
      });
      setItems((prev) => prev.filter((row) => row.id !== item.id));
      setActiveId(null);
      setDraftQuestion('');
      setDraftAnswer('');
      onFaqAdded?.(data.faq);
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingId(null);
    }
  }

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
        Loading unanswered questions...
      </div>
    );
  }

  if (error && items.length === 0) {
    return (
      <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-700">
        {error}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
        <h3 className="text-base font-semibold text-slate-900">No unanswered questions</h3>
        <p className="text-sm text-slate-500 mt-1">
          When the assistant encounters a question outside its knowledge base, it will appear here so you can turn it into an FAQ.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100">
        <h2 className="text-base font-semibold text-slate-900">
          Unanswered Questions ({items.length})
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Add an answer to publish it as an FAQ and resolve the question.
        </p>
      </div>

      {error && (
        <div className="mx-6 mt-4 rounded-lg bg-red-50 border border-red-200 px-3.5 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="divide-y divide-slate-100">
        {items.map((item) => {
          const isEditing = activeId === item.id;
          return (
            <div key={item.id} className="p-6 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="font-medium text-sm text-slate-900">{item.question}</div>
                  <div className="flex items-center gap-3 text-xs text-slate-500">
                    <span>{new Date(item.createdAt).toLocaleString()}</span>
                    <span className="rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 font-semibold">
                      Asked {item.askCount} {item.askCount === 1 ? 'time' : 'times'}
                    </span>
                  </div>
                </div>

                {!isEditing && (
                  <button
                    type="button"
                    onClick={() => openAnswerForm(item)}
                    className="rounded-lg bg-blue-600 hover:bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white shrink-0 self-start sm:self-center"
                  >
                    Add answer
                  </button>
                )}
              </div>

              {isEditing && (
                <form
                  onSubmit={(e) => handleResolve(e, item)}
                  className="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-3"
                >
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      FAQ Question
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={300}
                      value={draftQuestion}
                      onChange={(e) => setDraftQuestion(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Answer
                    </label>
                    <textarea
                      required
                      rows={3}
                      maxLength={2000}
                      value={draftAnswer}
                      onChange={(e) => setDraftAnswer(e.target.value)}
                      placeholder="Write the verified answer to add to your knowledge base..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={savingId === item.id}
                      className="rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 px-3.5 py-1.5 text-xs font-semibold text-white"
                    >
                      {savingId === item.id ? 'Saving...' : 'Save FAQ & Resolve'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveId(null)}
                      className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
