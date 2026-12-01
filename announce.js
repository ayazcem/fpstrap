// Announcements written in the bot's web panel (FPStrap tab). The same duyurular.json feeds the app.
// Shows the newest unread ones in a card at the bottom right; "Kapat" remembers them in this browser.
(async function () {
  const KEY = 'fpstrap-okunan-duyurular';
  const TUR = { bilgi: 'Duyuru', onemli: 'Önemli duyuru', guncelleme: 'Güncelleme' };
  let read = [];
  try { read = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { read = []; }

  let list;
  try {
    const r = await fetch(`duyurular.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return;
    list = ((await r.json()).duyurular || []).filter(d => d && d.id && !read.includes(String(d.id)));
  } catch { return; }
  if (!list.length) return;

  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const box = document.createElement('aside');
  box.className = 'announce';
  box.setAttribute('role', 'status');
  document.body.append(box);

  let i = 0;
  function show() {
    const d = list[i];
    const date = d.tarih ? new Date(d.tarih).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }) : '';
    box.className = 'announce ' + (TUR[d.tur] ? d.tur : 'bilgi');
    box.innerHTML = `<div class="announce-head"><span class="announce-dot"></span>${esc(TUR[d.tur] || TUR.bilgi)}`
      + `<span class="announce-date">${esc(date)}</span></div>`
      + `<strong>${esc(d.baslik)}</strong><p>${esc(d.mesaj)}</p>`
      + `<div class="announce-actions">${list.length > 1 ? `<span class="announce-count">${i + 1} / ${list.length}</span>` : ''}`
      + `<button type="button" class="announce-close">${i < list.length - 1 ? 'Sonraki' : 'Kapat'}</button></div>`;
    box.querySelector('.announce-close').onclick = () => {
      read.push(String(d.id));
      try { localStorage.setItem(KEY, JSON.stringify(read.slice(-60))); } catch { /* private mode */ }
      if (++i < list.length) { show(); return; }
      box.classList.add('out');
      setTimeout(() => box.remove(), 400);
    };
  }
  show();
  // After the intro animation, so the card is not hidden behind it.
  setTimeout(() => box.classList.add('in'), location.search.includes('still') ? 0 : 2600);
})();
