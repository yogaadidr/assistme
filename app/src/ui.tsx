import { Alert, Spinner, TextArea, TextField } from '@idds/react';
import type { ComponentProps, ReactNode, SelectHTMLAttributes } from 'react';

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
      className="min-h-9 rounded-md border border-stroke-secondary bg-background-primary px-2 text-sm text-content-primary"
      {...props}
    />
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
