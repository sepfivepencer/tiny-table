// tiny table — promo page. Everything works without this file; it only adds reveal-on-scroll and page buttons.
document.documentElement.classList.add('js');

// Fade sections in as they scroll into view.
const reveals = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      }
    },
    { rootMargin: '0px 0px -8% 0px' },
  );
  reveals.forEach((el) => io.observe(el));
} else {
  reveals.forEach((el) => el.classList.add('in'));
}

// Flip-book buttons and arrow keys for the sample album.
const strip = document.querySelector('.pages');
const pager = document.querySelector('.pager');
if (strip && pager) {
  const pages = [...strip.querySelectorAll('.page')];
  const [prev, next] = pager.querySelectorAll('button');
  const count = pager.querySelector('.count');
  let current = 0;

  const go = (i) => {
    const target = pages[Math.max(0, Math.min(pages.length - 1, i))];
    strip.scrollTo({ left: target.offsetLeft - pages[0].offsetLeft, behavior: 'smooth' });
  };
  const sync = () => {
    const x = strip.scrollLeft;
    let best = 0;
    pages.forEach((p, i) => {
      if (Math.abs(p.offsetLeft - pages[0].offsetLeft - x) < Math.abs(pages[best].offsetLeft - pages[0].offsetLeft - x)) best = i;
    });
    current = best;
    count.textContent = `${current + 1} / ${pages.length}`;
    prev.disabled = current === 0;
    next.disabled = current === pages.length - 1;
  };

  pager.hidden = false;
  prev.addEventListener('click', () => go(current - 1));
  next.addEventListener('click', () => go(current + 1));
  strip.addEventListener('scroll', () => requestAnimationFrame(sync), { passive: true });
  strip.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(current - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); go(current + 1); }
  });
  sync();
}
