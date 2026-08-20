import { useState } from 'react';
import {
  ScanSearch,
  ShieldCheck,
  AlertTriangle,
  Cpu,
  ArrowRight,
  Info,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { TextField, SelectField } from '@/components/ui/Input';
import { Badge, PredictionBadge, SeverityBadge } from '@/components/ui/Badge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { predictTraffic } from '@/lib/predictApi';
import { supabase } from '@/lib/supabase';
import type { PredictionResult, TrafficFeatures } from '@/types';

const PROTOCOLS = ['TCP', 'UDP', 'ICMP', 'HTTP', 'HTTPS', 'DNS', 'FTP', 'SSH'];

export function TrafficAnalyzer() {
  const [features, setFeatures] = useState<TrafficFeatures>({
    source_ip: '',
    destination_ip: '',
    source_port: 0,
    destination_port: 0,
    protocol: 'TCP',
    packet_length: 0,
    flow_duration: 0,
    num_packets: 0,
    num_bytes: 0,
    flow_packets_per_second: 0,
    flow_bytes_per_second: 0,
  });
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function update<K extends keyof TrafficFeatures>(key: K, value: TrafficFeatures[K]) {
    setFeatures((prev) => ({ ...prev, [key]: value }));
  }

  async function handleAnalyze() {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const prediction = await predictTraffic(features);
      setResult(prediction);

      // Save to Supabase
      await supabase.from('detection_history').insert({
        source_ip: features.source_ip,
        destination_ip: features.destination_ip,
        source_port: features.source_port || null,
        destination_port: features.destination_port || null,
        protocol: features.protocol,
        packet_length: features.packet_length || null,
        flow_duration: features.flow_duration || null,
        num_packets: features.num_packets || null,
        num_bytes: features.num_bytes || null,
        prediction: prediction.prediction,
        confidence: prediction.confidence,
        attack_type: prediction.attack_type,
        severity: prediction.severity,
        analysis_type: 'single',
      });
    } catch (err) {
      setError('Failed to analyze traffic. Please check your inputs and try again.');
    } finally {
      setLoading(false);
    }
  }

  function fillExample() {
    setFeatures({
      source_ip: '192.168.1.105',
      destination_ip: '10.0.0.50',
      source_port: 45678,
      destination_port: 80,
      protocol: 'TCP',
      packet_length: 1500,
      flow_duration: 500,
      num_packets: 2000,
      num_bytes: 3000000,
      flow_packets_per_second: 4000,
      flow_bytes_per_second: 6000000,
    });
  }

  const isMalicious = result && result.prediction !== 'NORMAL';

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Input form */}
        <Card title="Network Traffic Features" subtitle="Enter traffic parameters for AI analysis" icon={<ScanSearch className="h-5 w-5" />}>
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                label="Source IP Address"
                placeholder="192.168.1.100"
                value={features.source_ip}
                onChange={(e) => update('source_ip', e.target.value)}
              />
              <TextField
                label="Destination IP Address"
                placeholder="10.0.0.50"
                value={features.destination_ip}
                onChange={(e) => update('destination_ip', e.target.value)}
              />
              <TextField
                label="Source Port"
                type="number"
                placeholder="0-65535"
                value={features.source_port || ''}
                onChange={(e) => update('source_port', parseInt(e.target.value) || 0)}
              />
              <TextField
                label="Destination Port"
                type="number"
                placeholder="0-65535"
                value={features.destination_port || ''}
                onChange={(e) => update('destination_port', parseInt(e.target.value) || 0)}
              />
              <SelectField
                label="Protocol"
                options={PROTOCOLS}
                value={features.protocol}
                onChange={(e) => update('protocol', e.target.value)}
              />
              <TextField
                label="Packet Length (bytes)"
                type="number"
                placeholder="1500"
                value={features.packet_length || ''}
                onChange={(e) => update('packet_length', parseInt(e.target.value) || 0)}
              />
              <TextField
                label="Flow Duration (ms)"
                type="number"
                placeholder="5000"
                value={features.flow_duration || ''}
                onChange={(e) => update('flow_duration', parseInt(e.target.value) || 0)}
              />
              <TextField
                label="Number of Packets"
                type="number"
                placeholder="100"
                value={features.num_packets || ''}
                onChange={(e) => update('num_packets', parseInt(e.target.value) || 0)}
              />
              <TextField
                label="Number of Bytes"
                type="number"
                placeholder="150000"
                value={features.num_bytes || ''}
                onChange={(e) => update('num_bytes', parseInt(e.target.value) || 0)}
              />
              <TextField
                label="Flow Packets/s"
                type="number"
                placeholder="20"
                value={features.flow_packets_per_second || ''}
                onChange={(e) => update('flow_packets_per_second', parseFloat(e.target.value) || 0)}
              />
            </div>

            <div className="flex items-center gap-3">
              <Button onClick={handleAnalyze} disabled={loading || !features.source_ip || !features.destination_ip} size="lg">
                {loading ? <LoadingSpinner size="sm" /> : <ScanSearch className="h-4 w-4" />}
                {loading ? 'Analyzing...' : 'Analyze Traffic'}
              </Button>
              <Button variant="ghost" onClick={fillExample} disabled={loading}>
                Fill Example
              </Button>
            </div>
            {error && <p className="text-sm text-red-400">{error}</p>}
          </div>
        </Card>

        {/* Result */}
        <Card title="AI Prediction Result" subtitle="Model output and threat assessment" icon={<Cpu className="h-5 w-5" />}>
          {!result && !loading && (
            <div className="flex h-full flex-col items-center justify-center py-16 text-center">
              <Cpu className="h-12 w-12 text-slate-600" />
              <p className="mt-4 text-sm text-slate-400">No analysis yet</p>
              <p className="text-xs text-slate-500">Enter traffic features and click "Analyze Traffic" to get a prediction</p>
            </div>
          )}

          {loading && (
            <div className="flex h-full flex-col items-center justify-center py-16">
              <LoadingSpinner size="lg" />
              <p className="mt-4 text-sm text-slate-400">Running AI analysis...</p>
            </div>
          )}

          {result && !loading && (
            <div className="space-y-5">
              {/* Main prediction */}
              <div
                className={`rounded-xl border p-6 ${
                  isMalicious
                    ? 'border-red-500/30 bg-red-500/5'
                    : 'border-emerald-500/30 bg-emerald-500/5'
                }`}
              >
                <div className="flex items-center gap-4">
                  <div
                    className={`rounded-xl p-4 ${
                      isMalicious ? 'bg-red-500/10' : 'bg-emerald-500/10'
                    }`}
                  >
                    {isMalicious ? (
                      <AlertTriangle className={`h-8 w-8 text-red-400`} />
                    ) : (
                      <ShieldCheck className={`h-8 w-8 text-emerald-400`} />
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">AI Prediction</p>
                    <p className="mt-1 text-3xl font-bold text-slate-100">{result.prediction}</p>
                    {result.attack_type && (
                      <p className="mt-1 text-sm text-slate-400">Attack Type: {result.attack_type}</p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Confidence</p>
                    <p className="mt-1 text-3xl font-bold text-cyan-400">{result.confidence}%</p>
                  </div>
                </div>
              </div>

              {/* Details grid */}
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-lg border border-slate-700/40 bg-slate-900/30 p-4">
                  <p className="text-xs text-slate-400">Severity</p>
                  <div className="mt-2"><SeverityBadge severity={result.severity} /></div>
                </div>
                <div className="rounded-lg border border-slate-700/40 bg-slate-900/30 p-4">
                  <p className="text-xs text-slate-400">Model Version</p>
                  <p className="mt-2 text-sm text-slate-200">{result.model_version}</p>
                </div>
              </div>

              {/* Explanation */}
              <div className="rounded-lg border border-slate-700/40 bg-slate-900/30 p-4">
                <p className="text-xs text-slate-400">Explanation</p>
                <p className="mt-2 text-sm text-slate-300">{result.explanation}</p>
              </div>

              {/* Mock warning */}
              {result.is_mock && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">
                  <Info className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
                  <p className="text-xs text-amber-300">
                    This prediction was generated by the mock prediction service. The actual ML model has not been trained yet.
                  </p>
                </div>
              )}

              {/* Saved indicator */}
              <div className="flex items-center gap-2 text-xs text-emerald-400">
                <ArrowRight className="h-3 w-3" />
                Result saved to Detection History
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
