// Store & Lifestyle Items for El Ídolo
// Items purchased with career earnings that grant powerful passive bonuses

const OWNED_MANSION = 'mansion_nordelta';

export const RESIDENCE_LEVELS = [
  { id: 'departamento', name: 'Departamento', moveCost: 0, upkeep: 0, dependantCost: 1000, schoolCost: 3000, wellbeingTarget: 72 },
  { id: 'barrio_privado', name: 'Barrio privado', moveCost: 30000, upkeep: 12000, dependantCost: 2200, schoolCost: 6000, wellbeingTarget: 79 },
  { id: 'mansion_familiar', name: 'Mansión familiar', moveCost: 150000, upkeep: 45000, dependantCost: 4200, schoolCost: 11000, wellbeingTarget: 87 },
];

export const STORE_ITEMS = [
  {
    id: "auto_deportivo",
    name: "Coupé Deportiva Italiana",
    category: "vehiculos",
    cost: 150000,
    upkeep: 8000,
    fame: 4,
    description: "Llegar al entrenamiento rugiendo el motor V8. Todos los fotógrafos te esperan en el portón.",
    icon: "Car",
    perk: "+4 Fama permanente"
  },
  {
    id: "camioneta_4x4",
    name: "Camioneta Blindada 4x4",
    category: "vehiculos",
    cost: 95000,
    upkeep: 5000,
    fame: 2,
    description: "Ideal para salir del estadio con tranquilidad tras los partidos calientes.",
    icon: "Truck",
    perk: "+2 Fama y protección"
  },
  {
    id: OWNED_MANSION,
    name: "Mansión con Parque y Cancha Privada",
    category: "propiedades",
    cost: 1200000,
    upkeep: 45000,
    fame: 8,
    description: "Paz absoluta para concentrar y descansar. Nunca arrancás una temporada con forma negativa.",
    icon: "Home",
    perk: "Inmunidad a forma negativa (-1/-2) al iniciar temporada"
  },
  {
    id: "yate_mediterraneo",
    name: "Yate de Lujo en el Mediterráneo",
    category: "propiedades",
    cost: 2500000,
    upkeep: 110000,
    fame: 12,
    description: "Vacaciones de ensueño con amigos y celebridades. Te abre puertas con representantes top.",
    icon: "Ship",
    perk: "+1 Oferta extra en cada mercado de pases"
  },
  {
    id: "jet_privado",
    name: "Jet Privado Transatlántico",
    category: "propiedades",
    cost: 5000000,
    upkeep: 220000,
    fame: 18,
    description: "Volar directo a cualquier ciudad del mundo sin demoras de escala.",
    icon: "Plane",
    perk: "Aumenta 50% las chances de cartas Doradas e Icónicas"
  },
  {
    id: "fisio_personal",
    name: "Fisioterapeuta Exclusivo",
    category: "salud",
    cost: 350000,
    fame: 2,
    description: "Profesional de élite dedicado a tus músculos y articulaciones los 365 días del año.",
    icon: "Activity",
    perk: "+2 Resistencia permanente y menor desgaste por partido"
  },
  {
    id: "kinesiologo_veterano",
    name: "Kinesiólogo Biomecánico",
    category: "salud",
    cost: 600000,
    fame: 3,
    description: "Tratamiento de vanguardia para extender tu plenitud física en los años veteranos.",
    icon: "HeartPulse",
    perk: "Reduce a la mitad el declive físico desde los 33 y acelera la recuperación"
  },
  {
    id: "fundacion_infancias",
    name: "Fundación Social de Barrio",
    category: "social",
    cost: 800000,
    fame: 10,
    description: "Construir canchitas de fútbol iluminadas y comedores en barrios vulnerables.",
    icon: "Heart",
    perk: "+15 Idolatría permanente y +10 Fama"
  },
  {
    id: "nutricionista_elite",
    name: "Nutricionista Personal y Chef",
    category: "salud",
    cost: 80000,
    fame: 2,
    description: "Plan alimentario de élite personalizado para maximizar energía y cuidar cada músculo.",
    icon: "Utensils",
    perk: "+2 Resistencia y +1 Forma física permanente"
  },
  {
    id: "reloj_oro_diamantes",
    name: "Reloj Suizo de Oro y Diamantes",
    category: "lujos",
    cost: 65000,
    fame: 6,
    description: "Pieza exclusiva de alta relojería que deslumbra en conferencias y alfombras rojas.",
    icon: "Watch",
    perk: "+6 Fama permanente"
  },
  {
    id: "abogado_deportivo_top",
    name: "Bufete Jurídico de Élite FIFA",
    category: "social",
    cost: 220000,
    fame: 4,
    description: "Negociadores de contratos implacables que exprimen hasta el último centavo a los clubes.",
    icon: "Shield",
    perk: "+15% de sueldo en todas las propuestas de contrato"
  },
  {
    id: "departamento_puerto_madero",
    name: "Piso en Puerto Madero (Renta Pasiva)",
    category: "inversiones",
    cost: 450000,
    passiveIncome: 35000,
    fame: 5,
    description: "Inversión inmobiliaria con vista al río que te genera ingresos asegurados año tras año.",
    icon: "Building",
    perk: "Genera +$35.000 de renta pasiva en cada temporada"
  },
  {
    id: "restaurante_tematico",
    name: "Restaurante Temático \"El 10\"",
    category: "inversiones",
    cost: 900000,
    variableIncome: { min: -80000, max: 320000 },
    fame: 5,
    description: "Bistró futbolero en zona top. Según cómo ande la temporada gastronómica, podés multiplicar ganancias o perder plata.",
    icon: "Utensils",
    perk: "Negocio con riesgo: entre -$80 mil y +$320 mil por año"
  },
  {
    id: "desarrollo_inmobiliario",
    name: "Fondo Inmobiliario Comercial",
    category: "inversiones",
    cost: 6500000,
    variableIncome: { min: -250000, max: 1150000 },
    fame: 4,
    description: "Torres de oficinas y locales comerciales. Gran techo de retorno, aunque los años malos golpean la caja.",
    icon: "Building",
    perk: "Negocio con riesgo: entre -$250 mil y +$1,15 M por año"
  },
  {
    id: "centro_alto_rendimiento",
    name: "Centro de Alto Rendimiento Propio",
    category: "propiedades",
    cost: 1800000,
    upkeep: 60000,
    fame: 10,
    description: "Cámara hiperbárica, gimnasio de última generación y pista sintética en tu casa.",
    icon: "Dumbbell",
    perk: "+3 Potencia (o Resistencia) y +2 a tu atributo clave"
  },
  // --- Endgame & High-Tier Investments ---
  {
    id: "marca_indumentaria",
    name: "Marca de Indumentaria Propia",
    category: "inversiones",
    cost: 1500000,
    passiveIncome: 120000,
    fame: 7,
    description: "Lanzás tu propia línea de botines y ropa urbana con tu sello personal.",
    icon: "Sparkles",
    retirementProject: { epilogue: 'Sigue al frente de su propia marca de indumentaria deportiva.', budget: 100000 },
    perk: "+$120.000/año de regalías y +7 Fama"
  },
  {
    id: "academia_juvenil",
    name: "Academia de Fútbol Juvenil",
    category: "social",
    cost: 3200000,
    passiveIncome: 180000,
    fame: 8,
    description: "Predio propio para formar pibes de potrero con derechos de formación.",
    icon: "Award",
    retirementProject: { epilogue: 'Forma a chicos y chicas en su propia escuela de fútbol.', prestige: 2 },
    perk: "+$180.000/año, +8 Idolatría y +2 a tu atributo clave"
  },
  {
    id: "penthouse_europa",
    name: "Penthouse en Madrid & Londres",
    category: "inversiones",
    cost: 4800000,
    passiveIncome: 300000,
    fame: 7,
    description: "Propiedades de lujo en capitales futboleras con alquiler corporativo anual.",
    icon: "Building",
    perk: "+$300.000/año de renta inmobiliaria"
  },
  {
    id: "coleccion_hiperautos",
    name: "Colección de Hiperdeportivos y Arte",
    category: "lujos",
    cost: 8500000,
    upkeep: 240000,
    fame: 12,
    description: "Garaje privado digno de un Balón de Oro que sale en todas las revistas del mundo.",
    icon: "Car",
    perk: "+12 Fama permanente"
  },
  {
    id: "accionista_club",
    name: "Accionista Minoritario de Club",
    category: "inversiones",
    cost: 18000000,
    passiveIncome: 950000,
    fame: 10,
    description: "Entrás en la mesa directiva de un club europeo con peso real en el mercado.",
    icon: "Briefcase",
    perk: "+$950.000/año de dividendos y +1 oferta extra en cada mercado"
  },
  {
    id: "complejo_leyenda",
    name: "Complejo Deportivo con tu Nombre",
    category: "social",
    cost: 35000000,
    fame: 15,
    gloryBonus: 60,
    description: "Obra monumental: estadio juvenil y museo abierto al público con tu legado.",
    icon: "Crown",
    perk: "+15 Idolatría, +15 Fama y +60 Gloria histórica al retirarte"
  },
  {
    id: "preparador_elite",
    name: "Preparador Físico Privado",
    category: "salud",
    cost: 2400000,
    fame: 3,
    description: "Rutina personalizada para alargar tu plenitud física después de los 30 años.",
    icon: "Activity",
    perk: "+1 Resistencia, −2% riesgo de lesión y frena el declive veterano"
  },
  {
    id: "dueno_club_ascenso",
    name: "Comprar Club de Ascenso",
    category: "inversiones",
    cost: 22000000,
    passiveIncome: 1100000,
    fame: 10,
    description: "Adquirís participación mayoritaria en un club profesional para proyectar tu futuro tras el retiro.",
    icon: "Briefcase",
    perk: "+$1.1M/año y arrancás Modo DT como Presidente-DT (+45% presupuesto)"
  },
  {
    id: 'campo_vinedo', name: 'Campo y viñedo', category: 'proyectos', cost: 700000, icon: 'Sprout',
    description: 'Dejá encaminado un viñedo familiar para dedicarte a producir vino cuando cuelgues los botines.',
    retirementProject: { epilogue: 'Puso en marcha un viñedo familiar y empezó a producir su propio vino.', budget: 150000 },
  },
  {
    id: 'productora_deportiva', name: 'Productora deportiva', category: 'proyectos', cost: 950000, icon: 'Video',
    description: 'Armá un equipo para contar historias del fútbol y producir documentales después del retiro.',
    retirementProject: { epilogue: 'Abrió una productora dedicada a documentales e historias del fútbol.', prestige: 1 },
  },
];

