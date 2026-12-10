const STORAGE_KEY = 'canifol_theme';

export const THEMES = [
  { id: 'amber', dark: true, labelKey: 'themeAmber' },
  { id: 'graphite', dark: true, labelKey: 'themeGraphite' },
  { id: 'ocean', dark: true, labelKey: 'themeOcean' },
  { id: 'forest', dark: true, labelKey: 'themeForest' },
  { id: 'light', dark: false, labelKey: 'themeLight' }
];

function normalize(value) {
  if (value === 'dark') return 'amber';
  if (THEMES.some(t => t.id === value)) return value;
  return 'amber';
}

function getInitialTheme() {
  if (typeof window === 'undefined') return 'amber';
  try {
    return normalize(localStorage.getItem(STORAGE_KEY));
  } catch (e) {
    return 'amber';
  }
}

let currentTheme = $state(getInitialTheme());

function apply(theme) {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', theme);
  }
}

apply(currentTheme);

export const themeStore = {
  get current() { return currentTheme; },
  get isDark() {
    return THEMES.find(t => t.id === currentTheme)?.dark !== false;
  },
  get themes() { return THEMES; },
  set(value) {
    const theme = normalize(value);
    currentTheme = theme;
    apply(theme);
    try { localStorage.setItem(STORAGE_KEY, theme); } catch (e) { /* private mode */ }
  },
  toggle() {
    // Top-bar quick switch preserves the chosen dark palette and returns to it
    // when leaving the light theme.
    if (currentTheme === 'light') {
      let previous = 'amber';
      try { previous = normalize(localStorage.getItem('canifol_theme_dark') || 'amber'); } catch (e) {}
      this.set(previous);
    } else {
      try { localStorage.setItem('canifol_theme_dark', currentTheme); } catch (e) {}
      this.set('light');
    }
  }
};
