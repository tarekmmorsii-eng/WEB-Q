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

  const params = new URLSearchParams(location.search);
  const label = (name, limit) => {
    const value = params.get(name) || '';
    return value.length <= limit && /^[a-z0-9_-]+$/i.test(value) ? value : '';
  };
  const source = label('utm_source', 24);
  const campaign = label('utm_campaign', 64);
  const ad = label('utm_content', 64);
  const attribution = source && campaign ? { source, campaign, ad } : {};

  function send(body) {
    if (!navigator.sendBeacon?.(endpoint, body)) fetch(endpoint, { method: 'POST', body, keepalive: true }).catch(() => {});
  }

  if (attribution.campaign) {
    for (const link of document.querySelectorAll('.welcome-languages a[hreflang]')) {
      const target = new URL(link.href);
      target.searchParams.set('utm_source', source);
      target.searchParams.set('utm_campaign', campaign);
      if (ad) target.searchParams.set('utm_content', ad);
      link.href = target.href;
    }

    const visitKey = 'mushaf-welcome-campaign:' + [source, campaign, ad].join(':');
    let isNew = true;
    try {
      isNew = !sessionStorage.getItem(visitKey);
      if (isNew) sessionStorage.setItem(visitKey, '1');
    } catch { /* Count a page visit if session storage is unavailable. */ }
    if (isNew) send(new URLSearchParams({ action: 'visit', lang, ...attribution }));
  }

  function measure(event) {
    if (event.defaultPrevented || (event.type === 'auxclick' && event.button !== 1)) return;
    const link = event.target.closest('a[data-play-placement]');
    if (!link) return;

    const first = storageAvailable && !counted;
    send(new URLSearchParams({ lang, placement: link.dataset.playPlacement, first: first ? '1' : '0', ...attribution }));
    if (first) {
      counted = true;
      try { localStorage.setItem(key, '1'); } catch { /* The page session still deduplicates clicks. */ }
    }
  }

  document.addEventListener('click', measure);
  document.addEventListener('auxclick', measure);
})();
