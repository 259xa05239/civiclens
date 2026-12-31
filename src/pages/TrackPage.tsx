import { Check, KeyRound, MapPin } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { ComplaintImage } from '../components/ComplaintImage.tsx';
import { StatusIndicator } from '../components/StatusIndicator.tsx';
import { api } from '../lib/api.ts';
import type { ComplaintDetail } from '../shared/types.ts';
import { COMPLAINT_STATUSES } from '../shared/types.ts';

interface TrackPageProps {
  initialComplaintNumber?: string;
  initialTrackingToken?: string;
}

const SAMPLE_ENTRIES = [
  { id: 'CL-2026-0001', token: 'sample-track-0001' },
  { id: 'CL-2026-0002', token: 'sample-track-0002' },
  { id: 'CL-2026-0003', token: 'sample-track-0003' },
  { id: 'CL-2026-0004', token: 'sample-track-0004' },
];

function formatTimestamp(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function TrackPage({
  initialComplaintNumber = '',
  initialTrackingToken = '',
}: TrackPageProps) {
  const [complaintNumber, setComplaintNumber] = useState(initialComplaintNumber);
  const [trackingToken, setTrackingToken] = useState(initialTrackingToken);
  const [complaint, setComplaint] = useState<ComplaintDetail | null>(null);
  const [activeToken, setActiveToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const performLookup = async (id: string, token: string) => {
    const cleanId = id.trim();
    const cleanToken = token.trim();
    if (!cleanId || !cleanToken) {
      setError('Enter both your Complaint ID and Private Tracking Token.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.trackComplaint(cleanId, cleanToken);
      setComplaint(res.complaint);
      setActiveToken(cleanToken);
    } catch (err) {
      setComplaint(null);
      setActiveToken('');
      setError(
        err instanceof Error
          ? err.message
          : 'Complaint ID or private tracking token did not match.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialComplaintNumber && initialTrackingToken) {
      setComplaintNumber(initialComplaintNumber);
      setTrackingToken(initialTrackingToken);
      void performLookup(initialComplaintNumber, initialTrackingToken);
    }
  }, [initialComplaintNumber, initialTrackingToken]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void performLookup(complaintNumber, trackingToken);
  };

  const activeStageIndex = complaint
    ? COMPLAINT_STATUSES.indexOf(complaint.status)
    : -1;

  const securedImageSrc =
    complaint?.imagePath && !complaint.isSample && activeToken
      ? `${complaint.imagePath}?token=${encodeURIComponent(activeToken)}`
      : complaint?.imagePath ?? null;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 animate-settle">
      <div className="pb-6 border-b border-slate-200">
        <h1 className="font-display text-3xl font-bold tracking-tight text-navy-900">
          Track Your Anonymous Report
        </h1>
        <p className="mt-2 text-sm sm:text-base text-slate-600 max-w-2xl">
          Enter both your Complaint ID and Private Tracking Token. Verification is performed via an
          encrypted request body so your token is never placed in the page URL.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 grid grid-cols-1 md:grid-cols-12 gap-3 max-w-3xl">
          <div className="md:col-span-4">
            <label htmlFor="track-id" className="sr-only">
              Complaint ID
            </label>
            <input
              id="track-id"
              type="text"
              required
              value={complaintNumber}
              onChange={(e) => setComplaintNumber(e.target.value)}
              placeholder="Complaint ID (CL-2026-0001)"
              className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-md focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div className="md:col-span-5 relative">
            <KeyRound
              className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="track-token" className="sr-only">
              Private Tracking Token
            </label>
            <input
              id="track-token"
              type="password"
              required
              value={trackingToken}
              onChange={(e) => setTrackingToken(e.target.value)}
              placeholder="Private tracking token"
              className="w-full pl-9 pr-3 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-md focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={loading}
              className="w-full px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-600 disabled:opacity-60 rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              {loading ? 'Checking...' : 'Track Privately'}
            </button>
          </div>
        </form>

        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
          <span>Preview illustrative sample record:</span>
          {SAMPLE_ENTRIES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setComplaintNumber(s.id);
                setTrackingToken(s.token);
                void performLookup(s.id, s.token);
              }}
              className="font-mono text-teal-700 hover:text-navy-900 underline underline-offset-2 cursor-pointer"
            >
              {s.id}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-md text-sm text-red-800">
          {error}
        </div>
      )}

      {!complaint && !error && (
        <div className="mt-10 py-14 text-center bg-white border border-slate-200 rounded-md">
          <p className="font-display text-base font-semibold text-navy-900">
            Private records are locked by tracking token
          </p>
          <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
            Only someone holding both the Complaint ID and its matching Private Tracking Token can
            view full descriptions, exact coordinates, photographs, and status remarks.
          </p>
        </div>
      )}

      {complaint && (
        <div className="mt-8 space-y-8">
          {/* Status Header + Progression */}
          <section className="bg-white border border-slate-200 rounded-md p-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-slate-200">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono font-medium text-navy-900 tabular-nums">
                    {complaint.complaintNumber}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {complaint.isSample ? 'Illustrative sample record' : 'Private anonymous report'}
                  </span>
                </div>
                <h2 className="mt-2 font-display text-2xl font-bold text-navy-900">
                  {complaint.category}
                </h2>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  Submitted {formatTimestamp(complaint.createdAt)} · Last updated{' '}
                  {formatTimestamp(complaint.updatedAt)}
                </p>
              </div>
              <StatusIndicator status={complaint.status} className="text-sm shrink-0" />
            </div>

            <div className="pt-6" aria-label="Complaint status progression">
              <ol className="grid grid-cols-1 sm:grid-cols-5 gap-4">
                {COMPLAINT_STATUSES.map((stage, idx) => {
                  const completed = idx < activeStageIndex;
                  const current = idx === activeStageIndex;
                  return (
                    <li key={stage} className="flex sm:flex-col items-center sm:items-start gap-3">
                      <div
                        className={`h-7 w-7 rounded-full flex items-center justify-center text-xs font-mono shrink-0 border ${
                          completed
                            ? 'bg-teal-700 border-teal-700 text-white'
                            : current
                              ? 'bg-navy-900 border-navy-900 text-white'
                              : 'bg-white border-slate-300 text-slate-400'
                        }`}
                      >
                        {completed ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : idx + 1}
                      </div>
                      <div>
                        <p
                          className={`text-xs font-semibold ${
                            completed || current ? 'text-navy-900' : 'text-slate-400'
                          }`}
                        >
                          {stage}
                        </p>
                        {current && <p className="text-[11px] text-teal-700">Current stage</p>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-md p-6 space-y-6">
              <div>
                <h3 className="font-display text-sm font-semibold text-navy-900">
                  Problem Description
                </h3>
                <p className="mt-2 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {complaint.description}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-5 border-t border-slate-200 text-sm">
                <div>
                  <h4 className="text-xs font-medium text-slate-500">Location</h4>
                  <p className="mt-1 text-slate-900 flex items-start gap-1.5">
                    <MapPin className="h-4 w-4 text-teal-700 mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{complaint.location}</span>
                  </p>
                  {complaint.latitude !== null && complaint.longitude !== null && (
                    <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums pl-5">
                      {complaint.latitude.toFixed(5)}, {complaint.longitude.toFixed(5)}
                    </p>
                  )}
                </div>
                <div>
                  <h4 className="text-xs font-medium text-slate-500">Department Routing</h4>
                  <p className="mt-1 font-medium text-navy-900">{complaint.departmentName}</p>
                  {complaint.suggestedDepartmentName !== complaint.departmentName && (
                    <p className="mt-1 text-xs text-slate-500">
                      Originally suggested: {complaint.suggestedDepartmentName}
                    </p>
                  )}
                  <p className="mt-1 text-[11px] text-slate-400">
                    Configurable mapping (non-governmental preview)
                  </p>
                </div>
              </div>

              {complaint.resolutionNotes && (
                <div className="pt-5 border-t border-slate-200">
                  <h3 className="font-display text-sm font-semibold text-emerald-800">
                    Resolution Summary
                  </h3>
                  <p className="mt-2 text-sm text-slate-700 leading-relaxed bg-emerald-50 border border-emerald-200 rounded-md p-3.5">
                    {complaint.resolutionNotes}
                  </p>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 space-y-6">
              <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
                <ComplaintImage
                  src={securedImageSrc}
                  alt={`Issue photograph for ${complaint.complaintNumber}`}
                  className="w-full h-64 object-cover"
                />
                <div className="px-4 py-3 text-xs text-slate-500 border-t border-slate-100">
                  Protected field photograph
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-md p-5">
                <h3 className="font-display text-sm font-semibold text-navy-900 pb-3 border-b border-slate-200">
                  Status History &amp; Remarks
                </h3>
                <ol className="divide-y divide-slate-100 mt-1">
                  {complaint.history.map((entry) => (
                    <li key={entry.id} className="py-3.5 first:pt-2 last:pb-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <StatusIndicator status={entry.newStatus} />
                        <span className="text-slate-500 tabular-nums shrink-0">
                          {formatTimestamp(entry.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm text-slate-700 leading-snug">{entry.remarks}</p>
                      <p className="mt-1 text-xs text-slate-500">{entry.actorRole}</p>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
