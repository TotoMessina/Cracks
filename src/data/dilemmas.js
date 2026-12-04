// Narrative Dilemmas & Career Decisions for El Ídolo
// High-stakes choices with direct consequences on Stats, Idolatry, Fame, and Club status
import { getLeague } from './clubs';

const followUp = (dilemmaId, delay = 1) => ({ type: 'followUp', dilemmaId, delay });
const personalNews = (headline, sub, tag) => ({ type: 'press', headline, sub, tag });

export const DILEMMAS = [
  // 1. Vida Nocturna & Amigos
  {
    id: "clasico_previa",
    title: "La Noche Antes del Clásico",
    category: "vida_nocturna",
    text: "Tus amigos de la infancia te invitan a un asado y una fiesta clandestina la noche previa al partido más caliente del año. «Tranqui, volvemos a las dos», te dicen.",
    options: [
      {
        text: "Ir a la joda: «Una cerveza no le hace mal a nadie».",
        outcome: "Te sacaron una foto en el boliche a las 4 AM. El DT te cuelga medio tiempo, pero la historia se hizo viral.",
        effects: { forma: -1, resistencia: -2, fama: 4, idolatria: -5, persona: -10 },
        actions: [{ type: 'followUp', dilemmaId: 'clasico_previa_reincidencia', delay: 1, label: 'El DT te va a poner a prueba.' }]
      },
      {
        text: "Quedarte concentrado mirando videos del rival.",
        outcome: "Llegas al partido con la mente afilada y descansas como un profesional.",
        effects: { forma: 1, definicion: 1, pegada: 1, reflejos: 1, liderazgo: 1, idolatria: 4, persona: 8 }
      }
    ]
  },

  // 2. Lesiones & Sacrificio
  {
    id: "lesion_semifinal",
    title: "El Desgarro y la Noche Copera",
    category: "lesion",
    text: "En la semifinal de ida sentiste un pinchazo en el isquiotibial. El médico te dice que tenés un desgarro de 4 mm. La vuelta se juega en 4 días y la gente te suplica que juegues.",
    options: [
      {
        text: "Infiltrarte con anestesia: «Me rompo todo pero la juego».",
        outcome: "Entraste como un león herido, jugaste con el corazón y la hinchada coreó tu nombre hasta las lágrimas, pero terminaste la temporada con la pierna a la miseria.",
        effects: { idolatria: 15, fama: 6, resistencia: -4, definicion: 2, pegada: 2, reflejos: 2 },
        actions: [{ type: 'nextSeason', injuryRisk: 8, label: '+8% de riesgo de lesión por la infiltración' }]
      },
      {
        text: "Cuidarte y recuperarte: «Primero está mi salud y mi carrera».",
        outcome: "El equipo empató sin vos. Algunos hinchas en redes te criticaron por frío, pero estás al 100% para lo que viene.",
        effects: { resistencia: 3, forma: 1, idolatria: -6 }
      }
    ]
  },

  // 3. Prensa & Declaraciones
  {
    id: "arbitraje_prensa",
    title: "Micrófono Abierto: Bronca con el Juez",
    category: "prensa",
    text: "El árbitro les cobró un penal inventado en el minuto 94. Al salir del vestuario, todos los micrófonos de la televisión te apuntan a la cara: «¿Qué tenés para decir del penal?»",
    options: [
      {
        text: "Prender fuego todo: «Esto fue un afano descarado, nos robaron en la cara».",
        outcome: "El tribunal de disciplina te metió 2 fechas de sanción, pero la gente del club te ama por decir la verdad que todos callan.",
        effects: { idolatria: 12, liderazgo: 3, dinero: -10000, fama: 5, persona: -12 },
        actions: [{ type: 'nextSeason', suspension: 2, label: '2 fechas de sanción' }]
      },
      {
        text: "Bajarle el tono: «Los árbitros se equivocan como nosotros, hay que seguir».",
        outcome: "Respuesta impecable de profesional. La prensa elogia tu madurez y el DT te felicita por la frialdad.",
        effects: { liderazgo: 2, fama: 2, forma: 1, persona: 10 }
      }
    ]
  },

  // 4. Vestuario & Jerarquías
  {
    id: "pelea_referente",
    title: "Tormenta en el Vestuario",
    category: "vestuario",
    text: "El capitán del equipo, un veterano de mil batallas, te recriminó a los gritos una jugada donde no le diste el pase: «¡Acá no se juega para la tribuna, pibe!». Todo el plantel mira en silencio.",
    options: [
      {
        text: "Plantarte cara a cara: «El que manda en la cancha hoy soy yo».",
        outcome: "Se armó un revuelo tremendo. Tuvieron que separarlos. El vestuario quedó dividido, pero ganaste estatus de líder con carácter.",
        effects: { liderazgo: 5, potencia: 2, mando: 2, idolatria: -2 }
      },
      {
        text: "Bajar la mirada y pedir disculpas: «Tenés razón, la próxima te la doy».",
        outcome: "El referente te puso el brazo al hombro al final de la práctica. Te ganaste su respeto y sus consejos.",
        effects: { liderazgo: 2, pegada: 1, reflejos: 1, idolatria: 4 }
      }
    ]
  },

  // 5. Definiciones calientes
  {
    id: "penal_minuto_90",
    positions: ['delantero', 'enganche'],
    title: "El Penal del Campeonato",
    category: "final",
    text: "Minuto 93 de un clásico decisivo. 1 a 1 en el marcador. Penal para tu equipo. La pelota quema en el pasto y el designado habitual mira al banco dudando.",
    options: [
      {
        text: "Agarrar la pelota vos mismo: «Dejamela a mí, esto lo defino yo».",
        outcome: "Caminaste al punto del penal con 50.000 personas enmudecidas. Tu personalidad intimidó al arquero rival.",
        effects: { liderazgo: 4, fama: 5, definicion: 2, idolatria: 8 }
      },
      {
        text: "Darle confianza a tu compañero: «Pateala vos amigo, la vas a clavar».",
        outcome: "Un acto de humildad que unió al grupo para siempre. Tu compañero tomó coraje y la mandó a guardar.",
        effects: { liderazgo: 3, forma: 1, idolatria: 3 }
      }
    ]
  },

  // 6. Oferta tentadora
  {
    id: "oferta_petrodolares",
    title: "La Tentación de Medio Oriente",
    category: "negocios",
    text: "Un emisario de un club árabe llega con una prima de 3 millones de dólares para vos y un sueldo astronómico. Tu club necesita vender para pagar deudas.",
    options: [
      {
        text: "Quedarte por amor a la camiseta: «La gloria no se compra con plata».",
        outcome: "Rechazaste la fortuna. La hinchada te ovaciona de pie y se pintan murales con tu frase en las calles del barrio.",
        effects: { idolatria: 20, fama: 6, dinero: 0 }
      },
      {
        text: "Aceptar la montaña de billetes: «Tengo que salvar a mi familia por 3 generaciones».",
        outcome: "Te vas a jugar en un estadio de jeques aplaudiendo. Tu cuenta bancaria estalla, aunque deportivamente competís en una liga exótica.",
        effects: { dinero: 3000000, fama: -2 },
        actions: [{ type: 'transfer', league: 'sau_pro', salaryMult: 1.6, years: 3, label: 'Te vas ya a la Saudi Pro League con un contrato de 3 años.' }]
      }
    ]
  },

  // 7. Selección Nacional
  {
    id: "llamado_seleccion",
    title: "La Camiseta de tu País",
    category: "seleccion",
    text: "El DT de la Selección te llama por teléfono: «Te estuve mirando, pibe. Te quiero convocar para la próxima doble fecha». El dilema: coincide con una fecha crucial de tu club.",
    options: [
      {
        text: "Viajar corriendo al predio: «Pisar el predio con los colores de mi patria es mi sueño».",
        outcome: "Debutaste en la Mayor con ovación de todo un país. Tu cotización mundial se disparó a las nubes.",
        effects: { fama: 12, liderazgo: 4, definicion: 2, pegada: 2, reflejos: 2, idolatria: 5 }
      },
      {
        text: "Pedir permiso para quedarte con tu club en este momento crítico.",
        outcome: "La hinchada de tu club no puede creer tu lealtad. El DT de la Selección prometió llamarte para el torneo continental.",
        effects: { idolatria: 15, forma: 2, liderazgo: 3 },
        actions: [{ type: 'nextSeason', forceCallUp: true, label: 'El DT de la Selección te convoca sí o sí' }]
      }
    ]
  },

  // 8. Ética & Apuestas
  {
    id: "apuestas_clandestinas",
    title: "El Hombre del Maletín",
    category: "etica",
    text: "Un sujeto bien vestido te intercepta en el estacionamiento del estadio: «Pibe, hacete sacar una amarilla antes de los 30 minutos del primer tiempo y hay $40.000 verdes en efectivo para vos».",
    options: [
      {
        text: "Echarlo a los gritos: «¡Andate ya o te arranco la cabeza, delincuente!».",
        outcome: "Denunciaste el hecho a la dirigencia. Tu ética intachable te convirtió en un ejemplo para todas las inferiores.",
        effects: { idolatria: 10, liderazgo: 4, forma: 1, persona: 15 }
      },
      {
        text: "Aceptar con disimulo: «Total una amarilla en mitad de cancha no le hace daño a nadie».",
        outcome: "Pegaste una patada desmedida a los 25 minutos y cobraste el dinero, pero la culpa te carcome por dentro cada vez que entrás a la cancha.",
        effects: { dinero: 40000, forma: -1, idolatria: -8, liderazgo: -3, persona: -25 },
        actions: [{ type: 'followUp', dilemmaId: 'apuestas_investigacion', delay: 1, label: 'Alguien filmó la patada...' }]
      }
    ]
  },

  // 9. Medios & Streamers
  {
    id: "streamer_polemica",
    title: "El Streamer del Momento",
    category: "prensa",
    text: "El streamer más popular de habla hispana te invita a prender directo en Twitch ante 120.000 espectadores la semana previa al clásico. Te pide que «tires un poco de picante».",
    options: [
      {
        text: "Prender y picantear: «El domingo los pasamos por arriba, no existen».",
        outcome: "El clip se volvió tendencia mundial en TikTok y Twitter. El clásico se calentó al máximo y tu fama explotó.",
        effects: { fama: 10, dinero: 15000, forma: -1, potencia: 1, persona: -12 }
      },
      {
        text: "Agradecer y rechazar: «En la semana del clásico se habla en la cancha».",
        outcome: "El cuerpo técnico y los hinchas grandes valoraron tu seriedad de tipo grande que no se marea con las luces.",
        effects: { liderazgo: 3, idolatria: 6, forma: 1, persona: 10 }
      }
    ]
  },

  // 10. Hinchada & Barras
  {
    id: "visita_barra",
    title: "La Visita al Entrenamiento",
    category: "hinchada",
    text: "Tras dos derrotas seguidas, diez referentes de la barra brava entran al vestuario sin golpear la puerta. El clima se corta con una gillette: «El domingo hay que ganar como sea».",
    options: [
      {
        text: "Poner el pecho adelante: «Acá nos rompemos el lomo todos los días, respeten».",
        outcome: "Hubo tensión extrema, pero te plantaste sin temblar. El plantel te miró como al verdadero líder del club.",
        effects: { liderazgo: 6, potencia: 2, idolatria: 4 }
      },
      {
        text: "Bajar la cabeza y prometer: «Quédense tranquilos que vamos a dejar la vida».",
        outcome: "Evitaste un problema mayor y la barra se retiró conforme con tus palabras.",
        effects: { forma: 1, liderazgo: -1, idolatria: 1 }
      }
    ]
  },

  // 11. Familia & Orígenes
  {
    id: "casa_madre",
    title: "La Promesa a la Vieja",
    category: "familia",
    text: "Llegó el cobro de tu primera prima importante en el fútbol profesional. Siempre soñaste con sacar a tu mamá del barrio humilde y comprarle una casa digna con jardín.",
    options: [
      {
        text: "Comprarle la casa a mamá sin dudarlo un segundo.",
        outcome: "Tu mamá lloró abrazada a vos con las llaves en la mano. La paz espiritual te llena de energía positiva para jugar.",
        effects: { dinero: -80000, forma: 2, idolatria: 8, liderazgo: 2 }
      },
      {
        text: "Priorizar un auto deportivo de alta gama para posicionar tu imagen.",
        outcome: "Llegas al entrenamiento en una nave que hace ruido, llamando la atención de las marcas y los fotógrafos.",
        effects: { dinero: -60000, fama: 8, idolatria: -2 }
      }
    ]
  },

  // 12. Pillería de potrero
  {
    id: "simulacion_penal",
    positions: ['delantero', 'enganche'],
    title: "La Picardía Criolla",
    category: "etica",
    text: "Minuto 89. Vas 0-0. Entrás al área gambeteando y el central rival tira la pierna sin tocarte. Podés tirarte a la pileta teatralmente o seguir corriendo exigido.",
    options: [
      {
        text: "Tirarte con todo: «En el potrero vale todo para ganar».",
        outcome: "El árbitro compró el engaño y cobró penal. Ganaron el partido, aunque las cámaras de TV te dejaron en evidencia ante el país.",
        effects: { definicion: 2, idolatria: 5, fama: -2, persona: -10 }
      },
      {
        text: "Seguir la jugada de pie intentando definir con orgullo.",
        outcome: "El remate salió mordido y terminó afuera, pero recibiste el aplauso de Fair Play de todo el estadio.",
        effects: { liderazgo: 3, forma: 1, fama: 3, persona: 12 }
      }
    ]
  },

  // 13. Asado de Grupo
  {
    id: "asado_unir_grupo",
    title: "El Asado de la Discordia",
    category: "vestuario",
    text: "El equipo viene dividido entre pibes y grandes. Proponés pagar un gran asado de costillar para todo el plantel, utileros y cuerpo médico para limar asperezas.",
    options: [
      {
        text: "Pagar el asado completo y tocar la guitarra hasta tarde.",
        outcome: "Comieron, cantaron cumbia y se dijeron las verdades en la cara. El grupo salió blindado y unido como una familia.",
        effects: { dinero: -5000, forma: 2, liderazgo: 5, idolatria: 4 }
      },
      {
        text: "Ahorrarte la plata y dejar que el DT lo resuelva con doble turno.",
        outcome: "El ambiente siguió frío en el vestuario, pero no gastaste un solo peso de tu bolsillo.",
        effects: { dinero: 0, forma: -1, liderazgo: -2 }
      }
    ]
  },

  // 14. Pibe de Inferiores
  {
    id: "pibe_inferiores",
    title: "La Joyita de Reserva",
    category: "vestuario",
    text: "Sube a primera un pibe de 16 años que juega en tu mismo puesto y es un demonio con la pelota. En la primera práctica te tira un caño en el loco.",
    options: [
      {
        text: "Felicitarlo, regalarle un par de botines y ser su mentor.",
        outcome: "El pibe te mira con ojos de devoción. Se convirtió en tu mejor socio adentro de la cancha.",
        effects: { liderazgo: 5, idolatria: 6, fama: 3 },
        actions: [{ type: 'followUp', dilemmaId: 'pibe_mentor_regreso', delay: 3, label: 'Ese pibe no se va a olvidar de vos.' }]
      },
      {
        text: "Meterle una murra justa en la siguiente jugada: «Bienvenido a Primera, nene».",
        outcome: "El pibe entendió de golpe cómo se juega por los porotos. Te hiciste respetar por todos los juveniles.",
        effects: { potencia: 3, liderazgo: 2, forma: 1 }
      }
    ]
  },

  // 15. Botines y Tradición
  {
    id: "botines_marca_rival",
    title: "Guerra de Botines",
    category: "negocios",
    text: "Una marca deportiva internacional te ofrece $150.000 al año para que uses sus botines color flúor fosforescente. Los hinchas más veteranos dicen que los cracks juegan con botines negros.",
    options: [
      {
        text: "Firmar el contrato de botines flúor: «La plata no tiene color».",
        outcome: "Tu calzado brilla bajo las luces del estadio. Tu cuenta bancaria festeja cada gambeta.",
        effects: { dinero: 150000, fama: 6, idolatria: -2 }
      },
      {
        text: "Mantener los botines de cuero negro tradicionales: «La elegancia no se negocia».",
        outcome: "Tu estampa clásica enamora a los hinchas de paladar negro. Sos el último romántico del fútbol.",
        effects: { idolatria: 8, pegada: 2, liderazgo: 2 }
      }
    ]
  },

  // 16. Cumpleaños Familiar
  {
    id: "cumple_15_hermana",
    title: "El Cumpleaños de 15",
    category: "familia",
    text: "El cumpleaños de 15 de tu hermana coincide con una concentración para un partido común de liga en el interior. Tu familia te pide que viajes aunque sea a soplar las velitas.",
    options: [
      {
        text: "Escaparte en auto unas horas para estar en el vals familiar.",
        outcome: "Bailaste el vals con tu hermana entre lágrimas. Llegaste con ojeras a la concentración, pero con el alma llena de amor.",
        effects: { forma: -1, resistencia: -1, liderazgo: 2, fama: 2 }
      },
      {
        text: "Quedarte en el hotel concentrado cumpliendo las órdenes del DT.",
        outcome: "Demostraste un profesionalismo de fierro. Tu familia lo entendió y el DT te puso de titular.",
        effects: { forma: 1, resistencia: 2, liderazgo: 3 }
      }
    ]
  },

  // 17. Capricho Táctico
  {
    id: "conflicto_tactico_dt",
    positions: ['delantero', 'enganche'],
    title: "La Pizarra del Entrenador",
    category: "vestuario",
    text: "El entrenador ideó un esquema ultradefensivo y te pide que bajes a marcar hasta el banderín de tu propio córner. «Acá corren todos o no juega nadie».",
    options: [
      {
        text: "Aceptar el rol de sacrificio por el bien táctico del equipo.",
        outcome: "Te mataste corriendo los 90 minutos tapando subidas del lateral rival. No pateaste al arco, pero el DT te aplaudió de pie.",
        effects: { resistencia: 4, liderazgo: 3, definicion: -1 }
      },
      {
        text: "Quedarte suelto arriba buscando el gol: «Yo juego donde lastimo».",
        outcome: "Apareciste fresco y metiste el gol de la victoria en una contra, aunque el DT te fulminó con la mirada en el vestuario.",
        effects: { definicion: 4, forma: 1, liderazgo: -2 }
      }
    ]
  },

  // 18. Redes Sociales
  {
    id: "redes_hinchas_insultos",
    positions: ['delantero', 'enganche'],
    title: "La Furia de las Redes",
    category: "prensa",
    text: "Erraste un gol clave en el último minuto y los comentarios de tus redes sociales se llenaron de críticas feroces y memes crueles.",
    options: [
      {
        text: "Responder con ironía y subir foto con tu auto: «Sigan hablando».",
        outcome: "Se armó un escándalo mediático descomunal. Los programas deportivos debatieron tu soberbia toda la semana.",
        effects: { fama: 8, idolatria: -8, forma: -1, persona: -10 }
      },
      {
        text: "Desinstalar las aplicaciones y entrenar el doble en silencio.",
        outcome: "Canalizaste la bronca en el gimnasio. En el siguiente partido entraste con sangre en los ojos y la rompiste.",
        effects: { definicion: 3, potencia: 3, forma: 2, liderazgo: 3, persona: 10 }
      }
    ]
  },

  // 19. Representante
  {
    id: "cambio_representante",
    title: "El Tiburón de Europa",
    category: "negocios",
    text: "Tu representante actual es el amigo que te llevaba a probarte en colectivo. Aparece un mega-agente de futbolistas de élite que te promete llevarte a Europa en 6 meses si firmas con él.",
    options: [
      {
        text: "Firmar con el mega-empresario europeo: «El tren pasa una sola vez».",
        outcome: "Tu cotización internacional voló y empezaron a llegar ojeadores de la Champions League a verte.",
        effects: { fama: 12, dinero: 100000, idolatria: -3 },
        actions: [{ type: 'flag', key: 'europeanAgent', value: true, label: 'Tu nuevo agente te va a conseguir una oferta de Europa en el próximo mercado.' }]
      },
      {
        text: "Mantenerte con tu amigo de la infancia: «La lealtad vale más que un contrato».",
        outcome: "Tu amigo lloró de emoción. El ambiente del fútbol elogió tus valores de potrero inquebrantables.",
        effects: { idolatria: 10, liderazgo: 4, forma: 1 }
      }
    ]
  },

  // 20. Festejo Alocado
  {
    id: "fiesta_campeon_descontrol",
    title: "El Festejo Descontrolado",
    category: "hinchada",
    text: "Tras conquistar un campeonato, el micro descapotable avanza entre miles de hinchas enloquecidos. Te pasan un bombo y una careta del clásico rival derrotado.",
    options: [
      {
        text: "Subirte al techo con el bombo y cantar con la hinchada a los gritos.",
        outcome: "Las fotos tuyas festejando como un hincha más se hicieron póster en las habitaciones de miles de chicos.",
        effects: { idolatria: 14, fama: 5, dinero: -5000, persona: -6 }
      },
      {
        text: "Festejar con mesura respetando al rival vencido.",
        outcome: "Demostraste clase y estirpe de crack respetado por propios y extraños.",
        effects: { liderazgo: 4, fama: 3, forma: 1, persona: 8 }
      }
    ]
  },

  // 21. Lujo en el Potrero
  {
    id: "pisotear_pelota_cargada",
    positions: ['delantero', 'enganche'],
    title: "La Pisada de la Discordia",
    category: "etica",
    text: "Van ganando 3 a 0 en el minuto 88. Te llega la pelota contra la raya. Podés pararte arriba de la pelota con las dos piernas al estilo potrero puro o jugar a un toque.",
    options: [
      {
        text: "Pararte arriba de la pelota y tirar un sombrero.",
        outcome: "La tribuna enloqueció coreando tu nombre, aunque los defensores rivales casi te parten las dos piernas de una patada.",
        effects: { gambeta: 4, idolatria: 8, forma: 1, resistencia: -2, persona: -12 }
      },
      {
        text: "Tocar simple hacia atrás respetando al rival.",
        outcome: "El capitán rival te estrechó la mano al finalizar. Clase y profesionalismo puro.",
        effects: { liderazgo: 3, pegada: 2, forma: 1, persona: 10 }
      }
    ]
  },

  // 22. Solidaridad Plantel
  {
    id: "huelga_sueldos_plantel",
    title: "Solidaridad con los Pibes",
    category: "vestuario",
    text: "La dirigencia le debe 4 meses de sueldo a los utileros y a los chicos de inferiores. El plantel propone no concentrar antes de un partido televisado. Los dirigentes te piden que no te sumes.",
    options: [
      {
        text: "Encabezar la protesta junto a tus compañeros: «Cobran todos o no juega nadie».",
        outcome: "Los dirigentes te miraron con bronca, pero los trabajadores del club te abrazaron llorando. Sos el líder moral de la institución.",
        effects: { liderazgo: 8, idolatria: 10, dinero: -20000 },
        actions: [{ type: 'flag', key: 'boardAngry', value: true, label: 'La dirigencia te va a ofrecer menos plata en la próxima renovación.' }]
      },
      {
        text: "Concentrar solo para cuidar tu relación con la comisión directiva.",
        outcome: "El presidente te premió con una mejora de contrato, pero el vestuario te dio la espalda.",
        effects: { liderazgo: -6, idolatria: -5 },
        actions: [{ type: 'salaryRaise', pct: 0.12, label: '💰 El presidente te sube el sueldo un 12%.' }]
      }
    ]
  },

  // 23. Inversiones Locas
  {
    id: "inversion_criptos",
    title: "El Lobo del Vestuario",
    category: "negocios",
    text: "Un compañero que se cree gurú financiero te propone meter $50.000 de tus ahorros en un fondo de inversión de criptomonedas y tecnología que promete triplicar en un año.",
    options: [
      {
        text: "Invertir los $50.000 en el fondo riesgoso.",
        outcome: "El mercado acompañó y recuperaste tu inversión con ganancias fabulosas para comprar lujos.",
        effects: {},
        actions: [{ type: 'gamble', chance: 0.55, win: { effects: { dinero: 120000, fama: 3 }, outcome: 'El fondo multiplicó tu plata. Tu compañero gurú ahora te pide consejos a vos.' }, lose: { effects: { dinero: -50000, forma: -1 }, outcome: 'El fondo se desplomó y perdiste los $50.000. Te pasaste la semana mirando gráficos en vez de entrenar.' } }]
      },
      {
        text: "Guardar el dinero en ladrillos seguros: «La plata se gana sudando la camiseta».",
        outcome: "Evitaste el estrés financiero y mantuviste tu cabeza 100% enfocada en los entrenamientos.",
        effects: { forma: 1, resistencia: 1, liderazgo: 2 }
      }
    ]
  },

  // 24. Bandera Popular
  {
    id: "bandera_barra_homenaje",
    title: "El Trapo en la Popular",
    category: "hinchada",
    text: "La hinchada confeccionó una bandera gigante con tu rostro y la frase «EL ÍDOLO DEL PUEBLO». Te invitan a inaugurarla en el quincho del club comiendo choripanes.",
    options: [
      {
        text: "Ir a compartir la noche con los hinchas en el quincho.",
        outcome: "Cantaste con ellos, firmaste camisetas y te convertiste en una leyenda de carne y hueso para la tribuna.",
        effects: { idolatria: 15, fama: 5, forma: 1 }
      },
      {
        text: "Agradecer por video desde tu casa para mantener distancia profesional.",
        outcome: "La bandera flamea igual en la tribuna, pero algunos sintieron que te faltó calor popular.",
        effects: { idolatria: 5, liderazgo: 1 }
      }
    ]
  },

  // 25. La Cinta de Capitán
  {
    id: "la_cinta_de_capitan",
    title: "El Brazalete Sagrado",
    category: "vestuario",
    text: "El entrenador decide sacarle la capitanía al zaguero veterano para dártela a vos frente a todo el grupo: «Este equipo necesita tu fuego sagrado».",
    options: [
      {
        text: "Aceptar la cinta con orgullo: «Asumo la responsabilidad histórica».",
        outcome: "Te calzaste el brazalete y guiaste al equipo al frente con presencia imponente ante los árbitros.",
        effects: { liderazgo: 8, idolatria: 8, pegada: 2 }
      },
      {
        text: "Rechazarla en público y devolvérsela a tu compañero veterano: «El capitán sigue siendo él».",
        outcome: "Un gesto de grandeza moral tan inmenso que conmovió a todo el fútbol nacional. Te ganaste la lealtad eterna del plantel.",
        effects: { liderazgo: 7, idolatria: 12, forma: 2 }
      }
    ]
  },

  // 26. Veteranía & Retiro
  {
    id: "oferta_dt_retiro",
    title: "El Banco de los Suplentes",
    category: "veterania",
    minAge: 32,
    text: "Con más de 32 años en el lomo, el DT te avisa que empezará a rotar el equipo y vas a ir al banco en varios partidos para darle rodaje a los jóvenes.",
    options: [
      {
        text: "Aceptar el rol de recambio de lujo y aportar experiencia en los minutos finales.",
        outcome: "Entraste en los momentos calientes con pura jerarquía y cabeza fría.",
        effects: { liderazgo: 6, definicion: 3, reflejos: 3, forma: 1, idolatria: 6 },
        actions: [{ type: 'nextSeason', matchesFactor: 0.8, injuryRisk: -5, label: 'Rotación: jugás menos partidos pero te cuidás (−5% lesión)' }]
      },
      {
        text: "Exigir titularidad absoluta: «Mientras respire, juego todos los partidos».",
        outcome: "Forzaste la máquina al límite. Tu orgullo conmovió a la gente, aunque tu cuerpo sintió el desgaste físico.",
        effects: { potencia: 3, agilidad: 3, resistencia: -3, idolatria: 4 },
        actions: [{ type: 'nextSeason', injuryRisk: 5, label: '+5% de riesgo de lesión por exigirte de más' }]
      }
    ]
  },

  // 27. El Clima Hostil
  {
    id: "el_clima_hostil_visitante",
    title: "La Caldera del Diablo",
    category: "hinchada",
    text: "Viajan a jugar de visitante en un estadio infernal. Al entrar a la cancha, 40.000 hinchas rivales te insultan a coro y te tiran monedas.",
    options: [
      {
        text: "Sonreír, aplaudir con ironía y pedirles que canten más fuerte.",
        outcome: "La hostilidad te encendió el fuego sagrado del potrero. Jugaste con rabia ganadora y silenciaste el estadio.",
        effects: { potencia: 4, mando: 4, liderazgo: 4, forma: 1, fama: 5 }
      },
      {
        text: "Mantener la mirada gacha y concentrarte estrictamente en la pelota.",
        outcome: "Demostraste hielo en las venas y no caíste en ninguna provocación del rival.",
        effects: { forma: 2, definicion: 2, pegada: 2, reflejos: 2, salida: 2 }
      }
    ]
  },

  // 28. Amor Eterno
  {
    id: "declaracion_amor_eterno",
    title: "El Juramento de Amor",
    category: "prensa",
    text: "En una entrevista en vivo por TV tras un clásico soñado, el periodista te pregunta: «¿Le jurás al hincha que jamás vestirías la camiseta del rival de toda la vida?».",
    options: [
      {
        text: "Jurar amor incondicional: «Nunca en mi vida, antes me corto las piernas».",
        outcome: "La hinchada enloqueció. La frase se convirtió en bandera, remeras y tatuajes populares.",
        effects: { idolatria: 20, fama: 8 },
        actions: [{ type: 'flag', key: 'swornLoyalty', value: 'currentClub', label: 'Juraste amor eterno: irte al rival ahora sería imperdonable.' }, { type: 'followUp', dilemmaId: 'juramento_tentacion', delay: 2, label: 'Algún día te van a poner a prueba...' }]
      },
      {
        text: "Ser cauto y diplomático: «Uno es profesional y nunca sabe qué depara el futuro».",
        outcome: "La prensa elogió tu madurez, pero algunos hinchas te tildaron de frío y calculador.",
        effects: { dinero: 20000, idolatria: -6, liderazgo: 1 }
      }
    ]
  },

  // 29. El Gol Fantasma
  {
    id: "el_gol_fantasma",
    positions: ['delantero', 'enganche'],
    title: "La Mano de Dios Moderna",
    category: "etica",
    text: "En un centro cerrado al área, metés un cabezazo que en realidad rozó en tu mano antes de entrar. El árbitro no vio nada y cobra gol. El arquero rival enloquece protestando.",
    options: [
      {
        text: "Festejarlo con el alma corriendo hacia la tribuna: «Si el juez no la vio, es gol».",
        outcome: "Gol convalidado y tres puntos a la bolsa. Los rivales te odian, pero la hinchada festeja la picardía.",
        effects: { definicion: 3, idolatria: 7, fama: 4, persona: -14 }
      },
      {
        text: "Acercarte al árbitro y confesar la mano con hidalguía deportiva.",
        outcome: "El gol fue anulado, pero tu gesto dio la vuelta al planeta como el Fair Play del año.",
        effects: { liderazgo: 6, fama: 10, idolatria: -2, forma: 1, persona: 15 }
      }
    ]
  },

  // 30. El DT Interino
  {
    id: "dt_interino_crisis",
    title: "La Crisis Institucional",
    category: "vestuario",
    minAge: 33,
    text: "El DT renunció en medio de una racha negra de 5 partidos sin ganar. El presidente te llama a solas: «Sos el ídolo del club. Necesito que vos armes el equipo y des la charla técnica».",
    options: [
      {
        text: "Ponerte el buzo de líder: armar la táctica y dar la arenga vos mismo.",
        outcome: "El equipo salió a la cancha transformado por tu arenga emotiva y cortaron la mala racha.",
        effects: { liderazgo: 10, mando: 5, idolatria: 12, forma: 2, pegada: 2 }
      },
      {
        text: "Negarte: «Yo soy jugador, contraten un entrenador profesional rápido».",
        outcome: "Cuidaste tu lugar de futbolista, aunque los dirigentes sintieron que les soltaste la mano en la tormenta.",
        effects: { resistencia: 2, liderazgo: -2, idolatria: 2 }
      }
    ]
  },

  // 31. Selección: Mundial Infiltrado
  {
    id: "seleccion_mundial_infiltrado",
    title: "Llamado a la Selección: ¿Infiltrarse o Bajarse?",
    category: "seleccion",
    text: "Llega la citación para el gran torneo con la Selección Nacional, pero venís arrastrando una molestia muscular importante. El cuerpo médico del club te pide reposo absoluto.",
    options: [
      {
        text: "Infiltrarse con analgésicos: «Por la camiseta de mi país juego en una pierna».",
        outcome: "Fuiste al torneo internacional con el corazón. Te consagraste ante los ojos de millones, aunque tu club se enfureció por el riesgo.",
        effects: { fama: 8, idolatria: 8, dt: -10, resistencia: -3, vestuario: 6 },
        actions: [{ type: 'nextSeason', injuryRisk: 6, label: '+6% de riesgo de lesión por jugar infiltrado' }]
      },
      {
        text: "Bajarse con madurez: «No estoy al 100%, que juegue un compañero sano».",
        outcome: "Tu club agradeció tu compromiso profesional y volviste a tu mejor nivel físico en las canchas.",
        effects: { forma: 1, resistencia: 3, dt: 10, vestuario: -4 }
      }
    ]
  },

  // 32. Selección: Guerra de Dorsales
  {
    id: "seleccion_dorsal_10",
    title: "La Guerra por la Camiseta en la Selección",
    category: "seleccion",
    text: "En la concentración nacional, una figura veterana reclama la camiseta emblemática del equipo que la prensa y los hinchas venían pidiendo para vos.",
    options: [
      {
        text: "Plantarte y pedir la titularidad y la camiseta: «Me la gané jugando al fútbol».",
        outcome: "Tu audacia dividió las aguas en el país. Los jóvenes te aclaman, pero los viejos del vestuario te miran con recelo.",
        effects: { liderazgo: 3, fama: 6, vestuario: -8, pegada: 1 },
        actions: [{ type: 'flag', key: 'nationalShirt10', value: true, label: 'En la próxima convocatoria vas a usar la 10.' }]
      },
      {
        text: "Cederle el número con una sonrisa: «El número no juega, juega el corazón».",
        outcome: "Mostraste una humildad que unió a todo el plantel nacional. El capitán te dio un abrazo frente a las cámaras.",
        effects: { vestuario: 12, dt: 8, liderazgo: 2 }
      }
    ]
  },

  // 33. Táctica del DT
  {
    id: "dt_tactica_jaula",
    positions: ['delantero', 'enganche'],
    title: "El Planteo Táctico: ¿Pico y Pala o Gambeta Libre?",
    category: "vestuario",
    text: "El entrenador prepara un partido cerrado y te ordena retroceder 40 metros para marcar al lateral contrario durante los 90 minutos: «Acá corren todos o vas al banco».",
    options: [
      {
        text: "Acatar la orden militar y tirarse a los pies.",
        outcome: "Terminaste con las piernas acalambradas pero el DT te aplaudió en el vestuario por tu disciplina de equipo.",
        effects: { dt: 15, resistencia: 2, vestuario: 5, forma: -1 }
      },
      {
        text: "Discutir la idea: «Si me ponés a correr marcadores perdés mi magia arriba».",
        outcome: "El técnico te mandó al banco dos partidos por contestador, pero cuando entraste la clavaste en el ángulo y demostraste tu razón.",
        effects: { dt: -18, definicion: 2, pegada: 2, fama: 4 }
      }
    ]
  },

  // 34. Clima de Vestuario
  {
    id: "vestuario_pelea_referentes",
    title: "Trompadas en el Entretiempo",
    category: "vestuario",
    text: "El equipo se fue al descanso perdiendo el clásico. En el túnel dos compañeros pesados se tiraron un cabezazo culpándose de la marca en el tiro libre.",
    options: [
      {
        text: "Separar de guapo y dar una arenga a los gritos para despertar al grupo.",
        outcome: "Te plantaste con personalidad de líder. El vestuario recuperó la cordura y salieron a empatarlo.",
        effects: { liderazgo: 4, vestuario: 14, dt: 8 }
      },
      {
        text: "Hacerse el desentendido tomando mate: «Es calentura de partido, ya se pasa».",
        outcome: "Nadie calmó las aguas y el segundo tiempo fue un desastre de desconcentración.",
        effects: { vestuario: -10, forma: -1 }
      }
    ]
  },

  // 35. Vacaciones y Energía
  {
    id: "recuperacion_playa_vs_gym",
    title: "El Receso: ¿Desconexión Total o Gimnasio Silencioso?",
    category: "entrenamiento",
    text: "Termina un semestre agotador con 45 partidos disputados. Tenés 20 días libres antes de empezar la pretemporada y tus amigos te invitan a una playa del caribe.",
    options: [
      {
        text: "Viajar a la playa, comer asado y apagar el teléfono durante dos semanas.",
        outcome: "Recargaste energías mentales y felicidad al 100%, aunque te costó una semana recuperar el aire en las pasadas.",
        effects: { forma: -1, resistencia: -1, energia: 30, fama: 3 }
      },
      {
        text: "Entrenar con preparador personal en doble turno durante el receso.",
        outcome: "Llegaste a la pretemporada hecho una fiera física. Volás en la cancha desde el día uno.",
        effects: { resistencia: 3, potencia: 2, agilidad: 2, energia: -10, dt: 8 }
      }
    ]
  },

  // 36. Respaldo al DT
  {
    id: "dt_crisis_respaldo",
    title: "Crisis de Resultados: ¿Salvar al Técnico o Dejarlo Caer?",
    category: "vestuario",
    text: "El equipo lleva cinco partidos sin ganar y la tribuna pide la cabeza del entrenador. La dirigencia te consulta en privado sobre el clima del vestuario.",
    options: [
      {
        text: "Poner el pecho por el DT: «El plantel está a muerte con este proyecto».",
        outcome: "El entrenador recuperó respaldo gracias a tu testimonio y te agradeció con una confianza inquebrantable.",
        effects: { dt: 22, vestuario: 8, idolatria: 4 }
      },
      {
        text: "Decir la verdad: «El mensaje ya no llega y hace falta un cambio de aire».",
        outcome: "A los dos días renunció el técnico. El vestuario quedó con cierta tensión pero llegó un nuevo DT con ganas.",
        effects: { vestuario: -6, dinero: 10000 },
        actions: [{ type: 'resetManager', value: 60, label: 'Llega un DT nuevo: la relación arranca de cero (60)' }]
      }
    ]
  },

  // ---------------- Position-specific dilemmas ----------------
  {
    id: "arquero_gol_insolito",
    position: "arquero",
    title: "El Blooper Bajo los Tres Palos",
    category: "prensa",
    text: "Se te escapó una pelota fácil entre las piernas en el clásico y las redes estallaron con memes crueles. El entrenador de arqueros te espera temprano en el predio.",
    options: [
      {
        text: "Tragar veneno, cerrar las redes y hacer doble turno de reflejos.",
        outcome: "Volviste al arco hecho un muro. Atajaste tres pelotas imposibles el domingo y el estadio coreó tu nombre.",
        effects: { reflejos: 3, agilidad: 2, forma: 1, dt: 6, persona: 8 }
      },
      {
        text: "Salir en la conferencia: «El pasto estaba horrible y la pelota viboreó».",
        outcome: "El clip dio la vuelta al mundo y te generó fama mediática, pero ni el DT ni la hinchada te compraron la excusa.",
        effects: { fama: 6, idolatria: -6, dt: -6, persona: -8 }
      }
    ]
  },
  {
    id: "arquero_salir_jugando",
    position: "arquero",
    title: "El DT Quiere un Arquero Líbero",
    category: "vestuario",
    text: "El técnico moderno te pide que juegues 15 metros adelantado y salgas tocando por abajo con los centrales aunque el 9 rival te presione en el área chica.",
    options: [
      {
        text: "Asumir el riesgo y entrenar juego con los pies todos los días.",
        outcome: "Tiraste dos enganches que hicieron infartar a la platea, pero el equipo salió limpio desde el fondo todo el año.",
        effects: { salida: 4, mando: 2, dt: 10, forma: 1 }
      },
      {
        text: "Plantarte con la vieja escuela: «En el área chica no se boludea, la reviento a la segunda bandeja».",
        outcome: "El DT bufó en el banco, pero los defensores te aplaudieron por darles seguridad sin regalar goles.",
        effects: { reflejos: 2, vestuario: 6, dt: -6, idolatria: 4 }
      }
    ]
  },
  {
    id: "arquero_penal_mente",
    position: "arquero",
    title: "Guerra Psicológica en el Penal",
    category: "final",
    text: "Penal decisivo en el minuto 90. El goleador rival agarra la pelota nervioso y evita mirarte a los ojos. Tenés diez segundos antes del silbato.",
    options: [
      {
        text: "Hablarle al oído, señalar el palo y hacerle el bailecito en la línea.",
        outcome: "Lo sacaste completamente de quicio: pateó afuera y te convertiste en un ícono de la mística copera.",
        effects: { mando: 3, fama: 8, idolatria: 8, reflejos: 1, persona: -10 }
      },
      {
        text: "Quedarte inmóvil estudiando su pie de apoyo en silencio absoluto.",
        outcome: "Leíste su cuerpo como un libro abierto y la mandaste al córner con una volada de póster.",
        effects: { reflejos: 3, agilidad: 2, forma: 1, persona: 8 }
      }
    ]
  },
  {
    id: "arquero_error_centro",
    position: "arquero",
    title: "Tormenta en el Área Chica",
    category: "vestuario",
    text: "Bajo un diluvio, dudaste en salir a cortar un córner al segundo palo y les empataron en el descuento. En el vestuario, el zaguero central te mira buscando culpables.",
    options: [
      {
        text: "Levantar la mano delante de todos: «Fue mía, muchachos. No vuelve a pasar».",
        outcome: "Tu autocrítica blindó al vestuario y te dio una autoridad enorme para ordenar la defensa.",
        effects: { mando: 4, vestuario: 10, salida: 2, idolatria: 4 }
      },
      {
        text: "Cruzarlo firme: «Si grito ¡mía!, me tenés que abrir el camino y no estorbar».",
        outcome: "Se dijeron las cosas de frente. El central entendió quién manda en el área chica, aunque el clima quedó picante.",
        effects: { mando: 3, salida: 3, vestuario: -4 }
      }
    ]
  },
  {
    id: "arquero_suplente_eterno",
    position: "arquero",
    title: "Sombra en el Arco",
    category: "vestuario",
    text: "En el puesto de arquero juega uno solo y el titular veterano no se resfría nunca. Llevás meses comiendo banco y aparece un club que pregunta por vos.",
    options: [
      {
        text: "Quedarte a pelear el puesto comiendo vidrio en los entrenamientos.",
        outcome: "Cuando le tocó una fecha de suspensión al titular, entraste y no saliste nunca más.",
        effects: { reflejos: 3, resistencia: 2, dt: 8 }
      },
      {
        text: "Declarar en la radio que necesitás atajar ya: «Un arquero sin ritmo se oxida».",
        outcome: "La declaración cayó mal en el cuerpo técnico, pero varios clubes tomaron nota de tu hambre.",
        effects: { fama: 5, dt: -10, agilidad: 2 }
      }
    ]
  },
  {
    id: "enganche_pase_vs_tiro",
    position: "enganche",
    title: "La Última Pelota: ¿Pase Filtrado o Bombazo?",
    category: "final",
    text: "Última jugada del partido, empatados 1-1. Tenés la pelota en la medialuna con perfil perfecto para el ángulo, pero tu 9 pica solo habilitado al vacío.",
    options: [
      {
        text: "Meter el pase filtrado de tres dedos entre los dos centrales.",
        outcome: "Dejaste al 9 mano a mano y la mandó a guardar. El vestuario te adora como el cerebro del equipo.",
        effects: { pegada: 3, liderazgo: 4, vestuario: 10, idolatria: 6, persona: 8 }
      },
      {
        text: "Enganchar hacia adentro y clavarla vos mismo en la ratonera.",
        outcome: "Un golazo antológico que salió en todos los noticieros, aunque el 9 se quedó protestando en el área.",
        effects: { gambeta: 3, pegada: 2, fama: 6, vestuario: -4, persona: -6 }
      }
    ]
  },
  {
    id: "enganche_pelea_pelota_parada",
    position: "enganche",
    title: "Dueño de la Pelota Parada",
    category: "vestuario",
    text: "Hay un tiro libre ideal en la puerta del área. El refuerzo estrella recién llegado agarra la pelota y te dice: «Esta la pateo yo».",
    options: [
      {
        text: "Imponer jerarquía con la 10: «Acá las paradas son mías».",
        outcome: "La clavaste contra el palo del arquero. Nadie volvió a discutir quién patea en el club.",
        effects: { pegada: 3, liderazgo: 4, idolatria: 5, vestuario: -3 }
      },
      {
        text: "Cederle el tiro y aconsejarle sobre la barrera.",
        outcome: "La pegó en el travesaño pero integraste al refuerzo al grupo desde el primer día.",
        effects: { liderazgo: 5, vestuario: 10, dt: 5 }
      }
    ]
  },
  {
    id: "enganche_ritmo_lento",
    position: "enganche",
    title: "¿Enganche Clásico o Todocampista?",
    category: "entrenamiento",
    text: "Un periodista táctico te critica en televisión diciendo que caminás la cancha y que «el 10 clásico murió en los noventa».",
    options: [
      {
        text: "Sumar pasadas aeróbicas para presionar arriba sin perder claridad.",
        outcome: "Sorprendiste a todos recuperando pelotas y asistiendo en el mismo minuto.",
        effects: { resistencia: 4, liderazgo: 2, dt: 8 }
      },
      {
        text: "Responder con fútbol puro: «El que corre es la pelota, no yo».",
        outcome: "Tiraste tres caños y dos asistencias sin despeinarte. Poesía pura de potrero.",
        effects: { gambeta: 3, pegada: 2, fama: 5, idolatria: 5 }
      }
    ]
  },
  {
    id: "delantero_sequia_goleadora",
    position: "delantero",
    title: "Siete Fechas Sin Mojar",
    category: "prensa",
    text: "Llevás siete partidos seguidos errando goles hechos debajo del arco y pegando tiros en los palos. La prensa empieza a pedir que vayas al banco.",
    options: [
      {
        text: "Quedarte una hora extra después de cada práctica pateando al arco vacío.",
        outcome: "Volviste a amigarte con la red y en el partido siguiente metiste un doblete salvador.",
        effects: { definicion: 4, forma: 1, dt: 6 }
      },
      {
        text: "Cambiar el chip y dedicarte a chocar centrales y asistir a tus compañeros.",
        outcome: "Sacrificaste tu estadística personal para abrir espacios, ganándote el aplauso del vestuario.",
        effects: { potencia: 3, gambeta: 2, vestuario: 8, idolatria: 4 }
      }
    ]
  },
  {
    id: "delantero_egoismo_area",
    position: "delantero",
    title: "¿El Pase al Costado o Romper el Arco?",
    category: "vestuario",
    text: "Contraataque letal 2 contra 1. Venís con la pelota dominada y el extremo acompaña solo por la izquierda, pero el olfato de 9 te pide patear.",
    options: [
      {
        text: "Patear cruzado a quemarropa: «El 9 vive del gol».",
        outcome: "Rompiste la red con un fierrazo imparable. Sos el goleador implacable que la tribuna exige.",
        effects: { definicion: 3, potencia: 2, vestuario: -3, idolatria: 4, persona: -6 }
      },
      {
        text: "Tocarla al medio para que la empuje tu compañero.",
        outcome: "El extremo te saltó encima abrazándote. El ataque del equipo se volvió imparable.",
        effects: { gambeta: 3, vestuario: 10, dt: 6, forma: 1, persona: 8 }
      }
    ]
  },
  {
    id: "delantero_duelo_centrales",
    position: "delantero",
    title: "Guerra Física con el Central",
    category: "hinchada",
    text: "El zaguero más rústico de la liga te pega dos codazos en el primer cuarto de hora y te avisa que «hoy no pasás de mitad de cancha».",
    options: [
      {
        text: "Ir al choque cuerpo a cuerpo y bancar cada pelota dividida.",
        outcome: "Lo sacaste a pasear con el lomo en dos pelotazos largos y terminaste entero.",
        effects: { potencia: 4, resistencia: 2, idolatria: 6 }
      },
      {
        text: "Salir de la cueva, tirarte atrás y volverlo loco a pura gambeta corta.",
        outcome: "Lo dejaste pintado dos veces y le sacaron amarilla antes del entretiempo.",
        effects: { gambeta: 4, definicion: 1, fama: 4 }
      }
    ]
  },

  // ---------------- Contextual dilemmas (loan, Europe vs South America, derby slump) ----------------
  {
    id: "prestamo_vidriera",
    context: "loan",
    title: "Cedido y Figura: ¿Guiño o Regreso?",
    category: "carrera",
    text: "En el club donde estás a préstamo jugás todos los domingos y la hinchada ya canta tu nombre. Después de un partido te preguntan en la tele si te querés quedar definitivamente.",
    options: [
      {
        text: "Hacerle un guiño a la gente local: «Acá me siento en casa».",
        outcome: "La tribuna explotó de alegría y el club quiere comprar tu pase, aunque el técnico de tu club dueño miró la nota con cara larga.",
        effects: { idolatria: 10, vestuario: 4, dt: -6, fama: 3 }
      },
      {
        text: "Ser claro: «Agradezco el cariño, pero mi objetivo es volver y triunfar en mi club».",
        outcome: "Algunos hinchas locales se enfriaron un poco, pero en tu club de origen valoraron tu hambre de revancha.",
        effects: { dt: 6, liderazgo: 3, persona: 6, idolatria: -4 }
      }
    ]
  },
  {
    id: "prestamo_clausula_miedo",
    context: "loan",
    title: "La Cláusula del Miedo",
    category: "carrera",
    text: "El fixture cruza a tu equipo actual con el club dueño de tu pase. No hay nada firmado que te impida jugar, pero el representante te sugiere cuidarte para no quedar mal allá.",
    options: [
      {
        text: "Salir a jugar al 100% y demostrarles lo que dejaron ir.",
        outcome: "Jugaste con fuego en los ojos. Te ganaste el respeto del vestuario y los diarios hablaron de vos toda la semana.",
        effects: { definicion: 2, pegada: 2, reflejos: 2, fama: 5, vestuario: 6, dt: -5 }
      },
      {
        text: "Respetar el pacto de caballeros y mirar el partido desde el palco.",
        outcome: "Tu club de origen agradeció el gesto diplomático, aunque acá sintieron que faltaste en la brava.",
        effects: { persona: 8, dt: 5, idolatria: -4 }
      }
    ]
  },
  {
    id: "europa_pizarron_tactico",
    context: "europe",
    title: "Invierno Europeo y Táctica de Pizarrón",
    category: "vestuario",
    text: "Frío bajo cero, doble turno de videoanálisis y un entrenador europeo obsesionado con los movimientos milimétricos sin pelota. Sentís que te están quitando chispa.",
    options: [
      {
        text: "Contratar analista privado y adaptarte al libreto táctico.",
        outcome: "Invertiste en tu adaptación y en un mes ya entendés cada relevo. El técnico te puso de ejemplo.",
        effects: { dinero: -25000, dt: 8, liderazgo: 3, resistencia: 2, persona: 6 }
      },
      {
        text: "Plantarte y pedir libertad para jugar a tu manera.",
        outcome: "En la cancha seguiste improvisando genialidades, aunque el DT no te perdona cuando no retrocedés.",
        effects: { gambeta: 3, definicion: 2, fama: 4, dt: -6, persona: -5 }
      }
    ]
  },
  {
    id: "europa_tabloides_prensa",
    context: "europe",
    title: "Los Tabloides No Perdonan",
    category: "prensa",
    text: "La prensa amarilla europea publicó una tapa inventando una pelea en el vestuario justo antes de una noche clave de copa continental.",
    options: [
      {
        text: "Contestar con altura: «El vestuario está más unido que nunca».",
        outcome: "Apagaste el incendio en dos minutos y el grupo salió fortalecido a la cancha.",
        effects: { vestuario: 6, persona: 8, forma: 1 }
      },
      {
        text: "Cruzar en vivo al periodista que armó la opereta.",
        outcome: "El video dio la vuelta al mundo en redes. Te volviste viral, aunque la liga te llamó la atención.",
        effects: { fama: 6, idolatria: 4, persona: -10 }
      }
    ]
  },
  {
    id: "sudamerica_mistica_copera",
    context: "south_america",
    title: "Noche Brava de Visitante en el Continente",
    category: "vestuario",
    text: "Viaje eterno en chárter, hotel cercado por bombos y bengalas a las tres de la madrugada antes de un partido chivo por Sudamérica.",
    options: [
      {
        text: "Arengar al plantel en el pasillo: «De acá nos llevamos los tres puntos como sea».",
        outcome: "El equipo salió a morder en cada pelota dividida y la hinchada sintió que entendés esta camiseta.",
        effects: { liderazgo: 3, potencia: 2, mando: 2, idolatria: 6, forma: 1 }
      },
      {
        text: "Grabar todo para elevar una queja formal ante la organización.",
        outcome: "Te mostraste sereno y profesional frente a las cámaras, pero los más referentes querían más fuego.",
        effects: { persona: 5, fama: 3, vestuario: -4 }
      }
    ]
  },
  {
    id: "clasicos_espina_racha",
    context: "clasico_slump",
    title: "La Espina de los Clásicos Perdidos",
    category: "prensa",
    text: "Las últimas caídas ante el clásico rival dejaron murmullos en la tribuna y tapas picantes preguntando si te pesa la camiseta en los partidos bravos.",
    options: [
      {
        text: "Dar una nota de frente: «La próxima la ganamos nosotros, me hago cargo».",
        outcome: "Asumiste la presión adelante de todos. La gente valoró que no te escondas y el DT te respaldó.",
        effects: { idolatria: 8, dt: 5, liderazgo: 3, persona: 4 }
      },
      {
        text: "Cerrar redes sociales y quedarte entrenando dos horas extra por día.",
        outcome: "Cambiaste ruido por trabajo duro en silencio. Llegás afilado y al límite en lo físico.",
        effects: { definicion: 2, pegada: 2, reflejos: 2, resistencia: 3, forma: 1 }
      }
    ]
  },

  // ---------------- Private life & family (BitLife-style events) ----------------
  {
    id: "familia_romance_boda",
    context: "no_partner",
    minAge: 20,
    maxAge: 25,
    title: "Amor Fuera de las Canchas",
    category: "familia",
    text: "Conociste a alguien que te cambió los días lejos del fútbol. Los programas de chimentos ya hacen guardia en la puerta del restaurante.",
    options: [
      {
        text: "Blanquear la relación y apostar a una vida en pareja estable.",
        outcome: "Ganaste calma en tu casa y el vestuario te nota más centrado que nunca.",
        effects: { vestuario: 5, persona: 8, forma: 1 },
        actions: [{ type: 'family', partner: 'Estable', wellbeing: 8, label: '💑 Formaste pareja estable' }, followUp('vida_boda_calendario'),
          personalNews('confirmó su relación', 'La noticia salió de una entrevista del propio jugador.')]
      },
      {
        text: "Mantener el perfil bajo y priorizar al 100% tu carrera por ahora.",
        outcome: "Seguiste enfocado solo en el entrenamiento y la pelota.",
        effects: { resistencia: 2, dt: 4 }
      }
    ]
  },
  {
    id: "familia_llegada_hijo",
    context: "can_have_child",
    minAge: 24,
    maxAge: 28,
    title: "Madrugada en la Clínica: ¡Nace tu Heredero!",
    category: "familia",
    text: "Suena el teléfono a las 3 de la mañana: está por nacer tu primer hijo/a, justo en la semana de un partido bravo del campeonato.",
    options: [
      {
        text: "Estar en el parto cueste lo que cueste y dedicarle tu próximo partido.",
        outcome: "Viviste el día más feliz de tu vida. La hinchada se emocionó con el festejo chupete y tu familia te banca a muerte.",
        effects: { idolatria: 8, fama: 4, persona: 10, energia: -10 },
        actions: [{ type: 'family', hasChild: true, wellbeing: 7, childAffinity: 5, label: '👶 Nació tu heredero/a futbolístico' }, followUp('vida_crianza_primera'),
          personalNews('dedicó su partido al nacimiento de su hijo', 'El gesto se vio en la cancha. La familia mantuvo el resto en privado.')]
      },
      {
        text: "Pasar un rato por la clínica y viajar directo a la concentración.",
        outcome: "Llegaste justo al partido con la cabeza a mil; el técnico destacó tu entrega profesional.",
        effects: { dt: 6, forma: 1, persona: -4, idolatria: 3 },
        actions: [{ type: 'family', hasChild: true, wellbeing: 2, label: '👶 Nació tu heredero/a en plena temporada' }, followUp('vida_crianza_primera')]
      }
    ]
  },
  {
    id: "familia_inferiores_hijo",
    context: "school_age_child",
    minAge: 29,
    maxAge: 36,
    title: "El Apellido en la Camiseta Infantil",
    category: "familia",
    text: "Tu hijo/a ya empezó a jugar en las infantiles y todos los padres en la tribuna graban sus gambetas por el peso de tu apellido.",
    options: [
      {
        text: "Ir a cada práctica de los sábados y pasarle todos tus secretos técnicos.",
        outcome: "Te vio todo el club enseñándole en la cancha auxiliar. Se viene una nueva generación con técnica de sobra.",
        effects: { liderazgo: 3, idolatria: 6, persona: 6 },
        actions: [{ type: 'family', childMentored: true, wellbeing: 4, label: '🧬 Compartiste tu oficio con tu heredero/a' }, followUp('vida_inferiores_prueba')]
      },
      {
        text: "Pedirle al club que juegue tranquilo sin presión mediática.",
        outcome: "Cuidaste su infancia lejos de los flashes y te ganaste el aplauso de todos.",
        effects: { persona: 8, vestuario: 4 },
        actions: [{ type: 'family', childAffinity: 5, wellbeing: 3, label: 'Cuidaste el vínculo familiar' }, followUp('vida_inferiores_prueba')]
      }
    ]
  },
  {
    id: "familia_raices_mudanza",
    context: "has_family",
    minAge: 26,
    maxAge: 35,
    title: "Charla en la Mesa Familiar",
    category: "familia",
    text: "Tu familia te plantea que ya están cansados de tantas valijas y te pregunta si preferís echar raíces o seguir buscando desafíos.",
    options: [
      {
        text: "Priorizar la estabilidad familiar y cuidar el lugar donde estás hoy.",
        outcome: "Tus hijos y tu pareja celebraron la decisión; rendís más tranquilo los domingos.",
        effects: { forma: 1, idolatria: 5, persona: 6 },
        actions: [{ type: 'family', roots: true, wellbeing: 7, partnerHappiness: 6, childAffinity: 4, label: 'Ganaste estabilidad en casa' }, followUp('vida_raices_pacto')]
      },
      {
        text: "Explicar que todavía te queda hambre competitiva en la cancha.",
        outcome: "Te bancaron una aventura más, aunque sabés que tenés que hacer valer cada temporada.",
        effects: { fama: 4, definicion: 1, pegada: 1, reflejos: 1, persona: -4 },
        actions: [{ type: 'family', roots: false, wellbeing: -3, partnerHappiness: -3, label: 'La incertidumbre de otra mudanza pesó en casa' }, followUp('vida_raices_pacto')]
      }
    ]
  },

  // Personal stories continue across pre-seasons. Public choices carry their own news coverage.
  {
    id: 'vida_boda_calendario', followUpOnly: true, context: 'has_partner', category: 'familia',
    title: 'La boda y el partido aplazado',
    text: 'El club acaba de reprogramar un partido para el sábado de tu boda. El DT te pide una respuesta antes de cerrar la lista de concentrados.',
    options: [
      {
        text: 'Mantener la fecha de la boda y avisarle al DT que no vas a concentrar.',
        outcome: 'El club armó la lista sin vos. En casa pudieron celebrar con la gente que ya tenía todo preparado.',
        effects: { dt: -5, persona: 4 },
        actions: [{ type: 'family', partner: 'Casados', partnerHappiness: 10, wellbeing: 6 }, followUp('vida_boda_despues'),
          personalNews('celebró su boda tras pedir permiso al club', 'El DT reorganizó la convocatoria para el partido reprogramado.')],
      },
      {
        text: 'Jugar y celebrar en una fecha libre, con una ceremonia íntima.',
        outcome: 'Jugaste el partido. Semanas más tarde pudieron casarse con menos invitados y sin corridas.',
        effects: { dt: 5 },
        actions: [{ type: 'family', partner: 'Casados', partnerHappiness: -3 }, followUp('vida_boda_despues')],
      },
    ],
  },
  {
    id: 'vida_boda_despues', followUpOnly: true, context: 'has_partner', category: 'familia',
    title: 'El primer año de casados',
    text: 'Después de la boda, entre viajes y concentraciones casi no coincidieron en casa. Tu pareja propone reservar juntos los días libres que figuren en el calendario.',
    options: [
      { text: 'Reservar esos días en pareja.', outcome: 'Volvieron a tener ratos juntos y bajó la tensión en casa.', effects: {},
        actions: [{ type: 'family', partnerHappiness: 9, wellbeing: 6 }] },
      { text: 'Mantener los compromisos con el club y revisar el calendario más adelante.', outcome: 'Tuviste más tiempo con el cuerpo técnico. La charla en casa siguió pendiente.', effects: { dt: 4 },
        actions: [{ type: 'family', partnerHappiness: -6, wellbeing: -3 }] },
    ],
  },
  {
    id: 'vida_crianza_primera', followUpOnly: true, context: 'has_child', category: 'familia',
    title: 'La primera temporada con un bebé',
    text: 'Los viajes y las noches sin dormir se acumularon. Tu círculo te ofrece ayuda para que puedas pasar tiempo en casa y llegar entero al entrenamiento.',
    options: [
      { text: 'Aceptar la ayuda y tomar más turnos de crianza cuando estás en casa.', outcome: 'Repartieron mejor los horarios y encontraste tiempo para estar presente.', effects: { energia: -5 },
        actions: [{ type: 'family', childAffinity: 10, partnerHappiness: 6, wellbeing: 5 }, followUp('familia_inferiores_hijo', 4)] },
      { text: 'Mantener tu rutina y organizar apoyo para los días de viaje.', outcome: 'La rutina deportiva se mantuvo. Te quedó menos tiempo a solas con tu hijo.', effects: { energia: 5, dt: 3 },
        actions: [{ type: 'family', childAffinity: 2, partnerHappiness: -3 }, followUp('familia_inferiores_hijo', 4)] },
    ],
  },
  {
    id: 'vida_inferiores_prueba', followUpOnly: true, context: 'school_age_child', category: 'familia',
    title: 'Una prueba con otro apellido',
    text: 'Invitaron a tu hijo a una prueba de inferiores. Un reclutador te ofrece mover contactos para que lo vean antes que al resto.',
    options: [
      { text: 'Acompañarlo y dejar que haga la prueba por su cuenta.', outcome: 'Hizo la prueba como todos y salió orgulloso de cómo jugó.', effects: {},
        actions: [{ type: 'family', childAffinity: 10, childMentored: true }, followUp('vida_inferiores_eleccion')] },
      { text: 'Pedir que le consigan un turno con el coordinador.', outcome: 'Tu hijo tuvo más minutos de prueba, pero se enteró de que habías llamado.', effects: { persona: -4 },
        actions: [{ type: 'family', childAffinity: -5 }, followUp('vida_inferiores_eleccion'),
          personalNews('recibió críticas por intervenir en una prueba de inferiores', 'El club confirmó que hubo un contacto, sin identificar a menores.')] },
    ],
  },
  {
    id: 'vida_inferiores_eleccion', followUpOnly: true, context: 'has_child', category: 'familia',
    title: 'Que elija su propia camiseta',
    text: 'Después de aquella prueba, tu hijo tiene la posibilidad de entrenarse en una academia exigente. También quiere seguir jugando con sus compañeros del barrio.',
    options: [
      { text: 'Dejarle la decisión y seguir acompañándolo donde juegue.', outcome: 'Eligió con tranquilidad. Siguieron entrenando juntos cuando tenían ganas.', effects: {},
        actions: [{ type: 'family', childAffinity: 12, wellbeing: 4 }] },
      { text: 'Proponerle probar un año en la academia y ayudarlo a entrenar.', outcome: 'Mejoró en lo técnico. También te pidió que respetaras sus tiempos.', effects: {},
        actions: [{ type: 'family', childMentored: true, childAffinity: -3 }] },
    ],
  },
  {
    id: 'vida_raices_pacto', followUpOnly: true, context: 'has_family', category: 'familia',
    title: 'Un acuerdo antes del mercado',
    text: 'La charla sobre echar raíces vuelve justo antes del mercado. Tu familia quiere saber qué tendría que pasar para que aceptaras otra mudanza.',
    options: [
      { text: 'Acordar que, si llega una propuesta, la prioridad sea seguir en este país.', outcome: 'Dejaron acordado dónde quieren quedarse. Una salida al exterior pesaría más en casa.', effects: {},
        actions: [{ type: 'family', roots: true, partnerHappiness: 8, childAffinity: 5, wellbeing: 5, label: 'Tu familia echó raíces en el país actual.' }] },
      { text: 'Acordar que cada propuesta se pueda evaluar en familia.', outcome: 'Dejaron abierta la puerta a otra mudanza y acordaron hablarlo antes de decidir.', effects: {},
        actions: [{ type: 'family', roots: false, partnerHappiness: 3, wellbeing: 3 }] },
    ],
  },
  {
    id: 'vida_mudanza_adaptacion', followUpOnly: true, category: 'familia',
    title: 'Después de la mudanza',
    text: 'El último salto al exterior pesó fuera de la cancha. Un compañero que pasó por lo mismo te ofrece presentarte gente y ayudarte con los trámites.',
    options: [
      { text: 'Aceptar su ayuda y dedicar tiempo a conocer el lugar.', outcome: 'Resolver lo cotidiano dejó de consumirte tanta energía y empezaste a sentirte más acompañado.', effects: {},
        actions: [{ type: 'family', cultureGain: 12, languageGain: 8, wellbeing: 8, partnerHappiness: 5 }, followUp('vida_mudanza_red')] },
      { text: 'Apoyarte en tu gente de siempre y concentrarte en la cancha.', outcome: 'El club valoró tu foco. Fuera de la cancha todavía te costó armar una rutina.', effects: { dt: 5 },
        actions: [{ type: 'family', circleAffinity: 7, wellbeing: -4 }, followUp('vida_mudanza_red')] },
    ],
  },
  {
    id: 'vida_mudanza_red', followUpOnly: true, category: 'familia',
    title: 'Volver a sentirte en casa',
    text: 'Tras el desgaste de aquel pase, te invitan a participar en un club de barrio. Podés conocer gente fuera del trabajo o reservar los días libres para tu círculo íntimo.',
    options: [
      { text: 'Sumarte al club y hacerte un lugar en el barrio.', outcome: 'Empezaste a tener conocidos y rutinas propias lejos del vestuario.', effects: { persona: 3 },
        actions: [{ type: 'family', cultureGain: 14, languageGain: 5, wellbeing: 6 },
          personalNews('se sumó a una actividad en un club de barrio', 'El jugador se dejó ver en un entrenamiento abierto de la comunidad.')] },
      { text: 'Reservar esos días para tu círculo íntimo.', outcome: 'Recuperaste contacto con la gente que más te conoce.', effects: {},
        actions: [{ type: 'family', circleAffinity: 9, wellbeing: 7, partnerHappiness: 5, childAffinity: 5 }] },
    ],
  },
  {
    id: 'vida_entorno_negocio', context: 'public_profile', minAge: 20, category: 'negocios',
    title: 'Un favor para un amigo',
    text: 'Un amigo de toda la vida quiere usar una foto tuya para dar a conocer su negocio. Te promete que es algo entre conocidos, aunque ya te mostró un cartel con tu apellido.',
    options: [
      { text: 'Prestarle tu imagen a cambio de una parte del lanzamiento.', outcome: 'El negocio hizo ruido y cobraste tu parte. Tu apellido quedó asociado al proyecto.', effects: { dinero: 6500, fama: 4 },
        actions: [{ type: 'family', circleAffinity: 8 }, followUp('vida_entorno_factura'),
          personalNews('prestó su imagen para el lanzamiento de un negocio', 'La campaña empezó a circular en las redes de la empresa.')] },
      { text: 'Ayudarlo a buscar a alguien para la campaña y pedirle que saque tu nombre.', outcome: 'Tu amigo agradeció los contactos. Tu apellido quedó fuera del cartel.', effects: {},
        actions: [{ type: 'family', circleAffinity: 3, wellbeing: 3 }] },
    ],
  },
  {
    id: 'vida_entorno_factura', followUpOnly: true, category: 'negocios',
    title: 'La factura del favor',
    text: 'El negocio de tu amigo se demoró en entregar pedidos. Ahora los clientes te escriben directamente para que respondas por la publicidad que hiciste.',
    options: [
      { text: 'Pedir que retiren la campaña y dar explicaciones en público.', outcome: 'Pudiste aclarar tu rol. Tu amigo se tomó mal que marcaras distancia.', effects: { persona: 7 },
        actions: [{ type: 'family', circleAffinity: -10, wellbeing: 4 },
          personalNews('retiró su respaldo a un negocio cuestionado', 'El jugador explicó qué había acordado y pidió que dejaran de usar su imagen.', '🎙️ IMAGEN PÚBLICA')] },
      { text: 'Mantener el apoyo y pedirle a tu amigo que responda a los clientes.', outcome: 'Tu amigo valoró el respaldo. Parte de la gente siguió reclamándote a vos.', effects: { persona: -8, fama: 3 },
        actions: [{ type: 'family', circleAffinity: 5, wellbeing: -6 },
          personalNews('quedó en el centro de los reclamos por una campaña', 'Los clientes reclamaron respuestas de la empresa y de sus promotores.', '🎙️ IMAGEN PÚBLICA')] },
    ],
  },
  {
    id: 'vida_paparazzi_portada', context: 'public_profile', minAge: 20, category: 'vida_nocturna',
    title: 'Una foto fuera de contexto',
    text: 'Una foto de una reunión privada llegó a un programa deportivo. Tu representante te avisa que quieren convertirla en una historia sobre tu conducta.',
    options: [
      { text: 'Dar una aclaración breve y pedir que dejen afuera a los demás.', outcome: 'La primera versión perdió fuerza. El canal anunció que iba a insistir con otra nota.', effects: { persona: 5 },
        actions: [{ type: 'family', wellbeing: -3 }, followUp('vida_paparazzi_respuesta'),
          personalNews('aclaró el contexto de una foto privada', 'Su representante pidió que se respetara a las demás personas de la imagen.', '📸 PAPARAZZI')] },
      { text: 'Responder en redes y reprocharle al programa que se meta en tu vida.', outcome: 'Muchos te defendieron, pero el cruce dio pie a otra edición del programa.', effects: { fama: 5, persona: -6 },
        actions: [{ type: 'family', wellbeing: -5 }, followUp('vida_paparazzi_respuesta'),
          personalNews('cruzó al programa que publicó una foto privada', 'La respuesta del jugador se difundió en redes y renovó la cobertura.', '📸 PAPARAZZI')] },
    ],
  },
  {
    id: 'vida_paparazzi_respuesta', followUpOnly: true, category: 'vida_nocturna',
    title: 'La segunda nota',
    text: 'El mismo programa vuelve a buscarte. Te ofrece una nota larga sobre la foto y tu vida fuera de la cancha.',
    options: [
      { text: 'Dejar un comunicado corto y cerrar el tema.', outcome: 'El comunicado marcó un límite y pudiste recuperar tranquilidad.', effects: { persona: 5 },
        actions: [{ type: 'family', wellbeing: 7, circleAffinity: 5 },
          personalNews('dio por cerrado el episodio de la foto', 'Su entorno mantuvo la decisión de evitar nuevas entrevistas.', '📸 PAPARAZZI')] },
      { text: 'Aceptar la entrevista y contar tu versión completa.', outcome: 'La entrevista tuvo mucha audiencia. Seguiste escuchando opiniones sobre el tema durante semanas.', effects: { fama: 7, persona: -3 },
        actions: [{ type: 'family', wellbeing: -5 },
          personalNews('volvió a hablar de la foto en una entrevista', 'El programa volvió sobre la polémica tras la aparición del jugador.', '📸 PAPARAZZI')] },
    ],
  },

  // ---------------- Follow-up dilemmas (only appear as a consequence) ----------------
  {
    id: "apuestas_investigacion",
    followUpOnly: true,
    title: "La Fiscalía Deportiva Toca la Puerta",
    category: "etica",
    text: "Apareció un video de la patada que te hiciste sacar por el apostador. La fiscalía deportiva abrió una investigación y los periodistas te esperan en la puerta de tu casa.",
    options: [
      {
        text: "Confesar todo y colaborar con la investigación.",
        outcome: "Te sancionaron, pero tu sinceridad te dio una segunda oportunidad. La gente valora que des la cara.",
        effects: { idolatria: -6, fama: -4, liderazgo: 2 },
        actions: [{ type: 'nextSeason', suspension: 6, label: '6 fechas de suspensión' }]
      },
      {
        text: "Negar todo: «Fue una jugada de fútbol, nada más».",
        outcome: "Te la jugaste a que no hubiera pruebas.",
        effects: {},
        actions: [{
          type: 'gamble', chance: 0.5,
          win: { effects: { fama: 2 }, outcome: "El caso se archivó por falta de pruebas. Zafaste, pero sabés lo que hiciste." },
          lose: { effects: { idolatria: -20, fama: -10, dt: -15 }, outcome: "Apareció un audio tuyo con el apostador. Escándalo nacional y una sanción durísima." }
        }]
      }
    ]
  },
  {
    id: "pibe_mentor_regreso",
    followUpOnly: true,
    title: "El Pibe que Ayudaste",
    category: "vestuario",
    text: "Aquel pibe de reserva al que le regalaste botines hoy es figura y lo vende el club a Europa. En la conferencia de despedida dice: «Todo se lo debo a él», y te señala.",
    options: [
      {
        text: "Subir al escenario y abrazarlo frente a todos.",
        outcome: "La foto del abrazo dio la vuelta al país. La hinchada te ve como el padre futbolístico del club.",
        effects: { idolatria: 8, fama: 5, vestuario: 6 }
      },
      {
        text: "Mandarle un mensaje en privado: «El mérito es tuyo, campeón».",
        outcome: "El pibe lo contó igual en una entrevista. Tu humildad agrandó tu leyenda en el vestuario.",
        effects: { liderazgo: 4, vestuario: 10, idolatria: 4 }
      }
    ]
  },
  {
    id: "juramento_tentacion",
    followUpOnly: true,
    requires: "swornLoyalty",
    title: "La Prueba del Juramento",
    category: "negocios",
    text: "Años después de jurar amor eterno en televisión, el presidente del clásico rival te cita en secreto en un hotel: «Ponés la cifra que quieras».",
    options: [
      {
        text: "Levantarte de la mesa y contarlo públicamente.",
        outcome: "Contaste todo en una radio. La hinchada te ve como el último hombre leal del fútbol.",
        effects: { idolatria: 10, fama: 4 }
      },
      {
        text: "Usar la oferta para pedirle un aumento a tu club.",
        outcome: "Tu club te subió el sueldo, pero la reunión se filtró y muchos hinchas empezaron a dudar de tu juramento.",
        effects: { idolatria: -8 },
        actions: [{ type: 'salaryRaise', pct: 0.2, label: '💰 Tu club te sube el sueldo un 20% para retenerte.' }]
      }
    ]
  },
  {
    id: "clasico_previa_reincidencia",
    followUpOnly: true,
    title: "El DT No Se Olvida",
    category: "vida_nocturna",
    text: "Se acerca otro clásico y el DT junta al plantel: «El año pasado alguno salió de joda la noche anterior. Esta vez quiero ver quién está comprometido». Todos te miran.",
    options: [
      {
        text: "Pedir disculpas delante del plantel y concentrar dos días antes.",
        outcome: "El DT valoró el gesto. Cerraste la herida y volviste a ser titular indiscutido.",
        effects: { dt: 12, vestuario: 4, forma: 1 }
      },
      {
        text: "Redoblar la apuesta: «Lo que hago fuera de la cancha es asunto mío».",
        outcome: "El DT te mandó al banco para el clásico y el vínculo quedó roto.",
        effects: { dt: -15, fama: 3 },
        actions: [{ type: 'nextSeason', matchesFactor: 0.85, label: 'El DT te rota más: jugás menos partidos' }]
      }
    ]
  }
];

