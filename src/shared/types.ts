export const ISSUE_CATEGORIES = [
  'Garbage Overflow',
  'Road Damage and Potholes',
  'Water Leakage',
  'Drainage Problems',
  'Broken Streetlights',
  'Public Property Damage',
  'Other Civic Issues',
] as const;

export type IssueCategory = (typeof ISSUE_CATEGORIES)[number];

export const COMPLAINT_STATUSES = [
  'Submitted',
  'Under Review',
  'Assigned',
  'In Progress',
  'Resolved',
] as const;

export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

export interface DepartmentRecord {
  id: number;
  departmentName: string;
  category: IssueCategory;
  description: string;
}

export interface ComplaintHistoryItem {
  id: number;
  complaintId: number;
  previousStatus: ComplaintStatus | null;
  newStatus: ComplaintStatus;
  remarks: string;
  actorRole: 'Anonymous Submission' | 'Administrator' | 'Sample Archive';
  createdAt: string;
}

/** Public listing projection — excludes private tracking token, exact GPS coordinates, and full live descriptions */
export interface ComplaintPublicSummary {
  id: number;
  complaintNumber: string;
  category: IssueCategory;
  summary: string;
  areaLabel: string;
  imagePath: string | null;
  departmentName: string;
  status: ComplaintStatus;
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Authorized detail projection — returned ONLY with valid tracking token OR admin session */
export interface ComplaintDetail {
  id: number;
  complaintNumber: string;
  category: IssueCategory;
  description: string;
  location: string;
  latitude: number | null;
  longitude: number | null;
  imagePath: string | null;
  departmentId: number | null;
  departmentName: string;
  suggestedDepartmentName: string;
  status: ComplaintStatus;
  resolutionNotes: string | null;
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
  history: ComplaintHistoryItem[];
}

export interface SubmitComplaintResponse {
  complaintNumber: string;
  trackingToken: string;
  category: IssueCategory;
  departmentName: string;
  status: ComplaintStatus;
  createdAt: string;
  message: string;
}

export interface PublicStatsResponse {
  actual: {
    total: number;
    pending: number;
    underReview: number;
    assigned: number;
    inProgress: number;
    resolved: number;
  };
  sample: {
    total: number;
    pending: number;
    underReview: number;
    assigned: number;
    inProgress: number;
    resolved: number;
  };
  categoryBreakdown: Array<{
    category: IssueCategory;
    actualCount: number;
    sampleCount: number;
    departmentName: string;
  }>;
}

export interface AdminDashboardResponse {
  totals: {
    total: number;
    pending: number;
    submitted: number;
    underReview: number;
    assigned: number;
    inProgress: number;
    resolved: number;
    actualCount: number;
    sampleCount: number;
  };
  categoryBreakdown: Array<{
    category: IssueCategory;
    count: number;
    resolvedCount: number;
    actualCount: number;
    sampleCount: number;
  }>;
  departmentBreakdown: Array<{
    departmentId: number;
    departmentName: string;
    total: number;
    resolved: number;
    open: number;
  }>;
  recentActivity: Array<{
    id: number;
    complaintNumber: string;
    category: IssueCategory;
    previousStatus: ComplaintStatus | null;
    newStatus: ComplaintStatus;
    remarks: string;
    actorRole: string;
    createdAt: string;
  }>;
}

export const DEFAULT_CATEGORY_DEPARTMENT_MAP: Record<IssueCategory, string> = {
  'Garbage Overflow': 'Sanitation Department',
  'Road Damage and Potholes': 'Roads and Engineering Department',
  'Water Leakage': 'Water Supply Department',
  'Drainage Problems': 'Drainage Department',
  'Broken Streetlights': 'Electricity Department',
  'Public Property Damage': 'Municipal Administration',
  'Other Civic Issues': 'Municipal Administration',
};
