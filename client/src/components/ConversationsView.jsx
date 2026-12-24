import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client.js';

export default function ConversationsView({ botId, initialConversationId = null }) {
  const [conversations, setConversations] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [transcript, setTranscript] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingTranscript, setLoadingTranscript] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoadingList(true);
    setError('');
    setSelectedId(null);
    setTranscript([]);

    apiRequest(`/api/bots/${botId}/conversations`)
      .then((data) => {
        if (!active) return;
        setConversations(data.conversations || []);
        if (data.conversations?.length > 0) {
          const hasInitial =
            initialConversationId &&
            data.conversations.some((conv) => conv.id === initialConversationId);
          setSelectedId(hasInitial ? initialConversationId : data.conversations[0].id);
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoadingList(false);
      });

    return () => {
      active = false;
    };
  }, [botId, initialConversationId]);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    setLoadingTranscript(true);

    apiRequest(`/api/bots/${botId}/conversations/${selectedId}`)
      .then((data) => {
        if (active) setTranscript(data.messages || []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoadingTranscript(false);
      });

    return () => {
      active = false;
    };
  }, [botId, selectedId]);

  if (loadingList) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
        Loading conversations...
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

  if (conversations.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
        <h3 className="text-base font-semibold text-slate-900">No conversations yet</h3>
        <p className="text-sm text-slate-500 mt-1">
          Try chatting in the Live Widget Preview or embed the snippet on your website.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 font-semibold text-sm text-slate-900">
          Visitor Sessions ({conversations.length})
        </div>
        <div className="divide-y divide-slate-100 max-h-[560px] overflow-y-auto">
          {conversations.map((conv) => {
            const active = conv.id === selectedId;
            return (
              <button
                key={conv.id}
                type="button"
                onClick={() => setSelectedId(conv.id)}
                className={`w-full text-left px-4 py-3 transition ${
                  active ? 'bg-blue-50' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-slate-500 truncate">
                    {conv.visitor_session_id.slice(0, 16)}
                  </span>
                  {conv.unanswered_count > 0 && (
                    <span className="rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[11px] font-semibold">
                      {conv.unanswered_count} unanswered
                    </span>
                  )}
                </div>
                <div className="text-sm font-medium text-slate-900 truncate mt-1">
                  {conv.first_question || 'Started conversation'}
                </div>
                <div className="text-xs text-slate-400 mt-1 flex items-center justify-between">
                  <span>{conv.message_count} messages</span>
                  <span>{new Date(conv.updated_at).toLocaleDateString()}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 flex flex-col max-h-[615px]">
        <div className="px-5 py-3 border-b border-slate-100 font-semibold text-sm text-slate-900">
          Conversation Transcript
        </div>
        <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-slate-50">
          {loadingTranscript ? (
            <div className="text-sm text-slate-500">Loading transcript...</div>
          ) : (
            transcript.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-blue-600 text-white rounded-br-sm'
                      : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                  }`}
                >
                  {msg.content}
                </div>
                <div className="text-[11px] text-slate-400 mt-1 px-1 flex items-center gap-2">
                  <span>{msg.role === 'user' ? 'Visitor' : 'Assistant'}</span>
                  <span>·</span>
                  <span>{new Date(msg.created_at).toLocaleString()}</span>
                  {msg.is_unanswered === 1 && (
                    <span className="text-amber-700 font-semibold">· Unanswered</span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
