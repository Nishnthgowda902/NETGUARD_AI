/**
 * Modular prediction service.
 *
 * Replace predictTraffic with a call to a Python/FastAPI or Flask model
 * service when the trained model is ready. The route contract stays stable.
 */

const ATTACK_TYPES = {
  DoS: ['Syn Flood', 'UDP Flood', 'Slowloris'],
  'Brute Force': ['SSH Brute Force', 'FTP Brute Force'],
  'Port Scan': ['SYN Scan', 'FIN Scan', 'XMAS Scan'],
  Botnet: ['C&C Communication', 'DGA Domain'],
  'Other Attack': ['Unknown Exploit', 'Anomalous Payload'],
};

function predictTraffic(features) {
  const packets = Number(features.num_packets || 0);
  const duration = Number(features.flow_duration || 0);
  const destinationPort = Number(features.destination_port || 0);
  const protocol = String(features.protocol || '').toUpperCase();
  let prediction = 'NORMAL';
  let confidence = 90;

  if (packets > 500 && duration < 1000 && ['TCP', 'UDP'].includes(protocol)) {
    prediction = 'DoS';
    confidence = 94;
  } else if (packets <= 5 && destinationPort > 1024 && protocol === 'TCP') {
    prediction = 'Port Scan';
    confidence = 86;
  } else if (destinationPort <= 1024 && packets > 50 && duration > 5000) {
    prediction = 'Brute Force';
    confidence = 83;
  }

  const attackType = prediction === 'NORMAL' ? null : ATTACK_TYPES[prediction][0];
  const severity = prediction === 'NORMAL' ? 'Normal' : prediction === 'DoS' ? 'High' : prediction === 'Brute Force' || prediction === 'Botnet' ? 'Medium' : 'Low';

  return {
    prediction,
    confidence,
    attack_type: attackType,
    severity,
    is_mock: true,
    model_version: 'mock-v0.1.0',
    explanation: prediction === 'NORMAL'
      ? 'Traffic pattern matches the normal baseline. No anomalous indicators detected.'
      : `Traffic features indicate patterns consistent with ${prediction}. This is a mock prediction until the trained model is connected.`,
  };
}

export { predictTraffic };
