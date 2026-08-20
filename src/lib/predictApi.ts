import type { PredictionResult, TrafficFeatures } from '@/types';
import { mockPredict } from './mockPrediction';

/**
 * Prediction API client.
 *
 * In production this function calls the Express backend at /api/predict,
 * which in turn calls the trained Python ML model.
 *
 * For this prototype, the backend may not be running, so we fall back to
 * the mock prediction service. This keeps the frontend fully functional
 * for demonstration and presentation purposes.
 *
 * To connect the real model:
 * 1. Start the Express backend (see server/ directory)
 * 2. Set VITE_API_URL in .env to point to the backend
 * 3. The backend's /api/predict route should proxy to the Python model service
 */

const API_URL = import.meta.env.VITE_API_URL || '';

export async function predictTraffic(features: TrafficFeatures): Promise<PredictionResult> {
  // If a backend API URL is configured, try calling it first
  if (API_URL) {
    try {
      const response = await fetch(`${API_URL}/api/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(features),
      });
      if (response.ok) {
        const data = await response.json();
        return { ...data, is_mock: false } as PredictionResult;
      }
    } catch {
      // Backend not available — fall back to mock
    }
  }

  // Fallback: use mock prediction service directly in the browser
  return mockPredict(features);
}

export async function predictBatch(featuresList: TrafficFeatures[]): Promise<PredictionResult[]> {
  if (API_URL) {
    try {
      const response = await fetch(`${API_URL}/api/predict/batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(featuresList),
      });
      if (response.ok) {
        const data = await response.json();
        return data as PredictionResult[];
      }
    } catch {
      // fall back to mock
    }
  }

  return featuresList.map((f) => mockPredict(f));
}
