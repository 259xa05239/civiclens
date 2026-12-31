import { CheckCircle2, Lock, LogOut, MapPin, Search, X } from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { ComplaintImage } from '../components/ComplaintImage.tsx';
import { StatusIndicator } from '../components/StatusIndicator.tsx';
import { api, getAdminToken, setAdminToken } from '../lib/api.ts';
import type {
  AdminDashboardResponse,
  ComplaintDetail,
  ComplaintStatus,
  DepartmentRecord,
} from '../shared/types.ts';
import { COMPLAINT_STATUSES, ISSUE_CATEGORIES } from '../shared/types.ts';

interface AdminPageProps {
  onDataChanged: () => void;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function AdminPage({ onDataChanged }: AdminPageProps) {
  const [adminReady, setAdminReady] = useState(Boolean(getAdminToken()));
  const [adminStatus, setAdminStatus] = useState<{
    configured: boolean;
    envManaged: boolean;
  } | null>(null);
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [dashboard, setDashboard] = useState<AdminDashboardResponse | null>(null);
  const [departments, setDepartments] = useState<DepartmentRecord[]>([]);
  const [complaints, setComplaints] = useState<ComplaintDetail[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [locationFilter, setLocationFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'actual' | 'sample'>('all');

  const [selected, setSelected] = useState<ComplaintDetail | null>(null);
  const [selectedPhotoUrl, setSelectedPhotoUrl] = useState<string | null>(null);
  const [assignDeptId, setAssignDeptId] = useState<number>(1);
  const [assignRemarks, setAssignRemarks] = useState('');
  const [nextStatus, setNextStatus] = useState<ComplaintStatus>('Under Review');
  const [statusRemarks, setStatusRemarks] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  useEffect(() => {
    api
      .getAdminStatus()
      .then((res) => setAdminStatus(res))
      .catch(() => setAdminStatus({ configured: true, envManaged: false }));
  }, [adminReady]);

  // Fetch protected complaint photo using Bearer auth header so token never enters URL
  useEffect(() => {
    let activeUrl: string | null = null;
    if (!selected?.imagePath) {
      setSelectedPhotoUrl(null);
      return;
    }
    if (selected.isSample) {
      setSelectedPhotoUrl(selected.imagePath);
      return;
    }
    const token = getAdminToken();
    if (!token) {
      setSelectedPhotoUrl(null);
      return;
    }
    let cancelled = false;
    fetch(selected.imagePath, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (cancelled || !blob) return;
        activeUrl = URL.createObjectURL(blob);
        setSelectedPhotoUrl(activeUrl);
      })
      .catch(() => {
        if (!cancelled) setSelectedPhotoUrl(null);
      });

    return () => {
      cancelled = true;
      if (activeUrl) URL.revokeObjectURL(activeUrl);
    };
  }, [selected?.imagePath, selected?.isSample]);

  const loadAdminData = useCallback(async () => {
    if (!adminReady) return;
    setLoading(true);
    setError(null);
    try {
      const [dashRes, deptRes, listRes] = await Promise.all([
        api.getAdminDashboard(),
        api.getDepartments(),
        api.getAdminComplaints({
          search: search.trim() || undefined,
          category: categoryFilter,
          status: statusFilter,
          location: locationFilter.trim() || undefined,
          source: sourceFilter,
        }),
      ]);
      setDashboard(dashRes);
      setDepartments(deptRes.departments);
      setComplaints(listRes.complaints);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load dashboard.';
      setError(msg);
      if (msg.toLowerCase().includes('sign-in')) {
        setAdminToken(null);
        setAdminReady(false);
      }
    } finally {
      setLoading(false);
    }
  }, [adminReady, search, categoryFilter, statusFilter, locationFilter, sourceFilter]);

  useEffect(() => {
    if (adminReady) {
      void loadAdminData();
    }
  }, [adminReady, loadAdminData]);

  const handlePasscodeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!adminStatus?.configured) {
      if (passcode.length < 8) {
        setAuthError('Choose a passcode of at least 8 characters.');
        return;
      }
      if (passcode !== confirmPasscode) {
        setAuthError('Passcodes do not match.');
        return;
      }
    }
    setAuthLoading(true);
    try {
      const res = adminStatus?.configured
        ? await api.loginAdmin(passcode)
        : await api.setupAdminPasscode(passcode);
      setAdminToken(res.token);
      setPasscode('');
      setConfirmPasscode('');
      setAdminReady(true);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to unlock dashboard.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await api.logoutAdmin();
    } catch {
      // Clear local session regardless
    }
    setAdminToken(null);
    setAdminReady(false);
    setSelected(null);
    setDashboard(null);
    setComplaints([]);
  };

