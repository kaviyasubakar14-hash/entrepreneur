import React, { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AiLayout from './AiLayout';
import AiChatPage from './AiChatPage';
import IdeaAnalysisPage from './IdeaAnalysisPage';
import BusinessPlanPage from './BusinessPlanPage';
import ComplianceFundingPage from './ComplianceFundingPage';
import {
  fetchAiBackendStatus,
  loadStoredLanguage,
  saveStoredLanguage,
} from './aiService';

export const AI_MODULE_ROUTES = [
  '/ai/chat',
  '/ai/idea-analysis',
  '/ai/business-plan',
  '/ai/compliance',
  '/ai/funding',
];

export default function AiRoutes() {
  const [language, setLanguage] = useState(() => loadStoredLanguage());
  const [backendStatus, setBackendStatus] = useState({
    configured: false,
    mode: 'demo',
    provider: null,
  });
  const [activeMode, setActiveMode] = useState('demo');

  useEffect(() => {
    let mounted = true;
    fetchAiBackendStatus().then((status) => {
      if (!mounted) return;
      setBackendStatus(status);
      setActiveMode(status.configured ? 'live' : 'demo');
    });
    return () => {
      mounted = false;
    };
  }, []);

  function handleLanguageChange(nextCode) {
    setLanguage(nextCode);
    saveStoredLanguage(nextCode);
  }

  return (
    <AiLayout
      language={language}
      onLanguageChange={handleLanguageChange}
      backendStatus={backendStatus}
      activeMode={activeMode}
    >
      <Routes>
        <Route index element={<Navigate to="chat" replace />} />
        <Route
          path="chat"
          element={<AiChatPage language={language} onModeDetected={setActiveMode} />}
        />
        <Route
          path="idea-analysis"
          element={<IdeaAnalysisPage language={language} onModeDetected={setActiveMode} />}
        />
        <Route
          path="business-plan"
          element={<BusinessPlanPage language={language} onModeDetected={setActiveMode} />}
        />
        <Route
          path="compliance"
          element={
            <ComplianceFundingPage
              section="compliance"
              language={language}
              onModeDetected={setActiveMode}
            />
          }
        />
        <Route
          path="funding"
          element={
            <ComplianceFundingPage
              section="funding"
              language={language}
              onModeDetected={setActiveMode}
            />
          }
        />
        <Route path="*" element={<Navigate to="chat" replace />} />
      </Routes>
    </AiLayout>
  );
}
