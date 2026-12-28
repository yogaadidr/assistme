import { Avatar, Button, Checkbox } from '@idds/react';
import { IconHome, IconUsers } from '@tabler/icons-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigation } from 'react-router';
import { displayName } from '../../shared/types';
import { shades } from '../colors';
import { type Tool, tools } from '../tools/registry';
import { ConfirmDialog } from '../ui';
import { leaveWarning, unsaved } from '../unsaved';
import { useSession } from './session';
import { chooseTheme, currentTheme } from './theme';

const links: Pick<Tool, 'path' | 'name' | 'icon' | 'color'>[] = [
  { path: '', name: 'Home', icon: IconHome, color: 'blue' },
  ...tools,
];

export function Shell() {
  const { refresh } = useSession();
  const { pathname } = useLocation();
  const loading = useNavigation().state === 'loading';
  const main = useRef<HTMLElement>(null);
  const firstScreen = useRef(true);

  useEffect(() => {
    if (firstScreen.current) {
      firstScreen.current = false;
      return;
    }
    // Each new screen picks up a changed role or a deactivated account.
    refresh().catch(() => {});
    main.current?.focus();
  }, [pathname, refresh]);

  return (
    <div className="flex min-h-dvh flex-col bg-background-primary text-content-primary">
      <a href="#main" className="sr-only focus:not-sr-only focus:p-2">
        Skip to content
      </a>
      <header className="sticky top-0 z-10 flex h-14 items-center gap-4 border-b border-stroke-primary bg-background-primary px-4">
        <Link to="/" className="font-semibold">
          Assistant
        </Link>
        <nav
          aria-label="Tools"
          className="fixed inset-x-0 bottom-0 z-10 flex border-t border-stroke-primary bg-background-primary md:static md:gap-1 md:border-0"
        >
          {links.map(({ path, name, icon: Icon, color }) => (
            <NavLink
              key={path}
              to={`/${path}`}
              end={path === ''}
              className="flex min-h-14 flex-1 flex-col items-center justify-center gap-1 px-3 text-xs text-content-secondary aria-[current=page]:font-semibold aria-[current=page]:text-content-primary aria-[current=page]:underline md:min-h-10 md:flex-row md:text-sm"
            >
              <Icon size={20} color={shades[color]} aria-hidden />
              {name}
            </NavLink>
          ))}
        </nav>
        <Account />
      </header>
      <main
        id="main"
        ref={main}
        tabIndex={-1}
        aria-busy={loading}
        className={`mx-auto w-full max-w-7xl flex-1 scroll-mt-14 p-4 pb-24 outline-none md:pb-8 ${loading ? 'opacity-60' : ''}`}
      >
        <Outlet />
      </main>
    </div>
  );
}

function Account() {
  const { user, signOut } = useSession();
  const [theme, setTheme] = useState(currentTheme);
  const [warning, setWarning] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();

  useEffect(() => menu.current?.hidePopover(), [pathname]);

  function leave() {
    if (!unsaved.current) return void signOut();
    // The menu would stay on top of the warning.
    menu.current?.hidePopover();
    setWarning(true);
  }

  return (
    <div className="ml-auto">
      <button type="button" popoverTarget="account" className="flex min-h-10 items-center gap-2 text-sm">
        <Avatar src={user.photoUrl || undefined} alt="" initials={initials(displayName(user))} size={32} />
        <span className="max-w-32 truncate sm:max-w-56">{displayName(user)}</span>
      </button>
      <div
        id="account"
        ref={menu}
        popover="auto"
        className="fixed inset-auto top-14 right-2 m-0 w-72 rounded-lg border border-stroke-primary bg-background-primary p-4 text-content-primary shadow-lg"
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm wrap-anywhere text-content-secondary">{user.email}</p>
          {user.role === 'admin' && (
            <Link to="/users" className="flex items-center gap-2 underline">
              <IconUsers size={20} color={shades.purple} aria-hidden /> User management
            </Link>
          )}
          <Checkbox
            label="Dark mode"
            checked={theme === 'dark'}
            onChange={(dark) => {
              const mode = dark ? 'dark' : 'light';
              chooseTheme(mode);
              setTheme(mode);
            }}
          />
          <Button hierarchy="secondary" onClick={leave}>
            Sign out
          </Button>
        </div>
      </div>
      {warning && (
        <ConfirmDialog {...leaveWarning} onCancel={() => setWarning(false)} onConfirm={() => void signOut()} />
      )}
    </div>
  );
}

const initials = (name: string) =>
  name
    .split(/[\s.@]+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
