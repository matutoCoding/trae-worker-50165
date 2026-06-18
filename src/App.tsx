import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Home from './pages/Home';
import Rooms from './pages/Rooms';
import RoomDetail from './pages/RoomDetail';
import MyBookings from './pages/MyBookings';
import EquipmentPage from './pages/Equipment';
import QuotaAdmin from './pages/admin/QuotaAdmin';
import RoomAdmin from './pages/admin/RoomAdmin';
import Statistics from './pages/admin/Statistics';
import { useAuthStore } from './store/useAuthStore';
import { useEffect } from 'react';

export default function App() {
  const { isAuthenticated, checkAuth } = useAuthStore();

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  return (
    <Router>
      <Layout>
        <Routes>
          <Route path="/login" element={<Login />} />
          
          <Route path="/" element={
            <ProtectedRoute>
              <Home />
            </ProtectedRoute>
          } />
          
          <Route path="/rooms" element={
            <ProtectedRoute>
              <Rooms />
            </ProtectedRoute>
          } />
          
          <Route path="/rooms/:id" element={
            <ProtectedRoute>
              <RoomDetail />
            </ProtectedRoute>
          } />
          
          <Route path="/my-bookings" element={
            <ProtectedRoute>
              <MyBookings />
            </ProtectedRoute>
          } />
          
          <Route path="/equipment" element={
            <ProtectedRoute>
              <EquipmentPage />
            </ProtectedRoute>
          } />
          
          <Route path="/admin/quota" element={
            <ProtectedRoute requiredRoles={['department_admin', 'system_admin']}>
              <QuotaAdmin />
            </ProtectedRoute>
          } />
          
          <Route path="/admin/rooms" element={
            <ProtectedRoute requiredRoles={['system_admin']}>
              <RoomAdmin />
            </ProtectedRoute>
          } />
          
          <Route path="/admin/statistics" element={
            <ProtectedRoute requiredRoles={['department_admin', 'system_admin']}>
              <Statistics />
            </ProtectedRoute>
          } />
          
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </Router>
  );
}
