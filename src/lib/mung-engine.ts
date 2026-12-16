/*
 * 뭉치(먼지뭉치 마스코트) 모션 엔진.
 * 키프레임을 이어 붙이지 않고 스프링·중력을 매 프레임 계산해요. 그래서 멈출 때 살짝 지나쳤다 돌아오고,
 * 착지하면 받은 충격만큼 찌그러지고, 손·핀·더듬이는 몸보다 한 박자 늦게 따라와요.
 * - 몸: 털 가시 26개를 매 프레임 다시 그려요. 찌그러질 때 부피를 지키고(납작해지면 옆으로 퍼짐) 외곽선 두께는 그대로예요.
 * - 구르기: 굴러간 거리 / 반지름 = 회전이라 바닥에서 미끄러지지 않아요.
 * - 고정 시간 간격(1/120초)으로 계산해서 화면 프레임이 들쭉날쭉해도 같은 움직임이 나와요.
 *
 * 화면(React)과 상관없는 순수 계산이라 테스트에서도 불러요. 그리기는 components/mung.tsx가 해요.
 * 디자인 캔버스의 '뭉치 모션' 보드와 같은 엔진이에요.
 */

export type MungAttrs = Record<string, string | number>;
/** 그릴 요소 이름 → 속성. 이름은 components/mung.tsx의 그림 순서와 같아요 */
export type MungFrame = Record<string, MungAttrs>;

type Spring = { x: number; v: number; t: number; k: number; c: number };
type Point = [number, number];
type Hand = { x: number; y: number; vx: number; vy: number };
type Particle =
  | { kind: 'dust'; x: number; y: number; vx: number; vy: number; g: number; life: number; age: number; r: number }
  | { kind: 'rays'; x: number; y: number; life: number; age: number };

export type MungConfig = {
  /** 몸 반지름 (그림 좌표) */
  R: number;
  /** 발이 닿는 바닥 y */
  ground: number;
  /** 서 있을 x */
  x: number;
};

export const DUST_COUNT = 8;
export const RAY_COUNT = 8;

const TAU = Math.PI * 2;
export const STEP = 1 / 120;
const HAND_REST_L: Point = [-0.1, 0.34];
const HAND_REST_R: Point = [0.18, -0.3];

const spring = (x: number, k: number, c: number): Spring => ({ x, v: 0, t: x, k, c });
function stepSpring(s: Spring, dt: number) {
  const a = -s.k * (s.x - s.t) - s.c * s.v;
  s.v += a * dt;
  s.x += s.v * dt;
}
const rot = (x: number, y: number, a: number): Point => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [x * c - y * s, x * s + y * c];
};
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const f = (n: number) => Math.round(n * 10) / 10;
const f2 = (n: number) => Math.round(n * 100) / 100;
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeState(cfg: MungConfig) {
  return {
    t: 0,
    x: cfg.x,
    xs: spring(cfg.x, 120, 20),
    hy: 0,
    vy: 0,
    air: false,
    sq: spring(1, 420, 12),
    lean: spring(0, 150, 15),
    rolling: false,
    roll: 0,
    rollS: spring(0, 60, 6),
    prevX: cfg.x,
    tuck: spring(0, 300, 13),
    open: spring(1, 900, 48),
    lid: 'blink' as 'blink' | 'smile' | 'sleep',
    wide: spring(1, 400, 22),
    gx: spring(0, 500, 34),
    gy: spring(0, 500, 34),
    mouth: spring(0, 320, 24),
    mshape: 'joy' as 'joy' | 'yawn',
    breathAmp: 0.022,
    breathPer: 2.4,
    wob: 0,
    nextBlink: 1.4,
    hl: null as Hand | null,
    hr: null as Hand | null,
    hlT: HAND_REST_L,
    hrT: HAND_REST_R,
    waveAmp: 0,
    pinA: spring(0, 140, 9),
    ant: { a1: -1.75, w1: 0, a2: -0.2, w2: 0 },
    antPrev: null as Point | null,
    antV: null as Point | null,
    autoBlink: true,
    gazeAuto: false,
    nextGaze: 1,
  };
}
type State = ReturnType<typeof makeState>;
type Pose = ReturnType<typeof makePose>;

