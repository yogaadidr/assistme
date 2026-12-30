import { Alert, Button, Modal, Spinner, TextArea, TextField } from '@idds/react';
import { type ComponentProps, type ReactNode, type SelectHTMLAttributes, useId, useLayoutEffect, useState } from 'react';
import { Link } from 'react-router';

// The library's fields rewrite text that looks like code and cut it at 10,000 characters.
// People's text must stay as typed; it is only ever shown as text, so it cannot run.
const keepTextAsTyped = { enableXssProtection: false };

interface FieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

const fieldStatus = (error?: string) => ({
  status: error ? ('error' as const) : ('neutral' as const),
  statusMessage: error,
  'aria-invalid': Boolean(error),
  // Its label is Indonesian and cannot be changed.
  showClearButton: false,
  securityConfig: keepTextAsTyped,
});

export function TextInput({
  error,
  ...props
}: FieldProps & Omit<ComponentProps<typeof TextField>, keyof FieldProps | 'onChange' | 'ref'>) {
  return <TextField autoComplete="off" {...props} {...fieldStatus(error)} />;
}

export function TextBox({
  error,
  ...props
}: FieldProps & Omit<ComponentProps<typeof TextArea>, keyof FieldProps | 'onChange' | 'ref'>) {
  return <TextArea {...props} {...fieldStatus(error)} />;
}

export function Select({ label, ...props }: { label: string } & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      aria-label={label}
      className="min-h-9 appearance-auto! rounded-md border border-stroke-secondary bg-background-primary px-2 text-sm text-content-primary"
      {...props}
    />
  );
}

/** A list to choose from, with its label above it like the other fields. */
export function SelectField({
  id,
  label,
  value,
  onChange,
  children,
}: Omit<FieldProps, 'error'> & { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span aria-hidden className="text-sm">
        {label}
      </span>
      <Select id={id} label={label} value={value} onChange={(event) => onChange(event.target.value)}>
        {children}
      </Select>
    </div>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return <Alert variant="critical" message={children} />;
}

export function Loading() {
  return (
    <div role="status" className="flex justify-center p-8 text-content-secondary">
      <Spinner title="Loading" spinnerOnly />
      <span className="sr-only">Loading</span>
    </div>
  );
}

/** Fills the window until there is a screen to show. */
export function LoadingScreen() {
  return (
    <>
      <title>Assistant</title>
      <Loading />
    </>
  );
}

/** Names the browser tab and gives the screen its heading. */
export function Page({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <>
      <title>{`${title} · Assistant`}</title>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="min-w-0 text-2xl font-semibold wrap-anywhere text-content-primary">{title}</h1>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </>
  );
}

export function ButtonLink({
  to,
  hierarchy = 'primary',
  children,
}: {
  to: string;
  hierarchy?: 'primary' | 'secondary';
  children: ReactNode;
}) {
  return (
    <Link to={to} className={`ina-button ina-button--${hierarchy} ina-button--md`}>
      {children}
    </Link>
  );
}

/**
 * A place for a dialog on top of the page. While it is there, everything behind it is out of reach
 * for mouse, keyboard and screen readers, and afterwards the focus returns to where it was.
 */
function useTopLayer() {
  const [layer] = useState(() => document.createElement('div'));
  useLayoutEffect(() => {
    const opener = document.activeElement;
    const behind = [...document.body.querySelectorAll<HTMLElement>(':scope > :not([inert])')];
    for (const part of behind) part.inert = true;
    document.body.append(layer);
    return () => {
      layer.remove();
      for (const part of behind) part.inert = false;
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, [layer]);
  return layer;
}

/** Without its own header, the library's dialog has no name and leaves the focus behind. */
function nameDialog(heading: HTMLElement | null) {
  heading?.closest('[role="dialog"]')?.setAttribute('aria-labelledby', heading.id);
  heading?.focus();
}

/**
 * The library moves the focus to its Close button shortly after a dialog opens. In a dialog with a
 * form, typing can start at once instead.
 */
function useFormFocus(layer: HTMLElement) {
  useLayoutEffect(() => {
    const redirect = (event: FocusEvent) => {
      const field = layer.querySelector<HTMLElement>('form input');
      if (!field || !(event.target as Element).closest('.ina-modal__header')) return;
      layer.removeEventListener('focusin', redirect);
      const before = event.relatedTarget;
      (before instanceof HTMLElement && layer.contains(before) ? before : field).focus();
    };
    layer.addEventListener('focusin', redirect);
    return () => layer.removeEventListener('focusin', redirect);
  }, [layer]);
}

/** Without `onClose`, the person has to choose one of the dialog's own buttons. */
export function Dialog({
  title,
  size = 'md',
  onClose,
  children,
}: {
  title: string;
  size?: 'md' | 'lg';
  onClose?: () => void;
  children: ReactNode;
}) {
  const layer = useTopLayer();
  useFormFocus(layer);
  const headingId = useId();
  return (
    <Modal
      open
      container={layer}
      // The library reports Escape to every open dialog, also to one that lies behind another.
      onClose={() => !layer.inert && onClose?.()}
      title={title}
      closeLabel="Close"
      hideHeader={!onClose}
      closeOnBackdrop={false}
      size={onClose ? size : 'sm'}
    >
      {!onClose && (
        <h2 id={headingId} ref={nameDialog} tabIndex={-1} className="mb-4 text-lg font-semibold outline-none">
          {title}
        </h2>
      )}
      {children}
    </Modal>
  );
}

export function ConfirmDialog({
  title,
  children,
  confirm,
  cancel = 'Cancel',
  busy,
  error,
  onConfirm,
  onCancel,
}: {
  title: string;
  children: ReactNode;
  confirm: string;
  cancel?: string;
  busy?: boolean;
  error?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Dialog title={title} onClose={onCancel}>
      <div className="flex flex-col gap-4">
        <div className="wrap-anywhere">{children}</div>
        {error && <ErrorNote>{error}</ErrorNote>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button hierarchy="secondary" onClick={onCancel}>
            {cancel}
          </Button>
          <Button disabled={busy} onClick={onConfirm}>
            {confirm}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
