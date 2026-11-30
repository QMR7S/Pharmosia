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
    } catch {}
    return 'system';
  }
  function save(key, value) {
    try {
      if (value === 'system') localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {}
  }
  function deviceLanguage() {
    const locales = navigator.languages?.length ? navigator.languages : [navigator.language];
    return locales.map(locale => locale?.split('-')[0]?.toLowerCase())
      .find(locale => locale === 'ar' || locale === 'en') || 'en';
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
    setLanguage(value) { language = value; save(languageKey, value); apply(); },
    setTheme(value) { theme = value; save(themeKey, value); apply(); },
    isAutomatic() { return language === 'system' && theme === 'system'; },
  };
})();