function makePose(st: State, cfg: MungConfig) {
  const R = cfg.R;
  const out = clamp(1 - st.tuck.x, -0.3, 1.4);
  let sy = st.sq.x * (st.air ? 1 + Math.min(0.11, Math.abs(st.vy) * 0.0001) : 1);
  sy = clamp(sy, 0.7, 1.3);
  const sx = Math.pow(sy, -0.65);
  const footH = R * 0.13 * clamp(out, 0, 1);
  const gY = cfg.ground + st.hy;
  const L = st.lean.x;
  const Ro = st.rolling ? st.roll : st.rollS.x;
  const cOff = rot(0, -footH - R * 0.9 * sy, L);
  const cx = st.x + cOff[0];
  const cy = gY + cOff[1];
  /** 몸 안쪽 좌표 → 그림 좌표. withRoll이면 구르는 회전까지 받아요 (얼굴·털 무늬) */
  const W = (px: number, py: number, withRoll: boolean): Point => {
    const p = withRoll ? rot(px, py, Ro) : ([px, py] as Point);
    const q = rot(p[0] * sx, p[1] * sy, L);
    return [cx + q[0], cy + q[1]];
  };
  const shL = W(-R * 0.8, R * 0.14, false);
  const shR = W(R * 0.8, R * 0.1, false);
  const hl = rot(st.hlT[0] * R * out, st.hlT[1] * R * out, L);
  const hr = rot(
    st.hrT[0] * R * out + st.waveAmp * R * Math.sin(st.t * 13),
    st.hrT[1] * R * out - st.waveAmp * R * 0.4 * Math.abs(Math.cos(st.t * 13)),
    L,
  );
  return {
    sx,
    sy,
    L,
    Ro,
    cx,
    cy,
    gY,
    out,
    W,
    shL,
    shR,
    handLT: [shL[0] + hl[0], shL[1] + hl[1]] as Point,
    handRT: [shR[0] + hr[0], shR[1] + hr[1]] as Point,
    antBase: W(0, -R * 0.84, false),
  };
}

type Cue = { at: number; run: () => void; done?: boolean };

/**
 * 뭉치 한 마리. tick(dt)로 시간을 흘리고 frame()으로 그릴 속성을 받아요.
 * hello()·poke()는 지금 시각 기준으로 동작을 예약해요.
 */
