import { liquidShape } from './liquid.js';
export function createPageIndicator(from, to) {
  const nav = document.querySelector('.site-nav');
  if (!nav?.offsetWidth) return;
  function measure(page) {
    const button = nav.querySelector('[data-page="' + page + '"]');
    const icon = button?.querySelector('.nav-icon');
    if (!icon?.offsetWidth || !icon.offsetHeight) return;
    return { x: button.offsetLeft + icon.offsetLeft, y: button.offsetTop + icon.offsetTop, width: icon.offsetWidth, height: icon.offsetHeight };
  }
  const source = measure(from), target = measure(to);
  if (!source || !target) return;
  const liquid = typeof CSS !== 'undefined' && CSS.supports?.('d', 'path("M0 0")');
  const pill = liquid ? document.createElementNS('http://www.w3.org/2000/svg', 'svg') : document.createElement('span');
  const shape = liquid ? document.createElementNS(pill.namespaceURI, 'path') : pill;
  pill.setAttribute('class', liquid ? 'nav-liquid' : 'nav-selection'); pill.setAttribute('aria-hidden', 'true');
  if (liquid) {
    pill.setAttribute('viewBox', '0 0 ' + nav.offsetWidth + ' ' + nav.offsetHeight);
    pill.append(shape);
  } else { pill.style.width = source.width + 'px'; pill.style.height = source.height + 'px'; }
  const transform = progress => {
    const x = source.x + (target.x - source.x) * progress;
    const y = source.y + (target.y - source.y) * progress;
    const width = 1 + (target.width / source.width - 1) * progress;
    const height = 1 + (target.height / source.height - 1) * progress;
    return 'translate3d(' + x + 'px, ' + y + 'px, 0) scale(' + width + ', ' + height + ')';
  };
  nav.classList.add('has-indicator', 'is-swiping'); nav.append(pill);
  return {
    update(progress) {
      if (liquid) shape.setAttribute('d', liquidShape(source, target, progress).path);
      else pill.style.transform = transform(progress);
    },
    run(start, end, options) {
      if (!liquid) return pill.animate([{ transform: transform(start) }, { transform: transform(end) }], options);
      const span = end - start, values = [];
      const minimum = Math.min(start, end), maximum = Math.max(start, end);
      for (let percent = Math.floor(minimum * 100) + 1; percent < Math.ceil(maximum * 100); percent++) {
        const progress = percent / 100;
        if (progress > minimum + 1e-9 && progress < maximum - 1e-9) values.push(progress);
      }
      if (span < 0) values.reverse();
      values.unshift(start); values.push(end);
      const frames = values.map((progress, index) => ({
        offset: Math.abs(span) > 1e-9 ? (progress - start) / span : index / (values.length - 1),
        d: 'path("' + liquidShape(source, target, progress).path + '")',
      }));
      return shape.animate(frames, options);
    },
    complete(commit) {
      const selected = commit ? target : source;
      // keep the highlight still
      nav.classList.add('no-selection-motion');
      for (const [key, value] of Object.entries(selected)) nav.style.setProperty('--selection-' + key, value + 'px');
      pill.remove(); nav.classList.remove('is-swiping');
      getComputedStyle(nav, '::before').left;
      nav.classList.remove('no-selection-motion');
    },
  };
}