export const RETIREMENT_PROJECTS = STORE_ITEMS.filter(item => item.retirementProject);

export function getResidenceLevel(player) {
  return RESIDENCE_LEVELS.find(level => level.id === player?.residenceLevel)
    || (player?.lifestyle?.includes(OWNED_MANSION) ? RESIDENCE_LEVELS[2] : RESIDENCE_LEVELS[0]);
}

export function getResidenceCosts(player, level = getResidenceLevel(player)) {
  const partner = player?.personalLife?.partner ?? player?.family?.partner;
  const children = player?.personalLife?.children?.length ? player.personalLife.children
    : player?.family?.hasChild ? [{ bornAtAge: player.family.childBornAge }] : [];
  const students = children.filter(child => {
    const age = (player?.age ?? 16) - child.bornAtAge;
    return Number.isFinite(child.bornAtAge) && age >= 6 && age <= 17;
  }).length;
  const familyCost = (Number(Boolean(partner)) + children.length) * level.dependantCost;
  const schooling = students * level.schoolCost;
  const ownsMansion = level.id === 'mansion_familiar' && player?.lifestyle?.includes(OWNED_MANSION);
  return {
    level, housing: level.upkeep, familyCost, schooling, total: level.upkeep + familyCost + schooling,
    moveCost: ownsMansion ? 0 : level.moveCost,
  };
}

