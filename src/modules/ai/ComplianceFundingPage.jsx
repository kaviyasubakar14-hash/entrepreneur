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
  Square,
} from 'lucide-react';
import {
  GOVERNMENT_SCHEMES,
  GST_GUIDANCE,
  LICENCES_DATA,
  LOAN_PREP_STEPS,
  REGISTRATION_CHECKLIST,
} from './aiContent';
import {
  loadJsonState,
  requestAiGeneration,
  saveJsonState,
  startVoiceRecognition,
} from './aiService';
import { FormattedText, TomorrowActionPlan } from './AiLayout';

export default function ComplianceFundingPage({
  section = 'compliance',
  language,
  onModeDetected,
}) {
  const [checkedIds, setCheckedIds] = useState(() => loadJsonState('checklist', {}));
  const [schemeQuery, setSchemeQuery] = useState('');
  const [stageFilter, setStageFilter] = useState('All');

  // Tailored AI Q&A helper
  const [question, setQuestion] = useState('');
  const [businessContext, setBusinessContext] = useState('');
  const [aiReply, setAiReply] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [micActive, setMicActive] = useState(false);
  const recognitionRef = useRef(null);

  useEffect(() => {
    return () => recognitionRef.current?.stop?.();
  }, []);

  function handleToggleMic() {
    setError('');
    if (micActive) {
      recognitionRef.current?.stop?.();
      setMicActive(false);
      return;
    }
    setMicActive(true);
    recognitionRef.current = startVoiceRecognition({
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

  function toggleChecklist(id) {
    setCheckedIds((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      saveJsonState('checklist', next);
      return next;
    });
  }

  const completedCount = REGISTRATION_CHECKLIST.filter((item) => checkedIds[item.id]).length;

  const filteredSchemes = GOVERNMENT_SCHEMES.filter((s) => {
    const matchesQuery =
      !schemeQuery.trim() ||
      `${s.name} ${s.sector} ${s.support} ${s.eligibility}`
        .toLowerCase()
        .includes(schemeQuery.toLowerCase());
    const matchesStage =
      stageFilter === 'All' || s.stage.toLowerCase().includes(stageFilter.toLowerCase());
    return matchesQuery && matchesStage;
  });

  async function handleAskGuidance(e) {
    e.preventDefault();
    if (!question.trim() || loading) return;
    setError('');
    setLoading(true);
    try {
      const res = await requestAiGeneration({
        task: 'compliance-guidance',
        language,
        payload: {
          topic: section === 'funding' ? 'Government Schemes & Business Loans' : 'Business Registration, Licences & GST',
          context: businessContext || 'First-time small business in India',
          question: question.trim(),
        },
      });
      onModeDetected?.(res.mode);
      setAiReply({ ...res.data, isDemo: res.mode === 'demo' || res.data?.isDemo });
    } catch (err) {
      setError(err?.message || 'Could not load AI guidance.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Legal / Tax Disclaimer */}
      <div className="flex items-start gap-3 rounded-2xl border border-[#789783]/45 bg-[#E8EFE9]/80 p-4 text-sm text-[#24332B]">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#315C49]" />
        <div>
          <p className="font-semibold text-[#315C49]">
            Official Verification Required for Legal, Tax & Scheme Rules
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-[#24332B]/85 sm:text-sm">
            This guidance helps you prepare and ask the right questions. Legal registrations, GST thresholds, licence fees, and subsidy eligibility change periodically and vary by state — always confirm final requirements with official government portals or a qualified Chartered Accountant (CA) / legal professional.
          </p>
        </div>
      </div>

      {section === 'compliance' ? (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Registration Checklist */}
          <section className="rounded-2xl border border-[#789783]/25 bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="h-5 w-5 text-[#315C49]" />
                <h2 className="text-base font-semibold text-[#24332B]">
                  Business Registration Checklist
                </h2>
              </div>
              <span className="rounded-full bg-[#E8EFE9] px-2.5 py-0.5 text-xs font-semibold text-[#315C49]">
                {completedCount}/{REGISTRATION_CHECKLIST.length} done
              </span>
            </div>

            <div className="space-y-3">
              {REGISTRATION_CHECKLIST.map((item) => {
                const checked = Boolean(checkedIds[item.id]);
                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3.5 transition ${
                      checked
                        ? 'border-[#315C49]/40 bg-[#E8EFE9]/55'
                        : 'border-[#789783]/25 bg-[#F4FAF6]'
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
                        <Square className="mt-0.5 h-4 w-4 shrink-0 text-[#789783]" />
                      )}
                      <div>
                        <p
                          className={`text-sm font-medium ${
                            checked ? 'text-[#315C49] line-through' : 'text-[#24332B]'
                          }`}
                        >
                          {item.title}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-[#24332B]/75">
                          {item.detail}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[#24332B]/65">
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

          {/* Licences & GST Guidance */}
          <div className="space-y-6">
            <section className="rounded-2xl border border-[#789783]/25 bg-white p-5 shadow-xs">
              <h2 className="mb-3 text-base font-semibold text-[#24332B]">
                Common Licences Information
              </h2>
              <div className="space-y-3">
                {LICENCES_DATA.map((lic) => (
                  <div
                    key={lic.name}
                    className="rounded-xl border border-[#789783]/20 bg-[#F4FAF6] p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#315C49]">{lic.name}</h3>
                      <span className="text-[11px] text-[#24332B]/65">
                        Last checked: {lic.lastUpdated}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-medium text-[#24332B]/75">{lic.authority}</p>
                    <p className="mt-1.5 text-xs text-[#24332B]">{lic.whenNeeded}</p>
                    <p className="mt-1 text-xs text-[#24332B]/75">{lic.costNote}</p>
                    <a
                      href={lic.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#315C49] underline"
                    >
                      <span>Official Portal</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-[#789783]/25 bg-white p-5 shadow-xs">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-[#24332B]">GST Guidance</h2>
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
                    className="rounded-xl border border-[#789783]/20 bg-[#F4FAF6] p-3.5"
                  >
                    <h3 className="text-sm font-semibold text-[#315C49]">{block.heading}</h3>
                    <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-[#24332B]">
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
        <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
          {/* Government Scheme Discovery */}
          <section className="rounded-2xl border border-[#789783]/25 bg-white p-5 shadow-xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Landmark className="h-5 w-5 text-[#315C49]" />
                <h2 className="text-base font-semibold text-[#24332B]">
                  Government Scheme Discovery
                </h2>
              </div>
              <a
                href="https://www.jansamarth.in/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#315C49] underline"
              >
                <span>JanSamarth National Portal</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            <div className="mb-4 flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#789783]" />
                <input
                  type="text"
                  value={schemeQuery}
                  onChange={(e) => setSchemeQuery(e.target.value)}
                  placeholder="Search schemes (e.g., MUDRA, food, artisan, collateral)..."
                  className="w-full rounded-xl border border-[#789783]/40 bg-[#F4FAF6] py-2 pr-3 pl-9 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
                />
              </div>
              <select
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value)}
                className="rounded-xl border border-[#789783]/40 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:outline-none"
              >
                <option value="All">All Stages</option>
                <option value="New">New Enterprise</option>
                <option value="Early">Early / Growing</option>
                <option value="Artisan">Artisans</option>
              </select>
            </div>

            <div className="space-y-3">
              {filteredSchemes.length === 0 ? (
                <p className="rounded-xl bg-[#F4FAF6] p-4 text-sm text-[#24332B]/70">
                  No matching schemes found for that filter. Clear the search box to view all schemes.
                </p>
              ) : (
                filteredSchemes.map((scheme) => (
                  <div
                    key={scheme.id}
                    className="rounded-xl border border-[#789783]/25 bg-[#F4FAF6] p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-[#315C49]">{scheme.name}</h3>
                        <p className="text-xs text-[#24332B]/70">
                          {scheme.sector} • {scheme.stage}
                        </p>
                      </div>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#24332B]/70">
                        Verified: {scheme.lastUpdated}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#24332B]">
                      <strong>Support:</strong> {scheme.support}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#24332B]/85">
                      <strong>Eligibility:</strong> {scheme.eligibility}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-3">
                      <a
                        href={scheme.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#315C49] underline"
                      >
                        <span>Official Scheme Info</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      {scheme.portalUrl !== scheme.sourceUrl && (
                        <a
                          href={scheme.portalUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#315C49] underline"
                        >
                          <span>Apply Portal</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Loan Application Preparation */}
          <section className="h-fit rounded-2xl border border-[#789783]/25 bg-white p-5 shadow-xs">
            <h2 className="mb-1 text-base font-semibold text-[#24332B]">
              Loan Application Preparation
            </h2>
            <p className="mb-4 text-xs text-[#24332B]/70">
              Complete these 4 preparation steps before visiting a bank or applying on JanSamarth.
            </p>
            <div className="space-y-3">
              {LOAN_PREP_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-xl border border-[#789783]/20 bg-[#F4FAF6] p-3.5"
                >
                  <h3 className="text-sm font-semibold text-[#315C49]">{item.step}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#24332B]/85">{item.detail}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Ask AI Co-Founder Tailored Compliance / Funding Question */}
      <section className="rounded-2xl border border-[#789783]/25 bg-white p-5 shadow-xs">
        <h2 className="text-base font-semibold text-[#24332B]">
          Ask AI Co-Founder about{' '}
          {section === 'funding' ? 'Funding & Schemes' : 'Registrations, Licences & GST'}
        </h2>
        <p className="mt-0.5 text-xs text-[#24332B]/70">
          Get personalized preparation guidance in your selected language, ending with tomorrow’s actions.
        </p>

        <form onSubmit={handleAskGuidance} className="mt-3 grid gap-3 sm:grid-cols-[220px_1fr_auto_auto]">
          <input
            type="text"
            value={businessContext}
            onChange={(e) => setBusinessContext(e.target.value)}
            placeholder="Your business (e.g., Home bakery, Pune)"
            className="rounded-xl border border-[#315C49]/30 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
          />
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={
              section === 'funding'
                ? 'e.g., Can I apply for a ₹2 lakh MUDRA loan as a first-time founder?'
                : 'e.g., Do I need FSSAI and GST for a small homemade pickle business?'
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
            <span>{micActive ? 'Listening...' : 'Mic'}</span>
          </button>
          <button
            type="submit"
            disabled={!question.trim() || loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#315C49] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#254738] disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            <span>Ask AI</span>
          </button>
        </form>

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {aiReply && (
          <div className="mt-4 rounded-xl border border-[#789783]/25 bg-[#F4FAF6] p-4">
            <div className="mb-2 text-xs font-semibold text-[#315C49]">
              AI Guidance {aiReply.isDemo ? '• Demo Sample' : ''}
            </div>
            <FormattedText text={aiReply.answer} />
            <TomorrowActionPlan actions={aiReply.tomorrowActions} language={language} />
          </div>
        )}
      </section>
    </div>
  );
}
