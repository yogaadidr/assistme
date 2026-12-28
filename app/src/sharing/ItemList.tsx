import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { displayName, type ItemSummary } from '../../shared/types';

const levels = { view: 'can view', edit: 'can edit', owner: '' };

/** A tool's items: the user's own first, then those shared with them. */
export function ItemList({
  items,
  path,
  empty,
  note,
  cover,
  icon,
}: {
  items: ItemSummary[];
  path: string;
  /** Explains the tool to someone without items of their own. */
  empty: ReactNode;
  note?: (item: ItemSummary) => string;
  /** The top of an item's card. With it, items are cards side by side instead of rows. */
  cover?: (item: ItemSummary) => ReactNode;
  icon?: (item: ItemSummary) => ReactNode;
}) {
  const own = items.filter((item) => item.level === 'owner');
  const shared = items.filter((item) => item.level !== 'owner');
  return (
    <>
      <Group title="Mine" cards={Boolean(cover)}>
        {own.length === 0 && <div className="col-span-full text-content-secondary">{empty}</div>}
        {own.map((item) => (
          <Row key={item.id} item={item} path={path} detail={note?.(item)} cover={cover?.(item)} icon={icon?.(item)} />
        ))}
      </Group>
      <Group title="Shared with me" cards={Boolean(cover)}>
        {shared.length === 0 && (
          <p className="col-span-full text-content-secondary">Nothing yet. Items that colleagues share with you appear here.</p>
        )}
        {shared.map((item) => (
          <Row
            key={item.id}
            item={item}
            path={path}
            detail={`Shared by ${displayName(item.owner)} · You ${levels[item.level]}`}
            cover={cover?.(item)}
            icon={icon?.(item)}
          />
        ))}
      </Group>
    </>
  );
}

function Group({ title, cards, children }: { title: string; cards: boolean; children: ReactNode }) {
  return (
    <section aria-label={title} className="mb-8">
      <h2 className="mb-2 text-lg font-semibold">{title}</h2>
      <div
        className={cards ? 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-4' : 'flex flex-col gap-2'}
      >
        {children}
      </div>
    </section>
  );
}

function Row({
  item,
  path,
  detail,
  cover,
  icon,
}: {
  item: ItemSummary;
  path: string;
  detail?: string;
  cover?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <Link
      to={`/${path}/${item.id}`}
      className="block overflow-hidden rounded-lg border border-stroke-primary hover:bg-background-secondary"
    >
      {cover}
      <span className="flex items-center gap-3 px-4 py-3">
        {icon}
        <span className="min-w-0">
          <span className="block font-medium wrap-anywhere">{item.title}</span>
          {detail && <span className="text-sm wrap-anywhere text-content-secondary">{detail}</span>}
        </span>
      </span>
    </Link>
  );
}
