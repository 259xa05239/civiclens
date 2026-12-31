import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  ComplaintDetail,
  ComplaintHistoryItem,
  ComplaintPublicSummary,
  ComplaintStatus,
  DepartmentRecord,
  IssueCategory,
} from '../src/shared/types.ts';
import { DEFAULT_CATEGORY_DEPARTMENT_MAP } from '../src/shared/types.ts';

export interface ComplaintRow {
  id: number;
  complaintNumber: string;
  trackingTokenHash: string;
  category: IssueCategory;
  description: string;
  location: string;
  latitude: number | null;
  longitude: number | null;
  imagePath: string | null;
  departmentId: number | null;
  status: ComplaintStatus;
  resolutionNotes: string | null;
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ComplaintHistoryRow {
  id: number;
  complaintId: number;
  previousStatus: ComplaintStatus | null;
  newStatus: ComplaintStatus;
  remarks: string;
  actorRole: 'Anonymous Submission' | 'Administrator' | 'Sample Archive';
  createdAt: string;
}

interface DatabaseState {
  schemaVersion: 2;
  meta: {
    nextDepartmentId: number;
    nextComplaintId: number;
    nextHistoryId: number;
    complaintSeq: number;
  };
  adminPasscodeHash: string | null;
  departments: DepartmentRecord[];
  complaints: ComplaintRow[];
  complaintHistory: ComplaintHistoryRow[];
}

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

export function hashTrackingToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken.trim()).digest('hex');
}

export function generateTrackingToken(): string {
  return crypto.randomBytes(18).toString('base64url');
}

