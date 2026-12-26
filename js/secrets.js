const achievements = {
  windows7: { title: 'Windows 7', detail: 'Clicked the player bar 7 times', icon: new URL('../assets/w7.webp', import.meta.url).href },
  ddlc: { title: 'Just Monika', detail: 'Clicked Monika 5 times', icon: new URL('../assets/lib/ddlc-a.webp', import.meta.url).href },
  coverflow: { title: 'iOS 4', detail: 'Flipped through Featured 3 times', icon: new URL('../assets/ios4.webp', import.meta.url).href },
};
const sound = new URL('../assets/ach.mp3', import.meta.url).href;

function chime() {
  const audio = new Audio(sound);
  audio.volume = .6;
  audio.play().catch(() => {});
}

function showAchievement({ title, detail, icon }) {
  const toast = document.createElement('div');
  toast.className = 'achievement-toast';
  toast.setAttribute('role', 'status');
  toast.innerHTML = '<img alt=""><div><strong></strong><span></span></div>';
  toast.querySelector('img').src = icon;
  toast.querySelector('strong').textContent = title;
  toast.querySelector('span').textContent = detail;
  const host = document.fullscreenElement || document.body;
  let stack = host.querySelector(':scope > .achievement-stack');
  if (!stack) {
    stack = document.createElement('div');
    stack.className = 'achievement-stack';
    host.append(stack);
  }
  stack.append(toast);
  chime();
  setTimeout(() => {
    toast.classList.add('is-leaving');
    setTimeout(() => {
      toast.remove();
      if (!stack.children.length) stack.remove();
    }, 400);
  }, 5600);
}

export function unlockTheme(name) {
  const { getSettings, updateSettings } = window.ubichiPreferences;
  const unlocked = getSettings().unlockedThemes;
  if (!achievements[name] || unlocked.includes(name)) return;
  updateSettings({ unlockedThemes: [...unlocked, name] });
  showAchievement(achievements[name]);
}

export function countClicks(needed, onDone, pause = 1500) {
  let count = 0;
  let timer;
  return () => {
    clearTimeout(timer);
    timer = setTimeout(() => { count = 0; }, pause);
    if (++count < needed) return;
    count = 0;
    onDone();
  };
}

window.ubichiUnlock = unlockTheme;
