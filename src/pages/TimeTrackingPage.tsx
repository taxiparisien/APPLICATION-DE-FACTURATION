import React, { useEffect, useRef, useState } from 'react';
import { Play, Square, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatDate } from '../lib/format';
import type { TimeEntry, Client } from '../lib/database.types';

type EntryWithClient = TimeEntry & { clients: Pick<Client, 'name'> | null };

const inputCls = 'w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500 transition';
const labelCls = 'block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5';

function formatDuration(minutes: number | null) {
  if (!minutes) return '—';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}min` : `${m}min`;
}

export default function TimeTrackingPage() {
  const { user } = useAuth();
  const [entries, setEntries] = useState<EntryWithClient[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [desc, setDesc] = useState('');
  const [clientId, setClientId] = useState('');
  const [dailyRate, setDailyRate] = useState(500);
  const [billable, setBillable] = useState(true);
  const [manualStart, setManualStart] = useState('');
  const [manualEnd, setManualEnd] = useState('');

  async function load() {
    if (!user) return;
    const [entries, cls] = await Promise.all([
      supabase.from('time_entries').select('*, clients(name)').eq('user_id', user.id).order('started_at', { ascending: false }).limit(50),
      supabase.from('clients').select('*').eq('user_id', user.id).order('name'),
    ]);
    setEntries((entries.data ?? []) as EntryWithClient[]);
    setClients(cls.data ?? []);
    setLoading(false);
  }

  useEffect(() => { load(); }, [user]);

  function startTimer() {
    const now = new Date();
    setStartTime(now);
    setRunning(true);
    timerRef.current = setInterval(() => setElapsed(e => e + 1), 1000);
  }

  async function stopTimer() {
    if (!user || !startTime) return;
    clearInterval(timerRef.current!);
    setRunning(false);
    const stopped = new Date();
    const minutes = Math.round((stopped.getTime() - startTime.getTime()) / 60000);
    const amount = (minutes / 480) * dailyRate;
    await supabase.from('time_entries').insert({
      user_id: user.id,
      client_id: clientId || null,
      description: desc || 'Sans titre',
      started_at: startTime.toISOString(),
      stopped_at: stopped.toISOString(),
      duration_minutes: minutes,
      daily_rate: dailyRate,
      amount,
      billable,
    });
    setElapsed(0);
    setStartTime(null);
    load();
  }

  async function addManual(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !manualStart || !manualEnd) return;
    const s = new Date(manualStart);
    const t = new Date(manualEnd);
    const minutes = Math.round((t.getTime() - s.getTime()) / 60000);
    const amount = (minutes / 480) * dailyRate;
    await supabase.from('time_entries').insert({
      user_id: user.id,
      client_id: clientId || null,
      description: desc || 'Sans titre',
      started_at: s.toISOString(),
      stopped_at: t.toISOString(),
      duration_minutes: minutes,
      daily_rate: dailyRate,
      amount,
      billable,
    });
    setManualStart(''); setManualEnd(''); setDesc('');
    load();
  }

  async function deleteEntry(id: string) {
    await supabase.from('time_entries').delete().eq('id', id);
    setEntries(prev => prev.filter(e => e.id !== id));
  }

  const totalH = entries.reduce((s, e) => s + (e.duration_minutes ?? 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Suivi du temps</h1>
        <p className="text-sm text-gray-500 mt-0.5">Total: {formatDuration(totalH)}</p>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
        <h2 className="font-semibold text-gray-800">Chronomètre</h2>
        <div className="flex items-center gap-4">
          <div className="text-4xl font-mono font-bold text-gray-900 tabular-nums min-w-32">
            {String(Math.floor(elapsed / 3600)).padStart(2, '0')}:{String(Math.floor((elapsed % 3600) / 60)).padStart(2, '0')}:{String(elapsed % 60).padStart(2, '0')}
          </div>
          {!running ? (
            <button onClick={startTimer} className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 transition-colors">
              <Play className="w-4 h-4" /> Démarrer
            </button>
          ) : (
            <button onClick={stopTimer} className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-red-500 hover:bg-red-600 transition-colors">
              <Square className="w-4 h-4" /> Arrêter
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className={labelCls}>Description</label>
            <input value={desc} onChange={e => setDesc(e.target.value)} placeholder="Tâche en cours…" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Client</label>
            <select value={clientId} onChange={e => setClientId(e.target.value)} className={inputCls}>
              <option value="">Aucun</option>
              {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>TJM (€/jour)</label>
            <input type="number" min="0" value={dailyRate} onChange={e => setDailyRate(parseInt(e.target.value) || 0)} className={inputCls} />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer select-none">
          <input type="checkbox" checked={billable} onChange={e => setBillable(e.target.checked)} className="rounded border-gray-300 text-teal-600" />
          Facturable
        </label>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
        <h2 className="font-semibold text-gray-800">Saisie manuelle</h2>
        <form onSubmit={addManual} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Début</label>
            <input type="datetime-local" value={manualStart} onChange={e => setManualStart(e.target.value)} required className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Fin</label>
            <input type="datetime-local" value={manualEnd} onChange={e => setManualEnd(e.target.value)} required className={inputCls} />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <button type="submit" className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 transition-colors">Ajouter</button>
          </div>
        </form>
      </div>

      {loading ? (
        <div className="text-center py-8 text-gray-400 text-sm">Chargement…</div>
      ) : entries.length === 0 ? (
        <div className="text-center py-8 text-gray-400 text-sm">Aucune entrée de temps.</div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="text-left px-6 py-3.5 text-xs font-semibold text-gray-400 uppercase tracking-wide">Description</th>
                <th className="text-left px-6 py-3.5 text-xs font-semibold text-gray-400 uppercase tracking-wide hidden sm:table-cell">Date</th>
                <th className="text-right px-6 py-3.5 text-xs font-semibold text-gray-400 uppercase tracking-wide">Durée</th>
                <th className="text-right px-6 py-3.5 text-xs font-semibold text-gray-400 uppercase tracking-wide hidden md:table-cell">Montant</th>
                <th className="px-6 py-3.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {entries.map(e => (
                <tr key={e.id} className="hover:bg-gray-50 transition-colors group">
                  <td className="px-6 py-3.5">
                    <div className="font-medium text-gray-900">{e.description}</div>
                    <div className="text-xs text-gray-400">{e.clients?.name ?? ''} {!e.billable && '· Non facturable'}</div>
                  </td>
                  <td className="px-6 py-3.5 text-gray-500 hidden sm:table-cell">{formatDate(e.started_at)}</td>
                  <td className="px-6 py-3.5 text-right text-gray-700 font-medium">{e.stopped_at ? formatDuration(e.duration_minutes) : 'En cours…'}</td>
                  <td className="px-6 py-3.5 text-right text-gray-700 hidden md:table-cell">
                    {e.billable ? new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(e.amount) : '—'}
                  </td>
                  <td className="px-6 py-3.5">
                    <button onClick={() => deleteEntry(e.id)} className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-600 transition-all">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
