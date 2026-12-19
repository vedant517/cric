import React, { useCallback, useEffect, useState } from 'react';
import { Flame, Users, Trophy, Settings, Eye, Wifi, WifiOff, Lock, X } from 'lucide-react';
import { api, getSavedPin, setSavedPin } from './lib/api';
import { getSocket } from './lib/socket';
import MatchesPage from './pages/MatchesPage';
import MatchCenterPage from './pages/MatchCenterPage';
import TeamsPage from './pages/TeamsPage';
import RecordsPage from './pages/RecordsPage';
import AdminPage from './pages/AdminPage';
import PlayerModal from './components/PlayerModal';

export default function App() {
  const [nav, setNav] = useState('matches'); // 'matches' | 'teams' | 'records' | 'admin'
  const [selectedMatchId, setSelectedMatchId] = useState(null);
  const [selectedPlayerId, setSelectedPlayerId] = useState(null);

  const [matches, setMatches] = useState([]);
  const [teams, setTeams] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [viewers, setViewers] = useState(1);
  const [lastBallEvent, setLastBallEvent] = useState(null);
  const [globalError, setGlobalError] = useState('');

  // Scorer auth state
  const [isScorer, setIsScorer] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [m, t, a] = await Promise.all([api.getMatches(), api.getTeams(), api.getAnalytics()]);
      setMatches(m);
      setTeams(t);
      setAnalytics(a);
      setGlobalError('');
    } catch (e) {
      setGlobalError(e.message || 'Cannot reach Legend Turf backend server.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Verify saved PIN on mount
  useEffect(() => {
    const saved = getSavedPin();
    if (saved) {
      api
        .verifyPin(saved)
        .then(() => setIsScorer(true))
        .catch(() => setSavedPin(''));
    }
    loadAll();
  }, [loadAll]);

  // Real-time WebSocket updates for ALL viewers
  useEffect(() => {
    const socket = getSocket();

    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    const onViewers = (count) => setViewers(count);
    const onMatchesList = (list) => setMatches(list);
    const onMatchUpdate = (updated) => {
      setMatches((prev) => {
        const idx = prev.findIndex((m) => m.id === updated.id);
        if (idx === -1) return [updated, ...prev];
        const copy = [...prev];
        copy[idx] = updated;
        return copy;
      });
    };
    const onTeamsUpdate = (list) => setTeams(list);
    const onAnalyticsUpdate = (a) => setAnalytics(a);
    const onBallNew = (ev) => {
      setLastBallEvent(ev);
      setTimeout(() => {
        setLastBallEvent((cur) => (cur?.timestamp === ev.timestamp ? null : cur));
      }, 4500);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('viewers:count', onViewers);
    socket.on('matches:list', onMatchesList);
    socket.on('match:update', onMatchUpdate);
    socket.on('teams:update', onTeamsUpdate);
    socket.on('analytics:update', onAnalyticsUpdate);
    socket.on('ball:new', onBallNew);

    setConnected(socket.connected);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('viewers:count', onViewers);
      socket.off('matches:list', onMatchesList);
      socket.off('match:update', onMatchUpdate);
      socket.off('teams:update', onTeamsUpdate);
      socket.off('analytics:update', onAnalyticsUpdate);
      socket.off('ball:new', onBallNew);
    };
  }, []);

  const handleUnlockPin = async (e) => {
    e.preventDefault();
    setPinError('');
    try {
      await api.verifyPin(pinInput);
      setSavedPin(pinInput);
      setIsScorer(true);
      setPinInput('');
      setShowPinModal(false);
    } catch (err) {
      setPinError(err.message);
    }
  };

  const selectedMatch = selectedMatchId ? matches.find((m) => m.id === selectedMatchId) : null;

  return (
    <div className="min-h-screen stadium-bg pb-24">
      {/* Top Sticky Brand Header */}
      <header className="sticky top-0 z-30 bg-[#07080B]/92 backdrop-blur-md border-b border-slate-800/80 pt-safe">
        <div className="max-w-2xl mx-auto px-4 py-2.5 flex items-center justify-between gap-2">
          <button
            onClick={() => {
              setSelectedMatchId(null);
              setNav('matches');
            }}
            className="flex items-center gap-2.5 min-w-0 text-left"
          >
            <img
              src="/logo.jpg"
              alt="Legend Turf Tournament"
              className="w-10 h-10 rounded-xl object-cover border gold-border shadow-md shrink-0"
            />
            <div className="min-w-0">
              <div className="font-display text-lg font-black leading-none tracking-wide text-transparent bg-clip-text bg-gradient-to-r from-[#FFD66B] via-[#F5B82E] to-amber-200 truncate">
                LEGEND TURF
              </div>
              <div className="text-[9px] uppercase tracking-[0.2em] text-slate-400 font-bold mt-0.5">
                Live Cricket Score
              </div>
            </div>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[#10141D] border border-slate-800 text-[10px] font-bold text-slate-300"
              title="Live viewers connected"
            >
              <Eye className="w-3 h-3 text-[#F5B82E]" /> {viewers}
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-full border text-[10px] font-bold ${
                connected
                  ? 'bg-emerald-500/12 border-emerald-500/40 text-emerald-300'
                  : 'bg-red-500/12 border-red-500/40 text-red-300'
              }`}
            >
              {connected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              {connected ? 'Live' : 'Off'}
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-2xl mx-auto px-4 pt-4">
        {globalError && (
          <div className="mb-4 p-3 rounded-2xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs flex items-center justify-between gap-2">
            <span>{globalError}</span>
            <button onClick={() => setNav('admin')} className="underline font-bold shrink-0">
              Server Setup
            </button>
          </div>
        )}

        {loading ? (
          <div className="py-20 text-center space-y-3">
            <img src="/logo.jpg" alt="Loading" className="w-20 h-20 rounded-2xl mx-auto object-cover border gold-border animate-pulse" />
            <div className="text-xs text-slate-400">Connecting to Legend Turf Live Server...</div>
          </div>
        ) : selectedMatchId ? (
          <MatchCenterPage
            matchId={selectedMatchId}
            initialMatch={selectedMatch}
            teams={teams}
            lastBallEvent={lastBallEvent}
            isScorer={isScorer}
            onBack={() => setSelectedMatchId(null)}
            onSelectPlayer={setSelectedPlayerId}
            onRequireScorer={() => setShowPinModal(true)}
          />
        ) : nav === 'matches' ? (
          <MatchesPage
            matches={matches}
            teams={teams}
            analytics={analytics}
            isScorer={isScorer}
            onSelectMatch={setSelectedMatchId}
            onRequireScorer={() => setShowPinModal(true)}
          />
        ) : nav === 'teams' ? (
          <TeamsPage
            teams={teams}
            analytics={analytics}
            isScorer={isScorer}
            onSelectPlayer={setSelectedPlayerId}
            onRefresh={loadAll}
          />
        ) : nav === 'records' ? (
          <RecordsPage
            analytics={analytics}
            onSelectPlayer={setSelectedPlayerId}
            onSelectMatch={setSelectedMatchId}
          />
        ) : (
          <AdminPage
            isScorer={isScorer}
            onScorerChange={setIsScorer}
            onRefresh={loadAll}
            connected={connected}
          />
        )}
      </main>

      {/* Bottom Mobile Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-[#0A0D13]/95 backdrop-blur-lg border-t border-slate-800/90 pb-safe">
        <div className="max-w-2xl mx-auto px-2 pt-1.5 grid grid-cols-4 gap-1">
          {[
            { id: 'matches', label: 'Matches', icon: Flame },
            { id: 'teams', label: 'Teams', icon: Users },
            { id: 'records', label: 'Records', icon: Trophy },
            { id: 'admin', label: isScorer ? 'Scorer' : 'Admin', icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            const active = !selectedMatchId && nav === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setSelectedMatchId(null);
                  setNav(item.id);
                }}
                className={`flex flex-col items-center justify-center py-1.5 rounded-xl transition ${
                  active ? 'text-[#FFD66B]' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <div className={`p-1 rounded-lg ${active ? 'bg-[#F5B82E]/15' : ''}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-bold mt-0.5">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Player Career Profile Modal */}
      <PlayerModal
        playerId={selectedPlayerId}
        onClose={() => setSelectedPlayerId(null)}
        onSelectMatch={(id) => setSelectedMatchId(id)}
      />

      {/* Quick Scorer PIN Modal */}
      {showPinModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4" onClick={() => setShowPinModal(false)}>
          <form
            onSubmit={handleUnlockPin}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-3xl bg-[#0F131B] border gold-border p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[#FFD66B] font-display text-lg font-bold">
                <Lock className="w-4 h-4" /> Scorer PIN
              </div>
              <button type="button" onClick={() => setShowPinModal(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Enter your tournament scorer PIN (default: <code className="text-[#FFD66B]">1234</code>).
            </p>
            {pinError && <div className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">{pinError}</div>}
            <input
              type="password"
              autoFocus
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="PIN"
              className="w-full rounded-xl bg-[#151A25] border border-slate-700 px-3.5 py-2.5 text-center text-lg tracking-widest text-white focus:outline-none focus:border-[#F5B82E]"
            />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-[#F5B82E] text-[#140F00] font-display font-black uppercase">
              Unlock Scorer Mode
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
