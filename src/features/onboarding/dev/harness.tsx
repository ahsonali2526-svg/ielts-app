/**
 * Dev-only harness: mounts the onboarding flow on its own (no shell), so it can be screenshotted even while other
 * features are mid-build. Open /src/features/onboarding/dev/harness.html#/welcome (add ?dark to the page URL).
 * Not part of the app bundle (only index.html is a build entry).
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createHashRouter, RouterProvider } from 'react-router';
import '@fontsource-variable/inter';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/source-serif-4';
import '@/styles/index.css';
import { Toaster } from '@/ui';
import { routes } from '../routes';

document.documentElement.dataset.theme = new URLSearchParams(window.location.search).has('dark') ? 'dark' : 'light';
document.body.classList.add('sky');

const router = createHashRouter([...routes, { path: '/', element: <p style={{ padding: 40 }}>Home (harness)</p> }]);
const container = document.getElementById('root');
if (container) {
  createRoot(container).render(
    <StrictMode>
      <RouterProvider router={router} />
      <Toaster />
    </StrictMode>,
  );
}
