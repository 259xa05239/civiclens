import type {
  AdminDashboardResponse,
  ComplaintDetail,
  ComplaintPublicSummary,
  ComplaintStatus,
  DepartmentRecord,
  PublicStatsResponse,
  SubmitComplaintResponse,
} from '../shared/types.ts';

// Admin Bearer token stays strictly in JS memory — never stored in localStorage/sessionStorage
let activeAdminToken: string | null = null;

export function setAdminToken(token: string | null): void {
  activeAdminToken = token;
}

export function getAdminToken(): string | null {
  return activeAdminToken;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}, includeAdminAuth = false): Promise<T> {
  const headers = new Headers(init.headers);
  if (includeAdminAuth && activeAdminToken) {
    headers.set('Authorization', `Bearer ${activeAdminToken}`);
  }
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(path, { ...init, headers });
  const text = await response.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      data = {};
    }
  }

  if (!response.ok) {
    const message =
      typeof data.error === 'string' && data.error
        ? data.error
        : `Request failed (${response.status}).`;
    throw new ApiError(message, response.status);
  }
  return data as T;
}

export const api = {
  getStats: () => request<PublicStatsResponse>('/api/stats'),

  getDepartments: () =>
    request<{ departments: DepartmentRecord[]; note: string }>('/api/departments'),

  getPublicComplaints: (params?: {
    category?: string;
    status?: string;
    search?: string;
    includeSample?: boolean;
  }) => {
    const qs = new URLSearchParams();
    if (params?.category && params.category !== 'all') qs.set('category', params.category);
    if (params?.status && params.status !== 'all') qs.set('status', params.status);
    if (params?.search) qs.set('search', params.search);
    if (params?.includeSample === false) qs.set('includeSample', 'false');
    const query = qs.toString();
    return request<{
      complaints: ComplaintPublicSummary[];
      sampleDemoTokens: Record<string, string>;
    }>(`/api/complaints${query ? `?${query}` : ''}`);
  },

  submitAnonymousComplaint: (formData: FormData) =>
    request<SubmitComplaintResponse>('/api/complaints', {
      method: 'POST',
      body: formData,
    }),

  trackComplaint: (complaintNumber: string, trackingToken: string) =>
    request<{ complaint: ComplaintDetail }>('/api/complaints/track', {
      method: 'POST',
      body: JSON.stringify({ complaintNumber: complaintNumber.trim(), trackingToken: trackingToken.trim() }),
    }),

  // Admin passcode-only auth (zero personal info)
  getAdminStatus: () =>
    request<{ configured: boolean; envManaged: boolean }>('/api/admin/status'),

  setupAdminPasscode: (passcode: string) =>
    request<{ token: string }>('/api/admin/setup', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),

  loginAdmin: (passcode: string) =>
    request<{ token: string }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),

  logoutAdmin: () =>
    request<{ ok: boolean }>('/api/admin/logout', { method: 'POST' }, true),

  getAdminDashboard: () =>
    request<AdminDashboardResponse>('/api/admin/dashboard', {}, true),

  getAdminComplaints: (params?: {
    category?: string;
    status?: string;
    location?: string;
    search?: string;
    source?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.category && params.category !== 'all') qs.set('category', params.category);
    if (params?.status && params?.status !== 'all') qs.set('status', params.status);
    if (params?.location) qs.set('location', params.location);
    if (params?.search) qs.set('search', params.search);
    if (params?.source && params.source !== 'all') qs.set('source', params.source);
    const query = qs.toString();
    return request<{ complaints: ComplaintDetail[] }>(
      `/api/admin/complaints${query ? `?${query}` : ''}`,
      {},
      true
    );
  },

  updateComplaintStatus: (
    ref: string,
    payload: { status: ComplaintStatus; remarks: string; resolutionNotes?: string }
  ) =>
    request<{ complaint: ComplaintDetail }>(
      `/api/complaints/${encodeURIComponent(ref)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
      true
    ),

  assignDepartment: (
    ref: string,
    payload: { departmentId: number; remarks: string; advanceStatusToAssigned?: boolean }
  ) =>
    request<{ complaint: ComplaintDetail }>(
      `/api/admin/complaints/${encodeURIComponent(ref)}/assign`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
      true
    ),

  resolveComplaint: (
    ref: string,
    payload: { resolutionNotes: string; remarks?: string }
  ) =>
    request<{ complaint: ComplaintDetail }>(
      `/api/admin/complaints/${encodeURIComponent(ref)}/resolve`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
      true
    ),
};
