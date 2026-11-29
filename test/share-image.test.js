const test = require('node:test');
const assert = require('node:assert');
const S = require('../share-image.js');

test('tamanhos dos formatos', () => {
  assert.deepStrictEqual([S.FORMATS.story.w, S.FORMATS.story.h], [1080, 1920]);
  assert.deepStrictEqual([S.FORMATS.feed.w, S.FORMATS.feed.h], [1080, 1350]);
});

test('resultado segue o placar', () => {
  assert.strictEqual(S.resultFromScore({ scoreFor: 3, scoreAgainst: 1 }).label, 'VITÓRIA');
  assert.strictEqual(S.resultFromScore({ scoreFor: 2, scoreAgainst: 2 }).label, 'EMPATE');
  assert.strictEqual(S.resultFromScore({ scoreFor: 0, scoreAgainst: 4 }).label, 'DERROTA');
  assert.strictEqual(S.resultFromScore({ scoreFor: 0, scoreAgainst: 0 }).key, 'E');
});

test('sem placar completo não há selo', () => {
  assert.strictEqual(S.resultFromScore({ scoreFor: 1 }), null);
  assert.strictEqual(S.resultFromScore({}), null);
  assert.strictEqual(S.resultFromScore(null), null);
});

test('recorte cover preenche a caixa sem deformar', () => {
  const r = S.coverRect(4000, 3000, 0, 0, 1080, 1920);
  assert.ok(Math.abs(r.sw / r.sh - 1080 / 1920) < 1e-9);
  assert.ok(r.sx >= 0 && r.sy >= 0 && r.sx + r.sw <= 4000 + 1e-6 && r.sy + r.sh <= 3000 + 1e-6);
  const w = S.coverRect(1000, 3000, 10, 20, 500, 500);
  assert.ok(Math.abs(w.sw / w.sh - 1) < 1e-9);
  assert.strictEqual(w.dx, 10);
});

test('divisão de fotos cobre a tela sem sair dela', () => {
  for (let n = 1; n <= 4; n++) {
    const slots = S.photoSlots(n, 1080, 1350);
    assert.strictEqual(slots.length, n);
    slots.forEach(s => assert.ok(s.x >= 0 && s.y >= 0 && s.x + s.w <= 1080 && s.y + s.h <= 1350 && s.w > 0 && s.h > 0));
  }
  assert.strictEqual(S.photoSlots(0, 1080, 1350).length, 0);
  assert.strictEqual(S.photoSlots(9, 1080, 1350).length, 4);
});

test('fitBox mantém a proporção dentro do limite', () => {
  const b = S.fitBox(1000, 500, 400, 120);
  assert.ok(b.w <= 400 && b.h <= 120);
  assert.ok(Math.abs(b.w / b.h - 2) < 0.05);
});

test('nome do arquivo', () => {
  assert.strictEqual(S.fileName({ date: '2026-11-22' }, 'story'), 'jogo-2026-11-22-story.jpg');
});

/* ---------- Resumo do período ---------- */
test('título do período: mês com ano embaixo, ou só o ano', () => {
  assert.deepStrictEqual(S.periodTitle('month', '2026-11-23'), { main: 'Novembro', sub: '2026' });
  assert.deepStrictEqual(S.periodTitle('month', '2026-03-01'), { main: 'Março', sub: '2026' });
  assert.deepStrictEqual(S.periodTitle('year', '2026-11-23'), { main: '2026', sub: null });
});

test('nome do arquivo do resumo', () => {
  assert.strictEqual(S.summaryFileName('month', '2026-11-23', 'story'), 'resumo-2026-11-story.jpg');
  assert.strictEqual(S.summaryFileName('year', '2026-11-23', 'feed'), 'resumo-2026-feed.jpg');
});

test('linhas do resumo: só jogos, vitórias, empates, derrotas e defesas', () => {
  const rows = S.summaryRows({ total: 12, wins: 8, draws: 1, losses: 3, totalSaves: 96 });
  assert.deepStrictEqual(rows.map(r => r.label), ['jogos', 'vitórias', 'empate', 'derrotas', 'defesas']);
  assert.deepStrictEqual(rows.map(r => r.value), [12, 8, 1, 3, 96]);
});

test('singular e plural no resumo', () => {
  const rows = S.summaryRows({ total: 1, wins: 1, draws: 0, losses: 0, totalSaves: 1 });
  assert.deepStrictEqual(rows.map(r => r.label), ['jogo', 'vitória', 'empates', 'derrotas', 'defesa']);
});

test('sem defesas anotadas, a linha de defesas some', () => {
  const rows = S.summaryRows({ total: 3, wins: 1, draws: 1, losses: 1, totalSaves: 0 });
  assert.strictEqual(rows.length, 4);
  assert.ok(!rows.some(r => /defesa/.test(r.label)));
});

test('jogos do dia: só os com placar, em ordem de horário', () => {
  const games = [
    { id: 'c', date: '2026-11-23', time: '21:30', scoreFor: 6, scoreAgainst: 10 },
    { id: 'x', date: '2026-11-22', time: '20:00', scoreFor: 1, scoreAgainst: 0 },
    { id: 'a', date: '2026-11-23', time: '19:00', scoreFor: 13, scoreAgainst: 9 },
    { id: 'p', date: '2026-11-23', time: '18:00', scoreFor: null, scoreAgainst: null },
    { id: 's', date: '2026-11-23', scoreFor: 2, scoreAgainst: 2 },
    { id: 'b', date: '2026-11-23', time: '20:15', scoreFor: 8, scoreAgainst: 8 }
  ];
  assert.deepStrictEqual(S.dayGames(games, '2026-11-23').map((g) => g.id), ['a', 'b', 'c', 's']);
  assert.deepStrictEqual(S.dayGames(games, '2026-11-20'), []);
  assert.deepStrictEqual(S.dayGames(null, '2026-11-23'), []);
});

test('quadra aparece uma vez só quando é a mesma em todos', () => {
  assert.strictEqual(S.sameVenue([{ venue: 'ARENA P10' }, { venue: 'arena  p10 ' }]), 'ARENA P10');
  assert.strictEqual(S.sameVenue([{ venue: 'Itajaí' }, { venue: 'ITAJAI' }]), 'Itajaí');
  assert.strictEqual(S.sameVenue([{ venue: 'ARENA P10' }, { venue: 'Golden Soccer' }]), null);
  assert.strictEqual(S.sameVenue([{ venue: 'ARENA P10' }, {}]), null);
  assert.strictEqual(S.sameVenue([{}, { venue: '' }]), '');
});

test('nome do arquivo da imagem do dia', () => {
  assert.strictEqual(S.dayFileName('2026-11-23', 'story'), 'dia-2026-11-23-story.jpg');
  assert.strictEqual(S.dayFileName('2026-11-23', 'feed'), 'dia-2026-11-23-feed.jpg');
});
