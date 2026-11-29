// Reads the newest FPStrap release from GitHub, so a new release updates the site by itself:
// version numbers, the download button (direct .rar download) and the changelog.
(async function () {
  const host = location.hostname;
  if (!host.endsWith('.github.io')) return;           // local preview keeps the built-in content
  const owner = host.split('.')[0];
  const repo = location.pathname.split('/').filter(Boolean)[0] || host;

  let list;
  try {
    const r = await fetch(`https://api.github.com/repos/${owner}/${repo}/releases?per_page=8`, { headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) return;
    list = (await r.json()).filter(x => !x.draft && !x.prerelease);
  } catch { return; }
  if (!list.length) return;

  const latest = list[0], ver = latest.tag_name.replace(/^v/i, '');
  document.querySelectorAll('.js-ver').forEach(e => { e.textContent = ver; });

  const asset = latest.assets.find(a => /\.rar$/i.test(a.name)) || latest.assets[0];
  if (asset) {
    document.querySelectorAll('.js-dl').forEach(a => {
      a.href = asset.browser_download_url;
      a.setAttribute('download', asset.name);
      a.removeAttribute('rel');
    });
    const size = document.querySelector('.js-size');
    if (size) size.textContent = ` · ${Math.round(asset.size / 1048576)} MB`;
  }

  const box = document.getElementById('changelog');
  if (!box) return;
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  box.innerHTML = list.map((rel, i) => {
    const v = rel.tag_name.replace(/^v/i, '');
    const date = new Date(rel.published_at).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
    const items = (rel.body || '').split(/\r?\n/).map(l => l.trim()).filter(l => /^[-*] /.test(l)).map(l => `<li>${md(l.slice(2))}</li>`).join('');
    return `<details class="reveal in"${i === 0 ? ' open' : ''}><summary><span class="ver">${esc(v)}</span> ${date}${i === 0 ? ' <em class="new">YENİ</em>' : ''}</summary>`
      + (items ? `<ul>${items}</ul>` : '') + '</details>';
  }).join('');
})();
