import React, { useEffect, useState, useCallback } from 'react';
import { Users, ShieldCheck, ShieldOff, Crown, TrendingUp, UserCheck, UserX, ChevronDown } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatDate } from '../lib/format';
import type { Profile } from '../lib/database.types';
import { PLAN_FEATURES, type Plan } from '../contexts/ProfileContext';

type ProfileWithEmail = Profile & { email?: string };

const PLAN_COLORS: Record<Plan, string> = {
  free:    'bg-gray-100 text-gray-600',
  starter: 'bg-blue-100 text-blue-700',
  pro:     'bg-amber-100 text-amber-700',
};

const PLAN_OPTIONS: Plan[] = ['free', 'starter', 'pro'];

export default function AdminPage() {
  const [profiles, setProfiles] = useState<ProfileWithEmail[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [stats, setStats] = useState({ total: 0, active: 0, pro: 0, starter: 0 });

  const load = useCallback(async () => {
    setLoading(true);
    const { data: profileData } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });

    if (profileData) {
      setProfiles(profileData);
      setStats({
        total: profileData.length,
        active: profileData.filter(p => p.is_active).length,
        pro: profileData.filter(p => p.plan === 'pro').length,
        starter: profileData.filter(p => p.plan === 'starter').length,
      });
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function toggleActive(profile: ProfileWithEmail) {
    setSaving(profile.id);
    await supabase.from('profiles').update({ is_active: !profile.is_active }).eq('id', profile.id);
    setProfiles(prev => prev.map(p => p.id === profile.id ? { ...p, is_active: !p.is_active } : p));
    setStats(prev => ({
      ...prev,
      active: prev.active + (profile.is_active ? -1 : 1),
    }));
    setSaving(null);
  }

  async function changePlan(profile: ProfileWithEmail, plan: Plan) {
    setSaving(profile.id);
    await supabase.from('profiles').update({ plan }).eq('id', profile.id);
    setProfiles(prev => prev.map(p => p.id === profile.id ? { ...p, plan } : p));
    setSaving(null);
  }

  async function toggleRole(profile: ProfileWithEmail) {
    const newRole = profile.role === 'admin' ? 'user' : 'admin';
    setSaving(profile.id);
    await supabase.from('profiles').update({ role: newRole }).eq('id', profile.id);
    setProfiles(prev => prev.map(p => p.id === profile.id ? { ...p, role: newRole } : p));
    setSaving(null);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Administration</h1>
        <p className="text-sm text-gray-500 mt-1">Gestion des abonnés et des accès</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Abonnés total', value: stats.total, icon: Users, color: 'text-gray-700', bg: 'bg-gray-50' },
          { label: 'Comptes actifs', value: stats.active, icon: UserCheck, color: 'text-emerald-700', bg: 'bg-emerald-50' },
          { label: 'Plan Starter', value: stats.starter, icon: TrendingUp, color: 'text-blue-700', bg: 'bg-blue-50' },
          { label: 'Plan Pro', value: stats.pro, icon: Crown, color: 'text-amber-700', bg: 'bg-amber-50' },
        ].map(({ label, value, icon: Icon, color, bg }) => (
          <div key={label} className={`${bg} rounded-2xl p-4 flex items-center gap-3`}>
            <div className={`${color} shrink-0`}><Icon className="w-5 h-5" /></div>
            <div>
              <div className={`text-2xl font-bold ${color}`}>{value}</div>
              <div className="text-xs text-gray-500 mt-0.5">{label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-gray-400" />
          <h2 className="text-sm font-semibold text-gray-700">Liste des abonnés</h2>
        </div>

        {loading ? (
          <div className="py-16 text-center text-sm text-gray-400">Chargement…</div>
        ) : profiles.length === 0 ? (
          <div className="py-16 text-center text-sm text-gray-400">Aucun abonné trouvé</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                  <th className="px-6 py-3 text-left">Utilisateur</th>
                  <th className="px-6 py-3 text-left">Inscription</th>
                  <th className="px-6 py-3 text-left">Plan</th>
                  <th className="px-6 py-3 text-left">Statut</th>
                  <th className="px-6 py-3 text-left">Rôle</th>
                  <th className="px-6 py-3 text-left">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {profiles.map(profile => (
                  <tr key={profile.id} className={`transition-colors ${saving === profile.id ? 'opacity-50' : 'hover:bg-gray-50'}`}>
                    <td className="px-6 py-4">
                      <div className="font-medium text-gray-900">{profile.full_name || '—'}</div>
                      <div className="text-xs text-gray-400 mt-0.5">{profile.company_name || '—'}</div>
                    </td>
                    <td className="px-6 py-4 text-gray-500">{formatDate(profile.created_at)}</td>
                    <td className="px-6 py-4">
                      <PlanSelector
                        current={profile.plan as Plan}
                        disabled={saving === profile.id}
                        onChange={plan => changePlan(profile, plan)}
                      />
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                        profile.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${profile.is_active ? 'bg-emerald-500' : 'bg-red-400'}`} />
                        {profile.is_active ? 'Actif' : 'Suspendu'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${
                        profile.role === 'admin' ? 'bg-rose-50 text-rose-700' : 'bg-gray-100 text-gray-600'
                      }`}>
                        {profile.role === 'admin' ? <ShieldCheck className="w-3 h-3" /> : <Users className="w-3 h-3" />}
                        {profile.role === 'admin' ? 'Admin' : 'Utilisateur'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => toggleActive(profile)}
                          disabled={saving === profile.id}
                          title={profile.is_active ? 'Suspendre' : 'Activer'}
                          className={`p-1.5 rounded-lg transition-colors ${
                            profile.is_active
                              ? 'text-red-400 hover:bg-red-50 hover:text-red-600'
                              : 'text-emerald-500 hover:bg-emerald-50 hover:text-emerald-700'
                          }`}
                        >
                          {profile.is_active ? <ShieldOff className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                        </button>
                        <button
                          onClick={() => toggleRole(profile)}
                          disabled={saving === profile.id}
                          title={profile.role === 'admin' ? 'Rétrograder en utilisateur' : 'Promouvoir admin'}
                          className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-colors"
                        >
                          <ShieldCheck className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function PlanSelector({ current, disabled, onChange }: { current: Plan; disabled: boolean; onChange: (p: Plan) => void }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        disabled={disabled}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${PLAN_COLORS[current]} hover:opacity-80`}
      >
        {PLAN_FEATURES[current].label}
        <ChevronDown className="w-3 h-3" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-full mt-1 z-20 bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden min-w-[120px]">
            {PLAN_OPTIONS.map(plan => (
              <button
                key={plan}
                onClick={() => { onChange(plan); setOpen(false); }}
                className={`w-full text-left px-3 py-2 text-xs font-medium hover:bg-gray-50 transition-colors ${
                  plan === current ? 'bg-gray-50' : ''
                }`}
              >
                <span className={`inline-flex px-2 py-0.5 rounded-full ${PLAN_COLORS[plan]}`}>
                  {PLAN_FEATURES[plan].label}
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
