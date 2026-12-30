import { Button } from '@idds/react';
import { type FormEvent, useState } from 'react';
import { useLoaderData, useNavigate, useSearchParams } from 'react-router';
import type { Note, NoteFolder } from '../../../shared/types';
import { api } from '../../api';
import { CoverField } from '../../Cover';
import { MarkdownEditor } from '../../MarkdownEditor';
import { SaveProblem } from '../../sharing/SaveProblem';
import { ButtonLink, Page, SelectField, TextInput } from '../../ui';
import { UnsavedWarning, unsaved } from '../../unsaved';
import { useSubmit } from '../../useSubmit';
import { folderAddress, foldersIn, pathTo } from './folders';
import { readTags, writeTags } from './Tags';

export function NoteEditor() {
  const { note, folders } = useLoaderData<{ note?: Note; folders: NoteFolder[] }>();
  const [search] = useSearchParams();
  const started = note ? note.folder : search.get('folder');
  // It may have been deleted.
  const [savedFolder] = useState(() => folders.find(({ id }) => id === started)?.id ?? '');
  const [folder, setFolder] = useState(savedFolder);
  const owned = !note || note.level === 'owner';
  const [id] = useState(() => note?.id ?? crypto.randomUUID());
  const [saved, setSaved] = useState({
    title: note?.title ?? '',
    body: note?.body ?? '',
    cover: note?.cover ?? '',
    tags: writeTags(note?.tags ?? []),
  });
  const [version, setVersion] = useState(note?.version);
  const [title, setTitle] = useState(saved.title);
  const [body, setBody] = useState(saved.body);
  const [cover, setCover] = useState(saved.cover);
  const [tags, setTags] = useState(saved.tags);
  const { busy, error, setError, submit } = useSubmit();
  const navigate = useNavigate();

  function load(latest: Pick<Note, 'title' | 'body' | 'cover' | 'tags' | 'version'>) {
    const tags = writeTags(latest.tags);
    setSaved({ ...latest, tags });
    setTags(tags);
    setTitle(latest.title);
    setBody(latest.body);
    setCover(latest.cover);
    setVersion(latest.version);
    setError(undefined);
  }

  async function save(version: number | undefined) {
    const content = { title, body, cover, tags: readTags(tags) };
    const done = await submit(async () => {
      if (version === undefined) return api('POST', '/notes', { id, ...content, folder });
      await api('PATCH', `/notes/${id}`, { version, ...content });
      if (folder !== savedFolder) await api('PUT', `/notes/${id}/folder`, { folder });
    });
    if (done) {
      unsaved.current = false;
      await navigate(`/notes/${id}`, { replace: true });
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void save(version);
  }

  // The reason may be about one tag or about all of them.
  const tagProblem = Object.entries(error?.fields ?? {}).find(([name]) => name.split('.')[0] === 'tags')?.[1];

  return (
    <Page title={note ? 'Edit note' : 'New note'}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <div className="flex max-w-3xl flex-col gap-4">
          <TextInput id="title" label="Title" required value={title} onChange={setTitle} error={error?.fields.title} />
          {owned && folders.length > 0 && (
            <SelectField id="folder" label="Folder" value={folder} onChange={setFolder}>
              <option value="">No folder</option>
              {foldersIn(folders, '').flatMap((outer) =>
                [outer, ...foldersIn(folders, outer.id)].map(({ id }) => (
                  <option key={id} value={id}>
                    {pathTo(folders, id)
                      .map(({ name }) => name)
                      .join(' / ')}
                  </option>
                )),
              )}
            </SelectField>
          )}
          <TextInput
            id="tags"
            label="Tags"
            helperText="Separate tags with commas."
            value={tags}
            onChange={setTags}
            error={tagProblem}
          />
          <CoverField cover={cover} onChange={setCover} error={error?.fields.cover} />
        </div>
        <MarkdownEditor id="body" label="Text" value={body} onChange={setBody} minRows={12} error={error?.fields.body} />
        <SaveProblem error={error} busy={busy} onLoad={load} onReplace={(latest) => void save(latest.version)} />
        <div className="flex gap-2">
          <Button type="submit" disabled={busy}>
            Save
          </Button>
          <ButtonLink hierarchy="secondary" to={note ? `/notes/${id}` : folderAddress(savedFolder)}>
            Cancel
          </ButtonLink>
        </div>
      </form>
      <UnsavedWarning
        dirty={
          title !== saved.title ||
          body !== saved.body ||
          cover !== saved.cover ||
          tags !== saved.tags ||
          folder !== savedFolder
        }
      />
    </Page>
  );
}
