/* 魔法數學座位表：排座規則（2026-12-20 從 index.html 搬出來，網頁和電腦浩克「排明天.cjs」共用同一份）
   SUNNY 12/20：座位要前一天排好、有空再看 → 浩克每晚照同一套規則先排草稿，SUNNY 按確定。
   規則只能改這裡；改完跑 程式碼\座位表\測試\全測.cjs 全過才 push。
   瀏覽器：<script src="seat_core.js"> → window.SeatCore；node：require('./seat_core.js') */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SeatCore = factory();
})(typeof self !== "undefined" ? self : this, function () {

/* ---------------- 座位配置 ---------------- */
const LAYOUT = [
  { r:0, c:3, p:9 }, { r:0, c:6, p:5 }, { r:0, c:7, p:5 },
  { r:1, c:1, p:4 }, { r:1, c:2, p:3 }, { r:1, c:3, p:2 },
  { r:1, c:5, p:1 }, { r:1, c:6, p:1 }, { r:1, c:7, p:1 }, { r:1, c:8, p:1 },
  { r:2, c:0, p:7 }, { r:2, c:1, p:6 }, { r:2, c:2, p:3 }, { r:2, c:3, p:2 },
  { r:2, c:5, p:1 }, { r:2, c:6, p:1 }, { r:2, c:7, p:1 }, { r:2, c:8, p:1 },
  { r:3, c:0, p:8 }, { r:3, c:1, p:6 }, { r:3, c:2, p:3 }, { r:3, c:3, p:3 },
  { r:3, c:5, p:2 }, { r:3, c:6, p:2 }, { r:3, c:7, p:4 }, { r:3, c:8, p:4 },
].map(s => ({ ...s, id: `${s.r}-${s.c}` }));
const FRONT_ROWS = [0, 1];

/* 座位瞬移卡（2026-12-09 起，12/10 晚 SUNNY 精簡）：家長用手機換卡時點教室圖選位子（存「B4」＝A 排最靠電視、每排從左數，2026-12-16 起），
   一週一張、指定這週第二堂。這裡讀各班點數後台（POST mode seats＋管理密碼，只給綽號）；那一堂把孩子釘在選的位子（跟 SUNNY 的釘選衝突時卡優先），
   其他人照常亂數排。那堂有來上課後台就標已用。教室圖跟點數頁 points/ 的 SEATS 一樣，改教室要兩邊一起改 */
const POINTS_API = {
  g3:  "https://script.google.com/macros/s/AKfycbxSHBtA4ROD4VT6JHD89K68ZCq-l8QAbAjMa8n4LCacEurO1hWzhrPn80TuTGGLz1fM/exec",
  g4:  "https://script.google.com/macros/s/AKfycbx5jschGhp3mGCpd1cYjyuwpennPMy4Jtal5D4UwTcHNUR73UTDRKWY2qvz-Onad7c9/exec",
  g5a: "https://script.google.com/macros/s/AKfycbxRuk91euI5oRC0fLQE5dJBZYvoR5c3Mf33iLb-_yGKFy1gxvSTTrnfzuUMp1UN6XOx_w/exec",
  g5b: "https://script.google.com/macros/s/AKfycbxTqrjL43ZD31zvDHQxLAnpxq9FyXF87ns56Q_mVPbel4RiRj4I1A2GUCkWbN8i8dm12Q/exec",
  g6:  "https://script.google.com/macros/s/AKfycbwn28KPuFu0erkWkglmI0fp0bPISwoWqhV50OJAgZi4HnjOSsKBXSrdVBIFAClLpVG5Lg/exec",
};
/* 2026-12-10 SUNNY：B 排最左那格（1-1）沒辦法給學生坐（點數頁 points/ 的 NO_SEAT 是同一格，改要兩邊一起改） */
const BLOCKED = ["1-1"];
/* 2026-12-16 SUNNY：位子說法＝電影院式 A1～D8（A 排最靠電視、每排從左數，✕ 不編號）；舊說法「第N排第M個」也認得 */
const ROWS = "ABCD";
const seatLabel = id => { const s = LAYOUT.find(x => x.id === id); return ROWS[s.r] + LAYOUT.filter(x => x.r === s.r && x.c <= s.c && !BLOCKED.includes(x.id)).length; };
const oldLabel = s => `第${s.r+1}排第${LAYOUT.filter(x => x.r === s.r && x.c <= s.c).length}個`;
const SEAT_OF = Object.fromEntries([...LAYOUT.map(s => [oldLabel(s), s.id]), ...LAYOUT.filter(s => !BLOCKED.includes(s.id)).map(s => [seatLabel(s.id), s.id])]);
const seatNorm = v => { const id = SEAT_OF[v]; return id && !BLOCKED.includes(id) ? seatLabel(id) : v; };
const OPEN_LAYOUT = LAYOUT.filter(s => !BLOCKED.includes(s.id));

/* 座位瞬移卡的 key：t＝指定哪一堂＋位子（SUNNY 在點數管理頁改位子 → key 變 → 自動搬）；舊格式（沒有位子）也算排過 */
const cardKey0 = x => `${x.nick}|${x.d}${x.t ? '|' + x.t : ''}`;
const cardKey = x => `${cardKey0(x)}|${seatNorm(x.seat)}`;
const normCards = a => (a || []).map(x => ({ ...x, seat: seatNorm(x.seat) }));
const normKey = k => { const i = k.lastIndexOf("|"); return i < 0 ? k : k.slice(0, i + 1) + seatNorm(k.slice(i + 1)); };

const blank = () => ({
  namesText:"", shortText:"", seats:{}, pinned:[], groups:[], priorities:{},
  girlsText:"", girlOnlyText:"", apartText:"", noteText:"", cardDone:[],
});

const parseNames = t => t.split(/[\n,，、\s]+/).map(s=>s.trim()).filter(Boolean);
const seatAt = (r,c) => LAYOUT.find(s => s.r===r && s.c===c);
/* 左右鄰座：同一列、隔壁一格；走道（第 4 欄）兩側也算隔壁 */
const sideCol = (c, dir) => { const n = c + dir; return n === 4 ? n + dir : n; };
const NEIGHBORS = Object.fromEntries(LAYOUT.map(s =>
  [s.id, [seatAt(s.r,sideCol(s.c,-1)), seatAt(s.r,sideCol(s.c,1))].filter(Boolean).map(x => x.id)]));
/* 每一對左右鄰座（算一次） */
const PAIRS = LAYOUT.map(st => { const right = seatAt(st.r, sideCol(st.c, 1)); return right ? [st.id, right.id] : null; }).filter(Boolean);

const parseRules = d => {
  const girlOnly = new Set(parseNames(d.girlOnlyText || ""));
  const girls = new Set([...parseNames(d.girlsText || ""), ...girlOnly]);
  const apart = (d.apartText || "").split("\n").map(parseNames).filter(g => g.length >= 2);
  return { girls, girlOnly, apart };
};

/* 找出所有違反條件的地方：{ seats:[座位id], msg } */
const findIssues = (seats, rules) => {
  const out = [];
  Object.entries(seats).forEach(([id, name]) => {
    if (!name || !rules.girlOnly.has(name)) return;
    const bad = NEIGHBORS[id].filter(n => seats[n] && !rules.girls.has(seats[n]));
    if (bad.length) out.push({ seats:[id, ...bad], msg:`${name} 旁邊要女生（現在是 ${bad.map(n => seats[n]).join("、")}）` });
  });
  PAIRS.forEach(([x, y]) => {
    const a = seats[x], b = seats[y];
    if (a && b && rules.apart.some(g => g.includes(a) && g.includes(b)))
      out.push({ seats:[x, y], msg:`${a}、${b} 不能坐在一起` });
  });
  return out;
};

const swapIn = (s, a, b) => {
  const x = s[a], y = s[b];
  if (y) s[a] = y; else delete s[a];
  if (x) s[b] = x; else delete s[b];
};

/* 在可移動的座位之間兩兩互換，直到沒有違規或再也改善不了 */
const repair = (seats, rules, movable, canSwap) => {
  let s = { ...seats };
  let cost = findIssues(s, rules).length;
  for (let iter = 0; iter < 60 && cost > 0; iter++) {
    let best = null;
    for (let i = 0; i < movable.length; i++) for (let j = i+1; j < movable.length; j++) {
      const a = movable[i], b = movable[j];
      if (!s[a] && !s[b]) continue;
      if (!canSwap(a, b, s)) continue;
      const t = { ...s }; swapIn(t, a, b);
      const c = findIssues(t, rules).length;
      if (c < cost && (!best || c < best.c)) best = { t, c };
    }
    if (!best) break;
    s = best.t; cost = best.c;
  }
  return s;
};

const shuffleWith = rnd => a => { const x=[...a]; for(let i=x.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[x[i],x[j]]=[x[j],x[i]];} return x; };
const shuffle = shuffleWith(Math.random);
/* 固定種子的亂數（測試用：新舊版排出來要一模一樣） */
const seeded = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/* ---------------- 一班一天的排座工具 ----------------
   d＝那班設定（magicSeat:<班>）；day＝哪一天；cards＝那班的座位瞬移卡（normCards 過）；rnd＝亂數 */
function ctx(d, day, cards, rnd) {
  rnd = rnd || Math.random;
  const shuf = shuffleWith(rnd);
  const loaded = cards != null;   // null＝卡還沒讀到（網頁剛打開）；[]＝讀到了、沒有卡
  cards = cards || [];
  d = { ...blank(), ...d };
  const prioOf = id => d.priorities[id] ?? LAYOUT.find(s=>s.id===id).p;
  const seatSort = ids => [...ids].sort((a,b) => {
    const pa = prioOf(a), pb = prioOf(b);
    if (pa !== pb) return pa - pb;
    const [ra,ca] = a.split("-").map(Number);
    const [rb,cb] = b.split("-").map(Number);
    return ra - rb || ca - cb;
  });
  const isFront = id => FRONT_ROWS.includes(Number(id.split("-")[0]));
  const place = (students, seatIds, shortSet) => {
    const out = {};
    let pool = [...students];
    const seats = seatSort(seatIds);
    const frontSeats = seats.filter(isFront);
    const shorts = pool.filter(n => shortSet.has(n));
    const taken = new Set();
    shorts.forEach((n,i) => { if (i < frontSeats.length) { out[frontSeats[i]] = n; taken.add(frontSeats[i]); } });
    pool = pool.filter(n => !Object.values(out).includes(n));
    const rest = seats.filter(s => !taken.has(s));
    pool.forEach((n,i) => { if (i < rest.length) out[rest[i]] = n; });
    return out;
  };
  const groupOf = id => { const g = d.groups.find(x => x.seats.includes(id)); return g ? g.id : null; };
  /* 這一堂暫時讓位的釘選（pinTemp 是今天的才算） */
  const tmpNow = () => (d.pinTemp && d.pinTemp.day === day) ? d.pinTemp : null;

  /* 座位瞬移卡：卡片指定哪一堂（t）＝只有那天的座位表排過去（用卡的孩子＝釘在選的位子，其他人照常亂數排；跟 SUNNY 的釘選衝突時卡優先）。
     pins＝{座位id: 綽號}；notes＝提醒；soon＝之後才生效的；hit＝這堂要排的卡 */
  const cardState = () => {
    const names = parseNames(d.namesText), list = cards;
    const pinnedNames = new Set(d.pinned.map(id => d.seats[id]).filter(Boolean));
    const pins = {}, notes = [], soon = [], hit = [];
    list.forEach(x => {
      const id = SEAT_OF[x.seat];
      if (!x.t) return;
      if (!id) { if (x.t === day) notes.push(`⚠️ ${x.nick} 選的「${x.seat}」座位表找不到，請手動幫他排（也跟浩克說一聲）`); return; }
      if (BLOCKED.includes(id)) { if (x.t === day) notes.push(`⚠️ ${x.nick} 選的${x.seat}不能坐，請手動幫他排`); return; }
      if (x.t > day) return soon.push(x);
      if (x.t < day) return;
      if (!names.includes(x.nick)) return notes.push(`⚠️ 名單裡找不到 ${x.nick}（先按「🔄 同步名單」）`);
      if (pins[id]) return notes.push(`⚠️ ${x.nick} 和 ${pins[id]} 都選了${x.seat}，請手動排（也跟浩克說一聲）`);
      if (Object.values(pins).includes(x.nick)) return;
      if (d.pinned.includes(id) && d.seats[id] && d.seats[id] !== x.nick) notes.push(`📌 ${x.seat}你釘選給 ${d.seats[id]}，這堂座位瞬移卡優先：${d.seats[id]} 這堂先坐最近的位子，下一堂自動回來`);
      else if (pinnedNames.has(x.nick) && d.seats[id] !== x.nick) notes.push(`📌 ${x.nick} 被你釘選在別的位子，這堂先坐${x.seat}，下一堂自動回來`);
      pins[id] = x.nick; hit.push({ id, nick: x.nick, x });
    });
    return { pins, notes, soon, hit };
  };

  /* 2026-12-13 SUNNY：瞬移卡選到你釘選的位子 → 卡優先，但只讓這一堂：被擠開的孩子坐最近的位子（同一排優先），那堂亂數排座他也固定在那裡；
     記在 pinTemp（off＝這堂先不算的釘選、at＝這堂暫時固定的人、back＝下一堂要搬回去的）。hits＝[{id, nick, label}] */
  const applyCards = (seats, hits, tmp0) => {
    const s = { ...seats }, off = [...((tmp0 && tmp0.off) || [])], at = { ...((tmp0 && tmp0.at) || {}) }, back = [...((tmp0 && tmp0.back) || [])];
    const lines = [], moved = {}, cardIds = new Set(hits.map(h => h.id));
    const pinnedNow = id => d.pinned.includes(id) && !off.includes(id);
    const rc = id => id.split("-").map(Number);
    const emptySeat = () => seatSort(OPEN_LAYOUT.map(t => t.id).filter(t => !s[t] && !pinnedNow(t) && !cardIds.has(t) && !at[t]))[0];
    /* 2026-12-21 SUNNY：被擠開的孩子坐附近，而且原本的設定（旁邊只能坐女生、不能坐一起、矮小生前排）盡量照舊。
       只看「這堂固定不動」的鄰座（卡的孩子、還有效的釘選、這堂暫時固定的）；會動的鄰座交給聰明排座換（旁邊只能坐女生是硬條件） */
    const R = parseRules(d), shortSet = new Set(parseNames(d.shortText || "")), cardNick = Object.fromEntries(hits.map(h => [h.id, h.nick]));
    const fixedAt = t => cardNick[t] || at[t] || (pinnedNow(t) ? s[t] : "") || "";
    const clash = (t, nick) => { const w = [];
      NEIGHBORS[t].forEach(n => { const m = fixedAt(n); if (!m || m === nick) return;
        if (R.girlOnly.has(nick) && !R.girls.has(m)) w.push(`${nick} 旁邊要女生`);
        if (R.girlOnly.has(m) && !R.girls.has(nick)) w.push(`${m} 旁邊要女生`);
        if (R.apart.some(g => g.includes(nick) && g.includes(m))) w.push(`${nick}、${m} 不能坐在一起`); });
      return w; };
    const nearest = (id, nick) => { const [r0, c0] = rc(id);
      const list = OPEN_LAYOUT.map(t => t.id).filter(t => t !== id && !cardIds.has(t) && !pinnedNow(t) && !at[t])
        .map(t => { const [r, c] = rc(t), k = Math.abs(r - r0) * 3 + Math.abs(c - c0) + (s[t] ? 0.5 : 0), w = clash(t, nick);
          return { t, k, w, sc: k + (w.length ? 100 : 0) + (shortSet.has(nick) && !isFront(t) ? 50 : 0) }; });
      if (!list.length) return null;
      const near = [...list].sort((a, b) => a.k - b.k)[0], best = [...list].sort((a, b) => a.sc - b.sc)[0];
      return { t: best.t, w: best.w, moved: best.t !== near.t }; };
    hits.forEach(({ id, nick, label }) => {
      const cur = Object.keys(s).find(k => s[k] === nick);
      if (cur === id) return;
      const other = s[id];
      if (cur && pinnedNow(cur)) { off.push(cur); back.push({ id: cur, nick }); lines.push(`📌 ${nick} 被你釘選在${seatLabel(cur)}，這堂先坐${label}，下一堂自動回去`, `💺 ${seatLabel(cur)}（${nick} 的釘選格）這堂空出來，按亂數排座會排別人；想指定誰坐用手動換座`); }
      if (cur) delete s[cur];
      s[id] = nick;
      if (!other) return;
      if (pinnedNow(id)) {
        off.push(id); back.push({ id, nick: other });
        const nq = nearest(id, other), q = nq && nq.t;
        if (!q) { lines.push(`⚠️ ${other} 是你釘選在${label}的，找不到空位，請手動排`); return; }
        const y = s[q]; s[q] = other; at[q] = other; moved[q] = other;
        if (y) { const to = cur && !s[cur] ? cur : emptySeat(); if (to) { s[to] = y; moved[to] = y; } }
        lines.push(`📌 ${other} 是你釘選在${label}的，這堂先坐${seatLabel(q)}（${nq.moved ? "附近符合原本設定的位子" : "最近的位子"}），下一堂自動回去`);
        if (nq.w.length) lines.push(`⚠️ ${other} 附近找不到符合設定的位子（${[...new Set(nq.w)].join("、")}），請看一下`);
        return;
      }
      const to = cur && !s[cur] ? cur : emptySeat();
      if (to) { s[to] = other; moved[to] = other; }
    });
    return { s, off, at, back, lines, moved };
  };

  /* 👀 預覽下一堂：還沒用掉的卡照正式規則換一次，只給畫面看、不存檔 */
  const previewDay = () => cards.filter(x => x.t && !x.u && x.t > day).map(x => x.t).sort()[0] || "";
  const previewOf = () => {
    const names = parseNames(d.namesText);
    const next = previewDay();
    const list = cards.filter(x => !x.u && x.t && x.t === next && SEAT_OF[x.seat] && !BLOCKED.includes(SEAT_OF[x.seat]));
    const seen = {}, hits = list.filter(x => !seen[x.seat] && (seen[x.seat] = 1)).map(x => ({ id: SEAT_OF[x.seat], nick: x.nick, label: x.seat }));
    const r = applyCards(d.seats, hits, null), mark = {};
    hits.forEach(h => { mark[h.id] = h.nick; });
    const lines = [...hits.map(h => `🪄 ${h.nick} 釘在 ${h.label}${names.includes(h.nick) ? "" : "（不在座位名單：正式上課不會排，只在預覽看得到）"}`), ...r.lines];
    return { seats: r.s, mark, moved: r.moved, lines };
  };

  /* 打開某一天時自動做的事（網頁 useEffect 和浩克排明天共用）：
     ① 上一堂讓位的（pinTemp.day < day）搬回釘選的位子；② 還沒排過的卡放進選的位子（記 cardDone）。回傳要改的欄位＋說明 */
  const autoDay = () => {
    let seats = d.seats, pinTemp = d.pinTemp || null;
    const msg = [], patch = {};
    if (pinTemp && pinTemp.day < day) {
      const names = parseNames(d.namesText), s = { ...seats }, back = [];
      (pinTemp.back || []).forEach(({ id, nick }) => {
        if (!d.pinned.includes(id) || !names.includes(nick)) return;
        const cur = Object.keys(s).find(k => s[k] === nick);
        if (cur === id) return;
        const y = s[id]; s[id] = nick;
        if (cur) { if (y) s[cur] = y; else delete s[cur]; }
        else if (y) { const e = seatSort(OPEN_LAYOUT.map(t => t.id).filter(t => !s[t] && !d.pinned.includes(t)))[0]; if (e) s[e] = y; }
        back.push(`${nick} → ${seatLabel(id)}`);
      });
      seats = s; pinTemp = null; patch.seats = s; patch.pinTemp = null;
      if (back.length) msg.push("📌 釘選恢復：" + back.join("、"));
    }
    if (loaded) {
      const dd = { ...d, seats, pinTemp };
      const sub = ctx(dd, day, cards, rnd);
      const done = new Set((d.cardDone || []).map(normKey));
      const todo = sub.cardState().hit.filter(p => !done.has(cardKey(p.x)) && !done.has(cardKey0(p.x)));
      if (todo.length) {
        const moved = todo.filter(p => [...done].some(k => k.indexOf(cardKey0(p.x) + "|") === 0));
        const r = sub.applyCards(seats, todo.map(p => ({ id: p.id, nick: p.nick, label: p.x.seat })), pinTemp && pinTemp.day === day ? pinTemp : null);
        patch.seats = r.s; patch.cardDone = [...(d.cardDone || []), ...todo.map(p => cardKey(p.x))].slice(-60);
        if (r.off.length || Object.keys(r.at).length) patch.pinTemp = { day, off: r.off, at: r.at, back: r.back };
        if (moved.length) msg.push("🪄 位子改過了：" + moved.map(p => `${p.nick} → ${p.x.seat}`).join("、") + "（聯絡本已經貼了座位圖的話要重截）");
        if (todo.length > moved.length) msg.push("🪄 座位瞬移卡：" + todo.filter(p => !moved.includes(p)).map(p => `${p.nick} → ${p.x.seat}`).join("、") + "（按亂數排座其他人重新排）");
        msg.push(...r.lines);
      }
    }
    return { patch, msg };
  };

  /* SUNNY 的釘選，扣掉跟座位瞬移卡衝突的（卡優先）：被卡用掉的格子、釘選的人就是用卡的人 */
  const pinOk = (id, pins = {}) => d.pinned.includes(id) && !(tmpNow() && tmpNow().off.includes(id)) && !pins[id] && !(d.seats[id] && Object.values(pins).includes(d.seats[id]));
  /* 亂數排座／依序填入不動的：瞬移卡的孩子＋這一堂讓位、暫時固定在最近位子的孩子 */
  const fixedPins = () => { const names = parseNames(d.namesText), at = (tmpNow() && tmpNow().at) || {}, out = { ...cardState().pins };
    Object.keys(at).forEach(id => { if (!out[id] && names.includes(at[id]) && !Object.values(out).includes(at[id])) out[id] = at[id]; }); return out; };
  const movableSeats = (pins = {}) => OPEN_LAYOUT.map(s=>s.id).filter(id => !pinOk(id, pins) && !pins[id]);
  /* 互換不能破壞：輪換組範圍、矮小生坐前排 */
  const makeCanSwap = (shortSet, useGroups) => (a, b, s) => {
    if (useGroups && groupOf(a) !== groupOf(b)) return false;
    if (s[a] && shortSet.has(s[a]) && isFront(a) && !isFront(b)) return false;
    if (s[b] && shortSet.has(s[b]) && isFront(b) && !isFront(a)) return false;
    return true;
  };

  const shuffleOnce = (shortSet, pins = {}) => {
    const next = { ...pins };
    d.pinned.forEach(id => { if (d.seats[id] && pinOk(id, pins)) next[id] = d.seats[id]; });
    const cardNames = new Set(Object.values(pins));
    const groupSeatIds = new Set();
    d.groups.forEach(g => {
      const gs = g.seats.filter(id => !pinOk(id, pins) && !pins[id] && !BLOCKED.includes(id));
      gs.forEach(id => groupSeatIds.add(id));
      const members = shuf(gs.map(id => d.seats[id]).filter(n => n && !cardNames.has(n)));
      seatSort(gs).forEach((id,i) => { if (members[i]) next[id] = members[i]; });
    });
    const used = new Set(Object.values(next));
    const rest = shuf(parseNames(d.namesText).filter(n => !used.has(n)));
    const restSeats = OPEN_LAYOUT.map(s=>s.id).filter(id => !pinOk(id, pins) && !groupSeatIds.has(id) && !pins[id]);
    Object.assign(next, place(rest, restSeats, shortSet));
    return next;
  };

  /* 📝 依序填入 */
  const fill = () => {
    const names = parseNames(d.namesText);
    const shortSet = new Set(parseNames(d.shortText));
    const pins = fixedPins();
    const pinnedMap = { ...pins };
    d.pinned.forEach(id => { if (d.seats[id] && pinOk(id, pins)) pinnedMap[id] = d.seats[id]; });
    const free = names.filter(n => !Object.values(pinnedMap).includes(n));
    const freeSeats = movableSeats(pins);
    return repair({ ...pinnedMap, ...place(free, freeSeats, shortSet) }, parseRules(d), freeSeats, makeCanSwap(shortSet, false));
  };

  /* 🎲 亂數排座（原本的：試 40 次，留違規最少的） */
  const shuffleBest = () => {
    const shortSet = new Set(parseNames(d.shortText));
    const rules = parseRules(d);
    const canSwap = makeCanSwap(shortSet, true);
    const pins = fixedPins();
    let best = null;
    for (let k = 0; k < 40; k++) {
      const s = repair(shuffleOnce(shortSet, pins), rules, movableSeats(pins), canSwap);
      const c = findIssues(s, rules).length;
      if (!best || c < best.c) best = { s, c };
      if (c === 0) break;
    }
    return best.s;
  };

  /* ---------- 2026-12-20 聰明排座（SUNNY：做到最好）----------
     硬條件（一條都不能破）：瞬移卡、釘選、矮小生前排、旁邊只能坐女生、不能坐一起、輪換組。
     軟條件（用 60 天座位紀錄算分，分數越低越好）：
       ・不跟上一堂同一個人當鄰座（+10），兩週內當過鄰座每次 +3
       ・同一個位子連坐（+4）；前排／後排連續兩堂都一樣這堂又一樣（+2）
       ・課堂狀況常一起被記的兩人（soft 清單）當鄰座（+8）
       ・矮小生沒坐前兩排（+50；輪換組在後排時亂數會把矮小生換到後面，舊的亂數排座也會，這裡盡量避開）
     history＝[{date, seats:{id:綽號}}]（比 day 早的，舊→新）；soft＝[[A,B],…] */
  const softScore = (s, opt) => {
    const hist = (opt.history || []).filter(h => h.date < day);
    const last = hist[hist.length - 1], prev = hist[hist.length - 2];
    const cut = addDays(day, -14);
    const near = hist.filter(h => h.date >= cut);
    const pairKey = (a, b) => a < b ? a + "|" + b : b + "|" + a;
    if (!opt._cache) {
      const lastPairs = new Set(), nearCount = {}, lastSeat = {}, rowHist = {};
      if (last) PAIRS.forEach(([x, y]) => { if (last.seats[x] && last.seats[y]) lastPairs.add(pairKey(last.seats[x], last.seats[y])); });
      near.forEach(h => PAIRS.forEach(([x, y]) => { if (h.seats[x] && h.seats[y]) { const k = pairKey(h.seats[x], h.seats[y]); nearCount[k] = (nearCount[k] || 0) + 1; } }));
      if (last) Object.entries(last.seats).forEach(([id, n]) => { if (n) lastSeat[n] = id; });
      [prev, last].forEach(h => h && Object.entries(h.seats).forEach(([id, n]) => { if (n) (rowHist[n] = rowHist[n] || []).push(isFront(id)); }));
      const soft = new Set((opt.soft || []).map(([a, b]) => pairKey(a, b)));
      opt._cache = { lastPairs, nearCount, lastSeat, rowHist, soft, short: new Set(parseNames(d.shortText)) };
    }
    const C = opt._cache;
    let sc = 0;
    PAIRS.forEach(([x, y]) => { const a = s[x], b = s[y]; if (!a || !b) return; const k = pairKey(a, b);
      if (C.lastPairs.has(k)) sc += 10; sc += 3 * (C.nearCount[k] || 0); if (C.soft.has(k)) sc += 8; });
    Object.entries(s).forEach(([id, n]) => { if (!n) return;
      if (C.lastSeat[n] === id) sc += 4;
      if (C.short.has(n) && !isFront(id)) sc += 50;
      const rh = C.rowHist[n]; if (rh && rh.length === 2 && rh[0] === rh[1] && rh[1] === isFront(id)) sc += 2; });
    return sc;
  };

  /* 浩克排草稿用：亂數多試幾組（每組先修掉違規），挑「違規最少、軟條件分數最低」的，再兩兩互換往下壓分數 */
  const smart = (opt = {}) => {
    const shortSet = new Set(parseNames(d.shortText));
    const rules = parseRules(d);
    const canSwap = makeCanSwap(shortSet, true);
    const pins = fixedPins();
    const movable = movableSeats(pins);
    const o = { history: opt.history, soft: opt.soft };
    const total = s => findIssues(s, rules).length * 1000 + softScore(s, o);
    let best = null;
    const tries = opt.tries || 300;
    for (let k = 0; k < tries; k++) {
      const s = repair(shuffleOnce(shortSet, pins), rules, movable, canSwap);
      const c = total(s);
      if (!best || c < best.c) best = { s, c };
    }
    /* 爬山：只換可以動的位子，不破壞輪換組／矮小生前排 */
    for (let iter = 0; iter < 80; iter++) {
      let step = null;
      for (let i = 0; i < movable.length; i++) for (let j = i + 1; j < movable.length; j++) {
        const a = movable[i], b = movable[j];
        if (!best.s[a] && !best.s[b]) continue;
        if (!canSwap(a, b, best.s)) continue;
        const t = { ...best.s }; swapIn(t, a, b);
        const c = total(t);
        if (c < best.c && (!step || c < step.c)) step = { s: t, c };
      }
      if (!step) break;
      best = step;
    }
    return best.s;
  };

  /* 每個孩子為什麼坐這裡（草稿點孩子看） */
  const why = (s, opt = {}) => {
    const shortSet = new Set(parseNames(d.shortText));
    const hist = (opt.history || []).filter(h => h.date < day);
    const last = hist[hist.length - 1];
    const lastSeat = {}; if (last) Object.entries(last.seats).forEach(([id, n]) => { if (n) lastSeat[n] = id; });
    const pins = cardState().pins, at = (tmpNow() && tmpNow().at) || {};
    const out = {};
    Object.entries(s).forEach(([id, n]) => {
      if (!n) return;
      const r = [];
      if (pins[id] === n) r.push("🪄 用座位瞬移卡選的位子");
      else if (at[id] === n) r.push("📌 釘選格這堂讓給瞬移卡，先坐附近的位子（旁邊只能坐女生等設定照舊）");
      else if (pinOk(id, pins) && d.seats[id] === n) r.push("📌 你釘選的位子");
      else {
        if (shortSet.has(n) && isFront(id)) r.push("矮小生，坐前兩排");
        if (groupOf(id)) r.push("輪換組內輪換");
        const p = lastSeat[n];
        if (p) {
          const pr = +p.split("-")[0], nr = +id.split("-")[0];
          r.push(p === id ? `上次也坐 ${seatLabel(id)}` : `上次坐 ${seatLabel(p)}` + (nr < pr ? "，這次往前" : nr > pr ? "，這次往後" : "，同一排換位子"));
          const was = NEIGHBORS[p].map(x => last.seats[x]).filter(Boolean), now = NEIGHBORS[id].map(x => s[x]).filter(Boolean);
          const same = now.filter(x => was.includes(x));
          r.push(same.length ? `鄰座 ${same.join("、")} 跟上次一樣` : "鄰座跟上次不同");
        }
      }
      out[id] = r.join("；");
    });
    return out;
  };

  return { d, day, prioOf, seatSort, isFront, place, groupOf, tmpNow, cardState, applyCards, previewDay, previewOf, autoDay,
    pinOk, fixedPins, movableSeats, makeCanSwap, shuffleOnce, fill, shuffleBest, softScore, smart, why };
}

const addDays = (ymd, n) => { const t = new Date(ymd + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };

/* ---------------- 浩克排草稿：一次做完 ----------------
   d＝那班設定；day＝那堂日期；cards＝瞬移卡（只會用 t＝day 的）；opt＝{history, soft, tries, rnd}
   回傳 { seats, pinTemp, cardDone, issues, lines, cardCheck:{ok, bad:[…], n}, summary, why } */
function plan(d, day, cards, opt = {}) {
  cards = normCards(cards);
  const rnd = opt.rnd || Math.random;
  const c0 = ctx(d, day, cards, rnd);
  const a = c0.autoDay();
  const d1 = { ...c0.d, ...a.patch };
  const c1 = ctx(d1, day, cards, rnd);
  const seats = c1.smart(opt);
  const rules = parseRules(d1);
  const issues = findIssues(seats, rules);
  const cs = c1.cardState();
  /* 最後核對：每張這堂的卡，孩子一定坐在他選的格子 */
  const bad = cs.hit.filter(h => seats[h.id] !== h.nick).map(h => `${h.nick} 應該坐 ${h.x.seat}`);
  const lines = [...a.msg, ...cs.notes];
  const hist = (opt.history || []).filter(h => h.date < day), last = hist[hist.length - 1];
  let changed = 0, rep = 0;
  if (last) {
    Object.entries(seats).forEach(([id, n]) => { if (n && last.seats[id] !== n) changed++; });
    const pk = (x, y) => x < y ? x + "|" + y : y + "|" + x, lp = new Set();
    PAIRS.forEach(([x, y]) => { if (last.seats[x] && last.seats[y]) lp.add(pk(last.seats[x], last.seats[y])); });
    PAIRS.forEach(([x, y]) => { if (seats[x] && seats[y] && lp.has(pk(seats[x], seats[y]))) rep++; });
  }
  const seated = Object.values(seats).filter(Boolean).length, names = parseNames(d1.namesText).length;
  const summary = [
    last ? `跟上次（${+last.date.slice(5, 7)}/${+last.date.slice(8, 10)}）比換了 ${changed} 人` : "沒有之前的座位紀錄可以比",
    last ? (rep ? `${rep} 組鄰座跟上次一樣（排不開）` : "鄰座都沒跟上次重複") : "",
    issues.length ? `⚠️ 違規 ${issues.length} 個` : "違規 0",
    cs.hit.length ? (bad.length ? `⚠️ 瞬移卡 ${bad.length} 張沒對上` : `瞬移卡 ${cs.hit.length} 張都在位子上`) : "",
    seated < names ? `⚠️ ${names - seated} 人沒有位子` : "",
  ].filter(Boolean).join("、");
  return { seats, pinTemp: d1.pinTemp || null, cardDone: d1.cardDone || [], issues: issues.map(x => x.msg), lines,
    cardCheck: { ok: !bad.length, bad, n: cs.hit.length }, summary, why: c1.why(seats, opt) };
}

/* 名單同步（2026-12-20）：離班的從名單、座位、各條件拿掉；新生補進空位（照座位優先順序），已排好的座位不動。
   跟網頁「🔄 同步名單」同一套；seat_sync.cjs --commit 直接改雲端 seatcfg 用。回傳 { d:新設定, add, del, over:沒位子的人數 } */
function applyRoster(d0, list) {
  const d = { ...blank(), ...d0 };
  const cur = parseNames(d.namesText);
  const add = list.filter(n => !cur.includes(n)), del = cur.filter(n => !list.includes(n));
  if (!add.length && !del.length) return { d: d0, add, del, over: 0 };
  const gone = new Set(del), c = ctx(d, '9999-12-31', []);
  const strip = t => del.length ? parseNames(t || '').filter(n => !gone.has(n)).join('\n') : (t || '');
  const seats = {};
  Object.entries(d.seats).forEach(([id, n]) => { if (!gone.has(n)) seats[id] = n; });
  const empty = c.seatSort(OPEN_LAYOUT.map(s => s.id).filter(id => !seats[id] && !d.pinned.includes(id)));
  add.forEach((n, i) => { if (i < empty.length) seats[empty[i]] = n; });
  const apartText = del.length
    ? (d.apartText || '').split('\n').map(l => parseNames(l).filter(n => !gone.has(n))).filter(g => g.length >= 2).map(g => g.join('、')).join('\n')
    : d.apartText;
  return { d: { ...d0, namesText: [...cur.filter(n => !gone.has(n)), ...add].join('\n'),
    shortText: strip(d.shortText), girlsText: strip(d.girlsText), girlOnlyText: strip(d.girlOnlyText), apartText, seats },
    add, del, over: Math.max(0, add.length - empty.length) };
}

/* seatlog 的 cells（JSON [[排,欄,位子,綽號]…]）↔ {座位id: 綽號} */
const cellsOf = seats => JSON.stringify(LAYOUT.map(s => BLOCKED.includes(s.id) ? [s.r, s.c, "✕", ""] : [s.r, s.c, seatLabel(s.id), seats[s.id] || ""]));
const seatsOf = cells => { const o = {}; (typeof cells === "string" ? JSON.parse(cells || "[]") : cells || []).forEach(([r, c, l, n]) => { if (n && l !== "✕") o[`${r}-${c}`] = n; }); return o; };

/* 座位表的班（g3…）→ 聯絡本班級代號（該屆三年級那一學年，8/1 換代） */
const chOfCls = (cls, day) => { const y = +day.slice(0,4), m = +day.slice(5,7), sy = m >= 8 ? y : y - 1;
  const g = { g3:3, g4:4, g5a:5, g5b:5, g6:6 }[cls]; return String(sy - (g - 3)) + (cls === "g5a" ? "a" : cls === "g5b" ? "b" : ""); };

return { LAYOUT, FRONT_ROWS, POINTS_API, BLOCKED, ROWS, seatLabel, oldLabel, SEAT_OF, seatNorm, OPEN_LAYOUT, cardKey0, cardKey, normCards, normKey,
  blank, parseNames, seatAt, sideCol, NEIGHBORS, PAIRS, parseRules, findIssues, swapIn, repair, shuffle, shuffleWith, seeded,
  ctx, plan, applyRoster, addDays, cellsOf, seatsOf, chOfCls };
});
