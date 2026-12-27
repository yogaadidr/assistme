import { Button } from '@idds/react';
import { useMemo } from 'react';
import { createBrowserRouter, Link, useRevalidator, useRouteError } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { ApiError } from '../api';
import { tools } from '../tools/registry';
import { ErrorNote, LoadingScreen, Page } from '../ui';
import { Home } from './Home';
import { Shell } from './Shell';
import { usersRoute } from './Users';

const createRouter = () =>
  createBrowserRouter([
    {
      element: <Shell />,
      HydrateFallback: LoadingScreen,
      children: [
        {
          errorElement: <Problem />,
          children: [
            { index: true, element: <Home /> },
            ...tools.map(({ path, routes }) => ({ path, children: routes })),
            usersRoute,
            { path: '*', element: <NotFound /> },
          ],
        },
      ],
    },
  ]);

/** Rendered only for a signed-in user, so the address asked for opens right after signing in. */
export function Router() {
  const router = useMemo(createRouter, []);
  return <RouterProvider router={router} />;
}

function Problem() {
  const error = useRouteError();
  const { revalidate, state } = useRevalidator();
  if (error instanceof ApiError && error.status === 404) return <NotFound />;
  const message = error instanceof ApiError ? error.message : 'Something went wrong. Please try again.';
  return (
    <Page title="This could not be loaded">
      <div className="flex flex-col items-start gap-4">
        <ErrorNote>{message}</ErrorNote>
        <Button disabled={state === 'loading'} onClick={() => void revalidate()}>
          Try again
        </Button>
      </div>
    </Page>
  );
}

function NotFound() {
  return (
    <Page title="Not available">
      <p className="mb-4 text-content-secondary">This does not exist or is no longer available to you.</p>
      <Link to="/" className="underline">
        Go to Home
      </Link>
    </Page>
  );
}
