import { auth } from './firebase';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Record<string, string> = {},
    readonly latest?: unknown,
  ) {
    super(message);
  }
}

const offline = () =>
  new ApiError(0, 'offline', 'The app could not be reached. Check your connection and try again.');
const signedOut = () => new ApiError(401, 'signed_out', 'Please sign in again.');

/** Set by the session, which owns what happens when access ends. */
export const session = {
  /** Resolves once the same person has signed in again. */
  renew: async (): Promise<void> => {
    throw signedOut();
  },
  /** The person may no longer use the app. */
  refused: (_message: string): void => {},
};

async function send(method: string, path: string, body: unknown, headers: Record<string, string>) {
  let token: string | undefined;
  try {
    token = await auth.currentUser?.getIdToken();
  } catch (error) {
    if ((error as { code?: string }).code === 'auth/network-request-failed') throw offline();
  }
  if (!token) throw signedOut();
  try {
    const response = await fetch(`/api${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    return { status: response.status, ok: response.ok, body: text ? JSON.parse(text) : undefined };
  } catch {
    throw offline();
  }
}

export async function api<T = void>(
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
): Promise<T> {
  const attempt = async () => {
    const reply = await send(method, path, body, headers);
    if (reply.ok) return reply.body as T;
    const { code, message, fields, latest } = reply.body ?? {};
    throw new ApiError(reply.status, code ?? 'internal', message ?? 'Something went wrong. Please try again.', fields, latest);
  };
  try {
    return await attempt();
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    if (error.status === 401) {
      await session.renew();
      return attempt();
    }
    if (error.code === 'inactive' || error.code === 'not_invited') session.refused(error.message);
    throw error;
  }
}
