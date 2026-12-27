import { Button, Modal } from '@idds/react';
import { onAuthStateChanged, signOut as signOutOfFirebase } from 'firebase/auth';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { User } from '../../shared/types';
import { ApiError, api, session } from '../api';
import { auth, signInWithGoogle } from '../firebase';
import { ErrorNote, Loading } from '../ui';
import { SignIn, signInProblem } from './SignIn';

type State =
  | { status: 'loading' }
  | { status: 'signedOut'; message?: string }
  | { status: 'failed'; message: string }
  | { status: 'ready'; user: User; expired: boolean };

interface Session {
  user: User;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession needs a signed-in user.');
  return value;
}

const signedOutKey = 'signed-out-at';

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const waiting = useRef<{ resolve: () => void; reject: (error: Error) => void }[]>([]);

  const settle = useCallback((error?: Error) => {
    for (const { resolve, reject } of waiting.current.splice(0)) error ? reject(error) : resolve();
  }, []);

  const leave = useCallback(
    async (message?: string) => {
      setState({ status: 'signedOut', message });
      settle(new ApiError(401, 'signed_out', 'You are signed out.'));
      await signOutOfFirebase(auth);
    },
    [settle],
  );

  const enter = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const user = await api<User>('POST', '/session');
      setState({ status: 'ready', user, expired: false });
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      if (error.status === 401) await leave();
      else if (error.status === 403) await leave(error.message);
      else setState({ status: 'failed', message: error.message });
    }
  }, [leave]);

  const refresh = useCallback(async () => {
    const user = await api<User>('GET', '/me');
    setState((current) => (current.status === 'ready' ? { ...current, user } : current));
  }, []);

  const signOut = useCallback(async () => {
    localStorage.setItem(signedOutKey, String(Date.now()));
    await leave();
  }, [leave]);

  const status = state.status;
  useEffect(() => {
    session.refused = (message) => void leave(message);
    session.renew = () => {
      if (status !== 'ready') return Promise.reject(new ApiError(401, 'signed_out', 'Please sign in again.'));
      setState((current) => (current.status === 'ready' ? { ...current, expired: true } : current));
      return new Promise((resolve, reject) => waiting.current.push({ resolve, reject }));
    };
  }, [leave, status]);

  const latest = useRef(state);
  latest.current = state;
  useEffect(
    () =>
      onAuthStateChanged(auth, (firebaseUser) => {
        const current = latest.current;
        if (firebaseUser) {
          if (current.status !== 'ready') void enter();
        } else if (current.status === 'ready') {
          // The session ended by itself, so keep what the person was typing on screen.
          setState({ ...current, expired: true });
        } else if (current.status === 'loading') {
          setState({ status: 'signedOut' });
        }
      }),
    [enter],
  );

  useEffect(() => {
    // Signing out in one tab clears the others too.
    const onStorage = (event: StorageEvent) => {
      if (event.key === signedOutKey) void leave();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [leave]);

  switch (state.status) {
    case 'loading':
      return <Loading />;
    case 'signedOut':
      return <SignIn message={state.message} />;
    case 'failed':
      return (
        <main className="mx-auto flex max-w-md flex-col gap-4 p-4 pt-16">
          <title>Assistant</title>
          <h1 className="text-2xl font-semibold text-content-primary">Assistant</h1>
          <ErrorNote>{state.message}</ErrorNote>
          <Button onClick={() => void enter()}>Try again</Button>
        </main>
      );
    case 'ready':
      return (
        <SessionContext value={{ user: state.user, refresh, signOut }}>
          {children}
          <Expired
            open={state.expired}
            user={state.user}
            onSignedIn={() => {
              setState({ ...state, expired: false });
              settle();
            }}
            onLeave={() => void signOut()}
          />
        </SessionContext>
      );
  }
}

function Expired(props: { open: boolean; user: User; onSignedIn: () => void; onLeave: () => void }) {
  const { open, user, onSignedIn, onLeave } = props;
  const [problem, setProblem] = useState<string>();

  async function signInAgain() {
    setProblem(undefined);
    try {
      const { user: google } = await signInWithGoogle();
      if (google.uid === user.uid) return onSignedIn();
      await signOutOfFirebase(auth);
      setProblem(`Please use ${user.email} to continue here.`);
    } catch (error) {
      setProblem(signInProblem(error));
    }
  }

  return (
    <Modal open={open} onClose={() => {}} title="Please sign in again" hideHeader closeOnBackdrop={false} size="sm">
      <div className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-content-primary">Please sign in again</h2>
        <p className="text-content-secondary">
          Your session has ended. Sign in as {user.email} to continue where you were. If you sign out instead, any
          unsaved text is lost.
        </p>
        {problem && <ErrorNote>{problem}</ErrorNote>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button hierarchy="secondary" onClick={onLeave}>
            Sign out
          </Button>
          <Button onClick={() => void signInAgain()}>Continue with Google</Button>
        </div>
      </div>
    </Modal>
  );
}
