import type { ReactNode } from 'react';
import type { Severity } from '@/types';

interface BadgeProps {
  children: ReactNode;
  variant?: 'default' | 'success' | 'danger' | 'warning' | 'info';
  className?: string;
}

export function Badge({ children, variant = 'default', className = '' }: BadgeProps) {
  const variants = {
    default: 'bg-slate-700/50 text-slate-300 border-slate-600/50',
    success: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
    danger: 'bg-red-500/10 text-red-400 border-red-500/30',
    warning: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
    info: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${variants[variant]} ${className}`}
    >
      {children}
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: Severity | string }) {
  const s = severity as string;
  const variant =
    s === 'Critical' ? 'danger' :
    s === 'High' ? 'danger' :
    s === 'Medium' ? 'warning' :
    s === 'Low' ? 'info' :
    'success';
  return <Badge variant={variant}>{s}</Badge>;
}

export function PredictionBadge({ prediction }: { prediction: string }) {
  const variant = prediction === 'NORMAL' ? 'success' : 'danger';
  return <Badge variant={variant}>{prediction}</Badge>;
}
