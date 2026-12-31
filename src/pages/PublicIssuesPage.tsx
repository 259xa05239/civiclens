import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ComplaintImage } from '../components/ComplaintImage.tsx';
import { StatusIndicator } from '../components/StatusIndicator.tsx';
import { api } from '../lib/api.ts';
import type { ComplaintPublicSummary, ComplaintStatus, IssueCategory } from '../shared/types.ts';
import { COMPLAINT_STATUSES, ISSUE_CATEGORIES } from '../shared/types.ts';

interface PublicIssuesPageProps {
  initialCategory?: IssueCategory | 'all';
  onOpenSample: (complaintNumber: string) => void;
  onGoToTrack: () => void;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function PublicIssuesPage({
  initialCategory = 'all',
  onOpenSample,
  onGoToTrack,
}: PublicIssuesPageProps) {
  const [complaints, setComplaints] = useState<ComplaintPublicSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<string>(initialCategory);
  const [status, setStatus] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [includeSample, setIncludeSample] = useState(true);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .getPublicComplaints({
        category,
        status,
        search: search.trim() || undefined,
        includeSample,
      })
      .then((res) => {
        if (!cancelled) setComplaints(res.complaints);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load public summaries.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [category, status, search, includeSample]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 animate-settle">
      <div className="pb-6 border-b border-slate-200 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-navy-900">
            Public Anonymized Feed
          </h1>
          <p className="mt-2 text-sm text-slate-600 max-w-2xl">
            Live citizen submissions display only category, broad area, department, and status.
            Full descriptions, exact coordinates, and uploaded photographs remain private behind
            tracking tokens.
          </p>
        </div>
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md self-start md:self-auto">
          <button
            type="button"
            onClick={() => setIncludeSample(true)}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              includeSample ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600 hover:text-navy-900'
            }`}
          >
            All records
          </button>
          <button
            type="button"
            onClick={() => setIncludeSample(false)}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              !includeSample ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600 hover:text-navy-900'
            }`}
          >
            Live only
          </button>
        </div>
      </div>

      <div className="py-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center border-b border-slate-200">
        <div className="md:col-span-5 relative">
          <Search
            className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by ID, category, department, or area"
            aria-label="Search public records"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-teal-600 focus:outline-none"
          />
        </div>
        <div className="md:col-span-4">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter by category"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-teal-600 focus:outline-none"
          >
            <option value="all">All categories</option>
            {ISSUE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-3">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as ComplaintStatus | 'all')}
            aria-label="Filter by status"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-teal-600 focus:outline-none"
          >
            <option value="all">All statuses</option>
            {COMPLAINT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-md text-sm text-red-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="h-44 bg-slate-200 animate-pulse" />
              <div className="p-5 space-y-3">
                <div className="h-3 w-1/3 bg-slate-200 rounded animate-pulse" />
                <div className="h-4 w-4/5 bg-slate-200 rounded animate-pulse" />
                <div className="h-3 w-2/3 bg-slate-200 rounded animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ) : complaints.length === 0 ? (
        <div className="mt-10 py-16 text-center bg-white border border-slate-200 rounded-md">
          <p className="font-display text-lg font-semibold text-navy-900">No matching records</p>
          <p className="mt-1.5 text-sm text-slate-600">
            Adjust your filter selections to view more anonymized summaries.
          </p>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {complaints.map((complaint) => (
            <article
              key={complaint.id}
              onClick={() =>
                complaint.isSample ? onOpenSample(complaint.complaintNumber) : onGoToTrack()
              }
              className="bg-white border border-slate-200 rounded-md overflow-hidden flex flex-col hover:border-teal-600 transition-colors cursor-pointer group"
            >
              <ComplaintImage
                src={complaint.imagePath}
                alt={
                  complaint.isSample
                    ? `Sample ${complaint.category}`
                    : 'Private photograph hidden until tracking token verification'
                }
                className="w-full h-44 object-cover"
              />
              <div className="p-5 flex flex-col flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                  <span className="font-mono tabular-nums">{complaint.complaintNumber}</span>
                  <span aria-hidden="true">·</span>
                  <span>{complaint.isSample ? 'Sample record' : 'Live anonymous'}</span>
                </div>
                <h2 className="mt-2 font-display text-base font-semibold text-navy-900 group-hover:text-teal-700 transition-colors leading-snug">
                  {complaint.category}
                </h2>
                <p className="mt-2 text-sm text-slate-600 line-clamp-2 leading-relaxed">
                  {complaint.summary}
                </p>
                <div className="mt-4 text-xs text-slate-500 space-y-1">
                  <p>{complaint.areaLabel}</p>
                  <p>Department: {complaint.departmentName}</p>
                </div>
                <div className="mt-auto pt-4 mt-4 border-t border-slate-100 flex items-center justify-between text-xs">
                  <StatusIndicator status={complaint.status} />
                  <span className="text-slate-500 tabular-nums">
                    {formatDate(complaint.createdAt)}
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
