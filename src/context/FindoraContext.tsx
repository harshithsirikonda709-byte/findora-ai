import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  AIMatchRecord,
  AppRoute,
  AuthUser,
  DashboardCaseItem,
  ItemReport,
  NotificationAlert,
  UserProfileSettings,
} from '../types/findora';

const TOKEN_STORAGE_KEY = 'findora_auth_token_v1';

interface SubmitReportPayload {
  type: 'lost' | 'found';
  itemName: string;
  category: string;
  brand?: string;
  description: string;
  date: string;
  time: string;
  location: string;
  characteristics?: string;
  distinctiveAttributes?: string;
  custodyStatus?: string;
  contactPref: string;
  photos: string[];
}

interface VerificationAnswers {
  q1: string;
  q2: string;
  q3: string;
  q4: string;
}

interface FindoraContextValue {
  route: AppRoute;
  selectedMatchId: string;
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  authModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (input: {
    email: string;
    password: string;
    displayName: string;
    contactMode: string;
  }) => Promise<void>;
  loginDemo: () => Promise<void>;
  logout: () => void;

  matches: AIMatchRecord[];
  reports: ItemReport[];
  dashboardItems: DashboardCaseItem[];
  notifications: NotificationAlert[];
  profile: UserProfileSettings;

  isLoadingData: boolean;
  isProcessingAi: boolean;
  aiError: string | null;
  clearAiError: () => void;

  navigate: (to: AppRoute, matchId?: string) => void;
  selectMatch: (matchId: string) => void;
  refreshAll: (authToken?: string | null) => Promise<void>;
  uploadPhotos: (files: File[]) => Promise<string[]>;
  submitReport: (
    payload: SubmitReportPayload
  ) => Promise<{ matchId?: string; itemId?: string }>;
  deleteLostItem: (id: string) => Promise<void>;
  runAiRescan: () => Promise<void>;
  verifyOwnership: (
    matchId: string,
    answers: VerificationAnswers
  ) => Promise<{ verified: boolean; score: number; feedback: string }>;
  confirmHandover: (matchId: string) => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  updateProfile: (profile: UserProfileSettings) => Promise<void>;
}

const FindoraContext = createContext<FindoraContextValue | null>(null);

const ROUTE_TO_HASH: Record<AppRoute, string> = {
  landing: '#/',
  selection: '#/selection',
  'lost-report': '#/lost-item',
  'found-report': '#/found-item',
  'ai-matches': '#/ai-matches',
  'match-details': '#/match-details',
  verification: '#/verification',
  recovery: '#/recovery',
  dashboard: '#/dashboard',
  notifications: '#/notifications',
};