  const openComplaint = (complaint: ComplaintDetail) => {
    setSelected(complaint);
    setAssignDeptId(complaint.departmentId ?? departments[0]?.id ?? 1);
    setAssignRemarks('');
    setNextStatus(complaint.status);
    setStatusRemarks('');
    setResolutionNotes(complaint.resolutionNotes ?? '');
    setActionMessage(null);
  };

  const refreshSilently = async () => {
    try {
      const [dashRes, listRes] = await Promise.all([
        api.getAdminDashboard(),
        api.getAdminComplaints({
          search: search.trim() || undefined,
          category: categoryFilter,
          status: statusFilter,
          location: locationFilter.trim() || undefined,
          source: sourceFilter,
        }),
      ]);
      setDashboard(dashRes);
      setComplaints(listRes.complaints);
    } catch {
      // Keep current view state
    }
  };

  const handleAssignDepartment = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setActionBusy(true);
    setActionMessage(null);
    try {
      const res = await api.assignDepartment(selected.complaintNumber, {
        departmentId: assignDeptId,
        remarks: assignRemarks,
        advanceStatusToAssigned: true,
      });
      setSelected(res.complaint);
      setNextStatus(res.complaint.status);
      setAssignRemarks('');
      setActionMessage({ type: 'ok', text: `Assigned to ${res.complaint.departmentName}.` });
      onDataChanged();
      await refreshSilently();
    } catch (err) {
      setActionMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to assign department.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleUpdateStatus = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setActionBusy(true);
    setActionMessage(null);
    try {
      const res = await api.updateComplaintStatus(selected.complaintNumber, {
        status: nextStatus,
        remarks: statusRemarks,
        resolutionNotes: nextStatus === 'Resolved' ? resolutionNotes || statusRemarks : undefined,
      });
      setSelected(res.complaint);
      setStatusRemarks('');
      setActionMessage({ type: 'ok', text: `Status updated to ${res.complaint.status}.` });
      onDataChanged();
      await refreshSilently();
    } catch (err) {
      setActionMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to update status.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleResolve = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    if (resolutionNotes.trim().length < 5) {
      setActionMessage({
        type: 'err',
        text: 'Enter a brief resolution summary (at least 5 characters).',
      });
      return;
    }
    setActionBusy(true);
    setActionMessage(null);
    try {
      const res = await api.resolveComplaint(selected.complaintNumber, {
        resolutionNotes: resolutionNotes.trim(),
        remarks: resolutionNotes.trim(),
      });
      setSelected(res.complaint);
      setNextStatus('Resolved');
      setActionMessage({ type: 'ok', text: 'Complaint marked as Resolved.' });
      onDataChanged();
      await refreshSilently();
    } catch (err) {
      setActionMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to resolve complaint.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  // Passcode-only gate (NO email, name, username, or user accounts)
  if (!adminReady) {
    const isSetup = adminStatus !== null && !adminStatus.configured;
    return (
      <div className="max-w-md mx-auto px-4 sm:px-6 py-16 animate-settle">
        <div className="bg-white border border-slate-200 rounded-md p-6 sm:p-8 space-y-5">
          <div className="space-y-2">
            <Lock className="h-6 w-6 text-teal-700" aria-hidden="true" />
            <h1 className="font-display text-2xl font-bold text-navy-900">
              {isSetup ? 'Set Operations Passcode' : 'Operations Dashboard'}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {isSetup
                ? 'No administrator passcode is set yet. Create a shared operations passcode (minimum 8 characters) with zero personal account fields.'
                : 'Enter the administrator passcode to review anonymous submissions, assign departments, and record resolutions.'}
            </p>
          </div>

          <form onSubmit={handlePasscodeSubmit} className="space-y-4">
            {authError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-md text-sm text-red-800">
                {authError}
              </div>
            )}
            <div>
              <label htmlFor="admin-passcode" className="block text-sm font-medium text-slate-800 mb-1">
                {isSetup ? 'New Administrator Passcode' : 'Administrator Passcode'}
              </label>
              <input
                id="admin-passcode"
                type="password"
                required
                minLength={isSetup ? 8 : 1}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder={isSetup ? 'Minimum 8 characters' : 'Enter passcode'}
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-md focus:border-teal-600 focus:outline-none"
              />
            </div>

            {isSetup && (
              <div>
                <label
                  htmlFor="admin-passcode-confirm"
                  className="block text-sm font-medium text-slate-800 mb-1"
                >
                  Confirm Passcode
                </label>
                <input
                  id="admin-passcode-confirm"
                  type="password"
                  required
                  minLength={8}
                  value={confirmPasscode}
                  onChange={(e) => setConfirmPasscode(e.target.value)}
                  placeholder="Re-enter passcode"
                  className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-md focus:border-teal-600 focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading || adminStatus === null}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 disabled:opacity-60 rounded-md transition-colors cursor-pointer"
            >
              {authLoading ? 'Verifying...' : isSetup ? 'Set Passcode & Open Dashboard' : 'Unlock Dashboard'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const totals = dashboard?.totals;
  const maxCategoryCount = Math.max(
    1,
    ...(dashboard?.categoryBreakdown.map((c) => c.count) ?? [1])
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 animate-settle">
      <div className="pb-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-navy-900">
            Operations Dashboard
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Anonymous complaint triage workspace · Figures computed directly from database records.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => void loadAdminData()}
            className="px-3.5 py-2 text-xs font-semibold text-navy-900 bg-white border border-slate-300 hover:border-navy-900 rounded-md transition-colors cursor-pointer whitespace-nowrap"
          >
            Refresh Data
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:border-navy-900 rounded-md transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Lock Dashboard</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-md text-sm text-red-800">
          {error}
        </div>
      )}

      {/* KPI Row */}
      <section className="mt-8 grid grid-cols-2 lg:grid-cols-5 gap-4" aria-label="Complaint metrics">
        {[
          {
            label: 'Total Complaints',
            value: totals?.total ?? '—',
            sub: totals ? `Live: ${totals.actualCount} · Sample: ${totals.sampleCount}` : '—',
          },
          {
            label: 'Pending (Open)',
            value: totals?.pending ?? '—',
            sub: totals ? `Submitted: ${totals.submitted}` : '—',
          },
          {
            label: 'Under Review',
            value: totals?.underReview ?? '—',
            sub: totals ? `Assigned: ${totals.assigned}` : '—',
          },
          {
            label: 'In Progress',
            value: totals?.inProgress ?? '—',
            sub: 'Active resolution',
          },
          {
            label: 'Resolved',
            value: totals?.resolved ?? '—',
            sub: 'Closed complaints',
          },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white border border-slate-200 rounded-md p-4">
            <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-navy-900 tabular-nums">
              {kpi.value}
            </p>
            <p className="mt-1 text-[11px] text-slate-500 tabular-nums">{kpi.sub}</p>
          </div>
        ))}
      </section>

      {dashboard && (
        <section className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-md p-5">
            <h2 className="font-display text-sm font-semibold text-navy-900 pb-3 border-b border-slate-200">
              Category Distribution
            </h2>
            <div className="mt-4 space-y-3">
              {dashboard.categoryBreakdown.map((item) => {
                const widthPct = Math.round((item.count / maxCategoryCount) * 100);
                return (
                  <div key={item.category} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="text-slate-800 font-medium truncate">{item.category}</span>
                      <span className="font-mono text-slate-600 tabular-nums shrink-0">
                        {item.count} ({item.resolvedCount} resolved)
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-teal-700 transition-all"
                        style={{ width: `${item.count > 0 ? Math.max(widthPct, 4) : 0}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-md p-5">
            <h2 className="font-display text-sm font-semibold text-navy-900 pb-3 border-b border-slate-200">
              Department Workload
            </h2>
            <div className="overflow-x-auto mt-2">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-slate-500 border-b border-slate-100">
                    <th className="py-2 text-left font-medium">Department</th>
                    <th className="py-2 text-right font-medium">Open</th>
                    <th className="py-2 text-right font-medium">Resolved</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dashboard.departmentBreakdown.map((dept) => (
                    <tr key={dept.departmentId}>
                      <td className="py-2.5 pr-2 text-slate-800">{dept.departmentName}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-navy-900">
                        {dept.open}
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-emerald-800">
                        {dept.resolved}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Management Table */}
      <section className="mt-10 bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="p-5 border-b border-slate-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-navy-900">
              Complaint Management
            </h2>
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md self-start sm:self-auto">
              {(['all', 'actual', 'sample'] as const).map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setSourceFilter(src)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                    sourceFilter === src
                      ? 'bg-white text-navy-900 shadow-sm'
                      : 'text-slate-600 hover:text-navy-900'
                  }`}
                >
                  {src === 'actual' ? 'Live only' : src === 'sample' ? 'Sample only' : 'All'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search
                className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, category, or description"
                aria-label="Search complaints"
                className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-teal-600 focus:outline-none"
              />
            </div>
            <input
              type="text"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              placeholder="Filter by street or area"
              aria-label="Filter by location"
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-teal-600 focus:outline-none"
            />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-teal-600 focus:outline-none"
            >
              <option value="all">All categories</option>
              {ISSUE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-teal-600 focus:outline-none"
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

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="py-3 px-4 text-left font-semibold whitespace-nowrap">Complaint ID</th>
                <th className="py-3 px-4 text-left font-semibold">Category &amp; Location</th>
                <th className="py-3 px-4 text-left font-semibold whitespace-nowrap">Department</th>
                <th className="py-3 px-4 text-left font-semibold whitespace-nowrap">Status</th>
                <th className="py-3 px-4 text-right font-semibold whitespace-nowrap">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading && complaints.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                    Loading complaints...
                  </td>
                </tr>
              ) : complaints.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                    No complaints match the current filters.
                  </td>
                </tr>
              ) : (
                complaints.map((complaint) => {
                  const isSelected = selected?.id === complaint.id;
                  return (
                    <tr
                      key={complaint.id}
                      onClick={() => openComplaint(complaint)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-teal-50/60' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-3.5 px-4 font-mono text-xs text-navy-900 tabular-nums whitespace-nowrap">
                        <div>{complaint.complaintNumber}</div>
                        <div className="text-[11px] font-sans text-slate-500">
                          {complaint.isSample ? 'Sample' : 'Live anonymous'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 min-w-[260px]">
                        <p className="font-medium text-navy-900">{complaint.category}</p>
                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                          {complaint.location}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {complaint.departmentName}
                      </td>
                      <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                        <StatusIndicator status={complaint.status} />
                      </td>
                      <td className="py-3.5 px-4 text-right text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatDate(complaint.createdAt)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Management Drawer */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-navy-950/40"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl bg-white h-full overflow-y-auto border-l border-slate-200 flex flex-col">
            <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4">
              <div>
                <p className="font-mono text-xs text-slate-500 tabular-nums">
                  {selected.complaintNumber} ·{' '}
                  {selected.isSample ? 'Sample record' : 'Anonymous live report'}
                </p>
                <h2 className="font-display text-lg font-bold text-navy-900">
                  Manage Issue
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-2 text-slate-500 hover:text-navy-900 rounded-md cursor-pointer"
                aria-label="Close issue details"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 flex-1">
              {actionMessage && (
                <div
                  className={`p-3 rounded-md border text-sm ${
                    actionMessage.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-red-50 border-red-200 text-red-800'
                  }`}
                >
                  {actionMessage.text}
                </div>
              )}

              <div className="rounded-md overflow-hidden border border-slate-200">
                <ComplaintImage
                  src={selectedPhotoUrl}
                  alt={`Evidence photograph for ${selected.complaintNumber}`}
                  className="w-full h-52 object-cover"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-500">Anonymous submission</span>
                  <StatusIndicator status={selected.status} className="text-xs" />
                </div>
                <h3 className="font-display text-xl font-bold text-navy-900">
                  {selected.category}
                </h3>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {selected.description}
                </p>
                <p className="text-xs text-slate-600 flex items-start gap-1.5 pt-1">
                  <MapPin className="h-3.5 w-3.5 text-teal-700 mt-0.5 shrink-0" aria-hidden="true" />
                  <span>
                    {selected.location}
                    {selected.latitude !== null && selected.longitude !== null && (
                      <span className="font-mono text-slate-500 ml-1">
                        ({selected.latitude.toFixed(5)}, {selected.longitude.toFixed(5)})
                      </span>
                    )}
                  </span>
                </p>
              </div>

              <form onSubmit={handleAssignDepartment} className="pt-5 border-t border-slate-200 space-y-3">
                <h4 className="font-display text-sm font-semibold text-navy-900">
                  Assign Department
                </h4>
                <select
                  value={assignDeptId}
                  onChange={(e) => setAssignDeptId(Number(e.target.value))}
                  aria-label="Select department"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-teal-600 focus:outline-none"
                >
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.departmentName}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={assignRemarks}
                  onChange={(e) => setAssignRemarks(e.target.value)}
                  placeholder="Optional routing remarks"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-teal-600 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="px-4 py-2 text-xs font-semibold text-white bg-navy-900 hover:bg-navy-800 disabled:opacity-60 rounded-md transition-colors cursor-pointer"
                >
                  Save Department Assignment
                </button>
              </form>

              <form onSubmit={handleUpdateStatus} className="pt-5 border-t border-slate-200 space-y-3">
                <h4 className="font-display text-sm font-semibold text-navy-900">
                  Update Status &amp; Add Remarks
                </h4>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as ComplaintStatus)}
                  aria-label="Select new status"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-teal-600 focus:outline-none"
                >
                  {COMPLAINT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
                <textarea
                  rows={2}
                  value={statusRemarks}
                  onChange={(e) => setStatusRemarks(e.target.value)}
                  placeholder="Add inspection or progress remarks"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-teal-600 focus:outline-none resize-y"
                />
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="px-4 py-2 text-xs font-semibold text-navy-900 bg-white border border-slate-300 hover:border-navy-900 disabled:opacity-60 rounded-md transition-colors cursor-pointer"
                >
                  Update Status
                </button>
              </form>

              <form onSubmit={handleResolve} className="pt-5 border-t border-slate-200 space-y-3">
                <h4 className="font-display text-sm font-semibold text-emerald-900">
                  Mark Complaint Resolved
                </h4>
                <textarea
                  rows={2}
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  placeholder="Document completed repair or resolution verification"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-teal-600 focus:outline-none resize-y"
                />
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-600 disabled:opacity-60 rounded-md transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Mark Resolved</span>
                </button>
              </form>

              <div className="pt-5 border-t border-slate-200">
                <h4 className="font-display text-sm font-semibold text-navy-900 mb-3">
                  Audit History
                </h4>
                <ol className="divide-y divide-slate-100">
                  {selected.history.map((h) => (
                    <li key={h.id} className="py-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <StatusIndicator status={h.newStatus} />
                        <span className="text-slate-500 tabular-nums">
                          {formatDateTime(h.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1 text-slate-700">{h.remarks}</p>
                      <p className="mt-0.5 text-slate-500">{h.actorRole}</p>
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
