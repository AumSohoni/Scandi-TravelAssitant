const $ = s => document.querySelector(s);
const eur = n => '€' + Number(n || 0).toLocaleString('en-IE', { maximumFractionDigits: 0 });
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let current = null;

/* ---------- destinations, flags & scenic art ---------- */
const DESTINATIONS = [
  { city: 'Copenhagen', country: 'Denmark', code: 'DK', sky: ['#668C75', '#DDF59A'], sun: '#F3DFA7', hills: '#1C2822', houses: ['#c96f4a', '#e0a458', '#a85438', '#d9b96a', '#b87355'] },
  { city: 'Stockholm', country: 'Sweden', code: 'SE', sky: ['#668C75', '#CFE3C4'], sun: '#DDF59A', hills: '#1C2822', houses: ['#d98e4a', '#b8542f', '#e6c15c', '#a63d2a', '#cf7a45'] },
  { city: 'Oslo', country: 'Norway', code: 'NO', sky: ['#668C75', '#CFE3C4'], sun: '#DDF59A', hills: '#1C2822', houses: ['#e8e3d5', '#c8553d', '#e9b44c', '#8aa8c8', '#d96c47'] },
  { city: 'Bergen', country: 'Norway', code: 'NO', sky: ['#668C75', '#CFE3C4'], sun: '#DDF59A', hills: '#1C2822', houses: ['#c0392b', '#e67e22', '#ecf0f1', '#d4a017', '#a93226'] },
  { city: 'Helsinki', country: 'Finland', code: 'FI', sky: ['#668C75', '#CFE3C4'], sun: '#DDF59A', hills: '#1C2822', houses: ['#e8e3d5', '#d9c9a3', '#b8c9d9', '#e6d7b8', '#cbb98a'] },
  { city: 'Reykjavik', country: 'Iceland', code: 'IS', sky: ['#668C75', '#CFE3C4'], sun: '#DDF59A', hills: '#1C2822', houses: ['#c0392b', '#e67e22', '#f1c40f', '#2e86ab', '#e8e3d5'], aurora: true },
  { city: 'Tromsø', country: 'Norway', code: 'NO', sky: ['#668C75', '#CFE3C4'], sun: '#DDF59A', hills: '#1C2822', houses: ['#e8e3d5', '#c8553d', '#e9b44c', '#8aa8c8', '#d96c47'], aurora: true, snow: true },
  { city: 'Rovaniemi', country: 'Finland', code: 'FI', sky: ['#668C75', '#CFE3C4'], sun: '#DDF59A', hills: '#1C2822', houses: ['#a93226', '#e8e3d5', '#7a4a2b', '#c8553d', '#e9b44c'], aurora: true, snow: true },
];
const ORIGIN_FLAGS = { riga: 'LV', latvia: 'LV', tallinn: 'EE', estonia: 'EE' };
function destInfo(dest) {
  const d = String(dest || '').toLowerCase();
  return DESTINATIONS.find(x => d.includes(x.city.toLowerCase().replace('ø', 'o')) || d.includes(x.city.toLowerCase()))
    || DESTINATIONS.find(x => d.includes(x.country.toLowerCase()))
    || { city: dest || 'Scandinavia', country: 'Scandinavia', code: 'SE', sky: ['#668C75', '#DDF59A'], sun: '#F3DFA7', hills: '#1C2822', houses: ['#c96f4a', '#e0a458', '#a85438', '#d9b96a', '#b87355'] };
}
function flagSVG(code) {
  const cross = (bg, v, h, w = 9) => `<rect width="60" height="44" fill="${bg}"/><rect x="17" width="${w}" height="44" fill="${v}"/><rect y="${22 - w / 2}" width="60" height="${w}" fill="${h}"/>`;
  const flags = {
    DK: cross('#c8102e', '#fff', '#fff'),
    SE: cross('#006aa7', '#fecc00', '#fecc00'),
    FI: cross('#fff', '#002f6c', '#002f6c', 11),
    NO: `<rect width="60" height="44" fill="#ba0c2f"/>${cross('none', '#fff', '#fff', 15).replace(/<rect width="60" height="44" fill="none"\/>/, '')}<rect x="20" width="9" height="44" fill="#00205b"/><rect y="17.5" width="60" height="9" fill="#00205b"/>`,
    IS: `<rect width="60" height="44" fill="#02529c"/><rect x="14" width="15" height="44" fill="#fff"/><rect y="14.5" width="60" height="15" fill="#fff"/><rect x="17" width="9" height="44" fill="#dc1e35"/><rect y="17.5" width="60" height="9" fill="#dc1e35"/>`,
    LV: `<rect width="60" height="44" fill="#9e1b32"/><rect y="17.6" width="60" height="8.8" fill="#fff"/>`,
    EE: `<rect width="60" height="44" fill="#0072ce"/><rect y="14.7" width="60" height="14.7" fill="#000"/><rect y="29.3" width="60" height="14.7" fill="#fff"/>`,
  };
  return `<span class="flag" aria-hidden="true"><svg viewBox="0 0 60 44" preserveAspectRatio="none">${flags[code] || flags.SE}</svg></span>`;
}
let sceneSeq = 0;
function sceneSVG(info) {
  const id = 'sky' + (++sceneSeq);
  const houses = info.houses.map((c, i) => {
    const x = 70 + i * 150, h = 52 + (i % 3) * 16;
    return `<g><rect x="${x}" y="${196 - h}" width="86" height="${h}" fill="${c}"/><path d="M${x - 6} ${196 - h} L${x + 43} ${168 - h} L${x + 92} ${196 - h} Z" fill="#1C2822"/>
      <rect x="${x + 14}" y="${182 - h}" width="13" height="16" fill="#DDF59A"/><rect x="${x + 38}" y="${182 - h}" width="13" height="16" fill="#F7F8F4"/><rect x="${x + 60}" y="${182 - h}" width="13" height="16" fill="#DDF59A"/></g>`;
  }).join('');
  const aurora = info.aurora ? `<path d="M-20 70 Q220 10 460 55 T900 35" stroke="#DDF59A" stroke-width="17" fill="none" opacity=".5" stroke-linecap="round"/>
    <path d="M-20 92 Q260 35 520 78 T900 58" stroke="#CFE3C4" stroke-width="11" fill="none" opacity=".45" stroke-linecap="round"/>` : '';
  const snow = info.snow ? `<path d="M0 150 L150 82 L265 150 L390 72 L520 150 L660 88 L800 150 V230 H0 Z" fill="#eaf3fb"/>
    <path d="M390 72 L425 96 L390 106 L356 94 Z" fill="#fff"/>` : '';
  return `<svg class="scene" viewBox="0 0 800 230" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(info.city)}, ${esc(info.country)} illustration">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${info.sky[0]}"/><stop offset="1" stop-color="${info.sky[1]}"/></linearGradient></defs>
    <rect width="800" height="230" fill="url(#${id})"/>${aurora}
    <circle cx="688" cy="52" r="30" fill="${info.sun}"/><circle cx="688" cy="52" r="44" fill="${info.sun}" opacity=".25"/>
    <path d="M0 158 L140 84 L255 158 L380 66 L515 158 L645 92 L800 158 V230 H0 Z" fill="${info.hills}" opacity=".82"/>${snow}
    ${houses}
    <rect y="196" width="800" height="34" fill="#2E4A3C"/>
    <path d="M0 208 q40-10 80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0" stroke="#DDF59A" stroke-width="4" fill="none" opacity=".85"/>
    <path d="M0 221 q40-9 80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0" stroke="#CFE3C4" stroke-width="3" fill="none" opacity=".7"/>
  </svg>`;
}
const ICONS = {
  plane: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4Z"/></svg>',
  bed: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8"/><path d="M4 10V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4"/><path d="M2 17h20"/></svg>',
  map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z"/><path d="M9 4v14M15 6v14"/></svg>',
  wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1"/><circle cx="16.5" cy="14" r="1" fill="currentColor"/></svg>',
  bulb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.4 1 2.3h6c0-.9.4-1.8 1-2.3A7 7 0 0 0 12 2Z"/></svg>',
};

