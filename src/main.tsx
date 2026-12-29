import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@fontsource-variable/space-grotesk';
import './index.css';
import App from './App';
import { SettingsProvider } from './app/SettingsProvider';
import { VisionProvider } from './app/VisionProvider';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SettingsProvider>
      <VisionProvider>
        <HashRouter>
          <App />
        </HashRouter>
      </VisionProvider>
    </SettingsProvider>
  </StrictMode>,
);
