import React from 'react';
import ThemeRegistry from '@/components/ThemeRegistry';
import ErrorBoundary from '@/components/ErrorBoundary';

// Global stylesheet for custom animations
import '@/styles/globals.css';

export default function App({ Component, pageProps }) {
  return (
    <ThemeRegistry>
      <ErrorBoundary>
        <Component {...pageProps} />
      </ErrorBoundary>
    </ThemeRegistry>
  );
}
