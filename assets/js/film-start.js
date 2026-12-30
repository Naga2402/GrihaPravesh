/* Safety net: if the film cannot load, the guest still gets the invitation card.
   Runs before film.js and needs nothing but the settings. */
(() => {
  const $ = (s) => document.querySelector(s);
  const file = location.protocol === 'file:';
  function card() {
    if (window.FILM || !window.GP) return;
    const cfg = GP.loadConfig(), guest = GP.readGuest(), lang = guest.lang || cfg.lang || 'te';
    const W = Object.assign({}, cfg.text.en, cfg.text[lang]);
    document.documentElement.lang = lang;
    document.documentElement.classList.add('nogl');
    document.querySelectorAll('[data-t]').forEach((e) => { e.textContent = W[e.dataset.t] || ''; });
    $('#who2').textContent = guest.name || W.guestFallback || '';
    $('#map').href = cfg.event.mapUrl || '#';
    $('#map').hidden = !cfg.event.mapUrl;
    ['#cal', '#more', '#tools'].forEach((s) => { $(s).hidden = true; });
    $('#card').inert = false;
    $('#again').onclick = () => location.reload();
    document.body.classList.add('done');
    if (file) {
      const n = $('#note');
      n.hidden = false;
      n.lang = 'en';
      n.textContent = 'The film cannot play from a file. In the project folder, double-click “Open invitation.bat”.';
    }
  }
  window.filmFailed = card;
  if (file) addEventListener('DOMContentLoaded', card);
  else setTimeout(card, 20000); // the film's code never arrived
})();
