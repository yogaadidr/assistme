import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { displayName, type ItemSummary } from '../../shared/types';

const levels = { view: 'can view', edit: 'can edit', owner: '' };

export const sharedBy = (item: ItemSummary) => `Shared by ${displayName(item.owner)} · You ${levels[item.level]}`;

/** Lays cards out side by side, as many as fit. */
export const cardGrid = 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-4';

/** A tool's items: the user's own first, then those shared with them. */
export function ItemList({
  items,
  path,
  empty,
  icon,
  cards = false,
}: {
  items: ItemSummary[];
  path: string;
  /** Explains the tool to someone without items of their own. */
  empty: ReactNode;
  icon?: (item: ItemSummary) => ReactNode;
  /** Side by side instead of below each other. */
  cards?: boolean;
}) {
  const card = (item: ItemSummary, detail?: string) => (
    <ItemCard key={item.id} to={`/${path}/${item.id}`} title={item.title} detail={detail} icon={icon?.(item)} />
  );
  return (
    <>
      <ItemGroup title="Mine" cards={cards} empty={empty}>
        {items.filter((item) => item.level === 'owner').map((item) => card(item))}
      </ItemGroup>
      <SharedGroup cards={cards}>
        {items.filter((item) => item.level !== 'owner').map((item) => card(item, sharedBy(item)))}
      </SharedGroup>
    </>
  );
}

export function SharedGroup({ cards, children }: { cards: boolean; children: ReactNode[] }) {
  return (
    <ItemGroup
      title="Shared with me"
      cards={cards}
      empty={<p>Nothing yet. Items that colleagues share with you appear here.</p>}
    >
      {children}
    </ItemGroup>
  );
}

export function ItemGroup({
  title,
  cards,
  empty,
  children,
}: {
  title: string;
  cards: boolean;
  /** Stands in for missing items. */
  empty?: ReactNode;
  children: ReactNode[];
}) {
  return (
    <section aria-label={title} className="mb-8">
      <h2 className="mb-2 text-lg font-semibold wrap-anywhere">{title}</h2>
      {children.length === 0 ? (
        <div className="text-content-secondary">{empty}</div>
      ) : (
        <div className={cards ? cardGrid : 'flex flex-col gap-2'}>{children}</div>
      )}
    </section>
  );
}

export function ItemCard({
  to,
  title,
  detail,
  cover,
  icon,
}: {
  to: string;
  title: string;
  detail?: ReactNode;
  cover?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <Link
      to={to}
      className="block h-full overflow-hidden rounded-lg border border-stroke-primary hover:bg-background-secondary"
    >
      {cover}
      <span className="flex items-center gap-3 px-4 py-3">
        {icon}
        <span className="min-w-0">
          <span className="block font-medium wrap-anywhere">{title}</span>
          {detail && <span className="block text-sm wrap-anywhere text-content-secondary">{detail}</span>}
        </span>
      </span>
    </Link>
  );
}
