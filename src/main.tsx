import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import SmoothScrollProvider from './providers/SmoothScrollProvider.tsx';
// Il mono della telemetria, servito in locale come Epilogue: nessun font esterno.
import '@fontsource-variable/jetbrains-mono';
import './tokens.css';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Unica istanza Lenis + unico RAF condiviso con il canvas fisso. */}
    <SmoothScrollProvider>
      <App />
    </SmoothScrollProvider>
  </StrictMode>
);
