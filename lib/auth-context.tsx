'use client';

import { markNewcomer } from "@/lib/interruptions";
import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { getOrCreateAnonId } from './anon-id';
import ApiClient, { PasswordlessResponse, User, UserProfile } from './api-client';
import { NormalizedUser, normalizeUser } from './user';

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  normalizedUser: NormalizedUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isOnboardingCompleted: boolean;
  login: (email: string, password: string) => Promise<void>;
  registerOpportunitySeeker: (email: string, password: string, firstName?: string, lastName?: string, dateOfBirth?: string) => Promise<void>;
  upgradeToProvider: (email: string, password: string) => Promise<{ user: any; needsApproval: boolean }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateProfile: (data: Partial<UserProfile>) => Promise<void>;
  updateUser: (data: Partial<User>) => Promise<void>;
  /** Google or one-time email code. Resolves with whether a new account was made. */
  signInWithGoogle: (credential: string) => Promise<{ isNewUser: boolean }>;
  signInWithCode: (email: string, code: string) => Promise<{ isNewUser: boolean }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * The signed-in person, remembered on this device so a page load does not wait on a
 * trip to the backend before showing their feed (members on "/" had a p75 LCP of
 * 6.3 s in Dec 2026, the "who am I" call being one of the waits). The snapshot is
 * shown at once and checked against the backend straight after; an expired or bad
 * session clears it and signs out as before. Only kept alongside a stored token.
 */
const SNAPSHOT_KEY = 'up-auth-snapshot';
const SNAPSHOT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export function readAuthSnapshot(now = Date.now()): { user: User; profile: UserProfile | null } | null {
  try {
    const raw = window.localStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return null;
    const snap = JSON.parse(raw);
    if (!snap?.user?._id || typeof snap.savedAt !== 'number' || now - snap.savedAt > SNAPSHOT_MAX_AGE_MS) return null;
    return { user: snap.user, profile: snap.profile ?? null };
  } catch {
    return null;
  }
}

/**
 * True while the stored access token has at least `marginMs` left. The snapshot is
 * only used then: the feed and other first calls read the token straight from
 * storage, and with an expired one they failed and the home feed came up empty
 * until a reload (10 Dec 2026). An expired token waits for the renewal as before.
 */
export function accessTokenFresh(token: string | null, now = Date.now(), marginMs = 60_000): boolean {
  if (!token) return false;
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof payload.exp === 'number' && payload.exp * 1000 - now > marginMs;
  } catch {
    return false;
  }
}

/** Who was signed in on this device last, known before the server answers. */
export function lastReaderId(): string | null {
  return readAuthSnapshot()?.user?._id ?? null;
}

