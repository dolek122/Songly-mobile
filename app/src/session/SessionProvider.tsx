import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { api } from '../api/client';
import { onSessionChangedInOtherTab } from '../api/tokenStorage';
import { hasErrorCode, SessionExpiredError } from '../api/errors';
import { forgetPushDevice } from '../features/push';
import { feedCache, onboardingStore } from './storage';

type Status = 'loading' | 'signedOut' | 'signedIn';

/** Co pokazać zalogowanemu: null = jeszcze sprawdzamy. */
type Gate = { suspended: boolean | null; onboarding: boolean; isAdmin: boolean };

type Session = {
  status: Status;
  gate: Gate;
  /** Komunikat nad formularzem logowania (np. po zmianie hasła). */
  notice: string | null;
  setNotice: (notice: string | null) => void;
  signedIn: () => void;
  signOut: (notice?: string | null) => Promise<void>;
  /** Konto skończyło się po stronie serwera (usunięcie, zmiana hasła) — bez wywołania /logout. */
  ended: (notice?: string | null) => void;
  recheckSuspension: () => void;
  liftedSuspension: () => void;
  finishOnboarding: () => void;
};

const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession poza SessionProvider');
  return session;
}

const SESSION_EXPIRED = 'Sesja wygasła. Zaloguj się ponownie.';

async function needsGenreOnboarding(): Promise<boolean> {
  const userId = await api.currentUserId();
  if (await onboardingStore.isDone(userId)) return false;
  const hasGenres = (await api.myFavoriteGenres()).length > 0;
  if (hasGenres) await onboardingStore.markDone(userId);
  return !hasGenres;
}

/** Zawieszenie konta wykryte przez dowolne zapytanie — obsługę podpina SessionProvider. */
const accountSuspended = { handler: () => {} };

const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error) => {
      // Zawieszenie konta w trakcie sesji — tak jak FeedScreen.onAccountSuspended.
      if (hasErrorCode(error, 'ACCOUNT_SUSPENDED')) accountSuspended.handler();
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (count, error) =>
        !(error instanceof SessionExpiredError) && !(error as { status?: number }).status && count < 2,
    },
    mutations: { retry: false },
  },
});

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [notice, setNotice] = useState<string | null>(null);
  const [gate, setGate] = useState<Gate>({ suspended: null, onboarding: false, isAdmin: false });
  const statusRef = useRef(status);
  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const recheckRef = useRef<() => void>(() => undefined);

  const toSignedOut = useCallback(
    (message: string | null) => {
      queryClient.clear();
      void feedCache.clear();
      void forgetPushDevice();
      setGate({ suspended: null, onboarding: false, isAdmin: false });
      setNotice(message);
      setStatus('signedOut');
    },
    [],
  );

  const resolveGate = useCallback(async () => {
    setGate((g) => ({ ...g, suspended: null }));
    let suspended = false;
    try {
      suspended = (await api.mySuspension()).suspended;
    } catch (e) {
      if (e instanceof SessionExpiredError) return;
    }
    let onboarding = false;
    if (!suspended) {
      onboarding = await needsGenreOnboarding().catch(() => false);
    }
    const isAdmin = suspended ? false : await api.isCurrentUserAdmin().catch(() => false);
    if (statusRef.current === 'signedIn') setGate({ suspended, onboarding, isAdmin });
  }, []);

  useEffect(() => {
    const recheck = () => {
      if (statusRef.current === 'signedIn') void resolveGate();
    };
    recheckRef.current = recheck;
    accountSuspended.handler = recheck;
  }, [resolveGate]);

  useEffect(() => {
    let active = true;
    void api.isLoggedIn().then((loggedIn) => {
      if (!active) return;
      if (loggedIn) {
        setStatus('signedIn');
      } else {
        void feedCache.clear();
        setStatus('signedOut');
      }
    });
    const unsubscribe = api.http.onSessionExpired(() => {
      if (statusRef.current === 'signedIn') toSignedOut(SESSION_EXPIRED);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [toSignedOut]);

  useEffect(() => onSessionChangedInOtherTab(() => window.location.reload()), []);

  useEffect(() => {
    if (status === 'signedIn') queueMicrotask(() => void resolveGate());
  }, [status, resolveGate]);

  const session = useMemo<Session>(
    () => ({
      status,
      gate,
      notice,
      setNotice,
      signedIn: () => {
        queryClient.clear();
        setNotice(null);
        setStatus('signedIn');
      },
      signOut: async (message = null) => {
        await api.logout();
        toSignedOut(message);
      },
      ended: (message = null) => toSignedOut(message),
      recheckSuspension: () => recheckRef.current(),
      liftedSuspension: () => {
        void queryClient.invalidateQueries();
        recheckRef.current();
      },
      finishOnboarding: () => setGate((g) => ({ ...g, onboarding: false })),
    }),
    [status, gate, notice, toSignedOut],
  );

  return (
    <SessionContext.Provider value={session}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </SessionContext.Provider>
  );
}
