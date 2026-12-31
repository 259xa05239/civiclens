import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import {
  assignComplaintDepartment,
  createAnonymousComplaint,
  findComplaintRowByRef,
  getAllComplaintRows,
  getAllHistoryRows,
  getStoredAdminPasscodeHash,
  listDepartments,
  SAMPLE_DEMO_TOKENS,
  setStoredAdminPasscodeHash,
  suggestDepartmentForCategory,
  toComplaintDetail,
  toPublicSummary,
  updateComplaintStatus,
  verifyTrackingToken,
} from './server/db.ts';
import {
  hashPasscode,
  issueAdminToken,
  requireAdmin,
  revokeAdminToken,
  verifyPasscodeHash,
  verifyPlaintextPasscode,
  type AdminRequest,
} from './server/auth.ts';
import {
  getContentTypeForUpload,
  resolveSafeUploadPath,
  saveUploadedImage,
  uploadMiddleware,
} from './server/uploads.ts';
import {
  COMPLAINT_STATUSES,
  ISSUE_CATEGORIES,
  type AdminDashboardResponse,
  type PublicStatsResponse,
  type SubmitComplaintResponse,
} from './src/shared/types.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Strict Zod schemas — zero personal fields accepted
const complaintCreateSchema = z.object({
  category: z.enum(ISSUE_CATEGORIES),
  description: z
    .string()
    .trim()
    .min(15, 'Please describe the civic issue in at least 15 characters.')
    .max(2500),
  location: z
    .string()
    .trim()
    .min(5, 'Please enter the issue location or nearby landmark.')
    .max(400),
  latitude: z
    .union([z.number(), z.string(), z.null(), z.undefined()])
    .transform((val) => {
      if (val === null || val === undefined || val === '') return null;
      const n = Number(val);
      return Number.isFinite(n) ? n : NaN;
    })
    .refine((n) => n === null || (!Number.isNaN(n) && n >= -90 && n <= 90), {
      message: 'Latitude must be between -90 and 90.',
    }),
  longitude: z
    .union([z.number(), z.string(), z.null(), z.undefined()])
    .transform((val) => {
      if (val === null || val === undefined || val === '') return null;
      const n = Number(val);
      return Number.isFinite(n) ? n : NaN;
    })
    .refine((n) => n === null || (!Number.isNaN(n) && n >= -180 && n <= 180), {
      message: 'Longitude must be between -180 and 180.',
    }),
});

const trackSchema = z.object({
  complaintNumber: z.string().trim().min(3, 'Enter your complaint ID.').max(32),
  trackingToken: z.string().trim().min(6, 'Enter your private tracking token.').max(128),
});

const passcodeSetupSchema = z.object({
  passcode: z
    .string()
    .min(8, 'Administrator passcode must be at least 8 characters.')
    .max(128),
});

const passcodeLoginSchema = z.object({
  passcode: z.string().min(1, 'Enter the administrator passcode.').max(128),
});

const statusUpdateSchema = z.object({
  status: z.enum(COMPLAINT_STATUSES),
  remarks: z.string().trim().max(1000).optional().default(''),
  resolutionNotes: z.string().trim().max(1500).optional(),
});

const assignSchema = z.object({
  departmentId: z.coerce.number().int().positive(),
  remarks: z.string().trim().max(1000).optional().default(''),
  advanceStatusToAssigned: z.boolean().optional().default(true),
});

const resolveSchema = z.object({
  resolutionNotes: z
    .string()
    .trim()
    .min(5, 'Provide a brief resolution summary.')
    .max(1500),
  remarks: z.string().trim().max(1000).optional().default(''),
});

function formatZodError(error: z.ZodError): string {
  return error.issues.map((i) => i.message).join(' ');
}

function getParam(req: Request, key: string): string {
  const val = req.params[key];
  return Array.isArray(val) ? val[0] : val ?? '';
}

