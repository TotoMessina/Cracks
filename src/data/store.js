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
  // --- Riesgo y Contrapartida (no todo mejora al jugador) ---
  {
    id: 'suplemento_dudoso',
    name: 'Suplementación Experimental',
    category: 'salud',
    minOvr: 74,
    cost: 380000,
    fame: 0,
    description: 'Protocolo químico agresivo para ganar explosión inmediata, a costa de castigar tus tendones.',
    icon: 'Activity',
    perk: '+3 Potencia/Reflejos y +2 Definición/Agilidad al instante',
    warning: '−3 Resistencia permanente y +4% de riesgo de lesión',
    downsideEffects: { resistencia: -3 },
  },
  {
    id: 'palco_vip_nocturno',
    name: 'Palco VIP y Vida Nocturna',
    category: 'lujos',
    minOvr: 72,
    cost: 290000,
    upkeep: 38000,
    fame: 9,
    description: 'Presencia fija en boliches top y eventos de farándula. Explota tu fama pero pasa factura física.',
    icon: 'Watch',
    perk: '+9 Fama mediática inmediata',
    warning: '−1 Forma, −1 Resistencia, −8 perfil público y +3% riesgo de lesión',
    downsideEffects: { forma: -1, resistencia: -1, persona: -8 },
  },
  {
    id: 'startup_cripto',
    name: 'Startup Cripto & NFT',
    category: 'inversiones',
    minOvr: 78,
    cost: 1400000,
    variableIncome: { min: -550000, max: 1200000 },
    fame: 4,
    description: 'Negocio altamente volátil que promocionás con tu nombre. Gran techo o pérdida fuerte.',
    icon: 'Sparkles',
    perk: 'Entre −$550 mil y +$1,20 M por temporada',
    warning: '−6 Perfil público y −2 Idolatría por polémica comercial',
    downsideEffects: { persona: -6, idolatria: -2 },
  },
  {
    id: 'agencia_prensa_toxica',
    name: 'Cadena de Streaming y Polémicas',
    category: 'social',
    minOvr: 82,
    cost: 2800000,
    upkeep: 160000,
    passiveIncome: 340000,
    fame: 10,
    description: 'Canal propio con debates picantes que facturan fuerte, aunque chocan de frente con DT y vestuario.',
    icon: 'Video',
    perk: '+$340.000/año y +10 Fama permanente',
    warning: '−6 relación DT, −5 vestuario y −10 perfil público al lanzar',
    downsideEffects: { dt: -6, vestuario: -5, persona: -10 },
  },
  {
    id: 'mega_fondo_offshore',
    name: 'Fondo Especulativo Offshore',
    category: 'inversiones',
    minOvr: 86,
    cost: 9500000,
    variableIncome: { min: -1100000, max: 2300000 },
    fame: 5,
    description: 'Inversión de alto riesgo para cracks consagrados: podés duplicar caja o sufrir un quebranto millonario.',
    icon: 'Briefcase',
    perk: 'Entre −$1,10 M y +$2,30 M por temporada',
    warning: '−6 Perfil público; años malos pueden costar $1,1 M',
    downsideEffects: { persona: -6 },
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

export const SPONSOR_SECTORS = {
  deportivo: { id: 'deportivo', label: 'Deportivo & Fitness', icon: '👟', hint: 'Favorece perfil atlético y físico de élite' },
  familiar: { id: 'familiar', label: 'Consumo & Familiar', icon: '🏠', hint: 'Favorece vida familiar estable y perfil ejemplar' },
  lujo_tech: { id: 'lujo_tech', label: 'Lujo & Tecnología', icon: '⌚', hint: 'Favorece estrellas mediáticas y élite mundial' },
  riesgo: { id: 'riesgo', label: 'Apuestas & Cripto', icon: '🎲', hint: 'Paga más a perfiles picantes/polémicos; alto riesgo' },
};

export const SPONSOR_CLAUSES = {
  balanceado: {
    id: 'balanceado',
    label: 'Estándar',
    icon: '📋',
    hint: 'Equilibrio clásico entre sueldo fijo y premio por objetivo.',
    fixedMult: 1,
    bonusMult: 1,
  },
  fijo_seguro: {
    id: 'fijo_seguro',
    label: 'Fijo blindado (+12% fijo)',
    icon: '🛡️',
    hint: 'Asegurás +12% más de ingreso fijo a cambio de −20% en el bono final.',
    fixedMult: 1.12,
    bonusMult: 0.80,
  },
  todo_o_nada: {
    id: 'todo_o_nada',
    label: 'Cláusula Crack (+28% bono)',
    icon: '🔥',
    hint: 'Cedés −12% de fijo inicial, pero disparás +28% el bono si cumplís la meta.',
    fixedMult: 0.88,
    bonusMult: 1.28,
  },
};

export const SPONSORS = [
  // --- Rubro: Deportivo & Fitness (4 opciones) ---
  {
    id: "marca_deportiva",
    sector: "deportivo",
    name: "Marca Deportiva (Apex Gear)",
    short: "Apex Gear",
    icon: "👟",
    minFame: 8,
    minOvr: 0,
    basePay: 80000,
    perFame: 3000,
    goalBonus: 180000,
    goalDesc: "15+ goles (delantero), 10+ asist. (enganche), 12+ vallas (arquero) o ganar un título",
    personaDelta: 0,
    idolatryDelta: 0,
    desc: "Contrato de botines e indumentaria. Fijo estable + bono por rendimiento o título.",
  },
  {
    id: "bebida_energetica",
    sector: "deportivo",
    name: "Bebida Energética (Volt Strike)",
    short: "Volt Strike",
    icon: "⚡",
    minFame: 28,
    minOvr: 74,
    basePay: 180000,
    perFame: 4500,
    goalBonus: 300000,
    goalDesc: "Terminar Top 3 de liga o disputar la temporada con la Selección",
    personaDelta: 0,
    idolatryDelta: 0,
    desc: "Campaña deportiva de alto alcance. Paga mejor si mantenés físico y regularidad.",
  },
  {
    id: "suplementacion_fitness",
    sector: "deportivo",
    name: "Cadena Fitness & Rendimiento (CR-Lab)",
    short: "CR-Lab Fitness",
    icon: "🏋️",
    minFame: 46,
    minOvr: 80,
    basePay: 310000,
    perFame: 6000,
    goalBonus: 460000,
    goalDesc: "30+ PJ con alto despliegue físico (o título)",
    energyDelta: -4,
    personaDelta: 2,
    idolatryDelta: 0,
    warning: "Sesiones de entrenamiento filmadas: −4% energía al firmar",
    desc: "Premia obsesión física y entrenamiento invisible: atletas de gran resistencia desbloquean y cobran mucho más.",
  },
  {
    id: "botines_signature",
    sector: "deportivo",
    name: "Línea Signature Elite (Kinetix Pro)",
    short: "Kinetix Signature",
    icon: "🚀",
    minFame: 68,
    minOvr: 86,
    basePay: 540000,
    perFame: 8500,
    goalBonus: 760000,
    goalDesc: "Ganar título o cerrar campaña estelar (22+ G / 15+ A / 15+ VI)",
    energyDelta: -5,
    personaDelta: 2,
    idolatryDelta: 2,
    warning: "Gira de lanzamiento de tus botines: −5% energía al firmar",
    desc: "Tu propia línea de botines exclusivos. Explota el caché si sos un portento físico y figura de élite.",
  },
  // --- Rubro: Consumo & Familiar (4 opciones) ---
  {
    id: "cadena_lacteos",
    sector: "familiar",
    name: "Lácteos & Nutrición (El Campo)",
    short: "Lácteos El Campo",
    icon: "🥛",
    minFame: 10,
    minOvr: 0,
    basePay: 75000,
    perFame: 2800,
    goalBonus: 165000,
    goalDesc: "24+ partidos jugados con buena conducta deportiva",
    personaDelta: 2,
    idolatryDelta: 1,
    warning: "Exige imagen limpia (persona > −40)",
    desc: "Tu primer comercial familiar en TV abierta. Ideal para arrancar con perfil querido por la gente.",
  },
  {
    id: "automotriz_nacional",
    sector: "familiar",
    name: "Automotriz Familiar (Veloce Touring)",
    short: "Veloce SUV",
    icon: "🚗",
    minFame: 32,
    minOvr: 76,
    basePay: 220000,
    perFame: 5000,
    goalBonus: 340000,
    goalDesc: "30+ partidos jugados con buena conducta",
    energyDelta: -4,
    personaDelta: 2,
    idolatryDelta: 0,
    warning: "Rodajes en familia: −4% energía al firmar; rechaza perfiles muy polémicos",
    desc: "Camionetas y campañas familiares. Paga más a jugadores serenos o con hogar formado.",
  },
  {
    id: "supermercado_hogar",
    sector: "familiar",
    name: "Alimentos & Hogar Global (Líder Fam)",
    short: "Alimentos Hogar",
    icon: "🏡",
    minFame: 50,
    minOvr: 80,
    basePay: 360000,
    perFame: 6800,
    goalBonus: 540000,
    goalDesc: "Terminar Top 4 en liga o disputar torneo con Selección",
    personaDelta: 3,
    idolatryDelta: 2,
    warning: "Exige imagen limpia (persona > −40); rechaza escándalos",
    desc: "Comerciales hogareños de alcance masivo: si tenés pareja/hijos y perfil ejemplar, tu caché se dispara.",
  },
  {
    id: "embajador_solidario",
    sector: "familiar",
    name: "Embajador Educativo Global (Sonrisas)",
    short: "Fundación Sonrisas",
    icon: "🤝",
    minFame: 72,
    minOvr: 84,
    basePay: 590000,
    perFame: 9200,
    goalBonus: 820000,
    goalDesc: "Top 3 de liga o disputar copa internacional / Selección",
    personaDelta: 4,
    idolatryDelta: 4,
    warning: "Exige ejemplo público intachable (persona > −40)",
    desc: "Campaña humanitaria mundial reservada para ídolos ejemplares con aura familiar.",
  },
  // --- Rubro: Lujo & Tecnología (4 opciones) ---
  {
    id: "audio_urbano",
    sector: "lujo_tech",
    name: "Audio & Wearables (Pulse Sound)",
    short: "Pulse Sound",
    icon: "🎧",
    minFame: 22,
    minOvr: 72,
    basePay: 145000,
    perFame: 3800,
    goalBonus: 240000,
    goalDesc: "26+ PJ o destacar (10+ G / 8+ A / 10+ VI)",
    personaDelta: 0,
    idolatryDelta: 0,
    desc: "Auriculares inalámbricos y estilo urbano para abrir camino en el segmento tecnológico.",
  },
  {
    id: "automotriz_deportiva",
    sector: "lujo_tech",
    name: "Superdeportivos (Scuderia Aura)",
    short: "Scuderia Aura",
    icon: "🏎️",
    minFame: 52,
    minOvr: 81,
    basePay: 390000,
    perFame: 7200,
    goalBonus: 550000,
    goalDesc: "Terminar Top 4 en liga o ganar un título oficial",
    energyDelta: -5,
    personaDelta: -1,
    idolatryDelta: 0,
    warning: "Presentaciones y galas VIP: −5% energía al firmar",
    desc: "Embajador de deportivos de colección. Ideal para cracks con glamour y presencia mediática.",
  },
  {
    id: "relojeria_suiza",
    sector: "lujo_tech",
    name: "Alta Relojería (Chronos Genève)",
    short: "Chronos Genève",
    icon: "⌚",
    minFame: 70,
    minOvr: 85,
    basePay: 600000,
    perFame: 9000,
    goalBonus: 800000,
    goalDesc: "Ganar título importante o terminar Top 2 de liga con 28+ PJ",
    energyDelta: -8,
    formDelta: -1,
    missPenalty: 180000,
    missFameDelta: -3,
    warning: "Galas de lujo: −8% energía y −1 forma al firmar; multa si no cumplís",
    desc: "Embajador de lujo internacional: paga fortunas pero las giras nocturnas afectan tu puesta a punto.",
  },
  {
    id: "gigante_tecnologico",
    sector: "lujo_tech",
    name: "Gigante Tech Global (Aether)",
    short: "Aether Tech",
    icon: "🌐",
    minFame: 82,
    minOvr: 88,
    basePay: 920000,
    perFame: 11000,
    goalBonus: 1150000,
    goalDesc: "Ganar Copa Continental, Mundial o cerrar año estelar (25+ G / 18+ A / 18+ VI)",
    energyDelta: -10,
    dtDelta: -3,
    missPenalty: 320000,
    missFameDelta: -5,
    warning: "−10% energía y −3 DT por giras globales; incumplir cuesta −$320 mil y −5 fama",
    desc: "El megacontrato reservado para súper estrellas de élite. Exigencia máxima dentro y fuera de la cancha.",
  },
  // --- Rubro: Apuestas & Cripto (4 opciones) ---
  {
    id: "fantasy_liga",
    sector: "riesgo",
    name: "Fantasy & Pronósticos (ProdePlay)",
    short: "ProdePlay",
    icon: "📱",
    minFame: 18,
    minOvr: 0,
    basePay: 140000,
    perFame: 3600,
    goalBonus: 230000,
    goalDesc: "28+ PJ o rendir fuerte (12+ G / 8+ A / 10+ VI)",
    personaDelta: -2,
    idolatryDelta: 0,
    warning: "−2 perfil público al asociarte a pronósticos",
    desc: "App de fantasy futbolero con buen fijo inicial y entrada directa al rubro comercial de riesgo.",
  },
  {
    id: "casa_apuestas",
    sector: "riesgo",
    name: "Casa de Apuestas (BetGol Global)",
    short: "BetGol",
    icon: "🎲",
    minFame: 48,
    minOvr: 0,
    basePay: 350000,
    perFame: 7000,
    goalBonus: 480000,
    goalDesc: "28+ PJ con campaña estelar (20+ G / 14+ A / 14+ VI)",
    personaDelta: -4,
    idolatryDelta: -2,
    warning: "−4 perfil público y −2 idolatría al firmar",
    desc: "Cheque pesado que divide opiniones, pero paga extra a figuras polémicas o picantes.",
  },
  {
    id: "cripto_exchange",
    sector: "riesgo",
    name: "Cripto Exchange (NovaCoin)",
    short: "NovaCoin",
    icon: "🪙",
    minFame: 58,
    minOvr: 82,
    basePay: 480000,
    perFame: 8000,
    goalBonus: 650000,
    goalDesc: "Llegar a una Final oficial o ganar un título en el año",
    personaDelta: -6,
    idolatryDelta: 0,
    missPenalty: 250000,
    missFameDelta: -4,
    missIdolatryDelta: -3,
    warning: "−6 perfil; si no cumplís la meta: multa de −$250 mil, −4 fama y −3 idolatría",
    desc: "Contrato millonario de alto riesgo mediático: si no llegás a una final, estalla la polémica por el token.",
  },
  {
    id: "casino_metaverso",
    sector: "riesgo",
    name: "Casino VIP Internacional (LuxRoyale)",
    short: "LuxRoyale VIP",
    icon: "🃏",
    minFame: 74,
    minOvr: 85,
    basePay: 680000,
    perFame: 10000,
    goalBonus: 950000,
    goalDesc: "Ganar al menos 1 título oficial en la temporada",
    personaDelta: -9,
    idolatryDelta: -4,
    dtDelta: -4,
    missPenalty: 400000,
    missFameDelta: -6,
    missIdolatryDelta: -4,
    warning: "−9 perfil, −4 idolatría y −4 DT; si no sos campeón: multa de −$400 mil y −6 fama",
    desc: "Dinero descomunal para ídolos irreverentes, con altísimo costo de imagen si la temporada sale mal.",
  },
];

function quickOvr(player) {
  const vals = Object.values(player?.stats || {}).filter(v => Number.isFinite(v));
  return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 70;
}

/**
 * Computes public-image / lifestyle compatibility for a sponsor sector:
 * - Deportivo: athletes with high resistencia/potencia & training gear unlock sooner and earn up to +35%.
 * - Familiar: exemplary persona & partner/children unlock sooner and earn up to +40%; villains get blocked or penalized.
 * - Riesgo: spicy/controversial persona (-20 or below) unlocks sooner and earns up to +30%.
 */
export function getSponsorAffinity(sponsor, player) {
  if (!sponsor || !player) return { payMult: 1, fameDiscount: 0, requiredFame: sponsor?.minFame || 0, blockedReason: null, label: 'Estándar', tone: 'neutral' };
  const persona = player.persona || 0;
  const stats = player.stats || {};
  const owned = new Set(player.lifestyle || []);
  const hasFamily = Boolean(player.personalLife?.partner || player.family?.partner || player.personalLife?.children?.length || player.family?.hasChild);
  const res = stats.resistencia ?? 70;
  const pot = stats.potencia ?? stats.reflejos ?? 70;

  let payMult = 1;
  let fameDiscount = 0;
  let blockedReason = null;
  let label = 'Afinidad estándar';
  let tone = 'neutral';

  if (sponsor.sector === 'deportivo') {
    const trainGear = Number(owned.has('fisio_personal')) + Number(owned.has('preparador_elite')) + Number(owned.has('centro_alto_rendimiento'));
    if (res >= 80 || pot >= 82 || trainGear >= 1) {
      payMult += Math.min(0.35, (res >= 85 ? 0.16 : 0.08) + (pot >= 85 ? 0.08 : 0) + trainGear * 0.06);
      fameDiscount += Math.min(12, 4 + trainGear * 4);
      label = `Perfil atleta (+${Math.round((payMult - 1) * 100)}%)`;
      tone = 'good';
    }
    if (owned.has('palco_vip_nocturno')) {
      payMult -= 0.15;
      label = 'Choca con vida nocturna (−15%)';
      tone = 'bad';
    }
  } else if (sponsor.sector === 'familiar') {
    if (persona <= -40) {
      blockedReason = 'Rechaza perfiles muy polémicos (perfil > −40)';
      label = 'Perfil incompatible';
      tone = 'bad';
    } else if (persona >= 25 || hasFamily) {
      payMult += (persona >= 50 ? 0.22 : persona >= 25 ? 0.10 : 0) + (hasFamily ? 0.18 : 0);
      fameDiscount += (persona >= 35 ? 6 : 0) + (hasFamily ? 6 : 0);
      label = `Imagen familiar (+${Math.round((payMult - 1) * 100)}%)`;
      tone = 'good';
    } else if (persona < -10) {
      payMult -= 0.20;
      fameDiscount -= 8;
      label = 'Imagen fría con marcas familiares (−20%)';
      tone = 'warn';
    }
  } else if (sponsor.sector === 'riesgo') {
    if (persona <= -20) {
      payMult += persona <= -50 ? 0.30 : 0.16;
      fameDiscount += persona <= -50 ? 12 : 6;
      label = `Imán de polémica (+${Math.round((payMult - 1) * 100)}%)`;
      tone = 'good';
    } else if (persona >= 55) {
      payMult -= 0.15;
      label = 'Perfil conservador (−15%)';
      tone = 'warn';
    }
  } else if (sponsor.sector === 'lujo_tech') {
    if ((player.fame || 0) >= 80 || owned.has('reloj_oro_diamantes') || owned.has('auto_deportivo')) {
      payMult += 0.18;
      fameDiscount += 6;
      label = 'Glamour y élite (+18%)';
      tone = 'good';
    }
  }

  payMult = Math.max(0.7, Math.min(1.45, Number(payMult.toFixed(2))));
  const requiredFame = Math.max(5, (sponsor.minFame || 0) - fameDiscount);
  return { payMult, fameDiscount, requiredFame, blockedReason, label, tone };
}

export function getActiveSponsorIds(player) {
  if (Array.isArray(player?.sponsors) && player.sponsors.length) return [...new Set(player.sponsors)];
  return player?.sponsor ? [player.sponsor] : [];
}

export function getActiveSponsors(player) {
  return getActiveSponsorIds(player).map(id => SPONSORS.find(s => s.id === id)).filter(Boolean);
}

export function canSignSponsor(sponsor, player) {
  if (!sponsor || !player || player.isRetired) return { ok: false, reason: 'No disponible' };
  const midSeason = Boolean(player.seasonInProgress?.results?.length);
  if (midSeason) return { ok: false, reason: 'Entre temporadas' };
  const active = getActiveSponsors(player);
  if (active.some(s => s.id === sponsor.id)) return { ok: false, reason: 'Ya firmado' };
  if (active.some(s => s.sector === sponsor.sector)) return { ok: false, reason: `Ya tenés ${SPONSOR_SECTORS[sponsor.sector]?.label}` };
  const aff = getSponsorAffinity(sponsor, player);
  if (aff.blockedReason) return { ok: false, reason: aff.blockedReason };
  const ovr = quickOvr(player);
  if (sponsor.minOvr && ovr < sponsor.minOvr) return { ok: false, reason: `Requiere OVR ${sponsor.minOvr}+` };
  if ((player.fame || 0) < aff.requiredFame) return { ok: false, reason: `Requiere ${aff.requiredFame} fama` };
  return { ok: true, reason: null, affinity: aff };
}

export function sponsorFixedPay(sponsor, fame = 0, player = null, clauseId = null) {
  if (!sponsor) return 0;
  const f = Math.min(100, Math.max(0, fame || 0));
  const mult = player ? getSponsorAffinity(sponsor, player).payMult : 1;
  const effectiveClause = clauseId || player?.sponsorClauses?.[sponsor.id] || 'balanceado';
  const clause = SPONSOR_CLAUSES[effectiveClause] || SPONSOR_CLAUSES.balanceado;
  return Math.round(((sponsor.basePay + sponsor.perFame * f) * mult * clause.fixedMult) / 1000) * 1000;
}

export function sponsorGoalBonusPay(sponsor, player = null, clauseId = null) {
  if (!sponsor) return 0;
  const mult = player ? getSponsorAffinity(sponsor, player).payMult : 1;
  const effectiveClause = clauseId || player?.sponsorClauses?.[sponsor.id] || 'balanceado';
  const clause = SPONSOR_CLAUSES[effectiveClause] || SPONSOR_CLAUSES.balanceado;
  return Math.round((sponsor.goalBonus * mult * clause.bonusMult) / 1000) * 1000;
}

function evaluateSingleSponsor(sponsor, player, seasonData, titles) {
  const aff = getSponsorAffinity(sponsor, player);
  const fixed = sponsorFixedPay(sponsor, player.fame, player);
  const pos = player.position || 'delantero';
  const goals = seasonData?.goals || 0;
  const assists = seasonData?.assists || 0;
  const cleanSheets = seasonData?.cleanSheets || 0;
  const matches = seasonData?.matches || 0;
  const leaguePos = seasonData?.leagueStanding?.position ?? 99;
  const hasMajorTitle = titles.some(t => t.kind === 'continental' || t.kind === 'intercontinental')
    || Boolean(seasonData?.nationalTeam?.reachedFinal && seasonData?.wonNationalFinal);

  let met = false;
  if (sponsor.id === 'marca_deportiva') {
    met = titles.length > 0
      || (pos === 'delantero' && goals >= 15)
      || (pos === 'enganche' && assists >= 10)
      || (pos === 'arquero' && cleanSheets >= 12);
  } else if (sponsor.id === 'bebida_energetica') {
    met = leaguePos <= 3 || Boolean(seasonData?.nationalTeam);
  } else if (sponsor.id === 'suplementacion_fitness') {
    met = matches >= 30 || titles.length > 0;
  } else if (sponsor.id === 'botines_signature') {
    met = titles.length > 0
      || (pos === 'delantero' && goals >= 22)
      || (pos === 'enganche' && assists >= 15)
      || ((pos === 'arquero' || pos === 'defensor') && cleanSheets >= 15);
  } else if (sponsor.id === 'cadena_lacteos') {
    met = matches >= 24 && (player.persona ?? 0) >= -30;
  } else if (sponsor.id === 'automotriz_nacional' || sponsor.id === 'automotriz_familiar') {
    met = matches >= 30 && (player.persona ?? 0) >= -30;
  } else if (sponsor.id === 'supermercado_hogar') {
    met = leaguePos <= 4 || Boolean(seasonData?.nationalTeam);
  } else if (sponsor.id === 'embajador_solidario') {
    met = leaguePos <= 3 || Boolean(seasonData?.nationalTeam) || hasMajorTitle;
  } else if (sponsor.id === 'audio_urbano') {
    met = matches >= 26
      || (pos === 'delantero' && goals >= 10)
      || (pos === 'enganche' && assists >= 8)
      || ((pos === 'arquero' || pos === 'defensor') && cleanSheets >= 10);
  } else if (sponsor.id === 'automotriz_deportiva') {
    met = leaguePos <= 4 || titles.length > 0;
  } else if (sponsor.id === 'relojeria_suiza') {
    met = titles.length > 0 || (leaguePos <= 2 && matches >= 28);
  } else if (sponsor.id === 'gigante_tecnologico') {
    met = hasMajorTitle || (
      matches >= 28 && (
        (pos === 'delantero' && goals >= 25)
        || (pos === 'enganche' && assists >= 18)
        || ((pos === 'arquero' || pos === 'defensor') && cleanSheets >= 18)
      )
    );
  } else if (sponsor.id === 'fantasy_liga') {
    met = matches >= 28
      || (pos === 'delantero' && goals >= 12)
      || (pos === 'enganche' && assists >= 8)
      || ((pos === 'arquero' || pos === 'defensor') && cleanSheets >= 10);
  } else if (sponsor.id === 'casa_apuestas') {
    met = matches >= 28 && (
      (pos === 'delantero' && goals >= 20)
      || (pos === 'enganche' && assists >= 14)
      || (pos === 'arquero' && cleanSheets >= 14)
    );
  } else if (sponsor.id === 'cripto_exchange') {
    met = titles.length > 0 || Boolean(seasonData?.reachedFinal || seasonData?.nationalTeam?.reachedFinal);
  } else if (sponsor.id === 'casino_metaverso') {
    met = titles.length > 0;
  }

  const bonus = met ? sponsorGoalBonusPay(sponsor, player) : 0;
  const penalty = !met ? (sponsor.missPenalty || 0) : 0;
  const famePenalty = !met ? (sponsor.missFameDelta || 0) : 0;
  const idolatryPenalty = !met ? (sponsor.missIdolatryDelta || 0) : 0;
  return {
    id: sponsor.id,
    sector: sponsor.sector,
    name: sponsor.short,
    fullName: sponsor.name,
    icon: sponsor.icon,
    fixed,
    bonus,
    penalty,
    famePenalty,
    idolatryPenalty,
    met,
    payMult: aff.payMult,
    total: fixed + bonus - penalty,
  };
}

/** Compute payout (and penalties) for all active sector sponsors at season close. */
export function evaluateSponsorPayout(player, seasonData, { titles = [] } = {}) {
  const active = getActiveSponsors(player);
  if (!active.length) return null;
  const items = active.map(sp => evaluateSingleSponsor(sp, player, seasonData, titles));
  const first = items[0];
  return {
    ...first,
    items,
    fixed: items.reduce((s, i) => s + i.fixed, 0),
    bonus: items.reduce((s, i) => s + i.bonus, 0),
    penalty: items.reduce((s, i) => s + i.penalty, 0),
    famePenalty: items.reduce((s, i) => s + i.famePenalty, 0),
    idolatryPenalty: items.reduce((s, i) => s + i.idolatryPenalty, 0),
    met: items.every(i => i.met),
    total: items.reduce((s, i) => s + i.total, 0),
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
