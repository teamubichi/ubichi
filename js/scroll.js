export function setupSmoothScroll() {
  return {
    update() {},
    reset() {
      const page = document.getElementById(`view-${document.documentElement.dataset.page}`);
      if (page) { page.scrollTop = 0; page.scrollLeft = 0; }
      else window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    },
  };
}
