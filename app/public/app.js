const $ = s => document.querySelector(s);
const eur = n => '€' + Number(n || 0).toLocaleString('en-IE', { maximumFractionDigits: 0 });
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let current = null;

async function api(path, opts = {}) {
  const r = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...opts });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || r.status);
  return data;
}
function renderQuote(q) {
  current = q;
  $('#quoteCard').hidden = false;
  $('#status').textContent = q.status + (q.itinerary.mode === 'demo' ? ' · demo data' : '');
  const it = q.itinerary;
  $('#quoteView').innerHTML = `
    <h3>${esc(q.trip.destination)} for ${esc(q.trip.clientName)}</h3>
    <p>${esc(it.summary)}</p>
    <p><b>${esc(q.trip.startDate)} → ${esc(q.trip.endDate)}</b> · ${esc(q.trip.travellers)} travellers · budget ${eur(q.trip.budget)}</p>
    <h4>Flights</h4><ul>${it.flights.map(f => `<li>${esc(f.route)} — ${esc(f.detail)} — <b>${eur(f.price)}</b></li>`).join('')}</ul>
    <h4>Hotels</h4><ul>${it.hotels.map(h => `<li>${esc(h.name)} — ${esc(h.detail)} — <b>${eur(h.price)}</b></li>`).join('')}</ul>
    <h4>Day by day</h4>${it.days.map((d, i) => `<p><b>Day ${i + 1} — ${esc(d.title)}</b><br>${esc(d.plan)}</p>`).join('')}
    <h4>Budget</h4><table>${it.budget.map(b => `<tr><td>${esc(b.label)}</td><td>${eur(b.amount)}</td></tr>`).join('')}
    <tr><td><b>Total</b></td><td><b>${eur(q.total)}</b></td></tr></table>
    <p>${(it.tips || []).map(esc).join(' · ')}</p>`;
  $('#editSummary').value = it.summary;
  $('#editBudget').value = it.budget.map(b => `${b.label}:${b.amount}`).join('\n');
  $('#approveBtn').disabled = q.status !== 'draft';
  $('#sendBtn').disabled = q.status !== 'approved';
  $('#printLink').href = '/quote/' + q.id;
}
async function loadList() {
  const quotes = await api('/api/itineraries');
  $('#list').innerHTML = quotes.length ? quotes.map(q =>
    `<div class="quote-item" data-id="${q.id}"><b>${esc(q.trip.destination)}</b><span>${esc(q.trip.clientName)} · ${esc(q.trip.startDate)}</span><span>${eur(q.total)}</span><span class="badge">${q.status}</span></div>`).join('')
    : '<p>No quotes yet. Generate your first trip above.</p>';
  document.querySelectorAll('.quote-item').forEach(el => el.onclick = async () => renderQuote(await api('/api/itineraries/' + el.dataset.id)));
}
$('#tripForm').onsubmit = async e => {
  e.preventDefault();
  $('#formMsg').textContent = 'Generating…';
  try {
    const trip = Object.fromEntries(new FormData(e.target));
    renderQuote(await api('/api/itineraries', { method: 'POST', body: JSON.stringify(trip) }));
    $('#formMsg').textContent = 'Draft created. Review, edit, approve, then send.';
    loadList();
  } catch (err) { $('#formMsg').textContent = 'Error: ' + err.message; }
};
$('#saveEdit').onclick = async () => {
  const itinerary = { ...current.itinerary, summary: $('#editSummary').value,
    budget: $('#editBudget').value.split('\n').filter(Boolean).map(l => { const [label, amount] = l.split(':'); return { label: label.trim(), amount: +amount || 0 }; }) };
  renderQuote(await api('/api/itineraries/' + current.id, { method: 'PATCH', body: JSON.stringify({ itinerary }) }));
  $('#quoteMsg').textContent = 'Edits saved.'; loadList();
};
$('#approveBtn').onclick = async () => {
  renderQuote(await api('/api/itineraries/' + current.id, { method: 'PATCH', body: JSON.stringify({ status: 'approved' }) }));
  $('#quoteMsg').textContent = 'Approved by human. Ready to send.'; loadList();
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