export function changeResidence(player, id) {
  const level = RESIDENCE_LEVELS.find(option => option.id === id);
  if (!player || player.isRetired || !level || level.id === getResidenceLevel(player).id) return null;
  const { moveCost } = getResidenceCosts(player, level);
  const money = player.money ?? 0;
  return money >= moveCost ? { ...player, residenceLevel: id, money: money - moveCost } : null;
}

export const CLUB_CONTRIBUTION = {
  cost: 500000,
  idolatry: 3,
  dt: 3,
  clubRepDelta: 1,
};

export const SPONSORS = [
  {
    id: "marca_deportiva",
    name: "Marca Deportiva (Apex Gear)",
    short: "Marca Deportiva",
    icon: "👟",
    minFame: 8,
    basePay: 80000,
    perFame: 3000,
    goalBonus: 180000,
    goalDesc: "15+ goles (delantero), 10+ asist. (enganche), 12+ vallas (arquero) o ganar un título",
    personaDelta: 0,
    idolatryDelta: 0,
    desc: "Contrato de botines e indumentaria. Fijo estable + bono por rendimiento o título, sin costo de imagen.",
  },
  {
    id: "bebida_energetica",
    name: "Bebida Energética (Volt Strike)",
    short: "Bebida Energética",
    icon: "⚡",
    minFame: 28,
    basePay: 180000,
    perFame: 4500,
    goalBonus: 300000,
    goalDesc: "Terminar Top 3 de liga o disputar la temporada con la Selección",
    personaDelta: 0,
    idolatryDelta: 0,
    desc: "Comerciales globales y presencia en todos los estadios. Alto fijo y gran premio por protagonismo.",
  },
  {
    id: "casa_apuestas",
    name: "Casa de Apuestas (BetGol Global)",
    short: "Casa de Apuestas",
    icon: "🎲",
    minFame: 50,
    basePay: 350000,
    perFame: 7000,
    goalBonus: 480000,
    goalDesc: "28+ PJ con campaña estelar (20+ G / 14+ A / 14+ VI)",
    personaDelta: -4,
    idolatryDelta: -2,
    desc: "El cheque más alto del mercado, aunque divide opiniones (−4 perfil público, −2 idolatría al firmar).",
  },
];

