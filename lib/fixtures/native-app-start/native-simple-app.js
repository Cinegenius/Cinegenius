(function installCineGeniusSimpleApp(configuration) {
  'use strict';
  if (!configuration || typeof configuration.origin !== 'string'
      || window.top !== window.self || location.protocol !== 'https:'
      || location.origin !== configuration.origin) return;
  try {
    const origin = new URL(configuration.origin);
    if (origin.origin !== configuration.origin || origin.protocol !== 'https:'
        || origin.username || origin.password) return;
  } catch (_) { return; }
  const capability = Object.freeze({ version: 1, workVisible: false });
  if (Object.prototype.hasOwnProperty.call(window, '__cgNativeSimpleApp')) return;
  Object.defineProperty(window, '__cgNativeSimpleApp', { value: capability });
  const filmjournal = configuration.filmjournalVersion === 1
    && !Object.prototype.hasOwnProperty.call(window, '__cgNativeFilmjournal');
  if (filmjournal) Object.defineProperty(window, '__cgNativeFilmjournal', {
    value: Object.freeze({ version: 1 })
  });
  const mark = () => {
    if (!document.documentElement) return false;
    document.documentElement.setAttribute('data-cg-native-simple-app', 'v1');
    window.dispatchEvent(new CustomEvent('cinegenius:native-simple-app-ready'));
    if (filmjournal) {
      document.documentElement.setAttribute('data-cg-native-filmjournal', 'v1');
      window.dispatchEvent(new CustomEvent('cinegenius:native-filmjournal-ready'));
    }
    return true;
  };
  if (!mark()) {
    const observer = new MutationObserver(() => { if (mark()) observer.disconnect(); });
    observer.observe(document, { childList: true });
    document.addEventListener('DOMContentLoaded', () => { observer.disconnect(); mark(); }, { once: true });
  }
  // Old saved/bookmarked Work links stay inert in this app; their web and file
  // destinations remain intact. Never navigate away or discard a dirty form.
  document.addEventListener('click', event => {
    const anchor = event.target?.closest?.('a[href]');
    if (!anchor) return;
    try {
      const url = new URL(anchor.getAttribute('href'), location.href);
      if (url.origin !== configuration.origin || url.username || url.password) return;
      if (!['/work', '/app/workspace'].some(root => url.pathname === root || url.pathname.startsWith(root + '/'))) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    } catch (_) { /* Malformed links remain owned by ordinary navigation policy. */ }
  }, true);
})(null /* CINEGENIUS_SIMPLE_APP_CONFIG */);
