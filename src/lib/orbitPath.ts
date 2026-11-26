/**
 * A órbita de cada pessoa (distância, inclinação, velocidade e sentido). Era usada pela órbita
 * 3D, que saiu; continua no protocolo para conversar com versões antigas, que ainda a mandam.
 */

export interface OrbitStyle {
  /** Distância do host. */
  radius: number;
  /** Inclinação do plano da órbita, em graus (-60 a 60). */
  incl: number;
  /** Direção da linha dos nós (onde a órbita cruza o "plano" do host), em graus. */
  node: number;
  /** Velocidade angular, em radianos por segundo. */
  speed: number;
  /** 1 = anti-horário visto de cima, -1 = horário. */
  dir: 1 | -1;
  /** Ângulo no instante zero do relógio comum. */
  phase: number;
}

const ORBIT_LIMITS = { radiusMin: 2.2, radiusMax: 8, incl: 60, speedMin: 0.03, speedMax: 0.9 } as const;
const TAU = Math.PI * 2;

const num = (v: unknown, min: number, max: number, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
};
const wrap = (a: number) => ((a % TAU) + TAU) % TAU;
const round = (v: number, digits = 4) => Math.round(v * 10 ** digits) / 10 ** digits;

/** Valida uma órbita vinda do armazenamento ou da rede. */
export function sanitizeOrbit(value: unknown): OrbitStyle | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const o = value as Partial<OrbitStyle>;
  if (o.radius === undefined) return undefined;
  return {
    radius: round(num(o.radius, ORBIT_LIMITS.radiusMin, ORBIT_LIMITS.radiusMax, 3.6)),
    incl: round(num(o.incl, -ORBIT_LIMITS.incl, ORBIT_LIMITS.incl, 0), 2),
    node: round(num(o.node, -360, 360, 0), 2),
    speed: round(num(o.speed, ORBIT_LIMITS.speedMin, ORBIT_LIMITS.speedMax, 0.14)),
    dir: o.dir === -1 ? -1 : 1,
    phase: round(wrap(num(o.phase, -1e6, 1e6, 0))),
  };
}

/**
 * Órbita sorteada para quem entra: distância, inclinação, direção, velocidade, sentido e ponto
 * de partida. A semente é o ID da pessoa nesta sessão, então todo mundo calcula a mesma.
 */
export function randomOrbit(id: string): OrbitStyle {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  let a = h >>> 0;
  const rand = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return sanitizeOrbit({
    radius: 2.7 + rand() * 3.6,
    incl: (rand() * 2 - 1) * 28,
    node: rand() * 360,
    speed: 0.06 + rand() * 0.18,
    dir: rand() < 0.5 ? 1 : -1,
    phase: rand() * TAU,
  })!;
}
