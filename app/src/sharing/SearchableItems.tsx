import { Button } from '@idds/react';
import { type FormEvent, type ReactNode, useState } from 'react';
import { Link } from 'react-router';
import { displayName, type Entry, type ItemSummary, type Match } from '../../shared/types';
import { api } from '../api';
import { ErrorNote, TextInput } from '../ui';
import { useSubmit } from '../useSubmit';
import type { ItemPlace } from './ItemActions';
import { cardGrid } from './ItemList';

/** A search over everything the user can reach in a tool. Its results replace the tool's items. */
export function SearchableItems<E extends Entry>({
  place,
  show,
  card,
  hint,
  children,
}: {
  place: ItemPlace;
  /** What to show of an entry that was found. */
  show?: (entry: E) => ReactNode;
  /** Shows a found item as a card. For tools without entries. */
  card?: (item: ItemSummary) => ReactNode;
  /** What the search looks through. */
  hint?: string;
  children: ReactNode;
}) {
  const [text, setText] = useState('');
  const [results, setResults] = useState<{ search: string; matches: Match<E>[] }>();
  const { busy, error, setError, submit } = useSubmit();

  function clear() {
    setText('');
    setResults(undefined);
    setError(undefined);
  }

  function search(event: FormEvent) {
    event.preventDefault();
    const wanted = text.trim();
    if (!wanted) return clear();
    void submit(async () => {
      const headers = { 'X-Search': encodeURIComponent(wanted) };
      setResults({ search: wanted, matches: await api('GET', `${place.api}/search`, undefined, headers) });
    });
  }

  return (
    <>
      <form role="search" onSubmit={search} noValidate className="mb-6 max-w-xl">
        <div className={`flex flex-wrap gap-2 ${hint ? 'items-center' : 'items-end'}`}>
          <div className="min-w-48 flex-1">
            <TextInput id="search" label="Search" maxLength={200} helperText={hint} value={text} onChange={setText} />
          </div>
          <Button type="submit" disabled={busy}>
            Search
          </Button>
          {(results || error) && (
            <Button type="button" hierarchy="secondary" onClick={clear}>
              Clear
            </Button>
          )}
        </div>
      </form>
      {error && <ErrorNote>{error.fields.search ?? error.message}</ErrorNote>}
      <p role="status" className={results ? 'mb-2' : 'sr-only'}>
        {results &&
          (results.matches.length === 0
            ? `Nothing matches "${results.search}".`
            : `${results.matches.length} ${results.matches.length === 1 ? 'match' : 'matches'} for "${results.search}"`)}
      </p>
      {!results && children}
      {results && card && (
        <ul aria-label="Search results" className={cardGrid}>
          {results.matches.map(({ item }) => (
            <li key={item.id}>{card(item)}</li>
          ))}
        </ul>
      )}
      {results && !card && (
        <ul aria-label="Search results" className="flex flex-col gap-2">
          {results.matches.map(({ item, entry }) => (
            <li key={entry?.id ?? item.id} className="rounded-lg border border-stroke-primary px-4 py-3">
              {entry && <div className="wrap-anywhere">{show?.(entry)}</div>}
              <Link to={`/${place.tool}/${item.id}`} className="font-medium wrap-anywhere underline">
                {item.title}
              </Link>
              {item.level !== 'owner' && (
                <span className="block text-sm wrap-anywhere text-content-secondary">
                  Shared by {displayName(item.owner)}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
