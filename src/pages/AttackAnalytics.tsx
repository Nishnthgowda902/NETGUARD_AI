import { useEffect, useState, useMemo } from 'react';
import {
  BarChart3,
  Activity,
  Gauge,
  Network,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { Card } from '@/components/ui/Card';
import { supabase } from '@/lib/supabase';
import type { DetectionRecord } from '@/types';

const COLORS = ['#10b981', '#ef4444', '#f59e0b', '#06b6d4', '#8b5cf6', '#ec4899', '#3b82f6'];

export function AttackAnalytics() {
  const [records, setRecords] = useState<DetectionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from('detection_history')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(1000)
      .then(({ data }) => {
        setRecords((data as DetectionRecord[]) || []);
        setLoading(false);
      });
  }, []);

  const normalVsMalicious = useMemo(() => {
    const normal = records.filter((r) => r.prediction === 'NORMAL').length;
    const malicious = records.length - normal;
    return [
      { name: 'Normal', value: normal, fill: '#10b981' },
      { name: 'Malicious', value: malicious, fill: '#ef4444' },
    ];
  }, [records]);

  const attackTypes = useMemo(() => {
    const counts: Record<string, number> = {};
    records.forEach((r) => {
      if (r.prediction !== 'NORMAL') {
        counts[r.prediction] = (counts[r.prediction] || 0) + 1;
      }
    });
    return Object.entries(counts).map(([name, value], i) => ({
      name,
      value,
      fill: COLORS[i % COLORS.length],
    }));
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
    return Object.values(buckets).slice(-15);
  }, [records]);

  const confidenceData = useMemo(() => {
    const ranges = [
      { range: '50-60%', min: 50, max: 60, count: 0 },
      { range: '60-70%', min: 60, max: 70, count: 0 },
      { range: '70-80%', min: 70, max: 80, count: 0 },
      { range: '80-90%', min: 80, max: 90, count: 0 },
      { range: '90-100%', min: 90, max: 101, count: 0 },
    ];
    records.forEach((r) => {
      const range = ranges.find((rng) => r.confidence >= rng.min && r.confidence < rng.max);
      if (range) range.count++;
    });
    return ranges.map((r) => ({ range: r.range, count: r.count }));
  }, [records]);

  const protocolDist = useMemo(() => {
    const counts: Record<string, number> = {};
    records.forEach((r) => {
      const proto = r.protocol || 'Unknown';
      counts[proto] = (counts[proto] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value], i) => ({
      name,
      value,
      fill: COLORS[i % COLORS.length],
    }));
  }, [records]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <p className="text-sm text-slate-400">Loading analytics...</p>
      </div>
    );
  }

  if (records.length === 0) {
    return (
      <Card>
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <BarChart3 className="h-12 w-12 text-slate-600" />
          <p className="mt-3 text-sm text-slate-400">No analytics data yet</p>
          <p className="text-xs text-slate-500">Run traffic analysis to generate charts and insights</p>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Normal vs Malicious Traffic" subtitle="Overall distribution" icon={<Activity className="h-5 w-5" />}>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie data={normalVsMalicious} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100} innerRadius={60} paddingAngle={3}>
                {normalVsMalicious.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px', fontSize: '12px' }} />
              <Legend wrapperStyle={{ fontSize: '12px', color: '#94a3b8' }} />
            </PieChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Attack Type Distribution" subtitle="Detected attack categories" icon={<BarChart3 className="h-5 w-5" />}>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={attackTypes}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="name" stroke="#64748b" fontSize={11} angle={-15} textAnchor="end" height={60} />
              <YAxis stroke="#64748b" fontSize={11} />
              <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px', fontSize: '12px' }} />
              <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                {attackTypes.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Traffic Over Time" subtitle="Detection timeline" icon={<Activity className="h-5 w-5" />}>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={trafficOverTime}>
              <defs>
                <linearGradient id="aNormal" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="aMalicious" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ef4444" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="time" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} />
              <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px', fontSize: '12px' }} />
              <Legend wrapperStyle={{ fontSize: '12px', color: '#94a3b8' }} />
              <Area type="monotone" dataKey="normal" stroke="#10b981" fill="url(#aNormal)" strokeWidth={2} />
              <Area type="monotone" dataKey="malicious" stroke="#ef4444" fill="url(#aMalicious)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Detection Confidence" subtitle="Confidence score distribution" icon={<Gauge className="h-5 w-5" />}>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={confidenceData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="range" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} />
              <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px', fontSize: '12px' }} />
              <Bar dataKey="count" fill="#06b6d4" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <Card title="Protocol Distribution" subtitle="Traffic by network protocol" icon={<Network className="h-5 w-5" />}>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={protocolDist} layout="horizontal">
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
            <YAxis stroke="#64748b" fontSize={11} />
            <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px', fontSize: '12px' }} />
            <Bar dataKey="value" radius={[4, 4, 0, 0]}>
              {protocolDist.map((entry) => (
                <Cell key={entry.name} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </Card>
    </div>
  );
}
