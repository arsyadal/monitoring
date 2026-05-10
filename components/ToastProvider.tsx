'use client';

import { Toaster } from 'sonner';

export function ToastProvider() {
  return (
    <Toaster
      position="top-right"
      richColors
      theme="dark"
      closeButton
      toastOptions={{
        style: {
          background: '#111827',
          border: '1px solid #374151',
          color: '#f3f4f6',
        },
      }}
    />
  );
}
