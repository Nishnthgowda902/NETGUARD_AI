import { useEffect, useState, useMemo } from 'react';
import { History, Search, Filter, Trash2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge, PredictionBadge, SeverityBadge } from '@/components/ui/Badge';
import { SelectField } from '@/components/ui/Input';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { supabase } from '@/lib/supabase';
import type { DetectionRecord } from '@/types';

type FilterType = 'all' | 'normal' | 'malicious';
type AttackFilter = 'all' | 'DoS' | 'Brute Force' | 'Port Scan' | 'Botnet' | 'Other Attack';
type SeverityFilter = 'all' | 'Normal' | 'Low' | 'Medium' | 'High' | 'Critical';

export function DetectionHistory() {
  const [records, setRecords] = useState<DetectionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<FilterType>('all');
  const [attackFilter, setAttackFilter] = useState<AttackFilter>('all');
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('all');

  useEffect(() => {
    loadRecords();
  }, []);

  async function loadRecords() {
    const { data } = await supabase
      .from('detection_history')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(500);
    setRecords((data as DetectionRecord[]) || []);
    setLoading(false);
  }

  async function deleteRecord(id: string) {
    await supabase.from('detection_history').delete().eq('id', id);
    setRecords((prev) => prev.filter((r) => r.id !== id));
  }

  const filtered = useMemo(() => {
    return records.filter((r) => {
      if (filterType === 'normal' && r.prediction !== 'NORMAL') return false;
      if (filterType === 'malicious' && r.prediction === 'NORMAL') return false;
      if (attackFilter !== 'all' && r.prediction !== attackFilter) return false;
      if (severityFilter !== 'all' && r.severity !== severityFilter) return false;
      if (search) {
        const q = search.toLowerCase();
        return (
          r.source_ip.toLowerCase().includes(q) ||
          r.destination_ip.toLowerCase().includes(q) ||
          r.prediction.toLowerCase().includes(q) ||
          (r.attack_type?.toLowerCase().includes(q) ?? false)
        );
      }
      return true;
    });
  }, [records, filterType, attackFilter, severityFilter, search]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Filters */}
      <Card title="Filter Detection History" icon={<Filter className="h-5 w-5" />}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Search</label>
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="text"
                placeholder="IP, prediction, attack..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-lg border border-slate-700/50 bg-slate-900/50 pl-9 pr-3 py-2 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-cyan-500/50"
              />
            </div>
          </div>
          <SelectField
            label="Traffic Type"
            options={['all', 'normal', 'malicious']}
            value={filterType}
            onChange={(e) => setFilterType(e.target.value as FilterType)}
          />
          <SelectField
            label="Attack Type"
            options={['all', 'DoS', 'Brute Force', 'Port Scan', 'Botnet', 'Other Attack']}
            value={attackFilter}
            onChange={(e) => setAttackFilter(e.target.value as AttackFilter)}
          />
          <SelectField
            label="Severity"
            options={['all', 'Normal', 'Low', 'Medium', 'High', 'Critical']}
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as SeverityFilter)}
          />
        </div>
        <div className="mt-3 text-xs text-slate-500">
          Showing {filtered.length} of {records.length} records
        </div>
      </Card>

      {/* Table */}
      <Card title="Detection Records" subtitle="All AI predictions stored in database" icon={<History className="h-5 w-5" />}>
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <History className="h-10 w-10 text-slate-600" />
            <p className="mt-3 text-sm text-slate-400">No records found</p>
            <p className="text-xs text-slate-500">Try adjusting your filters or run a new analysis</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-700/50 text-left text-xs text-slate-400">
                  <th className="px-3 py-3 font-medium">Timestamp</th>
                  <th className="px-3 py-3 font-medium">Traffic Info</th>
                  <th className="px-3 py-3 font-medium">AI Prediction</th>
                  <th className="px-3 py-3 font-medium">Confidence</th>
                  <th className="px-3 py-3 font-medium">Attack Type</th>
                  <th className="px-3 py-3 font-medium">Severity</th>
                  <th className="px-3 py-3 font-medium"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr
                    key={r.id}
                    className="border-b border-slate-800/50 text-slate-300 transition-colors hover:bg-slate-800/30"
                  >
                    <td className="px-3 py-3 text-xs text-slate-400">
                      {new Date(r.created_at).toLocaleString()}
                    </td>
                    <td className="px-3 py-3">
                      <div className="text-xs">
                        <span className="font-mono text-slate-300">{r.source_ip}</span>
                        <span className="text-slate-600"> → </span>
                        <span className="font-mono text-slate-300">{r.destination_ip}</span>
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {r.protocol} · {r.source_port} → {r.destination_port}
                      </div>
                    </td>
                    <td className="px-3 py-3"><PredictionBadge prediction={r.prediction} /></td>
                    <td className="px-3 py-3">
                      <span className="text-xs font-medium text-cyan-400">{r.confidence}%</span>
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-400">{r.attack_type || '—'}</td>
                    <td className="px-3 py-3"><SeverityBadge severity={r.severity} /></td>
                    <td className="px-3 py-3">
                      <button
                        onClick={() => deleteRecord(r.id)}
                        className="text-slate-500 transition-colors hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