function parseRouteFromHash(): { route: AppRoute; matchId?: string } {
  const raw = window.location.hash || '#/';
  const [pathPart, queryPart] = raw.replace(/^#/, '').split('?');
  const params = new URLSearchParams(queryPart || '');
  const matchId = params.get('id') || undefined;

  switch (pathPart) {
    case '/selection':
      return { route: 'selection', matchId };
    case '/lost-item':
      return { route: 'lost-report', matchId };
    case '/found-item':
      return { route: 'found-report', matchId };
    case '/ai-matches':
      return { route: 'ai-matches', matchId };
    case '/match-details':
      return { route: 'match-details', matchId };
    case '/verification':
      return { route: 'verification', matchId };
    case '/recovery':
      return { route: 'recovery', matchId };
    case '/dashboard':
      return { route: 'dashboard', matchId };
    case '/notifications':
      return { route: 'notifications', matchId };
    default:
      return { route: 'landing', matchId };
  }
}

export const FindoraProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const initialParsed = parseRouteFromHash();
  const [route, setRoute] = useState<AppRoute>(initialParsed.route);
  const [selectedMatchId, setSelectedMatchId] = useState<string>(
    initialParsed.matchId || ''
  );

  const [token, setToken] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(TOKEN_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [matches, setMatches] = useState<AIMatchRecord[]>([]);
  const [reports, setReports] = useState<ItemReport[]>([]);
  const [dashboardItems, setDashboardItems] = useState<DashboardCaseItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationAlert[]>([]);
  const [profile, setProfile] = useState<UserProfileSettings>({
    displayName: 'Guest Investigator',
    contactMode: 'Encrypted In-App Relay',
  });

  const [isLoadingData, setIsLoadingData] = useState(false);
  const [isProcessingAi, setIsProcessingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const apiFetch = useCallback(
    async (url: string, init: RequestInit = {}, overrideToken?: string | null) => {
      const activeToken = overrideToken !== undefined ? overrideToken : token;
      const headers = new Headers(init.headers || {});
      if (activeToken) {
        headers.set('Authorization', `Bearer ${activeToken}`);
      }
      if (!(init.body instanceof FormData) && !headers.has('Content-Type') && init.body) {
        headers.set('Content-Type', 'application/json');
      }
      const res = await fetch(url, { ...init, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 401 && activeToken) {
          // Token expired or invalid
          setToken(null);
          setUser(null);
          try {
            window.localStorage.removeItem(TOKEN_STORAGE_KEY);
          } catch {
            // ignore
          }
        }
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      return data;
    },
    [token]
  );

  const refreshAll = useCallback(
    async (overrideToken?: string | null) => {
      const activeToken = overrideToken !== undefined ? overrideToken : token;
      setIsLoadingData(true);
      try {
        const matchesData = (await apiFetch(
          '/api/matches',
          {},
          activeToken
        )) as { matches: AIMatchRecord[] };
        setMatches(matchesData.matches || []);
        setSelectedMatchId((prev) => {
          if (prev && matchesData.matches?.some((m) => m.id === prev)) return prev;
          return matchesData.matches?.[0]?.id || '';
        });

        if (activeToken) {
          const [meData, dashData, notifData] = await Promise.all([
            apiFetch('/api/auth/me', {}, activeToken) as Promise<{ user: AuthUser }>,
            apiFetch('/api/dashboard', {}, activeToken) as Promise<{
              profile: UserProfileSettings;
              dashboardItems: DashboardCaseItem[];
              lostItems: ItemReport[];
              foundItems: ItemReport[];
            }>,
            apiFetch('/api/notifications', {}, activeToken) as Promise<{
              notifications: NotificationAlert[];
            }>,
          ]);

          setUser(meData.user);
          setProfile(dashData.profile);
          setDashboardItems(dashData.dashboardItems || []);
          setReports([
            ...(dashData.lostItems || []),
            ...(dashData.foundItems || []),
          ]);
          setNotifications(notifData.notifications || []);
        } else {
          setUser(null);
          setDashboardItems([]);
          setNotifications([]);
          setReports([]);
          setProfile({
            displayName: 'Guest Investigator',
            contactMode: 'Encrypted In-App Relay',
          });
        }
      } catch (err) {
        console.error('Failed to sync FINDORA state:', err);
      } finally {
        setIsLoadingData(false);
      }
    },
    [apiFetch, token]
  );

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseRouteFromHash();
      setRoute(parsed.route);
      if (parsed.matchId) {
        setSelectedMatchId(parsed.matchId);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const persistToken = (newToken: string | null) => {
    setToken(newToken);
    try {
      if (newToken) {
        window.localStorage.setItem(TOKEN_STORAGE_KEY, newToken);
      } else {
        window.localStorage.removeItem(TOKEN_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  };

  const login = async (email: string, password: string) => {
    const data = (await apiFetch(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      },
      null
    )) as { token: string; user: AuthUser };

    persistToken(data.token);
    setUser(data.user);
    setAuthModalOpen(false);
    await refreshAll(data.token);
  };

  const register = async (input: {
    email: string;
    password: string;
    displayName: string;
    contactMode: string;
  }) => {
    const data = (await apiFetch(
      '/api/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
      null
    )) as { token: string; user: AuthUser };

    persistToken(data.token);
    setUser(data.user);
    setAuthModalOpen(false);
    await refreshAll(data.token);
  };

  const loginDemo = async () => {
    await login('demo@findora.ai', 'DemoUser!2026');
  };

  const logout = () => {
    persistToken(null);
    setUser(null);
    setDashboardItems([]);
    setNotifications([]);
    setReports([]);
    refreshAll(null);
  };

  const openAuthModal = () => setAuthModalOpen(true);
  const closeAuthModal = () => setAuthModalOpen(false);

  const navigate = (to: AppRoute, matchId?: string) => {
    if (matchId) {
      setSelectedMatchId(matchId);
    }
    setRoute(to);
    const idParam = matchId ? `?id=${encodeURIComponent(matchId)}` : '';
    const nextHash = `${ROUTE_TO_HASH[to]}${idParam}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    window.scrollTo({ top: 0 });
  };

  const selectMatch = (matchId: string) => {
    setSelectedMatchId(matchId);
  };

  const clearAiError = () => setAiError(null);

  const uploadPhotos = async (files: File[]): Promise<string[]> => {
    if (!token) {
      // Convert to base64 data URLs temporarily until authenticated submit
      const urls = await Promise.all(
        files.map(
          (file) =>
            new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () =>
                resolve(typeof reader.result === 'string' ? reader.result : '');
              reader.onerror = () => reject(new Error('Failed to read image file.'));
              reader.readAsDataURL(file);
            })
        )
      );
      return urls.filter(Boolean);
    }

    const form = new FormData();
    files.forEach((f) => form.append('photos', f));
    const res = (await apiFetch('/api/uploads', {
      method: 'POST',
      body: form,
    })) as { images: Array<{ url: string }> };
    return (res.images || []).map((img) => img.url);
  };

  const submitReport = async (
    payload: SubmitReportPayload
  ): Promise<{ matchId?: string; itemId?: string }> => {
    if (!token) {
      setAuthModalOpen(true);
      throw new Error('Please sign in or register to submit a report.');
    }

    setIsProcessingAi(true);
    setAiError(null);

    try {
      const endpoint =
        payload.type === 'lost' ? '/api/lost-items' : '/api/found-items';
      const data = (await apiFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      })) as {
        item: { id: string };
        discovery?: { matches?: AIMatchRecord[] };
      };

      const topMatch = data.discovery?.matches?.[0];
      await refreshAll();
      if (topMatch) {
        setSelectedMatchId(topMatch.id);
      }
      return { matchId: topMatch?.id, itemId: data.item.id };
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to submit item report.';
      setAiError(msg);
      throw err;
    } finally {
      setIsProcessingAi(false);
    }
  };

  const deleteLostItem = async (id: string) => {
    if (!token) {
      setAuthModalOpen(true);
      return;
    }
    await apiFetch(`/api/lost-items/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    await refreshAll();
  };

  const runAiRescan = async () => {
    if (!token) {
      setAuthModalOpen(true);
      return;
    }
    setIsProcessingAi(true);
    setAiError(null);
    try {
      const data = (await apiFetch('/api/matches/discover', {
        method: 'POST',
        body: JSON.stringify({}),
      })) as { matches?: AIMatchRecord[] };

      await refreshAll();
      if (data.matches?.[0]) {
        setSelectedMatchId(data.matches[0].id);
      }
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'Unable to run match discovery.'
      );
    } finally {
      setIsProcessingAi(false);
    }
  };

  const verifyOwnership = async (
    matchId: string,
    answers: VerificationAnswers
  ): Promise<{ verified: boolean; score: number; feedback: string }> => {
    if (!token) {
      setAuthModalOpen(true);
      throw new Error('Please sign in to submit ownership verification.');
    }

    setIsProcessingAi(true);
    setAiError(null);

    try {
      const createRes = (await apiFetch('/api/verifications', {
        method: 'POST',
        body: JSON.stringify({ matchId }),
      })) as { verification: { id: string } };

      const submitRes = (await apiFetch(
        `/api/verifications/${encodeURIComponent(createRes.verification.id)}/submit`,
        {
          method: 'POST',
          body: JSON.stringify({ answers }),
        }
      )) as {
        verification: { verified: boolean; score: number; feedback: string };
      };

      await refreshAll();
      return submitRes.verification;
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Verification submission failed.';
      setAiError(msg);
      throw err;
    } finally {
      setIsProcessingAi(false);
    }
  };

  const confirmHandover = async (matchId: string) => {
    if (!token) {
      setAuthModalOpen(true);
      return;
    }

    const match = matches.find((m) => m.id === matchId);
    let recoveryId = match?.recoveryId;

    if (!recoveryId) {
      const created = (await apiFetch('/api/recoveries', {
        method: 'POST',
        body: JSON.stringify({ matchId }),
      })) as { recovery: { id: string } };
      recoveryId = created.recovery.id;
    }

    await apiFetch(`/api/recoveries/${encodeURIComponent(recoveryId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({
        status: 'RECOVERED',
        handoffCode: match?.handoffCode,
      }),
    });

    await refreshAll();
  };

  const markNotificationRead = async (id: string) => {
    if (!token) return;
    await apiFetch(`/api/notifications/${encodeURIComponent(id)}/read`, {
      method: 'PATCH',
    });
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, unread: false } : n))
    );
  };

  const markAllNotificationsRead = async () => {
    if (!token) return;
    await apiFetch('/api/notifications/read-all', { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  const updateProfile = async (nextProfile: UserProfileSettings) => {
    if (!token) {
      setAuthModalOpen(true);
      return;
    }
    const data = (await apiFetch('/api/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(nextProfile),
    })) as { user: AuthUser };

    setUser(data.user);
    setProfile({
      displayName: data.user.displayName,
      contactMode: data.user.contactMode,
      email: data.user.email,
      isDemo: data.user.isDemo,
    });
  };

  return (
    <FindoraContext.Provider
      value={{
        route,
        selectedMatchId,
        user,
        token,
        isAuthenticated: Boolean(token && user),
        authModalOpen,
        openAuthModal,
        closeAuthModal,
        login,
        register,
        loginDemo,
        logout,
        matches,
        reports,
        dashboardItems,
        notifications,
        profile,
        isLoadingData,
        isProcessingAi,
        aiError,
        clearAiError,
        navigate,
        selectMatch,
        refreshAll,
        uploadPhotos,
        submitReport,
        deleteLostItem,
        runAiRescan,
        verifyOwnership,
        confirmHandover,
        markNotificationRead,
        markAllNotificationsRead,
        updateProfile,
      }}
    >
      {children}
    </FindoraContext.Provider>
  );
};

export function useFindora(): FindoraContextValue {
  const ctx = useContext(FindoraContext);
  if (!ctx) {
    throw new Error('useFindora must be used within a FindoraProvider');
  }
  return ctx;
}
