import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AdminEditorApp } from './AdminEditorApp';
import './admin-editor.css';

function mountAdminEditors() {
  const mounts = document.querySelectorAll<HTMLElement>('[data-sc-visual-editor-root]');

  mounts.forEach((mountEl) => {
    const textarea = mountEl.parentElement?.querySelector<HTMLTextAreaElement>(
      '#sc-markdown-body'
    );
    if (!textarea) {
      return;
    }

    createRoot(mountEl).render(
      <StrictMode>
        <AdminEditorApp textarea={textarea} />
      </StrictMode>
    );
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mountAdminEditors);
} else {
  mountAdminEditors();
}
