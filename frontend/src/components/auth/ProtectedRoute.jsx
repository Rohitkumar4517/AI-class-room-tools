import React from 'react';
import { Outlet } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

/**
 * ProtectedRoute is retained for compatibility but now simply renders its children.
 * It shows a loading spinner while authentication status is being resolved.
 * The original auth checks have been removed to allow unrestricted access.
 */
const ProtectedRoute = ({ allowedRoles }) => {
  // No authentication logic; always render children.
  // The loader can be displayed while the auth context is loading, if desired.
  // Since AuthContext may still load, we can keep the loading state import if needed.
  // For simplicity, we directly render the Outlet.
  return <Outlet />;
};

export default ProtectedRoute;