export function createMung(cfg: MungConfig) {
  const R = cfg.R;
  const rnd = seeded(7);
  const st = makeState(cfg);
  const parts: Particle[] = [];
  let cues: Cue[] = [];

  function at(delay: number, run: () => void) {
    cues.push({ at: st.t + delay, run });
  }
  const eyes = (mode: 'open' | 'smile' | 'sleep', open = 1) => {
    if (mode === 'open') {
      st.open.t = open;
      st.lid = 'blink';
    } else {
      st.open.t = 0;
      st.lid = mode;
    }
  };
  const mouthTo = (v: number, shape?: 'joy' | 'yawn') => {
    st.mouth.t = v;
    if (shape) st.mshape = shape;
  };
  /** 위로 뛰어요. v는 반지름 92 기준 속도라 크기가 달라도 같은 비율로 뛰어요 */
  const jump = (v: number) => {
    st.vy = -v;
    st.air = true;
  };
  const restHands = () => {
    st.hlT = HAND_REST_L;
    st.hrT = HAND_REST_R;
  };
  const rays = () => {
    const P = makePose(st, cfg);
    parts.push({ kind: 'rays', x: P.cx, y: P.cy, life: 0.45, age: 0 });
  };
  const dustRing = (n: number, speed: number) => {
    const P = makePose(st, cfg);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI * (0.1 + 0.8 * rnd());
      const sp = speed * (0.7 + rnd() * 0.6);
      parts.push({ kind: 'dust', x: P.cx + Math.cos(a) * R * 0.95, y: P.cy + Math.sin(a) * R * 0.95, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 650, life: 0.7 + rnd() * 0.4, age: 0, r: R * (0.05 + rnd() * 0.04) });
    }
  };
  /** 손 목표를 정해요. 값은 몸 반지름 대비 어깨에서의 거리 */
  const hands = (l: Point | null, r: Point | null) => {
    if (l) st.hlT = l;
    if (r) st.hrT = r;
  };

  function tick(dt: number) {
    st.t += dt;
    for (const c of cues) {
      if (!c.done && st.t >= c.at) {
        c.done = true;
        c.run();
      }
    }
    if (cues.length > 32) cues = cues.filter((c) => !c.done);

    stepSpring(st.xs, dt);
    st.x = st.xs.x;
    const dx = st.x - st.prevX;
    st.prevX = st.x;
    if (st.rolling) st.roll += dx / (R * 0.9);
    else stepSpring(st.rollS, dt);

    // 중력. 바닥에 닿으면 떨어진 속도만큼 찌그러지고 더듬이가 출렁여요
    if (st.air || st.hy < 0) {
      const g = 2600 * (R / 92);
      st.vy += g * dt;
      st.hy += st.vy * dt;
      if (st.hy >= 0 && st.vy > 0) {
        const impact = st.vy * (92 / R);
        st.hy = 0;
        st.vy = 0;
        st.air = false;
        st.sq.v -= impact * 0.0055;
        st.wob = Math.max(st.wob, impact * 0.00005);
        st.ant.w1 += impact * 0.004;
      }
    }
    const breath = !st.air && st.tuck.x < 0.5 ? st.breathAmp * Math.sin((st.t * TAU) / st.breathPer) : 0;
    const base = st.sq.t;
    st.sq.t = base + breath;
    stepSpring(st.sq, dt);
    st.sq.t = base;
    for (const s of [st.lean, st.tuck, st.open, st.wide, st.gx, st.gy, st.mouth, st.pinA]) stepSpring(s, dt);
    st.wob *= Math.exp(-5 * dt);
    st.wob = Math.max(st.wob, Math.abs(st.xs.v) * 0.000035 * (92 / R));

    if (st.autoBlink && st.t >= st.nextBlink && st.lid === 'blink' && st.open.t >= 0.9) {
      const keep = st.open.t;
      st.open.t = 0;
      st.nextBlink = st.t + 2.2 + rnd() * 2.2;
      at(0.08, () => {
        st.open.t = keep;
      });
    }
    if (st.gazeAuto && st.t >= st.nextGaze) {
      st.gx.t = (rnd() - 0.5) * 1.4;
      st.gy.t = (rnd() - 0.6) * 0.8;
      st.nextGaze = st.t + 0.8 + rnd() * 1.6;
    }

    const P = makePose(st, cfg);
    // 손: 몸을 늦게 따라오는 스프링 점. 팔 길이를 넘지 않아요
    for (const side of ['hl', 'hr'] as const) {
      const tgt = side === 'hl' ? P.handLT : P.handRT;
      const h = st[side];
      if (!h) {
        st[side] = { x: tgt[0], y: tgt[1], vx: 0, vy: 0 };
        continue;
      }
      h.vx += (-260 * (h.x - tgt[0]) - 19 * h.vx) * dt;
      h.vy += (-260 * (h.y - tgt[1]) - 19 * h.vy) * dt;
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      const sh = side === 'hl' ? P.shL : P.shR;
      const ox = h.x - sh[0];
      const oy = h.y - sh[1];
      const dl = Math.sqrt(ox * ox + oy * oy);
      const maxL = R * 0.62 * clamp(P.out, 0, 1.3);
      if (P.out < 0.25) {
        h.x = tgt[0];
        h.y = tgt[1];
        h.vx = 0;
        h.vy = 0;
      } else if (dl > maxL) {
        h.x = sh[0] + (ox / dl) * maxL;
        h.y = sh[1] + (oy / dl) * maxL;
        h.vx *= 0.5;
        h.vy *= 0.5;
      }
    }
    // 핀: 손이 움직인 반대로 살짝 끌려가다 돌아와요
    st.pinA.t = st.lean.x * 0.8 + clamp(-(st.hr?.vx ?? 0) * 0.0011 * (92 / R), -0.5, 0.5);
    // 더듬이: 머리 가속도를 받는 두 마디 진자
    const an = P.antBase;
    if (st.antPrev) {
      const vx = (an[0] - st.antPrev[0]) / dt;
      const vy = (an[1] - st.antPrev[1]) / dt;
      if (st.antV) {
        const k = 92 / R;
        const ax = clamp(((vx - st.antV[0]) / dt) * k, -9000, 9000);
        const ay = clamp(((vy - st.antV[1]) / dt) * k, -9000, 9000);
        const a = st.ant;
        const l1 = 92 * 0.24;
        const rest1 = -Math.PI / 2 - 0.12 + P.L;
        const acc1 = -170 * (a.a1 - rest1) - 5 * a.w1 + ((ax * Math.sin(a.a1) - ay * Math.cos(a.a1)) / l1) * 0.35;
        a.w1 += acc1 * dt;
        a.a1 += a.w1 * dt;
        const rel = a.a2 - a.a1;
        const acc2 = -120 * (rel - 1.35) - 4 * (a.w2 - a.w1) - acc1 * 0.5;
        a.w2 += acc2 * dt;
        a.a2 += a.w2 * dt;
      }
      st.antV = [vx, vy];
    }
    st.antPrev = an;

    for (let j = parts.length - 1; j >= 0; j--) {
      const p = parts[j];
      p.age += dt;
      if (p.kind === 'dust') {
        p.vy += p.g * (R / 92) * dt;
        p.vx *= Math.exp(-1.5 * dt);
        p.x += p.vx * (R / 92) * dt;
        p.y += p.vy * (R / 92) * dt;
      }
      if (p.age > p.life) parts.splice(j, 1);
    }
  }

  // ---------- 그리기 ----------
  const N = 26;
  function furPath(P: Pose, scale: number, ox: number, oy: number) {
    const pts: Point[] = [];
    for (let i = 0; i < N * 2; i++) {
      const a = (TAU * i) / (N * 2) - Math.PI / 2;
      const spike = i % 2 === 0;
      let r = (spike ? 1 : 0.85) * (1 + 0.05 * Math.sin(i * 2.3)) * scale;
      if (spike) r += 0.025 * Math.sin(st.t * 2.1 + i * 1.7) + st.wob * Math.sin(st.t * 24 + i * 2.9) * 2.2;
      pts.push(P.W(Math.cos(a) * r * R + ox * R, Math.sin(a) * r * R * 0.94 + oy * R, true));
    }
    let d = `M${f(pts[1][0])} ${f(pts[1][1])}`;
    for (let j = 1; j < N * 2; j += 2) {
      const c = pts[(j + 1) % (N * 2)];
      const e = pts[(j + 2) % (N * 2)];
      d += ` Q${f(c[0])} ${f(c[1])} ${f(e[0])} ${f(e[1])}`;
    }
    return d + 'Z';
  }
  function ell(P: Pose, lx: number, ly: number, rx: number, ry: number, roll: boolean, opacity = 1): MungAttrs {
    const c = P.W(lx, ly, roll);
    const ang = ((P.L + (roll ? P.Ro : 0)) * 180) / Math.PI;
    return {
      cx: f(c[0]),
      cy: f(c[1]),
      rx: f(Math.max(0.1, rx * P.sx)),
      ry: f(Math.max(0.1, ry * P.sy)),
      transform: `rotate(${f(ang)} ${f(c[0])} ${f(c[1])})`,
      opacity,
    };
  }
  function pathPts(P: Pose, pts: Point[], cmds: string[]) {
    let d = '';
    let i = 0;
    for (const cmd of cmds) {
      if (cmd === 'Z') {
        d += 'Z';
        continue;
      }
      const n = cmd === 'M' || cmd === 'L' ? 1 : 2;
      d += cmd;
      for (let j = 0; j < n; j++) {
        const w = P.W(pts[i][0] * R, pts[i][1] * R, true);
        d += `${f(w[0])} ${f(w[1])} `;
        i++;
      }
    }
    return d;
  }

  function frame(): MungFrame {
    const P = makePose(st, cfg);
    const out = clamp(P.out, 0, 1.4);
    const fr: MungFrame = {};
    const h = clamp(-st.hy / (R * 2.4), 0, 0.7);
    fr.shadow = { cx: f(st.x), cy: f(cfg.ground + R * 0.02), rx: f(R * 0.8 * (1 - h * 0.6) * P.sx), ry: f(R * 0.07 * (1 - h * 0.5)), opacity: f2(1 - h) };
    const fo = clamp(out, 0, 1.3);
    for (const [k, side] of [['footL', -1], ['footR', 1]] as const) {
      fr[k] = { cx: f(st.x + side * R * 0.24 * P.sx), cy: f(P.gY - R * 0.065 * fo), rx: f(Math.max(0.1, R * 0.16 * fo * P.sx)), ry: f(Math.max(0.1, R * 0.095 * fo)), opacity: fo < 0.05 ? 0 : 1 };
    }
    for (const [k, sh, hand, dir] of [['L', P.shL, st.hl, -1], ['R', P.shR, st.hr, 1]] as const) {
      const hnd = hand ?? { x: sh[0], y: sh[1] };
      const mx = (sh[0] + hnd.x) / 2;
      const my = (sh[1] + hnd.y) / 2;
      const dx = hnd.x - sh[0];
      const dy = hnd.y - sh[1];
      const bend = 0.22 * dir;
      const vis = Math.sqrt(dx * dx + dy * dy) > R * 0.08 ? 1 : 0;
      fr['arm' + k] = { d: `M${f(sh[0])} ${f(sh[1])} Q${f(mx - dy * bend)} ${f(my + dx * bend)} ${f(hnd.x)} ${f(hnd.y)}`, opacity: vis };
      fr['hand' + k] = { cx: f(hnd.x), cy: f(hnd.y), r: f(Math.max(0.1, R * 0.065 * clamp(out, 0, 1.2))), opacity: vis };
    }
    const hr = st.hr ?? { x: P.shR[0], y: P.shR[1] };
    fr.pin = {
      transform: `translate(${f(hr.x)} ${f(hr.y)}) rotate(${f((st.pinA.x * 180) / Math.PI)}) scale(${f2(Math.max(0.01, (R / 64) * clamp(out, 0, 1.2)))})`,
      opacity: out > 0.05 ? 1 : 0,
    };
    fr.furBack = { d: furPath(P, 1.03, 0.05, 0.05) };
    fr.fur = { d: furPath(P, 1, 0, 0) };
    fr.light = ell(P, -R * 0.2, -R * 0.27, R * 0.48, R * 0.34, false);
    [[-0.56, 0.42], [0.58, 0.36], [0.34, -0.46]].forEach((m, i) => {
      fr['mark' + i] = { d: pathPts(P, [[m[0], m[1]], [m[0] + 0.06, m[1] - 0.05], [m[0] + 0.12, m[1]]], ['M', 'Q']) };
    });
    const open = st.open.x;
    const wide = st.wide.x;
    const gx = st.gx.x * 0.07;
    const gy = st.gy.x * 0.06;
    for (const [k, side] of [['L', -0.25], ['R', 0.25]] as const) {
      const ex = side + gx;
      const ey = -0.04 + gy;
      const showOpen = open > 0.16;
      fr['eye' + k] = ell(P, ex * R, ey * R, R * 0.11 * (1 + (wide - 1) * 0.6), R * 0.14 * clamp(open, 0, 1.5) * wide, true, showOpen ? 1 : 0);
      fr['hl' + k] = ell(P, (ex + 0.035) * R, (ey - 0.055 * clamp(open, 0, 1)) * R, R * 0.038, R * 0.038, true, open > 0.5 ? 1 : 0);
      const w = 0.11;
      const lid: Point[] =
        st.lid === 'smile'
          ? [[ex - w, ey + 0.05], [ex, ey - 0.12], [ex + w, ey + 0.05]]
          : st.lid === 'sleep'
            ? [[ex - w, ey - 0.01], [ex, ey + 0.1], [ex + w, ey - 0.01]]
            : [[ex - w, ey + 0.01], [ex, ey + 0.05], [ex + w, ey + 0.01]];
      fr['lid' + k] = { d: pathPts(P, lid, ['M', 'Q']), opacity: showOpen ? 0 : 1 };
    }
    const m = st.mouth.x;
    fr.mouthW = { d: pathPts(P, [[-0.13, 0.2], [-0.065, 0.29], [0, 0.2], [0.065, 0.29], [0.13, 0.2]], ['M', 'Q', 'Q']), opacity: m < 0.08 ? 1 : 0 };
    fr.mouthO = {
      d:
        st.mshape === 'yawn'
          ? pathPts(P, [[-0.085, 0.24], [0, 0.24 - 0.12 * m], [0.085, 0.24], [0, 0.24 + 0.36 * m], [-0.085, 0.24]], ['M', 'Q', 'Q', 'Z'])
          : pathPts(P, [[-0.14, 0.18], [0, 0.18 + 0.42 * m], [0.14, 0.18]], ['M', 'Q', 'Z']),
      opacity: m >= 0.08 ? 1 : 0,
    };
    fr.chL = ell(P, -R * 0.5, R * 0.22, R * 0.13, R * 0.08, true);
    fr.chR = ell(P, R * 0.5, R * 0.22, R * 0.13, R * 0.08, true);
    const a = st.ant;
    const b = P.antBase;
    const ao = clamp(out, 0, 1.3);
    const l1 = R * 0.24 * ao;
    const l2 = R * 0.17 * ao;
    const p1: Point = [b[0] + Math.cos(a.a1) * l1, b[1] + Math.sin(a.a1) * l1];
    const p2: Point = [p1[0] + Math.cos(a.a2) * l2, p1[1] + Math.sin(a.a2) * l2];
    const p3: Point = [p2[0] + Math.cos(a.a2 + 1.8) * R * 0.08 * ao, p2[1] + Math.sin(a.a2 + 1.8) * R * 0.08 * ao];
    const c1: Point = [b[0] + Math.cos(a.a1 - 0.35) * l1 * 0.6, b[1] + Math.sin(a.a1 - 0.35) * l1 * 0.6];
    fr.ant = { d: `M${f(b[0])} ${f(b[1])} Q${f(c1[0])} ${f(c1[1])} ${f(p1[0])} ${f(p1[1])} Q${f(p2[0])} ${f(p2[1])} ${f(p3[0])} ${f(p3[1])}`, opacity: ao < 0.05 ? 0 : 1 };

    let di = 0;
    let rayOn = false;
    for (const p of parts) {
      const k = 1 - p.age / p.life;
      if (p.kind === 'dust' && di < DUST_COUNT) fr['d' + di++] = { cx: f(p.x), cy: f(p.y), r: f(p.r), opacity: f2(clamp(k * 1.6, 0, 1)) };
      if (p.kind === 'rays' && !rayOn) {
        rayOn = true;
        const e = 1 - Math.pow(1 - p.age / p.life, 3);
        for (let i = 0; i < RAY_COUNT; i++) {
          const ang = (i * TAU) / RAY_COUNT + 0.2;
          const r1 = R * (1.15 + e * 0.5);
          const r2 = R * (1.3 + e * 0.75);
          fr['ray' + i] = { x1: f(p.x + Math.cos(ang) * r1), y1: f(p.y + Math.sin(ang) * r1), x2: f(p.x + Math.cos(ang) * r2), y2: f(p.y + Math.sin(ang) * r2), opacity: f2(k) };
        }
      }
    }
    for (; di < DUST_COUNT; di++) fr['d' + di] = { cx: 0, cy: 0, r: 0.1, opacity: 0 };
    if (!rayOn) for (let i = 0; i < RAY_COUNT; i++) fr['ray' + i] = { x1: 0, y1: 0, x2: 0, y2: 0, opacity: 0 };
    return fr;
  }

  /** 크게 움직이는 중이 아닌지 (숨쉬기·깜빡임·두리번 정도만). 그럴 땐 화면을 덜 자주 그려도 돼요 */
  function settled() {
    return (
      !st.air &&
      parts.length === 0 &&
      st.tuck.x < 0.05 &&
      st.waveAmp === 0 &&
      Math.abs(st.xs.v) < 2 &&
      Math.abs(st.sq.v) < 0.12 &&
      Math.abs(st.ant.w1) < 1 &&
      Math.abs(st.hr?.vx ?? 0) < 20
    );
  }

  return {
    tick,
    frame,
    settled,
    get time() {
      return st.t;
    },
    /** 같은 시간 간격으로 t초만큼 흘려요 (테스트·정지 화면용) */
    run(seconds: number) {
      const end = st.t + seconds;
      while (st.t < end - 1e-9) tick(STEP);
    },
    /** 데굴데굴 굴러와서 뿅. 지금 x에서 cfg.x까지 굴러와요 */
    hello(from: number) {
      st.x = st.prevX = st.xs.x = from;
      st.xs.t = cfg.x;
      st.xs.k = 30;
      st.xs.c = 10;
      st.xs.v = 0;
      st.tuck.x = st.tuck.t = 1;
      st.rolling = true;
      st.breathAmp = 0;
      st.hl = st.hr = null;
      eyes('open', 0.6);
      at(0.22, () => jump(300 * (R / 92)));
      at(0.6, () => jump(200 * (R / 92)));
      at(1.0, () => {
        st.rolling = false;
        st.rollS.x = st.roll;
        st.rollS.v = st.xs.v / (R * 0.9);
        st.rollS.t = Math.round(st.roll / TAU) * TAU;
        st.rollS.k = 70;
        st.rollS.c = 6.5;
      });
      at(1.45, () => {
        st.sq.t = 0.78;
        st.sq.k = 260;
        st.sq.c = 22;
      });
      at(1.7, () => {
        st.sq.t = 1;
        st.sq.k = 420;
        st.sq.c = 12;
        st.sq.v += 2.5;
        jump(690 * (R / 92));
        st.tuck.t = 0;
        eyes('smile');
        mouthTo(0.85, 'joy');
        hands([-0.3, -0.5], [0.32, -0.6]);
        rays();
        st.wob = Math.max(st.wob, 0.05);
        st.breathAmp = 0.022;
      });
      at(2.35, () => {
        eyes('open');
        mouthTo(0);
        restHands();
        st.gx.t = 0.7;
        st.gy.t = -0.3;
        st.waveAmp = 0.13;
      });
      at(3.4, () => {
        st.waveAmp = 0;
        st.gazeAuto = true;
      });
    },
    /** 눌렀을 때: 웅크렸다 콩, 웃고 먼지가 톡 */
    poke() {
      if (st.air || st.tuck.x > 0.5) return;
      st.gazeAuto = false;
      st.gx.t = 0;
      st.gy.t = 0;
      st.sq.t = 0.8;
      st.sq.k = 300;
      st.sq.c = 20;
      at(0.12, () => {
        st.sq.t = 1;
        st.sq.k = 420;
        st.sq.c = 12;
        st.sq.v += 2.5;
        jump(560 * (R / 92));
        eyes('smile');
        mouthTo(0.7, 'joy');
        hands([-0.3, -0.5], null);
        dustRing(4, 220);
      });
      at(0.75, () => {
        eyes('open');
        mouthTo(0);
        restHands();
      });
      at(1.6, () => {
        st.gazeAuto = true;
      });
    },
  };
}

export type Mung = ReturnType<typeof createMung>;
