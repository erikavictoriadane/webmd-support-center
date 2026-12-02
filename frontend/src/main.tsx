import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles/app.css';

const mountNode = document.getElementById('support-center-root');

if (mountNode) {
  createRoot(mountNode).render(
    <StrictMode>
      <App config={window.SupportCenterConfig} />
    </StrictMode>
  );
}