export function verifyTrackingToken(rawToken: string, storedHash: string): boolean {
  const candidate = Buffer.from(hashTrackingToken(rawToken), 'hex');
  const expected = Buffer.from(storedHash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

const SEED_DEPARTMENTS: Array<Omit<DepartmentRecord, 'id'>> = [
  {
    departmentName: 'Sanitation Department',
    category: 'Garbage Overflow',
    description: 'Waste collection, overflow clearance, bin replacement, and street sweeping.',
  },
  {
    departmentName: 'Roads and Engineering Department',
    category: 'Road Damage and Potholes',
    description: 'Asphalt patching, crosswalk restoration, curb maintenance, and pavement repair.',
  },
  {
    departmentName: 'Water Supply Department',
    category: 'Water Leakage',
    description: 'Pipeline leaks, roadside valve repairs, service line maintenance, and pressure faults.',
  },
  {
    departmentName: 'Drainage Department',
    category: 'Drainage Problems',
    description: 'Storm drain clearance, culvert inspection, sewer blockage relief, and waterlogging.',
  },
  {
    departmentName: 'Electricity Department',
    category: 'Broken Streetlights',
    description: 'Streetlight pole outages, lamp replacement, underground wiring faults, and timers.',
  },
  {
    departmentName: 'Municipal Administration',
    category: 'Public Property Damage',
    description: 'General civic maintenance, benches, signage, parks, and cross-department issues.',
  },
];

// Clearly documented sample tracking tokens solely for illustrative sample records (never used on live reports)
export const SAMPLE_DEMO_TOKENS: Record<string, string> = {
  'CL-2026-0001': 'sample-track-0001',
  'CL-2026-0002': 'sample-track-0002',
  'CL-2026-0003': 'sample-track-0003',
  'CL-2026-0004': 'sample-track-0004',
};

function createInitialState(): DatabaseState {
  const departments: DepartmentRecord[] = SEED_DEPARTMENTS.map((dept, index) => ({
    id: index + 1,
    ...dept,
  }));

  const findDeptId = (name: string): number =>
    departments.find((d) => d.departmentName === name)?.id ?? departments[5].id;

  const now = Date.now();
  const daysAgo = (days: number, hours = 0) =>
    new Date(now - days * 86400_000 - hours * 3600_000).toISOString();

  // Strictly anonymous illustrative sample records (zero personal data)
  const complaints: ComplaintRow[] = [
    {
      id: 1,
      complaintNumber: 'CL-2026-0001',
      trackingTokenHash: hashTrackingToken(SAMPLE_DEMO_TOKENS['CL-2026-0001']),
      category: 'Road Damage and Potholes',
      description:
        'A wide asphalt depression has formed along the right curb lane immediately before the pedestrian crossing. Standing rainwater obscures its depth during overcast conditions.',
      location: 'Market Street & 4th Avenue Crossing, Civic District',
      latitude: 12.9716,
      longitude: 77.5946,
      imagePath: '/src/assets/images/issue_pothole_1798697868331.jpg',
      departmentId: findDeptId('Roads and Engineering Department'),
      status: 'In Progress',
      resolutionNotes: null,
      isSample: true,
      createdAt: daysAgo(9, 4),
      updatedAt: daysAgo(2, 3),
    },
    {
      id: 2,
      complaintNumber: 'CL-2026-0002',
      trackingTokenHash: hashTrackingToken(SAMPLE_DEMO_TOKENS['CL-2026-0002']),
      category: 'Broken Streetlights',
      description:
        'The corner pole fixture stays completely dark after dusk, creating a dimly lit section near the bus stop and sidewalk entrance.',
      location: 'Cedar Avenue Corner, Westgate Sector',
      latitude: 12.9752,
      longitude: 77.6011,
      imagePath: '/src/assets/images/issue_streetlight_1798697868655.jpg',
      departmentId: findDeptId('Electricity Department'),
      status: 'Assigned',
      resolutionNotes: null,
      isSample: true,
      createdAt: daysAgo(6, 2),
      updatedAt: daysAgo(3, 5),
    },
    {
      id: 3,
      complaintNumber: 'CL-2026-0003',
      trackingTokenHash: hashTrackingToken(SAMPLE_DEMO_TOKENS['CL-2026-0003']),
      category: 'Water Leakage',
      description:
        'Clear water is running steadily from the brass roadside utility valve onto the concrete curb and gathering along the edge of the asphalt lane.',
      location: 'Linden Street Curbside, Old Quarter',
      latitude: 12.9689,
      longitude: 77.5892,
      imagePath: '/src/assets/images/issue_water_leak_1798697867894.jpg',
      departmentId: findDeptId('Water Supply Department'),
      status: 'Under Review',
      resolutionNotes: null,
      isSample: true,
      createdAt: daysAgo(4, 1),
      updatedAt: daysAgo(1, 6),
    },
    {
      id: 4,
      complaintNumber: 'CL-2026-0004',
      trackingTokenHash: hashTrackingToken(SAMPLE_DEMO_TOKENS['CL-2026-0004']),
      category: 'Drainage Problems',
      description:
        'Fallen debris and leaves cover the intake opening and iron grate along the gutter, causing shallow water accumulation after light rainfall.',
      location: 'Oakwood Terrace East Gutter, Greenbelt Zone',
      latitude: 12.9794,
      longitude: 77.5978,
      imagePath: '/src/assets/images/issue_drainage_1798697869774.jpg',
      departmentId: findDeptId('Drainage Department'),
      status: 'Resolved',
      resolutionNotes:
        'Drainage crew cleared accumulated debris, flushed the inlet pipe, and verified steady surface runoff.',
      isSample: true,
      createdAt: daysAgo(14, 2),
      updatedAt: daysAgo(5, 1),
    },
  ];

  const complaintHistory: ComplaintHistoryRow[] = [
    {
      id: 1,
      complaintId: 1,
      previousStatus: null,
      newStatus: 'Submitted',
      remarks: 'Illustrative sample complaint recorded for reference.',
      actorRole: 'Sample Archive',
      createdAt: daysAgo(9, 4),
    },
    {
      id: 2,
      complaintId: 1,
      previousStatus: 'Submitted',
      newStatus: 'Under Review',
      remarks: 'Verified pothole dimensions from submitted street photograph.',
      actorRole: 'Sample Archive',
      createdAt: daysAgo(7, 2),
    },
    {
      id: 3,
      complaintId: 1,
      previousStatus: 'Under Review',
      newStatus: 'Assigned',
      remarks: 'Routed to Roads and Engineering Department patch crew.',
      actorRole: 'Sample Archive',
      createdAt: daysAgo(5, 3),
    },
    {
      id: 4,
      complaintId: 1,
      previousStatus: 'Assigned',
      newStatus: 'In Progress',
      remarks: 'Surface cutting and hot-mix asphalt patching scheduled for morning window.',
      actorRole: 'Sample Archive',
      createdAt: daysAgo(2, 3),
    },
    {
      id: 5,
      complaintId: 2,
      previousStatus: null,
      newStatus: 'Submitted',
      remarks: 'Illustrative sample complaint recorded for reference.',
      actorRole: 'Sample Archive',
      createdAt: daysAgo(6, 2),
    },
    {
      id: 6,
      complaintId: 2,
      previousStatus: 'Submitted',
      newStatus: 'Assigned',
      remarks: 'Assigned to Electricity Department lighting maintenance team.',
      actorRole: 'Sample Archive',
      createdAt: daysAgo(3, 5),
    },
    {
      id: 7,
      complaintId: 3,
      previousStatus: null,
      newStatus: 'Submitted',
      remarks: 'Illustrative sample complaint recorded for reference.',
      actorRole: 'Sample Archive',
      createdAt: daysAgo(4, 1),
    },
    {
      id: 8,
      complaintId: 3,
      previousStatus: 'Submitted',
      newStatus: 'Under Review',
      remarks: 'Initial review complete; inspection ticket prepared for Water Supply Department.',
      actorRole: 'Sample Archive',
      createdAt: daysAgo(1, 6),
    },
    {
      id: 9,
      complaintId: 4,
      previousStatus: null,
      newStatus: 'Submitted',
      remarks: 'Illustrative sample complaint recorded for reference.',
      actorRole: 'Sample Archive',
      createdAt: daysAgo(14, 2),
    },
    {
      id: 10,
      complaintId: 4,
      previousStatus: 'Submitted',
      newStatus: 'Assigned',
      remarks: 'Routed to Drainage Department storm sewer team.',
      actorRole: 'Sample Archive',
      createdAt: daysAgo(11, 5),
    },
    {
      id: 11,
      complaintId: 4,
      previousStatus: 'Assigned',
      newStatus: 'In Progress',
      remarks: 'Crew dispatched to clear intake grate and flush lateral pipe.',
      actorRole: 'Sample Archive',
      createdAt: daysAgo(8, 2),
    },
    {
      id: 12,
      complaintId: 4,
      previousStatus: 'In Progress',
      newStatus: 'Resolved',
      remarks:
        'Drainage crew cleared accumulated debris, flushed the inlet pipe, and verified steady surface runoff.',
      actorRole: 'Sample Archive',
      createdAt: daysAgo(5, 1),
    },
  ];

  return {
    schemaVersion: 2,
    meta: {
      nextDepartmentId: departments.length + 1,
      nextComplaintId: complaints.length + 1,
      nextHistoryId: complaintHistory.length + 1,
      complaintSeq: 5,
    },
    adminPasscodeHash: null,
    departments,
    complaints,
    complaintHistory,
  };
}

let stateCache: DatabaseState | null = null;

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadState(): DatabaseState {
  if (stateCache) return stateCache;
  ensureDir();
  if (!fs.existsSync(STORE_PATH)) {
    const initial = createInitialState();
    saveState(initial);
    return initial;
  }
  try {
    const raw = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8')) as Partial<DatabaseState>;
    // Automatically migrate off any pre-anonymous schema containing user tables
    if (raw.schemaVersion !== 2) {
      const initial = createInitialState();
      saveState(initial);
      return initial;
    }
    stateCache = raw as DatabaseState;
    return stateCache;
  } catch (err) {
    console.error('Failed to read database store, re-initializing cleanly:', err);
    const initial = createInitialState();
    saveState(initial);
    return initial;
  }
}

function saveState(state: DatabaseState): void {
  ensureDir();
  const tempPath = `${STORE_PATH}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tempPath, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tempPath, STORE_PATH);
  stateCache = state;
}

export function getStoredAdminPasscodeHash(): string | null {
  return loadState().adminPasscodeHash;
}

export function setStoredAdminPasscodeHash(hash: string): void {
  const state = loadState();
  state.adminPasscodeHash = hash;
  saveState(state);
}

export function listDepartments(): DepartmentRecord[] {
  return [...loadState().departments];
}

export function getDepartmentById(id: number | null): DepartmentRecord | undefined {
  if (id === null) return undefined;
  return loadState().departments.find((d) => d.id === id);
}

export function suggestDepartmentForCategory(category: IssueCategory): DepartmentRecord {
  const departments = loadState().departments;
  const targetName = DEFAULT_CATEGORY_DEPARTMENT_MAP[category];
  return (
    departments.find((d) => d.departmentName === targetName) ??
    departments.find((d) => d.category === category) ??
    departments[departments.length - 1]
  );
}

function getHistoryForComplaint(complaintId: number): ComplaintHistoryItem[] {
  return loadState()
    .complaintHistory.filter((h) => h.complaintId === complaintId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((h) => ({
      id: h.id,
      complaintId: h.complaintId,
      previousStatus: h.previousStatus,
      newStatus: h.newStatus,
      remarks: h.remarks,
      actorRole: h.actorRole,
      createdAt: h.createdAt,
    }));
}

/** Public summary redacts private details on live reports (never exposes tokens, exact GPS, or full text) */
export function toPublicSummary(row: ComplaintRow): ComplaintPublicSummary {
  const assignedDept = getDepartmentById(row.departmentId);
  const suggestedDept = suggestDepartmentForCategory(row.category);

  // Extract a broad area label (last segment after comma) for live reports to avoid exposing exact spot details publicly
  const parts = row.location
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const areaLabel = row.isSample
    ? row.location
    : parts.length > 1
      ? parts[parts.length - 1]
      : 'Area details hidden for privacy';

  const summary = row.isSample
    ? row.description.length > 140
      ? `${row.description.slice(0, 137)}...`
      : row.description
    : 'Private anonymous submission. Enter the complaint ID and tracking token to view full details.';

  return {
    id: row.id,
    complaintNumber: row.complaintNumber,
    category: row.category,
    summary,
    areaLabel,
    imagePath: row.isSample ? row.imagePath : null,
    departmentName: assignedDept?.departmentName ?? suggestedDept.departmentName,
    status: row.status,
    isSample: row.isSample,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** Full complaint detail — strictly returned only after tracking-token check or admin auth */
export function toComplaintDetail(row: ComplaintRow): ComplaintDetail {
  const assignedDept = getDepartmentById(row.departmentId);
  const suggestedDept = suggestDepartmentForCategory(row.category);
  return {
    id: row.id,
    complaintNumber: row.complaintNumber,
    category: row.category,
    description: row.description,
    location: row.location,
    latitude: row.latitude,
    longitude: row.longitude,
    imagePath: row.imagePath,
    departmentId: row.departmentId,
    departmentName: assignedDept?.departmentName ?? suggestedDept.departmentName,
    suggestedDepartmentName: suggestedDept.departmentName,
    status: row.status,
    resolutionNotes: row.resolutionNotes,
    isSample: row.isSample,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    history: getHistoryForComplaint(row.id),
  };
}

export function createAnonymousComplaint(input: {
  category: IssueCategory;
  description: string;
  location: string;
  latitude: number | null;
  longitude: number | null;
  imagePath: string | null;
}): { complaint: ComplaintDetail; rawTrackingToken: string } {
  const state = loadState();
  const year = new Date().getUTCFullYear();
  const seq = String(state.meta.complaintSeq++).padStart(4, '0');
  const complaintNumber = `CL-${year}-${seq}`;
  const rawTrackingToken = generateTrackingToken();
  const suggestedDept = suggestDepartmentForCategory(input.category);
  const nowIso = new Date().toISOString();

  const row: ComplaintRow = {
    id: state.meta.nextComplaintId++,
    complaintNumber,
    trackingTokenHash: hashTrackingToken(rawTrackingToken),
    category: input.category,
    description: input.description.trim(),
    location: input.location.trim(),
    latitude: input.latitude,
    longitude: input.longitude,
    imagePath: input.imagePath,
    departmentId: suggestedDept.id,
    status: 'Submitted',
    resolutionNotes: null,
    isSample: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  state.complaints.push(row);
  state.complaintHistory.push({
    id: state.meta.nextHistoryId++,
    complaintId: row.id,
    previousStatus: null,
    newStatus: 'Submitted',
    remarks: `Anonymous complaint received. Suggested department: ${suggestedDept.departmentName}.`,
    actorRole: 'Anonymous Submission',
    createdAt: nowIso,
  });

  saveState(state);
  return {
    complaint: toComplaintDetail(row),
    rawTrackingToken,
  };
}

export function findComplaintRowByRef(ref: string): ComplaintRow | undefined {
  const cleaned = ref.trim();
  const state = loadState();
  const upper = cleaned.toUpperCase();
  const byNumber = state.complaints.find((c) => c.complaintNumber.toUpperCase() === upper);
  if (byNumber) return byNumber;
  if (/^\d+$/.test(cleaned)) {
    const id = Number(cleaned);
    return state.complaints.find((c) => c.id === id);
  }
  return undefined;
}

export function getAllComplaintRows(): ComplaintRow[] {
  return [...loadState().complaints].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getAllHistoryRows(): ComplaintHistoryRow[] {
  return [...loadState().complaintHistory].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function updateComplaintStatus(input: {
  complaintId: number;
  newStatus: ComplaintStatus;
  remarks: string;
  resolutionNotes?: string;
}): ComplaintDetail | null {
  const state = loadState();
  const row = state.complaints.find((c) => c.id === input.complaintId);
  if (!row) return null;

  const previousStatus = row.status;
  const nowIso = new Date().toISOString();
  row.status = input.newStatus;
  row.updatedAt = nowIso;

  if (input.newStatus === 'Resolved' && input.resolutionNotes !== undefined) {
    row.resolutionNotes = input.resolutionNotes.trim();
  } else if (input.newStatus === 'Resolved' && !row.resolutionNotes && input.remarks.trim()) {
    row.resolutionNotes = input.remarks.trim();
  }

  state.complaintHistory.push({
    id: state.meta.nextHistoryId++,
    complaintId: row.id,
    previousStatus,
    newStatus: input.newStatus,
    remarks:
      input.remarks.trim() || `Status updated from ${previousStatus} to ${input.newStatus}.`,
    actorRole: 'Administrator',
    createdAt: nowIso,
  });

  saveState(state);
  return toComplaintDetail(row);
}

export function assignComplaintDepartment(input: {
  complaintId: number;
  departmentId: number;
  remarks: string;
  advanceStatusToAssigned?: boolean;
}): ComplaintDetail | null {
  const state = loadState();
  const row = state.complaints.find((c) => c.id === input.complaintId);
  const dept = state.departments.find((d) => d.id === input.departmentId);
  if (!row || !dept) return null;

  const previousStatus = row.status;
  const nowIso = new Date().toISOString();
  row.departmentId = dept.id;
  row.updatedAt = nowIso;

  const shouldAdvance =
    input.advanceStatusToAssigned !== false &&
    (row.status === 'Submitted' || row.status === 'Under Review');
  if (shouldAdvance) {
    row.status = 'Assigned';
  }

  state.complaintHistory.push({
    id: state.meta.nextHistoryId++,
    complaintId: row.id,
    previousStatus,
    newStatus: row.status,
    remarks: input.remarks.trim() || `Assigned to ${dept.departmentName}.`,
    actorRole: 'Administrator',
    createdAt: nowIso,
  });

  saveState(state);
  return toComplaintDetail(row);
}
