const assert = require('node:assert/strict');
const { test } = require('node:test');
const { historyPagePath, historyPageSize } = require('../src/logic/history-page.ts');

test('history uses bounded pages, preserves timestamp precision and breaks ties by attempt ID', () => {
  const rows = Array.from({ length: 1031 }, (_, i) => ({
    id: '00000000-0000-4000-8000-' + String(i).padStart(12, '0'),
    started_at: '2026-11-28T12:00:01.123456+02:00',
  })).reverse();
  const seen = [];
  let cursor;
  do {
    const url = new URL(historyPagePath('completed', cursor), 'https://example.test');
    assert.equal(url.searchParams.get('order'), 'started_at.desc,id.desc');
    assert.equal(url.searchParams.get('completed_at'), 'not.is.null');
    assert.equal(Number(url.searchParams.get('limit')), historyPageSize + 1);
    const condition = url.searchParams.get('or');
    let eligible = rows;
    if (cursor) {
      const match = /^\(started_at\.lt\."([^"]+)",and\(started_at\.eq\."([^"]+)",id\.lt\.([\da-f-]+)\)\)$/.exec(condition);
      assert.ok(match);
      assert.equal(match[1], cursor.started_at);
      eligible = rows.filter(r => r.started_at < match[1] || (r.started_at === match[2] && r.id < match[3]));
    } else assert.equal(condition, null);
    const batch = eligible.slice(0, Number(url.searchParams.get('limit')));
    seen.push(...batch.slice(0, historyPageSize));
    cursor = batch.length > historyPageSize ? batch[historyPageSize - 1] : undefined;
  } while (cursor);
  assert.deepEqual(seen, rows);
  assert.match(historyPagePath('open'), /completed_at=is.null/);
  assert.doesNotMatch(historyPagePath('all'), /completed_at=/);
});
