import {
  Cpu,
  Database,
  ListChecks,
  GitBranch,
  Target,
  TrendingUp,
  Zap,
  Info,
  AlertTriangle,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { modelConfig } from '@/lib/modelConfig';

export function ModelInfo() {
  const metrics = [
    { label: 'Training Accuracy', value: modelConfig.training_accuracy, icon: TrendingUp, color: 'text-emerald-400' },
    { label: 'Testing Accuracy', value: modelConfig.testing_accuracy, icon: Target, color: 'text-cyan-400' },
    { label: 'Precision', value: modelConfig.precision, icon: Zap, color: 'text-amber-400' },
    { label: 'Recall', value: modelConfig.recall, icon: GitBranch, color: 'text-blue-400' },
    { label: 'F1-Score', value: modelConfig.f1_score, icon: Cpu, color: 'text-violet-400' },
  ];

  return (
    <div className="space-y-6">
      {/* Status banner */}
      <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-5">
        <div className="flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <p className="text-sm font-semibold text-amber-400">{modelConfig.status}</p>
            <p className="mt-1 text-sm text-slate-400">{modelConfig.description}</p>
          </div>
        </div>
      </div>

      {/* Model overview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Model Overview" subtitle="Algorithm and dataset information" icon={<Cpu className="h-5 w-5" />}>
          <div className="space-y-4">
            <InfoRow icon={<Database className="h-4 w-4" />} label="Dataset Name" value={modelConfig.dataset_name} />
            <InfoRow icon={<Cpu className="h-4 w-4" />} label="Algorithm" value={modelConfig.algorithm} />
            <InfoRow
              icon={<ListChecks className="h-4 w-4" />}
              label="Training Samples"
              value={modelConfig.training_samples > 0 ? modelConfig.training_samples.toLocaleString() : 'Not yet trained'}
            />
            <InfoRow icon={<GitBranch className="h-4 w-4" />} label="Model Version" value={modelConfig.model_version} />
            <div className="flex items-center gap-2 pt-2">
              <Badge variant="warning">{modelConfig.status}</Badge>
            </div>
          </div>
        </Card>

        <Card title="Features Used" subtitle="Network flow features for model input" icon={<ListChecks className="h-5 w-5" />}>
          <div className="flex flex-wrap gap-2">
            {modelConfig.features_used.map((feature) => (
              <span
                key={feature}
                className="rounded-lg border border-slate-700/50 bg-slate-900/40 px-3 py-1.5 text-xs text-slate-300"
              >
                {feature}
              </span>
            ))}
          </div>
        </Card>
      </div>

      {/* Performance metrics */}
      <Card title="Model Performance Metrics" subtitle="Training results — placeholder values (0 = not yet trained)" icon={<Target className="h-5 w-5" />}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {metrics.map((metric) => {
            const Icon = metric.icon;
            return (
              <div key={metric.label} className="rounded-xl border border-slate-700/40 bg-slate-900/30 p-5">
                <div className="flex items-center gap-2">
                  <Icon className={`h-4 w-4 ${metric.color}`} />
                  <p className="text-xs font-medium text-slate-400">{metric.label}</p>
                </div>
                <p className="mt-3 text-2xl font-bold text-slate-100">
                  {metric.value > 0 ? `${(metric.value * 100).toFixed(2)}%` : '—'}
                </p>
                {metric.value === 0 && (
                  <p className="mt-1 text-xs text-slate-500">Awaiting trained model</p>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      {/* Integration guide */}
      <Card title="Connecting the Trained Model" subtitle="How to integrate your Python ML model" icon={<Info className="h-5 w-5" />}>
        <div className="space-y-4 text-sm text-slate-300">
          <div className="rounded-lg border border-slate-700/40 bg-slate-900/30 p-4">
            <p className="font-semibold text-slate-200">Step 1: Train the Model</p>
            <p className="mt-1 text-slate-400">
              Train your model on a network intrusion detection dataset (e.g., CICIDS2017) using Python (scikit-learn, TensorFlow, etc.).
            </p>
          </div>
          <div className="rounded-lg border border-slate-700/40 bg-slate-900/30 p-4">
            <p className="font-semibold text-slate-200">Step 2: Expose the Model as an API</p>
            <p className="mt-1 text-slate-400">
              Wrap the trained model in a Python web service (Flask/FastAPI) that accepts POST requests with traffic features and returns JSON predictions.
            </p>
          </div>
          <div className="rounded-lg border border-slate-700/40 bg-slate-900/30 p-4">
            <p className="font-semibold text-slate-200">Step 3: Connect via Express Backend</p>
            <p className="mt-1 text-slate-400">
              The Express backend (see <code className="text-cyan-400">server/</code> directory) has a <code className="text-cyan-400">/api/predict</code> endpoint.
              Update it to forward requests to your Python model service instead of using the mock.
            </p>
          </div>
          <div className="rounded-lg border border-slate-700/40 bg-slate-900/30 p-4">
            <p className="font-semibold text-slate-200">Step 4: Update Model Metrics</p>
            <p className="mt-1 text-slate-400">
              Replace the placeholder values in <code className="text-cyan-400">src/lib/modelConfig.ts</code> with your actual training results.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}

function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-slate-700/40 bg-slate-900/30 p-3">
      <div className="text-cyan-400 mt-0.5">{icon}</div>
      <div>
        <p className="text-xs text-slate-400">{label}</p>
        <p className="mt-0.5 text-sm text-slate-200">{value}</p>
      </div>
    </div>
  );
}
