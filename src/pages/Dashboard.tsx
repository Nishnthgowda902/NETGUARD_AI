import { useEffect, useState, useMemo } from 'react';
import {
  Activity,
  ShieldCheck,
  AlertTriangle,
  TrendingUp,
  Gauge,
  ShieldAlert,
  ChevronRight,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { Card, StatCard } from '@/components/ui/Card';
import { Badge, PredictionBadge, SeverityBadge } from '@/components/ui/Badge';
import { supabase } from '@/lib/supabase';
import type { DetectionRecord } from '@/types';

const ATTACK_COLORS: Record<string, string> = {
  NORMAL: '#10b981',
  DoS: '#ef4444',
  'Brute Force': '#f59e0b',
  'Port Scan': '#06b6d4',
  Botnet: '#8b5cf6',
  'Other Attack': '#ec4899',
};

export function Dashboard() {
  const [records, setRecords] = useState<DetectionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    const { data } = await supabase
      .from('detection_history')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(500);
    setRecords((data as DetectionRecord[]) || []);
    setLoading(false);
  }

  const stats = useMemo(() => {
    const total = records.length;
    const normal = records.filter((r) => r.prediction === 'NORMAL').length;
    const malicious = total - normal;
    const detectionRate = total > 0 ? ((malicious / total) * 100).toFixed(1) : '0';
    const highSeverity = records.filter(
      (r) => r.severity === 'High' || r.severity === 'Critical'
    ).length;

    const attackCounts: Record<string, number> = {};
    records.forEach((r) => {
      if (r.prediction !== 'NORMAL') {
        attackCounts[r.prediction] = (attackCounts[r.prediction] || 0) + 1;
      }
    });

    return { total, normal, malicious, detectionRate, highSeverity, attackCounts };
  }, [records]);

  const trafficOverTime = useMemo(() => {
    const buckets: Record<string, { time: string; normal: number; malicious: number }> = {};
    records.forEach((r) => {
      const d = new Date(r.created_at);
      const key = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
      if (!buckets[key]) buckets[key] = { time: key, normal: 0, malicious: 0 };
      if (r.prediction === 'NORMAL') buckets[key].normal++;
      else buckets[key].malicious++;
    });
    return Object.values(buckets).slice(-12);
  }, [records]);

  const attackDistribution = useMemo(() => {
    return Object.entries(stats.attackCounts).map(([name, value]) => ({
      name,
      value,
      fill: ATTACK_COLORS[name] || '#64748b',
    }));
  }, [stats.attackCounts]);

  const recentAttacks = useMemo(
    () => records.filter((r) => r.prediction !== 'NORMAL').slice(0, 8),
    [records]
  );

  const threatLevel = stats.highSeverity > 10 ? 'Critical' : stats.highSeverity > 3 ? 'High' : stats.malicious > 0 ? 'Medium' : 'Low';

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <p className="text-sm text-slate-400">Loading dashboard...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Total Analyzed"
          value={stats.total.toLocaleString()}
          icon={<Activity className="h-5 w-5" />}
          color="blue"
          subtitle="Network connections"
        />
        <StatCard
          label="Normal Traffic"
          value={stats.normal.toLocaleString()}
          icon={<ShieldCheck className="h-5 w-5" />}
          color="green"
          trend={`${stats.total > 0 ? ((stats.normal / stats.total) * 100).toFixed(1) : 0}% of total`}
        />
        <StatCard
          label="Malicious Traffic"
          value={stats.malicious.toLocaleString()}
          icon={<AlertTriangle className="h-5 w-5" />}
          color="red"
          trend={`${stats.detectionRate}% detection rate`}
        />
        <StatCard
          label="Detection Rate"
          value={`${stats.detectionRate}%`}
          icon={<TrendingUp className="h-5 w-5" />}
          color="amber"
          subtitle="Malicious / Total"
        />
        <StatCard
          label="Threat Level"
          value={threatLevel}
          icon={<ShieldAlert className="h-5 w-5" />}
          color={threatLevel === 'Critical' || threatLevel === 'High' ? 'red' : threatLevel === 'Medium' ? 'amber' : 'green'}
        />
        <StatCard
          label="High Severity"
          value={stats.highSeverity}
          icon={<Gauge className="h-5 w-5" />}
          color="red"
          subtitle="High + Critical alerts"
        />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Traffic Analysis" subtitle="Normal vs Malicious over time" icon={<Activity className="h-5 w-5" />}>
          {trafficOverTime.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={trafficOverTime}>
                <defs>
                  <linearGradient id="normalGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="maliciousGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="time" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px', fontSize: '12px' }}
                />
                <Area type="monotone" dataKey="normal" stroke="#10b981" fill="url(#normalGrad)" strokeWidth={2} />
                <Area type="monotone" dataKey="malicious" stroke="#ef4444" fill="url(#maliciousGrad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChart />
          )}
        </Card>

        <Card title="Attack Type Distribution" subtitle="Detected attack categories" icon={<ShieldAlert className="h-5 w-5" />}>
          {attackDistribution.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={attackDistribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  innerRadius={50}
                  paddingAngle={3}
                >
                  {attackDistribution.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', color: '#94a3b8' }} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChart />
          )}
        </Card>
      </div>

      {/* Recent attacks */}
      <Card title="Recent Detected Attacks" subtitle="Latest threat detections" icon={<AlertTriangle className="h-5 w-5" />}>
        {recentAttacks.length > 0 ? (
          <div className="space-y-2">
            {recentAttacks.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between rounded-lg border border-slate-700/40 bg-slate-900/30 px-4 py-3 transition-colors hover:border-slate-600/50"
              >
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-red-500/10 p-2">
                    <AlertTriangle className="h-4 w-4 text-red-400" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <PredictionBadge prediction={r.prediction} />
                      {r.attack_type && <span className="text-xs text-slate-400">{r.attack_type}</span>}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {r.source_ip} → {r.destination_ip} · {r.protocol} · {new Date(r.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-400">{r.confidence}%</span>
                  <SeverityBadge severity={r.severity} />
                  <ChevronRight className="h-4 w-4 text-slate-600" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <ShieldCheck className="h-10 w-10 text-emerald-400/50" />
            <p className="mt-3 text-sm text-slate-400">No attacks detected yet</p>
            <p className="text-xs text-slate-500">Run the AI Traffic Analyzer to generate detections</p>
          </div>
        )}
      </Card>

      {records.length === 0 && (
        <Card>
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Activity className="h-10 w-10 text-cyan-400/50" />
            <p className="mt-3 text-sm text-slate-400">No detection data yet</p>
            <p className="text-xs text-slate-500">
              Use the AI Traffic Analyzer or Batch Data Analysis to start generating detection records.
            </p>
          </div>
        </Card>
      )}
    </div>
  );
}

function EmptyChart() {
  return (
    <div className="flex h-[280px] flex-col items-center justify-center text-center">
      <BarChart3Icon />
      <p className="mt-3 text-sm text-slate-400">No data to display</p>
      <p className="text-xs text-slate-500">Detection data will appear here after analysis</p>
    </div>
  );
}

function BarChart3Icon() {
  return (
    <svg className="h-10 w-10 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
    </svg>
  );
}
