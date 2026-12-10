// 연서 파닉스 게임 엔진 — 단어를 소리 조각으로 나누고, 조각 맞추기·받아쓰기·읽기 채점을 하는 순수 함수 모음
(function (root) {
  'use strict';

  // 길이가 긴 조각부터 먼저 잡는다(air를 ai보다, sh를 s보다 먼저).
  const GRAPHEMES = ['igh', 'air', 'tch', 'dge', 'sh', 'ch', 'th', 'wh', 'ph', 'ck', 'ng', 'ar', 'er', 'ir', 'ur', 'or',
    'ai', 'ay', 'ee', 'ea', 'oa', 'ow', 'ou', 'oo', 'oi', 'oy', 'aw', 'll', 'ss', 'ff'];

  // 규칙 = 한 주에 하나씩. tip은 아이에게 보여 줄 한 줄 설명, focus는 색칠해 강조할 조각.
  const RULES = [
    { id: 'a', title: '짧은 a', focus: ['a'], tip: 'a는 「애」 — 입을 옆으로 크게 벌려요', words: ['cat', 'map', 'bag', 'hat', 'fan', 'jam'] },
    { id: 'eiou', title: '짧은 e·i·o·u', focus: ['e', 'i', 'o', 'u'], tip: 'e 「에」 · i 「이」 짧게 · o 「아」 · u 「어」', words: ['bed', 'pen', 'pig', 'sit', 'dog', 'box', 'cup', 'sun'] },
    { id: 'shchth', title: 'sh · ch · th', focus: ['sh', 'ch', 'th'], tip: '두 글자가 한 소리! sh 「쉬」 · ch 「취」 · th 혀를 이 사이에', words: ['ship', 'fish', 'chin', 'lunch', 'bath', 'thin'] },
    { id: 'ckng', title: 'ck · ng', focus: ['ck', 'ng'], tip: 'ck는 「크」 한 소리 · ng는 콧소리 「응」', words: ['duck', 'sock', 'back', 'ring', 'king', 'song'] },
    { id: 'magic-e', title: '마법의 e', focus: ['a', 'i', 'o', 'e'], tip: '끝의 e는 소리가 없어요. 대신 앞 모음이 제 이름 소리로! cap→cape', words: ['cake', 'game', 'bike', 'kite', 'rope', 'home'] },
    { id: 'ar', title: 'ar', focus: ['ar'], tip: 'ar는 한 덩어리 「아r」 — 입 벌리고 혀를 살짝 말아요', words: ['car', 'star', 'park', 'arm', 'card', 'shark'] },
    { id: 'er', title: 'er · ir · ur', focus: ['er', 'ir', 'ur'], tip: '셋 다 같은 소리 「어r」! 단어마다 어떤 글자인지 외워요', words: ['her', 'sister', 'marker', 'bird', 'girl', 'hurt'] },
    { id: 'aiay', title: 'ai · ay', focus: ['ai', 'ay'], tip: '「에이」 소리. 단어 가운데는 ai, 끝에는 ay', words: ['rain', 'train', 'tail', 'day', 'play', 'say'] },
    { id: 'air', title: 'air', focus: ['air'], tip: 'air는 「에어r」 한 덩어리 — chair는 ch + air', words: ['air', 'hair', 'chair', 'pair', 'stairs'] },
    { id: 'eeea', title: 'ee · ea', focus: ['ee', 'ea'], tip: '둘 다 길게 「이—」', words: ['tree', 'see', 'green', 'sea', 'eat', 'read'] },
    { id: 'oaow', title: 'oa · ow', focus: ['oa', 'ow'], tip: '둘 다 「오우」. 끝에는 주로 ow', words: ['boat', 'coat', 'road', 'snow', 'slow', 'yellow'] },
    { id: 'soft-c', title: '「스」 소리 나는 c', focus: ['c'], tip: 'c 뒤에 e·i·y가 오면 「스」 소리 — pencil, city', words: ['pencil', 'city', 'ice', 'rice', 'face', 'dance'] },
  ];

  // 자주 헷갈리는 조각 — 조각 맞추기에서 함정 카드로 섞는다.
  const CONFUSE = {
    a: ['e', 'ai'], e: ['a', 'i'], i: ['e', 'ee'], o: ['a', 'u'], u: ['o', 'a'],
    ar: ['a', 'er'], er: ['ar', 'ur'], ir: ['er', 'ur'], ur: ['er', 'ir'], or: ['ar', 'o'],
    air: ['ar', 'ai'], ai: ['ay', 'a'], ay: ['ai', 'a'], ee: ['ea', 'e'], ea: ['ee', 'e'],
    oa: ['ow', 'o'], ow: ['oa', 'o'], sh: ['s', 'ch'], ch: ['sh', 'c'], th: ['t', 's'],
    ck: ['k', 'c'], ng: ['n', 'g'], c: ['s', 'k'], k: ['c', 'ck'], s: ['c', 'sh'], ll: ['l'], l: ['r'], r: ['l'],
  };

  function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z]/g, ''); }

  function chunk(word) {
    const w = norm(word);
    const out = [];
    let i = 0;
    while (i < w.length) {
      const g = GRAPHEMES.find(x => w.startsWith(x, i));
      if (g) { out.push(g); i += g.length; } else { out.push(w[i]); i += 1; }
    }
    return out;
  }

  // 마법의 e: 단어 끝 e 앞이 자음 하나, 그 앞이 모음 하나면 끝 e는 소리 없음.
  function silentEIndex(chunks) {
    const n = chunks.length;
    if (n >= 3 && chunks[n - 1] === 'e' && /^[aiou]$/.test(chunks[n - 3]) && /^[^aeiou]$/.test(chunks[n - 2])) return n - 1;
    return -1;
  }

  // 조각 맞추기 카드: 정답 조각 + 헷갈리는 조각 최대 2개를 섞는다.
  function buildTiles(word, rnd = Math.random) {
    const cs = chunk(word);
    const have = new Set(cs);
    const extra = [];
    for (const c of cs) for (const d of (CONFUSE[c] || [])) {
      if (!have.has(d) && !extra.includes(d)) extra.push(d);
    }
    const picked = shuffle(extra, rnd).slice(0, 2);
    return shuffle(cs.concat(picked), rnd);
  }

  function shuffle(arr, rnd = Math.random) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // 받아쓰기 채점: 글자별 맞고 틀림 + 띄어 쓴 경우 알려 주기.
  function gradeSpelling(answer, typed) {
    const a = norm(answer);
    const raw = String(typed || '').trim().toLowerCase();
    const t = norm(raw);
    const spaced = /[a-z]\s+[a-z]/.test(raw);
    const marks = [];
    const len = Math.max(a.length, t.length);
    for (let i = 0; i < len; i++) marks.push({ ch: t[i] || '', want: a[i] || '', ok: t[i] === a[i] });
    return { ok: a === t && !spaced, joinedOk: a === t, spaced, marks };
  }

  function lev(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    return d[a.length][b.length];
  }

  // 읽기 채점: 음성 인식 후보 중 하나라도 단어와 같으면 통과. 4글자 이상은 한 글자 차이까지 봐준다.
  function gradeReading(word, alternatives) {
    const w = norm(word);
    for (const alt of alternatives || []) {
      for (const tok of String(alt).toLowerCase().split(/\s+/)) {
        const t = norm(tok);
        if (!t) continue;
        if (t === w || (t === w + 's') || (w.length >= 4 && lev(t, w) <= 1)) return true;
      }
    }
    return false;
  }

  // 학원 단어 입력: 쉼표·줄바꿈·공백으로 구분, 영문만, 중복 제거.
  function parseWordList(text) {
    const seen = new Set();
    const out = [];
    for (const raw of String(text || '').split(/[,\n;/]+/)) {
      const w = norm(raw.trim().replace(/\s+/g, ''));
      if (w && w.length <= 20 && !seen.has(w)) { seen.add(w); out.push(w); }
    }
    return out.slice(0, 20);
  }

  // 틀린 단어는 다시 큐 뒤에 넣는다(마지막은 꼭 맞히고 끝나게).
  function requeue(queue, word) { return queue.concat([word]); }

  const api = { GRAPHEMES, RULES, CONFUSE, norm, chunk, silentEIndex, buildTiles, shuffle, gradeSpelling, gradeReading, parseWordList, requeue, lev };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PH = api;
})(typeof self !== 'undefined' ? self : this);
