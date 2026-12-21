let touching = false;

export function buzz(pattern = 6) {
  if (navigator.vibrate && window.ubichiPreferences?.getSettings().vibration) navigator.vibrate(pattern);
}

addEventListener('pointerdown', event => { touching = event.pointerType === 'touch'; }, true);
addEventListener('click', event => {
  if (touching && event.target.closest?.('button, a, summary, label, select, [role="tab"], [role="option"], [role="switch"]')) buzz();
}, true);
if (!navigator.vibrate || !matchMedia('(any-pointer: coarse)').matches) document.documentElement.classList.add('no-vibrate');
