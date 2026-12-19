import React, { useCallback, useEffect, useState } from 'react';
import { Flame, Users, Trophy, Settings, Eye, Wifi, WifiOff, Lock, X, Radio } from 'lucide-react';
import { api, getAuthToken, setAuthToken, clearAuthToken } from './lib/api';
import { getSocket } from './lib/socket';
import MatchesPage from './pages/MatchesPage';
import MatchCenterPage from './pages/MatchCenterPage';
import TeamsPage from './pages/TeamsPage';
import RecordsPage from './pages/RecordsPage';
import AdminPage from './pages/AdminPage';
import PlayerModal from './components/PlayerModal';

/**
 * Parse initial route:
 * - /live or /watch or ?mode=viewer  -> strict VIEWER-ONLY mode (scores & matches only)
 * - /live/<matchId> or /watch/<matchId> or ?mode=viewer&match=<id> -> LOCKED single-match viewer scoreboard
 */
function parseViewerRoute() {
  if (typeof window === 'undefined') return { viewerOnly: false, lockedMatchId: null };
  const path = window.location.pathname.replace(/\/+$/, '');
  const params = new URLSearchParams(window.location.search);

  const singleMatch = path.match(/^\/(?:live|watch)\/([^/]+)$/);
  if (singleMatch) {
    return { viewerOnly: true, lockedMatchId: decodeURIComponent(singleMatch[1]) };
  }
  if (path === '/live' || path === '/watch') {
    return { viewerOnly: true, lockedMatchId: null };
  }
  if (params.get('mode') === 'viewer' || params.get('viewer') === '1') {
    return { viewerOnly: true, lockedMatchId: params.get('match') || null };
  }
  return { viewerOnly: false, lockedMatchId: null };
}

