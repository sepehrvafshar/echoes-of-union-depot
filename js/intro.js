// Loading screen, shown once per browser session (like the other sepafshar.com projects).
// The bar follows time and real loading: it never reaches 100% before the first panorama is ready.

const FACTS = [
  ['Union Depot opened on <b>March 1, 1906</b>, with <b>22</b> trains a day.', 'Some of them ran to Mexico, a first for a U.S. union station.'],
  ['The rail yard could load <b>ten trains</b> at once.', 'Daniel Burnham did not make little plans.'],
  ['A Harvey Girl earned <b>$17.50</b> a month.', 'Plus room and board, and a one-year promise not to marry.'],
  ['In <b>1941</b> the red brick disappeared under stucco.', 'It took until 1981 to get it back.'],
  ['About <b>2,000</b> fans mobbed Elvis Presley here in 1960.', 'The benches survived. Mostly.'],
  ['In wartime, up to <b>30</b> troop trains a day rolled past.', 'Box lunches went in through the windows.'],
  ['On the National Register of Historic Places since <b>1975</b>.', 'Saved by people who would not let it go. Sound familiar?'],
];
const STEPS = ['Unlocking the waiting room…', 'Polishing the brass…', 'Waking the Stationmaster…', 'All aboard'];
const KEY = 'eoud-intro-v1';

export function runIntro(ready) {
  const root = document.documentElement;
  const el = document.getElementById('intro');
  if (!el || root.classList.contains('no-intro')) return Promise.resolve();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DUR = reduce ? 1800 : 4200;
  const bar = document.getElementById('intro-bar');
  const pct = document.getElementById('intro-pct');
  const step = document.getElementById('intro-step');
  const fact = document.getElementById('intro-fact');
  const order = [FACTS[0]].concat(FACTS.slice(1).sort(() => Math.random() - 0.5)).slice(0, 3);
  let loaded = false, done = false, shown = -1;
  const t0 = performance.now();
  ready.then(() => { loaded = true; }, () => { loaded = true; });
  setTimeout(() => { loaded = true; }, 12000);   // never block on a slow network

  return new Promise((resolve) => {
    const finish = () => {
      if (done) return;
      done = true;
      try { sessionStorage.setItem(KEY, '1'); } catch {}
      el.classList.add('out');
      setTimeout(() => { el.remove(); resolve(); }, reduce ? 10 : 620);
    };
    document.getElementById('intro-skip').addEventListener('click', finish);
    const tick = (now) => {
      if (done) return;
      let p = Math.min(1, (now - t0) / DUR);
      if (!loaded) p = Math.min(p, 0.92);
      const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      bar.style.width = (e * 100).toFixed(1) + '%';
      pct.textContent = Math.round(e * 100) + '%';
      step.textContent = STEPS[Math.min(STEPS.length - 1, Math.floor(p * (STEPS.length - 1) + 0.001))];
      const i = Math.min(order.length - 1, Math.floor(p * order.length));
      if (i !== shown) { shown = i; fact.innerHTML = `<p>${order[i][0]}<small>${order[i][1]}</small></p>`; }
      if (p >= 1 && loaded) setTimeout(finish, 350); else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    // rAF does not run in background tabs; make sure the game still opens.
    setTimeout(() => { if (!done && document.hidden) finish(); }, DUR + 13000);
  });
}
