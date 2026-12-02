import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import Dashboard from './pages/Dashboard';
import Inventory from './pages/Inventory';
import InventoryFilter from './pages/InventoryFilter';
import DiamondDNA from './pages/DiamondDNA';
import ApiClient from './pages/ApiClient';
import Markup from './pages/Markup';
import Transactions from './pages/Transactions';
import SuperAdmin from './pages/SuperAdmin';

function App() {
  return (
    <Router>
      <AuthProvider>
        <ToastProvider>
          <div className="App">
            <Routes>
              <Route path="/" element={<Navigate to="/login" replace />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />

              <Route path="/dashboard" element={
                <ProtectedRoute permission="dashboard"><Dashboard /></ProtectedRoute>
              } />

              {/* Inventory Filter Page - First page when clicking Inventory */}
              <Route path="/inventory/filter" element={
                <ProtectedRoute permission="inventory"><InventoryFilter /></ProtectedRoute>
              } />

              {/* Inventory - Diamond management with sync (results page) */}
              <Route path="/inventory" element={
                <ProtectedRoute permission="inventory"><Inventory /></ProtectedRoute>
              } />

              <Route path="/transactions" element={
                <ProtectedRoute permission="transactions"><Transactions /></ProtectedRoute>
              } />

              {/* Our own Diamond DNA / stone details page */}
              <Route path="/inventory/dna/:token" element={
                <ProtectedRoute permission="inventory"><DiamondDNA /></ProtectedRoute>
              } />

              {/* API / FTP Client (admin) / CSV Import (client users) */}
              <Route path="/api-client" element={
                <ProtectedRoute anyPermission={["api_client", "imports"]}><ApiClient /></ProtectedRoute>
              } />

              {/* Customer Markup page - global markup ranges per customer */}
              <Route path="/markup" element={
                <ProtectedRoute permission="markup"><Markup /></ProtectedRoute>
              } />

              <Route path="/super-admin" element={<ProtectedRoute superAdminOnly permission="users"><SuperAdmin /></ProtectedRoute>} />
              <Route path="/access-denied" element={<div style={{ padding: 32 }}>Your role does not have access to any available tab. Contact your administrator.</div>} />

              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </div>
        </ToastProvider>
      </AuthProvider>
    </Router>
  );
}

export default App;
