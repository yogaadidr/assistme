import { Button } from '@idds/react';
import { IconBrandGoogle } from '@tabler/icons-react';
import { useState } from 'react';
import { signInWithGoogle } from '../firebase';
import { ErrorNote } from '../ui';

export function signInProblem(error: unknown): string | undefined {
  switch ((error as { code?: string }).code) {
    case 'auth/cancelled-popup-request':
      return undefined; // A second click replaced the first window.
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google window. Allow pop-ups for this site, then try again.';
    case 'auth/network-request-failed':
      return 'Google could not be reached. Check your connection and try again.';
    default:
      return 'Sign-in was not completed. Please try again.';
  }
}

export function SignIn({ message }: { message?: string }) {
  const [problem, setProblem] = useState(message);

  async function signIn() {
    setProblem(undefined);
    try {
      await signInWithGoogle();
    } catch (error) {
      setProblem(signInProblem(error));
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 p-4">
      <title>Sign in · Assistant</title>
      <h1 className="text-2xl font-semibold text-content-primary">Assistant</h1>
      <p className="text-content-secondary">Your todos, notes and bookmarks in one place. Access is by invitation.</p>
      {problem && <ErrorNote>{problem}</ErrorNote>}
      <Button size="lg" prefixIcon={<IconBrandGoogle size={20} aria-hidden />} onClick={() => void signIn()}>
        Sign in with Google
      </Button>
    </main>
  );
}
