import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { useSolarStore } from '@/store/useSolarStore';
import './index.css';

// Standalone 3D simulation entry: bypass initial wizard modal and open directly in 3D CAD viewport
useSolarStore.getState().setHasCompletedWizard(true);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
