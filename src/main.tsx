import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './styles/sistema.css';

// Niente Lenis: la scena ammorbidisce lo scroll da sola, dentro il suo ciclo di disegno.
// Due smorzamenti in fila renderebbero la camera lenta e gommosa.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
