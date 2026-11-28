/**
 * Ilustrações de exercícios geradas por código (porta do gerador em Python do projeto).
 * Vista lateral, esqueleto com ângulos de articulação e cinemática inversa para as mãos.
 * Ângulos: 0 = para cima, positivo = sentido horário (figura olhando para a direita).
 */
type P = [number, number];

export const C = {
  bg: '#20252D', skin: '#E3E7ED', skinFar: '#8B95A4', shirt: '#5A6577', shorts: '#3E4655', shortsFar: '#323946',
  shoe: '#B9C1CC', shoeFar: '#66707F', hair: '#3E4655', acc: '#6E8BFF', acc2: '#8FA5FF', eq: '#3A4250', eqL: '#7A8494',
};
const L = { thigh: 52, shin: 50, uarm: 33, farm: 31, neck: 8 };

const rad = (a: number) => (a * Math.PI) / 180;
const vec = (a: number, l: number): P => [Math.sin(rad(a)) * l, -Math.cos(rad(a)) * l];
const add = (p: P, q: P): P => [p[0] + q[0], p[1] + q[1]];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const f = (v: number) => (Math.round(v * 10) / 10).toString();

export function capsule(p1: P, r1: number, p2: P, r2: number) {
  let [dx, dy] = [p2[0] - p1[0], p2[1] - p1[1]];
  let d = Math.hypot(dx, dy);
  if (d < 0.2) { p2 = [p1[0] + 0.2, p1[1]]; dx = 0.2; dy = 0; d = 0.2; }
  const ux = dx / d, uy = dy / d, nx = -uy, ny = ux;
  const s = Math.max(-0.95, Math.min(0.95, (r1 - r2) / d));
  const c = Math.sqrt(1 - s * s);
  const ax = nx * c + ux * s, ay = ny * c + uy * s, bx = -nx * c + ux * s, by = -ny * c + uy * s;
  const a1: P = [p1[0] + ax * r1, p1[1] + ay * r1], a2: P = [p2[0] + ax * r2, p2[1] + ay * r2];
  const b2: P = [p2[0] + bx * r2, p2[1] + by * r2], b1: P = [p1[0] + bx * r1, p1[1] + by * r1];
  const t2: P = [p2[0] + ux * r2, p2[1] + uy * r2], t1: P = [p1[0] - ux * r1, p1[1] - uy * r1];
  const R1 = f(r1), R2 = f(r2);
  return `M${f(a1[0])} ${f(a1[1])}L${f(a2[0])} ${f(a2[1])}A${R2} ${R2} 0 0 0 ${f(t2[0])} ${f(t2[1])}A${R2} ${R2} 0 0 0 ${f(b2[0])} ${f(b2[1])}` +
    `L${f(b1[0])} ${f(b1[1])}A${R1} ${R1} 0 0 0 ${f(t1[0])} ${f(t1[1])}A${R1} ${R1} 0 0 0 ${f(a1[0])} ${f(a1[1])}Z`;
}
const dot = (c: P, r: number) => capsule(c, r, [c[0] + 0.2, c[1]], r);

function smooth(pts: P[]) {
  let out = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1: P = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: P = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    out += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return out + 'Z';
}

function ik(S: P, T: P, l1: number, l2: number, bend: number): [P, P] {
  const dx = T[0] - S[0], dy = T[1] - S[1];
  const d0 = Math.hypot(dx, dy) || 1;
  const d = Math.min(d0, l1 + l2 - 0.01);
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(l1 * l1 - a * a, 0));
  const ux = dx / d0, uy = dy / d0;
  const M: P = [S[0] + ux * a, S[1] + uy * a];
  return [[M[0] - uy * h * bend, M[1] + ux * h * bend], [S[0] + ux * d, S[1] + uy * d]];
}

type Frame = (u: number, v: number) => P;
const frame = (H: P, a: number): Frame => {
  const d = vec(a, 1), n: P = [Math.cos(rad(a)), Math.sin(rad(a))];
  return (u, v) => [H[0] + d[0] * u + n[0] * v, H[1] + d[1] * u + n[1] * v];
};

function leg(H: P, thigh: number, shin: number, foot: number) {
  const K = add(H, vec(thigh, L.thigh)), A = add(K, vec(shin, L.shin));
  return { K, A, heel: add(A, vec(foot, -6)), toe: add(A, vec(foot, 19)) };
}

