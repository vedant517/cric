import React, { useState } from 'react';
import { ShieldCheck, Lock, Unlock, Server, Trash2, Database, CheckCircle2, Smartphone } from 'lucide-react';
import { api, getServerUrl, setServerUrl, setSavedPin } from '../lib/api';
import { reconnectSocket } from '../lib/socket';

export default function AdminPage({ isScorer, onScorerChange, onRefresh, connected }) {
  const [pinInput, setPinInput] = useState('');
  const [serverInput, setServerInput] = useState(getServerUrl());
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const unlock = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      await api.verifyPin(pinInput);
      setSavedPin(pinInput);
      onScorerChange(true);
      setPinInput('');
      setMsg('Scorer Mode unlocked! You can create matches, score ball-by-ball, undo & award MoM.');
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };

  const lock = () => {
    setSavedPin('');
    onScorerChange(false);
    setMsg('Scorer Mode locked. Switched to Spectator View.');
  };

  const saveServer = (e) => {
    e.preventDefault();
    setServerUrl(serverInput);
    reconnectSocket();
    onRefresh?.();
    setMsg(serverInput ? `Connected server set to ${serverInput}` : 'Reset to default server URL.');
  };

  const handleClearAll = async () => {
    if (!window.confirm('DELETE ALL teams, players, matches, and balls to start a fresh tournament?')) return;
    setBusy(true);
    try {
      await api.clearAll();
      onRefresh?.();
      setMsg('All data cleared. Ready for your real Legend Turf Tournament!');
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSeed = async () => {
    setBusy(true);
    try {
      await api.seedSample();
      onRefresh?.();
      setMsg('Sample tournament loaded!');
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {msg && (
        <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {msg}
        </div>
      )}
      {err && (
        <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs">{err}</div>
      )}

      {/* Scorer Mode Card */}
      <div className="rounded-2xl bg-[#10141D] border gold-border p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#F5B82E]" />
            <h3 className="font-display text-lg font-bold text-white">Scorer / Organizer Mode</h3>
          </div>
          <span
            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
              isScorer
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'bg-slate-800 text-slate-400 border border-slate-700'
            }`}
          >
            {isScorer ? 'Unlocked' : 'Spectator'}
          </span>
        </div>

        {isScorer ? (
          <div className="space-y-3">
            <p className="text-xs text-slate-300">
              Full access enabled: Create matches, toss & start live scoring, ball-by-ball updates, undo ball, edit/delete teams, and award Man of the Match.
            </p>
            <button
              onClick={lock}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-white"
            >
              <Lock className="w-3.5 h-3.5" /> Lock Scorer Mode
            </button>
          </div>
        ) : (
          <form onSubmit={unlock} className="space-y-2.5">
            <p className="text-xs text-slate-400">
              Spectators can view all live scores, scorecards & player stats freely. Enter the Scorer PIN (default: <code className="text-[#FFD66B]">1234</code>) to score matches.
            </p>
            <div className="flex gap-2">
              <input
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Enter Scorer PIN"
                className="flex-1 rounded-xl bg-[#151A25] border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#F5B82E]"
              />
              <button
                type="submit"
                disabled={busy || !pinInput}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F5B82E] text-[#140F00] text-xs font-black disabled:opacity-40"
              >
                <Unlock className="w-3.5 h-3.5" /> Unlock
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Backend Server URL (crucial for Android APK) */}
      <form onSubmit={saveServer} className="rounded-2xl bg-[#10141D] border border-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-sky-400" />
            <h3 className="font-display text-base font-bold text-white">Live Server Connection</h3>
          </div>
          <span className={`text-[10px] font-bold uppercase ${connected ? 'text-emerald-400' : 'text-red-400'}`}>
            {connected ? '● Connected' : '○ Offline'}
          </span>
        </div>
        <p className="text-xs text-slate-400">
          On the Android APK, enter your deployed backend URL (e.g. <code className="text-sky-300">https://legend-turf.onrender.com</code>) or local Wi-Fi IP (<code className="text-sky-300">http://192.168.1.10:4000</code>). Leave blank on web.
        </p>
        <div className="flex gap-2">
          <input
            value={serverInput}
            onChange={(e) => setServerInput(e.target.value)}
            placeholder="https://your-server.onrender.com"
            className="flex-1 rounded-xl bg-[#151A25] border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-400"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-sky-500 text-slate-950 text-xs font-black"
          >
            Save
          </button>
        </div>
      </form>

      {/* Tournament Data Tools */}
      {isScorer && (
        <div className="rounded-2xl bg-[#10141D] border border-slate-800 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-amber-400" />
            <h3 className="font-display text-base font-bold text-white">Tournament Data</h3>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              disabled={busy}
              onClick={handleSeed}
              className="py-2.5 px-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold"
            >
              Load Sample Data
            </button>
            <button
              disabled={busy}
              onClick={handleClearAll}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs font-bold"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear All Data
            </button>
          </div>
        </div>
      )}

      {/* APK Quick Note */}
      <div className="rounded-2xl bg-[#10141D] border border-slate-800 p-4 space-y-1.5">
        <div className="flex items-center gap-2 text-[#FFD66B] text-xs font-bold">
          <Smartphone className="w-4 h-4" /> Legend Turf Android APK
        </div>
        <p className="text-[11px] text-slate-400 leading-relaxed">
          All live ball updates broadcast instantaneously via WebSockets (Socket.IO) to every connected APK and browser. See <code className="text-slate-200">RELEASE_APK_GUIDE.md</code> for building, signing, and releasing the APK.
        </p>
      </div>
    </div>
  );
}
