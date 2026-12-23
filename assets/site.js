// Shared by every guide page: offline support and the copy buttons on the email templates.

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const local = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (location.protocol !== 'https:' && !local) return;
  // sw.js sits at the site root, one folder up from this file. The app registers the same one.
  const root = new URL('../', import.meta.url);
  navigator.serviceWorker.register(new URL('sw.js', root), { scope: root.pathname }).catch(() => {});
}

function copyButtons() {
  if (!navigator.clipboard || !window.isSecureContext) return;
  for (const btn of document.querySelectorAll('button.copy[data-copy]')) {
    const target = document.getElementById(btn.dataset.copy);
    const status = document.getElementById(`${btn.dataset.copy}-status`);
    if (!target) continue;
    btn.hidden = false;
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(target.textContent.trim());
        if (status) status.textContent = 'Copied. Paste it into a new email.';
      } catch {
        if (status) status.textContent = 'Could not copy. Select the text and copy it instead.';
      }
    });
  }
}

registerServiceWorker();
copyButtons();
