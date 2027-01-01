import React, { useState } from 'react';
import {
  Briefcase,
  Check,
  CheckSquare,
  Copy,
  ExternalLink,
  FileDown,
  ListChecks,
  Loader2,
  Sparkles,
  Square,
} from 'lucide-react';
import {
  generateActionChecklistApi,
  generateBusinessPlanApi,
  loadJsonState,
  saveBusinessPlanApi,
  saveJsonState,
} from './aiService';
import { FormattedText, TomorrowActionPlan } from './AiLayout';

const PLAN_SECTIONS = [
  { key: 'executive_summary', title: 'Executive Summary' },
  { key: 'business_overview', title: '1. Business Overview' },
  { key: 'products_and_services', title: '2. Products & Services' },
  { key: 'target_market', title: '3. Target Market' },
  { key: 'competitor_analysis', title: '4. Competitor Analysis' },
  { key: 'marketing_approach', title: '5. Marketing Approach' },
  { key: 'operational_requirements', title: '6. Operational Requirements' },
  { key: 'investment_plan', title: '7. Project Cost & Investment Plan' },
  { key: 'estimated_expenses', title: '8. Estimated Monthly Expenses' },
  { key: 'revenue_assumptions', title: '9. Financial & Revenue Projections' },
  { key: 'risk_analysis', title: '10. Risk Analysis' },
  { key: 'growth_strategy', title: '11. Growth Strategy' },
  { key: 'implementation_roadmap', title: '12. Implementation Roadmap' },
];

