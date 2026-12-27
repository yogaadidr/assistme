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
  form,
  children,
}: {
  item: Container<E>;
  place: ItemPlace;
  entryNoun: string;
  /** The form that adds an entry. */
  form: (onClose: () => void) => ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState<'add' | 'rename'>();
  const count = item.entries.length;
  const close = () => setOpen(undefined);
  const editable = item.level !== 'view';
  return (
    <Page
      title={item.title}
      actions={
        <>
          {editable && (
            <Button hierarchy="secondary" onClick={() => setOpen('rename')}>
              Rename
            </Button>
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
      {editable && (
        <div className="mb-6">
          {open === 'add' ? form(close) : <Button onClick={() => setOpen('add')}>Add {entryNoun}</Button>}
        </div>
      )}
      {count === 0 && <p className="text-content-secondary">There are no {entryNoun}s here yet.</p>}
      {children}
      {open === 'rename' && <NameDialog place={place} item={item} onClose={close} />}
    </Page>
  );
}
