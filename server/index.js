import express from 'express';
import cors from 'cors';
import { predictTraffic } from './predictionService.js';

const app = express();
const port = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'NetGuard AI prediction API', model_connected: false });
});

app.post('/api/predict', (req, res) => {
  if (!req.body || typeof req.body !== 'object') {
    return res.status(400).json({ error: 'Traffic features are required.' });
  }

  return res.json(predictTraffic(req.body));
});

app.post('/api/predict/batch', (req, res) => {
  if (!Array.isArray(req.body)) {
    return res.status(400).json({ error: 'An array of traffic features is required.' });
  }

  return res.json(req.body.map(predictTraffic));
});

app.listen(port, () => {
  console.log(`NetGuard AI API listening on port ${port}`);
});
