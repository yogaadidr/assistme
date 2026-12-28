import { Button } from '@idds/react';
import { type FormEvent, useState } from 'react';
import { useLoaderData, useNavigate } from 'react-router';
import type { Note } from '../../../shared/types';
import { api } from '../../api';
import { MarkdownEditor } from '../../MarkdownEditor';
import { SaveProblem } from '../../sharing/SaveProblem';
import { ButtonLink, Page, TextInput } from '../../ui';
import { UnsavedWarning, unsaved } from '../../unsaved';
import { useSubmit } from '../../useSubmit';
import { CoverField } from './Cover';

export function NoteEditor() {
  const note = useLoaderData<Note | undefined>();
  const [id] = useState(() => note?.id ?? crypto.randomUUID());
  const [saved, setSaved] = useState({ title: note?.title ?? '', body: note?.body ?? '', cover: note?.cover ?? '' });
  const [version, setVersion] = useState(note?.version);
  const [title, setTitle] = useState(saved.title);
  const [body, setBody] = useState(saved.body);
  const [cover, setCover] = useState(saved.cover);
  const { busy, error, setError, submit } = useSubmit();
  const navigate = useNavigate();

  function load(latest: Pick<Note, 'title' | 'body' | 'cover' | 'version'>) {
    setSaved(latest);
    setTitle(latest.title);
    setBody(latest.body);
    setCover(latest.cover);
    setVersion(latest.version);
    setError(undefined);
  }

  async function save(version: number | undefined) {
    const done = await submit(() =>
      version === undefined
        ? api('POST', '/notes', { id, title, body, cover })
        : api('PATCH', `/notes/${id}`, { version, title, body, cover }),
    );
    if (done) {
      unsaved.current = false;
      await navigate(`/notes/${id}`, { replace: true });
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void save(version);
  }

  return (
    <Page title={note ? 'Edit note' : 'New note'}>
      <form onSubmit={onSubmit} noValidate className="flex max-w-3xl flex-col gap-4">
        <TextInput id="title" label="Title" required value={title} onChange={setTitle} error={error?.fields.title} />
        <CoverField cover={cover} onChange={setCover} error={error?.fields.cover} />
        <MarkdownEditor id="body" label="Text" value={body} onChange={setBody} minRows={12} error={error?.fields.body} />
        <SaveProblem error={error} busy={busy} onLoad={load} onReplace={(latest) => void save(latest.version)} />
        <div className="flex gap-2">
          <Button type="submit" disabled={busy}>
            Save
          </Button>
          <ButtonLink hierarchy="secondary" to={note ? `/notes/${id}` : '/notes'}>
            Cancel
          </ButtonLink>
        </div>
      </form>
      <UnsavedWarning dirty={title !== saved.title || body !== saved.body || cover !== saved.cover} />
    </Page>
  );
}
