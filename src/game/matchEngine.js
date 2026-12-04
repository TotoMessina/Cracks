const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function poisson(mean, rng) {
  const limit = Math.exp(-mean);
  let goals = 0;
  for (let product = rng(); product > limit && goals < 30; product *= rng()) goals += 1;
  return goals;
}

export function simulateScore(power, opponentPower, { home = true, attack = 0, defense = 0, rng = Math.random } = {}) {
  const venue = home ? 2 : -1;
  const expectedFor = clamp(1.3 + (power + attack + venue - opponentPower) * 0.032, 0.3, 3.2);
  const expectedAgainst = clamp(1.3 + (opponentPower - power - defense - venue) * 0.032, 0.3, 3.2);
  return { gf: poisson(expectedFor, rng), ga: poisson(expectedAgainst, rng) };
}

export function scoreForWinner(score, won) {
  if (score.gf === score.ga) {
    return won ? { ...score, gf: score.gf + 1 } : { ...score, ga: score.ga + 1 };
  }
  return (score.gf > score.ga) === won ? score : { gf: score.ga, ga: score.gf };
}

export function compareLeagueRows(a, b) {
  return b.points - a.points || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || a.clubId - b.clubId;
}

export function makeLeagueFixtures(clubs, away = false) {
  const ids = clubs.map(c => c.id).sort((a, b) => a - b);
  if (ids.length % 2) ids.push(null);
  const fixtures = [];
  for (let round = 0; round < ids.length - 1; round += 1) {
    for (let i = 0; i < ids.length / 2; i += 1) {
      const a = ids[i];
      const b = ids[ids.length - 1 - i];
      if (a === null || b === null) continue;
      const swap = (i === 0 ? round % 2 !== 0 : i % 2 !== 0) !== away;
      fixtures.push({ home: swap ? b : a, away: swap ? a : b });
    }
    ids.splice(1, 0, ids.pop());
  }
  return fixtures;
}

export function simulateLeagueFixtures(clubs, fixtures, { previous = [], powerByClub = {}, overrides = {}, rng = Math.random } = {}) {
  const original = new Map(previous.map(row => [row.clubId, row]));
  const byId = new Map(clubs.map(c => [c.id, c]));
  const rows = new Map(clubs.map(c => [c.id, {
    clubId: c.id, name: c.name, shortName: c.shortName, points: 0, gf: 0, ga: 0, w: 0, d: 0, l: 0,
    ...original.get(c.id),
  }]));
  const matches = fixtures.map(({ home, away }) => {
    const score = overrides[`${home}:${away}`] ?? simulateScore(
      powerByClub[home] ?? byId.get(home).reputation,
      powerByClub[away] ?? byId.get(away).reputation,
      { rng },
    );
    const host = rows.get(home);
    const visitor = rows.get(away);
    host.gf += score.gf;
    host.ga += score.ga;
    visitor.gf += score.ga;
    visitor.ga += score.gf;
    if (score.gf === score.ga) {
      host.points += 1;
      visitor.points += 1;
      host.d += 1;
      visitor.d += 1;
    } else {
      const [winner, loser] = score.gf > score.ga ? [host, visitor] : [visitor, host];
      winner.points += 3;
      winner.w += 1;
      loser.l += 1;
    }
    return { home, away, ...score };
  });
  return { rows: [...rows.values()].sort(compareLeagueRows), matches };
}

/**
 * Generates 3 interactive live-chronicle moments (first half, mid-second half, and final push)
 * for key matches and finals. Each tactical decision shifts the live scoreboard & minigame momentum.
 */
