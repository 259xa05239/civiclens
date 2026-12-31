# CivicLens

**Anonymous, Privacy-First Civic Issue Reporting and Resolution Platform**  
*"Your City. Your Voice. Our Responsibility."*

## Strict Anonymous Reporting Policy

CivicLens collects **only** information describing the civic issue itself:

1. Issue category *(mandatory)*
2. Problem description *(mandatory)*
3. Issue location *(mandatory)*
4. GPS coordinates *(optional — captured only with browser permission)*
5. Photograph of the civic issue *(optional — must avoid people or personal information)*

CivicLens does **not** create citizen accounts, does **not** use citizen login or registration, does **not** collect names, phone numbers, email addresses, passwords, usernames, age, gender, ID documents, IP addresses, or device identifiers.

Every submitted complaint generates:
- A unique **Complaint ID** (`CL-YYYY-XXXX`)
- A cryptographically random **Private Tracking Token** (only its SHA-256 hash is stored on the server; the raw token is shown once on submission and cannot be recovered)

Public issue listings show anonymized category/area summaries only. Full descriptions, coordinates, photos, remarks, and audit history for live reports require either the matching **Complaint ID + Private Tracking Token** or an authorized administrator session.

---

## Local Setup & Commands

```bash
npm install
cp .env.example .env
npm run dev       # Express REST API + Vite frontend on port 3000
npm run build     # Production build
npm run lint      # TypeScript check
```

### Standalone PostgreSQL Schema

```bash
createdb civiclens
psql -d civiclens -f database/schema.sql
```

---

## Administrator Access (Passcode-Only, Zero Personal Info)

No administrator account, email, or username exists. On first launch:

1. Open **Admin**.
2. Create an administrator passcode (minimum 8 characters), which is salted and hashed with `scrypt`.
3. Optionally configure `ADMIN_PASSCODE` in `.env` to manage the passcode via environment secrets.

---

## REST API Reference

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Basic health check |
| `GET` | `/api/departments` | Public | Configurable department mapping list |
| `GET` | `/api/stats` | Public | Aggregate counts separating live vs sample records |
| `GET` | `/api/complaints` | Public | Anonymized public summaries only |
| `POST` | `/api/complaints` | Anonymous | Submit civic issue (JSON or `multipart/form-data` with optional `photo`) |
| `POST` | `/api/complaints/track` | Token | Look up full complaint details using `{ complaintNumber, trackingToken }` |
| `GET` | `/api/uploads/:filename` | Sample / Token / Admin | Safely serve uploaded photographs |
| `GET` | `/api/admin/status` | Public | Check whether an admin passcode is configured |
| `POST` | `/api/admin/setup` | One-time | Set initial admin passcode when unset |
| `POST` | `/api/admin/login` | Public | Authenticate with `{ passcode }` |
| `POST` | `/api/admin/logout` | Admin | Revoke active Bearer token |
| `GET` | `/api/admin/dashboard` | Admin | Live metrics, category breakdown, and department workload |
| `GET` | `/api/admin/complaints` | Admin | Searchable, filterable complaint management list |
| `PATCH` | `/api/complaints/:ref/status` | Admin | Update status and append anonymous audit log |
| `PATCH` | `/api/admin/complaints/:ref/assign` | Admin | Assign/reassign configurable department |
| `PATCH` | `/api/admin/complaints/:ref/resolve` | Admin | Mark complaint resolved with summary |