export type J = { H: P; Sh: P; Kn: P; An: P; Kf: P; Af: P; head: P; P: Frame; En: P; Wn: P; Ef: P; Wf: P };
export type Pose = {
  torso: number; thigh: number; shin: number; foot?: number; head?: number; at: P;
  anchor?: 'An' | 'H'; farLeg?: [number, number, number]; farOff?: P;
  hand?: (j: J) => P; bend?: number; arm?: [number, number]; farArm?: [number, number];
};
export type Layer = { role: string; color: string; d: string; ring?: boolean };

function build(p: Pose): { out: Layer[]; j: J } {
  const H0: P = [0, 0];
  const P0 = frame(H0, p.torso);
  const ha = p.torso + (p.head ?? 0);
  const neck0 = P0(62, 2), neck1 = add(neck0, vec(ha, L.neck)), headc = add(neck1, vec(ha, 9));
  const Sh0 = P0(56, 0);
  const n = leg(H0, p.thigh, p.shin, p.foot ?? 90);
  const fl = p.farLeg ?? [p.thigh, p.shin, p.foot ?? 90];
  const fr = leg(H0, fl[0], fl[1], fl[2]);
  const anchor = p.anchor === 'H' ? H0 : n.A;
  const o: P = [p.at[0] - anchor[0], p.at[1] - anchor[1]];
  const T = (q: P): P => [q[0] + o[0], q[1] + o[1]];
  const PP: Frame = (u, v) => T(P0(u, v));
  const j = { H: T(H0), Sh: T(Sh0), Kn: T(n.K), An: T(n.A), Kf: T(fr.K), Af: T(fr.A), head: T(headc), P: PP } as J;
  const arm = (hand: ((j: J) => P) | undefined, ang: [number, number] | undefined): [P, P] => {
    if (hand) return ik(j.Sh, hand(j), L.uarm, L.farm, p.bend ?? 1);
    const [ua, fa] = ang ?? [180, 180];
    const E = add(j.Sh, vec(ua, L.uarm));
    return [E, add(E, vec(fa, L.farm))];
  };
  const [En, Wn] = arm(p.hand, p.arm);
  const [Ef, Wf] = p.farArm ? arm(undefined, p.farArm) : [En, Wn];
  Object.assign(j, { En, Wn, Ef, Wf });
  const off = p.farOff ?? [3, -2];
  const F = (q: P): P => [q[0] + off[0], q[1] + off[1]];
  const Hf = F(j.H), Kf2 = F(j.Kf), Af2 = F(j.Af);
  const out: Layer[] = [
    { role: 'far_uarm', color: C.skinFar, d: capsule(F(j.Sh), 6.5, F(Ef), 5) },
    { role: 'far_farm', color: C.skinFar, d: capsule(F(Ef), 5, F(Wf), 4) },
    { role: 'far_hand', color: C.skinFar, d: dot(F(Wf), 4.6) },
    { role: 'far_shin', color: C.skinFar, d: capsule(Kf2, 7.5, Af2, 5) },
    { role: 'far_thigh', color: C.skinFar, d: capsule(Hf, 12, Kf2, 8) },
    { role: 'far_shorts', color: C.shortsFar, d: capsule(Hf, 13, [lerp(Hf[0], Kf2[0], 0.55), lerp(Hf[1], Kf2[1], 0.55)], 10.5) },
    { role: 'far_foot', color: C.shoeFar, d: capsule(F(T(fr.heel)), 5, F(T(fr.toe)), 3.8) },
    { role: 'eqm', color: '', d: '' },
  ];
  const hc = j.head, back = vec(ha - 90, 1), up4 = vec(ha, 4), up1 = vec(ha, 1);
  out.push(
    { role: 'neck', color: C.skin, d: capsule(T(neck0), 6, T(neck1), 5.2) },
    { role: 'headb', color: C.skin, d: dot(hc, 10.5) },
    { role: 'hair', color: C.hair, d: capsule([hc[0] + back[0] * 4 + up4[0], hc[1] + back[1] * 4 + up4[1]], 6.5, [hc[0] + back[0] * 5 - up1[0], hc[1] + back[1] * 5 - up1[1]], 5.5) },
    { role: 'nose', color: C.skin, d: capsule(add(hc, vec(ha + 90, 8)), 3, add(hc, vec(ha + 90, 10.5)), 2) },
    { role: 'torso', color: C.shirt, d: smooth(([[-4, -13], [8, -15], [24, -11], [44, -13], [57, -12], [65, -4], [63, 6], [52, 14], [40, 13], [26, 10], [10, 12], [-4, 10]] as P[]).map(([u, v]) => PP(u, v))) },
  );
  const { H, Kn: K } = j;
  out.push(
    { role: 'shin', color: C.skin, d: capsule(K, 7.8, j.An, 5.2) },
    { role: 'thigh', color: C.skin, d: capsule(H, 13, K, 8.5) },
    { role: 'shorts', color: C.shorts, d: capsule(H, 14, [lerp(H[0], K[0], 0.55), lerp(H[1], K[1], 0.55)], 11) },
    { role: 'foot', color: C.shoe, d: capsule(T(n.heel), 5.2, T(n.toe), 4) },
    { role: 'mus_body', color: '', d: '' },
    { role: 'uarm', color: C.skin, d: capsule(j.Sh, 7, En, 5.4) },
    { role: 'farm', color: C.skin, d: capsule(En, 5.2, Wn, 4.2) },
    { role: 'hand', color: C.skin, d: dot(Wn, 4.8) },
    { role: 'mus_arm', color: '', d: '' },
    { role: 'eqf', color: '', d: '' },
  );
  return { out, j };
}

