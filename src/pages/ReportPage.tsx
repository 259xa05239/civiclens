import { Check, CheckCircle2, Copy, LocateFixed, ShieldAlert, Trash2, UploadCloud } from 'lucide-react';
import { type ChangeEvent, type FormEvent, useEffect, useState } from 'react';
import { api } from '../lib/api.ts';
import type { IssueCategory, SubmitComplaintResponse } from '../shared/types.ts';
import { DEFAULT_CATEGORY_DEPARTMENT_MAP, ISSUE_CATEGORIES } from '../shared/types.ts';

interface ReportPageProps {
  onTrackWithToken: (complaintNumber: string, trackingToken: string) => void;
  onSubmitted: () => void;
}

export function ReportPage({ onTrackWithToken, onSubmitted }: ReportPageProps) {
  // STRICTLY ONLY the 5 permitted issue fields
  const [category, setCategory] = useState<IssueCategory>('Road Damage and Potholes');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [geoLoading, setGeoLoading] = useState(false);
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SubmitComplaintResponse | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handlePhotoChange = (e: ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please select a JPEG, PNG, or WebP photograph.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Photograph must be smaller than 5 MB.');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPhoto(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const clearPhoto = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPhoto(null);
    setPreviewUrl(null);
  };

  const detectLocation = () => {
    setGeoMessage(null);
    if (!('geolocation' in navigator)) {
      setGeoMessage('Location detection is unavailable in this browser. You can enter coordinates manually or leave them blank.');
      return;
    }
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude.toFixed(6);
        const lng = position.coords.longitude.toFixed(6);
        setLatitude(lat);
        setLongitude(lng);
        setGeoMessage(`Coordinates attached (${lat}, ${lng}). They remain private.`);
        setGeoLoading(false);
      },
      (err) => {
        setGeoMessage(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission was declined. GPS coordinates will not be collected.'
            : 'Unable to detect coordinates right now. You may leave them empty.'
        );
        setGeoLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const clearCoordinates = () => {
    setLatitude('');
    setLongitude('');
    setGeoMessage(null);
  };

  const copyText = async (value: string, kind: 'id' | 'token') => {
    try {
      await navigator.clipboard.writeText(value);
      if (kind === 'id') {
        setCopiedId(true);
        setTimeout(() => setCopiedId(false), 1800);
      } else {
        setCopiedToken(true);
        setTimeout(() => setCopiedToken(false), 1800);
      }
    } catch {
      // Clipboard API may be restricted in some frames; value stays selectable
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (description.trim().length < 15) {
      setError('Please describe the civic issue in at least 15 characters.');
      return;
    }
    if (location.trim().length < 5) {
      setError('Please enter the issue location or nearest landmark.');
      return;
    }

    const formData = new FormData();
    formData.append('category', category);
    formData.append('description', description.trim());
    formData.append('location', location.trim());
    if (latitude.trim()) formData.append('latitude', latitude.trim());
    if (longitude.trim()) formData.append('longitude', longitude.trim());
    if (photo) formData.append('photo', photo);

    setSubmitting(true);
    try {
      const response = await api.submitAnonymousComplaint(formData);
      setResult(response);
      onSubmitted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit anonymous report.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setResult(null);
    setDescription('');
    setLocation('');
    setLatitude('');
    setLongitude('');
    setGeoMessage(null);
    clearPhoto();
  };

  if (result) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12 animate-settle">
        <div className="bg-white border border-slate-200 rounded-md p-6 sm:p-8 space-y-6">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-6 w-6 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h1 className="font-display text-2xl font-bold text-navy-900">
                Anonymous Report Submitted
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                No personal identity information, IP address, or device identifier was recorded.
              </p>
            </div>
          </div>

          <div className="p-4 bg-amber-50 border border-amber-200 rounded-md flex items-start gap-2.5 text-sm text-amber-950">
            <ShieldAlert className="h-4 w-4 text-amber-800 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="leading-relaxed">
              <strong>Save both codes right now.</strong> Because CivicLens collects no email or
              account information, your private tracking token cannot be recovered once you leave
              this screen.
            </p>
          </div>

          <div className="space-y-4">
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-md flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">Complaint ID</p>
                <p className="font-mono text-xl font-semibold text-navy-900 tabular-nums mt-0.5">
                  {result.complaintNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void copyText(result.complaintNumber, 'id')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-navy-900 bg-white border border-slate-300 hover:border-navy-900 rounded-md transition-colors cursor-pointer shrink-0"
              >
                {copiedId ? <Check className="h-3.5 w-3.5 text-teal-700" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedId ? 'Copied' : 'Copy ID'}</span>
              </button>
            </div>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-md flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">Private Tracking Token (shown once)</p>
                <p className="font-mono text-sm sm:text-base font-semibold text-teal-800 break-all mt-0.5">
                  {result.trackingToken}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void copyText(result.trackingToken, 'token')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-navy-900 bg-white border border-slate-300 hover:border-navy-900 rounded-md transition-colors cursor-pointer shrink-0"
              >
                {copiedToken ? <Check className="h-3.5 w-3.5 text-teal-700" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedToken ? 'Copied' : 'Copy Token'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm pt-1">
              <div>
                <p className="text-xs text-slate-500">Category</p>
                <p className="font-medium text-navy-900">{result.category}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Suggested Department</p>
                <p className="font-medium text-navy-900">{result.departmentName}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => onTrackWithToken(result.complaintNumber, result.trackingToken)}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-600 rounded-md transition-colors cursor-pointer"
            >
              Open Private Tracking View
            </button>
            <button
              type="button"
              onClick={resetForm}
              className="px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:border-navy-900 rounded-md transition-colors cursor-pointer"
            >
              Submit Another Issue
            </button>
          </div>
        </div>
      </div>
    );
  }

  const suggestedDepartment = DEFAULT_CATEGORY_DEPARTMENT_MAP[category];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 animate-settle">
      <div className="pb-6 border-b border-slate-200">
        <h1 className="font-display text-3xl font-bold tracking-tight text-navy-900">
          Report a Civic Issue Anonymously
        </h1>
        <p className="mt-2 text-sm sm:text-base text-slate-600 max-w-2xl">
          No account or personal details are requested. Provide only information about the civic
          issue below and save your generated tracking token after submission.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-md p-6 space-y-6">
          {error && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-md text-sm text-red-800">
              {error}
            </div>
          )}

          {/* 1. Issue category (mandatory) */}
          <div>
            <label htmlFor="report-category" className="block text-sm font-medium text-slate-800 mb-1">
              1. Issue Category <span className="text-red-700">*</span>
            </label>
            <select
              id="report-category"
              required
              value={category}
              onChange={(e) => setCategory(e.target.value as IssueCategory)}
              className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-md focus:border-teal-600 focus:outline-none"
            >
              {ISSUE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-xs text-slate-500">
              Suggested department: <strong className="text-navy-900">{suggestedDepartment}</strong>{' '}
              (configurable mapping, not an official government integration).
            </p>
          </div>

          {/* 2. Problem description (mandatory) */}
          <div>
            <label htmlFor="report-description" className="block text-sm font-medium text-slate-800 mb-1">
              2. Problem Description <span className="text-red-700">*</span>
            </label>
            <textarea
              id="report-description"
              required
              minLength={15}
              maxLength={2500}
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the civic issue, severity, and safety impact. Do not include names, phone numbers, or other personal information."
              className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-md focus:border-teal-600 focus:outline-none resize-y"
            />
          </div>

          {/* 3. Issue location (mandatory) */}
          <div>
            <label htmlFor="report-location" className="block text-sm font-medium text-slate-800 mb-1">
              3. Issue Location <span className="text-red-700">*</span>
            </label>
            <input
              id="report-location"
              type="text"
              required
              minLength={5}
              maxLength={400}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Street intersection, landmark, park entrance, or neighborhood sector"
              className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-md focus:border-teal-600 focus:outline-none"
            />
          </div>

          {/* 4. GPS coordinates (optional, only with location permission) */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <p className="text-sm font-medium text-slate-800">
                4. GPS Coordinates <span className="text-xs font-normal text-slate-500">(optional, permission required)</span>
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={detectLocation}
                  disabled={geoLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-700 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-md transition-colors cursor-pointer"
                >
                  <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{geoLoading ? 'Requesting permission...' : 'Detect GPS Location'}</span>
                </button>
                {(latitude || longitude) && (
                  <button
                    type="button"
                    onClick={clearCoordinates}
                    className="text-xs text-slate-600 hover:text-navy-900 underline cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {geoMessage && <p className="text-xs text-teal-800">{geoMessage}</p>}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="report-lat" className="block text-xs font-medium text-slate-600 mb-1">
                  Latitude
                </label>
                <input
                  id="report-lat"
                  type="text"
                  inputMode="decimal"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="report-lng" className="block text-xs font-medium text-slate-600 mb-1">
                  Longitude
                </label>
                <input
                  id="report-lng"
                  type="text"
                  inputMode="decimal"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-600 disabled:opacity-60 rounded-md transition-colors cursor-pointer"
            >
              {submitting ? 'Submitting Report...' : 'Submit Anonymous Report'}
            </button>
          </div>
        </div>

        {/* 5. Photograph of the civic issue (optional) */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
            <h2 className="font-display text-sm font-semibold text-navy-900">
              5. Issue Photograph <span className="font-normal text-slate-500">(optional)</span>
            </h2>
            <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-md p-3">
              Photographs should show <strong>only the civic issue</strong> (road damage, waste,
              leak, drain, or light fixture). Please avoid capturing faces, people, license plates,
              private homes, or personal documents.
            </p>

            {previewUrl ? (
              <div className="space-y-3">
                <div className="rounded-md overflow-hidden border border-slate-200 bg-slate-100">
                  <img
                    src={previewUrl}
                    alt="Preview of civic issue photograph"
                    className="w-full h-52 object-cover"
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span className="truncate max-w-[180px]">{photo?.name}</span>
                  <button
                    type="button"
                    onClick={clearPhoto}
                    className="inline-flex items-center gap-1 text-red-700 hover:text-red-900 font-medium cursor-pointer shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                </div>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center border border-dashed border-slate-300 hover:border-teal-600 rounded-md py-10 px-4 text-center cursor-pointer bg-slate-50 transition-colors">
                <UploadCloud className="h-6 w-6 text-teal-700 mb-2" aria-hidden="true" />
                <span className="text-sm font-medium text-navy-900">Attach issue photo</span>
                <span className="text-xs text-slate-500 mt-1">JPEG, PNG, or WebP up to 5 MB</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoChange}
                  className="sr-only"
                />
              </label>
            )}
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-md p-5 text-xs text-slate-600 space-y-2 leading-relaxed">
            <p className="font-semibold text-navy-900">Zero Personal Data Collected</p>
            <p>
              This form intentionally omits name, email, phone, password, username, and ID fields.
              Attached photos are protected and accessible only with your private tracking token
              or an authorized administrator session.
            </p>
          </div>
        </aside>
      </form>
    </div>
  );
}
