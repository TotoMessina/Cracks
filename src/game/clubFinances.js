export function computeClubBudget(club) {
  const rep = club?.reputation || 68;
  return Math.max(500000, Math.round((Math.pow(1.15, Math.max(1, rep - 55)) * 450000) / 50000) * 50000);
}

/** Annual contract wage of a squad player in Manager Mode. */
export function playerWage(player) {
  const ovr = player?.ovr || 68;
  const ageFactor = (player?.age ?? 25) <= 20 ? 0.65 : (player?.age ?? 25) >= 32 ? 0.85 : 1.05;
  const raw = 65000 * Math.pow(1.135, Math.max(1, ovr - 58)) * ageFactor;
  return Math.max(40000, Math.round(raw / 10000) * 10000);
}

export function computeSquadWageBill(squad = [], bench = []) {
  const all = [...(squad || []), ...(bench || [])];
  return all.reduce((sum, p) => sum + (p?.wage || playerWage(p)), 0);
}

/** Snapshot of annual revenue vs wage bill + active resale clauses. */
export function evaluateClubFinances(manager) {
  const club = manager?.club;
  const rep = club?.reputation || 70;
  const wageBill = computeSquadWageBill(manager?.squad, manager?.bench);
  const baseRevenue = Math.round(computeClubBudget(club) * 0.42 + rep * 18000);
  const netBalance = baseRevenue - wageBill;
  const clauses = manager?.resaleClauses || [];
  const potentialResaleValue = clauses.reduce((sum, c) => sum + (c.estValue || 0), 0);
  return {
    budget: manager?.budget || 0,
    wageBill,
    revenue: baseRevenue,
    netBalance,
    resaleCount: clauses.length,
    potentialResaleValue,
  };
}