import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Bot,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Compass,
  Cpu,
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
    <div className="mt-4 rounded-xl border border-[#315C49]/20 bg-[#E8F3EC]/70 p-4">
      <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#315C49]">
        <Compass className="h-4 w-4 shrink-0" />
        <span>{copy.tomorrowTitle}</span>
      </div>
      <ol className="space-y-2">
        {actions.slice(0, 3).map((action, idx) => (
          <li key={idx} className="flex items-start gap-2.5 text-sm leading-relaxed text-[#1E3529]">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#315C49] text-[11px] font-bold text-white">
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
    const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={i} className="font-semibold text-[#1E3529]">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith('`') && part.endsWith('`')) {
        return (
          <code
            key={i}
            className="rounded bg-[#E8F3EC] px-1.5 py-0.5 font-mono text-[12.5px] font-semibold text-[#315C49]"
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      return <React.Fragment key={i}>{part}</React.Fragment>;
    });
  };

  // Group consecutive table lines together for clean Markdown table rendering
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    if (line.startsWith('|') && line.endsWith('|')) {
      const tableLines = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tableLines.push(lines[i].trim());
        i += 1;
      }
      blocks.push({ type: 'table', lines: tableLines });
      continue;
    }
    blocks.push({ type: 'line', text: line });
    i += 1;
  }

  return (
    <div className="space-y-2 text-[14.5px] leading-relaxed text-[#1E3529]">
      {blocks.map((block, idx) => {
        if (block.type === 'table') {
          const rows = block.lines
            .filter((l) => !/^\|[\s:-]+\|$/.test(l.replace(/\|[\s:-]+/g, '|---')))
            .map((l) =>
              l
                .slice(1, -1)
                .split('|')
                .map((cell) => cell.trim())
            );
          if (rows.length === 0) return null;
          const [header, ...body] = rows;
          return (
            <div key={idx} className="my-2 overflow-x-auto rounded-xl border border-[#315C49]/20 bg-white">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead className="bg-[#E8F3EC] text-[#315C49]">
                  <tr>
                    {header.map((cell, ci) => (
                      <th key={ci} className="border-b border-[#315C49]/15 px-3 py-2 font-semibold">
                        {renderInline(cell)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {body.map((row, ri) => (
                    <tr key={ri} className="border-b border-[#315C49]/10 last:border-b-0">
                      {row.map((cell, ci) => (
                        <td key={ci} className="px-3 py-2 text-[#1E3529]">
                          {renderInline(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        const line = block.text;
        if (!line) return <div key={idx} className="h-1" />;
        if (/^---+$/.test(line)) {
          return <hr key={idx} className="my-2 border-[#315C49]/15" />;
        }
        const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
        if (headingMatch) {
          return (
            <h4 key={idx} className="pt-1.5 text-[15px] font-bold text-[#315C49]">
              {renderInline(headingMatch[2])}
            </h4>
          );
        }
        const numberedMatch = line.match(/^(\d+)\.\s+(.+)$/);
        if (numberedMatch) {
          return (
            <div key={idx} className="flex items-start gap-2.5 pl-0.5">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E8F3EC] text-[11px] font-bold text-[#315C49]">
                {numberedMatch[1]}
              </span>
              <span className="flex-1">{renderInline(numberedMatch[2])}</span>
            </div>
          );
        }
        if (line.startsWith('- ') || line.startsWith('* ') || line.startsWith('• ')) {
          return (
            <div key={idx} className="flex items-start gap-2.5 pl-1.5">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#315C49]" />
              <span className="flex-1">{renderInline(line.slice(2))}</span>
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
  onProviderSwitch,
  lastProviderInfo,
  children,
}) {
  const copy = UI_COPY[language] || UI_COPY.en;
  const isLiveReady = Boolean(backendStatus?.anyLlmConfigured);
  const [showSetupDetails, setShowSetupDetails] = useState(false);

  return (
    <div className="min-h-full bg-white text-[#1E3529]">
      <div className="mx-auto max-w-6xl space-y-4 px-3 py-4 sm:px-6 sm:py-5">
        {/* Clean Green & White Module Header Card */}
        <header className="overflow-hidden rounded-2xl border border-[#315C49]/15 bg-white shadow-sm">
          <div className="bg-[#315C49] px-4 py-3.5 text-white sm:px-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#315C49] shadow-xs">
                  <Bot className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-base font-semibold tracking-tight text-white sm:text-lg">
                      {copy.moduleTitle}
                    </h1>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                        !isLiveReady
                          ? 'border border-white/30 bg-white/15 text-white'
                          : 'bg-white text-[#315C49]'
                      }`}
                    >
                      {!isLiveReady ? (
                        <Info className="h-3 w-3" />
                      ) : (
                        <CheckCircle2 className="h-3 w-3" />
                      )}
                      {!isLiveReady ? copy.demoBadge : copy.liveBadge}
                    </span>
                  </div>
                  <p className="truncate text-xs text-white/85">{copy.moduleSubtitle}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-2.5 py-1.5 text-xs">
                  <Cpu className="h-3.5 w-3.5 text-white/90" />
                  <label htmlFor="udyora-llm-provider" className="text-white/85">
                    Model:
                  </label>
                  <select
                    id="udyora-llm-provider"
                    value={backendStatus?.primaryProvider || 'qwen'}
                    onChange={(e) => onProviderSwitch?.(e.target.value)}
                    className="cursor-pointer bg-transparent font-semibold text-white focus:outline-none"
                  >
                    <option value="qwen" className="text-[#1E3529]">
                      {backendStatus?.providers?.qwen?.isLocalOllama
                        ? `Ollama (${backendStatus.providers.qwen.model || 'qwen'}) (Live)`
                        : `Qwen ${backendStatus?.providers?.qwen?.configured ? '(Live)' : '(Offline)'}`}
                    </option>
                    <option value="sarvam" className="text-[#1E3529]">
                      Sarvam 105B {backendStatus?.providers?.sarvam?.configured ? '(Live)' : '(Offline)'}
                    </option>
                  </select>
                </div>

                <div className="flex items-center gap-1.5 rounded-xl bg-white px-2.5 py-1 text-[#1E3529]">
                  <Globe className="h-3.5 w-3.5 text-[#315C49]" />
                  <label htmlFor="udyora-ai-lang" className="sr-only">
                    Language
                  </label>
                  <select
                    id="udyora-ai-lang"
                    value={language}
                    onChange={(e) => onLanguageChange(e.target.value)}
                    className="cursor-pointer bg-transparent py-0.5 text-xs font-semibold text-[#1E3529] focus:outline-none sm:text-sm"
                  >
                    {LANGUAGES.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.nativeLabel} ({lang.label})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Crisp White Sub-Navigation */}
          <nav
            aria-label="Lakshmi AI Assistant sections"
            className="flex items-center gap-1.5 overflow-x-auto bg-[#F4FAF6] px-3 py-2 sm:px-5"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all sm:text-sm ${
                      isActive
                        ? 'bg-[#315C49] text-white shadow-xs'
                        : 'bg-white text-[#1E3529]/80 border border-[#315C49]/15 hover:border-[#315C49]/40 hover:bg-[#E8F3EC] hover:text-[#315C49]'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  <span>{copy[item.key]}</span>
                </NavLink>
              );
            })}
          </nav>
        </header>

        {/* Compact Collapsible Setup Notice (only when no API key / Ollama active) */}
        {!isLiveReady && (
          <div className="rounded-xl border border-[#315C49]/20 bg-[#F4FAF6] px-4 py-2.5 text-xs text-[#1E3529]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Info className="h-4 w-4 shrink-0 text-[#315C49]" />
                <span>
                  <strong className="text-[#315C49]">Qwen 2.5 API key required:</strong> Configure <code>QWEN_API_KEY</code> in <code>server/.env</code> (or run local Ollama) for live AI reasoning. Verified scheme search & compliance checklists remain active.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowSetupDetails((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#315C49]/25 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#315C49] hover:bg-[#E8F3EC]"
              >
                <span>{showSetupDetails ? 'Hide setup' : 'Setup live AI'}</span>
                {showSetupDetails ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
            {showSetupDetails && (
              <div className="mt-2.5 border-t border-[#315C49]/15 pt-2.5 text-xs text-[#1E3529]/85 space-y-1">
                <p>{copy.demoBanner}</p>
                {backendStatus?.missingCredentials?.length > 0 && (
                  <p className="text-[#315C49]">
                    <strong>Missing in <code>server/.env</code>:</strong>{' '}
                    {backendStatus.missingCredentials.join(', ')}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {lastProviderInfo?.providerUsed && isLiveReady && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#1E3529]/70">
            <span className="rounded-full border border-[#315C49]/20 bg-[#F4FAF6] px-2.5 py-0.5 font-medium text-[#315C49]">
              Active response: {lastProviderInfo.providerUsed.toUpperCase()} ({lastProviderInfo.modelUsed})
            </span>
            {lastProviderInfo.fallbackUsed && (
              <span className="rounded-full border border-[#315C49]/30 bg-[#E8F3EC] px-2.5 py-0.5 text-[#315C49]">
                Fallback used
              </span>
            )}
          </div>
        )}

        <main>{children}</main>
      </div>
    </div>
  );
}
