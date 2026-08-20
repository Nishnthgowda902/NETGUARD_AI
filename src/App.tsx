import { useState } from 'react';
import { Sidebar, type PageId } from '@/components/layout/Sidebar';
import { TopBar } from '@/components/layout/TopBar';
import { Dashboard } from '@/pages/Dashboard';
import { TrafficAnalyzer } from '@/pages/TrafficAnalyzer';
import { BatchAnalysis } from '@/pages/BatchAnalysis';
import { AttackAnalytics } from '@/pages/AttackAnalytics';
import { DetectionHistory } from '@/pages/DetectionHistory';
import { ModelInfo } from '@/pages/ModelInfo';
import { SecurityAlerts } from '@/pages/SecurityAlerts';

const pageTitles: Record<PageId, string> = {
  dashboard: 'Security Operations Center',
  analyzer: 'AI Traffic Analyzer',
  batch: 'Batch Data Analysis',
  analytics: 'Attack Analytics',
  history: 'Detection History',
  model: 'Model Information',
  alerts: 'Security Alerts',
};

function App() {
  const [currentPage, setCurrentPage] = useState<PageId>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  function navigate(page: PageId) {
    setCurrentPage(page);
    setSidebarOpen(false);
  }

  function renderPage() {
    switch (currentPage) {
      case 'analyzer':
        return <TrafficAnalyzer />;
      case 'batch':
        return <BatchAnalysis />;
      case 'analytics':
        return <AttackAnalytics />;
      case 'history':
        return <DetectionHistory />;
      case 'model':
        return <ModelInfo />;
      case 'alerts':
        return <SecurityAlerts />;
      default:
        return <Dashboard />;
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Sidebar
        current={currentPage}
        onNavigate={navigate}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />
      <div className="md:pl-64">
        <TopBar title={pageTitles[currentPage]} onMenuClick={() => setSidebarOpen(true)} />
        <main className="mx-auto max-w-[1600px] p-4 md:p-6">{renderPage()}</main>
      </div>
    </div>
  );
}

export default App;
