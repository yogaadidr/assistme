import { Badge, Button } from '@idds/react';
import { type FormEvent, useState } from 'react';
import { type RouteObject, useLoaderData, useRevalidator } from 'react-router';
import { displayName, type Invitation, type User } from '../../shared/types';
import { api } from '../api';
import { ErrorNote, Page, Select, TextInput } from '../ui';
import { useSubmit } from '../useSubmit';
import { useSession } from './session';

const load = async () => {
  const [users, invitations] = await Promise.all([
    api<User[]>('GET', '/admin/users'),
    api<Invitation[]>('GET', '/admin/invitations'),
  ]);
  return { users, invitations };
};

export const usersRoute: RouteObject = { path: 'users', loader: load, element: <Users /> };

const day = new Intl.DateTimeFormat('en', { dateStyle: 'medium' });

function Users() {
  const { users, invitations } = useLoaderData<typeof load>();
  return (
    <Page title="User management">
      <Invite />
      <section aria-labelledby="open-invitations" className="mb-8">
        <h2 id="open-invitations" className="mb-2 text-lg font-semibold">
          Open invitations
        </h2>
        {invitations.length === 0 && <p className="text-content-secondary">There are no open invitations.</p>}
        <ul className="divide-y divide-stroke-primary">
          {invitations.map((invitation) => (
            <InvitationRow key={invitation.email} {...invitation} />
          ))}
        </ul>
      </section>
      <section aria-labelledby="users">
        <h2 id="users" className="mb-2 text-lg font-semibold">
          Users
        </h2>
        <ul className="divide-y divide-stroke-primary">
          {users.map((user) => (
            <UserRow key={user.uid} user={user} />
          ))}
        </ul>
      </section>
    </Page>
  );
}

function Invite() {
  const [email, setEmail] = useState('');
  const [invited, setInvited] = useState('');
  const { busy, error, submit } = useSubmit();
  const { revalidate } = useRevalidator();

  async function invite(event: FormEvent) {
    event.preventDefault();
    setInvited('');
    if (await submit(() => api('POST', '/admin/invitations', { email }))) {
      setInvited(email);
      setEmail('');
      await revalidate();
    }
  }

  return (
    <form onSubmit={(event) => void invite(event)} noValidate className="mb-8 max-w-xl">
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <TextInput id="invite-email" label="Invite by email address" type="email" value={email} onChange={setEmail} />
        </div>
        <Button type="submit" disabled={busy}>
          Invite
        </Button>
      </div>
      <div className="mt-2" role="status">
        {invited && (
          <p className="text-sm">
            {invited} can now sign in. The app sends no email, so please pass on this address: {location.origin}
          </p>
        )}
      </div>
      {error && <ErrorNote>{error.fields.email ?? error.message}</ErrorNote>}
    </form>
  );
}

function InvitationRow({ email, createdAt }: Invitation) {
  const { busy, error, submit } = useSubmit();
  const { revalidate } = useRevalidator();
  const cancel = () =>
    submit(async () => {
      await api('DELETE', `/admin/invitations/${encodeURIComponent(email)}`);
      await revalidate();
    });
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="wrap-anywhere">{email}</p>
          <p className="text-sm text-content-secondary">Invited {day.format(createdAt)}</p>
        </div>
        <Button
          hierarchy="secondary"
          size="sm"
          disabled={busy}
          aria-label={`Cancel invitation for ${email}`}
          onClick={() => void cancel()}
        >
          Cancel invitation
        </Button>
      </div>
      {error && <ErrorNote>{error.message}</ErrorNote>}
    </li>
  );
}

function UserRow({ user }: { user: User }) {
  const { user: me, refresh } = useSession();
  const { busy, error, submit } = useSubmit();
  const { revalidate } = useRevalidator();
  const name = displayName(user);
  const active = user.status === 'active';

  const change = (patch: Partial<Pick<User, 'role' | 'status'>>) =>
    submit(async () => {
      await api('PATCH', `/admin/users/${user.uid}`, patch);
      if (user.uid === me.uid) await refresh();
      await revalidate();
    });

  return (
    <li className="py-3" aria-label={name}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 font-medium wrap-anywhere">
            {name}
            <Badge variant="neutral">{active ? 'Active' : 'Inactive'}</Badge>
          </p>
          <p className="text-sm wrap-anywhere text-content-secondary">{user.email}</p>
        </div>
        <div className="flex items-center gap-2">
          <Select
            label={`Role of ${name}`}
            value={user.role}
            disabled={busy}
            onChange={(event) => void change({ role: event.target.value as User['role'] })}
          >
            <option value="member">Member</option>
            <option value="admin">Admin</option>
          </Select>
          <Button
            hierarchy="secondary"
            size="sm"
            disabled={busy}
            aria-label={`${active ? 'Deactivate' : 'Reactivate'} ${name}`}
            onClick={() => void change({ status: active ? 'inactive' : 'active' })}
          >
            {active ? 'Deactivate' : 'Reactivate'}
          </Button>
        </div>
      </div>
      {error && (
        <div className="mt-2">
          <ErrorNote>{error.message}</ErrorNote>
        </div>
      )}
    </li>
  );
}
