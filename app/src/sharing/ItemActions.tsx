import { Button } from '@idds/react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { displayName, type Item } from '../../shared/types';
import { api } from '../api';
import { useSession } from '../shell/session';
import { ConfirmDialog } from '../ui';
import { useSubmit } from '../useSubmit';
import { ShareDialog } from './ShareDialog';

/** Where a kind of item lives in the API and in the app, and what to call it. */
export interface ItemPlace {
  api: string;
  tool: string;
  noun: string;
}

/** Sharing and deleting for the owner; giving up access for everyone else. */
export function ItemActions({ item, place, contents = '' }: { item: Item; place: ItemPlace; contents?: string }) {
  const [open, setOpen] = useState<'share' | 'remove'>();
  const { user } = useSession();
  const { busy, error, setError, submit } = useSubmit();
  const navigate = useNavigate();
  const owned = item.level === 'owner';
  const address = `${place.api}/${item.id}`;

  const close = () => {
    setOpen(undefined);
    setError(undefined);
  };
  const remove = async () => {
    if (await submit(() => api('DELETE', owned ? address : `${address}/access/${user.uid}`))) {
      await navigate(`/${place.tool}`, { replace: true });
    }
  };

  return (
    <>
      {owned && (
        <Button hierarchy="secondary" onClick={() => setOpen('share')}>
          Share
        </Button>
      )}
      <Button hierarchy="secondary" onClick={() => setOpen('remove')}>
        {owned ? `Delete ${place.noun}` : 'Give up access'}
      </Button>
      {open === 'share' && <ShareDialog item={item} address={address} noun={place.noun} onClose={close} />}
      {open === 'remove' && (
        <ConfirmDialog
          title={owned ? `Delete this ${place.noun}?` : 'Give up access?'}
          confirm={owned ? 'Delete for good' : 'Give up access'}
          busy={busy}
          error={error?.message}
          onConfirm={() => void remove()}
          onCancel={close}
        >
          {owned
            ? `"${item.title}"${contents} will be deleted and cannot be recovered. ${losing(item.people.length)}`
            : `"${item.title}" will leave your list. Only ${displayName(item.owner)} can share it with you again.`}
        </ConfirmDialog>
      )}
    </>
  );
}

const losing = (people: number) =>
  people === 0
    ? 'It is not shared with anyone.'
    : `${people} ${people === 1 ? 'person' : 'people'} will lose access.`;
