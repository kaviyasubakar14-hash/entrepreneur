// LOCAL TEST HARNESS ONLY — Do NOT overwrite Kaviya's shared App.jsx.
// Demonstrates how Kaviya mounts FounderDashboard at /founder/*.
import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import FounderDashboard from './modules/founder/FounderDashboard.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/founder/*" element={<FounderDashboard />} />
      <Route path="*" element={<Navigate to="/founder/dashboard" replace />} />
    </Routes>
  );
}
