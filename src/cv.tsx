import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import CvPage from '@/components/cv/CvPage';
import './styles/sistema.css';
import './styles/cv.css';

// Una pagina a sé e non una rotta dell'app: chi apre il CV non scarica la scena 3D del sito.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CvPage />
  </StrictMode>
);
