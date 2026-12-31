import {
  ArrowRight,
  Construction,
  Droplets,
  HelpCircle,
  Landmark,
  Lightbulb,
  Trash2,
  Waves,
} from 'lucide-react';
import { ComplaintImage } from '../components/ComplaintImage.tsx';
import type { AppRoute } from '../components/Header.tsx';
import { StatusIndicator } from '../components/StatusIndicator.tsx';
import type { ComplaintPublicSummary, IssueCategory, PublicStatsResponse } from '../shared/types.ts';
import { DEFAULT_CATEGORY_DEPARTMENT_MAP, ISSUE_CATEGORIES } from '../shared/types.ts';

interface HomePageProps {
  stats: PublicStatsResponse | null;
  recentComplaints: ComplaintPublicSummary[];
  loading: boolean;
  onNavigate: (route: AppRoute) => void;
  onTrackSample: (complaintNumber: string) => void;
  onBrowseCategory: (category: IssueCategory) => void;
}

const CATEGORY_ICON: Record<IssueCategory, typeof Trash2> = {
  'Garbage Overflow': Trash2,
  'Road Damage and Potholes': Construction,
  'Water Leakage': Droplets,
  'Drainage Problems': Waves,
  'Broken Streetlights': Lightbulb,
  'Public Property Damage': Landmark,
  'Other Civic Issues': HelpCircle,
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function HomePage({
  stats,
  recentComplaints,
  loading,
  onNavigate,
  onTrackSample,
  onBrowseCategory,
}: HomePageProps) {
  const actual = stats?.actual;
  const sample = stats?.sample;

  return (
    <div className="animate-settle">
      {/* Hero Split */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-teal-700 mb-3">
                Anonymous Civic Issue Reporting Platform
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-navy-900 leading-[1.1] max-w-xl">
                Your City. Your Voice. Our Responsibility.
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-lg">
                Report potholes, water leaks, drainage blockages, and streetlight outages with zero
                registration. CivicLens collects only details about the civic issue and issues a
                private tracking token to follow progress securely.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('report')}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-600 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>Report Anonymously</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('track')}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-navy-900 bg-white border border-slate-300 hover:border-navy-900 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Track Complaint
                </button>
              </div>
              <p className="mt-6 text-xs text-slate-500 max-w-lg leading-relaxed">
                No accounts, no names, no phone numbers, no email addresses, and no device
                identifiers. Department mappings are configurable and do not represent an official
                government integration.
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-72 sm:h-96 lg:h-full min-h-[320px] rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                <img
                  src="/src/assets/images/hero_civic_city_1798697868052.jpg"
                  alt="Modern municipal plaza and clean tree-lined avenue in daylight"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Transparency Summary */}
      <section className="bg-navy-900 text-white border-b border-navy-800" aria-label="Platform statistics">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-5 mb-6 border-b border-navy-800">
            <h2 className="font-display text-base font-semibold text-white">
              Transparency Summary
            </h2>
            <p className="text-xs text-slate-300">
              Live anonymous submissions and illustrative sample records are counted separately.
            </p>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
            <div>
              <p className="text-xs font-medium text-slate-300">Live Anonymous Reports</p>
              <p className="mt-1.5 font-mono text-3xl font-semibold tabular-nums text-white">
                {loading || !actual ? '—' : actual.total}
              </p>
              <p className="mt-1 text-xs text-teal-300">Zero personal data stored</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-300">Live Resolved</p>
              <p className="mt-1.5 font-mono text-3xl font-semibold tabular-nums text-white">
                {loading || !actual ? '—' : actual.resolved}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {loading || !actual ? 'Open: —' : `Open live cases: ${actual.pending}`}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-300">Sample Records</p>
              <p className="mt-1.5 font-mono text-3xl font-semibold tabular-nums text-white">
                {loading || !sample ? '—' : sample.total}
              </p>
              <p className="mt-1 text-xs text-slate-400">Illustrative reference entries</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-300">Configured Departments</p>
              <p className="mt-1.5 font-mono text-3xl font-semibold tabular-nums text-white">6</p>
              <p className="mt-1 text-xs text-slate-400">Automatic category suggestion</p>
            </div>
          </div>
        </div>
      </section>

      {/* Civic Issue Categories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-slate-200">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-navy-900">
              Civic Issue Categories
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600 max-w-2xl">
              Each anonymous report is matched to a configurable municipal department for triage.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('issues')}
            className="text-sm font-semibold text-teal-700 hover:text-navy-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Browse public feed &rarr;
          </button>
        </div>

        <div className="divide-y divide-slate-200 border-b border-slate-200">
          {ISSUE_CATEGORIES.map((category, index) => {
            const Icon = CATEGORY_ICON[category];
            const stat = stats?.categoryBreakdown.find((c) => c.category === category);
            const deptName = DEFAULT_CATEGORY_DEPARTMENT_MAP[category];
            return (
              <button
                key={category}
                type="button"
                onClick={() => onBrowseCategory(category)}
                className="w-full py-5 px-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left hover:bg-white transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <span className="font-mono text-xs text-slate-400 tabular-nums w-6 shrink-0">
                    {String(index + 1).padStart(2, '0')}.
                  </span>
                  <Icon className="h-5 w-5 text-teal-700 shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="font-display text-base font-semibold text-navy-900 group-hover:text-teal-700 transition-colors">
                      {category}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Suggested department: {deptName}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-6 pl-10 sm:pl-0 shrink-0 text-xs text-slate-600 tabular-nums">
                  <span>
                    Live: <strong className="font-mono text-navy-900">{stat?.actualCount ?? 0}</strong>
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span>
                    Sample: <strong className="font-mono text-slate-700">{stat?.sampleCount ?? 0}</strong>
                  </span>
                  <ArrowRight
                    className="h-4 w-4 text-slate-400 group-hover:text-teal-700 group-hover:translate-x-0.5 transition-all"
                    aria-hidden="true"
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section className="bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="max-w-2xl mb-10">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-navy-900">
              How Anonymous Reporting Works
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600">
              Every safeguard is designed so you can report neighborhood issues without sharing who
              you are.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            {[
              {
                step: '01. Describe Only the Issue',
                text: 'Choose a category, describe the problem, enter the location, and optionally add GPS coordinates or a photo free of people.',
              },
              {
                step: '02. Receive Private Token',
                text: 'You receive a unique Complaint ID and a one-time Private Tracking Token. Only its cryptographic hash is stored on the server.',
              },
              {
                step: '03. Public Privacy Guard',
                text: 'Public summaries show only category, broad area, and status. Full descriptions, photos, and coordinates stay private.',
              },
              {
                step: '04. Track Securely Anytime',
                text: 'Submit your Complaint ID and Private Tracking Token on the Track page to inspect status progress and department remarks.',
              },
            ].map((item) => (
              <div key={item.step} className="pt-4 border-t border-slate-300">
                <h3 className="font-display text-base font-semibold text-navy-900">{item.step}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Recent Anonymized Public Entries */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-navy-900">
              Recent Anonymized Records
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600">
              Sample archive items demonstrate the workflow; live report details remain locked
              behind private tracking tokens.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('issues')}
            className="text-sm font-semibold text-teal-700 hover:text-navy-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            View all records &rarr;
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="bg-white border border-slate-200 rounded-md overflow-hidden">
                <div className="h-44 bg-slate-200 animate-pulse" />
                <div className="p-4 space-y-2.5">
                  <div className="h-3 bg-slate-200 rounded w-1/2 animate-pulse" />
                  <div className="h-4 bg-slate-200 rounded w-5/6 animate-pulse" />
                  <div className="h-3 bg-slate-200 rounded w-2/3 animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {recentComplaints.slice(0, 4).map((complaint) => (
              <article
                key={complaint.id}
                onClick={() =>
                  complaint.isSample
                    ? onTrackSample(complaint.complaintNumber)
                    : onNavigate('track')
                }
                className="bg-white border border-slate-200 rounded-md overflow-hidden flex flex-col hover:border-teal-600 transition-colors cursor-pointer group"
              >
                <ComplaintImage
                  src={complaint.imagePath}
                  alt={
                    complaint.isSample
                      ? `Illustrative sample: ${complaint.category}`
                      : 'Private anonymous report photograph protected by tracking token'
                  }
                  className="w-full h-44 object-cover"
                />
                <div className="p-4 flex flex-col flex-1">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <span className="font-mono tabular-nums">{complaint.complaintNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span>{complaint.isSample ? 'Sample record' : 'Live anonymous'}</span>
                  </div>
                  <h3 className="mt-2 font-display text-sm font-semibold text-navy-900 leading-snug group-hover:text-teal-700 transition-colors">
                    {complaint.category}
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-600 line-clamp-2">{complaint.areaLabel}</p>
                  <div className="mt-auto pt-4 flex items-center justify-between gap-2 text-xs border-t border-slate-100 mt-4">
                    <StatusIndicator status={complaint.status} />
                    <span className="text-slate-500 tabular-nums shrink-0">
                      {formatDate(complaint.createdAt)}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
