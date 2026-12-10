// 연서 파닉스 엔진 테스트 — 조각 나누기·채점 규칙 검증
const test = require('node:test');
const assert = require('node:assert');
const PH = require('../engine.js');

const EXPECT = {
  marker: ['m', 'ar', 'k', 'er'], chair: ['ch', 'air'], pencil: ['p', 'e', 'n', 'c', 'i', 'l'],
  sister: ['s', 'i', 's', 't', 'er'], rain: ['r', 'ai', 'n'], stairs: ['s', 't', 'air', 's'],
  yellow: ['y', 'e', 'll', 'ow'], shark: ['sh', 'ar', 'k'], lunch: ['l', 'u', 'n', 'ch'],
  green: ['g', 'r', 'ee', 'n'], king: ['k', 'i', 'ng'], duck: ['d', 'u', 'ck'], cake: ['c', 'a', 'k', 'e'],
};

test('chunk: 대표 단어를 소리 조각으로 나눈다', () => {
  for (const [w, c] of Object.entries(EXPECT)) assert.deepStrictEqual(PH.chunk(w), c, w);
});

test('chunk: 모든 규칙 단어가 원래 철자로 다시 붙는다', () => {
  for (const r of PH.RULES) for (const w of r.words) assert.strictEqual(PH.chunk(w).join(''), w);
});

test('규칙마다 focus 조각이 단어에 최소 하나 들어 있다', () => {
  for (const r of PH.RULES) for (const w of r.words) {
    assert.ok(PH.chunk(w).some(c => r.focus.includes(c)), `${r.id}:${w}`);
  }
});

test('silentEIndex: 마법의 e만 잡는다', () => {
  assert.strictEqual(PH.silentEIndex(PH.chunk('cake')), 3);
  assert.strictEqual(PH.silentEIndex(PH.chunk('home')), 3);
  assert.strictEqual(PH.silentEIndex(PH.chunk('tree')), -1);
  assert.strictEqual(PH.silentEIndex(PH.chunk('her')), -1);
});

test('buildTiles: 정답 조각을 모두 담고 함정은 2개 이하', () => {
  for (const w of ['marker', 'chair', 'cat', 'yellow']) {
    const tiles = PH.buildTiles(w, () => 0.3);
    const cs = PH.chunk(w);
    const left = tiles.slice();
    for (const c of cs) { const i = left.indexOf(c); assert.ok(i >= 0, w + ':' + c); left.splice(i, 1); }
    assert.ok(left.length <= 2);
  }
  assert.ok(PH.buildTiles('chair', () => 0.1).some(t => t === 'ar' || t === 'ai' || t === 'sh' || t === 'c'));
});

test('gradeSpelling: 영상 속 실수를 잡는다', () => {
  const g1 = PH.gradeSpelling('marker', 'mar ker');
  assert.strictEqual(g1.ok, false); assert.strictEqual(g1.spaced, true); assert.strictEqual(g1.joinedOk, true);
  const g2 = PH.gradeSpelling('chair', 'char');
  assert.strictEqual(g2.ok, false); assert.strictEqual(g2.marks[3].ok, false);
  assert.strictEqual(PH.gradeSpelling('pencil', ' Pencil ').ok, true);
});

test('gradeReading: 인식 후보 중 하나만 맞아도 통과·관대한 한 글자', () => {
  assert.ok(PH.gradeReading('chair', ['cheer', 'chair']));
  assert.ok(PH.gradeReading('marker', ['markers']));
  assert.ok(PH.gradeReading('pencil', ['a pencel']));
  assert.ok(!PH.gradeReading('cat', ['cut']));
  assert.ok(!PH.gradeReading('chair', []));
});

test('parseWordList: 쉼표·줄바꿈·중복·한글 정리', () => {
  assert.deepStrictEqual(PH.parseWordList('marker, Pencil\nchair, marker, 연필'), ['marker', 'pencil', 'chair']);
  assert.deepStrictEqual(PH.parseWordList('mar ker'), ['marker']);
});
