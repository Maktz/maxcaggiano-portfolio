import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import LostPage from '@/components/lost/LostPage';
import './styles/sistema.css';
import './styles/lost.css';

// Una pagina a sé, come il CV: Vercel la serve con lo stato 404 a ogni indirizzo che non esiste.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LostPage />
  </StrictMode>
);
