import { Button } from '@idds/react';
import type { ApiError } from '../api';
import { ErrorNote } from '../ui';

/** Why a save failed. If someone else saved first, offers both ways forward. */
export function SaveProblem<Latest extends { version: number }>({
  error,
  busy,
  onLoad,
  onReplace,
}: {
  error: ApiError | undefined;
  busy: boolean;
  onLoad: (latest: Latest) => void;
  onReplace: (latest: Latest) => void;
}) {
  if (!error) return null;
  if (error.code !== 'stale') return <ErrorNote>{error.message}</ErrorNote>;
  const latest = error.latest as Latest;
  return (
    <div className="flex flex-col gap-2">
      <ErrorNote>{error.message} Nothing was saved, and what you typed is still here.</ErrorNote>
      <div className="flex flex-wrap gap-2">
        <Button type="button" hierarchy="secondary" disabled={busy} onClick={() => onLoad(latest)}>
          Discard mine and load the latest
        </Button>
        <Button type="button" hierarchy="secondary" disabled={busy} onClick={() => onReplace(latest)}>
          Replace it with mine
        </Button>
      </div>
    </div>
  );
}
