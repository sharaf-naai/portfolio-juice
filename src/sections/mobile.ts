/**
 * Phones (< 768 px, motion allowed): a plain, fast page (Sharaf's call). Native scrolling, no
 * pins, no scrub: each block fades up once as it comes into view (CSS transition on `translate`
 * and `opacity`, toggled by an IntersectionObserver), and the bottle is a single still frame.
 * Elements in the same group (cards, tiles, bottles) follow each other by `stagger` ms.
 */
export const mobileConfig = {
  stagger: 70, // ms between siblings in a group
  rootMargin: '0px 0px -8% 0px', // reveal a little before the element is fully in view
  /** What fades up, as groups: each selector's matches stagger among themselves. */
  groups: [
    '.features__bottle, .features__note',
    '.card',
    '.squeeze__headline',
    '.lineup__title, .lineup__hint',
    '.lineup__item',
    '.benefits__head',
    '.benefits__tile',
    '.reviews__head',
    '.reviews__track',
    '.finale__title, .finale__note',
    '.finale__bottle',
    '.finale__cta',
  ],
};

/** Sets up the phone reveals. Returns the cleanup (run when leaving the phone layout). */
export function addMobile(): () => void {
  const c = mobileConfig;
  const els: HTMLElement[] = [];
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      }),
    { rootMargin: c.rootMargin },
  );
  c.groups.forEach((sel) => {
    document.querySelectorAll<HTMLElement>(sel).forEach((el, i) => {
      el.dataset.reveal = '';
      el.style.setProperty('--reveal-delay', `${i * c.stagger}ms`);
      io.observe(el);
      els.push(el);
    });
  });
  return () => {
    io.disconnect();
    els.forEach((el) => {
      delete el.dataset.reveal;
      el.classList.remove('is-in');
      el.style.removeProperty('--reveal-delay');
    });
  };
}
