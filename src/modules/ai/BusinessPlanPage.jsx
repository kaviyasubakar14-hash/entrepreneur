import React, { useState } from 'react';
import {
  Briefcase,
  Check,
  Copy,
  FileDown,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { loadJsonState, requestAiGeneration, saveJsonState } from './aiService';
import { FormattedText, TomorrowActionPlan } from './AiLayout';

const PLAN_SECTIONS = [
  { key: 'businessOverview', title: '1. Business Overview' },
  { key: 'productsAndServices', title: '2. Products & Services' },
  { key: 'targetMarket', title: '3. Target Market' },
  { key: 'marketingApproach', title: '4. Marketing Approach' },
  { key: 'investmentPlan', title: '5. Investment Plan' },
  { key: 'estimatedExpenses', title: '6. Estimated Expenses' },
  { key: 'revenueAssumptions', title: '7. Revenue Assumptions' },
  { key: 'growthStrategy', title: '8. Growth Strategy' },
];

export default function BusinessPlanPage({ language, onModeDetected }) {
  const savedPlan = loadJsonState('businessPlan', null);
  const savedAnalysis = loadJsonState('ideaAnalysis', null);

  const [form, setForm] = useState(
    savedPlan?.form || {
      businessName: '',
      idea: savedAnalysis?.form?.idea || '',
      category: savedAnalysis?.form?.category || 'Food & Tiffin / Bakery',
      location: savedAnalysis?.form?.location || '',
      targetCustomers: savedAnalysis?.form?.targetCustomers || '',
      budget: savedAnalysis?.form?.budget || '',
      offerings: '',
      pricingModel: '',
    }
  );
  const [plan, setPlan] = useState(savedPlan?.result || null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function handlePrefillFromAnalysis() {
    const latest = loadJsonState('ideaAnalysis', null);
    if (!latest?.form) return;
    setForm((prev) => ({
      ...prev,
      idea: latest.form.idea || prev.idea,
      category: latest.form.category || prev.category,
      location: latest.form.location || prev.location,
      targetCustomers: latest.form.targetCustomers || prev.targetCustomers,
      budget: latest.form.budget || prev.budget,
    }));
  }

  async function handleGenerate(e) {
    e.preventDefault();
    if (!form.idea.trim()) {
      setError('Please describe your business idea to generate a business plan.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const response = await requestAiGeneration({
        task: 'business-plan',
        language,
        payload: form,
      });
      onModeDetected?.(response.mode);

      const result = { ...response.data, isDemo: response.mode === 'demo' || response.data?.isDemo };
      setPlan(result);
      saveJsonState('businessPlan', { form, result });
    } catch (err) {
      setError(err?.message || 'Unable to generate business plan.');
    } finally {
      setLoading(false);
    }
  }

  function formatPlanMarkdown() {
    if (!plan) return '';
    const sections = PLAN_SECTIONS.map((s) => `## ${s.title}\n${plan[s.key] || ''}`).join('\n\n');
    const tomorrow = (plan.tomorrowActions || [])
      .map((a, i) => `${i + 1}. ${a}`)
      .join('\n');
    return `# ${plan.title || 'Udyora Business Plan'}\n\n${sections}\n\n## What to do tomorrow\n${tomorrow}`;
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(formatPlanMarkdown());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  }

  function handleDownloadTxt() {
    const content = formatPlanMarkdown();
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(form.businessName || 'udyora-business-plan').toLowerCase().replace(/\s+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[400px_1fr]">
      <form
        onSubmit={handleGenerate}
        className="h-fit space-y-4 rounded-2xl border border-[#789783]/25 bg-white p-5 shadow-xs"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Briefcase className="h-5 w-5 text-[#315C49]" />
            <h2 className="text-base font-semibold text-[#24332B]">Business Plan Generator</h2>
          </div>
          {savedAnalysis?.form?.idea && (
            <button
              type="button"
              onClick={handlePrefillFromAnalysis}
              className="rounded-lg bg-[#E8EFE9] px-2.5 py-1 text-xs font-medium text-[#315C49] hover:bg-[#dce8de]"
            >
              Use Idea Inputs
            </button>
          )}
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[#24332B]">
            Business / Brand Name (Optional)
          </label>
          <input
            type="text"
            value={form.businessName}
            onChange={(e) => updateField('businessName', e.target.value)}
            placeholder="e.g., MilletBox Kitchen"
            className="w-full rounded-xl border border-[#789783]/40 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[#24332B]">
            Core Business Idea *
          </label>
          <textarea
            rows={3}
            required
            value={form.idea}
            onChange={(e) => updateField('idea', e.target.value)}
            placeholder="Describe what you sell and who benefits"
            className="w-full rounded-xl border border-[#789783]/40 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#24332B]">Location</label>
            <input
              type="text"
              value={form.location}
              onChange={(e) => updateField('location', e.target.value)}
              placeholder="City / Locality"
              className="w-full rounded-xl border border-[#789783]/40 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#24332B]">
              Starting Budget
            </label>
            <input
              type="text"
              value={form.budget}
              onChange={(e) => updateField('budget', e.target.value)}
              placeholder="e.g., ₹1,20,000"
              className="w-full rounded-xl border border-[#789783]/40 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[#24332B]">Target Market</label>
          <input
            type="text"
            value={form.targetCustomers}
            onChange={(e) => updateField('targetCustomers', e.target.value)}
            placeholder="e.g., Working professionals & families nearby"
            className="w-full rounded-xl border border-[#789783]/40 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[#24332B]">
            Key Products / Services
          </label>
          <input
            type="text"
            value={form.offerings}
            onChange={(e) => updateField('offerings', e.target.value)}
            placeholder="e.g., Weekly lunch & breakfast subscriptions, trial boxes"
            className="w-full rounded-xl border border-[#789783]/40 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[#24332B]">
            Pricing / Sales Model
          </label>
          <input
            type="text"
            value={form.pricingModel}
            onChange={(e) => updateField('pricingModel', e.target.value)}
            placeholder="e.g., ₹120/meal or ₹2,400/month subscription"
            className="w-full rounded-xl border border-[#789783]/40 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
          />
        </div>

        {error && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#315C49] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#274b3b] disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Generating Plan...</span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              <span>Generate Structured Plan</span>
            </>
          )}
        </button>
      </form>

      {/* Output Plan */}
      <section>
        {!plan ? (
          <div className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#789783]/45 bg-white p-8 text-center">
            <Briefcase className="mb-3 h-8 w-8 text-[#789783]" />
            <h3 className="text-base font-semibold text-[#24332B]">
              Create your structured 8-part business plan
            </h3>
            <p className="mt-1 max-w-md text-sm text-[#24332B]/70">
              Covers overview, offerings, market, marketing, investment, expenses, revenue assumptions, growth strategy, and tomorrow’s next steps.
            </p>
          </div>
        ) : (
          <div className="space-y-4 rounded-2xl border border-[#789783]/25 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#789783]/20 pb-4">
              <div>
                <span className="text-xs font-medium text-[#24332B]/65">
                  Structured Plan {plan.isDemo ? '• Demo Sample' : ''}
                </span>
                <h2 className="mt-0.5 text-lg font-semibold text-[#24332B]">
                  {plan.title || 'Udyora Business Plan'}
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#789783]/40 bg-[#F4FAF6] px-3 py-1.5 text-xs font-medium text-[#24332B] hover:bg-[#E8EFE9]"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-[#315C49]" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadTxt}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#315C49] px-3 py-1.5 text-xs font-medium text-[#315C49] hover:bg-[#E8EFE9]"
                >
                  <FileDown className="h-3.5 w-3.5" />
                  <span>Export .md</span>
                </button>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {PLAN_SECTIONS.map((sec) => (
                <div
                  key={sec.key}
                  className="rounded-xl border border-[#789783]/20 bg-[#F4FAF6] p-4"
                >
                  <h3 className="mb-1.5 text-sm font-semibold text-[#315C49]">{sec.title}</h3>
                  <FormattedText text={plan[sec.key]} />
                </div>
              ))}
            </div>

            {plan.assumptionsNote && (
              <div className="rounded-xl border border-[#789783]/25 bg-white p-3.5 text-xs text-[#24332B]/80">
                <strong className="text-[#315C49]">Estimates & Assumptions Note: </strong>
                {plan.assumptionsNote}
              </div>
            )}

            <TomorrowActionPlan actions={plan.tomorrowActions} language={language} />
          </div>
        )}
      </section>
    </div>
  );
}
