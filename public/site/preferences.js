(() => {
  const root = document.documentElement;
  const languageKey = 'pharmosia-site-language';
  const themeKey = 'pharmosia-site-appearance';
  const media = matchMedia('(prefers-color-scheme: dark)');
  const choices = { [languageKey]: ['ar', 'en'], [themeKey]: ['light', 'dark'] };
  function read(key) {
    try {
      const saved = localStorage.getItem(key);
      if (choices[key].includes(saved)) return saved;
      if (saved !== null) localStorage.removeItem(key);
    } catch {}
    return 'system';
  }
  function save(key, value) {
    try {
      if (value === 'system') localStorage.removeItem(key);
      else if (choices[key].includes(value)) localStorage.setItem(key, value);
      else localStorage.removeItem(key);
    } catch {}
  }
  function normalize(key, value) {
    return value === 'system' || choices[key].includes(value) ? value : 'system';
  }
  function deviceLanguage() {
    const primary = navigator.languages?.[0] || navigator.language;
    return primary?.split('-')[0].toLowerCase() === 'ar' ? 'ar' : 'en';
  }
  let language = read(languageKey);
  let theme = read(themeKey);
  function apply() {
    root.lang = language === 'system' ? deviceLanguage() : language;
    root.dir = root.lang === 'ar' ? 'rtl' : 'ltr';
    root.dataset.theme = theme;
    root.dataset.color = theme === 'system' ? (media.matches ? 'dark' : 'light') : theme;
  }
  apply();
  window.pharmosiaPreferences = {
    apply,
    media,
    setLanguage(value) { language = normalize(languageKey, value); save(languageKey, language); apply(); },
    setTheme(value) { theme = normalize(themeKey, value); save(themeKey, theme); apply(); },
    isAutomatic() { return language === 'system' && theme === 'system'; },
  };
})();