export function sponsorFixedPay(sponsor, fame = 0) {
  if (!sponsor) return 0;
  const f = Math.min(100, Math.max(0, fame || 0));
  return Math.round((sponsor.basePay + sponsor.perFame * f) / 1000) * 1000;
}

/** Compute active sponsor payout at season close based on position stats, titles and NT participation. */
export function evaluateSponsorPayout(player, seasonData, { titles = [] } = {}) {
  const sponsor = SPONSORS.find(s => s.id === player?.sponsor);
  if (!sponsor) return null;
  const fixed = sponsorFixedPay(sponsor, player.fame);
  const pos = player.position || 'delantero';
  const goals = seasonData?.goals || 0;
  const assists = seasonData?.assists || 0;
  const cleanSheets = seasonData?.cleanSheets || 0;
  const matches = seasonData?.matches || 0;
  const leaguePos = seasonData?.leagueStanding?.position ?? 99;

  let met = false;
  if (sponsor.id === 'marca_deportiva') {
    met = titles.length > 0
      || (pos === 'delantero' && goals >= 15)
      || (pos === 'enganche' && assists >= 10)
      || (pos === 'arquero' && cleanSheets >= 12);
  } else if (sponsor.id === 'bebida_energetica') {
    met = leaguePos <= 3 || Boolean(seasonData?.nationalTeam);
  } else if (sponsor.id === 'casa_apuestas') {
    met = matches >= 28 && (
      (pos === 'delantero' && goals >= 20)
      || (pos === 'enganche' && assists >= 14)
      || (pos === 'arquero' && cleanSheets >= 14)
    );
  }

  const bonus = met ? sponsor.goalBonus : 0;
  return {
    id: sponsor.id,
    name: sponsor.short,
    fullName: sponsor.name,
    icon: sponsor.icon,
    fixed,
    bonus,
    met,
    total: fixed + bonus,
  };
}

/** Total passive income, variable business return, and annual luxury upkeep from owned lifestyle items. */
export function computeStoreFinances(player, rng = Math.random) {
  const owned = new Set(player?.lifestyle || []);
  const residence = getResidenceCosts(player);
  let passiveIncome = 0;
  let variableIncome = 0;
  let upkeep = residence.total;
  STORE_ITEMS.forEach(item => {
    if (!owned.has(item.id)) return;
    if (item.passiveIncome) passiveIncome += item.passiveIncome;
    if (item.variableIncome) {
      const { min, max } = item.variableIncome;
      variableIncome += Math.round((min + rng() * (max - min)) / 1000) * 1000;
    }
    if (item.upkeep && (item.id !== OWNED_MANSION || residence.level.id !== 'mansion_familiar')) upkeep += item.upkeep;
  });
  return { passiveIncome, variableIncome, upkeep, residence, net: passiveIncome + variableIncome - upkeep };
}

/** Progressive annual income & luxury wealth tax (kicks in once you cross $1M annual income or $5M cash). */
export function computeAnnualTaxes(player, grossIncome = 0) {
  const income = Math.max(0, grossIncome || 0);
  const cash = Math.max(0, player?.money || 0);
  let tax = 0;
  if (income > 1000000) {
    const tier1 = Math.min(income, 5000000) - 1000000;
    const tier2 = Math.max(0, income - 5000000);
    tax += tier1 * 0.08 + tier2 * 0.15;
  }
  if (cash > 5000000) {
    tax += (cash - 5000000) * 0.02;
  }
  return Math.round(tax / 1000) * 1000;
}
