(() => {
  const consoleBrowser = /PlayStation|Xbox/i.test(navigator.userAgent);
  const defaults = {
    theme: 'dark',
    motion: true,
    fontMapping: true,
    customCursor: true,
    cursorSize: 32,
    cursorColor: 'light',
    gameHover: true,
    gameAutoFullscreen: false,
    confirmExit: false,
    antiClose: false,
    tabCloak: 'ixl',
    tabTitle: '',
    customBackground: '#1c161c',
    customAccent: '#ed9ec2',
    searchEngine: 'google',
    searchNewTab: false,
    backgroundDots: true,
    liquidGlass: false,
    gameSize: 'default',
    gameLayout: 'icons',
    gameSort: 'default',
    rememberPage: true,
    startMuted: false,
    gameNames: true,
    favoritesFirst: false,
    keepAwake: false,
    saveRecent: true,
    playStats: true,
    breakReminder: '0',
    swipePages: true,
    vibration: true,
    unlockedThemes: [],
    gameNewTab: false,
    warnDownloads: true,
    perfStats: false,
    gamepadNav: true,
    language: 'en',
    panicEnabled: false,
    panicUrl: 'https://www.khanacademy.org/',
    panicSite: 'khan',
    panicShortcut: { key: 'F8', code: 'F8', ctrl: false, alt: false, shift: false, meta: false },
  };
  const searchEngines = {
    google: 'https://www.google.com/search',
    duckduckgo: 'https://duckduckgo.com/',
    bing: 'https://www.bing.com/search',
    brave: 'https://search.brave.com/search',
  };
  const themeNames = ['dark', 'black', 'midnight', 'slate', 'navy', 'ocean', 'teal', 'forest', 'plum', 'wine', 'ember', 'coffee', 'pink', 'rose', 'peach', 'cream', 'lemon', 'sage', 'mint', 'aqua', 'blue', 'gray', 'purple', 'custom'];
  const secretNames = ['windows7', 'ddlc', 'coverflow'];
  const plainThemes = ['windows7', 'coverflow'];
  function readStorage(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  }
  function saveStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      showNotice('This browser could not save your change');
      return false;
    }
  }
  function showNotice(message, time = 3000) {
    const notice = document.getElementById('notice');
    if (!notice) return;
    const host = document.fullscreenElement?.tagName === 'IFRAME' ? document.body : document.fullscreenElement || document.body;
    if (!host.contains(notice) || host === document.body && notice.parentNode !== host) host.append(notice);
    notice.textContent = message;
    notice.hidden = false;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => {
      notice.hidden = true;
    }, time);
  }
  function validateSettings(value) {
    const input = value && typeof value === 'object' ? value : {};
    return {
      theme: ['vista','windows81'].includes(input.theme) ? 'windows7' : [...themeNames, ...secretNames].includes(input.theme) ? input.theme : defaults.theme,
      motion: typeof input.motion === 'boolean' ? input.motion : defaults.motion,
      customCursor:
        consoleBrowser ? false : typeof input.customCursor === 'boolean'
          ? input.customCursor
          : defaults.customCursor,
      cursorSize: typeof input.cursorSize === 'number' ? (input.cursorSize < 28 ? 24 : input.cursorSize > 36 ? 40 : 32) : defaults.cursorSize,
      cursorColor: ['light', 'dark'].includes(input.cursorColor) ? input.cursorColor : defaults.cursorColor,
      gameHover: typeof input.gameHover === 'boolean' ? input.gameHover : defaults.gameHover,
      gameAutoFullscreen: typeof input.gameAutoFullscreen === 'boolean' ? input.gameAutoFullscreen : defaults.gameAutoFullscreen,
      confirmExit: typeof input.confirmExit === 'boolean' ? input.confirmExit : defaults.confirmExit,
      antiClose: input.antiClose === true,
      fontMapping: input.fontMapping !== false,
      tabCloak: typeof input.tabCloak === 'string' && /^[a-z][a-z0-9-]{0,40}$/.test(input.tabCloak) ? input.tabCloak : 'ixl',
      tabTitle: typeof input.tabTitle === 'string' ? input.tabTitle.slice(0, 80) : '',
      customBackground: validColor(input.customBackground)
        ? input.customBackground
        : defaults.customBackground,
      customAccent: validColor(input.customAccent)
        ? input.customAccent
        : defaults.customAccent,
      searchEngine: Object.hasOwn(searchEngines, input.searchEngine)
        ? input.searchEngine
        : defaults.searchEngine,
      searchNewTab:
        typeof input.searchNewTab === 'boolean'
          ? input.searchNewTab
          : defaults.searchNewTab,
      liquidGlass: input.liquidGlass === true,
      backgroundDots:
        typeof input.backgroundDots === 'boolean'
          ? input.backgroundDots
          : defaults.backgroundDots,
      gameSize: ['small', 'default', 'large'].includes(input.gameSize)
        ? input.gameSize
        : defaults.gameSize,
      gameLayout: ['icons', 'cards'].includes(input.gameLayout)
        ? input.gameLayout
        : defaults.gameLayout,
      gameSort: ['default', 'name', 'recent', 'played'].includes(input.gameSort)
        ? input.gameSort
        : defaults.gameSort,
      rememberPage:
        typeof input.rememberPage === 'boolean'
          ? input.rememberPage
          : defaults.rememberPage,
      startMuted:
        typeof input.startMuted === 'boolean' ? input.startMuted : defaults.startMuted,
      gameNames: input.gameNames !== false,
      favoritesFirst: input.favoritesFirst === true,
      keepAwake: input.keepAwake === true,
      saveRecent: input.saveRecent !== false,
      playStats: input.playStats !== false,
      breakReminder: ['0', '30', '60', '120'].includes(input.breakReminder) ? input.breakReminder : defaults.breakReminder,
      swipePages: input.swipePages !== false,
      vibration: input.vibration !== false,
      unlockedThemes: secretNames.filter(name => (Array.isArray(input.unlockedThemes) && input.unlockedThemes.includes(name)) || name === input.theme || (name === 'windows7' && ['vista', 'windows81'].includes(input.theme))),
      gameNewTab: input.gameNewTab === true,
      warnDownloads: input.warnDownloads !== false,
      perfStats: input.perfStats === true,
      gamepadNav: input.gamepadNav !== false,
      language: typeof input.language === 'string' && /^[a-z]{2,3}(?:-[A-Za-z]{2,4})?$/.test(input.language) ? input.language : 'en',
      panicEnabled: input.panicEnabled === true,
      panicUrl: validPanicUrl(input.panicUrl) || defaults.panicUrl,
      panicSite: typeof input.panicSite === 'string' && /^[a-z][a-z0-9-]{0,40}$/.test(input.panicSite) ? input.panicSite : input.panicUrl ? 'custom' : defaults.panicSite,
      panicShortcut: input.panicShortcut === null ? null : validShortcut(input.panicShortcut) || validShortcut({ key: ['F8', 'F2', 'Escape'].includes(input.panicKey) ? input.panicKey : 'F8' }),
    };
  }
  function validColor(value) {
    return typeof value === 'string' && /^#[a-f0-9]{6}$/i.test(value);
  }
  function validPanicUrl(value) {
    if (typeof value !== 'string' || value.length > 2048) return null;
    try {
      const url = new URL(value);
      return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : null;
    } catch { return null; }
  }
  function isDarkColor(color) {
    const red = parseInt(color.slice(1, 3), 16);
    const green = parseInt(color.slice(3, 5), 16);
    const blue = parseInt(color.slice(5, 7), 16);
    return red * 0.299 + green * 0.587 + blue * 0.114 < 145;
  }
  function validShortcut(value) {
    if (!value || typeof value.key !== 'string' || !value.key || value.key.length > 32 || ['Control', 'Alt', 'Shift', 'Meta', 'Dead', 'Unidentified'].includes(value.key)) return null;
    return { key: value.key, code: typeof value.code === 'string' && /^[a-z0-9]{1,32}$/i.test(value.code) ? value.code : '', ctrl: value.ctrl === true, alt: value.alt === true, shift: value.shift === true, meta: value.meta === true };
  }
  let settings = validateSettings(readStorage('ubichi:settings', {}));
  let noticeTimer;
  function themeStyles(theme, ...files) {
    for (const file of files) document.write(`<link rel="stylesheet" href="${file}" data-theme-styles="${theme}"${settings.theme === theme ? '' : ' disabled'}>`);
  }
  function loadThemeStyles() {
    const waiting = [];
    for (const link of document.querySelectorAll('link[data-theme-styles]')) {
      if (link.dataset.themeStyles !== settings.theme || link.sheet) continue;
      waiting.push(new Promise(resolve => {
        link.addEventListener('load', resolve, { once: true });
        link.addEventListener('error', () => { link.disabled = true; resolve(); }, { once: true });
      }));
      link.disabled = false;
    }
    return waiting.length ? Promise.all(waiting) : null;
  }
  let themeRequest = 0;
  function showSettings() {
    const request = ++themeRequest;
    const show = () => {
      if (request !== themeRequest) return;
      applyAppearance();
      window.dispatchEvent(new CustomEvent('ubichi:settings-change'));
    };
    const styles = loadThemeStyles();
    if (styles) styles.then(show);
    else show();
  }
  function applyAppearance() {
    const root = document.documentElement;
    for (const link of document.querySelectorAll('link[data-theme-styles]')) if (link.sheet) link.media = link.dataset.themeStyles === settings.theme ? 'all' : 'not all';
    root.dataset.theme = settings.theme;
    root.dataset.lessonSize = settings.gameSize;
    root.dataset.lessonLayout = settings.gameLayout;
    root.classList.toggle("no-lesson-hover", !settings.gameHover);
    root.classList.toggle('hide-game-names', !settings.gameNames);
    root.classList.toggle('reduce-motion', !settings.motion);
    root.classList.toggle('is-console', consoleBrowser);
    root.classList.toggle('no-dots', !settings.backgroundDots);
    root.classList.toggle('plain-controls', plainThemes.includes(settings.theme));
    root.classList.toggle('liquid-glass', !plainThemes.includes(settings.theme) && settings.liquidGlass);
    for (const property of [
      '--background',
      '--surface',
      '--container',
      '--accent',
      '--second',
      '--third',
      '--text',
      '--muted',
      '--on-accent',
    ]) {
      root.style.removeProperty(property);
    }
    if (settings.theme === 'custom') {
      const dark = isDarkColor(settings.customBackground);
      root.style.setProperty('--background', settings.customBackground);
      root.style.setProperty('--accent', settings.customAccent);
      root.style.setProperty('--second', settings.customAccent);
      root.style.setProperty('--third', settings.customAccent);
      root.style.setProperty('--text', dark ? '#f6eef3' : '#281f25');
      root.style.setProperty('--muted', dark ? '#d2c3cd' : '#675b63');
      root.style.setProperty(
        '--surface',
        `color-mix(in srgb, ${settings.customBackground}, ${dark ? '#ffffff 7%' : '#ffffff 45%'})`,
      );
      root.style.setProperty(
        '--container',
        `color-mix(in srgb, ${settings.customBackground}, ${settings.customAccent} 18%)`,
      );
      root.style.setProperty(
        '--on-accent',
        isDarkColor(settings.customAccent) ? '#ffffff' : '#231820',
      );
      root.style.colorScheme = dark ? 'dark' : 'light';
    } else {
      root.style.removeProperty('color-scheme');
    }
    for (const name of ['default', 'pointer', 'text', 'not-allowed']) {
      if (!settings.customCursor) root.style.setProperty(`--cursor-${name}`, name);
    }
  }
  function replaceSettings(value) {
    settings = validateSettings(value);
    saveStorage('ubichi:settings', settings);
    showSettings();
  }
  function updateSettings(changes) {
    replaceSettings({ ...settings, ...changes });
  }
  function refreshSettings() {
    settings = validateSettings(readStorage('ubichi:settings', {}));
    showSettings();
  }
  window.ubichiPreferences = {
    getSettings: () => ({ ...settings }),
    updateSettings,
    replaceSettings,
    refreshSettings,
    readStorage,
    saveStorage,
    showNotice,
    searchEngines,
    validPanicUrl,
    themeStyles,
  };
  applyAppearance();
  let rootFrame = window.parent === window;
  try { rootFrame ||= window.parent.ubichiShell === true; } catch {}
  if (rootFrame) {
    try {
      const resume = JSON.parse(sessionStorage.getItem('ubichi:game-resume'));
      sessionStorage.removeItem('ubichi:game-resume');
      if (resume?.state?.page && Date.now() - resume.time < 60000) {
        if (resume.state.shelf) {
          history.replaceState({ page: resume.state.page }, '');
          history.pushState(resume.state, '');
        } else history.replaceState(resume.state, '');
      }
    } catch {}
  }
  try {
    const resume = JSON.parse(localStorage.getItem('ubichi:resume'));
    localStorage.removeItem('ubichi:resume');
    if (
      resume?.state?.page &&
      Date.now() - resume.time < 30000 &&
      (!history.state || history.state.page === 'home')
    )
      history.replaceState(resume.state, '');
  } catch {}
  const lastPage = settings.rememberPage
    ? readStorage('ubichi:last-page', 'home')
    : 'home';
  const previous = history.state?.page || location.hash.replace(/^#\/?/, '') || lastPage;
  const requested = ({ ['\u0067ames']: 'lessons', ['\u0067ame']: 'lesson' })[previous] || previous;
  if (history.state?.page && history.state.page !== requested) history.replaceState({ ...history.state, page: requested }, '');
  document.documentElement.dataset.page = [
    'home',
    "lessons",
    'science',
    'art',
    'settings',
    "lesson",
  ].includes(requested)
    ? requested
    : 'home';
})();
(() => {
  const root = document.documentElement;
  const active = () => root.dataset.theme === 'coverflow';
  function swap(use) {
    const href = use.getAttribute('href') || '', [file, id] = href.split('#');
    if (!id || file && !file.includes('symbols.svg')) return;
    if (active() && !id.startsWith('ios-')) {
      use.plainHref = href;
      const heart = id.startsWith('favorite') && use.closest('#page-art');
      use.setAttribute('href', `${file && file}#ios-${heart ? id.replace('favorite', 'heart') : id}`);
    } else if (!active() && id.startsWith('ios-')) use.setAttribute('href', use.plainHref || href.replace('#ios-', '#'));
  }
  const observer = new MutationObserver(records => {
    for (const { type, target, addedNodes } of records) {
      if (type === 'attributes') swap(target);
      else for (const node of addedNodes) {
        if (node.localName === 'use') swap(node);
        else if (node.firstElementChild) node.querySelectorAll('use').forEach(swap);
      }
    }
  });
  let watching = false;
  function sync() {
    if (active() === watching) return;
    watching = !watching;
    observer.disconnect();
    document.querySelectorAll('use').forEach(swap);
    if (watching) observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['href'] });
  }
  sync();
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
})();
