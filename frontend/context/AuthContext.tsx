"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  fetchAuthSession,
  fetchUserAttributes,
  getCurrentUser,
  signOut,
} from "aws-amplify/auth";
import type { Role } from "@/lib/types";
import {
  getAllowedUiRoles,
  getDashboardPathForGroups,
  getPrimaryGroup,
  mapCognitoGroupToUiRole,
  parseCognitoGroups,
  type CognitoGroup,
} from "@/lib/types/governance";

export interface AuthenticatedUser {
  userId: string;
  username: string;
  email: string;
  fullName: string;
}

interface AuthContextValue {
  user: AuthenticatedUser | null;
  groups: CognitoGroup[];
  primaryGroup: CognitoGroup | null;
  primaryRole: Role;
  allowedRoles: Role[];
  dashboardPath: string;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isLoading: boolean;
  /** Pass true to fetch new tokens, e.g. right after an admin grants a role. */
  refreshAuth: (forceRefresh?: boolean) => Promise<{
    user: AuthenticatedUser | null;
    groups: CognitoGroup[];
    dashboardPath: string;
  }>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface ResolvedAuthState {
  user: AuthenticatedUser | null;
  groups: CognitoGroup[];
  dashboardPath: string;
}

async function fetchResolvedAuthState(
  forceRefresh = false,
): Promise<ResolvedAuthState> {
  try {
    const currentUser = await getCurrentUser();
    const [session, attributes] = await Promise.all([
      fetchAuthSession({ forceRefresh }),
      fetchUserAttributes().catch(
        (): Partial<Record<string, string>> => ({}),
      ),
    ]);

    const accessPayload = session.tokens?.accessToken?.payload;
    const idPayload = session.tokens?.idToken?.payload;

    const rawGroups =
      accessPayload?.["cognito:groups"] ?? idPayload?.["cognito:groups"];
    const resolvedGroups = parseCognitoGroups(rawGroups);

    const email =
      attributes.email ||
      (typeof idPayload?.email === "string" ? idPayload.email : "") ||
      currentUser.signInDetails?.loginId ||
      "";

    const fullName =
      attributes.name ||
      (typeof idPayload?.name === "string" ? idPayload.name : "") ||
      (email ? email.split("@")[0] : currentUser.username);

    const authUser: AuthenticatedUser = {
      userId: currentUser.userId,
      username: currentUser.username,
      email,
      fullName,
    };

    return {
      user: authUser,
      groups: resolvedGroups,
      dashboardPath: getDashboardPathForGroups(resolvedGroups),
    };
  } catch {
    return {
      user: null,
      groups: [],
      dashboardPath: "/portal",
    };
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [groups, setGroups] = useState<CognitoGroup[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const refreshAuth = useCallback(async (forceRefresh = false) => {
    const state = await fetchResolvedAuthState(forceRefresh);
    setUser(state.user);
    setGroups(state.groups);
    setIsLoading(false);
    return state;
  }, []);

  useEffect(() => {
    let active = true;
    fetchResolvedAuthState().then((state) => {
      if (!active) return;
      setUser(state.user);
      setGroups(state.groups);
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const logout = useCallback(async () => {
    try {
      await signOut();
    } finally {
      setUser(null);
      setGroups([]);
    }
  }, []);

  const value = useMemo<AuthContextValue>(() => {
    const primaryGroup = getPrimaryGroup(groups);
    const primaryRole = mapCognitoGroupToUiRole(primaryGroup);
    const allowedRoles = getAllowedUiRoles(groups);
    const dashboardPath = getDashboardPathForGroups(groups);

    return {
      user,
      groups,
      primaryGroup,
      primaryRole,
      allowedRoles,
      dashboardPath,
      isAuthenticated: user !== null,
      isAdmin: groups.includes("ADMIN"),
      isLoading,
      refreshAuth,
      logout,
    };
  }, [user, groups, isLoading, refreshAuth, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
