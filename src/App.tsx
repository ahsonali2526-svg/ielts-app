import { RouterProvider } from 'react-router';
import { router } from '@/shell/router';
import { ThemeController } from '@/shell/ThemeController';

export function App() {
  return (
    <>
      <ThemeController />
      <RouterProvider router={router} />
    </>
  );
}
