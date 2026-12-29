"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: "HEAD" | "MEMBER";
  department: string;
  studentId: string;
  phone: string | null;
  yearOfStudy: string | null;
  bio: string | null;
  qrToken: string;
  qrUpdatedAt: string;
  lastLat: number | null;
  lastLng: number | null;
  lastDistanceM: number | null;
  lastSeenAt: string | null;
  isInsideZone: boolean;
  createdAt: string;
}

export interface PracticeAreaInfo {
  id: string;
  name: string;
  building: string;
  campus: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  autoLogoutEnabled: boolean;
  graceSeconds: number;
}

export interface ActiveSessionInfo {
  id: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string | null;
  status: string;
  notes: string | null;
  practiceArea: PracticeAreaInfo;
}

export interface CurrentAttendanceInfo {
  id: string;
  status: "CHECKED_IN" | "CHECKED_OUT" | "AUTO_LOGGED_OUT";
  checkInAt: string;
  checkInDistanceM: number;
  checkOutAt: string | null;
  checkOutDistanceM: number | null;
  checkOutReason: string | null;
  durationMins: number | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  activeArea: PracticeAreaInfo | null;
  activeSession: ActiveSessionInfo | null;
  currentAttendance: CurrentAttendanceInfo | null;
  loading: boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  activeArea: null,
  activeSession: null,
  currentAttendance: null,
  loading: true,
  refresh: async () => {},
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [activeArea, setActiveArea] = useState<PracticeAreaInfo | null>(null);
  const [activeSession, setActiveSession] = useState<ActiveSessionInfo | null>(
    null
  );
  const [currentAttendance, setCurrentAttendance] =
    useState<CurrentAttendanceInfo | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) {
        setUser(null);
        return;
      }
      const data = await res.json();
      setUser(data.user ?? null);
      setActiveArea(data.activeArea ?? null);
      setActiveSession(data.activeSession ?? null);
      setCurrentAttendance(data.currentAttendance ?? null);
    } catch {
      // ignore transient errors
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setCurrentAttendance(null);
    window.location.href = "/login";
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        activeArea,
        activeSession,
        currentAttendance,
        loading,
        refresh,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