function isAdminConfigured(): { configured: boolean; envManaged: boolean } {
  const envPasscode = process.env.ADMIN_PASSCODE?.trim() ?? '';
  if (envPasscode) return { configured: true, envManaged: true };
  return { configured: Boolean(getStoredAdminPasscodeHash()), envManaged: false };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Privacy & security headers (do NOT log client IPs or set X-Frame-Options for iframe preview)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.use(express.json({ limit: '512kb' }));

  // --- Health ---
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, mode: 'anonymous-privacy-first' });
  });

  // --- Departments & Public Stats ---
  app.get('/api/departments', (_req, res) => {
    res.json({
      departments: listDepartments(),
      note: 'Department mapping is configurable and does not imply an active official government integration.',
    });
  });

  app.get('/api/stats', (_req, res) => {
    const all = getAllComplaintRows();
    const bucket = (rows: typeof all) => ({
      total: rows.length,
      pending: rows.filter((c) => c.status !== 'Resolved').length,
      underReview: rows.filter((c) => c.status === 'Under Review').length,
      assigned: rows.filter((c) => c.status === 'Assigned').length,
      inProgress: rows.filter((c) => c.status === 'In Progress').length,
      resolved: rows.filter((c) => c.status === 'Resolved').length,
    });

    const actualRows = all.filter((c) => !c.isSample);
    const sampleRows = all.filter((c) => c.isSample);

    const stats: PublicStatsResponse = {
      actual: bucket(actualRows),
      sample: bucket(sampleRows),
      categoryBreakdown: ISSUE_CATEGORIES.map((category) => ({
        category,
        actualCount: actualRows.filter((c) => c.category === category).length,
        sampleCount: sampleRows.filter((c) => c.category === category).length,
        departmentName: suggestDepartmentForCategory(category).departmentName,
      })),
    };
    res.json(stats);
  });

  // --- Safe Evidence Image Serving (Strictly gated for live complaints to protect privacy) ---
  app.get('/api/uploads/:filename', (req, res) => {
    const filename = getParam(req, 'filename');
    const safePath = resolveSafeUploadPath(filename);
    if (!safePath) {
      res.status(404).json({ error: 'Photograph not found.' });
      return;
    }

    // Require either valid admin session OR valid complaint tracking token query for live uploaded photos
    const expectedImagePath = `/api/uploads/${filename}`;
    const matchingComplaint = getAllComplaintRows().find((c) => c.imagePath === expectedImagePath);
    if (matchingComplaint && !matchingComplaint.isSample) {
      const authHeader = req.headers.authorization;
      const hasBearer = Boolean(authHeader && authHeader.startsWith('Bearer '));
      const tokenQuery = typeof req.query.token === 'string' ? req.query.token : '';
      const tokenValid =
        tokenQuery.length > 0 &&
        verifyTrackingToken(tokenQuery, matchingComplaint.trackingTokenHash);

      if (!tokenValid && !hasBearer) {
        res.status(403).json({ error: 'Tracking token or administrator access required.' });
        return;
      }
      if (!tokenValid && hasBearer) {
        // Defer to strict admin verification
        requireAdmin(req as AdminRequest, res, () => {
          res.setHeader('Content-Type', getContentTypeForUpload(filename));
          res.setHeader('X-Content-Type-Options', 'nosniff');
          res.sendFile(safePath);
        });
        return;
      }
    }

    res.setHeader('Content-Type', getContentTypeForUpload(filename));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(safePath);
  });

  // --- Anonymous Public Issue Listing (strictly excludes private descriptions, exact coordinates, and photos of live reports) ---
  app.get('/api/complaints', (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category : '';
    const status = typeof req.query.status === 'string' ? req.query.status : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const includeSample = req.query.includeSample !== 'false';

    let rows = getAllComplaintRows();
    if (!includeSample) rows = rows.filter((c) => !c.isSample);
    if (category && category !== 'all') rows = rows.filter((c) => c.category === category);
    if (status && status !== 'all') rows = rows.filter((c) => c.status === status);

    const summaries = rows.map(toPublicSummary);
    const filtered = search
      ? summaries.filter(
          (c) =>
            c.complaintNumber.toLowerCase().includes(search) ||
            c.category.toLowerCase().includes(search) ||
            c.areaLabel.toLowerCase().includes(search) ||
            c.departmentName.toLowerCase().includes(search)
        )
      : summaries;

    res.json({
      complaints: filtered,
      sampleDemoTokens: SAMPLE_DEMO_TOKENS,
    });
  });

  // --- Anonymous Complaint Submission (NO accounts, NO login, NO PII) ---
  app.post(
    '/api/complaints',
    (req, res, next) => {
      const ct = req.headers['content-type'] ?? '';
      if (ct.includes('multipart/form-data')) {
        uploadMiddleware.single('photo')(req, res, (err: unknown) => {
          if (err) {
            const message =
              err instanceof Error ? err.message : 'Invalid file upload. Maximum size is 5 MB.';
            res.status(400).json({ error: message });
            return;
          }
          next();
        });
      } else {
        next();
      }
    },
    (req: Request, res: Response) => {
      const parsed = complaintCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }

      let imagePath: string | null = null;
      if (req.file) {
        try {
          imagePath = saveUploadedImage(req.file);
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Failed to store photograph.';
          res.status(400).json({ error: message });
          return;
        }
      }

      const { complaint, rawTrackingToken } = createAnonymousComplaint({
        category: parsed.data.category,
        description: parsed.data.description,
        location: parsed.data.location,
        latitude: parsed.data.latitude,
        longitude: parsed.data.longitude,
        imagePath,
      });

      const responsePayload: SubmitComplaintResponse = {
        complaintNumber: complaint.complaintNumber,
        trackingToken: rawTrackingToken,
        category: complaint.category,
        departmentName: complaint.departmentName,
        status: complaint.status,
        createdAt: complaint.createdAt,
        message:
          'Anonymous complaint submitted. Save both your complaint ID and private tracking token now — the token cannot be recovered.',
      };

      res.status(201).json(responsePayload);
    }
  );

  // --- Private Complaint Tracking via POST body (keeps tracking token out of URLs/logs) ---
  app.post('/api/complaints/track', (req, res) => {
    const parsed = trackSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error) });
      return;
    }

    const row = findComplaintRowByRef(parsed.data.complaintNumber);
    if (!row || !verifyTrackingToken(parsed.data.trackingToken, row.trackingTokenHash)) {
      res.status(404).json({
        error: 'Complaint ID or private tracking token did not match any record.',
      });
      return;
    }

    const detail = toComplaintDetail(row);
    res.json({ complaint: detail });
  });

  // --- Passcode-Only Administrator Authentication (NO email/name/username/user table) ---
  app.get('/api/admin/status', (_req, res) => {
    res.json(isAdminConfigured());
  });

  app.post('/api/admin/setup', (req, res) => {
    const status = isAdminConfigured();
    if (status.configured) {
      res.status(409).json({
        error: 'An administrator passcode is already configured. Please sign in.',
      });
      return;
    }
    const parsed = passcodeSetupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error) });
      return;
    }
    setStoredAdminPasscodeHash(hashPasscode(parsed.data.passcode));
    const token = issueAdminToken();
    res.status(201).json({ token });
  });

  app.post('/api/admin/login', (req, res) => {
    const parsed = passcodeLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error) });
      return;
    }

    const envPasscode = process.env.ADMIN_PASSCODE?.trim() ?? '';
    const storedHash = getStoredAdminPasscodeHash();

    let ok = false;
    if (envPasscode) {
      ok = verifyPlaintextPasscode(parsed.data.passcode, envPasscode);
    } else if (storedHash) {
      ok = verifyPasscodeHash(parsed.data.passcode, storedHash);
    } else {
      res.status(409).json({
        error: 'No administrator passcode is set yet. Complete initial setup first.',
      });
      return;
    }

    if (!ok) {
      res.status(401).json({ error: 'Invalid administrator passcode.' });
      return;
    }
    res.json({ token: issueAdminToken() });
  });

  app.post('/api/admin/logout', (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      revokeAdminToken(authHeader.slice('Bearer '.length).trim());
    }
    res.json({ ok: true });
  });

  // --- Administrator Operations (No personal reporter fields exist anywhere) ---
  app.get('/api/admin/dashboard', requireAdmin, (_req, res) => {
    const rows = getAllComplaintRows();
    const departments = listDepartments();
    const history = getAllHistoryRows();
    const complaintMap = new Map(rows.map((r) => [r.id, r]));

    const payload: AdminDashboardResponse = {
      totals: {
        total: rows.length,
        pending: rows.filter((c) => c.status !== 'Resolved').length,
        submitted: rows.filter((c) => c.status === 'Submitted').length,
        underReview: rows.filter((c) => c.status === 'Under Review').length,
        assigned: rows.filter((c) => c.status === 'Assigned').length,
        inProgress: rows.filter((c) => c.status === 'In Progress').length,
        resolved: rows.filter((c) => c.status === 'Resolved').length,
        actualCount: rows.filter((c) => !c.isSample).length,
        sampleCount: rows.filter((c) => c.isSample).length,
      },
      categoryBreakdown: ISSUE_CATEGORIES.map((category) => {
        const catRows = rows.filter((c) => c.category === category);
        return {
          category,
          count: catRows.length,
          resolvedCount: catRows.filter((c) => c.status === 'Resolved').length,
          actualCount: catRows.filter((c) => !c.isSample).length,
          sampleCount: catRows.filter((c) => c.isSample).length,
        };
      }),
      departmentBreakdown: departments.map((dept) => {
        const deptRows = rows.filter((c) => c.departmentId === dept.id);
        return {
          departmentId: dept.id,
          departmentName: dept.departmentName,
          total: deptRows.length,
          resolved: deptRows.filter((c) => c.status === 'Resolved').length,
          open: deptRows.filter((c) => c.status !== 'Resolved').length,
        };
      }),
      recentActivity: history.slice(0, 12).map((h) => {
        const c = complaintMap.get(h.complaintId);
        return {
          id: h.id,
          complaintNumber: c?.complaintNumber ?? 'Unknown',
          category: c?.category ?? 'Other Civic Issues',
          previousStatus: h.previousStatus,
          newStatus: h.newStatus,
          remarks: h.remarks,
          actorRole: h.actorRole,
          createdAt: h.createdAt,
        };
      }),
    };

    res.json(payload);
  });

  app.get('/api/admin/complaints', requireAdmin, (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category : '';
    const status = typeof req.query.status === 'string' ? req.query.status : '';
    const location = typeof req.query.location === 'string' ? req.query.location.trim().toLowerCase() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const source = typeof req.query.source === 'string' ? req.query.source : 'all';

    let rows = getAllComplaintRows();
    if (source === 'actual') rows = rows.filter((c) => !c.isSample);
    if (source === 'sample') rows = rows.filter((c) => c.isSample);
    if (category && category !== 'all') rows = rows.filter((c) => c.category === category);
    if (status && status !== 'all') rows = rows.filter((c) => c.status === status);
    if (location) rows = rows.filter((c) => c.location.toLowerCase().includes(location));

    const details = rows.map(toComplaintDetail);
    const filtered = search
      ? details.filter(
          (c) =>
            c.complaintNumber.toLowerCase().includes(search) ||
            c.category.toLowerCase().includes(search) ||
            c.description.toLowerCase().includes(search) ||
            c.location.toLowerCase().includes(search) ||
            c.departmentName.toLowerCase().includes(search)
        )
      : details;

    res.json({ complaints: filtered });
  });

  app.patch('/api/complaints/:complaintRef/status', requireAdmin, (req: AdminRequest, res) => {
    const row = findComplaintRowByRef(getParam(req, 'complaintRef'));
    if (!row) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    const parsed = statusUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error) });
      return;
    }
    const updated = updateComplaintStatus({
      complaintId: row.id,
      newStatus: parsed.data.status,
      remarks: parsed.data.remarks,
      resolutionNotes: parsed.data.resolutionNotes,
    });
    res.json({ complaint: updated });
  });

  app.patch('/api/admin/complaints/:complaintRef/assign', requireAdmin, (req: AdminRequest, res) => {
    const row = findComplaintRowByRef(getParam(req, 'complaintRef'));
    if (!row) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    const parsed = assignSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error) });
      return;
    }
    const updated = assignComplaintDepartment({
      complaintId: row.id,
      departmentId: parsed.data.departmentId,
      remarks: parsed.data.remarks,
      advanceStatusToAssigned: parsed.data.advanceStatusToAssigned,
    });
    if (!updated) {
      res.status(404).json({ error: 'Selected department was not found.' });
      return;
    }
    res.json({ complaint: updated });
  });

  app.patch('/api/admin/complaints/:complaintRef/resolve', requireAdmin, (req: AdminRequest, res) => {
    const row = findComplaintRowByRef(getParam(req, 'complaintRef'));
    if (!row) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    const parsed = resolveSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error) });
      return;
    }
    const updated = updateComplaintStatus({
      complaintId: row.id,
      newStatus: 'Resolved',
      remarks: parsed.data.remarks || parsed.data.resolutionNotes,
      resolutionNotes: parsed.data.resolutionNotes,
    });
    res.json({ complaint: updated });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled server error:', err);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const assetsDir = path.resolve(process.cwd(), 'src', 'assets');
    if (fs.existsSync(assetsDir)) {
      app.use('/src/assets', express.static(assetsDir));
    }
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CivicLens anonymous server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CivicLens server:', err);
  process.exit(1);
});
