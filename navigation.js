const pages = ['tasks', 'routines', 'goals', 'calendar', 'reports'];
const panels = Object.fromEntries(pages.map((name) => [name, document.querySelector(`[data-page="${name}"]`)]));
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let currentPage = '';
let revealObserver;

function revealOnScroll(panel) {
  revealObserver?.disconnect();
  if (reducedMotion.matches || !('IntersectionObserver' in window)) return;
  const items = panel.querySelectorAll('.workspace-heading, .calendar-heading, .feature-panel, .goal-card, .report-metrics, .report-chart, .backup-panel, .calendar-layout');
  revealObserver = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-revealed');
      observer.unobserve(entry.target);
    }
  }, { threshold: .08, rootMargin: '0px 0px -24px 0px' });
  items.forEach((item) => {
    item.classList.remove('is-revealed');
    item.classList.add('scroll-reveal');
    revealObserver.observe(item);
  });
}

function showPage(name, scrollToBoard = false) {
  if (!pages.includes(name)) name = 'tasks';
  if (currentPage === name) {
    if (scrollToBoard) document.querySelector('.board').scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth', block: 'start' });
    else window.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    return;
  }
  const change = () => {
    for (const page of pages) panels[page].hidden = page !== name;
    document.querySelectorAll('[data-nav-page]').forEach((link) => {
      const active = link.dataset.navPage === name;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    currentPage = name;
    panels[name].classList.remove('page-enter');
    void panels[name].offsetWidth;
    panels[name].classList.add('page-enter');
    document.title = `${{ tasks: 'Задачи', routines: 'Рутины', goals: 'Цели', calendar: 'Календарь', reports: 'Отчёты' }[name]} — сегодня.`;
    window.scrollTo(0, 0);
    revealOnScroll(panels[name]);
  };
  change();
  if (scrollToBoard) requestAnimationFrame(() => document.querySelector('.board').scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth', block: 'start' }));
}

function route() {
  const hash = location.hash.slice(1);
  showPage(hash === 'task-board' ? 'tasks' : hash, hash === 'task-board');
}
window.todoNavigate = (name, scrollToBoard = false) => {
  if (location.hash === `#${name}`) showPage(name, scrollToBoard);
  else {
    location.hash = name;
    if (scrollToBoard) requestAnimationFrame(() => showPage(name, true));
  }
};
window.addEventListener('hashchange', route);
document.querySelectorAll('[data-nav-page]').forEach((link) => link.addEventListener('click', () => {
  if (location.hash === link.getAttribute('href')) showPage(link.dataset.navPage);
}));
route();
