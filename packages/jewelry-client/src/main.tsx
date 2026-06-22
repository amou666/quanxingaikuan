import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import { AuthProvider } from './contexts/AuthContext';
import './styles/global.css';

const routerBasename = import.meta.env.BASE_URL === '/'
  ? '/jewelry'
  : import.meta.env.BASE_URL.replace(/\/$/, '');

window.addEventListener('error', (event) => {
  // eslint-disable-next-line no-console
  console.error('[JewelryGlobalError]', event.error || event.message);
});
window.addEventListener('unhandledrejection', (event) => {
  // eslint-disable-next-line no-console
  console.error('[JewelryUnhandledRejection]', event.reason);
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter basename={routerBasename}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
