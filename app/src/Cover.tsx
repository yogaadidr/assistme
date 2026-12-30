import { Button } from '@idds/react';
import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import { maxCover } from '../shared/schemas';
import type { BoardColor } from '../shared/types';
import { api } from './api';
import { type Icon, IconTile } from './colors';
import { ErrorNote } from './ui';

/** The top of a card. Covers are decoration, so they have no text of their own. */
export function CardCover({
  address,
  version,
  icon,
  color,
}: {
  /** Where the API has the cover, if there is one. */
  address?: string;
  /** Changes whenever the cover may have changed. */
  version: number;
  /** Shown without a cover. */
  icon: Icon;
  color: BoardColor;
}) {
  const [cover, setCover] = useState('');
  const box = useRef<HTMLDivElement>(null);

  // Each cover loads only once its card comes near the screen.
  useEffect(() => {
    setCover('');
    if (!address) return;
    let current = true;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        // Without its cover, the card still works.
        api<{ cover: string }>('GET', address).then((loaded) => current && setCover(loaded.cover), () => {});
      },
      { rootMargin: '200px' },
    );
    observer.observe(box.current!);
    return () => {
      current = false;
      observer.disconnect();
    };
  }, [address, version]);

  return (
    <div ref={box} className="flex aspect-video items-center justify-center bg-background-secondary">
      {cover ? <img src={cover} alt="" className="size-full object-cover" /> : <IconTile icon={icon} color={color} />}
    </div>
  );
}

/** Chooses, replaces or removes a cover. */
export function CoverField({ cover, onChange, error }: { cover: string; onChange: (cover: string) => void; error?: string }) {
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // The same file can then be chosen again.
    event.target.value = '';
    if (!file) return;
    setProblem('');
    setBusy(true);
    try {
      onChange(await shrink(file));
    } catch {
      setProblem('This picture could not be read. Choose a JPEG, PNG or WebP file.');
    } finally {
      setBusy(false);
    }
  }

  const shown = problem || error;
  return (
    <div role="group" aria-label="Cover" className="flex flex-col gap-2">
      {cover && <img src={cover} alt="Cover picture" className="max-h-60 w-full rounded-lg object-cover" />}
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" hierarchy="secondary" disabled={busy} onClick={() => input.current?.click()}>
          {cover ? 'Change cover' : 'Add cover'}
        </Button>
        {cover && (
          <Button type="button" size="sm" hierarchy="secondary" disabled={busy} onClick={() => onChange('')}>
            Remove cover
          </Button>
        )}
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(event) => void choose(event)} />
      {shown && <ErrorNote>{shown}</ErrorNote>}
    </div>
  );
}

/** Makes a picture small enough to store as text. Drawing it anew also drops its place and camera details. */
async function shrink(file: File): Promise<string> {
  const picture = await createImageBitmap(file);
  try {
    for (let longest = 1200; longest >= 300; longest *= 0.75) {
      const scale = Math.min(1, longest / Math.max(picture.width, picture.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(picture.width * scale));
      canvas.height = Math.max(1, Math.round(picture.height * scale));
      const context = canvas.getContext('2d')!;
      // JPEG has no transparency and would show it as black.
      context.fillStyle = 'white';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(picture, 0, 0, canvas.width, canvas.height);
      const cover = canvas.toDataURL('image/jpeg', 0.8);
      if (cover.length <= maxCover) return cover;
    }
  } finally {
    picture.close();
  }
  throw new Error('The picture stays too large.');
}
