import { Navigate, Route, Routes } from 'react-router-dom';
import { GuestRoute, ProtectedRoute } from './components/ProtectedRoute.jsx';
import LandingPage from './pages/LandingPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import SignupPage from './pages/SignupPage.jsx';
import CycleTrackerPage from './pages/CycleTrackerPage.jsx';
import SymptomTrackerPage from './pages/SymptomTrackerPage.jsx';
import AssessmentPage from './pages/AssessmentPage.jsx';
import NotificationsPage from './pages/NotificationsPage.jsx';
import AIAssistantPage from './pages/AIAssistantPage.jsx';

export default function App() {
  return <Routes>
    <Route path="/" element={<LandingPage />} />
    <Route path="/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
    <Route path="/signup" element={<GuestRoute><SignupPage /></GuestRoute>} />
    <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
    <Route path="/cycles" element={<ProtectedRoute><CycleTrackerPage /></ProtectedRoute>} />
    <Route path="/symptoms" element={<ProtectedRoute><SymptomTrackerPage /></ProtectedRoute>} />
    <Route path="/assessment" element={<ProtectedRoute><AssessmentPage /></ProtectedRoute>} />
    <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
    <Route path="/ai-assistant" element={<ProtectedRoute><AIAssistantPage /></ProtectedRoute>} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}
