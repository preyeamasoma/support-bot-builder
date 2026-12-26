import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client.js';

export default function AnalyticsView({ botId }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    apiRequest(`/api/bots/${botId}/analytics`)
      .then((res) => {
        if (active) setData(res);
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

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
        Loading analytics...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-700">
        {error}
      </div>
    );
  }

  const daily = data?.messagesPerDay || [];
  const maxDaily = Math.max(1, ...daily.map((d) => d.count));
  const topTopics = data?.topTopics || [];
  const maxTopicCount = Math.max(1, ...topTopics.map((topic) => topic.count));

  const cards = [
    {
      label: 'Total Conversations',
      value: data.totalConversations,
      hint: 'Unique visitor sessions',
    },
    {
      label: 'Total Messages',
      value: data.totalMessages,
      hint: 'Visitor + assistant messages',
    },
    {
      label: 'Unanswered Questions',
      value: data.unansweredCount,
      hint:
        data.unansweredCount > 0
          ? 'Review Conversations and add missing FAQs'
          : 'All questions answered from knowledge base',
    },
    {
      label: 'Human Handoff Leads',
      value: data.leadsCount,
      hint: 'Visitors requesting follow-up',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card) => (
          <div key={card.label} className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {card.label}
            </div>
            <div className="text-3xl font-bold text-slate-900 mt-2">{card.value}</div>
            <div className="text-xs text-slate-500 mt-1">{card.hint}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Messages per Day (Last 14 Days)</h2>
              <p className="text-xs text-slate-500">UTC daily message volume across all visitor sessions</p>
            </div>
          </div>

          <div className="h-52 flex items-end gap-2 pt-6">
            {daily.map((day) => {
              const pct = Math.round((day.count / maxDaily) * 100);
              const heightPct = day.count === 0 ? 4 : Math.max(10, pct);
              return (
                <div key={day.date} className="flex-1 flex flex-col items-center gap-2 min-w-0">
                  <div className="text-[11px] font-semibold text-slate-700">{day.count}</div>
                  <div className="w-full h-36 flex items-end justify-center">
                    <div
                      title={`${day.date}: ${day.count} messages`}
                      style={{ height: `${heightPct}%` }}
                      className={`w-full max-w-[32px] rounded-t-md transition-all ${
                        day.count > 0 ? 'bg-blue-600' : 'bg-slate-200'
                      }`}
                    />
                  </div>
                  <div className="text-[10px] text-slate-500 truncate w-full text-center">
                    {day.date.slice(5)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <div className="mb-5">
            <h2 className="text-base font-semibold text-slate-900">Top Topics</h2>
            <p className="text-xs text-slate-500">
              Most frequent visitor topics from stored message tags (no extra AI calls)
            </p>
          </div>

          {topTopics.length === 0 ? (
            <div className="text-sm text-slate-500">No tagged visitor messages yet.</div>
          ) : (
            <div className="space-y-3">
              {topTopics.map((topic) => (
                <div key={topic.topic}>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-slate-700 truncate">{topic.label}</span>
                    <span className="font-semibold text-slate-900">{topic.count}</span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-blue-600"
                      style={{ width: `${Math.max(4, Math.round((topic.count / maxTopicCount) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
