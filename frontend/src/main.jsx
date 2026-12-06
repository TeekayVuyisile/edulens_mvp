import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource-variable/figtree';
import '@fontsource-variable/fraunces';
// The phonics games keep their own type (styles/games.css).
import '@fontsource-variable/plus-jakarta-sans';
import './styles/theme.scss';
import './styles/global.css';
import './styles/components.css';
import './styles/ui-kit.css';
import './styles/classroom.css';
import './styles/messages.css';
import './styles/privacy.css';
import App from './App.jsx';
import { wakeServer } from './lib/serverStatus';

// Start waking the API (free hosting sleeps when idle) before anything asks it for data.
wakeServer();

// The production build caches the app shell so a teacher can open it with no signal.
// Learner records are not part of that cache; they live in IndexedDB and are cleared on sign-out.
if (import.meta.env.PROD) {
  import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true }));
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