type Musc = 'quad' | 'ham' | 'glute' | 'lat' | 'chest' | 'bicep';
function muscles(j: J, which: Musc[]) {
  const body: string[] = [], arm: string[] = [];
  const pt = (a: P, b: P, t: number, o: number): P => {
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    return [lerp(a[0], b[0], t) - (dy / d) * o, lerp(a[1], b[1], t) + (dx / d) * o];
  };
  const { H, Kn: K, Sh, En: E, P: PP } = j;
  for (const m of which) {
    if (m === 'quad') body.push(capsule(pt(H, K, 0.3, -6), 6.5, pt(H, K, 0.86, -4), 4.5));
    if (m === 'ham') body.push(capsule(pt(H, K, 0.3, 6), 6.5, pt(H, K, 0.86, 4), 4.5));
    if (m === 'glute') body.push(capsule(PP(-12, -8), 7.5, PP(-1, -10), 7));
    if (m === 'lat') body.push(smooth([PP(20, -10), PP(34, -13), PP(48, -14), PP(52, -6), PP(38, -4), PP(24, -5)]));
    if (m === 'chest') body.push(smooth([PP(42, 8), PP(52, 13), PP(58, 9), PP(56, 3), PP(46, 3)]));
    if (m === 'bicep') arm.push(capsule(pt(Sh, E, 0.3, 2.2), 4, pt(Sh, E, 0.8, 1.8), 3));
  }
  return { body, arm };
}

type EqFn = (j: J) => Layer[];
export type Exercicio = {
  label: string; a: Pose; b?: Pose; muscles: Musc[]; scale?: number; origin?: P; shadow: [number, number, number];
  back?: EqFn; mid?: EqFn; front?: EqFn; cena?: Layer[]; vb?: string;
};

function interp(a: Pose, b: Pose, t: number): Pose {
  const out: any = {};
  for (const k of Object.keys(a) as (keyof Pose)[]) {
    const va: any = a[k], vb: any = (b as any)[k] ?? va;
    if (typeof va === 'number') out[k] = lerp(va, vb, t);
    else if (Array.isArray(va)) out[k] = va.map((x: number, i: number) => lerp(x, vb[i], t));
    else if (typeof va === 'function') out[k] = (jj: J) => { const pa = va(jj), pb = vb(jj); return [lerp(pa[0], pb[0], t), lerp(pa[1], pb[1], t)]; };
    else out[k] = va;
  }
  return out;
}

/** Camadas da cena para t em [0,1] (0 = início, 1 = fim do movimento). */
export function cena(ex: Exercicio, t: number): Layer[] {
  const pose = ex.b ? interp(ex.a, ex.b, t) : ex.a;
  const { out, j } = build(pose);
  const m = muscles(j, ex.muscles);
  const items: Layer[] = [...(ex.back?.(j) ?? [])];
  for (const l of out) {
    if (l.role === 'eqm') items.push(...(ex.mid?.(j) ?? []));
    else if (l.role === 'eqf') items.push(...(ex.front?.(j) ?? []));
    else if (l.role === 'mus_body') items.push(...m.body.map((d) => ({ role: 'mus', color: C.acc, d })));
    else if (l.role === 'mus_arm') items.push(...m.arm.map((d) => ({ role: 'mus', color: C.acc2, d })));
    else items.push(l);
  }
  return items;
}

