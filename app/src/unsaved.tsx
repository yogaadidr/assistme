import { useEffect } from 'react';
import { useBlocker } from 'react-router';
import { ConfirmDialog } from './ui';

/** Whether the open screen holds text that is not saved. */
export const unsaved = { current: false };

export const leaveWarning = {
  title: 'Leave without saving?',
  children: 'Your changes are not saved and will be lost.',
  confirm: 'Leave',
  cancel: 'Stay',
};

/** Warns before leaving while `dirty`. Set `unsaved.current` to false right before leaving on purpose. */
export function UnsavedWarning({ dirty }: { dirty: boolean }) {
  useEffect(() => {
    unsaved.current = dirty;
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => {
      unsaved.current = false;
      window.removeEventListener('beforeunload', warn);
    };
  }, [dirty]);

  const blocker = useBlocker(() => unsaved.current);
  if (blocker.state !== 'blocked') return null;
  return <ConfirmDialog {...leaveWarning} onCancel={() => blocker.reset()} onConfirm={() => blocker.proceed()} />;
}
