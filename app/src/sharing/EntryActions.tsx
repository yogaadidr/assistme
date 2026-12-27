import { Button } from '@idds/react';
import { useState } from 'react';
import { useRevalidator } from 'react-router';
import { api } from '../api';
import { ConfirmDialog } from '../ui';
import { useSubmit } from '../useSubmit';

/** Editing and deleting one entry. */
export function EntryActions({
  address,
  title,
  noun,
  onEdit,
}: {
  address: string;
  title: string;
  noun: string;
  onEdit: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const { busy, error, setError, submit } = useSubmit();
  const { revalidate } = useRevalidator();

  const remove = () =>
    submit(async () => {
      await api('DELETE', address);
      await revalidate();
    });
  const close = () => {
    setAsking(false);
    // After a refusal, what is on screen is out of date.
    if (error) void revalidate();
    setError(undefined);
  };

  return (
    <span className="flex shrink-0 gap-2">
      <Button hierarchy="secondary" size="sm" aria-label={`Edit ${title}`} onClick={onEdit}>
        Edit
      </Button>
      <Button hierarchy="secondary" size="sm" aria-label={`Delete ${title}`} onClick={() => setAsking(true)}>
        Delete
      </Button>
      {asking && (
        <ConfirmDialog
          title={`Delete this ${noun}?`}
          confirm="Delete for good"
          busy={busy}
          error={error?.message}
          onConfirm={() => void remove()}
          onCancel={close}
        >
          "{title}" will be deleted and cannot be recovered.
        </ConfirmDialog>
      )}
    </span>
  );
}
