import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  FileText,
  CreditCard,
  Briefcase,
  Clock,
  RefreshCw,
  LogOut,
  Menu,
  X,
  ChevronRight,
  Settings,
  Building2,
  BarChart2,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useCompany } from '../contexts/CompanyContext';
import { useProfile, PLAN_FEATURES } from '../contexts/ProfileContext';

const NAV_ITEMS = [
  { to: '/', label: 'Tableau de bord', icon: LayoutDashboard },
  { to: '/clients', label: 'Clients', icon: Users },
  { to: '/invoices', label: 'Factures', icon: FileText },
  { to: '/payments', label: 'Paiements', icon: CreditCard },
  { to: '/services', label: 'Services', icon: Briefcase },
  { to: '/time', label: 'Suivi du temps', icon: Clock },
  { to: '/subscriptions', label: 'Abonnements', icon: RefreshCw },
  { to: '/bilan', label: 'Bilan clients', icon: BarChart2 },
];

const PLAN_BADGE: Record<string, string> = {
  free:    'bg-gray-500/20 text-gray-300',
  starter: 'bg-blue-500/20 text-blue-300',
  pro:     'bg-amber-500/20 text-amber-300',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  const { user, signOut } = useAuth();
  const { company } = useCompany();
  const { isAdmin, plan } = useProfile();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const primaryColor = company?.primary_color || '#0f766e';
  const secondaryColor = company?.secondary_color || '#134e4a';
  const fontFamily = company?.font_family || 'Inter';
  const companyName = company?.company_name || 'Facturo';
  const logoUrl = company?.logo_url || '';

  return (
    <div className="min-h-screen bg-gray-50 flex" style={{ fontFamily }}>
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/40 z-20 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      <aside
        className={`fixed top-0 left-0 h-full w-64 z-30 flex flex-col transition-transform duration-300
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 lg:static`}
        style={{ background: secondaryColor }}
      >
        <div className="flex items-center gap-3 px-6 py-5 border-b border-white/10">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 overflow-hidden"
            style={{ background: primaryColor }}
          >
            {logoUrl ? (
              <img src={logoUrl} alt="Logo" className="w-full h-full object-contain p-0.5" />
            ) : (
              <Building2 className="w-4 h-4 text-white" />
            )}
          </div>
          <span className="text-white font-semibold text-base tracking-tight truncate" style={{ fontFamily }}>
            {companyName}
          </span>
          <button className="ml-auto lg:hidden text-white/40 hover:text-white shrink-0" onClick={() => setSidebarOpen(false)}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 py-4 px-3 space-y-0.5 overflow-y-auto">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
            const active = location.pathname === to || (to !== '/' && location.pathname.startsWith(to));
            return (
              <Link
                key={to}
                to={to}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  active ? 'text-white shadow-sm' : 'text-white/60 hover:text-white hover:bg-white/10'
                }`}
                style={active ? { background: primaryColor } : undefined}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {label}
                {active && <ChevronRight className="w-3.5 h-3.5 ml-auto" />}
              </Link>
            );
          })}

          {isAdmin && (
            <div className="pt-2 mt-2 border-t border-white/10">
              <Link
                to="/admin"
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  location.pathname === '/admin' ? 'text-white shadow-sm' : 'text-white/60 hover:text-white hover:bg-white/10'
                }`}
                style={location.pathname === '/admin' ? { background: primaryColor } : undefined}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                Administration
                {location.pathname === '/admin' && <ChevronRight className="w-3.5 h-3.5 ml-auto" />}
              </Link>
            </div>
          )}
        </nav>

        <div className="px-3 pb-3 space-y-0.5 border-t border-white/10 pt-3">
          <Link
            to="/settings"
            onClick={() => setSidebarOpen(false)}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
              location.pathname === '/settings' ? 'text-white' : 'text-white/60 hover:text-white hover:bg-white/10'
            }`}
            style={location.pathname === '/settings' ? { background: primaryColor } : undefined}
          >
            <Settings className="w-4 h-4 shrink-0" />
            Paramètres
            {location.pathname === '/settings' && <ChevronRight className="w-3.5 h-3.5 ml-auto" />}
          </Link>
        </div>

        <div className="px-4 py-4 border-t border-white/10">
          <div className="flex items-center gap-2 mb-2">
            <div className="text-xs text-white/40 truncate flex-1">{user?.email}</div>
            <span className={`text-xs font-medium px-2 py-0.5 rounded-full shrink-0 ${PLAN_BADGE[plan] ?? PLAN_BADGE.free}`}>
              {PLAN_FEATURES[plan].label}
            </span>
          </div>
          <button onClick={signOut} className="flex items-center gap-2 text-white/50 hover:text-white text-sm transition-colors">
            <LogOut className="w-4 h-4" />
            Déconnexion
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-10 bg-white border-b border-gray-200 px-4 h-14 flex items-center gap-3 lg:px-6">
          <button className="lg:hidden text-gray-500 hover:text-gray-900" onClick={() => setSidebarOpen(true)}>
            <Menu className="w-5 h-5" />
          </button>
          <div className="ml-auto" />
        </header>
        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