export default function App() {
  const [{ viewerOnly, lockedMatchId }] = useState(() => parseViewerRoute());

  const [nav, setNav] = useState('matches'); // 'matches' | 'teams' | 'records' | 'admin'
  const [selectedMatchId, setSelectedMatchId] = useState(lockedMatchId);
  const [selectedPlayerId, setSelectedPlayerId] = useState(null);

  const [matches, setMatches] = useState([]);
  const [teams, setTeams] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [viewers, setViewers] = useState(1);
  const [lastBallEvent, setLastBallEvent] = useState(null);
  const [globalError, setGlobalError] = useState('');

  // Scorer auth state (never enabled inside viewer-only mode)
  const [isScorer, setIsScorer] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const loadAll = useCallback(async () => {
    try {
      if (viewerOnly) {
        if (lockedMatchId) {
          const single = await api.getViewerMatch(lockedMatchId);
          setMatches([single]);
        } else {
          const m = await api.getViewerMatches();
          setMatches(m);
        }
      } else {
        const [m, t, a] = await Promise.all([api.getMatches(), api.getTeams(), api.getAnalytics()]);
        setMatches(m);
        setTeams(t);
        setAnalytics(a);
      }
      setGlobalError('');
    } catch (e) {
      setGlobalError(e.message || 'Cannot reach Legend Turf backend server.');
    } finally {
      setLoading(false);
    }
  }, [viewerOnly, lockedMatchId]);

  useEffect(() => {
    if (!viewerOnly && getAuthToken()) {
      api
        .checkSession()
        .then(() => setIsScorer(true))
        .catch(() => clearAuthToken());
    }
    loadAll();
  }, [loadAll, viewerOnly]);

  // Real-time WebSocket updates for ALL viewers
  useEffect(() => {
    const socket = getSocket();

    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    const onViewers = (count) => setViewers(count);
    const onMatchesList = (list) => {
      if (lockedMatchId) {
        const found = list.find((m) => m.id === lockedMatchId);
        if (found) setMatches([found]);
      } else {
        setMatches(list);
      }
    };
    const onMatchUpdate = (updated) => {
      if (lockedMatchId && updated.id !== lockedMatchId) return;
      setMatches((prev) => {
        const idx = prev.findIndex((m) => m.id === updated.id);
        if (idx === -1) return [updated, ...prev];
        const copy = [...prev];
        copy[idx] = updated;
        return copy;
      });
    };
    const onTeamsUpdate = (list) => {
      if (!viewerOnly) setTeams(list);
    };
    const onAnalyticsUpdate = (a) => {
      if (!viewerOnly) setAnalytics(a);
    };
    const onBallNew = (ev) => {
      if (lockedMatchId && ev.match_id !== lockedMatchId) return;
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
  }, [viewerOnly, lockedMatchId]);

  const handleUnlockPin = async (e) => {
    e.preventDefault();
    setPinError('');
    try {
      const res = await api.verifyPin(pinInput);
      if (res.token) setAuthToken(res.token);
      setIsScorer(true);
      setPinInput('');
      setShowPinModal(false);
    } catch (err) {
      setPinError(err.message);
    }
  };

  const effectiveMatchId = lockedMatchId || selectedMatchId;
  const selectedMatch = effectiveMatchId ? matches.find((m) => m.id === effectiveMatchId) : null;

  return (
    <div className={`min-h-screen stadium-bg ${viewerOnly ? 'pb-8' : 'pb-24'}`}>
      {/* Top Sticky Brand Header */}
      <header className="sticky top-0 z-30 bg-[#06070A]/80 backdrop-blur-xl border-b border-white/[0.07] pt-safe">
        <div className="max-w-2xl mx-auto px-4 py-2.5 flex items-center justify-between gap-2">
          <button
            onClick={() => {
              if (!lockedMatchId) setSelectedMatchId(null);
              setNav('matches');
            }}
            className="flex items-center gap-2.5 min-w-0 text-left group"
          >
            <div className="relative shrink-0">
              <div className="absolute -inset-0.5 rounded-xl bg-gradient-to-tr from-[#F5B82E]/70 to-[#E12D39]/40 blur-[2px] opacity-75 group-hover:opacity-100 transition" />
              <img
                src="/logo.jpg"
                alt="Legend Turf Tournament"
                className="relative w-10 h-10 rounded-xl object-cover border border-[#FFD66B]/60 shadow-lg"
              />
            </div>
            <div className="min-w-0">
              <div className="font-display text-xl font-black leading-none tracking-wide gold-text truncate">
                LEGEND TURF
              </div>
              <div className="text-[9px] uppercase tracking-[0.22em] text-slate-400 font-bold mt-0.5 flex items-center gap-1">
                {viewerOnly ? (
                  <>
                    <Radio className="w-2.5 h-2.5 text-emerald-400" /> Live Viewer
                  </>
                ) : (
                  'Live Cricket Score'
                )}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.05] border border-white/[0.08] text-[10px] font-bold text-slate-200 tabular-nums"
              title="Live viewers connected"
            >
              <Eye className="w-3 h-3 text-[#FFD66B]" /> {viewers}
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] font-extrabold uppercase tracking-wider ${
                connected
                  ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.22)]'
                  : 'bg-red-500/15 border-red-400/45 text-red-300'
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
            {!viewerOnly && (
              <button onClick={() => setNav('admin')} className="underline font-bold shrink-0">
                Server Setup
              </button>
            )}
          </div>
        )}

        {loading ? (
          <div className="py-20 text-center space-y-3">
            <img src="/logo.jpg" alt="Loading" className="w-20 h-20 rounded-2xl mx-auto object-cover border gold-border animate-pulse" />
            <div className="text-xs text-slate-400">Connecting to Legend Turf Live Server...</div>
          </div>
        ) : effectiveMatchId ? (
          <MatchCenterPage
            matchId={effectiveMatchId}
            initialMatch={selectedMatch}
            teams={teams}
            lastBallEvent={lastBallEvent}
            isScorer={!viewerOnly && isScorer}
            viewerOnly={viewerOnly}
            lockSingleMatch={Boolean(lockedMatchId)}
            onBack={() => {
              if (!lockedMatchId) setSelectedMatchId(null);
            }}
            onSelectPlayer={viewerOnly ? undefined : setSelectedPlayerId}
            onRequireScorer={viewerOnly ? undefined : () => setShowPinModal(true)}
          />
        ) : viewerOnly || nav === 'matches' ? (
          <MatchesPage
            matches={matches}
            teams={teams}
            analytics={analytics}
            isScorer={!viewerOnly && isScorer}
            viewerOnly={viewerOnly}
            onSelectMatch={setSelectedMatchId}
            onRequireScorer={viewerOnly ? undefined : () => setShowPinModal(true)}
          />
        ) : nav === 'teams' ? (
          <TeamsPage
            teams={teams}
            analytics={analytics}
            isScorer={isScorer}
            onSelectPlayer={setSelectedPlayerId}
            onRefresh={loadAll}
            onRequireScorer={() => setShowPinModal(true)}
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

      {/* Floating Glass Pill Bottom Navigation (HIDDEN COMPLETELY in Viewer-Only Mode) */}
      {!viewerOnly && (
        <nav className="fixed bottom-0 inset-x-0 z-30 pointer-events-none pb-safe px-3">
          <div className="pointer-events-auto max-w-md mx-auto rounded-3xl bg-[#0D111A]/88 backdrop-blur-xl border border-white/[0.1] shadow-[0_14px_40px_-8px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.08)] px-2 py-1.5 grid grid-cols-4 gap-1">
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
                  className={`relative flex flex-col items-center justify-center py-1.5 rounded-2xl transition-all ${
                    active
                      ? 'text-[#FFE494] bg-gradient-to-b from-[#F5B82E]/22 to-[#F5B82E]/8 border border-[#F5B82E]/35 shadow-[0_0_16px_rgba(245,184,46,0.18)]'
                      : 'text-slate-400 hover:text-slate-100 border border-transparent'
                  }`}
                >
                  <Icon className="w-4.5 h-4.5" />
                  <span className="text-[10px] font-bold mt-0.5 tracking-wide">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Player Career Profile Modal (disabled in viewer-only mode) */}
      {!viewerOnly && (
        <PlayerModal
          playerId={selectedPlayerId}
          onClose={() => setSelectedPlayerId(null)}
          onSelectMatch={(id) => setSelectedMatchId(id)}
        />
      )}

      {/* Quick Scorer PIN Modal (disabled in viewer-only mode) */}
      {!viewerOnly && showPinModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4" onClick={() => setShowPinModal(false)}>
          <form
            onSubmit={handleUnlockPin}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-3xl bg-[#0F131B] border gold-border p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[#FFD66B] font-display text-lg font-bold">
                <Lock className="w-4 h-4" /> Scorer Login
              </div>
              <button type="button" onClick={() => setShowPinModal(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Enter your tournament Scorer PIN to manage teams, matches & live scoring.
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
