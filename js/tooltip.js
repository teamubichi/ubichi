export function setupTooltip(nav) {
  const tooltip = document.createElement('span');
  tooltip.className = 'nav-tooltip';
  tooltip.setAttribute('role', 'tooltip');
  tooltip.setAttribute('aria-hidden', 'true');
  document.body.append(tooltip);
  const hover = matchMedia('(hover: hover) and (pointer: fine)');
  let active;
  let timer;
  let visible = false;
  let pointerX;
  function position() {
    if (!active) return;
    const button = active.getBoundingClientRect();
    const center = button.left + button.width / 2;
    const x =
      pointerX === undefined
        ? center
        : Math.max(button.left + 12, Math.min(pointerX, button.right - 12));
    tooltip.style.setProperty('--tooltip-x', `${x}px`);
    tooltip.style.bottom = `${innerHeight - nav.getBoundingClientRect().top + 10}px`;
  }
  function show() {
    if (!active) return;
    tooltip.textContent = active.getAttribute('aria-label');
    position();
    visible = true;
    tooltip.classList.add('is-visible');
    tooltip.setAttribute('aria-hidden', 'false');
  }
  function hide() {
    clearTimeout(timer);
    active = null;
    visible = false;
    pointerX = undefined;
    tooltip.classList.remove('is-visible');
    tooltip.setAttribute('aria-hidden', 'true');
  }
  function target(button, x) {
    pointerX = x;
    if (button === active) {
      position();
      return;
    }
    active = button;
    clearTimeout(timer);
    if (visible) show();
    else {
      position();
      timer = setTimeout(show, 1500);
    }
  }
  nav.addEventListener('pointerover', (event) => {
    if (!hover.matches || event.pointerType === 'touch') return;
    const button = event.target.closest?.('button[data-page], a[aria-label]');
    if (button && nav.contains(button)) target(button, event.clientX);
  });
  nav.addEventListener('pointermove', (event) => {
    if (!hover.matches || event.pointerType === 'touch' || !active) return;
    pointerX = event.clientX;
    position();
  });
  nav.addEventListener('pointerleave', hide);
  nav.addEventListener('pointerdown', hide);
  nav.addEventListener('focusin', (event) => {
    const button = event.target.closest?.('button[data-page], a[aria-label]');
    if (button && nav.contains(button)) target(button);
  });
  nav.addEventListener('focusout', (event) => {
    if (!nav.contains(event.relatedTarget)) hide();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') hide();
  });
  window.addEventListener('blur', hide);
  window.addEventListener('popstate', hide);
  window.addEventListener('ubichi:navigate', hide);
  window.addEventListener('resize', position);
  return hide;
}
