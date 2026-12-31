import { Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { loading, isOwner } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas flex flex-col items-center justify-center gap-3 text-ink-muted">
        <Loader2 className="w-6 h-6 animate-spin text-pine" />
        <p className="text-sm">Verifying owner session...</p>
      </div>
    );
  }

  if (!isOwner) {
    return <Navigate to="/admin/login" replace />;
  }

  return <>{children}</>;
}
