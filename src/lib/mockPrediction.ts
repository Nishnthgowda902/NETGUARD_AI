import type { PredictionLabel, PredictionResult, Severity, TrafficFeatures } from '@/types';

/**
 * Mock prediction service.
 *
 * This module simulates the output of a trained ML model. It is intentionally
 * modular: when a real Python-trained model is connected (via the Express
 * backend /api/predict endpoint or a Supabase edge function), only this file
 * needs to be swapped out — all UI components consume the same PredictionResult
 * shape.
 *
 * The mock uses simple heuristic rules over traffic features to produce
 * realistic-looking predictions. It is NOT a real model.
 */

const ATTACK_TYPES: Record<Exclude<PredictionLabel, 'NORMAL'>, string[]> = {
  'DoS': ['Syn Flood', 'UDP Flood', 'Slowloris', 'HTTP Flood'],
  'Brute Force': ['SSH Brute Force', 'FTP Brute Force', 'Credential Stuffing'],
  'Port Scan': ['SYN Scan', 'FIN Scan', 'XMAS Scan', 'Null Scan'],
  'Botnet': ['C&C Communication', 'DGA Domain', 'Bot Heartbeat'],
  'Other Attack': ['Unknown Exploit', 'Anomalous Payload', 'Policy Violation'],
};

function severityForPrediction(prediction: PredictionLabel): Severity {
  switch (prediction) {
    case 'NORMAL':
      return 'Normal';
    case 'Port Scan':
    case 'Other Attack':
      return 'Low';
    case 'Botnet':
    case 'Brute Force':
      return 'Medium';
    case 'DoS':
      return 'High';
    default:
      return 'Low';
  }
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Generate a mock prediction from traffic features using lightweight heuristics.
 * The heuristics are NOT a real model — they just make the demo believable.
 */
export function mockPredict(features: TrafficFeatures): PredictionResult {
  let prediction: PredictionLabel = 'NORMAL';
  let confidence = 85 + Math.random() * 14; // 85-99%

  const isHighPort = features.destination_port > 1024;
  const isWellKnownPort = features.destination_port <= 1024;
  const isTcp = features.protocol.toUpperCase() === 'TCP';
  const isUdp = features.protocol.toUpperCase() === 'UDP';
  const shortFlow = features.flow_duration < 1000;
  const manyPackets = features.num_packets > 500;
  const largePayload = features.num_bytes > 100000;

  // Heuristic rules (mock only)
  if (manyPackets && shortFlow && (isTcp || isUdp)) {
    prediction = 'DoS';
    confidence = 90 + Math.random() * 9;
  } else if (features.num_packets <= 5 && isTcp && isHighPort) {
    prediction = 'Port Scan';
    confidence = 80 + Math.random() * 18;
  } else if (isWellKnownPort && features.num_packets > 50 && features.flow_duration > 5000) {
    prediction = 'Brute Force';
    confidence = 78 + Math.random() * 20;
  } else if (features.flow_bytes_per_second && features.flow_bytes_per_second < 100 && features.num_packets > 20) {
    prediction = 'Botnet';
    confidence = 75 + Math.random() * 20;
  } else if (largePayload && Math.random() > 0.7) {
    prediction = 'Other Attack';
    confidence = 70 + Math.random() * 25;
  } else {
    prediction = 'NORMAL';
    confidence = 88 + Math.random() * 11;
  }

  const severity = severityForPrediction(prediction);
  const attack_type =
    prediction === 'NORMAL'
      ? null
      : pickRandom(ATTACK_TYPES[prediction]);

  return {
    prediction,
    confidence: Math.round(confidence * 100) / 100,
    attack_type,
    severity,
    is_mock: true,
    model_version: 'mock-v0.1.0',
    explanation:
      prediction === 'NORMAL'
        ? 'Traffic pattern matches normal baseline behavior. No anomalous indicators detected.'
        : `Traffic features indicate patterns consistent with ${prediction}. Multiple indicators triggered the classification.`,
  };
}

export { severityForPrediction };
