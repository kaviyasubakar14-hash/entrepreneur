import React, { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AiLayout from './AiLayout';
import AiChatPage from './AiChatPage';
import IdeaAnalysisPage from './IdeaAnalysisPage';
import BusinessPlanPage from './BusinessPlanPage';
import ComplianceFundingPage from './ComplianceFundingPage';
import { useLanguage } from '../../context/LanguageContext';
import {
  fetchAiBackendStatus,
  saveStoredLanguage,
  updateAiProviderConfig,
} from './aiService';

export const AI_MODULE_ROUTES = [
  '/ai/chat',
  '/ai/idea-analysis',
  '/ai/business-plan',
  '/ai/compliance',
  '/ai/funding',
];

export default function AiRoutes() {
  // Single global language source of truth — synced with top-navbar LanguageSelector & Supabase
  const { language, setLanguage } = useLanguage();
  const [backendStatus, setBackendStatus] = useState({
    ok: false,
    anyLlmConfigured: false,
    primaryProvider: 'gemini',
    secondaryProvider: 'sarvam',
    providers: { qwen: { configured: false }, sarvam: { configured: false } },
    voice: { sttConfigured: false, ttsConfigured: false },
  });
  const [lastProviderInfo, setLastProviderInfo] = useState(null);

  useEffect(() => {
    let mounted = true;
    fetchAiBackendStatus().then((status) => {
      if (!mounted) return;
      setBackendStatus(status);
    });
    return () => {
      mounted = false;
    };
  }, []);

  function handleLanguageChange(nextCode) {
    setLanguage(nextCode);
    saveStoredLanguage(nextCode);
  }

  async function handleProviderSwitch(primaryProvider) {
    try {
      const updated = await updateAiProviderConfig({ primaryProvider });
      setBackendStatus(updated);
    } catch {
      // Ignore if backend unreachable
    }
  }

  return (
    <AiLayout
      language={language}
      onLanguageChange={handleLanguageChange}
      backendStatus={backendStatus}
      onProviderSwitch={handleProviderSwitch}
      lastProviderInfo={lastProviderInfo}
    >
      <Routes>
        <Route index element={<Navigate to="chat" replace />} />
        <Route
          path="chat"
          element={
            <AiChatPage
              language={language}
              backendStatus={backendStatus}
              onProviderUsed={setLastProviderInfo}
            />
          }
        />
        <Route
          path="idea-analysis"
          element={
            <IdeaAnalysisPage
              language={language}
              onProviderUsed={setLastProviderInfo}
            />
          }
        />
        <Route
          path="business-plan"
          element={
            <BusinessPlanPage
              language={language}
              onProviderUsed={setLastProviderInfo}
            />
          }
        />
        <Route
          path="compliance"
          element={
            <ComplianceFundingPage
              section="compliance"
              language={language}
              backendStatus={backendStatus}
              onProviderUsed={setLastProviderInfo}
            />
          }
        />
        <Route
          path="funding"
          element={
            <ComplianceFundingPage
              section="funding"
              language={language}
              backendStatus={backendStatus}
              onProviderUsed={setLastProviderInfo}
            />
          }
        />
        <Route path="*" element={<Navigate to="chat" replace />} />
      </Routes>
    </AiLayout>
  );
}
