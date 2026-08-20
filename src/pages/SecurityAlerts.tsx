import { useEffect, useState, useMemo } from 'react';
import {
  Bell,
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  Clock,
  Info,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge, SeverityBadge } from '@/components/ui/Badge';
import { supabase } from '@/lib/supabase';
import type { DetectionRecord, Severity } from '@/types';

interface AlertEntry {
  id: string;
  message: string;
  severity: Severity;
  timestamp: string;
  source_ip: string;
  destination_ip: string;
  prediction: string;
}

export function SecurityAlerts() {
  const [records, setRecords] = useState<DetectionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from('detection_history')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100)
      .then(({ data }) => {
        setRecords((data as DetectionRecord[]) || []);
        setLoading(false);
      });
  }, []);

  const alerts = useMemo<AlertEntry[]>(() => {
    return records
      .filter((r) => r.prediction !== 'NORMAL')
      .map((r) => {
        const severity = r.severity as Severity;
        let message = '';
        if (severity === 'High' || severity === 'Critical') {
          message = `High Severity: Possible ${r.prediction} Attack Detected`;
        } else if (severity === 'Medium') {
          message = `Medium Severity: ${r.prediction} Activity Detected`;
        } else {
          message = `Low Severity: Suspicious Traffic Detected (${r.prediction})`;
        }
        return {
          id: r.id,
          message,
          severity,
          timestamp: r.created_at,
          source_ip: r.source_ip,
          destination_ip: r.destination_ip,
          prediction: r.prediction,
        };
      });
  }, [records]);

  const alertCounts = useMemo(() => {
    return {
      critical: alerts.filter((a) => a.severity === 'Critical').length,
      high: alerts.filter((a) => a.severity === 'High').length,
      medium: alerts.filter((a) => a.severity === 'Medium').length,
      low: alerts.filter((a) => a.severity === 'Low').length,
    };
  }, [alerts]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <p className="text-sm text-slate-400">Loading alerts...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Prototype notice */}
      <div className="flex items-start gap-3 rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-4">
        <Info className="h-5 w-5 shrink-0 text-cyan-400" />
        <div>
          <p className="text-sm font-medium text-cyan-400">Prototype Alert Panel</p>
          <p className="mt-1 text-xs text-slate-400">
            These alerts are generated from analysis results, not from real-time network monitoring.
            This interface demonstrates how alerts from the trained ML model would appear.
          </p>
        </div>
      </div>

      {/* Alert summary */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <AlertSummaryCard label="Critical" count={alertCounts.critical} color="red" />
        <AlertSummaryCard label="High" count={alertCounts.high} color="red" />
        <AlertSummaryCard label="Medium" count={alertCounts.medium} color="amber" />
        <AlertSummaryCard label="Low" count={alertCounts.low} color="cyan" />
      </div>

      {/* Alert feed */}
      <Card title="Security Alert Feed" subtitle="Recent threat alerts from AI analysis" icon={<Bell className="h-5 w-5" />}>
        {alerts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <ShieldCheck className="h-12 w-12 text-emerald-400/50" />
            <p className="mt-3 text-sm text-slate-400">No security alerts</p>
            <p className="text-xs text-slate-500">All clear — no threats detected in recent analysis</p>
          </div>
        ) : (
          <div className="space-y-3">
            {alerts.map((alert) => (
              <AlertCard key={alert.id} alert={alert} />
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function AlertSummaryCard({ label, count, color }: { label: string; count: number; color: 'red' | 'amber' | 'cyan' }) {
  const colors = {
    red: 'border-red-500/20 bg-red-500/5 text-red-400',
    amber: 'border-amber-500/20 bg-amber-500/5 text-amber-400',
    cyan: 'border-cyan-500/20 bg-cyan-500/5 text-cyan-400',
  };
  return (
    <div className={`rounded-xl border ${colors[color]} p-4`}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">{label}</span>
        <ShieldAlert className="h-4 w-4 opacity-50" />
      </div>
      <p className="mt-2 text-2xl font-bold">{count}</p>
    </div>
  );
}

function AlertCard({ alert }: { alert: AlertEntry }) {
  const icon =
    alert.severity === 'Critical' || alert.severity === 'High'
      ? <AlertTriangle className="h-5 w-5 text-red-400" />
      : alert.severity === 'Medium'
      ? <ShieldAlert className="h-5 w-5 text-amber-400" />
      : <Bell className="h-5 w-5 text-cyan-400" />;

  const border =
    alert.severity === 'Critical' || alert.severity === 'High'
      ? 'border-red-500/20 bg-red-500/5'
      : alert.severity === 'Medium'
      ? 'border-amber-500/20 bg-amber-500/5'
      : 'border-cyan-500/20 bg-cyan-500/5';

  return (
    <div className={`rounded-lg border ${border} p-4 transition-all hover:scale-[1.01]`}>
      <div className="flex items-start gap-3">
        <div className="mt-0.5">{icon}</div>
        <div className="flex-1">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-100">{alert.message}</p>
            <SeverityBadge severity={alert.severity} />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-400">
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {new Date(alert.timestamp).toLocaleString()}
            </span>
            <span className="font-mono">{alert.source_ip} → {alert.destination_ip}</span>
            <Badge variant="danger">{alert.prediction}</Badge>
          </div>
        </div>
      </div>
    </div>
  );
}
