import React from 'react';
import { Lock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useProfile, PLAN_FEATURES, type Plan } from '../contexts/ProfileContext';

interface PlanGateProps {
  require: Plan;
  children: React.ReactNode;
  inline?: boolean;
}

const PLAN_ORDER: Plan[] = ['free', 'starter', 'pro'];

function planIndex(p: Plan) { return PLAN_ORDER.indexOf(p); }

export function PlanGate({ require: required, children, inline = false }: PlanGateProps) {
  const { plan } = useProfile();
  if (planIndex(plan) >= planIndex(required)) return <>{children}</>;

  if (inline) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 text-xs font-medium">
        <Lock className="w-3 h-3" />
        {PLAN_FEATURES[required].label}
      </span>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-20 text-center gap-4">
      <div className="w-14 h-14 rounded-2xl bg-amber-50 flex items-center justify-center">
        <Lock className="w-6 h-6 text-amber-500" />
      </div>
      <div>
        <h3 className="text-base font-semibold text-gray-800">Fonctionnalité {PLAN_FEATURES[required].label}</h3>
        <p className="text-sm text-gray-500 mt-1 max-w-xs">
          Cette fonctionnalité est disponible à partir du plan <strong>{PLAN_FEATURES[required].label}</strong>.
        </p>
      </div>
      <Link
        to="/settings"
        className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white text-sm font-medium rounded-xl transition-colors"
      >
        Voir les plans
      </Link>
    </div>
  );
}
