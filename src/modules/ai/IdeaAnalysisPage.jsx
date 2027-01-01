import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Lightbulb,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '../../store';
import { analyzeBusinessIdeaApi, loadJsonState, saveJsonState } from './aiService';
import { TomorrowActionPlan } from './AiLayout';

const CATEGORIES = [
  'Snacks / Bakery / Homemade Food',
  'Tiffin / Catering / Home Kitchen',
  'Tailoring / Apparel / Boutique',
  'Retail / Grocery / Provision Store',
  'Local Services (Salon, Repair, Laundry)',
  'Agri / Dairy / Eco Products',
  'Small Manufacturing / Packaging',
];

const STAGES = ['Idea Only', 'Testing with Few Buyers', 'Early Sales', 'Growing'];

function formatInr(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return '₹0';
  return `₹${num.toLocaleString('en-IN')}`;
}

export default function IdeaAnalysisPage({ language, onProviderUsed }) {
  const navigate = useNavigate();
  const { activeBusiness, confirmBusiness } = useApp();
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
  const [confirming, setConfirming] = useState(false);
  const [confirmMsg, setConfirmMsg] = useState({ type: '', text: '' });

  const isCurrentAnalysisConfirmed = Boolean(
    activeBusiness &&
      analysis &&
      String(activeBusiness.business_name || '').trim().toLowerCase() ===
        String(analysis.business_name || '').trim().toLowerCase() &&
      String(activeBusiness.category || '').trim().toLowerCase() ===
        String(analysis.category || form.category || '').trim().toLowerCase()
  );

  async function handleConfirmBusiness() {
    if (!analysis) return;
    setConfirmMsg({ type: '', text: '' });
    setConfirming(true);
    try {
      const targetMarket =
        analysis.target_market ||
        (Array.isArray(analysis.target_customers) && analysis.target_customers.length > 0
          ? analysis.target_customers.join(', ')
          : form.targetCustomers || '');

      const result = await confirmBusiness({
        businessName: analysis.business_name || form.idea.trim().slice(0, 60),
        category: analysis.category || form.category || '',
        description: analysis.idea_summary || form.idea.trim(),
        targetMarket,
        businessModel:
          analysis.business_model ||
          'Direct-to-customer and local retail distribution',
        estimatedInvestment: Number(analysis.estimated_investment) || 0,
      });

      if (!result.ok) {
        setConfirmMsg({ type: 'error', text: result.error });
        return;
      }

      setConfirmMsg({
        type: 'success',
        text: result.duplicateAvoided
          ? `"${result.business.business_name}" updated and active across Founder Hub and Sales.`
          : `"${result.business.business_name}" confirmed and set as your active business.`,
      });
    } finally {
      setConfirming(false);
    }
  }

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
      const response = await analyzeBusinessIdeaApi({
        language,
        payload: form,
      });

      onProviderUsed?.({
        providerUsed: response.providerUsed,
        modelUsed: response.modelUsed,
        fallbackUsed: response.fallbackUsed,
      });

      const result = {
        ...response.data,
        providerUsed: response.providerUsed,
        modelUsed: response.modelUsed,
      };
      setAnalysis(result);
      saveJsonState('ideaAnalysis', { form, result });
    } catch (err) {
      setError(err?.message || 'Could not analyze idea. Check backend LLM API keys.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[390px_1fr]">
      {/* Input Form */}
      <form
        onSubmit={handleSubmit}
        className="h-fit space-y-4 rounded-2xl border border-[#315C49]/20 bg-white p-5 shadow-xs"
      >
        <div className="flex items-center gap-2">
          <Lightbulb className="h-5 w-5 text-[#315C49]" />
          <h2 className="text-base font-semibold text-[#1E3529]">
            Business Idea Pressure Test
          </h2>
        </div>
        <p className="text-xs text-[#1E3529]/70">
          Lakshmi uses Gemini to estimate unit costs, selling price, profit margin, break-even, and top risks.
        </p>

        <div>
          <label className="mb-1 block text-xs font-medium text-[#1E3529]">
            Business Idea *
          </label>
          <textarea
            rows={3}
            required
            value={form.idea}
            onChange={(e) => updateField('idea', e.target.value)}
            placeholder="e.g., Homemade murukku and millet snacks packs sold to nearby shops & families"
            className="w-full rounded-xl border border-[#315C49]/30 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[#1E3529]">
            Business Category
          </label>
          <select
            value={form.category}
            onChange={(e) => updateField('category', e.target.value)}
            className="w-full rounded-xl border border-[#315C49]/30 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[#1E3529]">
            Target Customers
          </label>
          <input
            type="text"
            value={form.targetCustomers}
            onChange={(e) => updateField('targetCustomers', e.target.value)}
            placeholder="e.g., Local families, tea shops, school parents"
            className="w-full rounded-xl border border-[#315C49]/30 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#1E3529]">
              Location (Town/District) *
            </label>
            <input
              type="text"
              required
              value={form.location}
              onChange={(e) => updateField('location', e.target.value)}
              placeholder="e.g., Erode, Tamil Nadu"
              className="w-full rounded-xl border border-[#315C49]/30 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#1E3529]">
              Approx. Budget (INR)
            </label>
            <input
              type="text"
              value={form.budget}
              onChange={(e) => updateField('budget', e.target.value)}
              placeholder="e.g., ₹50,000"
              className="w-full rounded-xl border border-[#315C49]/30 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[#1E3529]">
            Business Stage
          </label>
          <select
            value={form.stage}
            onChange={(e) => updateField('stage', e.target.value)}
            className="w-full rounded-xl border border-[#315C49]/30 bg-[#F4FAF6] px-3 py-2 text-sm focus:border-[#315C49] focus:bg-white focus:outline-none"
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
          className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#315C49] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#254738] disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Running Pressure Test...</span>
            </>
          ) : (
            <>
              <RefreshCw className="h-4 w-4" />
              <span>Run Idea Pressure Test</span>
            </>
          )}
        </button>
      </form>

      {/* Output Panel */}
      <section>
        {!analysis ? (
          <div className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#315C49]/35 bg-[#F4FAF6]/50 p-8 text-center">
            <Calculator className="mb-3 h-8 w-8 text-[#315C49]" />
            <h3 className="text-base font-semibold text-[#1E3529]">
              No idea pressure test generated yet
            </h3>
            <p className="mt-1 max-w-md text-sm text-[#1E3529]/70">
              Submit your business idea to get validated JSON unit economics (investment, cost per unit, selling price, profit margin, break-even), top 3 risks, and practical improvements.
            </p>
          </div>
        ) : (
          <div className="space-y-4 rounded-2xl border border-[#315C49]/20 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#315C49]/15 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold text-[#1E3529]">
                    {analysis.business_name}
                  </h2>
                  {analysis.verdict && (
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                        analysis.verdict === 'Go'
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                          : analysis.verdict === 'Rethink'
                          ? 'border-rose-300 bg-rose-50 text-rose-800'
                          : 'border-amber-300 bg-amber-50 text-amber-900'
                      }`}
                    >
                      Verdict: {analysis.verdict}
                    </span>
                  )}
                  {analysis.providerUsed && (
                    <span className="rounded-full border border-[#315C49]/25 bg-[#E8F3EC] px-2.5 py-0.5 text-xs font-medium text-[#315C49]">
                      {analysis.providerUsed.toUpperCase()}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-[#1E3529]/85">{analysis.idea_summary}</p>
                {analysis.verdict_summary && (
                  <p className="mt-1.5 text-xs font-medium text-[#315C49]">
                    {analysis.verdict_summary}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleConfirmBusiness}
                  disabled={confirming}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#315C49] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#254738] disabled:opacity-50"
                >
                  {confirming ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Confirming...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>
                        {isCurrentAnalysisConfirmed
                          ? 'Confirmed · Active Business'
                          : 'Confirm My Business'}
                      </span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/ai/business-plan')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#315C49] px-3 py-2 text-xs font-semibold text-[#315C49] transition hover:bg-[#E8F3EC]"
                >
                  <span>Create Plan & Loan Draft</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {confirmMsg.text && (
              <div
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
                  confirmMsg.type === 'error'
                    ? 'border-red-200 bg-red-50 text-red-800'
                    : 'border-[#315C49]/25 bg-[#E8F3EC] text-[#1E3529]'
                }`}
              >
                <span className="inline-flex items-center gap-2 font-medium">
                  <CheckCircle2
                    className={`h-4 w-4 shrink-0 ${
                      confirmMsg.type === 'error' ? 'text-red-600' : 'text-[#315C49]'
                    }`}
                  />
                  {confirmMsg.text}
                </span>
                {confirmMsg.type === 'success' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => navigate('/founder-hub')}
                      className="cursor-pointer rounded-lg bg-[#315C49] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#254738]"
                    >
                      Open Founder Hub
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/founder-hub/sales')}
                      className="cursor-pointer rounded-lg border border-[#315C49]/40 bg-white px-3 py-1.5 text-[11px] font-semibold text-[#315C49] hover:bg-[#F4FAF6]"
                    >
                      Manage Sales
                    </button>
                  </div>
                )}
              </div>
            )}

            {(analysis.category || analysis.target_market || analysis.business_model) && (
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-[#315C49]/15 bg-[#F7F8F5] px-3.5 py-2.5">
                  <p className="text-[11px] font-medium text-[#1E3529]/65">Category</p>
                  <p className="mt-0.5 text-xs font-semibold text-[#24332B]">
                    {analysis.category || form.category}
                  </p>
                </div>
                <div className="rounded-xl border border-[#315C49]/15 bg-[#F7F8F5] px-3.5 py-2.5">
                  <p className="text-[11px] font-medium text-[#1E3529]/65">Target Market</p>
                  <p className="mt-0.5 text-xs font-semibold text-[#24332B]">
                    {analysis.target_market || form.targetCustomers || '—'}
                  </p>
                </div>
                <div className="rounded-xl border border-[#315C49]/15 bg-[#F7F8F5] px-3.5 py-2.5">
                  <p className="text-[11px] font-medium text-[#1E3529]/65">Business Model</p>
                  <p className="mt-0.5 text-xs font-semibold text-[#24332B]">
                    {analysis.business_model || '—'}
                  </p>
                </div>
              </div>
            )}

            {/* Unit Economics Cards */}
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#315C49]">
                Unit Economics & Startup Cost [Estimate]
              </p>
              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {[
                  { label: 'Est. Investment', val: formatInr(analysis.estimated_investment) },
                  { label: 'Cost / Product', val: formatInr(analysis.cost_per_product) },
                  { label: 'Selling Price', val: formatInr(analysis.selling_price) },
                  { label: 'Profit / Product', val: formatInr(analysis.profit_per_product) },
                  { label: 'Profit Margin', val: `${analysis.profit_margin}%` },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="rounded-xl border border-[#315C49]/15 border-t-2 border-t-[#315C49] bg-[#F4FAF6] p-3.5 shadow-2xs"
                  >
                    <p className="text-[11px] font-medium text-[#1E3529]/70">{metric.label}</p>
                    <p className="mt-1 text-base font-bold text-[#315C49]">{metric.val}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 rounded-xl border border-[#315C49]/20 bg-[#E8F3EC]/60 px-3.5 py-2.5 text-xs text-[#1E3529]">
                <strong className="text-[#315C49]">Break-Even Estimate: </strong>
                {analysis.break_even_estimate}
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-[#315C49]/20 bg-[#F4FAF6] p-4">
                <h3 className="mb-1.5 text-sm font-semibold text-[#315C49]">Target Customers</h3>
                <ul className="space-y-1 text-xs leading-relaxed text-[#1E3529]">
                  {(analysis.target_customers || []).map((c, idx) => (
                    <li key={idx}>• {c}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-[#315C49]/20 bg-[#F4FAF6] p-4">
                <h3 className="mb-1.5 text-sm font-semibold text-[#315C49]">Potential Demand</h3>
                <p className="text-xs leading-relaxed text-[#1E3529]">{analysis.potential_demand}</p>
              </div>

              <div className="rounded-xl border border-[#315C49]/20 bg-[#F4FAF6] p-4">
                <h3 className="mb-1.5 text-sm font-semibold text-[#315C49]">Competitor Research</h3>
                <p className="text-xs leading-relaxed text-[#1E3529]">{analysis.competitor_research}</p>
              </div>

              <div className="rounded-xl border border-[#315C49]/20 bg-[#F4FAF6] p-4">
                <h3 className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-[#315C49]">
                  <AlertTriangle className="h-4 w-4" />
                  <span>Top Business Risks</span>
                </h3>
                <ul className="space-y-1 text-xs leading-relaxed text-[#1E3529]">
                  {(analysis.risks || []).map((r, idx) => (
                    <li key={idx}>• {r}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="rounded-xl border border-[#315C49]/20 bg-[#F4FAF6] p-4">
              <h3 className="mb-1.5 text-sm font-semibold text-[#315C49]">
                Suggestions to Improve Your Idea
              </h3>
              <ul className="space-y-1 text-xs leading-relaxed text-[#1E3529]">
                {(analysis.recommendations || []).map((rec, idx) => (
                  <li key={idx}>• {rec}</li>
                ))}
              </ul>
            </div>

            {analysis.operating_expenses_note && (
              <div className="rounded-xl border border-[#315C49]/15 bg-[#F4FAF6] p-3.5 text-xs text-[#1E3529]">
                <strong className="text-[#315C49]">Estimated Operating Expenses: </strong>
                {analysis.operating_expenses_note}
              </div>
            )}

            {Array.isArray(analysis.growth_opportunities) && analysis.growth_opportunities.length > 0 && (
              <div className="rounded-xl border border-[#315C49]/20 bg-[#F4FAF6] p-4">
                <h3 className="mb-1.5 text-sm font-semibold text-[#315C49]">
                  Growth Opportunities
                </h3>
                <ul className="space-y-1 text-xs leading-relaxed text-[#1E3529]">
                  {analysis.growth_opportunities.map((opp, idx) => (
                    <li key={idx}>• {opp}</li>
                  ))}
                </ul>
              </div>
            )}

            {(analysis.assumptions_note || (Array.isArray(analysis.verified_inputs) && analysis.verified_inputs.length > 0)) && (
              <div className="space-y-1.5 rounded-xl border border-[#315C49]/20 bg-white p-3.5 text-xs text-[#1E3529]/80">
                {Array.isArray(analysis.verified_inputs) && analysis.verified_inputs.length > 0 && (
                  <p>
                    <strong className="text-[#315C49]">Verified Founder Inputs: </strong>
                    {analysis.verified_inputs.join(' · ')}
                  </p>
                )}
                {analysis.assumptions_note && (
                  <p>
                    <strong className="text-[#315C49]">Estimates vs. Verified Facts: </strong>
                    {analysis.assumptions_note}
                  </p>
                )}
              </div>
            )}

            <TomorrowActionPlan actions={analysis.tomorrow_actions} language={language} />
          </div>
        )}
      </section>
    </div>
  );
}
