import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckSquare,
  ClipboardCheck,
  ExternalLink,
  Landmark,
  Loader2,
  Mic,
  MicOff,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import { useApp } from '../../store';
import { evaluateCompliance } from '../../../shared/complianceEngine';
import {
  GST_GUIDANCE,
  LICENCES_DATA,
  LOAN_PREP_STEPS,
  REGISTRATION_CHECKLIST,
} from './aiContent';
import {
  fetchAllSchemesApi,
  fetchDomainComplianceApi,
  loadJsonState,
  recommendSchemesApi,
  saveJsonState,
  searchSchemesApi,
  sendChatMessage,
  startBrowserSpeechRecognition,
  startSarvamAudioRecording,
} from './aiService';
import { FormattedText, TomorrowActionPlan } from './AiLayout';

export default function ComplianceFundingPage({
  section = 'compliance',
  language,
  backendStatus,
  onProviderUsed,
}) {
  const { currentUser, activeBusiness } = useApp();
  const [eligibilityLicence, setEligibilityLicence] = useState(null);
  const [checkedIds, setCheckedIds] = useState(() => loadJsonState('checklist', {}));
  const [schemeQuery, setSchemeQuery] = useState('');
  const [ragSchemes, setRagSchemes] = useState([]);
  const [ragMethod, setRagMethod] = useState('');

  // Scheme Recommendation Questionnaire state
  const savedRecs = loadJsonState('schemeRecommendations', null);
  const [schemeForm, setSchemeForm] = useState({
    businessType: '',
    location: 'Tamil Nadu',
    investment: '',
    stage: 'New Idea / Not Started Yet',
    registrationStatus: 'Not Registered Yet',
    genderOrCategory: 'General / Women Entrepreneur',
  });
  const [recommended, setRecommended] = useState(savedRecs);
  const [recLoading, setRecLoading] = useState(false);
  const [recError, setRecError] = useState('');
  const [domainCompliance, setDomainCompliance] = useState(null);

  // Pre-fill founder's real business context & load domain-specific compliance evaluation
  useEffect(() => {
    let active = true;
    const details = currentUser?.details || {};
    const inferredBiz = [
      activeBusiness?.business_name || details.businessName || '',
      activeBusiness?.category || details.businessCategory || details.industry || '',
    ]
      .filter(Boolean)
      .join(' — ');
    const inferredLoc = [currentUser?.city, currentUser?.state].filter(Boolean).join(', ') || 'Tamil Nadu';

    if (inferredBiz) {
      setBusinessContext((prev) => prev || inferredBiz);
      setSchemeForm((prev) => ({
        ...prev,
        businessType: prev.businessType || activeBusiness?.category || details.businessCategory || details.industry || '',
        location: prev.location === 'Tamil Nadu' && inferredLoc ? inferredLoc : prev.location,
        investment:
          prev.investment ||
          (activeBusiness?.estimated_investment ? `₹${Number(activeBusiness.estimated_investment).toLocaleString('en-IN')}` : ''),
      }));
    }

    if (section === 'compliance' && currentUser?.role && ['founder', 'admin'].includes(currentUser.role)) {
      fetchDomainComplianceApi()
        .then((res) => {
          if (active && res && Array.isArray(res.requirements)) {
            setDomainCompliance(res);
          }
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [section, currentUser?.id, currentUser?.role, currentUser?.city, currentUser?.state, activeBusiness?.business_id, activeBusiness?.business_name, activeBusiness?.category, activeBusiness?.estimated_investment]);

  // Tailored Compliance / Funding Q&A helper
  const [question, setQuestion] = useState('');
  const [businessContext, setBusinessContext] = useState('');
  const [aiReply, setAiReply] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [micActive, setMicActive] = useState(false);
  const recorderRef = useRef(null);

  const sarvamSttReady = Boolean(backendStatus?.voice?.sttConfigured);

  useEffect(() => {
    return () => recorderRef.current?.stop?.();
  }, []);

  useEffect(() => {
    if (section === 'funding') {
      fetchAllSchemesApi()
        .then((res) => {
          if (Array.isArray(res?.schemes)) setRagSchemes(res.schemes);
        })
        .catch(() => {});
    }
  }, [section]);

  async function handleSearchRag(e) {
    e?.preventDefault?.();
    try {
      if (!schemeQuery.trim()) {
        const all = await fetchAllSchemesApi();
        setRagSchemes(all.schemes || []);
        setRagMethod('');
        return;
      }
      const res = await searchSchemesApi(schemeQuery.trim());
      setRagSchemes(res.results || []);
      setRagMethod(res.retrievalMethod || '');
    } catch {
      // Ignore transient errors
    }
  }

  async function handleRecommendSchemes(e) {
    e.preventDefault();
    if (!schemeForm.businessType.trim()) {
      setRecError('Please enter your business type (e.g., snacks making, tailoring, grocery).');
      return;
    }
    setRecError('');
    setRecLoading(true);
    try {
      const res = await recommendSchemesApi({ language, payload: schemeForm });
      onProviderUsed?.({
        providerUsed: res.providerUsed,
        modelUsed: res.modelUsed,
        fallbackUsed: res.fallbackUsed,
      });
      setRecommended(res);
      saveJsonState('schemeRecommendations', res);
    } catch (err) {
      setRecError(err?.message || 'Could not generate scheme recommendations.');
    } finally {
      setRecLoading(false);
    }
  }

  function toggleChecklist(id) {
    setCheckedIds((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      saveJsonState('checklist', next);
      return next;
    });
  }

  const completedCount = REGISTRATION_CHECKLIST.filter((item) => checkedIds[item.id]).length;

  function handleToggleMic() {
    setError('');
    if (micActive) {
      recorderRef.current?.stop?.();
      if (!sarvamSttReady) setMicActive(false);
      return;
    }
    setMicActive(true);
    if (sarvamSttReady) {
      recorderRef.current = startSarvamAudioRecording({
        languageCode: language,
        onTranscript: (stt) => {
          setQuestion(stt.transcript);
          setMicActive(false);
        },
        onError: (msg) => {
          setError(msg);
          setMicActive(false);
        },
      });
      return;
    }

    recorderRef.current = startBrowserSpeechRecognition({
      languageCode: language,
      onInterimResult: (partial) => setQuestion(partial),
      onResult: (finalText) => setQuestion(finalText),
      onError: (msg) => {
        setError(msg);
        setMicActive(false);
      },
      onEnd: () => setMicActive(false),
    });
  }

  async function handleAskGuidance(e) {
    e.preventDefault();
    if (!question.trim() || loading) return;
    setError('');
    setLoading(true);
    try {
      const res = await sendChatMessage({
        language,
        message: `${section === 'funding' ? '[Schemes & Loans]' : '[Registration, Licences & GST]'} ${
          businessContext ? `Business: ${businessContext}. ` : ''
        }${question.trim()}`,
      });
      const providerUsed = res?.provider || res?.providerUsed || 'gemini';
      const modelUsed = res?.provider || res?.modelUsed || 'gemini-3.5-flash-lite';
      onProviderUsed?.({
        providerUsed,
        modelUsed,
        fallbackUsed: Boolean(res?.fallbackUsed),
      });
      setAiReply({
        answer: res?.answer || res?.data?.answer || '',
        tomorrowActions: Array.isArray(res?.data?.tomorrowActions) ? res.data.tomorrowActions : [],
        providerUsed,
        detectedLanguage: res?.detectedLanguage || res?.language || language,
      });
    } catch (err) {
      setError(err?.message || 'Could not load AI guidance.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 rounded-2xl border border-[#315C49]/25 bg-[#E8F3EC]/75 p-4 text-sm text-[#1E3529]">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#315C49]" />
        <div>
          <p className="font-semibold text-[#315C49]">
            Official Verification Required for Legal, Tax & Scheme Rules
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-[#1E3529]/85 sm:text-sm">
            Lakshmi retrieves verified Indian & Tamil Nadu scheme details from the Udyora RAG knowledge base and never fabricates subsidy caps, deadlines, or links. Always confirm final requirements on official government portals, your local District Industries Centre (DIC), or with a qualified CA.
          </p>
        </div>
      </div>

      {section === 'compliance' ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-[#315C49]/15 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="h-5 w-5 text-[#315C49]" />
                <h2 className="text-base font-semibold text-[#1E3529]">
                  Business Registration Checklist
                </h2>
              </div>
              <span className="rounded-full bg-[#E8F3EC] px-2.5 py-0.5 text-xs font-semibold text-[#315C49]">
                {completedCount}/{REGISTRATION_CHECKLIST.length} done
              </span>
            </div>

            <div className="mb-4 h-2 w-full overflow-hidden rounded-full bg-[#E8F3EC]">
              <div
                className="h-full rounded-full bg-[#315C49] transition-all duration-300"
                style={{
                  width: `${Math.round((completedCount / REGISTRATION_CHECKLIST.length) * 100)}%`,
                }}
              />
            </div>

            <div className="space-y-3">
              {REGISTRATION_CHECKLIST.map((item) => {
                const checked = Boolean(checkedIds[item.id]);
                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3.5 transition ${
                      checked
                        ? 'border-[#315C49]/40 bg-[#E8F3EC]/65'
                        : 'border-[#315C49]/20 bg-[#F4FAF6]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleChecklist(item.id)}
                      className="flex w-full items-start gap-2.5 text-left"
                    >
                      {checked ? (
                        <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-[#315C49]" />
                      ) : (
                        <Square className="mt-0.5 h-4 w-4 shrink-0 text-[#315C49]/60" />
                      )}
                      <div>
                        <p
                          className={`text-sm font-medium ${
                            checked ? 'text-[#315C49] line-through' : 'text-[#1E3529]'
                          }`}
                        >
                          {item.title}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-[#1E3529]/75">
                          {item.detail}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[#1E3529]/65">
                          <span className="rounded bg-white px-2 py-0.5 font-medium text-[#315C49]">
                            {item.requiredFor}
                          </span>
                          {item.lastUpdated && <span>{item.lastUpdated}</span>}
                        </div>
                      </div>
                    </button>
                    {item.sourceUrl && (
                      <div className="mt-2 pl-6">
                        <a
                          href={item.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#315C49] underline"
                        >
                          <span>{item.sourceLabel}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <div className="space-y-6">
            <section className="rounded-2xl border border-[#315C49]/20 bg-white p-5 shadow-xs">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-[#1E3529]">
                  {domainCompliance?.context?.primaryDomainLabel
                    ? `Licences for ${domainCompliance.context.primaryDomainLabel}`
                    : 'Domain-Specific Licences Reference'}
                </h2>
                {domainCompliance?.summary && (
                  <span className="rounded-full bg-[#E8F3EC] px-2.5 py-0.5 text-[11px] font-semibold text-[#315C49]">
                    {domainCompliance.summary.completedCount}/{domainCompliance.requirements.length} Done
                  </span>
                )}
              </div>
              <div className="space-y-3">
                {(domainCompliance?.requirements?.length > 0
                  ? domainCompliance.requirements.slice(0, 8).map((req) => ({
                      key: req.id,
                      name: req.title,
                      authority: req.authority || req.category?.toUpperCase(),
                      whenNeeded: req.applicabilityReason || req.description,
                      costNote: req.estimatedFee || (req.category === 'mandatory' ? 'Mandatory for this domain' : 'Conditional / recommended'),
                      lastUpdated: req.lastVerified || 'Verify on official portal',
                      sourceUrl: req.officialPortal || '',
                      category: req.category,
                    }))
                  : LICENCES_DATA.map((lic) => ({ ...lic, key: lic.name }))
                ).map((lic) => (
                  <div
                    key={lic.key}
                    className="rounded-xl border border-[#315C49]/15 bg-[#F4FAF6] p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#315C49]">{lic.name}</h3>
                      <span className="text-[11px] text-[#1E3529]/65">
                        {lic.category ? `${lic.category.toUpperCase()} · ` : ''}Last checked: {lic.lastUpdated}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-medium text-[#1E3529]/75">{lic.authority}</p>
                    <p className="mt-1.5 text-xs text-[#1E3529]">{lic.whenNeeded}</p>
                    <p className="mt-1 text-xs text-[#1E3529]/75">{lic.costNote}</p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setEligibilityLicence(lic)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#315C49]/30 bg-[#E8EFE9] px-2.5 py-1 text-xs font-semibold text-[#315C49] hover:bg-[#E8F3EC] cursor-pointer"
                      >
                        <ClipboardCheck className="h-3.5 w-3.5" />
                        <span>View Eligibility</span>
                      </button>
                      {lic.sourceUrl && (
                        <a
                          href={lic.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#315C49] underline"
                        >
                          <span>Official Portal</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[11px] text-[#1E3529]/65">
                General guidance only — confirm final legal, tax, and licensing applicability with official portals or a qualified CA/advisor.
              </p>
            </section>

            <section className="rounded-2xl border border-[#315C49]/20 bg-white p-5 shadow-xs">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-[#1E3529]">GST Guidance</h2>
                <a
                  href="https://www.gst.gov.in/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#315C49] underline"
                >
                  <span>gst.gov.in (Ref: Dec 2026)</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <div className="space-y-3">
                {GST_GUIDANCE.map((block) => (
                  <div
                    key={block.heading}
                    className="rounded-xl border border-[#315C49]/15 bg-[#F4FAF6] p-3.5"
                  >
                    <h3 className="text-sm font-semibold text-[#315C49]">{block.heading}</h3>
                    <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-[#1E3529]">
                      {block.points.map((pt, i) => (
                        <li key={i}>• {pt}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Personalized RAG Scheme Recommender */}
          <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
            <form
              onSubmit={handleRecommendSchemes}
              className="h-fit space-y-3.5 rounded-2xl border border-[#315C49]/20 bg-white p-5 shadow-xs"
            >
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[#315C49]" />
                <h2 className="text-base font-semibold text-[#1E3529]">
                  Find Matching TN & Central Schemes
                </h2>
              </div>
              <p className="text-xs text-[#1E3529]/70">
                Tell Lakshmi your business details to get grounded recommendations from verified PMEGP, MUDRA, Stand-Up India, NEEDS, UYEGP, Udyam, and FSSAI docs.
              </p>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#1E3529]">
                  Business Type *
                </label>
                <input
                  type="text"
                  required
                  value={schemeForm.businessType}
                  onChange={(e) =>
                    setSchemeForm((p) => ({ ...p, businessType: e.target.value }))
                  }
                  placeholder="e.g., Homemade snacks, tailoring, dairy"
                  className="w-full rounded-xl border border-[#315C49]/30 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#1E3529]">Location</label>
                  <input
                    type="text"
                    value={schemeForm.location}
                    onChange={(e) => setSchemeForm((p) => ({ ...p, location: e.target.value }))}
                    placeholder="e.g., Madurai, TN"
                    className="w-full rounded-xl border border-[#315C49]/30 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#1E3529]">
                    Est. Investment
                  </label>
                  <input
                    type="text"
                    value={schemeForm.investment}
                    onChange={(e) =>
                      setSchemeForm((p) => ({ ...p, investment: e.target.value }))
                    }
                    placeholder="e.g., ₹2,00,000"
                    className="w-full rounded-xl border border-[#315C49]/30 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#1E3529]">
                  Business Stage
                </label>
                <select
                  value={schemeForm.stage}
                  onChange={(e) => setSchemeForm((p) => ({ ...p, stage: e.target.value }))}
                  className="w-full rounded-xl border border-[#315C49]/30 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
                >
                  <option>New Idea / Not Started Yet</option>
                  <option>Home-Based Early Sales</option>
                  <option>Existing Micro Business (Expanding)</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#1E3529]">
                  Registration Status
                </label>
                <select
                  value={schemeForm.registrationStatus}
                  onChange={(e) =>
                    setSchemeForm((p) => ({ ...p, registrationStatus: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#315C49]/30 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
                >
                  <option>Not Registered Yet</option>
                  <option>Have Udyam Registration</option>
                  <option>Have Udyam + FSSAI / Trade Licence</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#1E3529]">
                  Applicant Profile
                </label>
                <select
                  value={schemeForm.genderOrCategory}
                  onChange={(e) =>
                    setSchemeForm((p) => ({ ...p, genderOrCategory: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#315C49]/30 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
                >
                  <option>General / Women Entrepreneur</option>
                  <option>First-Generation Graduate / Youth (TN)</option>
                  <option>SC / ST Entrepreneur</option>
                  <option>Women SHG Member</option>
                </select>
              </div>

              {recError && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  {recError}
                </p>
              )}

              <button
                type="submit"
                disabled={recLoading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#315C49] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#254738] disabled:opacity-50"
              >
                {recLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Matching Verified Schemes...</span>
                  </>
                ) : (
                  <>
                    <Landmark className="h-4 w-4" />
                    <span>Recommend Suitable Schemes</span>
                  </>
                )}
              </button>
            </form>

            {/* AI Recommended Scheme Cards */}
            <section className="space-y-4">
              {recommended?.data?.schemes?.length > 0 ? (
                <div className="space-y-4 rounded-2xl border border-[#315C49]/20 bg-white p-5 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#315C49]/15 pb-3">
                    <h2 className="text-base font-semibold text-[#1E3529]">
                      Recommended Government Schemes
                    </h2>
                    <span className="rounded-full bg-[#E8F3EC] px-2.5 py-0.5 text-[11px] font-medium text-[#315C49]">
                      {recommended.retrievalMethod || 'RAG Grounded'}
                    </span>
                  </div>

                  {recommended.data.schemes.map((s, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-[#315C49]/20 bg-[#F4FAF6] p-4"
                    >
                      <h3 className="text-sm font-bold text-[#315C49]">{s.scheme_name}</h3>
                      {s.why_suitable && (
                        <p className="mt-1 text-xs text-[#1E3529]">
                          <strong>Why it fits:</strong> {s.why_suitable}
                        </p>
                      )}
                      <p className="mt-1.5 text-xs text-[#1E3529]/90">
                        <strong>Eligibility:</strong> {s.eligibility}
                      </p>
                      <p className="mt-1 text-xs text-[#1E3529]/90">
                        <strong>Benefits:</strong> {s.benefits}
                      </p>
                      {s.required_documents?.length > 0 && (
                        <p className="mt-1.5 text-xs text-[#1E3529]/85">
                          <strong>Documents:</strong> {s.required_documents.join(', ')}
                        </p>
                      )}
                      {s.application_steps?.length > 0 && (
                        <div className="mt-2">
                          <p className="text-xs font-semibold text-[#315C49]">Application Steps:</p>
                          <ol className="mt-1 space-y-0.5 text-xs text-[#1E3529]/85">
                            {s.application_steps.map((step, i) => (
                              <li key={i}>
                                {i + 1}. {step}
                              </li>
                            ))}
                          </ol>
                        </div>
                      )}
                      {s.verification_note && (
                        <p className="mt-2 rounded bg-white px-2.5 py-1.5 text-[11px] text-[#1E3529]/80">
                          <strong>Official Verification:</strong> {s.verification_note}
                        </p>
                      )}
                      {s.official_source && (
                        <a
                          href={s.official_source}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#315C49] underline"
                        >
                          <span>Official Application Link</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  ))}

                  <TomorrowActionPlan
                    actions={recommended.data.tomorrow_actions}
                    language={language}
                  />
                </div>
              ) : recommended?.data?.missingVerificationMessage ? (
                <div className="rounded-2xl border border-[#315C49]/25 bg-[#F4FAF6] p-5 text-sm text-[#1E3529]">
                  {recommended.data.missingVerificationMessage}
                </div>
              ) : (
                <div className="flex min-h-[240px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#315C49]/35 bg-[#F4FAF6]/50 p-6 text-center">
                  <Landmark className="mb-2 h-8 w-8 text-[#315C49]" />
                  <p className="text-sm font-semibold text-[#1E3529]">
                    Fill in your business profile on the left for personalized scheme matches
                  </p>
                  <p className="mt-1 text-xs text-[#1E3529]/70">
                    Or browse and search the verified Tamil Nadu & Central RAG database below.
                  </p>
                </div>
              )}
            </section>
          </div>

          {/* Direct RAG Knowledge Base Explorer + Loan Prep */}
          <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
            <section className="rounded-2xl border border-[#315C49]/20 bg-white p-5 shadow-xs">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Landmark className="h-5 w-5 text-[#315C49]" />
                  <h2 className="text-base font-semibold text-[#1E3529]">
                    Verified TN & Central Scheme Knowledge Base (RAG)
                  </h2>
                </div>
                {ragMethod && (
                  <span className="rounded-full bg-[#E8F3EC] px-2.5 py-0.5 text-[11px] font-medium text-[#315C49]">
                    {ragMethod}
                  </span>
                )}
              </div>

              <form onSubmit={handleSearchRag} className="mb-4 flex gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#315C49]/70" />
                  <input
                    type="text"
                    value={schemeQuery}
                    onChange={(e) => setSchemeQuery(e.target.value)}
                    placeholder="Search in Tamil, Tanglish, or English (e.g., உணவு கடன், NEEDS, MUDRA, women)..."
                    className="w-full rounded-xl border border-[#315C49]/30 bg-[#F4FAF6] py-2 pr-3 pl-9 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-xl bg-[#315C49] px-4 py-2 text-sm font-medium text-white hover:bg-[#254738]"
                >
                  Search
                </button>
              </form>

              <div className="space-y-3">
                {ragSchemes.length === 0 ? (
                  <p className="rounded-xl bg-[#F4FAF6] p-4 text-sm text-[#1E3529]/70">
                    No matching verified scheme found in the knowledge base. Check{' '}
                    <a
                      href="https://www.msmeonline.tn.gov.in/"
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-[#315C49] underline"
                    >
                      msmeonline.tn.gov.in
                    </a>{' '}
                    or{' '}
                    <a
                      href="https://www.jansamarth.in/"
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-[#315C49] underline"
                    >
                      jansamarth.in
                    </a>
                    .
                  </p>
                ) : (
                  ragSchemes.map((scheme) => (
                    <div
                      key={scheme.id}
                      className="rounded-xl border border-[#315C49]/20 bg-[#F4FAF6] p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-semibold text-[#315C49]">
                            {scheme.scheme_name}
                          </h3>
                          <p className="text-xs text-[#1E3529]/70">{scheme.jurisdiction}</p>
                        </div>
                        <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#1E3529]/70">
                          Verified: {scheme.last_verified}
                        </span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-[#1E3529]">
                        <strong>Benefits:</strong> {scheme.benefits}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#1E3529]/85">
                        <strong>Eligibility:</strong> {scheme.eligibility}
                      </p>
                      <a
                        href={scheme.official_source}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#315C49] underline"
                      >
                        <span>Official Portal</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  ))
                )}
              </div>
            </section>

            <section className="h-fit rounded-2xl border border-[#315C49]/20 bg-white p-5 shadow-xs">
              <h2 className="mb-1 text-base font-semibold text-[#1E3529]">
                Loan Application Preparation
              </h2>
              <p className="mb-4 text-xs text-[#1E3529]/70">
                Complete these 4 steps before visiting your bank branch or DIC office.
              </p>
              <div className="space-y-3">
                {LOAN_PREP_STEPS.map((item) => (
                  <div
                    key={item.step}
                    className="rounded-xl border border-[#315C49]/15 bg-[#F4FAF6] p-3.5"
                  >
                    <h3 className="text-sm font-semibold text-[#315C49]">{item.step}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#1E3529]/85">{item.detail}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* Ask Lakshmi Tailored Question */}
      <section className="rounded-2xl border border-[#315C49]/20 bg-white p-5 shadow-xs">
        <h2 className="text-base font-semibold text-[#1E3529]">
          Ask Lakshmi about{' '}
          {section === 'funding' ? 'TN & Central Schemes' : 'Registrations, Licences & GST'}
        </h2>
        <p className="mt-0.5 text-xs text-[#1E3529]/70">
          Ask in Tamil, Tanglish, or English by typing or using the Mic.
        </p>

        <form
          onSubmit={handleAskGuidance}
          className="mt-3 grid gap-3 sm:grid-cols-[220px_1fr_auto_auto]"
        >
          <input
            type="text"
            value={businessContext}
            onChange={(e) => setBusinessContext(e.target.value)}
            placeholder="Your business (e.g., Snacks unit, Erode)"
            className="rounded-xl border border-[#315C49]/30 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
          />
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={
              section === 'funding'
                ? 'e.g., எனக்கு NEEDS அல்லது MUDRA கடன் கிடைக்குமா?'
                : 'e.g., வீட்டிலேயே snacks business பண்ண FSSAI registration வேண்டுமா?'
            }
            className="rounded-xl border border-[#315C49]/30 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
          />
          <button
            type="button"
            onClick={handleToggleMic}
            disabled={loading}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-medium transition ${
              micActive
                ? 'border-red-500 bg-red-50 text-red-700'
                : 'border-[#315C49]/35 bg-white text-[#315C49] hover:bg-[#E8F3EC]'
            } disabled:opacity-50`}
          >
            {micActive ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            <span>{micActive ? 'Stop' : 'Mic'}</span>
          </button>
          <button
            type="submit"
            disabled={!question.trim() || loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#315C49] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#254738] disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            <span>Ask Lakshmi</span>
          </button>
        </form>

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {aiReply && (
          <div className="mt-4 rounded-xl border border-[#315C49]/20 bg-[#F4FAF6] p-4">
            <div className="mb-2 text-xs font-semibold text-[#315C49]">
              Lakshmi Guidance {aiReply.providerUsed ? `• ${aiReply.providerUsed.toUpperCase()}` : ''}
            </div>
            <FormattedText text={aiReply.answer} />
            <TomorrowActionPlan actions={aiReply.tomorrowActions} language={language} />
          </div>
        )}
      </section>

      {eligibilityLicence && (() => {
        const details = currentUser?.details || {};
        const evalRes = evaluateCompliance({
          profile: {
            businessName: activeBusiness?.business_name || details.businessName || '',
            businessDomain: activeBusiness?.domain || details.businessDomain || details.industry || '',
            businessSubdomain: activeBusiness?.subdomain || details.businessSubdomain || '',
            legalStructure: activeBusiness?.legal_structure || details.legalStructure || '',
            annualTurnoverBand: details.annualTurnoverBand || 'Under ₹12L',
            state: currentUser?.state || '',
            city: currentUser?.city || '',
            hasPhysicalPremises: details.hasPhysicalPremises,
            sellsOnline: details.sellsOnline,
            interstateSales: details.interstateSales,
          },
        });
        const lower = eligibilityLicence.name.toLowerCase();
        const matchingReq = evalRes.requirements.find((req) => {
          if (lower.includes('udyam')) return req.id.includes('udyam');
          if (lower.includes('fssai')) return req.id.includes('fssai');
          if (lower.includes('shop')) return req.id.includes('shops');
          if (lower.includes('gst')) return req.id.includes('gst');
          return false;
        });
        const missingFields = [];
        if (!evalRes.context.businessName || /^not specified/i.test(evalRes.context.businessName)) {
          missingFields.push('Business name');
        }
        if (!evalRes.context.primaryDomainId || evalRes.context.primaryDomainId === 'other') {
          missingFields.push('Business domain');
        }
        if (!evalRes.context.location) missingFields.push('State / city location');

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E3529]/45 p-4 backdrop-blur-[1px]"
            role="dialog"
            aria-modal="true"
            aria-label={`Eligibility for ${eligibilityLicence.name}`}
            onClick={(e) => {
              if (e.target === e.currentTarget) setEligibilityLicence(null);
            }}
          >
            <div className="w-full max-w-lg rounded-2xl border border-[#315C49]/20 bg-white p-5 shadow-xl space-y-4">
              <div className="flex items-start justify-between gap-2 border-b border-[#315C49]/15 pb-3">
                <div>
                  <h3 className="text-base font-semibold text-[#1E3529]">
                    View Eligibility — {eligibilityLicence.name}
                  </h3>
                  <p className="text-xs text-[#1E3529]/70">{eligibilityLicence.authority}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEligibilityLicence(null)}
                  aria-label="Close eligibility dialog"
                  className="rounded-lg p-1 text-[#1E3529]/70 hover:bg-[#E8F3EC] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {missingFields.length > 0 && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                  <strong>Incomplete business details:</strong> {missingFields.join(', ')}. Update your Business Profile in Founder Hub for a tailored check.
                </div>
              )}

              <div className="rounded-xl border border-[#315C49]/20 bg-[#F4FAF6] p-3.5 text-xs space-y-1.5 text-[#1E3529]">
                <p>
                  <strong>Account / Domain:</strong> {evalRes.context.primaryDomainLabel} ({currentUser?.role || 'guest'})
                </p>
                <p>
                  <strong>Verdict:</strong>{' '}
                  {matchingReq
                    ? `${matchingReq.category.toUpperCase()} — ${matchingReq.applicabilityReason}`
                    : `Not automatically triggered for ${evalRes.context.primaryDomainLabel} (${eligibilityLicence.whenNeeded})`}
                </p>
                <p className="text-[#1E3529]/80">
                  <strong>Cost / Fee Note:</strong> {eligibilityLicence.costNote}
                </p>
              </div>

              <div className="flex items-center justify-between pt-1">
                <a
                  href={eligibilityLicence.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#315C49] underline"
                >
                  <span>Official Portal</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
                <button
                  type="button"
                  onClick={() => setEligibilityLicence(null)}
                  className="rounded-xl bg-[#315C49] px-4 py-2 text-xs font-semibold text-white hover:bg-[#254738] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