export function buildLiveMatchMoments({ kind = 'decisivo', position = 'delantero', opponentName = 'el rival' } = {}) {
  const isGk = position === 'arquero';
  const isDef = position === 'defensor';
  const isPlaymaker = position === 'enganche';
  const early = kind === 'clasico'
    ? {
      minute: 23,
      headline: `Min 23' · Clima caliente ante ${opponentName}`,
      text: `Tu marcador ya recibió tarjeta amarilla tras cortarte duro en la primera clara.`,
      options: [
        { id: 'press_marker', label: 'Encarar siempre a su lado', note: '+4% en la jugada decisiva · buscás la segunda amarilla', bonusDelta: 4, gfProb: 0.48, gaProb: 0.14 },
        { id: 'move_smart', label: 'Cambiar de perfil y asociarte', note: '+2% parejo · cuidás el físico del golpe', bonusDelta: 2, gfProb: 0.34, gaProb: 0.08 },
      ],
    }
    : {
      minute: 27,
      headline: `Min 27' · Ajuste táctico temprano`,
      text: isGk || isDef
        ? `${opponentName} está cargando centros al primer palo y exige máxima concentración.`
        : `El DT rival adelantó las líneas y deja espacios a espaldas de los centrales de ${opponentName}.`,
      options: [
        { id: 'risk_early', label: isGk || isDef ? 'Salir a cortar alto cada pelota' : 'Picar al vacío sin parar', note: '+4% de impulso · partido de ida y vuelta', bonusDelta: 4, gfProb: 0.45, gaProb: 0.18 },
        { id: 'hold_shape', label: 'Ordenar las marcas y esperar', note: '+2% seguro · bajás chances de gol rival', bonusDelta: 2, gfProb: 0.25, gaProb: 0.06 },
      ],
    };

  const mid = {
    minute: 61,
    headline: `Min 61' · El partido entra en ebullición`,
    text: isPlaymaker
      ? `El partido se trabó en el medio y tus compañeros buscan tu pie para romper la defensa.`
      : isGk || isDef
        ? `Tu equipo siente el desgaste y ${opponentName} mete un delantero fresco.`
        : `Sentís el rigor físico de la hora de juego, pero notás dudas en el fondo rival.`,
    options: [
      { id: 'demand_ball', label: isGk || isDef ? 'Adelantar al equipo a los gritos' : 'Pedir todas las pelotas', note: '+5% de confianza · asumís el protagonismo', bonusDelta: 5, gfProb: 0.44, gaProb: 0.16 },
      { id: 'calm_tempo', label: 'Enfriar el ritmo y manejar los tiempos', note: '+2% estable · equilibrás la posesión', bonusDelta: 2, gfProb: 0.26, gaProb: 0.08 },
    ],
  };

  const late = {
    minute: 86,
    headline: `Min 86' · Zona de definición`,
    text: `Últimos minutos ante ${opponentName}. Se viene la pelota que define la noche.`,
    options: [
      { id: 'all_in', label: 'Dejar el alma: todo o nada en la última', note: '+4% extra para el momento clave', bonusDelta: 4, gfProb: 0, gaProb: 0 },
      { id: 'cold_blood', label: 'Cabeza fría y ejecución quirúrgica', note: '+3% de precisión sin regalar espacios', bonusDelta: 3, gfProb: 0, gaProb: 0 },
    ],
  };
  return [early, mid, late];
}

export function createLiveChronicle(opts = {}) {
  return {
    moments: buildLiveMatchMoments(opts),
    index: 0,
    gf: 0,
    ga: 0,
    bonus: 0,
    log: [],
    done: false,
  };
}

export function applyLiveMomentChoice(chronicle, optionIndex = 0, rng = Math.random) {
  if (!chronicle || chronicle.done) return chronicle;
  const moment = chronicle.moments[chronicle.index];
  if (!moment) return { ...chronicle, done: true };
  const option = moment.options[optionIndex] || moment.options[0];
  let gf = chronicle.gf;
  let ga = chronicle.ga;
  const events = [];
  if (option.gfProb && rng() < option.gfProb) {
    gf += 1;
    events.push('¡Gol a favor!');
  }
  if (option.gaProb && rng() < option.gaProb) {
    ga += 1;
    events.push('Descuento rival.');
  }
  const nextIndex = chronicle.index + 1;
  return {
    ...chronicle,
    index: nextIndex,
    gf,
    ga,
    bonus: chronicle.bonus + (option.bonusDelta || 0),
    log: [
      ...chronicle.log,
      {
        minute: moment.minute,
        headline: moment.headline,
        choice: option.label,
        bonusDelta: option.bonusDelta || 0,
        note: events.join(' ') || 'La jugada mantuvo la tensión en el marcador.',
      },
    ],
    done: nextIndex >= chronicle.moments.length,
  };
}