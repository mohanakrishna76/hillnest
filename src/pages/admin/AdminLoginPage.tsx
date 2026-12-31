import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';

export function AdminLoginPage() {
  const navigate = useNavigate();
  const {
    firebaseUser,
    profile,
    loading,
    error,
    isOwner,
    signIn,
    signOut,
    clearError,
  } = useAuth();

  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && isOwner) {
      navigate('/admin/dashboard', { replace: true });
    }
  }, [loading, isOwner, navigate]);

  const handleGoogleLogin = async () => {
    clearError();
    setBusy(true);
    try {
      await signIn();
    } catch {
      // Displayed via AuthContext error state
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas flex flex-col justify-center items-center px-5 py-12">
      <div className="w-full max-w-md bg-surface border border-hairline rounded-lg p-7 sm:p-9">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink mb-6 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Hill Nest Resort</span>
        </Link>

        <div className="mb-6">
          <p className="font-display text-3xl font-semibold text-ink">Hill Nest Resort</p>
          <h1 className="mt-1 text-base font-medium text-ink-muted">
            Owner Administration Login
          </h1>
        </div>

        {loading ? (
          <div className="py-10 flex flex-col items-center gap-3 text-ink-muted">
            <Loader2 className="w-5 h-5 animate-spin text-pine" />
            <p className="text-sm">Checking session...</p>
          </div>
        ) : firebaseUser && !isOwner ? (
          <div className="space-y-5">
            <div className="p-4 rounded-md bg-red-50 border border-red-200 text-sm text-red-900 space-y-1">
              <p className="font-semibold">Access Restricted</p>
              <p className="text-xs leading-relaxed">
                The account <span className="font-medium">{profile?.email ?? firebaseUser.email}</span> does not have resort owner permissions.
              </p>
            </div>
            <button
              type="button"
              onClick={signOut}
              className="w-full h-11 flex items-center justify-center gap-2 rounded-md text-sm font-medium text-ink bg-surface border border-hairline hover:bg-surface-muted"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            <p className="text-sm text-ink-muted leading-relaxed">
              Sign in with your verified resort owner Google account to manage bookings, review guest ID proofs, and update room availability.
            </p>

            {error && (
              <div role="alert" className="p-3.5 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">
                {error}
              </div>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={handleGoogleLogin}
              className="w-full h-11 flex items-center justify-center gap-2 rounded-md text-sm font-medium text-white bg-pine hover:bg-pine-dark disabled:opacity-60 transition-colors"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              <span>Sign in with Google</span>
            </button>

            <div className="pt-4 border-t border-hairline flex items-start gap-2.5 text-xs text-ink-muted">
              <ShieldCheck className="w-4 h-4 text-pine shrink-0 mt-0.5" />
              <p>
                Guest records and identity documents are strictly protected and accessible only to verified resort owners.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
