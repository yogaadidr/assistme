import { Link } from 'react-router';
import { displayName } from '../../shared/types';
import { IconTile } from '../colors';
import { tools } from '../tools/registry';
import { Page } from '../ui';
import { useSession } from './session';

export function Home() {
  const { user } = useSession();
  return (
    <Page title="Home">
      <p className="mb-6 text-content-secondary">Hello, {displayName(user)}. What would you like to open?</p>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tools.map(({ path, name, description, icon, color }) => (
          <li key={path}>
            <Link
              to={`/${path}`}
              className="flex h-full items-start gap-3 rounded-lg border border-stroke-primary p-4 hover:bg-background-secondary"
            >
              <IconTile icon={icon} color={color} />
              <span>
                <span className="block font-semibold">{name}</span>
                <span className="text-sm text-content-secondary">{description}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Page>
  );
}
