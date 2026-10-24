// Applies saved display preferences before first paint.
(function () {
  try {
    var root = document.documentElement;
    var storedTheme = localStorage.getItem('theme');
    var dark = storedTheme ? storedTheme === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
    root.classList.toggle('dark', dark);
    var fontScale = parseFloat(localStorage.getItem('fontScale') || '1');
    if (Number.isFinite(fontScale)) root.style.setProperty('font-size', (Math.min(1.5, Math.max(0.8, fontScale)) * 100) + '%');
    if (localStorage.getItem('highContrast') === '1') root.classList.add('contrast');
    if (localStorage.getItem('systemFonts') === '1') root.classList.add('system-fonts');
  } catch (error) {}
})();