export default function BusinessPlanPage({ language, onProviderUsed }) {
  const savedPlan = loadJsonState('businessPlan', null);
  const savedAnalysis = loadJsonState('ideaAnalysis', null);
  const savedChecklist = loadJsonState('actionChecklist', null);

  const [form, setForm] = useState(
    savedPlan?.form || {
      businessName: savedAnalysis?.result?.business_name || '',
      idea: savedAnalysis?.form?.idea || '',
      category: savedAnalysis?.form?.category || 'Snacks / Bakery / Homemade Food',
      location: savedAnalysis?.form?.location || '',
      targetCustomers: savedAnalysis?.form?.targetCustomers || '',
      budget: savedAnalysis?.form?.budget || '',
      offerings: '',
      pricingModel: '',
    }
  );
  const [plan, setPlan] = useState(savedPlan?.result || null);
  const [checklist, setChecklist] = useState(savedChecklist || null);
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [loadingChecklist, setLoadingChecklist] = useState(false);
  const [savingPlan, setSavingPlan] = useState(false);
  const [saveNotice, setSaveNotice] = useState({ type: '', text: '' });
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  async function handleSavePlanToAccount() {
    if (!plan || savingPlan) return;
    setSavingPlan(true);
    setSaveNotice({ type: '', text: '' });
    try {
      const budgetDigits = Number(String(form.budget || '').replace(/[^0-9.]/g, '')) || 0;
      await saveBusinessPlanApi({
        businessIdea: `${plan.title || form.businessName || form.idea}\n\n${plan.executive_summary || plan.business_overview || form.idea}`,
        targetMarket: plan.target_market || form.targetCustomers || '',
        businessModel: plan.revenue_assumptions || plan.products_and_services || '',
        estimatedCost: budgetDigits,
        status: 'active',
      });
      setSaveNotice({
        type: 'success',
        text: 'Saved to your HexaHive Business Plans. View it anytime on your Founder Dashboard.',
      });
    } catch (err) {
      setSaveNotice({
        type: 'error',
        text: err?.message || 'Unable to save business plan to your account.',
      });
    } finally {
      setSavingPlan(false);
    }
  }

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function handlePrefillFromAnalysis() {
    const latest = loadJsonState('ideaAnalysis', null);
    if (!latest?.form) return;
    setForm((prev) => ({
      ...prev,
      businessName: latest.result?.business_name || prev.businessName,
      idea: latest.form.idea || prev.idea,
      category: latest.form.category || prev.category,
      location: latest.form.location || prev.location,
      targetCustomers: latest.form.targetCustomers || prev.targetCustomers,
      budget: latest.form.budget || prev.budget,
    }));
  }

  async function handleGeneratePlan(e) {
    e.preventDefault();
    if (!form.idea.trim()) {
      setError('Please describe your business idea to generate a plan.');
      return;
    }

    setError('');
    setLoadingPlan(true);
    try {
      const response = await generateBusinessPlanApi({ language, payload: form });
      onProviderUsed?.({
        providerUsed: response.providerUsed,
        modelUsed: response.modelUsed,
        fallbackUsed: response.fallbackUsed,
      });

      const result = { ...response.data, providerUsed: response.providerUsed };
      setPlan(result);
      saveJsonState('businessPlan', { form, result });
    } catch (err) {
      setError(err?.message || 'Unable to generate business plan.');
    } finally {
      setLoadingPlan(false);
    }
  }

  async function handleGenerateChecklist() {
    if (!form.idea.trim() && !form.category.trim()) {
      setError('Enter your business idea first to generate an action checklist.');
      return;
    }
    setError('');
    setLoadingChecklist(true);
    try {
      const response = await generateActionChecklistApi({ language, payload: form });
      onProviderUsed?.({
        providerUsed: response.providerUsed,
        modelUsed: response.modelUsed,
        fallbackUsed: response.fallbackUsed,
      });
      setChecklist(response.data);
      saveJsonState('actionChecklist', response.data);
    } catch (err) {
      setError(err?.message || 'Unable to generate action checklist.');
    } finally {
      setLoadingChecklist(false);
    }
  }

  function toggleTaskStatus(idx) {
    if (!checklist?.tasks) return;
    const next = {
      ...checklist,
      tasks: checklist.tasks.map((t, i) =>
        i === idx ? { ...t, status: t.status === 'completed' ? 'pending' : 'completed' } : t
      ),
    };
    setChecklist(next);
    saveJsonState('actionChecklist', next);
  }

  function formatPlanMarkdown() {
    if (!plan) return '';
    const sections = PLAN_SECTIONS.map((s) => `## ${s.title}\n${plan[s.key] || ''}`).join('\n\n');
    const loanSection = plan.loan_application_draft
      ? `\n\n## Bank Loan Application Draft\n${plan.loan_application_draft}`
      : '';
    const tomorrow = (plan.tomorrow_actions || []).map((a, i) => `${i + 1}. ${a}`).join('\n');
    return `# ${plan.title || 'Udyora Business Plan'}\n\n${sections}${loanSection}\n\n## What to do tomorrow\n${tomorrow}`;
  }

  function downloadFile(filename, content) {
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(formatPlanMarkdown());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore
    }
  }

  function handleDownloadChecklist() {
    if (!checklist?.tasks?.length) return;
    const lines = checklist.tasks.map(
      (t, i) =>
        `${i + 1}. [${t.status === 'completed' ? 'x' : ' '}] ${t.task}\n   What to do: ${t.description}\n   Where: ${t.where_to_do || 'Local DIC / Portal'}\n   Documents: ${(t.documents_required || []).join(', ') || 'Basic KYC'}${t.official_link ? `\n   Link: ${t.official_link}` : ''}`
    );
    downloadFile('lakshmi-action-checklist.txt', `# Udyora Action Checklist\n\n${lines.join('\n\n')}`);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[390px_1fr]">
      <form
        onSubmit={handleGeneratePlan}
        className="h-fit space-y-4 rounded-2xl border border-[#315C49]/20 bg-white p-5 shadow-xs"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Briefcase className="h-5 w-5 text-[#315C49]" />
            <h2 className="text-base font-semibold text-[#1E3529]">
              Plan, Loan Draft & Checklist
            </h2>
          </div>
          {savedAnalysis?.form?.idea && (
            <button
              type="button"
              onClick={handlePrefillFromAnalysis}
              className="rounded-lg bg-[#E8F3EC] px-2.5 py-1 text-xs font-medium text-[#315C49] hover:bg-[#d7ebd9]"
            >
              Use Idea Inputs
            </button>
          )}
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[#1E3529]">
            Business / Brand Name
          </label>
          <input
            type="text"
            value={form.businessName}
            onChange={(e) => updateField('businessName', e.target.value)}
            placeholder="e.g., Kaveri Homemade Snacks"
            className="w-full rounded-xl border border-[#315C49]/30 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[#1E3529]">
            Core Business Idea *
          </label>
          <textarea
            rows={3}
            required
            value={form.idea}
            onChange={(e) => updateField('idea', e.target.value)}
            placeholder="Describe what you make/sell and who buys it"
            className="w-full rounded-xl border border-[#315C49]/30 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#1E3529]">Location</label>
            <input
              type="text"
              value={form.location}
              onChange={(e) => updateField('location', e.target.value)}
              placeholder="e.g., Salem, TN"
              className="w-full rounded-xl border border-[#315C49]/30 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#1E3529]">
              Starting Budget
            </label>
            <input
              type="text"
              value={form.budget}
              onChange={(e) => updateField('budget', e.target.value)}
              placeholder="e.g., ₹1,00,000"
              className="w-full rounded-xl border border-[#315C49]/30 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[#1E3529]">Target Market</label>
          <input
            type="text"
            value={form.targetCustomers}
            onChange={(e) => updateField('targetCustomers', e.target.value)}
            placeholder="e.g., Neighbourhood families, bakeries & office canteens"
            className="w-full rounded-xl border border-[#315C49]/30 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[#1E3529]">
            Products & Pricing Notes
          </label>
          <input
            type="text"
            value={form.pricingModel}
            onChange={(e) => updateField('pricingModel', e.target.value)}
            placeholder="e.g., 250g snack packs at ₹80"
            className="w-full rounded-xl border border-[#315C49]/30 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
          />
        </div>

        {error && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {error}
          </p>
        )}

        <div className="space-y-2">
          <button
            type="submit"
            disabled={loadingPlan}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#315C49] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#254738] disabled:opacity-50"
          >
            {loadingPlan ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Generating Plan & Loan Draft...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>Generate One-Page Plan & Loan Draft</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={loadingChecklist}
            onClick={handleGenerateChecklist}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#315C49] bg-[#F4FAF6] px-4 py-2.5 text-sm font-medium text-[#315C49] transition hover:bg-[#E8F3EC] disabled:opacity-50"
          >
            {loadingChecklist ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Generating Action Checklist...</span>
              </>
            ) : (
              <>
                <ListChecks className="h-4 w-4" />
                <span>Generate Step-by-Step Action Checklist</span>
              </>
            )}
          </button>
        </div>
      </form>

      <div className="space-y-6">
        {/* One-Page Business Plan & Loan Draft */}
        {!plan ? (
          <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#315C49]/35 bg-[#F4FAF6]/50 p-8 text-center">
            <Briefcase className="mb-3 h-8 w-8 text-[#315C49]" />
            <h3 className="text-base font-semibold text-[#1E3529]">
              One-Page Business Plan & Loan Application Draft
            </h3>
            <p className="mt-1 max-w-md text-sm text-[#1E3529]/70">
              Generate a structured proposal, project cost estimates, financial assumptions, and bank loan summary ready to download.
            </p>
          </div>
        ) : (
          <section className="space-y-4 rounded-2xl border border-[#315C49]/20 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#315C49]/15 pb-4">
              <div>
                <h2 className="text-lg font-semibold text-[#1E3529]">{plan.title}</h2>
                {plan.providerUsed && (
                  <span className="mt-1 inline-block rounded-full bg-[#E8F3EC] px-2.5 py-0.5 text-[11px] font-medium text-[#315C49]">
                    Generated by {plan.providerUsed.toUpperCase()}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSavePlanToAccount}
                  disabled={savingPlan}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#315C49] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#254738] disabled:opacity-50"
                >
                  {savingPlan ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                  <span>{savingPlan ? 'Saving...' : 'Save to My Plans'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#315C49]/30 bg-[#F4FAF6] px-3 py-1.5 text-xs font-medium text-[#1E3529] hover:bg-[#E8F3EC]"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-[#315C49]" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadFile(
                      `${(form.businessName || 'udyora-business-plan').toLowerCase().replace(/\s+/g, '-')}.md`,
                      formatPlanMarkdown()
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#315C49] px-3 py-1.5 text-xs font-medium text-[#315C49] hover:bg-[#E8F3EC]"
                >
                  <FileDown className="h-3.5 w-3.5" />
                  <span>Download Plan</span>
                </button>
              </div>
            </div>

            {saveNotice.text && (
              <div
                className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                  saveNotice.type === 'error'
                    ? 'border-red-200 bg-red-50 text-red-800'
                    : 'border-[#315C49]/25 bg-[#E8F3EC] text-[#1E3529]'
                }`}
              >
                {saveNotice.text}
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              {PLAN_SECTIONS.filter((sec) => Boolean(plan[sec.key])).map((sec) => (
                <div
                  key={sec.key}
                  className="rounded-xl border border-[#315C49]/15 bg-[#F4FAF6] p-4"
                >
                  <h3 className="mb-1.5 text-sm font-semibold text-[#315C49]">{sec.title}</h3>
                  <FormattedText text={plan[sec.key]} />
                </div>
              ))}
            </div>

            {plan.loan_application_draft && (
              <div className="rounded-xl border border-[#315C49]/30 bg-[#E8F3EC]/70 p-4">
                <h3 className="mb-1.5 text-sm font-semibold text-[#315C49]">
                  Bank Loan Application Draft (MUDRA / PMEGP / NEEDS / UYEGP)
                </h3>
                <FormattedText text={plan.loan_application_draft} />
              </div>
            )}

            {plan.assumptions_note && (
              <div className="rounded-xl border border-[#315C49]/20 bg-white p-3.5 text-xs text-[#1E3529]/80">
                <strong className="text-[#315C49]">Estimates Note: </strong>
                {plan.assumptions_note}
              </div>
            )}

            <TomorrowActionPlan actions={plan.tomorrow_actions} language={language} />
          </section>
        )}

        {/* Action Checklist Output */}
        {checklist?.tasks?.length > 0 && (
          <section className="rounded-2xl border border-[#315C49]/15 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ListChecks className="h-5 w-5 text-[#315C49]" />
                <h2 className="text-base font-semibold text-[#1E3529]">
                  Step-by-Step Startup Action Checklist
                </h2>
                <span className="rounded-full bg-[#E8F3EC] px-2.5 py-0.5 text-xs font-semibold text-[#315C49]">
                  {checklist.tasks.filter((t) => t.status === 'completed').length}/{checklist.tasks.length}
                </span>
              </div>
              <button
                type="button"
                onClick={handleDownloadChecklist}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#315C49] px-3 py-1.5 text-xs font-medium text-[#315C49] hover:bg-[#E8F3EC]"
              >
                <FileDown className="h-3.5 w-3.5" />
                <span>Download Checklist</span>
              </button>
            </div>

            <div className="space-y-3">
              {checklist.tasks.map((t, idx) => {
                const done = t.status === 'completed';
                return (
                  <div
                    key={idx}
                    className={`rounded-xl border p-3.5 transition ${
                      done
                        ? 'border-[#315C49]/40 bg-[#E8F3EC]/65'
                        : 'border-[#315C49]/20 bg-[#F4FAF6]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleTaskStatus(idx)}
                      className="flex w-full items-start gap-2.5 text-left"
                    >
                      {done ? (
                        <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-[#315C49]" />
                      ) : (
                        <Square className="mt-0.5 h-4 w-4 shrink-0 text-[#315C49]/60" />
                      )}
                      <div className="flex-1">
                        <p
                          className={`text-sm font-semibold ${
                            done ? 'text-[#315C49] line-through' : 'text-[#1E3529]'
                          }`}
                        >
                          {idx + 1}. {t.task}
                        </p>
                        <p className="mt-1 text-xs text-[#1E3529]/85">{t.description}</p>
                        {t.where_to_do && (
                          <p className="mt-1 text-xs text-[#315C49]">
                            <strong>Where:</strong> {t.where_to_do}
                          </p>
                        )}
                        {t.documents_required?.length > 0 && (
                          <p className="mt-1 text-xs text-[#1E3529]/75">
                            <strong>Documents:</strong> {t.documents_required.join(', ')}
                          </p>
                        )}
                      </div>
                    </button>
                    {t.official_link && (
                      <div className="mt-2 pl-6">
                        <a
                          href={t.official_link}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#315C49] underline"
                        >
                          <span>Official Portal</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
