// Guided tour: a spotlight walks through the controls before the first game.
// Steps: { title, text, target?: () => Element|null, before?: () => Promise, hand?: true }

const $ = (s) => document.querySelector(s);

export function runTour(steps, { onClose } = {}) {
  const root = $('#tour'), spot = $('#tour-spot'), card = root.querySelector('.tour-card');
  const title = $('#tour-title'), text = $('#tour-text'), prog = $('#tour-progress');
  const dots = $('#tour-dots'), next = $('#tour-next'), back = $('#tour-back'), live = $('#tour-live');
  let i = 0, hand = null, alive = true, raf = 0;
  const returnTo = document.activeElement;
  dots.innerHTML = steps.map(() => '<i></i>').join('');
  root.hidden = false;

  return new Promise((resolve) => {
    const place = () => {
      if (!alive) return;
      const st = steps[i];
      const target = st.target ? st.target() : null;
      const W = innerWidth, H = innerHeight;
      const cw = card.offsetWidth, ch = card.offsetHeight;
      if (target && target.getBoundingClientRect().width) {
        const r = target.getBoundingClientRect(), pad = 8;
        spot.classList.remove('none');
        Object.assign(spot.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px',
          borderRadius: (st.round ? '50%' : '16px') });
        // Card below the target if it fits, else above, else centered at the bottom.
        let top = r.bottom + 18;
        if (top + ch > H - 12) top = r.top - ch - 18;
        if (top < 12) top = H - ch - 16;
        const left = Math.max(12, Math.min(W - cw - 12, r.left + r.width / 2 - cw / 2));
        Object.assign(card.style, { left: left + 'px', top: top + 'px' });
      } else {
        spot.classList.add('none');
        Object.assign(card.style, { left: (W - cw) / 2 + 'px', top: Math.max(12, Math.min(H - ch - 12, st.hand ? H / 2 + 60 : (H - ch) / 2)) + 'px' });
      }
      raf = requestAnimationFrame(place);   // follow hotspots while the camera turns
    };

    const show = async (n) => {
      i = n;
      const st = steps[i];
      prog.textContent = `Step ${i + 1} of ${steps.length}`;
      title.textContent = st.title;
      text.innerHTML = st.text;
      live.textContent = `${st.title}. ${text.textContent}`;
      [...dots.children].forEach((d, k) => d.classList.toggle('on', k === i));
      back.disabled = i === 0;
      $('#tour-skip').style.visibility = i === steps.length - 1 ? 'hidden' : '';
      next.textContent = i === steps.length - 1 ? (st.finish || 'Start') : 'Next';
      if (hand) { hand.remove(); hand = null; }
      if (st.hand) {
        hand = document.createElement('div');
        hand.className = 'tour-hand';
        hand.innerHTML = '<svg viewBox="0 0 24 24" fill="#f3e8d4" stroke="#16110e" stroke-width="1.2" stroke-linejoin="round"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11m0-1.5a1.5 1.5 0 0 1 3 0V11m0-.5a1.5 1.5 0 0 1 3 0v4.5c0 3.6-2.4 6-6 6h-1c-2.2 0-3.6-1-4.8-2.7L3.6 14a1.5 1.5 0 0 1 2.4-1.8L9 15"/></svg>';
        root.append(hand);
      }
      if (st.before) await st.before();
      next.focus({ preventScroll: true });
    };

    const close = (completed) => {
      alive = false;
      cancelAnimationFrame(raf);
      if (hand) hand.remove();
      root.hidden = true;
      document.removeEventListener('keydown', onKey, true);
      if (returnTo && returnTo.focus && document.contains(returnTo)) returnTo.focus({ preventScroll: true });
      if (onClose) onClose(completed);
      resolve(completed);
    };
    const onKey = (e) => {
      if (root.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(false); }
      else if (e.key === 'ArrowRight' || e.key === 'Enter' && e.target === document.body) { e.preventDefault(); e.stopPropagation(); go(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); go(-1); }
      else if (e.key === 'Tab') {
        const f = [...card.querySelectorAll('button:not([disabled])')];
        const k = f.indexOf(document.activeElement);
        if (e.shiftKey && k <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && k === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    };
    const go = (d) => {
      const n = i + d;
      if (n < 0) return;
      if (n >= steps.length) close(true); else show(n);
    };
    next.onclick = () => go(1);
    back.onclick = () => go(-1);
    $('#tour-skip').onclick = () => close(false);
    $('#tour-close').onclick = () => close(false);
    document.addEventListener('keydown', onKey, true);
    show(0);
    place();
  });
}
