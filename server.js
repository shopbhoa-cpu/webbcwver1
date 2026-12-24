// Máy riêng: node server.js rồi mở http://localhost:8787. Lên host: npm start (Node 18+)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { updateHistory, predictTable } = require('./engine');
const API = process.env.API || 'http://185.181.63.89:26347/data';
const PAGE = path.join(__dirname, 'huyet-nguyet-baccarat.html');
const db = {}, score = { toi: [0, 0], api: [0, 0], banker: [0, 0] };
let snapshot = null;

/** Cập nhật một bàn. Args: t (bàn từ API). Returns: bàn kèm ai {pick, history}. Throws: không. */
function process1(t) {
  const d = db[t.table_name] ||= { shoes: [], seq: '', ai: { pick: '', history: [] }, shoeCount: 0 };
  const seq = t.result || '';
  if (seq && seq !== d.seq) {
    if (d.seq && seq.length === d.seq.length + 1 && seq.startsWith(d.seq) && !seq.endsWith('T'))
      for (const [who, pick] of [['toi', d.mine], ['api', d.api], ['banker', d.mine && 'B']])
        if (pick) { score[who][1]++; if (pick === seq.slice(-1)) score[who][0]++; }
    updateHistory(d, seq);
    d.shoes = d.shoes.slice(-40);
    const past = d.shoes.slice(0, -1), cur = d.shoes[d.shoes.length - 1], history = [];
    for (let i = 1; i < cur.length; i++) {
      const pick = predictTable([...past, cur.slice(0, i)]).pick, real = cur[i];
      history.push({ round: i + 1, pick, real, res: real === 'T' ? 'T' : pick === real ? 'W' : 'L' });
    }
    d.ai = { pick: predictTable(d.shoes).pick, history };
    d.seq = seq;
    d.mine = t.shuffle ? '' : d.ai.pick;
    d.api = t.shuffle ? '' : t.prediction;
  }
  return { ...t, ai: { pick: t.shuffle || !seq ? '' : d.ai.pick, history: seq ? d.ai.history : [] } };
}

async function poll() {
  try {
    const r = await fetch(API, { signal: AbortSignal.timeout(7000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const tables = (await r.json()).map(process1);
    snapshot = JSON.stringify({ tables, score });
  } catch (e) {
    console.error('Lỗi API:', e.message);
    snapshot = null;
  }
  setTimeout(poll, 3000);
}
poll();

http.createServer((req, res) => {
  if (req.url.split('?')[0] === '/data') {
    res.writeHead(snapshot ? 200 : 502, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(snapshot || '{}');
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(fs.readFileSync(PAGE));
}).listen(process.env.PORT || 8787, () => console.log('Server đang chạy, cổng ' + (process.env.PORT || 8787)));
