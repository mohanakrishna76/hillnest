import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, logOut, signInWithGoogle } from '../lib/firebase.ts';
import { extractFirestoreErrorMessage, isAuthorizedAdmin } from '../lib/firestore-service.ts';
import type { OwnerProfileResponse } from '../lib/api-types.ts';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: OwnerProfileResponse['user'] | null;
  loading: boolean;
  error: string | null;
  isOwner: boolean;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<OwnerProfileResponse['user'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const buildProfile = useCallback(async (user: User | null) => {
    if (!user) {
      setProfile(null);
      return;
    }
    const admin = await isAuthorizedAdmin(user);
    setProfile({
      uid: user.uid,
      email: user.email ?? '',
      displayName: user.displayName ?? user.email ?? 'Resort Owner',
      role: admin ? 'owner' : 'guest',
    });
  }, []);

  const refreshProfile = useCallback(async () => {
    await buildProfile(auth.currentUser);
  }, [buildProfile]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      await buildProfile(user);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [buildProfile]);

  const signIn = useCallback(async () => {
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const message =
        err instanceof Error && err.message.includes('popup-closed-by-user')
          ? 'Sign-in window was closed before completing login.'
          : extractFirestoreErrorMessage(err, 'Could not complete sign-in. Please try again.');
      setError(message);
      throw err;
    }
  }, []);

  const signOut = useCallback(async () => {
    setError(null);
    if (auth.currentUser) {
      await logOut();
    }
    setProfile(null);
  }, []);

  const isOwner = Boolean(profile && profile.role === 'owner');

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        loading,
        error,
        isOwner,
        signIn,
        signOut,
        refreshProfile,
        clearError: () => setError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
