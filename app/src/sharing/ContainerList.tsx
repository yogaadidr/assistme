import { Button } from '@idds/react';
import { type ReactNode, useState } from 'react';
import { useLoaderData } from 'react-router';
import type { Entry, ItemSummary } from '../../shared/types';
import { Page } from '../ui';
import type { ItemPlace } from './ItemActions';
import { ItemList } from './ItemList';
import { NameDialog } from './NameDialog';
import { SearchableItems } from './SearchableItems';

/** The first screen of a tool that keeps entries in lists or folders. */
export function ContainerList<E extends Entry>({
  title,
  place,
  show,
  icon,
  cards,
}: {
  title: string;
  place: ItemPlace;
  show: (entry: E) => ReactNode;
  icon?: (item: ItemSummary) => ReactNode;
  cards?: boolean;
}) {
  const [naming, setNaming] = useState(false);
  const items = useLoaderData<ItemSummary[]>().toSorted((a, b) => a.title.localeCompare(b.title, 'en'));
  return (
    <Page title={title} actions={<Button onClick={() => setNaming(true)}>New {place.noun}</Button>}>
      <SearchableItems place={place} show={show}>
        <ItemList
          items={items}
          path={place.tool}
          icon={icon}
          cards={cards}
          empty={
            <p>
              You have no {place.noun}s yet. Choose "New {place.noun}" to make your first one.
            </p>
          }
        />
      </SearchableItems>
      {naming && <NameDialog place={place} onClose={() => setNaming(false)} />}
    </Page>
  );
}
