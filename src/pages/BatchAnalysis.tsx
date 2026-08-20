import { useState, useRef } from 'react';
import Papa from 'papaparse';
import {
  Upload,
  FileText,
  Table,
  ShieldCheck,
  AlertTriangle,
  Database,
  Download,
  Network,
} from 'lucide-react';
import { Card, StatCard } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge, PredictionBadge, SeverityBadge } from '@/components/ui/Badge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { predictBatch } from '@/lib/predictApi';
import { supabase } from '@/lib/supabase';
import { parsePcapFile, isPcapFile } from '@/lib/pcapParser';
import type { BatchPredictionRow, PredictionLabel, Severity, TrafficFeatures } from '@/types';

interface ParsedRow {
  [key: string]: string | number;
}

export function BatchAnalysis() {
  const [rows, setRows] = useState<BatchPredictionRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileType, setFileType] = useState<'csv' | 'pcap' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState({
    total: 0,
    normal: 0,
    malicious: 0,
    attackTypes: {} as Record<string, number>,
  });
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleFileUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    await processFile(file);
  }

  async function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    const file = event.dataTransfer.files?.[0];
    if (file) {
      await processFile(file);
    }
  }

  async function processFile(file: File) {
    setError(null);
    setFileName(file.name);
    setLoading(true);

    try {
      if (isPcapFile(file.name)) {
        setFileType('pcap');
        await processPcap(file);
      } else {
        setFileType('csv');
        await processCsv(file);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process file.');
      setLoading(false);
    }
  }

  async function processCsv(file: File) {
    Papa.parse<ParsedRow>(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        try {
          await processBatch(results.data);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Failed to process CSV.');
          setLoading(false);
        }
      },
      error: (err) => {
        setError(err.message || 'Failed to parse CSV.');
        setLoading(false);
      },
    });
  }

  async function processPcap(file: File) {
    const flows = await parsePcapFile(file);
    if (flows.length === 0) {
      setError('No network flows could be extracted from the capture file.');
      setLoading(false);
      return;
    }

    const trafficRows: TrafficFeatures[] = flows.map((f) => ({
      source_ip: f.source_ip,
      destination_ip: f.destination_ip,
      source_port: f.source_port,
      destination_port: f.destination_port,
      protocol: f.protocol,
      packet_length: f.packet_length,
      flow_duration: f.flow_duration,
      num_packets: f.num_packets,
      num_bytes: f.num_bytes,
      flow_packets_per_second: f.flow_packets_per_second,
      flow_bytes_per_second: f.flow_bytes_per_second,
    }));

    await processBatchFromFlows(flows, trafficRows);
  }

  async function processBatch(parsedRows: ParsedRow[]) {
    const trafficRows: TrafficFeatures[] = parsedRows.map((row) => ({
      source_ip: String(row.source_ip || row['Source IP'] || row.src_ip || ''),
      destination_ip: String(row.destination_ip || row['Destination IP'] || row.dst_ip || ''),
      source_port: Number(row.source_port || row['Source Port'] || row.src_port || 0),
      destination_port: Number(row.destination_port || row['Destination Port'] || row.dst_port || 0),
      protocol: String(row.protocol || row.Protocol || 'TCP'),
      packet_length: Number(row.packet_length || row['Packet Length'] || 0),
      flow_duration: Number(row.flow_duration || row['Flow Duration'] || 0),
      num_packets: Number(row.num_packets || row['Number of Packets'] || row['Total Packets'] || 0),
      num_bytes: Number(row.num_bytes || row['Number of Bytes'] || row['Total Bytes'] || 0),
      flow_packets_per_second: Number(row.flow_packets_per_second || row['Flow Packets/s'] || 0),
      flow_bytes_per_second: Number(row.flow_bytes_per_second || row['Flow Bytes/s'] || 0),
    }));

    const flows = parsedRows.map((row) => ({
      timestamp: String(row.timestamp || row.Timestamp || new Date().toISOString()),
      source_ip: trafficRows[0]?.source_ip || '',
      destination_ip: trafficRows[0]?.destination_ip || '',
      source_port: 0,
      destination_port: 0,
      protocol: 'TCP',
      packet_length: 0,
      flow_duration: 0,
      num_packets: 0,
      num_bytes: 0,
      flow_packets_per_second: 0,
      flow_bytes_per_second: 0,
    }));

    await processBatchFromFlows(flows, trafficRows);
  }

  async function processBatchFromFlows(
    flows: Array<{
      timestamp: string;
      source_ip: string;
      destination_ip: string;
      source_port: number;
      destination_port: number;
      protocol: string;
      packet_length: number;
      flow_duration: number;
      num_packets: number;
      num_bytes: number;
      flow_packets_per_second: number;
      flow_bytes_per_second: number;
    }>,
    trafficRows: TrafficFeatures[],
  ) {
    const predictions = await predictBatch(trafficRows);

    const batchRows: BatchPredictionRow[] = flows.map((flow, i) => ({
      timestamp: flow.timestamp,
      source_ip: flow.source_ip,
      destination_ip: flow.destination_ip,
      protocol: flow.protocol,
      source_port: flow.source_port,
      destination_port: flow.destination_port,
      prediction: predictions[i].prediction,
      confidence: predictions[i].confidence,
      threat_level: predictions[i].severity,
    }));

    setRows(batchRows);

    const normal = predictions.filter((p) => p.prediction === 'NORMAL').length;
    const malicious = predictions.length - normal;
    const attackTypes: Record<string, number> = {};
    predictions.forEach((p) => {
      if (p.prediction !== 'NORMAL') {
        attackTypes[p.prediction] = (attackTypes[p.prediction] || 0) + 1;
      }
    });

    setStats({
      total: predictions.length,
      normal,
      malicious,
      attackTypes,
    });

    // Save to Supabase
    const insertRows = batchRows.map((r, i) => ({
      source_ip: r.source_ip,
      destination_ip: r.destination_ip,
      source_port: r.source_port || null,
      destination_port: r.destination_port || null,
      protocol: r.protocol,
      packet_length: trafficRows[i].packet_length || null,
      flow_duration: trafficRows[i].flow_duration || null,
      num_packets: trafficRows[i].num_packets || null,
      num_bytes: trafficRows[i].num_bytes || null,
      prediction: predictions[i].prediction,
      confidence: predictions[i].confidence,
      attack_type: predictions[i].attack_type,
      severity: predictions[i].severity,
      analysis_type: 'batch',
    }));

    const chunkSize = 100;
    for (let i = 0; i < insertRows.length; i += chunkSize) {
      await supabase.from('detection_history').insert(insertRows.slice(i, i + chunkSize));
    }

    setLoading(false);
  }

  function downloadCSV() {
    const headers = ['Timestamp', 'Source IP', 'Destination IP', 'Protocol', 'Source Port', 'Destination Port', 'Prediction', 'Confidence', 'Threat Level'];
    const csv = [
      headers.join(','),
      ...rows.map((r) =>
        [r.timestamp, r.source_ip, r.destination_ip, r.protocol, r.source_port, r.destination_port, r.prediction, r.confidence, r.threat_level].join(',')
      ),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'netguard_predictions.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Upload */}
      <Card
        title="Upload Network Traffic Dataset"
        subtitle="CSV or Wireshark capture (.pcap, .pcapng) — packets are parsed automatically"
        icon={<Upload className="h-5 w-5" />}
      >
        <div
          className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-700/50 bg-slate-900/30 px-6 py-12 text-center transition-colors hover:border-cyan-500/30"
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
        >
          <Upload className="h-10 w-10 text-slate-500" />
          <p className="mt-3 text-sm text-slate-300">Drag and drop a file here, or click to browse</p>
          <p className="mt-1 text-xs text-slate-500">
            Supports <span className="text-cyan-400">.csv</span> with flow features or{' '}
            <span className="text-cyan-400">.pcap / .pcapng</span> Wireshark captures (TCP, UDP, ICMP)
          </p>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.pcap,.pcapng,.cap,.dmp"
            onChange={handleFileUpload}
            className="hidden"
          />
          <Button variant="ghost" onClick={() => fileRef.current?.click()} disabled={loading} className="mt-4">
            <FileText className="h-4 w-4" />
            Select File
          </Button>
        </div>
        {fileName && (
          <div className="mt-4 flex items-center gap-2 text-sm text-slate-400">
            {fileType === 'pcap' ? (
              <Network className="h-4 w-4 text-cyan-400" />
            ) : (
              <FileText className="h-4 w-4 text-cyan-400" />
            )}
            {fileName}
            <Badge variant="info" className="ml-1">
              {fileType === 'pcap' ? 'Wireshark capture' : 'CSV'}
            </Badge>
          </div>
        )}
        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            <AlertTriangle className="h-4 w-4 flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </Card>

      {loading && (
        <div className="flex items-center justify-center py-12">
          <div className="flex flex-col items-center gap-3">
            <LoadingSpinner size="lg" />
            <p className="text-sm text-slate-400">
              {fileType === 'pcap' ? 'Parsing packets and extracting flows...' : 'Processing dataset...'}
            </p>
          </div>
        </div>
      )}

      {!loading && stats.total > 0 && (
        <>
          {/* Stats */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Total Records" value={stats.total.toLocaleString()} icon={<Database className="h-5 w-5" />} color="blue" />
            <StatCard label="Normal Records" value={stats.normal.toLocaleString()} icon={<ShieldCheck className="h-5 w-5" />} color="green" />
            <StatCard label="Malicious Records" value={stats.malicious.toLocaleString()} icon={<AlertTriangle className="h-5 w-5" />} color="red" />
            <StatCard
              label="Attack Categories"
              value={Object.keys(stats.attackTypes).length}
              icon={<Table className="h-5 w-5" />}
              color="amber"
            />
          </div>

          {/* Attack breakdown */}
          {Object.keys(stats.attackTypes).length > 0 && (
            <Card title="Detection Statistics" subtitle="Attack type breakdown" icon={<AlertTriangle className="h-5 w-5" />}>
              <div className="flex flex-wrap gap-3">
                {Object.entries(stats.attackTypes).map(([type, count]) => (
                  <div key={type} className="flex items-center gap-2 rounded-lg border border-slate-700/40 bg-slate-900/30 px-4 py-2">
                    <PredictionBadge prediction={type} />
                    <span className="text-sm font-semibold text-slate-200">{count}</span>
                    <span className="text-xs text-slate-500">
                      ({((count / stats.total) * 100).toFixed(1)}%)
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Results table */}
          <Card
            title="Prediction Results"
            subtitle={`${rows.length} ${fileType === 'pcap' ? 'flows' : 'records'} analyzed`}
            icon={<Table className="h-5 w-5" />}
            action={
              <Button variant="ghost" size="sm" onClick={downloadCSV}>
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </Button>
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-700/50 text-left text-xs text-slate-400">
                    <th className="px-3 py-3 font-medium">Timestamp</th>
                    <th className="px-3 py-3 font-medium">Source IP</th>
                    <th className="px-3 py-3 font-medium">Destination IP</th>
                    <th className="px-3 py-3 font-medium">Protocol</th>
                    <th className="px-3 py-3 font-medium">Src Port</th>
                    <th className="px-3 py-3 font-medium">Dst Port</th>
                    <th className="px-3 py-3 font-medium">Prediction</th>
                    <th className="px-3 py-3 font-medium">Confidence</th>
                    <th className="px-3 py-3 font-medium">Threat Level</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 100).map((row, i) => (
                    <tr
                      key={i}
                      className="border-b border-slate-800/50 text-slate-300 transition-colors hover:bg-slate-800/30"
                    >
                      <td className="px-3 py-2.5 text-xs text-slate-400">
                        {new Date(row.timestamp).toLocaleString()}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs">{row.source_ip}</td>
                      <td className="px-3 py-2.5 font-mono text-xs">{row.destination_ip}</td>
                      <td className="px-3 py-2.5">
                        <Badge variant="info">{row.protocol}</Badge>
                      </td>
                      <td className="px-3 py-2.5 text-xs">{row.source_port || '—'}</td>
                      <td className="px-3 py-2.5 text-xs">{row.destination_port || '—'}</td>
                      <td className="px-3 py-2.5"><PredictionBadge prediction={row.prediction} /></td>
                      <td className="px-3 py-2.5">
                        <span className="text-xs font-medium text-cyan-400">{row.confidence}%</span>
                      </td>
                      <td className="px-3 py-2.5"><SeverityBadge severity={row.threat_level} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {rows.length > 100 && (
                <p className="mt-3 text-center text-xs text-slate-500">
                  Showing first 100 of {rows.length} {fileType === 'pcap' ? 'flows' : 'records'}. Export CSV to view all.
                </p>
              )}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
