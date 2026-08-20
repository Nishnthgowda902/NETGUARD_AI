/*
# Create detection_history table for NetGuard AI (single-tenant, no auth)

1. New Tables
- `detection_history`
  - `id` (uuid, primary key)
  - `timestamp` (timestamptz, default now) — when the analysis was run
  - `source_ip` (text) — source IP address of the analyzed traffic
  - `destination_ip` (text) — destination IP address
  - `source_port` (integer) — source port number
  - `destination_port` (integer) — destination port number
  - `protocol` (text) — network protocol (TCP, UDP, ICMP, etc.)
  - `packet_length` (integer) — packet length in bytes
  - `flow_duration` (bigint) — flow duration in milliseconds
  - `num_packets` (integer) — number of packets in the flow
  - `num_bytes` (bigint) — total bytes in the flow
  - `prediction` (text) — AI prediction label (NORMAL, DoS, Brute Force, Port Scan, Botnet, Other Attack)
  - `confidence` (numeric) — confidence score 0-100
  - `attack_type` (text) — specific attack category, or NULL for normal traffic
  - `severity` (text) — threat severity (Low, Medium, High, Critical, or Normal)
  - `analysis_type` (text) — whether prediction came from single analysis or batch upload
  - `created_at` (timestamptz, default now) — record creation time

2. Security
- Enable RLS on `detection_history`.
- Single-tenant app with no sign-in screen: allow anon + authenticated CRUD because data is intentionally shared/public for this SOC dashboard prototype.
*/

CREATE TABLE IF NOT EXISTS detection_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  timestamp timestamptz NOT NULL DEFAULT now(),
  source_ip text NOT NULL,
  destination_ip text NOT NULL,
  source_port integer,
  destination_port integer,
  protocol text,
  packet_length integer,
  flow_duration bigint,
  num_packets integer,
  num_bytes bigint,
  prediction text NOT NULL,
  confidence numeric(5,2) NOT NULL,
  attack_type text,
  severity text NOT NULL DEFAULT 'Normal',
  analysis_type text NOT NULL DEFAULT 'single',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE detection_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_detections" ON detection_history;
CREATE POLICY "anon_select_detections" ON detection_history FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_detections" ON detection_history;
CREATE POLICY "anon_insert_detections" ON detection_history FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_detections" ON detection_history;
CREATE POLICY "anon_update_detections" ON detection_history FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_detections" ON detection_history;
CREATE POLICY "anon_delete_detections" ON detection_history FOR DELETE
  TO anon, authenticated USING (true);

-- Index for common query patterns
CREATE INDEX IF NOT EXISTS idx_detection_history_timestamp ON detection_history (timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_detection_history_prediction ON detection_history (prediction);
CREATE INDEX IF NOT EXISTS idx_detection_history_severity ON detection_history (severity);