/* ---------- api + rendering ---------- */
async function api(path, opts = {}) {
  const r = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...opts });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || r.status);
  return data;
}
function renderQuote(q) {
  current = q;
  $('#quoteCard').hidden = false;
  const statusEl = $('#status');
  statusEl.textContent = q.status + (q.itinerary.mode === 'demo' ? ' · demo data' : ' · live prices');
  statusEl.className = 'badge badge-' + q.status;
  const it = q.itinerary;
  const info = destInfo(q.trip.destination);
  const under = q.trip.budget ? q.trip.budget - q.total : null;
  $('#quoteView').innerHTML = `
    <div class="quote-hero">${sceneSVG(info)}
      <div class="quote-hero-text">
        <div class="where">${flagSVG(info.code)} ${esc(info.country)}</div>
        <h3>${esc(q.trip.destination)} for <em>${esc(q.trip.clientName)}</em></h3>
      </div>
    </div>
    <div class="sheet">
    <div class="meta">
      <span><small>Route</small>${esc(q.trip.origin || 'Riga')} → ${esc(q.trip.destination)}</span>
      <span><small>Dates</small>${esc(q.trip.startDate)} → ${esc(q.trip.endDate)}</span>
      <span><small>Travellers</small>${esc(q.trip.travellers)}</span>
      <span><small>Budget</small>${eur(q.trip.budget)}</span>
    </div>
    <p class="summary">${esc(it.summary)}</p>
    <div class="qsec"><h4>${ICONS.plane} Flights</h4>
      <div class="option-grid">${it.flights.map((f, i) => `
        <article class="option">${i === 0 ? '<span class="tag">Scandi pick</span>' : ''}
          <b class="name">${esc(f.route)}</b><p>${esc(f.detail)}</p>
          <div class="price">${eur(f.price)} <small>total</small></div></article>`).join('')}</div></div>
    <div class="qsec"><h4>${ICONS.bed} Hotels</h4>
      <div class="option-grid">${it.hotels.map((h, i) => `
        <article class="option"><span class="tag">${i === 0 ? 'Comfort pick' : 'Budget pick'}</span>
          <b class="name">${esc(h.name)}</b><p>${esc(h.detail)}</p>
          <div class="price">${eur(h.price)} <small>total stay</small></div></article>`).join('')}</div></div>
    <div class="qsec"><h4>${ICONS.map} Day by day</h4>
      <ol class="timeline">${it.days.map((d, i) => `
        <li><span class="day-num">${i + 1}</span><b>${esc(d.title)}</b><p>${esc(d.plan)}</p></li>`).join('')}</ol></div>
    <div class="qsec"><h4>${ICONS.wallet} Quote</h4>
      <table class="budget-table">${it.budget.map(b => `<tr><td>${esc(b.label)}</td><td>${eur(b.amount)}</td></tr>`).join('')}
      <tr class="total"><td>Total</td><td>${eur(q.total)}</td></tr></table>
      ${under != null ? `<p class="budget-note">${under >= 0 ? eur(under) + ' under the client budget. Nice.' : eur(-under) + ' over the client budget — trim before sending.'}</p>` : ''}</div>
    ${(it.tips || []).length ? `<div class="qsec"><h4>${ICONS.bulb} Good to know</h4><div class="tips">${it.tips.map(t => `<span>${esc(t)}</span>`).join('')}</div></div>` : ''}
    </div>`;
  $('#editSummary').value = it.summary;
  $('#editBudget').value = it.budget.map(b => `${b.label}:${b.amount}`).join('\n');
  $('#approveBtn').disabled = q.status !== 'draft';
  $('#sendBtn').disabled = q.status !== 'approved';
  $('#printLink').href = '/quote/' + q.id;
  $('#stickyPrice').innerHTML = '<small>Total</small>' + eur(q.total);
  $('#quoteCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
async function loadList() {
  const quotes = await api('/api/itineraries');
  $('#list').innerHTML = quotes.length ? quotes.map(q => {
    const info = destInfo(q.trip.destination);
    return `<div class="quote-item" data-id="${q.id}">${flagSVG(info.code)}
      <div><b>${esc(q.trip.destination)}</b><div class="who">${esc(q.trip.clientName)} · ${esc(q.trip.startDate)}</div></div>
      <span class="amount">${eur(q.total)}</span><span class="badge badge-${q.status}">${q.status}</span></div>`;
  }).join('') : '<p class="empty">No quotes yet. Ask Scandi to plan your first trip above.</p>';
  document.querySelectorAll('.quote-item').forEach(el => el.onclick = async () => renderQuote(await api('/api/itineraries/' + el.dataset.id)));
}

/* ---------- destination chips + flag preview ---------- */
function updateDestFlag() {
  const v = $('#destinationInput').value.trim();
  const el = $('#destFlag');
  if (!v) { el.innerHTML = ''; return; }
  const info = destInfo(v);
  el.innerHTML = flagSVG(info.code) + esc(info.country);
}
$('#destChips').innerHTML = DESTINATIONS.map(d =>
  `<button type="button" class="chip" data-city="${esc(d.city)}">${flagSVG(d.code)}${esc(d.city)}</button>`).join('');
document.querySelectorAll('.chip').forEach(chip => chip.onclick = () => {
  $('#destinationInput').value = chip.dataset.city;
  updateDestFlag();
  $('#tripForm').scrollIntoView({ behavior: 'smooth', block: 'center' });
});
$('#destinationInput').addEventListener('input', updateDestFlag);

/* ---------- actions (unchanged API flow) ---------- */
$('#tripForm').onsubmit = async e => {
  e.preventDefault();
  const btn = e.target.querySelector('.generate');
  btn.classList.add('loading'); btn.disabled = true;
  $('#formMsg').textContent = 'Scandi is checking live flights & hotels…';
  try {
    const trip = Object.fromEntries(new FormData(e.target));
    renderQuote(await api('/api/itineraries', { method: 'POST', body: JSON.stringify(trip) }));
    $('#formMsg').textContent = 'Draft ready. Review it, tweak anything, approve, then send.';
    loadList();
  } catch (err) { $('#formMsg').textContent = 'Error: ' + err.message; }
  finally { btn.classList.remove('loading'); btn.disabled = false; }
};
$('#saveEdit').onclick = async () => {
  const itinerary = { ...current.itinerary, summary: $('#editSummary').value,
    budget: $('#editBudget').value.split('\n').filter(Boolean).map(l => { const [label, amount] = l.split(':'); return { label: label.trim(), amount: +amount || 0 }; }) };
  renderQuote(await api('/api/itineraries/' + current.id, { method: 'PATCH', body: JSON.stringify({ itinerary }) }));
  $('#quoteMsg').textContent = 'Edits saved.'; loadList();
};
$('#approveBtn').onclick = async () => {
  renderQuote(await api('/api/itineraries/' + current.id, { method: 'PATCH', body: JSON.stringify({ status: 'approved' }) }));
  $('#quoteMsg').textContent = 'Approved by you. Ready to send.'; loadList();
};
$('#sendBtn').onclick = async () => {
  try {
    const q = await api('/api/itineraries/' + current.id + '/send', { method: 'POST', body: '{}' });
    renderQuote(q);
    $('#quoteMsg').textContent = q.sendResult.mode === 'demo-preview'
      ? `Demo mode: email preview saved (${q.sendResult.previewFile}), nothing sent.`
      : `Sent to ${q.sendResult.to} via ${q.sendResult.mode}.`;
    loadList();
  } catch (err) { $('#quoteMsg').textContent = 'Error: ' + err.message; }
};
api('/api/health').then(h => $('#mode').textContent = h.mode + ' · email ' + h.email).catch(() => {});
const today = new Date(); const fmt = d => d.toISOString().slice(0, 10);
document.querySelector('[name=startDate]').value = fmt(new Date(today.getTime() + 30 * 864e5));
document.querySelector('[name=endDate]').value = fmt(new Date(today.getTime() + 33 * 864e5));
loadList();
