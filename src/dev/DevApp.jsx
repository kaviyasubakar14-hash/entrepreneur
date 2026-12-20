import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import AiRoutes from '../modules/ai/AiRoutes';

/**
 * Local development harness only.
 * Kaviya should mount <AiRoutes /> inside her own App.jsx without copying src/dev/.
 */
export default function DevApp() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/ai/*" element={<AiRoutes />} />
        <Route path="*" element={<Navigate to="/ai/chat" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
