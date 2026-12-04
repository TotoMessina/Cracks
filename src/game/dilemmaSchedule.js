export function scheduleDilemma(player, id, delay = 1) {
  const scheduled = player.scheduledDilemmas || [];
  if (player.seenDilemmas?.includes(id)) return scheduled;
  const dueSeason = (player.seasonsPlayed || 0) + delay;
  const existing = scheduled.find(item => item.id === id);
  if (existing && existing.dueSeason <= dueSeason) return scheduled;
  return [...scheduled.filter(item => item.id !== id), { id, dueSeason }];
}
