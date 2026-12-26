export type HistoryFilter = 'all' | 'completed' | 'open';
export type HistoryCursor = { started_at: string; id: string };
export const historyPageSize = 25;

export function historyPagePath(filter: HistoryFilter, cursor?: HistoryCursor) {
  const params = new URLSearchParams({
    select: '*',
    order: 'started_at.desc,id.desc',
    limit: String(historyPageSize + 1),
  });
  if (filter !== 'all') params.set('completed_at', filter === 'open' ? 'is.null' : 'not.is.null');
  if (cursor) {
    // Both cursor fields come from typed database columns. Keep timestamp
    // precision intact when attempts share the same millisecond or instant.
    const time = '"' + cursor.started_at + '"';
    params.set('or', '(started_at.lt.' + time + ',and(started_at.eq.' + time + ',id.lt.' + cursor.id + '))');
  }
  return 'learning_history?' + params.toString();
}
