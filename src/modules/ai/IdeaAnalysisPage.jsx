import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Lightbulb,
  Loader2,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { loadJsonState, requestAiGeneration, saveJsonState } from './aiService';
import { FormattedText, TomorrowActionPlan } from './AiLayout';

const CATEGORIES = [
  'Food & Tiffin / Bakery',
  'Retail / Grocery / D2C',
  'Local Services (Salon, Repair, Laundry)',
  'Tailoring / Apparel / Handicrafts',
  'Agri / Dairy / Eco Products',
  'B2B / Freelance / Digital Services',
  'Small Manufacturing / Packaging',
];

const STAGES = ['Idea Only', 'Testing with Few Buyers', 'Early Sales', 'Growing'];

const VERDICT_STYLES = {
  Go: {
    badge: 'bg-[#E8EFE9] text-[#315C49] border-[#789783]/50',
    icon: CheckCircle2,
  },
  'Fix First': {
    badge: 'bg-amber-50 text-amber-800 border-amber-300',
    icon: AlertTriangle,
  },
  Rethink: {
    badge: 'bg-red-50 text-red-800 border-red-300',
    icon: ShieldAlert,
  },
};

export default function IdeaAnalysisPage({ language, onModeDetected }) {
  const navigate = useNavigate();
  const saved = loadJsonState('ideaAnalysis', null);

  const [form, setForm] = useState(
    saved?.form || {
      idea: '',
      category: CATEGORIES[0],
      targetCustomers: '',
      location: '',
      budget: '',
      stage: STAGES[0],
    }
  );
  const [analysis, setAnalysis] = useState(saved?.result || null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.idea.trim() || !form.location.trim()) {
      setError('Please enter at least your business idea and location.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const response = await requestAiGeneration({
        task: 'idea-analysis',
        language,
        payload: form,
      });
      onModeDetected?.(response.mode);

      const result = { ...response.data, isDemo: response.mode === 'demo' || response.data?.isDemo };
      setAnalysis(result);
      saveJsonState('ideaAnalysis', { form, result });
    } catch (err) {
      setError(err?.message || 'Could not analyze idea. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  const verdictStyle = VERDICT_STYLES[analysis?.verdict] || VERDICT_STYLES['Fix First'];
  const VerdictIcon = verdictStyle.icon;

  return (
    <div className="grid gap-6 lg:grid-cols-[400px_1fr]">
      {/* Input Form */}
      <form
        onSubmit={handleSubmit}
        className="h-fit space-y-4 rounded-2xl border border-[#789783]/25 bg-white p-5 shadow-xs"
      >
        <div className="flex items-center gap-2">
          <Lightbulb className="h-5 w-5 text-[#315C49]" />
          <h2 className="text-base font-semibold text-[#24332B]">Evaluate Your Business Idea</h2>
        </div>
        <p className="text-xs text-[#24332B]/70">
          Get a realistic feasibility check: Go, Fix First, or Rethink — with transparent assumptions.
        </p>

        <div>
          <label className="mb-1 block text-xs font-medium text-[#24332B]">
            Business Idea *
          </label>
          <textarea
            rows={3}
            required
            value={form.idea}
            onChange={(e) => updateField('idea', e.target.value)}
            placeholder="e.g., Home-style millet breakfast tiffin subscription for office-goers"
            className="w-full rounded-xl border border-[#789783]/40 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[#24332B]">
            Business Category
          </label>
          <select
            value={form.category}
            onChange={(e) => updateField('category', e.target.value)}
            className="w-full rounded-xl border border-[#789783]/40 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[#24332B]">
            Target Customers
          </label>
          <input
            type="text"
            value={form.targetCustomers}
            onChange={(e) => updateField('targetCustomers', e.target.value)}
            placeholder="e.g., Young working professionals & students within 4 km"
            className="w-full rounded-xl border border-[#789783]/40 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#24332B]">
              Business Location *
            </label>
            <input
              type="text"
              required
              value={form.location}
              onChange={(e) => updateField('location', e.target.value)}
              placeholder="e.g., Indiranagar, Bengaluru"
              className="w-full rounded-xl border border-[#789783]/40 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#24332B]">
              Approx. Investment Budget
            </label>
            <input
              type="text"
              value={form.budget}
              onChange={(e) => updateField('budget', e.target.value)}
              placeholder="e.g., ₹75,000"
              className="w-full rounded-xl border border-[#789783]/40 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[#24332B]">
            Business Stage
          </label>
          <select
            value={form.stage}
            onChange={(e) => updateField('stage', e.target.value)}
            className="w-full rounded-xl border border-[#789783]/40 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
          >
            {STAGES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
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
              <span>Analyzing Idea...</span>
            </>
          ) : (
            <>
              <RefreshCw className="h-4 w-4" />
              <span>Analyze Business Idea</span>
            </>
          )}
        </button>
      </form>

      {/* Output Panel */}
      <section className="space-y-4">
        {!analysis ? (
          <div className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#789783]/45 bg-white p-8 text-center">
            <Lightbulb className="mb-3 h-8 w-8 text-[#789783]" />
            <h3 className="text-base font-semibold text-[#24332B]">
              No analysis generated yet
            </h3>
            <p className="mt-1 max-w-md text-sm text-[#24332B]/70">
              Fill out the form to receive a structured Go / Fix First / Rethink assessment covering demand, competitors, budget, risks, and tomorrow’s actions.
            </p>
          </div>
        ) : (
          <div className="space-y-4 rounded-2xl border border-[#789783]/25 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#789783]/20 pb-4">
              <div>
                <span className="text-xs font-medium text-[#24332B]/65">
                  Idea Feasibility Outcome {analysis.isDemo ? '• Demo Sample' : ''}
                </span>
                <div className="mt-1.5 flex items-center gap-2.5">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-sm font-semibold ${verdictStyle.badge}`}
                  >
                    <VerdictIcon className="h-4 w-4" />
                    {analysis.verdict}
                  </span>
                </div>
                <p className="mt-2 text-sm text-[#24332B]">{analysis.verdictSummary}</p>
              </div>

              <button
                type="button"
                onClick={() => navigate('/ai/business-plan')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#315C49] px-3 py-2 text-xs font-semibold text-[#315C49] transition hover:bg-[#E8EFE9]"
              >
                <span>Build Business Plan</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {[
                { title: 'Potential Demand', body: analysis.potentialDemand },
                { title: 'Target Market', body: analysis.targetMarket },
                { title: 'Competitors', body: analysis.competitors },
                { title: 'Investment Considerations', body: analysis.investmentConsiderations },
                {
                  title: 'Revenue & Expense Assumptions',
                  body: analysis.revenueAndExpenseAssumptions,
                },
                { title: 'Possible Risks', body: analysis.possibleRisks },
              ].map((block) => (
                <div
                  key={block.title}
                  className="rounded-xl border border-[#789783]/20 bg-[#F4FAF6] p-4"
                >
                  <h3 className="mb-1.5 text-sm font-semibold text-[#315C49]">{block.title}</h3>
                  <FormattedText text={block.body} />
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-[#789783]/25 bg-[#F4FAF6] p-4">
              <h3 className="mb-1.5 text-sm font-semibold text-[#315C49]">Recommendations</h3>
              <FormattedText text={analysis.recommendations} />
            </div>

            {Array.isArray(analysis.assumptionsAndSources) &&
              analysis.assumptionsAndSources.length > 0 && (
                <div className="rounded-xl border border-[#789783]/25 bg-white p-4">
                  <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-[#315C49]">
                    Assumptions & Reference Sources
                  </h3>
                  <ul className="space-y-1 text-xs text-[#24332B]/80">
                    {analysis.assumptionsAndSources.map((item, idx) => (
                      <li key={idx}>• {item}</li>
                    ))}
                  </ul>
                </div>
              )}

            <TomorrowActionPlan actions={analysis.tomorrowActions} language={language} />
          </div>
        )}
      </section>
    </div>
  );
}
