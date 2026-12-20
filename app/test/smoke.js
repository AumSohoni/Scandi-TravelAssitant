// Smoke test: server starts, demo generate, approval gate, demo send.
const { spawn } = require('child_process');
const assert = require('assert');
const PORT = 3199, BASE = `http://localhost:${PORT}`;
async function req(path, opts = {}) {
  const r = await fetch(BASE + path, { headers: { 'Content-Type': 'application/json' }, ...opts });
  return { status: r.status, data: await r.json().catch(() => ({})) };
}
(async () => {
  const srv = spawn('node', ['server.js'], { cwd: __dirname + '/..', env: { ...process.env, PORT, N8N_WEBHOOK_URL: '', GMAIL_ACCESS_TOKEN: '', SMTP_HOST: '' } });
  try {
    for (let i = 0; i < 50; i++) { try { const h = await req('/api/health'); if (h.data.ok) break; } catch {} await new Promise(r => setTimeout(r, 200)); }
    const health = await req('/api/health'); assert.strictEqual(health.data.mode, 'demo'); console.log('✓ health/demo mode');
    const created = await req('/api/itineraries', { method: 'POST', body: JSON.stringify({ clientName: 'Test Client', clientEmail: 'test@example.com', origin: 'Riga', destination: 'Copenhagen', startDate: '2027-05-14', endDate: '2027-05-17', travellers: 2, budget: 1200, interests: 'food, design' }) });
    assert.strictEqual(created.status, 201); assert.strictEqual(created.data.status, 'draft');
    assert.ok(created.data.itinerary.days.length >= 3 && created.data.total > 0); console.log('✓ demo itinerary generated, total €' + created.data.total);
    const blocked = await req(`/api/itineraries/${created.data.id}/send`, { method: 'POST', body: '{}' });
    assert.strictEqual(blocked.status, 403); console.log('✓ approval gate blocks send before approve');
    const approved = await req(`/api/itineraries/${created.data.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'approved' }) });
    assert.strictEqual(approved.data.status, 'approved'); console.log('✓ human approval');
    const sent = await req(`/api/itineraries/${created.data.id}/send`, { method: 'POST', body: '{}' });
    assert.strictEqual(sent.data.status, 'sent'); assert.strictEqual(sent.data.sendResult.mode, 'demo-preview');
    console.log('✓ demo send after approval (preview saved)');
    const list = await req('/api/itineraries'); assert.ok(list.data.length >= 1); console.log('✓ saved quotes list');
    console.log('ALL SMOKE TESTS PASSED');
  } finally { srv.kill(); }
})().catch(e => { console.error('SMOKE TEST FAILED', e); process.exit(1); });
