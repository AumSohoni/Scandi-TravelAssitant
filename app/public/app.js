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
  const n = ++sceneSeq, g = 'g' + n;
  const night = !!info.aurora;
  const skyTop = night ? '#16241C' : '#7FA88F', skyMid = night ? '#2E4A3C' : '#B9D2B4', skyBot = night ? '#668C75' : '#EEF3DC';
  const pine = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})" fill="${c}">
    <rect x="-1.6" y="-7" width="3.2" height="8" fill="#4A3428"/>
    <path d="M0-34 L7-18 H3.4 L9-6 H-9 L-3.4-18 H-7 Z"/></g>`;
  const trees = [[18,196,1.15],[44,200,.85],[742,198,1.2],[716,202,.8],[770,204,.9],[96,204,.65],[676,205,.6]]
    .map(([x,y,s]) => pine(x,y,s,night?'#101d16':'#22382D')).join('');
  const house = (x, w, h, c, roof, lit) => {
    const y = 202 - h, cols = Math.max(2, Math.round(w / 26)), rows = Math.max(2, Math.round(h / 30));
    let win = '';
    for (let r = 0; r < rows; r++) for (let col = 0; col < cols; col++) {
      const wx = x + 10 + col * ((w - 20) / cols), wy = y + 16 + r * ((h - 34) / rows);
      const warm = (r * 3 + col + lit) % 3 !== 0;
      win += `<rect x="${wx.toFixed(1)}" y="${wy.toFixed(1)}" width="9" height="12" rx="1.5" fill="${warm ? '#FFE9A8' : '#DCE8DC'}" opacity="${warm ? .96 : .75}"/><rect x="${(wx+4).toFixed(1)}" y="${wy.toFixed(1)}" width="1.1" height="12" fill="${c}" opacity=".55"/>`;
    }
    return `<g>
      <rect x="${x+w-16}" y="${y-17}" width="8" height="15" fill="#6B4A3A"/><rect x="${x+w-18}" y="${y-19}" width="12" height="4" rx="1" fill="#4A3428"/>
      <path d="M${x-5} ${y+3} L${x+w/2} ${y-24} L${x+w+5} ${y+3} Z" fill="${roof}"/>
      <path d="M${x-5} ${y+3} L${x+w/2} ${y-24} L${x+w/2} ${y+3} Z" fill="#fff" opacity=".10"/>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>
      <rect x="${x+w-9}" y="${y}" width="9" height="${h}" fill="#1C2822" opacity=".14"/>
      <rect x="${x}" y="${y}" width="${w}" height="3" fill="#fff" opacity=".22"/>${win}
      <rect x="${x+w/2-7}" y="${202-24}" width="14" height="24" rx="6" fill="#2B211C"/><circle cx="${x+w/2+3.5}" cy="${202-12}" r="1.4" fill="#F3DFA7"/>
      <rect x="${x+3}" y="198" width="${w-6}" height="4" rx="2" fill="#1C2822" opacity=".22"/></g>`;
  };
  const specs = [[118,74,76],[198,62,98],[266,82,66],[354,58,108],[418,78,80],[502,64,94],[572,84,70]];
  const roofs = ['#33413A','#4A3428','#2E3B34','#51382C','#33413A','#423128','#2E3B34'];
  const houses = specs.map(([x,w,h],i) => house(x,w,h,info.houses[i%info.houses.length],roofs[i],i)).join('');
  const refl = specs.map(([x,w],i) => `<rect x="${x+6}" y="214" width="${w-12}" height="3" rx="1.5" fill="${info.houses[i%info.houses.length]}" opacity=".34"/>
    <rect x="${x+16}" y="223" width="${w-32}" height="2.4" rx="1.2" fill="#FFE9A8" opacity=".30"/>
    <rect x="${x+10}" y="231" width="${w-20}" height="2" rx="1" fill="#CFE3C4" opacity=".22"/>`).join('');
  const stars = night ? Array.from({length:42},(_,i)=>`<circle cx="${(i*67)%800}" cy="${12+(i*29)%86}" r="${i%5?1:1.7}" fill="#fff" opacity="${.35+(i%4)*.15}"/>`).join('') : '';
  const aurora = night ? `<g fill="none" stroke-linecap="round">
    <path d="M-30 84 C180 18 360 96 560 42 C670 14 760 34 840 8" stroke="#DDF59A" stroke-width="26" opacity=".20"/>
    <path d="M-30 78 C180 16 360 88 560 36 C670 10 760 28 840 4" stroke="#A8E6B0" stroke-width="12" opacity=".38"/>
    <path d="M-30 96 C200 38 390 112 590 58 C700 30 770 48 840 26" stroke="#CFE3C4" stroke-width="7" opacity=".30"/></g>` : '';
  const clouds = night ? '' : `<g fill="#FFFFFF">
    <g opacity=".72"><ellipse cx="150" cy="52" rx="62" ry="15"/><ellipse cx="190" cy="43" rx="42" ry="14"/><ellipse cx="112" cy="44" rx="34" ry="11"/></g>
    <g opacity=".5"><ellipse cx="520" cy="36" rx="74" ry="13"/><ellipse cx="566" cy="28" rx="44" ry="11"/></g>
    <g opacity=".38"><ellipse cx="356" cy="74" rx="52" ry="10"/></g></g>`;
  const birds = night ? '' : `<g stroke="#2E4A3C" stroke-width="2" fill="none" stroke-linecap="round" opacity=".65">
    <path d="M250 58 q7-7 14 0 q7-7 14 0"/><path d="M306 76 q5-5 11 0 q5-5 11 0"/><path d="M612 84 q6-6 12 0 q6-6 12 0"/></g>`;
  const snowCaps = `<g fill="#F7FAF2">
    <path d="M196 58 L226 88 L206 82 L192 92 L176 80 Z"/><path d="M452 42 L488 78 L462 70 L446 82 L428 68 Z"/>
    <path d="M664 66 L692 94 L672 88 L658 97 L646 86 Z"/></g>`;
  return `<svg class="scene" viewBox="0 0 800 260" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(info.city)}, ${esc(info.country)} harbour illustration">
  <defs>
    <linearGradient id="${g}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${skyTop}"/><stop offset=".55" stop-color="${skyMid}"/><stop offset="1" stop-color="${skyBot}"/></linearGradient>
    <radialGradient id="${g}sun"><stop offset="0" stop-color="#FFF6C9"/><stop offset=".45" stop-color="${info.sun}"/><stop offset="1" stop-color="${info.sun}" stop-opacity="0"/></radialGradient>
    <linearGradient id="${g}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3E5F4E"/><stop offset="1" stop-color="#16241C"/></linearGradient>
    <linearGradient id="${g}m1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5F8570"/><stop offset="1" stop-color="#33473B"/></linearGradient>
    <linearGradient id="${g}m2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2E4A3C"/><stop offset="1" stop-color="#1C2822"/></linearGradient>
    <filter id="${g}grain"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
  </defs>
  <rect width="800" height="260" fill="url(#${g}s)"/>${stars}${aurora}
  <circle cx="678" cy="58" r="72" fill="url(#${g}sun)" opacity="${night?.55:.9}"/>
  <circle cx="678" cy="58" r="${night?19:27}" fill="${night?'#F2F5E4':'#FFF3B0'}"/>
  ${night?'<circle cx="670" cy="52" r="16" fill="#16241C" opacity=".18"/>':''}${clouds}${birds}
  <path d="M-20 196 L96 104 L168 150 L196 58 L300 150 L372 96 L452 42 L560 148 L624 104 L664 66 L820 186 V260 H-20 Z" fill="url(#${g}m1)" opacity=".72"/>
  ${snowCaps}
  <path d="M-20 214 L70 140 L150 190 L238 116 L340 196 L438 128 L548 198 L640 138 L730 192 L820 150 V260 H-20 Z" fill="url(#${g}m2)" opacity=".88"/>
  <path d="M0 202 H800 V260 H0 Z" fill="url(#${g}w)"/>
  ${houses}${trees}
  <rect y="202" width="800" height="5" fill="#101d16" opacity=".55"/>
  ${refl}
  <g stroke="#DDF59A" stroke-linecap="round" opacity=".5"><path d="M28 220 h44M92 234 h58M668 218 h62M706 236 h48M330 244 h70"/></g>
  <g><rect x="52" y="210" width="118" height="5" rx="2" fill="#3A2A22"/>
    ${[62,92,122,152].map(x=>`<rect x="${x}" y="214" width="5" height="17" fill="#2B211C"/>`).join('')}
    <path d="M196 226 h58 l-10 13 h-38 Z" fill="#8A4B34"/><rect x="222" y="196" width="3" height="31" fill="#2B211C"/>
    <path d="M226 198 L226 224 L248 224 Z" fill="#F7F8F4"/><path d="M221 204 L221 224 L205 224 Z" fill="#DDF59A"/></g>
  <rect width="800" height="260" filter="url(#${g}grain)" opacity=".05"/>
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
    ${(() => { const bs = it.budgetStatus; if (!bs) return '';
      const cls = bs.state === 'within' ? 'banner-within' : bs.state === 'alternative' ? 'banner-alt' : 'banner-over';
      const head = bs.state === 'within' ? 'Within budget' : bs.state === 'alternative' ? 'Better dates for your budget' : 'Over budget';
      return `<div class="budget-banner ${cls}"><b>${head}</b><span>${esc(bs.message || (eur(q.total) + ' total vs ' + eur(q.trip.budget) + ' budget.'))}</span></div>`; })()}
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

// sliding bottom-nav indicator + scroll tracking
(function(){
  const nav=document.querySelector('.bottom-nav'); if(!nav) return;
  const links=[...nav.querySelectorAll('a[data-tab]')];
  let lockUntil=0;
  function setActive(i){ nav.style.setProperty('--i',i); nav.dataset.active=i;
    links.forEach(a=>a.classList.toggle('active',+a.dataset.tab===i)); }
  links.forEach(a=>a.addEventListener('click',()=>{ setActive(+a.dataset.tab); lockUntil=Date.now()+900; }));
  const targets=[[document.getElementById('top'),0],[document.getElementById('plan'),1],
    [document.getElementById('quoteCard'),1],[document.getElementById('saved'),2]].filter(([el])=>el);
  const io=new IntersectionObserver(es=>{ if(Date.now()<lockUntil) return;
    es.forEach(e=>{ if(e.isIntersecting && !e.target.hidden){
      const t=targets.find(([el])=>el===e.target); if(t) setActive(t[1]); }});
  },{rootMargin:'-35% 0px -55% 0px'});
  targets.forEach(([el])=>io.observe(el));
  setActive(1);
})();