// Helper to draw a dilemma without repeating recently seen ones
export function getRandomDilemma(player = null, seenIds = []) {
  const fitsPosition = (d) => {
    if (!player) return true;
    if (d.position && d.position !== player.position) return false;
    if (d.positions && !d.positions.includes(player.position)) return false;
    return true;
  };

  const fitsContext = (d, scheduled = false) => {
    if (!d.context) return true;
    if (!player) return false;
    if (d.context === 'loan') return Boolean(player.loan);
    if (d.context === 'europe') return getLeague(player.currentClub?.league).continent === 'eu';
    if (d.context === 'south_america') return getLeague(player.currentClub?.league).continent === 'sa';
    if (d.context === 'clasico_slump') return (player.clasicosLost || 0) >= 2;
    if (d.context === 'no_partner') return !player.family?.partner;
    if (d.context === 'has_partner') return Boolean(player.family?.partner);
    if (d.context === 'can_have_child') return !player.family?.hasChild;
    if (d.context === 'has_child') return Boolean(player.family?.hasChild);
    if (d.context === 'school_age_child') {
      const born = player.family?.childBornAge;
      return Number.isFinite(born) && player.age - born >= 5 && player.age - born <= 15;
    }
    if (d.context === 'has_family') return Boolean(player.family?.partner || player.family?.hasChild);
    if (d.context === 'public_profile') return scheduled || (player.fame || 0) >= 30;
    return true;
  };

  const seen = new Set([...seenIds, ...(player?.seenDilemmas || [])]);
  const due = (player?.scheduledDilemmas || [])
    .filter(item => item.dueSeason <= (player?.seasonsPlayed || 0) && !seen.has(item.id))
    .sort((a, b) => a.dueSeason - b.dueSeason)
    .map(item => DILEMMAS.find(d => d.id === item.id))
    .find(d => d && fitsContext(d, true) && (!d.requires || isRequirementMet(player, d.requires)));
  if (due) return due;

  const fitsAge = d => !player || ((!d.minAge || player.age >= d.minAge) && (!d.maxAge || player.age <= d.maxAge));
  const eligible = DILEMMAS.filter(d => !d.followUpOnly && fitsPosition(d) && fitsContext(d) && fitsAge(d));
  let pool = eligible.filter(d => !seen.has(d.id));
  if (!pool.length) pool = eligible.filter(d => !d.id.startsWith('vida_') && d.category !== 'familia');
  if (!pool.length) pool = eligible;

  if (player) {
    // A contextual story is more likely when something specific is happening in the career.
    const contextual = pool.filter(d => Boolean(d.context));
    if (contextual.length > 0 && Math.random() < 0.55) {
      return contextual[Math.floor(Math.random() * contextual.length)];
    }
  }

  return pool[Math.floor(Math.random() * pool.length)];
}

function isRequirementMet(player, requirement) {
  if (requirement === 'swornLoyalty') return player.flags?.swornLoyalty === player.currentClub?.id;
  return Boolean(player.flags?.[requirement]);
}
