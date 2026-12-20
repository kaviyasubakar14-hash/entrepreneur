import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Bot,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Globe,
  Info,
  Landmark,
  Lightbulb,
  MessageSquare,
} from 'lucide-react';
import { LANGUAGES, UI_COPY } from './aiContent';

const NAV_ITEMS = [
  { to: '/ai/chat', key: 'navChat', icon: MessageSquare },
  { to: '/ai/idea-analysis', key: 'navIdea', icon: Lightbulb },
  { to: '/ai/business-plan', key: 'navPlan', icon: Briefcase },
  { to: '/ai/compliance', key: 'navCompliance', icon: ClipboardCheck },
  { to: '/ai/funding', key: 'navFunding', icon: Landmark },
];

export function TomorrowActionPlan({ actions, language = 'en' }) {
  if (!Array.isArray(actions) || actions.length === 0) return null;
  const copy = UI_COPY[language] || UI_COPY.en;

  return (
    <div className="mt-4 rounded-xl border border-[#789783]/35 bg-[#E8EFE9]/75 p-4">
      <div className="mb-2.5 flex items-center gap-2 text-sm font-semibold text-[#315C49]">
        <Compass className="h-4 w-4 shrink-0" />
        <span>{copy.tomorrowTitle}</span>
      </div>
      <ol className="space-y-2">
        {actions.slice(0, 3).map((action, idx) => (
          <li key={idx} className="flex items-start gap-2.5 text-sm leading-relaxed text-[#24332B]">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#315C49] text-xs font-semibold text-white">
              {idx + 1}
            </span>
            <span>{action}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function FormattedText({ text }) {
  if (!text) return null;
  const lines = String(text).split(/\r?\n/);

  const renderInline = (line) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={i} className="font-semibold text-[#24332B]">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <React.Fragment key={i}>{part}</React.Fragment>;
    });
  };

  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-[#24332B]">
      {lines.map((raw, idx) => {
        const line = raw.trim();
        if (!line) return <div key={idx} className="h-1" />;
        if (line.startsWith('- ') || line.startsWith('• ')) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#315C49]" />
              <span>{renderInline(line.slice(2))}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInline(line)}</p>;
      })}
    </div>
  );
}

export default function AiLayout({
  language,
  onLanguageChange,
  backendStatus,
  activeMode,
  children,
}) {
  const copy = UI_COPY[language] || UI_COPY.en;
  const isDemo = activeMode === 'demo' || !backendStatus?.configured;

  return (
    <div className="min-h-screen bg-white text-[#1E3529]">
      <header className="border-b border-[#315C49]/15 bg-[#315C49] text-white">
        <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#315C49] shadow-sm">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-lg font-semibold tracking-tight text-white sm:text-xl">
                    {copy.moduleTitle}
                  </h1>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      isDemo
                        ? 'border border-white/35 bg-white/15 text-white'
                        : 'border border-white bg-white text-[#315C49]'
                    }`}
                  >
                    {isDemo ? (
                      <Info className="h-3 w-3" />
                    ) : (
                      <CheckCircle2 className="h-3 w-3" />
                    )}
                    {isDemo ? copy.demoBadge : copy.liveBadge}
                  </span>
                </div>
                <p className="text-xs text-white/85 sm:text-sm">{copy.moduleSubtitle}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              <Globe className="h-4 w-4 text-white/90" />
              <label htmlFor="udyora-ai-lang" className="sr-only">
                Language
              </label>
              <select
                id="udyora-ai-lang"
                value={language}
                onChange={(e) => onLanguageChange(e.target.value)}
                className="rounded-lg border border-white/30 bg-white px-3 py-1.5 text-sm font-medium text-[#1E3529] focus:border-white focus:outline-none"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.nativeLabel} ({lang.label})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <nav
            aria-label="AI Co-Founder sections"
            className="mt-4 flex gap-1.5 overflow-x-auto pb-1"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-white text-[#315C49] shadow-sm'
                        : 'bg-white/10 text-white/90 hover:bg-white/20 hover:text-white'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  <span>{copy[item.key]}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl bg-white px-4 py-6 sm:px-6">
        {isDemo && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#315C49]/25 bg-[#EDF6F0] px-4 py-3 text-xs text-[#1E3529] sm:text-sm">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#315C49]" />
            <p>{copy.demoBanner}</p>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
