import { Button } from '@idds/react';
import { useState } from 'react';
import { useLoaderData } from 'react-router';
import type { Bookmark, Container } from '../../../shared/types';
import { ContainerPage } from '../../sharing/ContainerPage';
import { EntryActions } from '../../sharing/EntryActions';
import { EntryForm } from '../../sharing/EntryForm';
import type { ItemPlace } from '../../sharing/ItemActions';
import { TextBox, TextInput } from '../../ui';

export const place: ItemPlace = { api: '/bookmark-folders', tool: 'bookmarks', noun: 'folder' };

export function Folder() {
  const folder = useLoaderData<Container<Bookmark>>();
  const entries = `${place.api}/${folder.id}/entries`;
  const editable = folder.level !== 'view';
  /** The bookmark being edited, or an empty form for a new one. */
  const [form, setForm] = useState<{ bookmark?: Bookmark }>();
  const sorted = folder.entries.toSorted((a, b) => a.title.localeCompare(b.title, 'en') || a.createdAt - b.createdAt);
  return (
    <ContainerPage
      key={folder.id}
      item={folder}
      place={place}
      entryNoun="bookmark"
      actions={<Button onClick={() => setForm({})}>Add bookmark</Button>}
    >
      <ul aria-label="Bookmarks" className="divide-y divide-stroke-primary">
        {sorted.map((bookmark) => (
          <BookmarkRow
            key={bookmark.id}
            bookmark={bookmark}
            address={`${entries}/${bookmark.id}`}
            editable={editable}
            onEdit={() => setForm({ bookmark })}
          />
        ))}
      </ul>
      {form && <BookmarkForm entries={entries} {...form} onClose={() => setForm(undefined)} />}
    </ContainerPage>
  );
}

/** Opens the site in a new tab, which gets no hold on the app's own tab. */
export function SiteLink({ url, title }: Pick<Bookmark, 'url' | 'title'>) {
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="font-medium wrap-anywhere underline">
      {title}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function BookmarkForm({ entries, bookmark, onClose }: { entries: string; bookmark?: Bookmark; onClose: () => void }) {
  return (
    <EntryForm<Bookmark, Pick<Bookmark, 'url' | 'title' | 'description'>>
      entries={entries}
      noun="bookmark"
      entry={bookmark}
      start={{ url: '', title: '', description: '' }}
      read={({ url, title, description }) => ({ url, title, description })}
      onClose={onClose}
    >
      {(field) => (
        <>
          <TextInput label="Web address" required inputMode="url" {...field('url')} />
          <TextInput label="Title" helperText="Left empty, the name of the site is used." {...field('title')} />
          <TextBox label="Description" minRows={3} {...field('description')} />
        </>
      )}
    </EntryForm>
  );
}

function BookmarkRow({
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
    <li className="flex flex-wrap items-start justify-between gap-2 py-3">
      <div className="min-w-0 flex-1 basis-60">
        <SiteLink {...bookmark} />
        <p className="text-sm wrap-anywhere text-content-secondary">{bookmark.url}</p>
        {bookmark.description && <p className="text-sm wrap-anywhere whitespace-pre-wrap">{bookmark.description}</p>}
      </div>
      {editable && (
        <EntryActions
          address={address}
          title={bookmark.title}
          noun="bookmark"
          onEdit={onEdit}
        />
      )}
    </li>
  );
}