// ---------- equipamentos ----------
const plateBack = (c: P, r = 22): Layer[] => [{ role: 'eq', color: C.eq, d: dot(c, r) }, { role: 'eq', color: '#2C323C', d: dot(c, r - 7) }];
const plateFront = (c: P, r = 22): Layer[] => [
  { role: 'eq', color: C.eqL, d: dot(c, r - 1.5), ring: true }, { role: 'eq', color: C.eqL, d: dot(c, r - 8), ring: true },
  { role: 'eq', color: '#98A1AE', d: dot(c, 3.5) }];
const dumbFar = (c: P): Layer[] => [{ role: 'eq', color: '#3A4250', d: dot(c, 10) }];
const dumb = (c: P): Layer[] => [{ role: 'eq', color: '#4A5363', d: dot(c, 10.5) }, { role: 'eq', color: C.eqL, d: dot(c, 7), ring: true }, { role: 'eq', color: '#98A1AE', d: dot(c, 2.5) }];
const pad = (c: P): Layer[] => [{ role: 'eq', color: '#4A5363', d: dot(c, 8) }];
const rect = (x: number, y: number, w: number, h: number, c = '#3A4250'): Layer => ({ role: 'cena', color: c, d: `M${x} ${y}h${w}v${h}h${-w}Z` });

const G = 196, FY = G - 5.5;
const banco = (x: number, y: number, w: number, pernas: number[]): Layer[] => [rect(x, y, w, 12), ...pernas.map((px) => rect(px, y + 12, 6, G - y - 12, '#2C323C'))];
const cadeira: Layer[] = [rect(106, 140, 76, 12), rect(112, 152, 8, 44, '#2C323C'), rect(166, 152, 8, 44, '#2C323C'), rect(92, 62, 14, 86)];