function writeAuthSnapshot(user: User | null, profile: UserProfile | null) {
  try {
    if (user) window.localStorage.setItem(SNAPSHOT_KEY, JSON.stringify({ user, profile, savedAt: Date.now() }));
    else window.localStorage.removeItem(SNAPSHOT_KEY);
  } catch {
    // Storage full or blocked: the app just waits for the backend as before.
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [normalizedUser, setNormalizedUser] = useState<NormalizedUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const isAuthenticated = !!user;
  const isOnboardingCompleted = profile?.onboardingCompleted || profile?.completionPercentage === 100 || false;

  // Helper function to safely clear user state
  const clearUserState = () => {
    setUser(null);
    setProfile(null);
    setNormalizedUser(null);
  };

  const isAuthError = (error: any): boolean => {
    if (!error) return false;
    const msg = error.message?.toLowerCase() || '';
    return msg.includes('invalid token') || 
           msg.includes('token expired') || 
           msg.includes('unauthorized') || 
           msg.includes('authentication required');
  };

  // Initialize auth state on mount
  useEffect(() => {
    initializeAuth();
  }, []);

  // Keep the device snapshot in step with who is signed in (cleared on sign-out).
  useEffect(() => {
    if (isLoading) return;
    writeAuthSnapshot(user, profile);
  }, [user, profile, isLoading]);

  // Set up periodic token refresh
  useEffect(() => {
    if (!isAuthenticated) return;

    const refreshInterval = setInterval(async () => {
      try {
        if (ApiClient.isAuthenticated()) {
          await ApiClient.getCurrentUser(); // This will trigger token refresh if needed
        }
      } catch (error) {
        console.error('Token refresh failed:', error);
        // Only logout if it's a definitive auth error, not a network/server issue
        if (isAuthError(error)) {
          await logout();
        }
      }
    }, 60 * 60 * 1000); // Refresh every 60 minutes

    return () => clearInterval(refreshInterval);
  }, [isAuthenticated]);

  // Handle page visibility changes to refresh tokens when user returns
  useEffect(() => {
    const handleVisibilityChange = async () => {
      if (document.visibilityState === 'visible' && isAuthenticated) {
        try {
          if (ApiClient.isAuthenticated()) {
            await ApiClient.getCurrentUser(); // This will trigger token refresh if needed
          }
        } catch (error) {
          console.error('Token refresh on visibility change failed:', error);
          if (isAuthError(error)) {
            await logout();
          }
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [isAuthenticated]);

  const initializeAuth = async () => {
    try {
      if (ApiClient.isAuthenticated()) {
        // Show the remembered person now; the call below confirms or corrects it.
        const snap = accessTokenFresh(window.localStorage.getItem('accessToken')) ? readAuthSnapshot() : null;
        if (snap) {
          setUser(snap.user);
          setProfile(snap.profile);
          setNormalizedUser(normalizeUser(snap.user, snap.profile));
          setIsLoading(false);
        }
        // Renew the 1-hour access token before it runs out, from page load on.
        ApiClient.scheduleRefresh();
        const userData = await ApiClient.getCurrentUser();
        setUser(userData.user);
        // Sessions that began before visitor linking existed, and new browsers
        // a session was restored on: link once per visitor id.
        ApiClient.linkVisitor(getOrCreateAnonId());
        setProfile(userData.profile);
        setNormalizedUser(normalizeUser(userData.user, userData.profile));
      }
    } catch (error: any) {
      // Only log in development
      if (process.env.NODE_ENV === 'development') {
        console.warn('Auth initialization failed:', error);
      }
      
      // Handle rate limiting specifically
      if (error.message?.includes('Too many requests')) {
        // Don't clear tokens for rate limiting, just set loading to false
        setIsLoading(false);
        return;
      }
      
      // If it's a network error (backend down), don't clear tokens
      // User might still be logged in, just backend is unavailable
      if (error.message?.includes('Failed to fetch') || error.message?.includes('ERR_CONNECTION_REFUSED')) {
        // Backend is down - keep user state but mark as offline
        setIsLoading(false);
        return;
      }
      
      // Only clear tokens for actual auth errors (invalid token, etc.)
      // Don't try to logout if backend is down (will cause another error)
      if (isAuthError(error)) {
        clearUserState();
        try {
          await ApiClient.logout();
        } catch (logoutError) {
          // Ignore logout errors (backend might be down)
        }
      }
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (email: string, password: string) => {
    try {
      setIsLoading(true);
      const response = await ApiClient.login(email, password);
      setUser(response.user);
      
      // Try to get user profile
      try {
        const userData = await ApiClient.getCurrentUser();
        setProfile(userData.profile);
        setNormalizedUser(normalizeUser(response.user, userData.profile));
      } catch (profileError) {
        console.warn('Could not fetch user profile:', profileError);
        setProfile(null);
        setNormalizedUser(normalizeUser(response.user, null));
        // Don't throw error for profile fetch failure, login was successful
      }
    } catch (error) {
      console.error('Login failed:', error);
      // Clear any partial state on login failure
      clearUserState();
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  // Shared tail of both passwordless routes: tokens are already stored by
  // ApiClient, so load the user and profile the same way login does.
  const finishPasswordless = async (request: () => Promise<PasswordlessResponse>) => {
    try {
      setIsLoading(true);
      const response = await request();
      setUser(response.user);
      try {
        const userData = await ApiClient.getCurrentUser();
        setProfile(userData.profile);
        setNormalizedUser(normalizeUser(response.user, userData.profile));
      } catch (profileError) {
        console.warn('Could not fetch user profile:', profileError);
        setProfile(null);
        setNormalizedUser(normalizeUser(response.user, null));
      }
      if (response.isNewUser) markNewcomer();
      return { isNewUser: response.isNewUser };
    } catch (error) {
      clearUserState();
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const signInWithGoogle = (credential: string) =>
    finishPasswordless(() => ApiClient.signInWithGoogle(credential));

  const signInWithCode = (email: string, code: string) =>
    finishPasswordless(() => ApiClient.verifySignInCode(email, code));

  const registerOpportunitySeeker = async (email: string, password: string, firstName?: string, lastName?: string, dateOfBirth?: string) => {
    try {
      setIsLoading(true);
      const response = await ApiClient.registerOpportunitySeeker(email, password, firstName, lastName, dateOfBirth);
      setUser(response.user);
      setProfile(null); // New user won't have profile yet
      markNewcomer();
      setNormalizedUser(normalizeUser(response.user, null));
    } catch (error) {
      console.error('Registration failed:', error);
      // Clear any partial state on registration failure
      clearUserState();
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const upgradeToProvider = async (email: string, password: string) => {
    try {
      setIsLoading(true);
      // Include user profile data to ensure data portability
      const userData = {
        firstName: user?.firstName,
        lastName: user?.lastName,
        dateOfBirth: user?.dateOfBirth
      };
      const response = await ApiClient.upgradeToProvider(email, password, userData);
      setUser(response.user);
      // Keep existing profile data
      setNormalizedUser(normalizeUser(response.user, profile));
      return response;
    } catch (error) {
      console.error('Role upgrade failed:', error);
      // Don't clear user data on upgrade failure, just throw error
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      await ApiClient.logout();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      clearUserState();
    }
  };

  const refreshUser = async () => {
    try {
      if (ApiClient.isAuthenticated()) {
        const userData = await ApiClient.getCurrentUser();
        setUser(userData.user);
        setProfile(userData.profile);
        setNormalizedUser(normalizeUser(userData.user, userData.profile));
      } else {
        // If not authenticated, clear user data
        clearUserState();
      }
    } catch (error) {
      console.error('Failed to refresh user data:', error);
      // Only logout if it's an auth error, to avoid logging out active users during backend blips
      if (isAuthError(error)) {
        await logout();
      }
    }
  };

  const updateProfile = async (data: Partial<UserProfile>) => {
    try {
      const updatedProfile = await ApiClient.updateUserProfile(data);
      setProfile(updatedProfile);
      setNormalizedUser(normalizeUser(user, updatedProfile));
    } catch (error) {
      console.error('Failed to update profile:', error);
      throw error;
    }
  };

  const updateUser = async (data: Partial<User>) => {
    try {
      console.log('Updating user with data:', data);
      console.log('Current user:', user);
      const updatedUser = await ApiClient.updateUser(data);
      console.log('Updated user response:', updatedUser);
      setUser(updatedUser);
      setNormalizedUser(normalizeUser(updatedUser, profile));
    } catch (error) {
      console.error('Failed to update user:', error);
      console.error('Error details:', error instanceof Error ? error.message : String(error));
      throw error;
    }
  };


  const value: AuthContextType = {
    user,
    profile,
    normalizedUser,
    isLoading,
    isAuthenticated,
    isOnboardingCompleted,
    login,
    registerOpportunitySeeker,
    upgradeToProvider,
    logout,
    refreshUser,
    updateProfile,
    updateUser,
    signInWithGoogle,
    signInWithCode,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

// Hook for protected routes
export function useRequireAuth() {
  const { isAuthenticated, isLoading } = useAuth();
  
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      // Redirect to login page
      window.location.href = '/login';
    }
  }, [isAuthenticated, isLoading]);

  return { isAuthenticated, isLoading };
}

