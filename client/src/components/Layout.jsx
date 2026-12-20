import { useAuth } from '../context/AuthContext.jsx';

export default function Layout({ bots, selectedBotId, onSelectBot, onCreateBotClick, children }) {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="flex items-center gap-2 font-bold text-slate-900 whitespace-nowrap">
              <span className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center text-xs font-extrabold">
                SB
              </span>
              <span className="hidden sm:inline">Support Bot Builder</span>
            </div>

            {bots.length > 0 && (
              <div className="flex items-center gap-2">
                <select
                  aria-label="Select support bot"
                  value={selectedBotId || ''}
                  onChange={(e) => onSelectBot(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 focus:border-blue-500 focus:outline-none"
                >
                  {bots.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.businessName}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={onCreateBotClick}
                  className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 whitespace-nowrap"
                >
                  + New Bot
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden md:inline text-xs text-slate-500">
              {user?.name} ({user?.email})
            </span>
            <button
              type="button"
              onClick={logout}
              className="rounded-lg border border-slate-200 hover:bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">{children}</main>
    </div>
  );
}
