const achievements = {
  windows7: { title: 'Windows 7', detail: 'Clicked the player bar 7 times', icon: new URL('../assets/windows7.webp', import.meta.url).href },
  ddlc: { title: 'Just Monika', detail: 'Clicked Monika 5 times', icon: new URL('../assets/library/ddlc-cover.webp', import.meta.url).href },
};
let sound;

function chime() {
  try {
    sound ||= new AudioContext();
    sound.resume();
    const start = sound.currentTime + .02;
    const level = sound.createGain();
    level.gain.value = .22;
    level.connect(sound.destination);
    for (const [offset, pitch] of [[0, 1046.5], [.09, 1568], [.18, 2093]]) {
      for (const [type, volume] of [['sine', 1], ['triangle', .35]]) {
        const tone = sound.createOscillator();
        const fade = sound.createGain();
        tone.type = type;
        tone.frequency.value = pitch;
        fade.gain.setValueAtTime(0, start + offset);
        fade.gain.linearRampToValueAtTime(volume, start + offset + .012);
        fade.gain.exponentialRampToValueAtTime(.0001, start + offset + .9);
        tone.connect(fade).connect(level);
        tone.start(start + offset);
        tone.stop(start + offset + 1);
      }
    }
  } catch {}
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

export function countClicks(needed, onDone) {
  let count = 0;
  let timer;
  return () => {
    clearTimeout(timer);
    timer = setTimeout(() => { count = 0; }, 1500);
    if (++count < needed) return;
    count = 0;
    onDone();
  };
}

window.ubichiUnlock = unlockTheme;
