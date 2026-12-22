import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';

import './styles/theme.css';
import './styles/global.css';
import './styles/layout.css';
import './styles/buttons.css';
import './styles/forms.css';
import './styles/tables.css';
import './styles/animations.css';
import './styles/responsive.css';

import { AuthProvider } from './context/AuthContext';
import { PermissionsProvider } from './context/PermissionsContext';

import App from './App';

const root = document.getElementById('root');

if (!root) {
  throw new Error('Nie znaleziono głównego elementu aplikacji.');
}

createRoot(root).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <PermissionsProvider>
          <App />
        </PermissionsProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
