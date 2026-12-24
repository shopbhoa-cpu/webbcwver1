'use strict';
// Engine riêng, chỉ chạy trên server.
const clean = s => s.replace(/[^BP]/g, '');
const flip = c => (c === 'B' ? 'P' : 'B');

/** Nạp chuỗi mới vào kho của một bàn. Args: table ({shoes}), seq (chuỗi của shoe hiện tại). Returns: table. Throws: không. */
function updateHistory(table, seq) {
  const last = table.shoes[table.shoes.length - 1];
  let same = 0;
  if (last) while (same < last.length && last[same] === seq[same]) same++;
  if (last && same >= last.length * 0.8) table.shoes[table.shoes.length - 1] = seq;
  else if (seq) table.shoes.push(seq);
  return table;
}

/** Nhận diện cầu và độ dài. Args: s (chuỗi B/P). Returns: {name, len, pick} hoặc null. Throws: không. */
function detectRoad(s) {
  const runs = s.match(/B+|P+/g);
  if (!runs) return null;
  const n = runs.map(r => r.length), last = s[s.length - 1];
  const c = n[n.length - 1], b = n[n.length - 2], a = n[n.length - 3];
  if (c >= 3) return { name: 'bệt', len: Math.min(c, 8), pick: last };
  let ones = 0;
  while (ones < n.length && n[n.length - 1 - ones] === 1) ones++;
  if (ones >= 4) return { name: '1-1', len: Math.min(ones, 8), pick: flip(last) };
  if (b === 2 && a === 2) return { name: '2-2', len: c, pick: c === 2 ? flip(last) : last };
  return null;
}

/** Độ dài từng cột cầu lớn. Args: s (chuỗi B/P). Returns: mảng số. Throws: không. */
const runLengths = s => (s.match(/B+|P+/g) || []).map(r => r.length);

/** Cầu phụ (Đại Nhãn k=1, Tiểu Lộ k=2, Gián k=3): chọn cửa cho ra màu đỏ. Args: s (chuỗi), k (1-3). Returns: "B", "P" hoặc null. Throws: không. */
function derivedPick(s, k) {
  const red = x => {
    const L = runLengths(s + x), c = L.length - 1, r = L[c] - 1;
    if (r === 0) return c - 1 - k >= 0 ? L[c - 1] === L[c - 1 - k] : null;
    return c - k >= 0 ? L[c - k] !== r : null;
  };
  const b = red('B'), p = red('P');
  return b === p || b === null || p === null ? null : b ? 'B' : 'P';
}

/** Bẻ bệt theo số lần bệt cùng độ dài từng gãy. Thiếu mẫu (<20) thì bẻ từ 6 tay. Args: hist (mảng chuỗi B/P). Returns: {pick, n, broke} hoặc null. Throws: không. */
function breakStreak(hist) {
  const cur = hist[hist.length - 1] || '', c = runLengths(cur).pop() || 0;
  if (c < 3) return null;
  let n = 0, broke = 0;
  hist.forEach((s, j) => {
    const L = runLengths(s);
    if (j === hist.length - 1) L.pop(); // cột đang chạy chưa biết kết quả
    for (const len of L) if (len >= c) { n++; if (len === c) broke++; }
  });
  const bend = n >= 20 ? broke / n > 0.5 : c >= 6, last = cur.slice(-1);
  return { pick: bend ? flip(last) : last, n, broke, bend };
}

/** Chạy toàn bộ engine. Args: hist (mảng chuỗi B/P). Returns: object tên -> "B", "P" hoặc null. Throws: không. */
function engines(hist) {
  const s = hist[hist.length - 1] || '', L = runLengths(s), last = s.slice(-1);
  if (!last) return {};
  const c = L[L.length - 1], prev = L.slice(0, -1);
  const shape = (a, b) => (prev.at(-1) === b && prev.at(-2) === a && c <= a) ? (c < a ? last : flip(last)) : null;
  let mb = 0, mp = 0;
  const key = s.slice(-4);
  if (key.length === 4) for (const h of hist)
    for (let i = h.indexOf(key); i >= 0 && i + 4 < h.length; i = h.indexOf(key, i + 1)) h[i + 4] === 'B' ? mb++ : mp++;
  const streak = breakStreak(hist);
  return {
    'Theo ván trước': last,
    'Cầu 1-1': L.length >= 3 && L.slice(-3).every(x => x === 1) ? flip(last) : null,
    'Cầu 2-2': shape(2, 2), 'Cầu 3-3': shape(3, 3),
    'Cầu 1-2': shape(1, 2), 'Cầu 2-1': shape(2, 1),
    'Đại Nhãn': derivedPick(s, 1), 'Tiểu Lộ': derivedPick(s, 2), 'Gián': derivedPick(s, 3),
    'Markov 4 tay': mb + mp >= 8 && mb !== mp ? (mb > mp ? 'B' : 'P') : null,
    'Bẻ bệt': streak && streak.pick
  };
}

/** Gộp phiếu các engine; đang bệt thì engine bẻ bệt quyết định. Args: shoes (mảng chuỗi của một bàn). Returns: {pick, road, samples}. Throws: không. */
function predictTable(shoes) {
  const hist = shoes.map(clean), e = engines(hist), st = breakStreak(hist);
  if (st) return { pick: st.pick, road: st.bend ? 'bẻ bệt' : 'theo bệt', samples: st.n };
  const v = Object.values(e).filter(Boolean), b = v.filter(x => x === 'B').length, p = v.length - b;
  const last = (hist[hist.length - 1] || '').slice(-1) || 'B';
  return { pick: b === p ? last : b > p ? 'B' : 'P', road: `${Math.max(b, p)}/${v.length} phiếu`, samples: v.length };
}

module.exports = { updateHistory, predictTable };