export const EXERCICIOS: Record<string, Exercicio> = {
  agachamento: {
    label: 'Agachamento livre: descer com o quadril para trás até as coxas ficarem paralelas ao chão e subir',
    a: { torso: 5, thigh: 179, shin: 181, foot: 90, head: -5, at: [160, FY], hand: (j) => add(j.P(56, -16), [4, 0]), bend: -1 },
    b: { torso: 44, thigh: 97, shin: 210, foot: 90, head: -32, at: [160, FY], hand: (j) => add(j.P(56, -16), [4, 0]), bend: -1 },
    muscles: ['quad', 'glute'], back: (j) => plateBack(add(j.P(56, -16), [-2, -1]), 20), front: (j) => plateFront(j.P(56, -16), 20),
    shadow: [166, G + 1, 46], scale: 0.8, vb: '20 0 280 210',
  },
  remada: {
    label: 'Remada curvada: tronco inclinado, puxar a barra até a barriga',
    a: { torso: 70, thigh: 162, shin: 190, foot: 90, head: -50, at: [150, FY], hand: (j) => add(j.Sh, [3, 60]), bend: -1 },
    b: { torso: 70, thigh: 162, shin: 190, foot: 90, head: -50, at: [150, FY], hand: (j) => j.P(28, 18), bend: 1 },
    muscles: ['lat', 'bicep'], back: (j) => plateBack(add(j.Wn, [-2, 1]), 21), front: (j) => plateFront(add(j.Wn, [0, 2]), 21),
    shadow: [150, G + 1, 52], scale: 0.9, vb: '40 20 240 190',
  },
  stiff: {
    label: 'Stiff com barra: quadril para trás com joelhos quase retos, barra perto das pernas',
    a: { torso: 8, thigh: 178, shin: 182, foot: 90, head: -4, at: [160, FY], hand: (j) => add(j.Sh, [2, 62]), bend: -1 },
    b: { torso: 76, thigh: 172, shin: 183, foot: 90, head: -58, at: [160, FY], hand: (j) => add(j.Sh, [1, 63]), bend: -1 },
    muscles: ['ham', 'glute'], back: (j) => plateBack(add(j.Wn, [-2, 1]), 21), front: (j) => plateFront(add(j.Wn, [0, 2]), 21),
    shadow: [150, G + 1, 52], scale: 0.85, vb: '30 0 260 210',
  },
  afundo: {
    label: 'Afundo com halteres: passo à frente e descer o joelho de trás',
    a: { torso: 2, thigh: 140, shin: 180, foot: 90, head: -2, farLeg: [200, 220, 140], at: [186, FY], arm: [182, 179], farArm: [180, 179], farOff: [1, -1] },
    b: { torso: 3, thigh: 104, shin: 180, foot: 90, head: -3, farLeg: [193, 272, 125], at: [186, FY], arm: [182, 179], farArm: [180, 179], farOff: [1, -1] },
    muscles: ['quad', 'glute'], mid: (j) => dumbFar(add(j.Wf, [1, 6])), front: (j) => dumb(add(j.Wn, [0, 6])),
    shadow: [160, G + 1, 60], scale: 0.9, vb: '16 10 288 200',
  },
  bulgaro: {
    label: 'Agachamento búlgaro: pé de trás apoiado no banco, descer o joelho de trás',
    a: { torso: 6, thigh: 150, shin: 182, foot: 90, head: -5, farLeg: [215, 290, 265], at: [200, FY], arm: [182, 179], farArm: [180, 179], farOff: [1, -1] },
    b: { torso: 8, thigh: 104, shin: 182, foot: 90, head: -6, farLeg: [200, 300, 265], at: [200, FY], arm: [182, 179], farArm: [180, 179], farOff: [1, -1] },
    muscles: ['quad', 'glute'], mid: (j) => dumbFar(add(j.Wf, [1, 6])), front: (j) => dumb(add(j.Wn, [0, 6])),
    cena: banco(48, 146, 78, [56, 112]), shadow: [196, G + 1, 40], scale: 0.9, vb: '16 10 288 200',
  },
  extensora: {
    label: 'Cadeira extensora: sentado, estender os joelhos',
    a: { torso: -8, thigh: 88, shin: 160, foot: 70, head: 2, at: [128, 132], anchor: 'H', arm: [170, 110] },
    b: { torso: -8, thigh: 88, shin: 95, foot: -5, head: 2, at: [128, 132], anchor: 'H', arm: [170, 110] },
    muscles: ['quad'], front: (j) => pad(add(j.An, [3, 3])), cena: cadeira, shadow: [150, G + 1, 50], scale: 0.92, vb: '16 24 288 184',
  },
  flexora: {
    label: 'Cadeira flexora: sentado, dobrar os joelhos puxando a almofada para baixo',
    a: { torso: -8, thigh: 88, shin: 96, foot: 0, head: 2, at: [128, 132], anchor: 'H', arm: [170, 110] },
    b: { torso: -8, thigh: 88, shin: 190, foot: 95, head: 2, at: [128, 132], anchor: 'H', arm: [170, 110] },
    muscles: ['ham'], back: (j) => pad(add(j.An, [1, 7])), cena: cadeira, shadow: [150, G + 1, 50], scale: 0.92, vb: '16 24 288 184',
  },
  legpress: {
    label: 'Leg press 45 graus: costas apoiadas, empurrar a plataforma com os pés',
    a: { torso: -62, thigh: 20, shin: 100, foot: 135, head: 10, at: [112, 150], anchor: 'H', arm: [160, 80] },
    b: { torso: -62, thigh: 55, shin: 60, foot: 135, head: 10, at: [112, 150], anchor: 'H', arm: [160, 80] },
    muscles: ['quad', 'glute'],
    back: (j) => [{ role: 'eq', color: C.eq, d: capsule(j.P(-10, -19), 7, j.P(66, -19), 7) }, { role: 'eq', color: C.eq, d: capsule(j.P(-6, -10), 9, add(j.P(-6, -10), [24, 14]), 9) }],
    front: (j) => [{ role: 'eq', color: '#4A5363', d: capsule(add(j.An, [-6, -18]), 4.5, add(j.An, [22, 10]), 4.5) }],
    cena: [{ role: 'cena', color: '#2C323C', d: capsule([118, 175], 3, [254, 39], 3) }], shadow: [150, G + 1, 70], scale: 0.92, vb: '16 14 288 190',
  },
};
