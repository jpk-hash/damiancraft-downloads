(async () => {
  'use strict';
  const $ = s => document.querySelector(s), base = '../site-assets/';
  const schemes = ['A', 'B', 'C'];
  const names = { A: 'São Paulo · screenprint', B: 'Tokyo · arcade illustration', C: 'Zürich · graphic illustration' };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let games, artwork, choices = {}, enlarged = null;
  try {
    const responses = await Promise.all([fetch(base + 'games.json', {cache:'no-cache'}), fetch('artwork-v2.json', {cache:'no-cache'})]);
    if (responses.some(r => !r.ok)) throw Error();
    games = (await responses[0].json()).games;
    artwork = await responses[1].json();
    if (games.some(g => !g.external && !artwork.games[g.id])) throw Error('Missing illustration');
  } catch {
    $('#games').innerHTML = '<p>The cover collection could not load. Please reload this page.</p>';
    return;
  }
  const custom = games.filter(g => !g.external);
  try {
    const saved = JSON.parse(localStorage.getItem('wg-illustrated-cover-choices-v2') || '{}');
    for (const g of custom) if (schemes.includes(saved[g.id])) choices[g.id] = saved[g.id];
  } catch {}
  function save() {
    try { localStorage.setItem('wg-illustrated-cover-choices-v2', JSON.stringify(choices)); } catch {}
    $('#progress').textContent = `${Object.keys(choices).length} / ${custom.length} selected`;
  }
  function cover(g, s) {
    const cell = artwork.games[g.id][s], sheet = artwork.sheets[cell.sheet];
    return `<div class="thumb illustrated" style="--art-ratio:${sheet.width / 3} / ${sheet.height / 2}" role="img" aria-label="${esc(g.title)} — illustrated cover ${s}"><img src="${esc(cell.sheet)}" alt="" loading="lazy" decoding="async" style="left:${-cell.column * 100}%;top:${-cell.row * 100}%"></div>`;
  }
  function render() {
    const query = $('#search').value.toLowerCase(), direction = $('#direction').value;
    $('#games').classList.toggle('single', direction !== 'all');
    $('#games').innerHTML = games.filter(g => g.title.toLowerCase().includes(query)).map(g => {
      const official = !!g.external;
      const options = official
        ? `<article class="option official"><div class="thumb"><img src="${base + g.image}" alt="Official ${esc(g.title)} artwork" loading="lazy"></div><p class="official-note">Original artwork retained</p></article>`
        : schemes.map(s => `<article class="option ${s}${choices[g.id] === s ? ' selected' : ''}"${direction !== 'all' && direction !== s ? ' hidden' : ''}><button class="art-open" data-enlarge="${g.id}" data-style="${s}" aria-label="Enlarge ${esc(g.title)} cover ${s}">${cover(g,s)}<span class="enlarge-label" aria-hidden="true">↗</span></button><div class="caption"><span>${s} / ${names[s]}</span><button data-game="${g.id}" data-choice="${s}" aria-pressed="${choices[g.id] === s}">${choices[g.id] === s ? '✓ Selected' : 'Choose ' + s}</button></div></article>`).join('');
      return `<section class="game-row" id="${esc(g.id)}"><div class="row-head"><div><h2>${esc(g.title)}</h2><p>${official ? 'Official artwork · external game' : artwork.published?.[g.id] ? 'Live direction: '+artwork.published[g.id].design+' · three concepts to compare' : 'Three original illustrated cover concepts'}</p></div><a href="${esc(g.url)}" target="_blank" rel="noopener">Play game ↗</a></div><div class="options">${options}</div></section>`;
    }).join('') || '<p>No matching game.</p>';
    save();
  }
  $('#games').onclick = e => {
    const choose = e.target.closest('[data-choice]');
    if (choose) { choices[choose.dataset.game] = choose.dataset.choice; render(); return; }
    const zoom = e.target.closest('[data-enlarge]');
    if (!zoom) return;
    const g = games.find(g => g.id === zoom.dataset.enlarge), s = zoom.dataset.style;
    enlarged = {g,s};
    $('#art-title').textContent = `${g.title} · ${s}`;
    $('#art-body').innerHTML = cover(g,s);
    $('#art-choose').textContent = `Choose ${s} for ${g.title}`;
    $('#art-dialog').showModal();
  };
  $('#art-choose').onclick = () => {
    if (enlarged) choices[enlarged.g.id] = enlarged.s;
    $('#art-dialog').close(); render();
  };
  $('#art-close').onclick = () => $('#art-dialog').close();
  $('#art-dialog').onclick = e => { if (e.target === $('#art-dialog')) $('#art-dialog').close(); };
  $('#search').oninput = render;
  $('#direction').onchange = render;
  $('#reset').onclick = () => { choices = {}; render(); };
  const selection = () => custom.filter(g => choices[g.id]).map(g => ({id:g.id,title:g.title,design:choices[g.id],direction:names[choices[g.id]]}));
  const message = () => 'Webgames illustrated thumbnail choices\n\n' + selection().map(g => `${g.title}: ${g.design} — ${g.direction}`).join('\n');
  function notify(s) { $('#toast').textContent = s; $('#toast').hidden = false; setTimeout(() => $('#toast').hidden = true, 3200); }
  function showCopy() {
    if (!selection().length) { notify('Choose at least one cover first.'); return false; }
    $('#copy-panel').hidden = false; $('#choice-text').value = message(); return true;
  }
  $('#export').onclick = async () => {
    if (!showCopy()) return;
    try { await navigator.clipboard.writeText(message()); notify('Choices copied. Paste them in chat.'); }
    catch { $('#choice-text').focus(); $('#choice-text').select(); notify('Copy your selected covers from the text below.'); }
  };
  $('#download').onclick = () => {
    if (!showCopy()) return;
    const blob = new Blob([JSON.stringify({format:'webgames-illustrated-cover-shortlist-v2',choices:selection()},null,2)],{type:'application/json'});
    const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = 'webgames-thumbnail-choices.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url),1000);
  };
  $('#search').placeholder = `Search the ${games.length} games…`;
  $('#collection-count').textContent = `${custom.length} games · ${custom.length * 3} illustrated covers · ${games.length - custom.length} official artwork retained`;
  render();
})();
