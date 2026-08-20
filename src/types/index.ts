export type PredictionLabel =
  | 'NORMAL'
  | 'DoS'
  | 'Brute Force'
  | 'Port Scan'
  | 'Botnet'
  | 'Other Attack';

export type Severity = 'Normal' | 'Low' | 'Medium' | 'High' | 'Critical';

export interface TrafficFeatures {
  source_ip: string;
  destination_ip: string;
  source_port: number;
  destination_port: number;
  protocol: string;
  packet_length: number;
  flow_duration: number;
  num_packets: number;
  num_bytes: number;
  tcp_flags?: string;
  flow_packets_per_second?: number;
  flow_bytes_per_second?: number;
}

export interface PredictionResult {
  prediction: PredictionLabel;
  confidence: number;
  attack_type: string | null;
  severity: Severity;
  is_mock: boolean;
  model_version: string;
  explanation: string;
}

export interface DetectionRecord {
  id: string;
  timestamp: string;
  source_ip: string;
  destination_ip: string;
  source_port: number | null;
  destination_port: number | null;
  protocol: string | null;
  packet_length: number | null;
  flow_duration: number | null;
  num_packets: number | null;
  num_bytes: number | null;
  prediction: string;
  confidence: number;
  attack_type: string | null;
  severity: string;
  analysis_type: string;
  created_at: string;
}

export interface BatchPredictionRow {
  timestamp: string;
  source_ip: string;
  destination_ip: string;
  protocol: string;
  source_port: number;
  destination_port: number;
  prediction: PredictionLabel;
  confidence: number;
  threat_level: Severity;
}

export interface ModelInfo {
  dataset_name: string;
  training_samples: number;
  features_used: string[];
  algorithm: string;
  training_accuracy: number;
  testing_accuracy: number;
  precision: number;
  recall: number;
  f1_score: number;
  model_version: string;
  status: string;
  description: string;
}
