import { Alert, Button, Spinner } from '@idds/react';
import { useCallback, useEffect, useState } from 'react';

type Status = 'loading' | 'ok' | 'failed';

export function App() {
  const [status, setStatus] = useState<Status>('loading');

  const check = useCallback(async () => {
    setStatus('loading');
    try {
      const response = await fetch('/api/health');
      setStatus(response.ok ? 'ok' : 'failed');
    } catch {
      setStatus('failed');
    }
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-4">
      <h1 className="text-2xl font-semibold text-content-primary">Assistant</h1>
      <div role="status">
        {status === 'loading' && <Spinner title="Loading" />}
        {status === 'ok' && <Alert variant="success" title="The app and its API are running." />}
        {status === 'failed' && <Alert variant="critical" title="The API could not be reached." />}
      </div>
      {status === 'failed' && <Button onClick={() => void check()}>Try again</Button>}
    </main>
  );
}
