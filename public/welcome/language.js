(() => {
  const menus = [...document.querySelectorAll('.welcome-languages details')];
  if (!menus.length) return;
  const key = 'mushaf-welcome-language';
  const links = [...menus[0].querySelectorAll('a[hreflang]')];
  const locales = new Map(links.map(link => [link.hreflang.toLowerCase().split('-')[0], link]));
  locales.set('tl', locales.get('fil'));
  let selected;
  try {
    selected = localStorage.getItem(key);
  } catch { /* Language selection still works without storage. */ }

  for (const menu of menus) {
    menu.addEventListener('click', event => {
      const link = event.target.closest('a[hreflang]');
      if (!link) return;
      try {
        localStorage.setItem(key, link.hreflang.toLowerCase().split('-')[0]);
      } catch { /* Continue with the link. */ }
    });
    menu.addEventListener('toggle', () => {
      if (menu.open) for (const other of menus) if (other !== menu) other.open = false;
    });
    menu.addEventListener('keydown', event => {
      if (event.key === 'Escape' && menu.open) {
        menu.open = false;
        menu.querySelector('summary').focus();
      }
    });
  }

  if (!/^https?:$/.test(location.protocol) || !/\/welcome\/?$/.test(location.pathname)) return;
  const preferences = selected ? [selected] : (navigator.languages?.length ? navigator.languages : [navigator.language]);
  const destination = preferences.map(language => locales.get(language?.toLowerCase().split('-')[0])).find(Boolean);
  if (!destination || destination.hasAttribute('aria-current')) return;
  const target = new URL(destination.href);
  target.search = location.search;
  target.hash = location.hash;
  location.replace(target.href);
})();
