import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  AlertTriangle,
  BellRing,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  Filter,
  FolderOpen,
  Layers,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  BUSINESS_ACTIVITY_OPTIONS,
  BUSINESS_DOMAINS,
  LEGAL_STRUCTURES,
  TURNOVER_BANDS,
  evaluateCompliance,
  getDomainMeta,
} from '../../../shared/complianceEngine.js';
import { apiRequest, getAccessToken } from '../../services/apiClient.js';
import { useApp } from '../../store.jsx';

const RECORDS_STORAGE_PREFIX = 'udyora_compliance_records_v2';
const DOCS_STORAGE_PREFIX = 'udyora_compliance_docs_v2';

const APP_STATUS_OPTIONS = [
  { value: 'not_started', label: 'Not Started' },
  { value: 'preparing', label: 'Preparing Docs' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'in_review', label: 'In Review' },
  { value: 'approved', label: 'Approved / Active' },
  { value: 'renewal_due', label: 'Renewal Due' },
  { value: 'expired', label: 'Expired' },
];

const CATEGORY_STYLES = {
  mandatory: 'bg-rose-50 text-rose-800 border-rose-200',
  conditional: 'bg-amber-50 text-amber-800 border-amber-200',
  optional: 'bg-slate-50 text-slate-700 border-slate-200',
};

const APP_STATUS_STYLES = {
  not_started: 'bg-slate-50 text-slate-700 border-slate-200',
  preparing: 'bg-sky-50 text-sky-800 border-sky-200',
  submitted: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  in_review: 'bg-amber-50 text-amber-800 border-amber-200',
  approved: 'bg-[#E8EFE9] text-[#315C49] border-[#C9D8CC]',
  renewal_due: 'bg-amber-100 text-amber-900 border-amber-300',
  expired: 'bg-rose-100 text-rose-800 border-rose-300',
};

const VERIFICATION_STYLES = {
  pending_review: 'bg-amber-50 text-amber-800 border-amber-200',
  verified: 'bg-[#E8EFE9] text-[#315C49] border-[#C9D8CC]',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  expired: 'bg-rose-100 text-rose-800 border-rose-300',
};

function loadJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, val) {
  try {
    window.localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // Ignore storage quota errors
  }
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

function formatBytes(bytes = 0) {
  if (!bytes) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function ComplianceCentre({ business, updateBusiness }) {
  const { currentUser } = useApp();
  const location = useLocation();
  const userId = currentUser?.id || 'anonymous';

  const recordsKey = `${RECORDS_STORAGE_PREFIX}_${encodeURIComponent(userId)}`;
  const docsKey = `${DOCS_STORAGE_PREFIX}_${encodeURIComponent(userId)}`;

  const [recordsByReqId, setRecordsByReqId] = useState(() => loadJson(recordsKey, {}));
  const [documents, setDocuments] = useState(() => loadJson(docsKey, []));
  const [apiSyncError, setApiSyncError] = useState('');
  const [uploadNotice, setUploadNotice] = useState('');

  // Filters (initialized & synced with URL search params for deep-linking / voice navigation)
  const [domainFilter, setDomainFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [deadlineFilter, setDeadlineFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [expandedIds, setExpandedIds] = useState({});
  const [editingDomainModal, setEditingDomainModal] = useState(false);
  const [eligibilityModal, setEligibilityModal] = useState({ open: false, focusReqId: null });

  // Sync URL query params (e.g., ?status=pending from voice assistant)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const s = params.get('status');
    const c = params.get('category');
    const d = params.get('domain');
    const dl = params.get('deadline');
    if (s) setStatusFilter(s);
    if (c) setCategoryFilter(c);
    if (d) setDomainFilter(d);
    if (dl) setDeadlineFilter(dl);
  }, [location.search]);

  // Reload per-user state whenever userId changes
  useEffect(() => {
    setRecordsByReqId(loadJson(recordsKey, {}));
    setDocuments(loadJson(docsKey, []));
  }, [recordsKey, docsKey]);

  // Persist locally on changes
  useEffect(() => {
    saveJson(recordsKey, recordsByReqId);
  }, [recordsKey, recordsByReqId]);

  useEffect(() => {
    saveJson(docsKey, documents);
  }, [docsKey, documents]);

  // Merge with backend Supabase API when authenticated with Bearer token
  useEffect(() => {
    if (!getAccessToken()) return;
    let active = true;
    apiRequest('/compliance')
      .then((res) => {
        if (!active || !res) return;
        if (Array.isArray(res.requirements)) {
          const nextRecs = {};
          const nextDocs = [];
          for (const req of res.requirements) {
            nextRecs[req.id] = {
              requirement_id: req.id,
              application_status: req.applicationStatus,
              is_completed: req.isCompleted,
              reference_number: req.referenceNumber,
              issue_date: req.issueDate,
              expiry_date: req.expiryDate,
              renewal_reminder_days: req.renewalReminderDays,
              checklist_state: req.checklistState || {},
              notes: req.notes || '',
            };
            if (Array.isArray(req.uploadedDocuments)) {
              nextDocs.push(...req.uploadedDocuments);
            }
          }
          setRecordsByReqId((prev) => ({ ...prev, ...nextRecs }));
          if (nextDocs.length > 0) setDocuments(nextDocs);
        }
      })
      .catch(() => {
        // Offline or Supabase not configured: localStorage stays authoritative
      });
    return () => {
      active = false;
    };
  }, [userId]);

  // Build unified business profile for compliance evaluation
  const effectiveProfile = useMemo(() => {
    const details = currentUser?.details || {};
    return {
      businessName: business?.name || details.businessName || '',
      businessDomain:
        business?.domain ||
        details.businessDomain ||
        business?.category ||
        details.industry ||
        '',
      businessSubdomain:
        business?.subdomain || details.businessSubdomain || details.subdomain || '',
      secondaryDomains:
        Array.isArray(business?.secondaryDomains) && business.secondaryDomains.length > 0
          ? business.secondaryDomains
          : details.secondaryDomains || [],
      legalStructure:
        business?.legalStructure || details.legalStructure || 'Sole Proprietorship',
      businessActivities:
        business?.activities || details.businessActivities || [],
      annualTurnoverBand:
        business?.turnoverBand || details.annualTurnoverBand || 'Under ₹12L',
      employeeCount:
        business?.employeeCount ?? details.employeeCount ?? 0,
      hasPhysicalPremises:
        business?.hasPhysicalPremises ?? details.hasPhysicalPremises,
      interstateSales:
        business?.interstateSales ?? details.interstateSales,
      sellsOnline:
        business?.sellsOnline ?? details.sellsOnline,
      exportsGoodsOrServices:
        business?.exportsGoodsOrServices ?? details.exportsGoodsOrServices,
      businessLocation:
        business?.location ||
        details.businessLocation ||
        [currentUser?.city, currentUser?.state].filter(Boolean).join(', '),
      state: currentUser?.state || '',
      city: currentUser?.city || '',
    };
  }, [business, currentUser]);

  const evaluation = useMemo(
    () =>
      evaluateCompliance({
        profile: effectiveProfile,
        recordsByReqId,
        documents,
      }),
    [effectiveProfile, recordsByReqId, documents]
  );

  const { context, requirements, summary, renewalAlerts } = evaluation;

  const missingProfileFields = useMemo(() => {
    const missing = [];
    const bizName = String(effectiveProfile.businessName || '').trim();
    if (!bizName || /^not specified/i.test(bizName)) {
      missing.push('Business name');
    }
    if (!effectiveProfile.businessDomain || effectiveProfile.businessDomain === 'other') {
      missing.push('Primary business domain');
    }
    if (!effectiveProfile.legalStructure) {
      missing.push('Legal structure');
    }
    if (!effectiveProfile.annualTurnoverBand) {
      missing.push('Annual turnover band');
    }
    if (!effectiveProfile.businessLocation && !effectiveProfile.state) {
      missing.push('State / business location');
    }
    return missing;
  }, [effectiveProfile]);

  const focusedEligibilityItem = useMemo(() => {
    if (!eligibilityModal.focusReqId) return null;
    return requirements.find((r) => r.id === eligibilityModal.focusReqId) || null;
  }, [eligibilityModal.focusReqId, requirements]);

  const openEligibilityModal = (reqId = null) => {
    setEligibilityModal({ open: true, focusReqId: reqId });
  };

  // Domain edit draft state
  const [profileDraft, setProfileDraft] = useState(null);
  const openProfileEditor = () => {
    setProfileDraft({
      businessName: context.businessName,
      businessDomain: context.primaryDomainId,
      businessSubdomain: context.primarySubdomain,
      secondaryDomains: [...context.secondaryDomainIds],
      legalStructure: context.legalStructure,
      annualTurnoverBand: context.turnoverBand,
      employeeCount: context.employeeCount,
      hasPhysicalPremises: context.hasPhysicalPremises,
      sellsOnline: context.sellsOnline,
      interstateSales: context.interstateSales,
      exportsGoodsOrServices: context.exportsGoodsOrServices,
      location: context.location,
    });
    setEditingDomainModal(true);
  };

  const handleSaveDomainProfile = (e) => {
    e.preventDefault();
    if (!profileDraft) return;
    const domMeta = getDomainMeta(profileDraft.businessDomain);
    const updatedBiz = {
      ...(business || {}),
      name: profileDraft.businessName || business?.name || '',
      category: domMeta.label,
      domain: domMeta.id,
      subdomain: profileDraft.businessSubdomain || domMeta.subdomains[0] || '',
      secondaryDomains: profileDraft.secondaryDomains || [],
      legalStructure: profileDraft.legalStructure,
      turnoverBand: profileDraft.annualTurnoverBand,
      employeeCount: Number(profileDraft.employeeCount) || 0,
      hasPhysicalPremises: Boolean(profileDraft.hasPhysicalPremises),
      sellsOnline: Boolean(profileDraft.sellsOnline),
      interstateSales: Boolean(profileDraft.interstateSales),
      exportsGoodsOrServices: Boolean(profileDraft.exportsGoodsOrServices),
      location: profileDraft.location || business?.location || '',
    };
    updateBusiness?.(updatedBiz);
    setEditingDomainModal(false);
    setUploadNotice('Business domain & compliance profile updated.');
  };

  const updateRequirementRecord = useCallback(
    (reqId, patch) => {
      setRecordsByReqId((prev) => {
        const current = prev[reqId] || {};
        const nextRecord = {
          ...current,
          ...patch,
          requirement_id: reqId,
        };
        if (getAccessToken()) {
          apiRequest(`/compliance/requirements/${encodeURIComponent(reqId)}`, {
            method: 'PUT',
            body: JSON.stringify({
              domainSnapshot: context.primaryDomainId,
              applicationStatus: nextRecord.application_status ?? nextRecord.applicationStatus ?? 'not_started',
              isCompleted: Boolean(nextRecord.is_completed ?? nextRecord.isCompleted),
              referenceNumber: nextRecord.reference_number ?? nextRecord.referenceNumber ?? '',
              issueDate: nextRecord.issue_date ?? nextRecord.issueDate ?? '',
              expiryDate: nextRecord.expiry_date ?? nextRecord.expiryDate ?? '',
              renewalReminderDays:
                nextRecord.renewal_reminder_days ?? nextRecord.renewalReminderDays ?? 45,
              checklistState: nextRecord.checklist_state ?? nextRecord.checklistState ?? {},
              notes: nextRecord.notes ?? '',
            }),
          }).catch(() => {});
        }
        return { ...prev, [reqId]: nextRecord };
      });
    },
    [context.primaryDomainId]
  );

  const handleToggleComplete = (item) => {
    const nextDone = !item.isCompleted;
    updateRequirementRecord(item.id, {
      is_completed: nextDone,
      application_status: nextDone
        ? 'approved'
        : item.applicationStatus === 'approved'
        ? 'not_started'
        : item.applicationStatus,
    });
  };

  const handleToggleDocChecklist = (item, docCheckId) => {
    const prevState = item.checklistState || {};
    updateRequirementRecord(item.id, {
      checklist_state: { ...prevState, [docCheckId]: !prevState[docCheckId] },
    });
  };

  const handleFileUpload = async (item, docCheck, file) => {
    if (!file) return;
    setApiSyncError('');
    if (file.size > 1.2 * 1024 * 1024) {
      setApiSyncError('File size must be under 1.2 MB for secure storage.');
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      const docName = docCheck?.name || file.name;
      const newDoc = {
        id: `doc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        user_id: userId,
        requirement_id: item.id,
        doc_checklist_id: docCheck?.id || '',
        document_name: docName,
        file_name: file.name,
        file_type: file.type || 'application/octet-stream',
        file_size: file.size,
        file_data_url: dataUrl,
        verification_status: 'pending_review',
        verification_notes: '',
        uploaded_at: new Date().toISOString(),
      };

      if (getAccessToken()) {
        try {
          const saved = await apiRequest('/compliance/documents', {
            method: 'POST',
            body: JSON.stringify({
              requirementId: item.id,
              docChecklistId: newDoc.doc_checklist_id,
              documentName: docName,
              fileName: file.name,
              fileType: newDoc.file_type,
              fileSize: file.size,
              fileDataUrl: dataUrl,
            }),
          });
          if (saved?.document?.id) {
            newDoc.id = saved.document.id;
          }
        } catch {
          // Keep locally persisted copy
        }
      }

      setDocuments((prev) => [newDoc, ...prev]);
      if (docCheck?.id) {
        updateRequirementRecord(item.id, {
          checklist_state: { ...(item.checklistState || {}), [docCheck.id]: true },
        });
      }
      setUploadNotice(`Uploaded "${file.name}" for ${item.title}.`);
      setTimeout(() => setUploadNotice(''), 3500);
    } catch (err) {
      setApiSyncError(err?.message || 'Could not upload document.');
    }
  };

  const handleUpdateDocVerification = (docId, status) => {
    setDocuments((prev) =>
      prev.map((d) =>
        d.id === docId
          ? {
              ...d,
              verification_status: status,
              verified_at: status === 'verified' ? new Date().toISOString() : null,
            }
          : d
      )
    );
    if (getAccessToken()) {
      apiRequest(`/compliance/documents/${encodeURIComponent(docId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ verificationStatus: status }),
      }).catch(() => {});
    }
  };

  const handleDeleteDocument = (docId) => {
    setDocuments((prev) => prev.filter((d) => d.id !== docId));
    if (getAccessToken()) {
      apiRequest(`/compliance/documents/${encodeURIComponent(docId)}`, {
        method: 'DELETE',
      }).catch(() => {});
    }
  };

  // Available domain filter options derived from user's registered domains
  const domainFilterOptions = useMemo(() => {
    const map = new Map();
    map.set('baseline', 'Core & Legal Structure');
    for (const dId of context.allDomainIds) {
      map.set(dId, getDomainMeta(dId).label);
    }
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [context.allDomainIds]);

  const filteredRequirements = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requirements.filter((item) => {
      if (domainFilter !== 'all' && !item.matchedDomainIds.includes(domainFilter)) {
        return false;
      }
      if (categoryFilter !== 'all' && item.category !== categoryFilter) {
        return false;
      }
      if (statusFilter !== 'all') {
        if (statusFilter === 'completed' && item.statusBucket !== 'completed') return false;
        if (statusFilter === 'pending' && item.isCompleted) return false;
        if (statusFilter === 'missing_docs' && item.missingDocuments.length === 0) return false;
        if (statusFilter === 'expiring' && !item.isExpiringSoon && !item.isExpired) return false;
        if (statusFilter === 'expired' && !item.isExpired) return false;
      }
      if (deadlineFilter !== 'all') {
        if (deadlineFilter === 'overdue' && item.deadlineUrgency !== 'overdue') return false;
        if (
          deadlineFilter === 'within_30_days' &&
          item.deadlineUrgency !== 'within_30_days' &&
          item.deadlineUrgency !== 'overdue'
        ) {
          return false;
        }
        if (
          deadlineFilter === 'within_90_days' &&
          !['overdue', 'within_30_days', 'within_90_days'].includes(item.deadlineUrgency)
        ) {
          return false;
        }
        if (deadlineFilter === 'no_deadline' && item.deadlineUrgency !== 'no_deadline') return false;
      }
      if (q) {
        const hay = `${item.title} ${item.authority} ${item.applicabilityReason} ${item.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [requirements, domainFilter, categoryFilter, statusFilter, deadlineFilter, searchQuery]);

  const toggleExpand = (id) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-[#24332B]">
              Domain-Specific Compliance Centre
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#C9D8CC] bg-[#E8EFE9] px-2.5 py-0.5 text-xs font-semibold text-[#315C49]">
              <Layers className="h-3.5 w-3.5" />
              {context.primaryDomainLabel}
            </span>
          </div>
          <p className="mt-1 text-sm text-[#5B6B62]">
            Tailored Indian registrations, licences, statutory regulations, document vault & expiry tracking for your business profile.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openEligibilityModal(null)}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#315C49] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#264939] cursor-pointer"
          >
            <ClipboardCheck className="h-3.5 w-3.5" />
            View Eligibility
          </button>
          <button
            type="button"
            onClick={openProfileEditor}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-[#315C49] bg-white px-3.5 py-2 text-xs font-semibold text-[#315C49] transition-colors hover:bg-[#E8EFE9] cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit Domain & Activities
          </button>
        </div>
      </div>

      {/* Business Domain & Context Summary Card */}
      <section className="rounded-xl border border-[#DCE4DD] bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#5B6B62]">
              <Building2 className="h-3.5 w-3.5 text-[#315C49]" />
              <span>{context.businessName || 'Registered Business Profile'}</span>
              <span>·</span>
              <span>{context.legalStructure}</span>
              {context.location && (
                <>
                  <span>·</span>
                  <span>{context.location}</span>
                </>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-[#315C49] px-2.5 py-1 text-xs font-medium text-white">
                Primary: {context.primaryDomainLabel}
              </span>
              {context.primarySubdomain && (
                <span className="rounded-lg border border-[#DCE4DD] bg-[#F7F8F5] px-2.5 py-1 text-xs font-medium text-[#24332B]">
                  Subdomain: {context.primarySubdomain}
                </span>
              )}
              {context.secondaryDomainLabels.map((lbl) => (
                <span
                  key={lbl}
                  className="rounded-lg border border-[#C9D8CC] bg-[#E8EFE9] px-2.5 py-1 text-xs font-medium text-[#315C49]"
                >
                  + {lbl}
                </span>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 text-[11px] text-[#5B6B62]">
            <span className="rounded-md bg-[#F7F8F5] px-2 py-1 border border-[#E5ECE6]">
              Turnover: {context.turnoverBand}
            </span>
            <span className="rounded-md bg-[#F7F8F5] px-2 py-1 border border-[#E5ECE6]">
              Staff: {context.employeeCount}
            </span>
            {context.hasPhysicalPremises && (
              <span className="rounded-md bg-[#F7F8F5] px-2 py-1 border border-[#E5ECE6]">
                Physical Premises
              </span>
            )}
            {context.sellsOnline && (
              <span className="rounded-md bg-[#F7F8F5] px-2 py-1 border border-[#E5ECE6]">
                Online / D2C
              </span>
            )}
            {context.interstateSales && (
              <span className="rounded-md bg-[#F7F8F5] px-2 py-1 border border-[#E5ECE6]">
                Inter-state Supply
              </span>
            )}
            {context.exportsGoodsOrServices && (
              <span className="rounded-md bg-[#F7F8F5] px-2 py-1 border border-[#E5ECE6]">
                Exports
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Alerts / Notices */}
      {apiSyncError && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
          <span className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            {apiSyncError}
          </span>
          <button type="button" onClick={() => setApiSyncError('')} className="underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {uploadNotice && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#C9D8CC] bg-[#E8EFE9] px-4 py-2.5 text-xs text-[#315C49]">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {uploadNotice}
          </span>
          <button type="button" onClick={() => setUploadNotice('')} className="underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Renewal & Expiry Reminders */}
      {renewalAlerts.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <BellRing className="h-4 w-4 text-amber-700" />
            <span>Renewal & Expiry Alerts ({renewalAlerts.length})</span>
          </div>
          <ul className="mt-2 space-y-1 text-xs">
            {renewalAlerts.map((alert) => (
              <li key={alert.requirementId} className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong>{alert.title}</strong> —{' '}
                  {alert.severity === 'expired'
                    ? `Expired ${Math.abs(alert.daysUntilExpiry)} day(s) ago (${alert.expiryDate})`
                    : `Expires in ${alert.daysUntilExpiry} day(s) (${alert.expiryDate})`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('expiring');
                    setExpandedIds((p) => ({ ...p, [alert.requirementId]: true }));
                  }}
                  className="font-semibold underline cursor-pointer"
                >
                  Review & Renew
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-xl border border-[#DCE4DD] bg-white p-4">
          <p className="text-[11px] font-medium uppercase tracking-wide text-[#5B6B62]">Readiness</p>
          <p className="mt-1 text-2xl font-semibold text-[#315C49]">{summary.completionPercent}%</p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E8EFE9]">
            <div
              className="h-full rounded-full bg-[#315C49] transition-all"
              style={{ width: `${summary.completionPercent}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-[#6B7A71]">
            Mandatory: {summary.mandatoryCompleted}/{summary.mandatoryTotal}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setStatusFilter('completed')}
          className="rounded-xl border border-[#DCE4DD] bg-white p-4 text-left hover:border-[#315C49] cursor-pointer"
        >
          <p className="text-[11px] font-medium uppercase tracking-wide text-[#5B6B62]">Completed</p>
          <p className="mt-1 text-2xl font-semibold text-[#24332B]">{summary.completed}</p>
          <p className="mt-1 text-[11px] text-[#315C49]">Verified & active</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('pending')}
          className="rounded-xl border border-[#DCE4DD] bg-white p-4 text-left hover:border-[#315C49] cursor-pointer"
        >
          <p className="text-[11px] font-medium uppercase tracking-wide text-[#5B6B62]">Pending</p>
          <p className="mt-1 text-2xl font-semibold text-[#24332B]">{summary.pending}</p>
          <p className="mt-1 text-[11px] text-[#5B6B62]">Action needed</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('missing_docs')}
          className="rounded-xl border border-[#DCE4DD] bg-white p-4 text-left hover:border-amber-500 cursor-pointer"
        >
          <p className="text-[11px] font-medium uppercase tracking-wide text-[#5B6B62]">
            Missing Docs
          </p>
          <p className="mt-1 text-2xl font-semibold text-amber-700">{summary.missingDocsCount}</p>
          <p className="mt-1 text-[11px] text-amber-700">Upload required files</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('expiring')}
          className="rounded-xl border border-[#DCE4DD] bg-white p-4 text-left hover:border-rose-500 cursor-pointer col-span-2 sm:col-span-1"
        >
          <p className="text-[11px] font-medium uppercase tracking-wide text-[#5B6B62]">
            Expiring / Expired
          </p>
          <p className="mt-1 text-2xl font-semibold text-rose-700">
            {summary.expiringCount + summary.expiredCount}
          </p>
          <p className="mt-1 text-[11px] text-rose-700">
            {summary.expiredCount} expired · {summary.expiringCount} expiring
          </p>
        </button>
      </div>

      {/* Filters Toolbar */}
      <section className="rounded-xl border border-[#DCE4DD] bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#24332B]">
            <Filter className="h-3.5 w-3.5 text-[#315C49]" />
            <span>Filter Requirements ({filteredRequirements.length} of {requirements.length})</span>
          </div>
          {(domainFilter !== 'all' ||
            categoryFilter !== 'all' ||
            statusFilter !== 'all' ||
            deadlineFilter !== 'all' ||
            searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setDomainFilter('all');
                setCategoryFilter('all');
                setStatusFilter('all');
                setDeadlineFilter('all');
                setSearchQuery('');
              }}
              className="text-xs font-semibold text-[#315C49] underline cursor-pointer"
            >
              Reset all filters
            </button>
          )}
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#789783]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search licence or rule..."
              aria-label="Search compliance requirements"
              className="w-full rounded-lg border border-[#CBD6CE] bg-white py-2 pl-9 pr-3 text-xs text-[#24332B] focus:border-[#315C49] focus:outline-none"
            />
          </div>

          <select
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value)}
            aria-label="Filter by domain"
            className="rounded-lg border border-[#CBD6CE] bg-white px-3 py-2 text-xs text-[#24332B] focus:border-[#315C49] focus:outline-none"
          >
            <option value="all">All Applicable Domains</option>
            {domainFilterOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="rounded-lg border border-[#CBD6CE] bg-white px-3 py-2 text-xs text-[#24332B] focus:border-[#315C49] focus:outline-none"
          >
            <option value="all">All Categories</option>
            <option value="mandatory">Mandatory</option>
            <option value="conditional">Conditional</option>
            <option value="optional">Optional</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="rounded-lg border border-[#CBD6CE] bg-white px-3 py-2 text-xs text-[#24332B] focus:border-[#315C49] focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="completed">Completed</option>
            <option value="pending">Pending</option>
            <option value="missing_docs">Missing Documents</option>
            <option value="expiring">Expiring / Expired</option>
            <option value="expired">Expired Only</option>
          </select>

          <select
            value={deadlineFilter}
            onChange={(e) => setDeadlineFilter(e.target.value)}
            aria-label="Filter by deadline"
            className="rounded-lg border border-[#CBD6CE] bg-white px-3 py-2 text-xs text-[#24332B] focus:border-[#315C49] focus:outline-none"
          >
            <option value="all">All Deadlines</option>
            <option value="overdue">Overdue / Expired</option>
            <option value="within_30_days">Due within 30 days</option>
            <option value="within_90_days">Due within 90 days</option>
            <option value="no_deadline">No expiry tracked</option>
          </select>
        </div>
      </section>

      {/* Official Verification Disclaimer */}
      <div className="flex items-start gap-2.5 rounded-xl border border-[#DCE4DD] bg-[#E8EFE9]/70 px-4 py-3 text-xs text-[#315C49]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          Showing <strong>{requirements.length}</strong> domain-relevant compliance requirements for{' '}
          <strong>{context.primaryDomainLabel}</strong>
          {context.primarySubdomain ? ` (${context.primarySubdomain})` : ''}. Irrelevant sector licences are excluded. Always confirm final applicability with official government portals or a qualified CA.
        </p>
      </div>

      {/* Requirements List */}
      {filteredRequirements.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#C9D8CC] bg-white p-10 text-center">
          <FolderOpen className="mx-auto h-8 w-8 text-[#789783]" />
          <p className="mt-2 text-sm font-semibold text-[#24332B]">
            No compliance items match your active filters
          </p>
          <p className="mt-1 text-xs text-[#5B6B62]">
            Clear filters to see all domain-specific requirements for {context.primaryDomainLabel}.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredRequirements.map((item) => {
            const isOpen = Boolean(expandedIds[item.id]);
            const appStatusLabel =
              APP_STATUS_OPTIONS.find((o) => o.value === item.applicationStatus)?.label ||
              item.applicationStatus;

            return (
              <article
                key={item.id}
                className="overflow-hidden rounded-xl border border-[#DCE4DD] bg-white transition-shadow hover:shadow-xs"
              >
                {/* Card Header */}
                <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <input
                      type="checkbox"
                      checked={item.isCompleted}
                      onChange={() => handleToggleComplete(item)}
                      aria-label={`Mark ${item.title} completed`}
                      className="mt-1 h-4 w-4 shrink-0 accent-[#315C49] cursor-pointer"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3
                          className={`text-sm font-semibold ${
                            item.isCompleted ? 'text-[#315C49]' : 'text-[#24332B]'
                          }`}
                        >
                          {item.title}
                        </h3>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold capitalize ${
                            CATEGORY_STYLES[item.category] || CATEGORY_STYLES.conditional
                          }`}
                        >
                          {item.category}
                        </span>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                            APP_STATUS_STYLES[item.applicationStatus] || APP_STATUS_STYLES.not_started
                          }`}
                        >
                          {appStatusLabel}
                        </span>
                        {item.isExpired && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-800">
                            <AlertTriangle className="h-3 w-3" />
                            Expired
                          </span>
                        )}
                        {!item.isExpired && item.isExpiringSoon && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                            <Clock className="h-3 w-3" />
                            Expires in {item.daysUntilExpiry}d
                          </span>
                        )}
                      </div>

                      <p className="mt-1 text-xs text-[#5B6B62]">{item.authority}</p>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#24332B]">
                        {item.applicabilityReason}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[#5B6B62]">
                        {item.matchedDomainLabels.map((dl) => (
                          <span
                            key={dl}
                            className="rounded bg-[#F7F8F5] px-2 py-0.5 border border-[#E5ECE6]"
                          >
                            {dl}
                          </span>
                        ))}
                        <span className="inline-flex items-center gap-1">
                          <FileText className="h-3 w-3 text-[#315C49]" />
                          {item.uploadedDocuments.length} uploaded · {item.verifiedDocumentsCount} verified
                        </span>
                        {item.missingDocuments.length > 0 && !item.isCompleted && (
                          <span className="font-medium text-amber-700">
                            {item.missingDocuments.length} required doc(s) missing
                          </span>
                        )}
                        {item.expiryDate && (
                          <span className="inline-flex items-center gap-1">
                            <CalendarClock className="h-3 w-3 text-[#315C49]" />
                            Expiry: {item.expiryDate}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap shrink-0 items-center gap-2 self-end sm:self-start">
                    <button
                      type="button"
                      onClick={() => openEligibilityModal(item.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#315C49]/30 bg-[#E8EFE9] px-2.5 py-1.5 text-xs font-semibold text-[#315C49] hover:bg-[#E8EFE9]/70 cursor-pointer"
                    >
                      <ClipboardCheck className="h-3.5 w-3.5" />
                      <span>View Eligibility</span>
                    </button>
                    <a
                      href={item.officialUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DCE4DD] bg-[#F7F8F5] px-2.5 py-1.5 text-xs font-medium text-[#315C49] hover:bg-[#E8EFE9]"
                    >
                      <span>Official Portal</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => toggleExpand(item.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#315C49]/25 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#315C49] hover:bg-[#E8EFE9] cursor-pointer"
                    >
                      <span>{isOpen ? 'Hide Details' : 'Manage & Docs'}</span>
                      {isOpen ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Expanded Management Panel */}
                {isOpen && (
                  <div className="border-t border-[#E5ECE6] bg-[#F7F8F5]/70 p-4 sm:p-5 space-y-5">
                    <div className="grid gap-4 lg:grid-cols-2">
                      {/* Guidance & Official Procedure */}
                      <div className="rounded-xl border border-[#DCE4DD] bg-white p-4 space-y-3">
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-[#315C49]">
                          Rules, Thresholds & Application Steps
                        </h4>
                        <p className="text-xs leading-relaxed text-[#24332B]">
                          {item.costAndThresholdNote}
                        </p>
                        <ol className="space-y-1.5 text-xs leading-relaxed text-[#24332B]">
                          {item.applicationSteps.map((step, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#E8EFE9] text-[10px] font-bold text-[#315C49]">
                                {idx + 1}
                              </span>
                              <span>{step}</span>
                            </li>
                          ))}
                        </ol>
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EDF1EE] text-[11px] text-[#5B6B62]">
                          <span>Verified ref: {item.lastVerified}</span>
                          <a
                            href={item.officialUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-[#315C49] underline"
                          >
                            {item.officialPortalLabel}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      </div>

                      {/* Application Status & Expiry Tracking */}
                      <div className="rounded-xl border border-[#DCE4DD] bg-white p-4 space-y-3">
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-[#315C49]">
                          Application Status, Expiry & Renewal Tracking
                        </h4>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-[#5B6B62]">
                              Application Status
                            </label>
                            <select
                              value={item.applicationStatus}
                              onChange={(e) =>
                                updateRequirementRecord(item.id, {
                                  application_status: e.target.value,
                                  is_completed: e.target.value === 'approved',
                                })
                              }
                              className="w-full rounded-lg border border-[#CBD6CE] bg-white px-2.5 py-1.5 text-xs text-[#24332B]"
                            >
                              {APP_STATUS_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-[#5B6B62]">
                              Licence / Reference No.
                            </label>
                            <input
                              type="text"
                              value={item.referenceNumber}
                              onChange={(e) =>
                                updateRequirementRecord(item.id, {
                                  reference_number: e.target.value,
                                })
                              }
                              placeholder="e.g., 21226001000123"
                              className="w-full rounded-lg border border-[#CBD6CE] bg-white px-2.5 py-1.5 text-xs text-[#24332B]"
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-[#5B6B62]">
                              Issue Date
                            </label>
                            <input
                              type="date"
                              value={item.issueDate}
                              onChange={(e) =>
                                updateRequirementRecord(item.id, {
                                  issue_date: e.target.value,
                                })
                              }
                              className="w-full rounded-lg border border-[#CBD6CE] bg-white px-2.5 py-1.5 text-xs text-[#24332B]"
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-[#5B6B62]">
                              Expiry / Renewal Date
                            </label>
                            <input
                              type="date"
                              value={item.expiryDate}
                              onChange={(e) =>
                                updateRequirementRecord(item.id, {
                                  expiry_date: e.target.value,
                                })
                              }
                              className="w-full rounded-lg border border-[#CBD6CE] bg-white px-2.5 py-1.5 text-xs text-[#24332B]"
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-[#5B6B62]">
                              Renewal Reminder Lead
                            </label>
                            <select
                              value={item.renewalReminderDays}
                              onChange={(e) =>
                                updateRequirementRecord(item.id, {
                                  renewal_reminder_days: Number(e.target.value),
                                })
                              }
                              className="w-full rounded-lg border border-[#CBD6CE] bg-white px-2.5 py-1.5 text-xs text-[#24332B]"
                            >
                              <option value={15}>15 days before expiry</option>
                              <option value={30}>30 days before expiry</option>
                              <option value={45}>45 days before expiry</option>
                              <option value={60}>60 days before expiry</option>
                              <option value={90}>90 days before expiry</option>
                            </select>
                          </div>

                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-[#5B6B62]">
                              Compliance Notes
                            </label>
                            <input
                              type="text"
                              value={item.notes}
                              onChange={(e) =>
                                updateRequirementRecord(item.id, {
                                  notes: e.target.value,
                                })
                              }
                              placeholder="CA contact, filing notes..."
                              className="w-full rounded-lg border border-[#CBD6CE] bg-white px-2.5 py-1.5 text-xs text-[#24332B]"
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Document Checklist & File Upload Vault */}
                    <div className="rounded-xl border border-[#DCE4DD] bg-white p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-[#315C49]">
                          Document Checklist, Upload & Verification
                        </h4>
                        <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#315C49] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#264939] cursor-pointer">
                          <Plus className="h-3.5 w-3.5" />
                          <span>Upload Supporting File</span>
                          <input
                            type="file"
                            accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) handleFileUpload(item, null, file);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      </div>

                      {/* Required Document Slots */}
                      <div className="grid gap-2 sm:grid-cols-2">
                        {item.requiredDocuments.map((docCheck) => {
                          const checked = Boolean(item.checklistState?.[docCheck.id]);
                          const matchingUploaded = item.uploadedDocuments.filter(
                            (d) => (d.doc_checklist_id || d.docChecklistId) === docCheck.id
                          );
                          return (
                            <div
                              key={docCheck.id}
                              className="flex items-center justify-between gap-2 rounded-lg border border-[#E5ECE6] bg-[#F7F8F5] px-3 py-2"
                            >
                              <label className="flex items-center gap-2 text-xs text-[#24332B] cursor-pointer min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checked || matchingUploaded.length > 0}
                                  onChange={() => handleToggleDocChecklist(item, docCheck.id)}
                                  className="accent-[#315C49]"
                                />
                                <span className="truncate">
                                  {docCheck.name}
                                  {docCheck.required && (
                                    <span className="ml-1 text-rose-600">*</span>
                                  )}
                                </span>
                              </label>
                              <label className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#CBD6CE] bg-white px-2 py-1 text-[11px] font-medium text-[#315C49] hover:bg-[#E8EFE9] cursor-pointer">
                                <Upload className="h-3 w-3" />
                                <span>Upload</span>
                                <input
                                  type="file"
                                  accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx"
                                  className="hidden"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) handleFileUpload(item, docCheck, file);
                                    e.target.value = '';
                                  }}
                                />
                              </label>
                            </div>
                          );
                        })}
                      </div>

                      {/* Uploaded Files List */}
                      {item.uploadedDocuments.length > 0 && (
                        <div className="space-y-2 pt-2 border-t border-[#EDF1EE]">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5B6B62]">
                            Uploaded Documents ({item.uploadedDocuments.length})
                          </p>
                          <div className="divide-y divide-[#EDF1EE] rounded-lg border border-[#E5ECE6]">
                            {item.uploadedDocuments.map((doc) => {
                              const vStatus =
                                doc.verification_status || doc.verificationStatus || 'pending_review';
                              return (
                                <div
                                  key={doc.id}
                                  className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <FileCheck2 className="h-4 w-4 shrink-0 text-[#315C49]" />
                                    <div className="min-w-0">
                                      <p className="truncate text-xs font-medium text-[#24332B]">
                                        {doc.document_name || doc.documentName} —{' '}
                                        <span className="text-[#5B6B62]">
                                          {doc.file_name || doc.fileName}
                                        </span>
                                      </p>
                                      <p className="text-[11px] text-[#6B7A71]">
                                        {formatBytes(doc.file_size ?? doc.fileSize)} · Uploaded{' '}
                                        {String(doc.uploaded_at || doc.uploadedAt || '').slice(0, 10)}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span
                                      className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                                        VERIFICATION_STYLES[vStatus] || VERIFICATION_STYLES.pending_review
                                      }`}
                                    >
                                      {vStatus === 'verified'
                                        ? 'Verified'
                                        : vStatus === 'rejected'
                                        ? 'Needs Re-upload'
                                        : 'Pending Verification'}
                                    </span>

                                    <select
                                      value={vStatus}
                                      onChange={(e) =>
                                        handleUpdateDocVerification(doc.id, e.target.value)
                                      }
                                      aria-label={`Verification status for ${doc.file_name || doc.fileName}`}
                                      className="rounded border border-[#CBD6CE] bg-white px-1.5 py-0.5 text-[11px] text-[#24332B]"
                                    >
                                      <option value="pending_review">Pending Review</option>
                                      <option value="verified">Mark Verified</option>
                                      <option value="rejected">Flag / Reject</option>
                                    </select>

                                    {(doc.file_data_url || doc.fileDataUrl) && (
                                      <a
                                        href={doc.file_data_url || doc.fileDataUrl}
                                        download={doc.file_name || doc.fileName || 'document'}
                                        className="rounded border border-[#CBD6CE] p-1 text-[#315C49] hover:bg-[#E8EFE9]"
                                        title="Download document"
                                      >
                                        <Download className="h-3.5 w-3.5" />
                                      </a>
                                    )}

                                    <button
                                      type="button"
                                      onClick={() => handleDeleteDocument(doc.id)}
                                      className="rounded border border-rose-200 p-1 text-rose-700 hover:bg-rose-50 cursor-pointer"
                                      title="Delete document"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* View Eligibility Modal */}
      {eligibilityModal.open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#24332B]/45 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="Compliance & Eligibility Check"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setEligibilityModal({ open: false, focusReqId: null });
            }
          }}
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#DCE4DD] bg-white p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-[#E5ECE6] pb-3">
              <div>
                <h2 className="text-base font-semibold text-[#24332B]">
                  {focusedEligibilityItem
                    ? `Eligibility Check — ${focusedEligibilityItem.title}`
                    : 'Compliance & Registration Eligibility Report'}
                </h2>
                <p className="mt-0.5 text-xs text-[#5B6B62]">
                  Evaluated from your business domain, legal structure, turnover, activities, and uploaded compliance documents.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEligibilityModal({ open: false, focusReqId: null })}
                aria-label="Close eligibility dialog"
                className="rounded-lg p-1.5 text-[#5B6B62] hover:bg-[#E8EFE9] hover:text-[#24332B] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {missingProfileFields.length > 0 && (
              <div
                role="alert"
                className="flex flex-col gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-semibold">
                    Complete missing business profile information for exact eligibility:
                  </p>
                  <p className="mt-0.5">Missing: {missingProfileFields.join(', ')}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEligibilityModal({ open: false, focusReqId: null });
                    openProfileEditor();
                  }}
                  className="shrink-0 rounded-lg bg-[#315C49] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#264939] cursor-pointer"
                >
                  Complete Details
                </button>
              </div>
            )}

            <div className="rounded-xl border border-[#DCE4DD] bg-[#F7F8F5] p-3.5 text-xs text-[#24332B]">
              <p className="font-semibold">
                {context.businessName || 'Registered Business'} ({currentUser?.role || 'founder'}) · {context.primaryDomainLabel}
              </p>
              <p className="mt-1 text-[#5B6B62]">
                {context.legalStructure} · Turnover: {context.turnoverBand} · Staff: {context.employeeCount} ·{' '}
                {context.location || 'India'}
              </p>
            </div>

            <div className="space-y-3">
              {(focusedEligibilityItem ? [focusedEligibilityItem] : requirements).map((reqItem) => {
                const statusBadge = reqItem.isCompleted
                  ? 'Completed / Verified'
                  : reqItem.category === 'mandatory'
                  ? 'Mandatory — Eligible & Required'
                  : reqItem.category === 'conditional'
                  ? 'Conditional — Check Criteria'
                  : 'Optional — Beneficial Registration';

                return (
                  <div
                    key={reqItem.id}
                    className="rounded-xl border border-[#DCE4DD] bg-white p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-[#24332B]">{reqItem.title}</h3>
                        <p className="text-[11px] text-[#5B6B62]">{reqItem.authority}</p>
                      </div>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                          reqItem.isCompleted
                            ? 'border-[#C9D8CC] bg-[#E8EFE9] text-[#315C49]'
                            : CATEGORY_STYLES[reqItem.category] || CATEGORY_STYLES.conditional
                        }`}
                      >
                        {statusBadge}
                      </span>
                    </div>

                    <p className="text-xs leading-relaxed text-[#24332B]">
                      <strong>Why it applies / Eligibility criteria:</strong> {reqItem.applicabilityReason}
                    </p>
                    {reqItem.costAndThresholdNote && (
                      <p className="text-xs text-[#5B6B62]">
                        <strong>Thresholds & Fees:</strong> {reqItem.costAndThresholdNote}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[#5B6B62]">
                      <span>
                        Documents: {reqItem.uploadedDocuments.length} uploaded ·{' '}
                        {reqItem.missingDocuments.length === 0
                          ? 'All required docs uploaded'
                          : `${reqItem.missingDocuments.length} missing (${reqItem.missingDocuments.slice(0, 2).join(', ')})`}
                      </span>
                      <a
                        href={reqItem.officialUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#315C49] underline"
                      >
                        {reqItem.officialPortalLabel || 'Official Portal'}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end gap-2 border-t border-[#E5ECE6] pt-3">
              {focusedEligibilityItem && (
                <button
                  type="button"
                  onClick={() => setEligibilityModal({ open: true, focusReqId: null })}
                  className="rounded-lg border border-[#CBD6CE] bg-white px-3.5 py-2 text-xs font-medium text-[#24332B] hover:bg-[#F7F8F5] cursor-pointer"
                >
                  View All Requirements ({requirements.length})
                </button>
              )}
              <button
                type="button"
                onClick={() => setEligibilityModal({ open: false, focusReqId: null })}
                className="rounded-lg bg-[#315C49] px-4 py-2 text-xs font-semibold text-white hover:bg-[#264939] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Domain & Compliance Profile Editor Modal */}
      {editingDomainModal && profileDraft && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#24332B]/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="Update Business Domain & Compliance Profile"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#DCE4DD] bg-white p-6 shadow-xl">
            <h2 className="text-lg font-semibold text-[#24332B]">
              Update Business Domain, Subdomain & Activities
            </h2>
            <p className="mt-1 text-xs text-[#5B6B62]">
              Compliance requirements update automatically based on your primary & secondary domains, legal structure, location, and business activities.
            </p>

            <form onSubmit={handleSaveDomainProfile} className="mt-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#24332B]">
                    Business Name
                  </label>
                  <input
                    type="text"
                    value={profileDraft.businessName}
                    onChange={(e) =>
                      setProfileDraft((p) => ({ ...p, businessName: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[#CBD6CE] px-3 py-2 text-sm text-[#24332B]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#24332B]">
                    Location (City, State)
                  </label>
                  <input
                    type="text"
                    value={profileDraft.location}
                    onChange={(e) =>
                      setProfileDraft((p) => ({ ...p, location: e.target.value }))
                    }
                    placeholder="e.g., Chennai, Tamil Nadu"
                    className="w-full rounded-lg border border-[#CBD6CE] px-3 py-2 text-sm text-[#24332B]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#24332B]">
                    Primary Business Domain
                  </label>
                  <select
                    value={profileDraft.businessDomain}
                    onChange={(e) => {
                      const nextMeta = getDomainMeta(e.target.value);
                      setProfileDraft((p) => ({
                        ...p,
                        businessDomain: nextMeta.id,
                        businessSubdomain: nextMeta.subdomains[0] || '',
                        secondaryDomains: (p.secondaryDomains || []).filter(
                          (d) => d !== nextMeta.id
                        ),
                      }));
                    }}
                    className="w-full rounded-lg border border-[#CBD6CE] px-3 py-2 text-sm text-[#24332B]"
                  >
                    {BUSINESS_DOMAINS.map((dom) => (
                      <option key={dom.id} value={dom.id}>
                        {dom.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#24332B]">
                    Primary Subdomain
                  </label>
                  <select
                    value={profileDraft.businessSubdomain}
                    onChange={(e) =>
                      setProfileDraft((p) => ({ ...p, businessSubdomain: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[#CBD6CE] px-3 py-2 text-sm text-[#24332B]"
                  >
                    {getDomainMeta(profileDraft.businessDomain).subdomains.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#24332B]">
                    Legal Structure
                  </label>
                  <select
                    value={profileDraft.legalStructure}
                    onChange={(e) =>
                      setProfileDraft((p) => ({ ...p, legalStructure: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[#CBD6CE] px-3 py-2 text-sm text-[#24332B]"
                  >
                    {LEGAL_STRUCTURES.map((ls) => (
                      <option key={ls} value={ls}>
                        {ls}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#24332B]">
                      Annual Turnover
                    </label>
                    <select
                      value={profileDraft.annualTurnoverBand}
                      onChange={(e) =>
                        setProfileDraft((p) => ({ ...p, annualTurnoverBand: e.target.value }))
                      }
                      className="w-full rounded-lg border border-[#CBD6CE] px-2.5 py-2 text-xs text-[#24332B]"
                    >
                      {TURNOVER_BANDS.map((tb) => (
                        <option key={tb} value={tb}>
                          {tb}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#24332B]">
                      Employees
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={profileDraft.employeeCount}
                      onChange={(e) =>
                        setProfileDraft((p) => ({ ...p, employeeCount: e.target.value }))
                      }
                      className="w-full rounded-lg border border-[#CBD6CE] px-2.5 py-2 text-xs text-[#24332B]"
                    />
                  </div>
                </div>
              </div>

              {/* Multi-domain selector */}
              <div className="rounded-xl border border-[#E5ECE6] bg-[#F7F8F5] p-3.5 space-y-2">
                <p className="text-xs font-semibold text-[#24332B]">
                  Secondary Business Domains (Multi-Domain Support)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {BUSINESS_DOMAINS.filter(
                    (d) => d.id !== profileDraft.businessDomain && d.id !== 'other'
                  ).map((dom) => {
                    const active = (profileDraft.secondaryDomains || []).includes(dom.id);
                    return (
                      <button
                        key={dom.id}
                        type="button"
                        onClick={() =>
                          setProfileDraft((p) => ({
                            ...p,
                            secondaryDomains: active
                              ? p.secondaryDomains.filter((x) => x !== dom.id)
                              : [...(p.secondaryDomains || []), dom.id],
                          }))
                        }
                        className={`rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                          active
                            ? 'border-[#315C49] bg-[#E8EFE9] text-[#315C49]'
                            : 'border-[#DCE4DD] bg-white text-[#5B6B62]'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}
                        {dom.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Operational Activities */}
              <div className="rounded-xl border border-[#E5ECE6] bg-[#F7F8F5] p-3.5 space-y-2">
                <p className="text-xs font-semibold text-[#24332B]">Operational Activities</p>
                <div className="grid gap-2 sm:grid-cols-2 text-xs text-[#24332B]">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(profileDraft.hasPhysicalPremises)}
                      onChange={(e) =>
                        setProfileDraft((p) => ({ ...p, hasPhysicalPremises: e.target.checked }))
                      }
                      className="accent-[#315C49]"
                    />
                    <span>Operates physical shop, office, kitchen or unit</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(profileDraft.sellsOnline)}
                      onChange={(e) =>
                        setProfileDraft((p) => ({ ...p, sellsOnline: e.target.checked }))
                      }
                      className="accent-[#315C49]"
                    />
                    <span>Sells online / D2C / e-commerce platforms</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(profileDraft.interstateSales)}
                      onChange={(e) =>
                        setProfileDraft((p) => ({ ...p, interstateSales: e.target.checked }))
                      }
                      className="accent-[#315C49]"
                    />
                    <span>Supplies goods/services across states</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(profileDraft.exportsGoodsOrServices)}
                      onChange={(e) =>
                        setProfileDraft((p) => ({
                          ...p,
                          exportsGoodsOrServices: e.target.checked,
                        }))
                      }
                      className="accent-[#315C49]"
                    />
                    <span>Exports goods or IT services outside India</span>
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#E5ECE6]">
                <button
                  type="button"
                  onClick={() => setEditingDomainModal(false)}
                  className="rounded-lg border border-[#CBD6CE] bg-white px-4 py-2 text-xs font-medium text-[#24332B] hover:bg-[#F7F8F5] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#315C49] px-4 py-2 text-xs font-medium text-white hover:bg-[#264939] cursor-pointer"
                >
                  Save & Recalculate Compliance
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
