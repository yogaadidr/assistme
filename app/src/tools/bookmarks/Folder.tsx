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
  const sorted = folder.entries.toSorted((a, b) => a.title.localeCompare(b.title, 'en') || a.createdAt - b.createdAt);
  return (
    <ContainerPage
      key={folder.id}
      item={folder}
      place={place}
      entryNoun="bookmark"
      form={(close) => <BookmarkForm entries={entries} onClose={close} />}
    >
      <ul aria-label="Bookmarks" className="divide-y divide-stroke-primary">
        {sorted.map((bookmark) => (
          <BookmarkRow
            key={bookmark.id}
            bookmark={bookmark}
            entries={entries}
            editable={folder.level !== 'view'}
          />
        ))}
      </ul>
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
    <EntryForm<Pick<Bookmark, 'url' | 'title' | 'description'>>
      entries={entries}
      noun="bookmark"
      entry={bookmark}
      start={{ url: '', title: '', description: '' }}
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

function BookmarkRow({ bookmark, entries, editable }: { bookmark: Bookmark; entries: string; editable: boolean }) {
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <li className="py-3">
        <BookmarkForm entries={entries} bookmark={bookmark} onClose={() => setEditing(false)} />
      </li>
    );
  }
  return (
    <li className="flex flex-wrap items-start justify-between gap-2 py-3">
      <div className="min-w-0 flex-1 basis-60">
        <SiteLink {...bookmark} />
        <p className="text-sm wrap-anywhere text-content-secondary">{bookmark.url}</p>
        {bookmark.description && <p className="text-sm wrap-anywhere whitespace-pre-wrap">{bookmark.description}</p>}
      </div>
      {editable && (
        <EntryActions
          address={`${entries}/${bookmark.id}`}
          title={bookmark.title}
          noun="bookmark"
          onEdit={() => setEditing(true)}
        />
      )}
    </li>
  );
}
