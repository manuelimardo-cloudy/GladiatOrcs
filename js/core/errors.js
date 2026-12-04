// On-screen error panel.
(function () {
  let box,
    list,
    n = 0;
  const seen = {};
  function show(msg) {
    if (!box) {
      box = document.createElement('div');
      box.id = 'errbox';
      box.style.cssText =
        'position:fixed;left:8px;bottom:8px;z-index:99;max-width:min(520px,94vw);max-height:40vh;overflow:auto;background:rgba(90,10,10,.95);color:#fff;border:1px solid #ff7a7a;border-radius:8px;padding:6px 10px;font:12px/1.4 monospace;pointer-events:auto;box-shadow:0 2px 10px #000';
      box.innerHTML =
        '<div style="display:flex;justify-content:space-between;gap:10px;font-weight:bold;margin-bottom:4px"><span>⚠ Game errors</span><span id="errx" style="cursor:pointer">✕</span></div><div id="errl"></div>';
      (document.body || document.documentElement).appendChild(box);
      list = box.querySelector('#errl');
      box.querySelector('#errx').onclick = () => {
        box.style.display = 'none';
      };
    }
    if (seen[msg]) {
      seen[msg].c++;
      seen[msg].el.firstChild.textContent = '(x' + seen[msg].c + ') ';
      return;
    }
    if (++n > 20) {
      return;
    }
    const d = document.createElement('div');
    d.style.cssText =
      'border-top:1px solid rgba(255,255,255,.2);padding:3px 0;white-space:pre-wrap;word-break:break-word';
    d.innerHTML = '<b></b>';
    d.appendChild(document.createTextNode(msg));
    list.appendChild(d);
    seen[msg] = { c: 1, el: d };
    box.style.display = 'block';
    console.error(msg);
  }
  window.addEventListener(
    'error',
    (e) => {
      if (e.target && e.target !== window && e.target.src) {
        show('Failed to load: ' + e.target.src);
        return;
      }
      show(
        (e.message || 'Error') +
          '  — line ' +
          (e.lineno || '?') +
          ':' +
          (e.colno || '?') +
          (e.error && e.error.stack ? '\n' + String(e.error.stack).split('\n').slice(1, 3).join('\n') : '')
      );
    },
    true
  );
  window.addEventListener('unhandledrejection', (e) =>
    show('Unhandled rejection: ' + ((e.reason && e.reason.message) || e.reason))
  );
  window.gameError = show;
})();
