import { Button } from '@idds/react';
import { type FormEvent, useState } from 'react';
import { useLoaderData, useNavigate } from 'react-router';
import type { Note } from '../../../shared/types';
import { api } from '../../api';
import { SaveProblem } from '../../sharing/SaveProblem';
import { ButtonLink, Page, TextBox, TextInput } from '../../ui';
import { UnsavedWarning, unsaved } from '../../unsaved';
import { useSubmit } from '../../useSubmit';
import { Markdown } from './Markdown';

export function NoteEditor() {
  const note = useLoaderData<Note | undefined>();
  const [id] = useState(() => note?.id ?? crypto.randomUUID());
  const [saved, setSaved] = useState({ title: note?.title ?? '', body: note?.body ?? '' });
  const [version, setVersion] = useState(note?.version);
  const [title, setTitle] = useState(saved.title);
  const [body, setBody] = useState(saved.body);
  const [preview, setPreview] = useState(false);
  const { busy, error, setError, submit } = useSubmit();
  const navigate = useNavigate();

  function load(latest: Pick<Note, 'title' | 'body' | 'version'>) {
    setSaved(latest);
    setTitle(latest.title);
    setBody(latest.body);
    setVersion(latest.version);
    setError(undefined);
  }

  async function save(version: number | undefined) {
    const done = await submit(() =>
      version === undefined
        ? api('POST', '/notes', { id, title, body })
        : api('PATCH', `/notes/${id}`, { version, title, body }),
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
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <TextInput id="title" label="Title" required value={title} onChange={setTitle} error={error?.fields.title} />
        <div className="flex gap-2">
          <Button
            hierarchy={preview ? 'secondary' : 'primary'}
            size="sm"
            aria-pressed={!preview}
            onClick={() => setPreview(false)}
            type="button"
          >
            Write
          </Button>
          <Button
            hierarchy={preview ? 'primary' : 'secondary'}
            size="sm"
            aria-pressed={preview}
            onClick={() => setPreview(true)}
            type="button"
          >
            Preview
          </Button>
        </div>
        {preview ? (
          <section aria-label="Preview" className="min-h-60 rounded-lg border border-stroke-primary p-4">
            <Markdown>{body}</Markdown>
          </section>
        ) : (
          <TextBox
            id="body"
            label="Text"
            value={body}
            onChange={setBody}
            minRows={12}
            error={error?.fields.body}
            helperText="Use Markdown: # for a heading, - for a list, **bold**, [text](address) for a link."
          />
        )}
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
      <UnsavedWarning dirty={title !== saved.title || body !== saved.body} />
    </Page>
  );
}
