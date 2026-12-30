import { Button } from '@idds/react';
import { IconBookmarks } from '@tabler/icons-react';
import { useState } from 'react';
import { useLoaderData } from 'react-router';
import type { Bookmark, Container, ItemSummary } from '../../../shared/types';
import { api } from '../../api';
import { CardCover, CoverField } from '../../Cover';
import { day } from '../../dates';
import { ContainerPage } from '../../sharing/ContainerPage';
import { EntryActions } from '../../sharing/EntryActions';
import { EntryForm } from '../../sharing/EntryForm';
import type { ItemPlace } from '../../sharing/ItemActions';
import { cardGrid } from '../../sharing/ItemList';
import { ErrorNote, SelectField, TextBox, TextInput } from '../../ui';
import { useSubmit } from '../../useSubmit';

export const place: ItemPlace = { api: '/bookmark-folders', tool: 'bookmarks', noun: 'folder' };

/** A bookmark with its cover, which the folder itself leaves out. */
type FullBookmark = Bookmark & { cover?: string };

export function Folder() {
  const folder = useLoaderData<Container<Bookmark>>();
  const entries = `${place.api}/${folder.id}/entries`;
  const editable = folder.level !== 'view';
  /** The bookmark being edited, or an empty form for a new one. */
  const [form, setForm] = useState<{ bookmark?: FullBookmark; folders?: ItemSummary[] }>();
  const { error, submit } = useSubmit();
  const edit = (bookmark: Bookmark) =>
    submit(async () => {
      const [{ cover }, folders] = await Promise.all([
        bookmark.hasCover ? api<{ cover: string }>('GET', `${entries}/${bookmark.id}/cover`) : { cover: '' },
        api<ItemSummary[]>('GET', place.api),
      ]);
      setForm({ bookmark: { ...bookmark, cover }, folders: folders.filter(({ level }) => level !== 'view') });
    });
  const sorted = folder.entries.toSorted((a, b) => a.title.localeCompare(b.title, 'en') || a.createdAt - b.createdAt);
  return (
    <ContainerPage
      key={folder.id}
      item={folder}
      place={place}
      entryNoun="bookmark"
      actions={<Button onClick={() => setForm({})}>Add bookmark</Button>}
    >
      {error && <ErrorNote>{error.message}</ErrorNote>}
      <ul aria-label="Bookmarks" className={`mt-4 ${cardGrid}`}>
        {sorted.map((bookmark) => (
          <BookmarkCard
            key={bookmark.id}
            bookmark={bookmark}
            address={`${entries}/${bookmark.id}`}
            editable={editable}
            onEdit={() => void edit(bookmark)}
          />
        ))}
      </ul>
      {form && <BookmarkForm folder={folder.id} entries={entries} {...form} onClose={() => setForm(undefined)} />}
    </ContainerPage>
  );
}

/** Opens the site in a new tab, which gets no hold on the app's own tab. */
export function SiteLink({ url, title, className = '' }: Pick<Bookmark, 'url' | 'title'> & { className?: string }) {
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={`font-medium wrap-anywhere underline ${className}`}>
      {title}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function BookmarkForm({
  folder,
  entries,
  bookmark,
  folders = [],
  onClose,
}: {
  /** The folder it is in. */
  folder: string;
  entries: string;
  bookmark?: FullBookmark;
  /** Those it can be moved to, with the one it is in. */
  folders?: ItemSummary[];
  onClose: () => void;
}) {
  return (
    <EntryForm<FullBookmark, Pick<Bookmark, 'url' | 'title' | 'description'> & { cover: string; folder: string }>
      entries={entries}
      noun="bookmark"
      entry={bookmark}
      start={{ url: '', title: '', description: '', cover: '', folder }}
      read={({ url, title, description, cover = '' }) => ({ url, title, description, cover, folder })}
      onClose={onClose}
    >
      {(field) => (
        <>
          <TextInput label="Web address" required inputMode="url" {...field('url')} />
          <TextInput label="Title" helperText="Left empty, the name of the site is used." {...field('title')} />
          {folders.length > 1 && (
            <SelectField {...field('folder')} label="Folder">
              {folders
                .toSorted((a, b) => a.title.localeCompare(b.title, 'en'))
                .map(({ id, title, level, owner }) => (
                  <option key={id} value={id}>
                    {level === 'owner' ? title : `${title} (from ${owner.name})`}
                  </option>
                ))}
            </SelectField>
          )}
          <CoverField cover={field('cover').value} onChange={field('cover').onChange} error={field('cover').error} />
          <TextBox label="Description" minRows={3} {...field('description')} />
        </>
      )}
    </EntryForm>
  );
}

function BookmarkCard({
  bookmark,
  address,
  editable,
  onEdit,
}: {
  bookmark: Bookmark;
  address: string;
  editable: boolean;
  onEdit: () => void;
}) {
  return (
    <li className="relative flex flex-col overflow-hidden rounded-lg border border-stroke-primary hover:bg-background-secondary">
      <CardCover
        address={bookmark.hasCover ? `${address}/cover` : undefined}
        version={bookmark.version}
        icon={IconBookmarks}
        color="pink"
      />
      <div className="flex flex-1 flex-col gap-1 px-4 py-3">
        {/* The link reaches over the whole card. */}
        <SiteLink url={bookmark.url} title={bookmark.title} className="after:absolute after:inset-0" />
        <p className="truncate text-sm text-content-secondary">{bookmark.url}</p>
        {bookmark.description && <p className="text-sm wrap-anywhere whitespace-pre-wrap">{bookmark.description}</p>}
        <p className="text-sm text-content-secondary">Created {day(bookmark.createdAt)}</p>
        {editable && (
          // Above the link.
          <div className="relative mt-auto flex justify-end pt-2">
            <EntryActions address={address} title={bookmark.title} noun="bookmark" onEdit={onEdit} />
          </div>
        )}
      </div>
    </li>
  );
}
