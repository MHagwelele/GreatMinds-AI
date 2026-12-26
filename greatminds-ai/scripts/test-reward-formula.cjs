// Exercise the production migration's portable arithmetic without a database
// service. RLS, triggers and races are separately covered by test:db on PG17.
const { DatabaseSync } = require('node:sqlite');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readFileSync } = require('node:fs');
test('the SQL reward policy matches all examples, cutoff boundaries and a changed policy', () => {
  const ddl = readFileSync('supabase/migrations/20261124000800_progress.sql','utf8');
  const formula = ddl.match(/as \$formula\$([\s\S]+?)\$formula\$/)[1];
  const db = new DatabaseSync(':memory:');
  try {
    const query = db.prepare('with inputs(base_points,per_answer,correct_answers,question_count,threshold_percent,bonus_points) as (values(?,?,?,?,?,?)) select ('+formula+' from inputs) as amount');
    for (const [n,total,expected] of [[5,5,35],[8,10,44],[5,10,25],[7,10,31],[0,5,10],[16,20,68]]) {
      assert.equal(query.get(10,3,n,total,80,10).amount,expected);
    }
    assert.equal(query.get(2,1,5,10,50,4).amount,11);
  } finally { db.close(); }
});
