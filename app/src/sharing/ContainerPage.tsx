import { Button } from '@idds/react';
import { type ReactNode, useState } from 'react';
import { type Container, displayName, type Entry } from '../../shared/types';
import { Page } from '../ui';
import { ItemActions, type ItemPlace } from './ItemActions';
import { NameDialog } from './NameDialog';

/** The screen of a todo board or bookmark folder. */
export function ContainerPage<E extends Entry>({
  item,
  place,
  entryNoun,
  actions,
  children,
}: {
  item: Container<E>;
  place: ItemPlace;
  entryNoun: string;
  /** More buttons for someone who can edit. */
  actions?: ReactNode;
  children: ReactNode;
}) {
  const [renaming, setRenaming] = useState(false);
  const count = item.entries.length;
  const editable = item.level !== 'view';
  return (
    <Page
      title={item.title}
      actions={
        <>
          {editable && (
            <>
              {actions}
              <Button hierarchy="secondary" onClick={() => setRenaming(true)}>
                Rename
              </Button>
            </>
          )}
          <ItemActions
            item={item}
            place={place}
            contents={count > 0 ? ` and its ${count} ${entryNoun}${count === 1 ? '' : 's'}` : ''}
          />
        </>
      }
    >
      {item.level !== 'owner' && (
        <p className="mb-4 text-sm text-content-secondary">Shared by {displayName(item.owner)}</p>
      )}
      {count === 0 && <p className="text-content-secondary">There are no {entryNoun}s here yet.</p>}
      {children}
      {renaming && <NameDialog place={place} item={item} onClose={() => setRenaming(false)} />}
    </Page>
  );
}
