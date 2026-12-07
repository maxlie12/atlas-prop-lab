(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const poses = {
    shield: [{opacity: 1, transform: 'scale(.45)'}, {opacity: 0, transform: 'scale(1.7)'}],
    dash: [{opacity: .65, transform: 'translateX(-28px) skewX(-20deg)'}, {opacity: 0, transform: 'translateX(16px) skewX(-20deg)'}],
    charge: [{opacity: .8, transform: 'rotate(-36deg) scaleX(.3)'}, {opacity: 0, transform: 'rotate(-36deg) scaleX(1.6)'}],
    heal: [{opacity: .9, transform: 'scale(.3)'}, {opacity: 0, transform: 'scale(2)'}],
    click: [{opacity: 1, transform: 'scale(.5) rotate(45deg)'}, {opacity: 0, transform: 'scale(1.6) rotate(45deg)'}],
  };
  const shapes = {
    shield: {border: '3px solid #89d7ff', borderBottomColor: 'transparent', borderRadius: '65% 65% 18% 18%'},
    dash: {background: '#b4a4ff', boxShadow: '-10px 0 #7d6de899, -20px 0 #7d6de855', borderRadius: '2px'},
    charge: {height: '5px', background: '#ffcf73', boxShadow: '0 0 10px #ffcf73'},
    heal: {border: '3px double #8ef6bd', borderRadius: '50%', boxShadow: '0 0 10px #8ef6bd'},
    click: {width: '9px', height: '9px', border: '1px solid #f2ce87'},
  };
  function flash(kind, x, y) {
    if (motion.matches || document.hidden) return;
    document.querySelector(`[data-atlas-fx="${kind}"]`)?.remove();
    const mark = document.createElement('i');
    mark.dataset.atlasFx = kind;
    mark.setAttribute('aria-hidden', 'true');
    Object.assign(mark.style, {
      position: 'fixed', left: x + 'px', top: y + 'px', translate: '-50% -50%',
      width: '32px', height: '32px', boxSizing: 'border-box', pointerEvents: 'none', zIndex: '50',
      ...shapes[kind],
    });
    document.body.append(mark);
    const animation = mark.animate(poses[kind], {duration: kind === 'click' ? 180 : 440, easing: 'ease-out'});
    animation.finished.then(() => mark.remove(), () => mark.remove());
  }
  window.addEventListener('atlas-field-impact', ({detail}) => {
    if (detail?.kind !== 'accepted' || detail.action === 'BLOCK_END') return;
    const outcome = detail.outcome || {};
    const kind = outcome.healed ? 'heal' : outcome.blocking || outcome.teamShieldMs ? 'shield'
      : detail.fx === 'dash' ? 'dash' : detail.action === 'DRAW_READY' ? 'charge' : null;
    if (!kind) return;
    const role = outcome.healed?.target || detail.key;
    const token = [...document.querySelectorAll('#arenaTokens [data-role]')].find(element => element.dataset.role === role);
    const rect = token?.getBoundingClientRect();
    if (rect?.width && rect.height) flash(kind, rect.left + rect.width / 2, rect.top + rect.height / 2);
  });
  document.addEventListener('click', event => {
    if (event.detail && event.button === 0 && event.target.closest?.('button:not(:disabled), a[href], summary')) {
      flash('click', event.clientX, event.clientY);
    }
  });
  const clearEffects = () => document.querySelectorAll('[data-atlas-fx]').forEach(mark => mark.remove());
  motion.addEventListener('change', () => { if (motion.matches) clearEffects(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearEffects(); });
})();
