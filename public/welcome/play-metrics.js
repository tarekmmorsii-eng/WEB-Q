(() => {
  if (!/^https?:$/.test(location.protocol) || navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;

  const endpoint = new URL('play-metrics.php', document.currentScript.src);
  const lang = document.documentElement.lang.toLowerCase().split('-')[0];
  const key = 'mushaf-welcome-play-counted';
  let counted = false;
  let storageAvailable = true;

  try {
    counted = localStorage.getItem(key) === '1';
  } catch {
    storageAvailable = false;
  }

  function measure(event) {
    if (event.defaultPrevented || (event.type === 'auxclick' && event.button !== 1)) return;
    const link = event.target.closest('a[data-play-placement]');
    if (!link) return;

    const first = storageAvailable && !counted;
    const body = new URLSearchParams({ lang, placement: link.dataset.playPlacement, first: first ? '1' : '0' });
    if (!navigator.sendBeacon?.(endpoint, body)) fetch(endpoint, { method: 'POST', body, keepalive: true }).catch(() => {});
    if (first) {
      counted = true;
      try { localStorage.setItem(key, '1'); } catch { /* The page session still deduplicates clicks. */ }
    }
  }

  document.addEventListener('click', measure);
  document.addEventListener('auxclick', measure);
})();
