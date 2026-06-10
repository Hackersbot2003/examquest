import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import AdminPage from './pages/AdminPage';
import ExamsPage from './pages/ExamsPage';
import ExamPage from './pages/ExamPage';
import ReviewPage from './pages/ReviewPage';
import StudyPage from './pages/StudyPage';

const AdminRoute = ({ children }) => {
  const { isAdmin } = useAuth();
  return isAdmin ? children : <Navigate to="/login" />;
};

const AppRoutes = () => (
  <>
    <Navbar />
    <Routes>
      <Route path="/" element={<DashboardPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/exams" element={<ExamsPage />} />
      <Route path="/exam/:type/:id" element={<ExamPage />} />
      <Route path="/review/:type/:id" element={<ReviewPage />} />
      <Route path="/study" element={<StudyPage />} />
      <Route path="/admin" element={<AdminRoute><AdminPage /></AdminRoute>} />
    </Routes>
  </>
);

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster position="top-right" toastOptions={{
          style: { background: '#161b22', color: '#e6edf3', border: '1px solid #21262d', fontSize: '13px' },
          success: { iconTheme: { primary: '#3fb950', secondary: '#0d1117' } },
          error: { iconTheme: { primary: '#f85149', secondary: '#0d1117' } }
        }} />
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
