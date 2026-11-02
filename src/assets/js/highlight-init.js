function initializeHighlighting() {
  const html = document.documentElement;
  const light = document.getElementById('hljs-light');
  const dark = document.getElementById('hljs-dark');
  function applyTheme() {
    const isDark = html.classList.contains('dark');
    if (light && dark) {
      light.disabled = !!isDark;
      dark.disabled = !isDark;
    }
  }
  applyTheme();
  const observer = new MutationObserver(applyTheme);
  observer.observe(html, { attributes: true, attributeFilter: ['class'] });
  if (!window.hljs || typeof window.hljs.highlightElement !== 'function') return;
  document.querySelectorAll('pre code').forEach((el) => {
    window.hljs.highlightElement(el);
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeHighlighting, { once: true });
} else {
  initializeHighlighting();
}
