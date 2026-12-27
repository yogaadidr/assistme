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
}: {
  items: ItemSummary[];
  path: string;
  /** Explains the tool to someone without items of their own. */
  empty: ReactNode;
  note?: (item: ItemSummary) => string;
}) {
  const own = items.filter((item) => item.level === 'owner');
  const shared = items.filter((item) => item.level !== 'owner');
  return (
    <>
      <Group title="Mine">
        {own.length === 0 && <div className="text-content-secondary">{empty}</div>}
        {own.map((item) => (
          <Row key={item.id} item={item} path={path} detail={note?.(item)} />
        ))}
      </Group>
      <Group title="Shared with me">
        {shared.length === 0 && (
          <p className="text-content-secondary">Nothing yet. Items that colleagues share with you appear here.</p>
        )}
        {shared.map((item) => (
          <Row
            key={item.id}
            item={item}
            path={path}
            detail={`Shared by ${displayName(item.owner)} · You ${levels[item.level]}`}
          />
        ))}
      </Group>
    </>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="mb-8">
      <h2 className="mb-2 text-lg font-semibold">{title}</h2>
      <div className="flex flex-col gap-2">{children}</div>
    </section>
  );
}

function Row({ item, path, detail }: { item: ItemSummary; path: string; detail?: string }) {
  return (
    <Link
      to={`/${path}/${item.id}`}
      className="block rounded-lg border border-stroke-primary px-4 py-3 hover:bg-background-secondary"
    >
      <span className="block font-medium wrap-anywhere">{item.title}</span>
      {detail && <span className="text-sm wrap-anywhere text-content-secondary">{detail}</span>}
    </Link>
  );
}
