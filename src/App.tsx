import { useCallback, useEffect, useState } from 'react';
import { Footer } from './components/Footer.tsx';
import { Header, type AppRoute } from './components/Header.tsx';
import { api } from './lib/api.ts';
import { AdminPage } from './pages/AdminPage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { PublicIssuesPage } from './pages/PublicIssuesPage.tsx';
import { ReportPage } from './pages/ReportPage.tsx';
import { TrackPage } from './pages/TrackPage.tsx';
import type {
  ComplaintPublicSummary,
  IssueCategory,
  PublicStatsResponse,
} from './shared/types.ts';

export default function App() {
  const [route, setRoute] = useState<AppRoute>('home');
  const [trackId, setTrackId] = useState('');
  const [trackToken, setTrackToken] = useState('');
  const [browseCategory, setBrowseCategory] = useState<IssueCategory | 'all'>('all');

  const [stats, setStats] = useState<PublicStatsResponse | null>(null);
  const [recentComplaints, setRecentComplaints] = useState<ComplaintPublicSummary[]>([]);
  const [sampleTokens, setSampleTokens] = useState<Record<string, string>>({});
  const [loadingOverview, setLoadingOverview] = useState(true);

  const loadOverview = useCallback(async () => {
    setLoadingOverview(true);
    try {
      const [statsRes, recentRes] = await Promise.all([
        api.getStats(),
        api.getPublicComplaints({ includeSample: true }),
      ]);
      setStats(statsRes);
      setRecentComplaints(recentRes.complaints);
      setSampleTokens(recentRes.sampleDemoTokens ?? {});
    } catch (err) {
      console.error('Failed to load overview:', err);
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const navigate = (nextRoute: AppRoute) => {
    setRoute(nextRoute);
    if (nextRoute !== 'track') {
      setTrackId('');
      setTrackToken('');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTrackWithToken = (complaintNumber: string, token: string) => {
    setTrackId(complaintNumber);
    setTrackToken(token);
    setRoute('track');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenSample = (complaintNumber: string) => {
    const token = sampleTokens[complaintNumber] ?? '';
    setTrackId(complaintNumber);
    setTrackToken(token);
    setRoute('track');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBrowseCategory = (category: IssueCategory) => {
    setBrowseCategory(category);
    setRoute('issues');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header activeRoute={route} onNavigate={navigate} />

      <main className="flex-1">
        {route === 'home' && (
          <HomePage
            stats={stats}
            recentComplaints={recentComplaints}
            loading={loadingOverview}
            onNavigate={navigate}
            onTrackSample={handleOpenSample}
            onBrowseCategory={handleBrowseCategory}
          />
        )}

        {route === 'issues' && (
          <PublicIssuesPage
            initialCategory={browseCategory}
            onOpenSample={handleOpenSample}
            onGoToTrack={() => navigate('track')}
          />
        )}

        {route === 'track' && (
          <TrackPage
            initialComplaintNumber={trackId}
            initialTrackingToken={trackToken}
          />
        )}

        {route === 'report' && (
          <ReportPage
            onTrackWithToken={handleTrackWithToken}
            onSubmitted={() => {
              void loadOverview();
            }}
          />
        )}

        {route === 'admin' && (
          <AdminPage
            onDataChanged={() => {
              void loadOverview();
            }}
          />
        )}
      </main>

      <Footer onNavigate={navigate} />
    </div>
  );
}
