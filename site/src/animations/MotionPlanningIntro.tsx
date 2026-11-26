import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole Motion Planning lesson told without a single number or formula: an arm that must reach a cup beside a
// pillar → a straight turn of the joints hits the pillar with its forearm even though the hand misses it → a pose is a
// dot in a plane and the poses that touch the pillar are a slanted band → filling that plane with cells is hopeless,
// so ask about single poses → grow two random branches from start and goal until they meet (RRT-Connect) → straighten
// the path and attach times → how MoveIt runs this and moves the arm. The geometry is real: the band, the branches and
// the paths are computed from a two-link arm and a round pillar, not drawn by hand. One beat is one caption; nothing
// moves that the caption does not talk about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

// ---------- the arm, the pillar and the poses that touch it ----------

type Q = [number, number] // the two joint angles in degrees

const LINK = 150
const HALF = 7 // half the thickness of a link
const PILLAR = { x: 210, y: 60, r: 32 }
const START: Q = [-40, 60]
const GOAL: Q = [40, -20]
const RANGE_A: [number, number] = [-90, 120]
const RANGE_B: [number, number] = [-160, 160]

const rad = (d: number) => (d * Math.PI) / 180

function fkArm([a, b]: Q) {
  const e = [LINK * Math.cos(rad(a)), LINK * Math.sin(rad(a))]
  const h = [e[0] + LINK * Math.cos(rad(a + b)), e[1] + LINK * Math.sin(rad(a + b))]
  return { e, h }
}

function segDist(p: number[], a: number[], b: number[]) {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)
}

/** does the arm, thickness included, touch the pillar in this pose */
function hits(q: Q) {
  const { e, h } = fkArm(q)
  const p = [PILLAR.x, PILLAR.y]
  return Math.min(segDist(p, [0, 0], e), segDist(p, e, h)) < PILLAR.r + HALF
}

const lerpQ = (a: Q, b: Q, t: number): Q => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
const segFree = (a: Q, b: Q) => {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2)
  for (let i = 0; i <= n; i++) if (hits(lerpQ(a, b, i / n))) return false
  return true
}

// the same random numbers on every render
function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ---------- the planner: two trees grown towards random poses until they meet ----------

interface Node {
  q: Q
  parent: number
  ok: boolean
}

const STEP = 22
const dist = (a: Q, b: Q) => Math.hypot(a[0] - b[0], a[1] - b[1])
const steer = (a: Q, b: Q): Q => {
  const d = dist(a, b)
  return d <= STEP ? b : [a[0] + ((b[0] - a[0]) * STEP) / d, a[1] + ((b[1] - a[1]) * STEP) / d]
}

function planRrtConnect(seed: number) {
  const r = rng(seed)
  const trees: Node[][] = [[{ q: START, parent: -1, ok: true }], [{ q: GOAL, parent: -1, ok: true }]]
  const nearest = (tree: Node[], q: Q) => {
    let best = 0
    let bestD = Infinity
    tree.forEach((n, i) => {
      if (!n.ok) return
      const d = dist(n.q, q)
      if (d < bestD) {
        bestD = d
        best = i
      }
    })
    return best
  }
  const chain = (tree: Node[], i: number) => {
    const out: Q[] = []
    for (let k = i; k >= 0; k = tree[k].parent) out.push(tree[k].q)
    return out
  }
  let a = 0
  for (let it = 0; it < 400; it++) {
    const grow = trees[a]
    const other = trees[1 - a]
    const sample: Q = [RANGE_A[0] + r() * (RANGE_A[1] - RANGE_A[0]), RANGE_B[0] + r() * (RANGE_B[1] - RANGE_B[0])]
    const ni = nearest(grow, sample)
    const qn = steer(grow[ni].q, sample)
    const ok = !hits(qn) && segFree(grow[ni].q, qn)
    grow.push({ q: qn, parent: ni, ok })
    if (ok) {
      let reached = false
      for (let k = 0; k < 60; k++) {
        const ui = nearest(other, qn)
        const qc = steer(other[ui].q, qn)
        const ok2 = !hits(qc) && segFree(other[ui].q, qc)
        other.push({ q: qc, parent: ui, ok: ok2 })
        if (!ok2) break
        if (dist(qc, qn) < 1e-6) {
          reached = true
          break
        }
      }
      if (reached) {
        const ca = chain(grow, grow.length - 1)
        const cb = chain(other, other.length - 1)
        const path = a === 0 ? [...ca.reverse(), ...cb.slice(1)] : [...cb.reverse(), ...ca.slice(1)]
        return { trees, path }
      }
    }
    a = 1 - a
  }
  throw new Error('no path')
}

const PLAN = planRrtConnect(7)
const PATH = PLAN.path

/** from each vertex jump to the farthest later vertex that can be reached in a straight line */
function straighten(path: Q[]) {
  const out: Q[] = [path[0]]
  let i = 0
  while (i < path.length - 1) {
    let j = path.length - 1
    while (j > i + 1 && !segFree(path[i], path[j])) j--
    out.push(path[j])
    i = j
  }
  return out
}
const SHORT = straighten(PATH)
// the straight link that skips the most vertices at once
const PICK = (() => {
  let best: [number, number] = [0, 1]
  for (let i = 0; i < PATH.length; i++)
    for (let j = i + 2; j < PATH.length; j++) if (j - i > best[1] - best[0] && segFree(PATH[i], PATH[j])) best = [i, j]
  return { from: PATH[best[0]], to: PATH[best[1]] }
})()

const pathLength = (pts: Q[]) => pts.slice(1).reduce((s, p, i) => s + dist(pts[i], p), 0)
function alongPath(pts: Q[], u: number): Q {
  let rest = Math.max(0, Math.min(1, u)) * pathLength(pts)
  for (let i = 1; i < pts.length; i++) {
    const d = dist(pts[i - 1], pts[i])
    if (rest <= d) return lerpQ(pts[i - 1], pts[i], rest / d)
    rest -= d
  }
  return pts[pts.length - 1]
}

// the straight turn from start to goal, and where along it the arm first touches the pillar
const STRAIGHT_HIT = (() => {
  let first = -1
  let last = -1
  for (let i = 0; i <= 200; i++) {
    if (hits(lerpQ(START, GOAL, i / 200))) {
      if (first < 0) first = i / 200
      last = i / 200
    }
  }
  return { first, last }
})()

// poses drawn as samples, and the ones that are blocked
const SAMPLES = (() => {
  const r = rng(11)
  return Array.from({ length: 18 }, () => {
    const q: Q = [RANGE_A[0] + r() * (RANGE_A[1] - RANGE_A[0]), RANGE_B[0] + r() * (RANGE_B[1] - RANGE_B[0])]
    return { q, blocked: hits(q) }
  })
})()

// the blocked poses as rows of cells, drawn as one shape
const BAND_ROWS = (() => {
  const da = 3
  const db = 4
  const rows: { b: number; a0: number; a1: number }[] = []
  for (let b = RANGE_B[1]; b > RANGE_B[0]; b -= db) {
    let start: number | null = null
    for (let a = RANGE_A[0]; a <= RANGE_A[1]; a += da) {
      const blocked = hits([a + da / 2, b - db / 2])
      if (blocked && start === null) start = a
      if ((!blocked || a + da > RANGE_A[1]) && start !== null) {
        rows.push({ b, a0: start, a1: a })
        start = null
      }
    }
  }
  return rows
})()

// ---------- drawing helpers ----------

interface Rect {
  x: number
  y: number
  w: number
  h: number
}
const SMALL: Rect = { x: 340, y: 62, w: 430, h: 240 }
const BIG: Rect = { x: 100, y: 58, w: 600, h: 250 }

const px = (r: Rect, q: Q) => ({
  x: r.x + ((q[0] - RANGE_A[0]) / (RANGE_A[1] - RANGE_A[0])) * r.w,
  y: r.y + ((RANGE_B[1] - q[1]) / (RANGE_B[1] - RANGE_B[0])) * r.h,
})
const pathD = (r: Rect, pts: Q[]) =>
  pts
    .map((q, i) => {
      const p = px(r, q)
      return `${i ? 'L' : 'M'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`
    })
    .join(' ')

/** the plane of poses: the frame, the blocked band (revealed from the top down), and an optional outline */
function CSpace({ rect, reveal = 1, glow = 0, labels = 1 }: { rect: Rect; reveal?: number; glow?: number; labels?: number }) {
  const rows = BAND_ROWS.filter((_, i) => i < Math.round(BAND_ROWS.length * reveal))
  const d = rows
    .map((row) => {
      const p0 = px(rect, [row.a0, row.b])
      const p1 = px(rect, [row.a1, row.b - 4])
      return `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} H ${p1.x.toFixed(1)} V ${p1.y.toFixed(1)} H ${p0.x.toFixed(1)} Z`
    })
    .join(' ')
  return (
    <g>
      <rect x={rect.x} y={rect.y} width={rect.w} height={rect.h} rx={8} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
      <path d={d} fill={ANIM.object} fillOpacity={0.55} stroke={glow > 0 ? ANIM.object : 'none'} strokeWidth={glow * 1.5} />
      <text x={rect.x + 10} y={rect.y + rect.h - 10} fill={ANIM.muted} fontSize={13} opacity={labels}>
        첫째 관절 각도 →
      </text>
      <text x={rect.x + 10} y={rect.y + 20} fill={ANIM.muted} fontSize={13} opacity={labels}>
        ↑ 둘째 관절 각도
      </text>
    </g>
  )
}

function Dot({ r, q, color, size = 6, opacity = 1 }: { r: Rect; q: Q; color: string; size?: number; opacity?: number }) {
  const p = px(r, q)
  return <circle cx={p.x} cy={p.y} r={size} fill={color} opacity={opacity} />
}

/** where the arm and the world sit on the screen: scale `k`, base at (ox, oy) */
interface View {
  k: number
  ox: number
  oy: number
  boardTo: number // the shelf board under the cup reaches this far, in world units
}
const pt = (v: View, x: number, y: number) => ({ x: v.ox + x * v.k, y: v.oy - y * v.k })
const BIG_VIEW: View = { k: 0.95, ox: 190, oy: 200, boardTo: 579 }
const PATH_VIEW: View = { k: 0.78, ox: 230, oy: 210, boardTo: 654 }
const SMALL_VIEW: View = { k: 0.8, ox: 50, oy: 180, boardTo: 337 }

function World({ v, lit = 0, opacity = 1 }: { v: View; lit?: number; opacity?: number }) {
  const p = pt(v, PILLAR.x, PILLAR.y)
  const cup = pt(v, fkArm(GOAL).h[0], fkArm(GOAL).h[1])
  const board = pt(v, fkArm(GOAL).h[0] - 12, fkArm(GOAL).h[1] - 14)
  const end = pt(v, v.boardTo, 0)
  const base = pt(v, 0, 0)
  return (
    <g opacity={opacity}>
      <line x1={board.x} y1={board.y} x2={end.x} y2={board.y} stroke={ANIM.border} strokeWidth={5 * v.k} strokeLinecap="round" />
      <circle cx={p.x} cy={p.y} r={PILLAR.r * v.k} fill={ANIM.border} stroke={lit > 0 ? ANIM.accent : ANIM.muted} strokeWidth={2 + lit * 1.5} />
      <rect x={cup.x - 11 * v.k} y={cup.y - 14 * v.k} width={22 * v.k} height={26 * v.k} rx={4} fill={ANIM.accent} />
      <rect x={base.x - 22 * v.k} y={base.y + 4 * v.k} width={44 * v.k} height={14 * v.k} rx={4} fill={ANIM.border} />
    </g>
  )
}

function Arm({ q, v, hit = false, opacity = 1 }: { q: Q; v: View; hit?: boolean; opacity?: number }) {
  const { e, h } = fkArm(q)
  const b = pt(v, 0, 0)
  const pe = pt(v, e[0], e[1])
  const ph = pt(v, h[0], h[1])
  const color = hit ? ANIM.object : ANIM.muted
  return (
    <g opacity={opacity}>
      <path d={`M ${b.x} ${b.y} L ${pe.x} ${pe.y} L ${ph.x} ${ph.y}`} fill="none" stroke={color} strokeWidth={HALF * 2 * v.k} strokeLinecap="round" strokeLinejoin="round" />
      {[b, pe].map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={5 * v.k} fill={ANIM.bg} stroke={ANIM.text} strokeWidth={1.5} />
      ))}
      <circle cx={ph.x} cy={ph.y} r={5 * v.k} fill={ANIM.text} />
    </g>
  )
}

const handTrace = (v: View, a: Q, b: Q, upTo: number) => {
  const n = 40
  const pts: string[] = []
  for (let i = 0; i <= n; i++) {
    const h = fkArm(lerpQ(a, b, (upTo * i) / n)).h
    const p = pt(v, h[0], h[1])
    pts.push(`${i ? 'L' : 'M'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
  }
  return pts.join(' ')
}

const ease = (x: number) => x * x * (3 - 2 * x)

// ---------- chapter 1: the arm that hits the pillar ----------

const PROBLEM_BEATS = 5

function Problem({ f }: { f: number }) {
  const v = BIG_VIEW
  const worldIn = fade(f, 0, 30)
  const goalIn = beat(f, 1, 40)
  const t = STRAIGHT_HIT.first
  const move = fade(f, 2 * BEAT + 10, 3 * BEAT - 10) * t * 0.9 + fade(f, 3 * BEAT, 3 * BEAT + 40) * t * 0.1
  const pose = lerpQ(START, GOAL, move)
  const touching = f >= 3 * BEAT + 40
  const ask = beat(f, 4, 30)
  const pil = pt(v, PILLAR.x, PILLAR.y)
  const cup = pt(v, fkArm(GOAL).h[0], fkArm(GOAL).h[1])
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <World v={v} opacity={worldIn} />
        <text x={pil.x - PILLAR.r * v.k - 8} y={pil.y + 5} textAnchor="end" fill={ANIM.muted} fontSize={14} opacity={worldIn}>
          기둥
        </text>
        <text x={cup.x + 22} y={cup.y - 24} fill={ANIM.muted} fontSize={14} opacity={worldIn}>
          컵
        </text>
        <Arm q={GOAL} v={v} opacity={goalIn * 0.4} />
        <path d={handTrace(v, START, GOAL, move)} fill="none" stroke={ANIM.accent} strokeWidth={2} strokeDasharray="5 5" opacity={fade(f, 2 * BEAT + 10, 2 * BEAT + 30)} />
        <Arm q={pose} v={v} hit={touching} opacity={worldIn} />
        <text x={pil.x + 4} y={pil.y - 52} textAnchor="middle" fill={ANIM.object} fontSize={15} opacity={fade(f, 3 * BEAT + 40, 3 * BEAT + 60)}>
          닿았습니다
        </text>
        <text x={560} y={pil.y + 70} fill={ANIM.accent} fontSize={16} opacity={ask}>
          어디도 닿지 않는 길?
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '선반 옆 기둥 너머의 컵을 집으려는 팔입니다' },
          { from: 1 * BEAT, text: '손이 닿을 목표 자세는 이미 정해져 있습니다' },
          { from: 2 * BEAT, text: '가장 쉬운 길은 관절을 같은 비율로 돌려 목표까지 가는 것입니다' },
          { from: 3 * BEAT, text: '손끝은 기둥을 피했는데, 팔 중간이 기둥에 부딪혔습니다' },
          { from: 4 * BEAT, text: '손끝만이 아니라 팔 어디도 닿지 않는 길을 찾아야 합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: poses as dots ----------

const SPACE_BEATS = 7
const FREE_POSE: Q = [20, 95]
const TOUCH_POSE: Q = [0, 40]

function Space({ f }: { f: number }) {
  const v = SMALL_VIEW
  const frame = fade(f, 0, 30)
  const dotIn = beat(f, 1, 30)
  let pose: Q = START
  if (f >= 2 * BEAT && f < 3 * BEAT) pose = lerpQ(START, FREE_POSE, ease(fade(f, 2 * BEAT + 10, 3 * BEAT - 10)))
  else if (f >= 3 * BEAT && f < 5 * BEAT) pose = lerpQ(FREE_POSE, TOUCH_POSE, ease(fade(f, 3 * BEAT, 3 * BEAT + 40)))
  else if (f >= 5 * BEAT) pose = lerpQ(TOUCH_POSE, START, ease(fade(f, 5 * BEAT, 5 * BEAT + 30)))
  const touching = hits(pose)
  const reveal = fade(f, 3 * BEAT + 30, 3 * BEAT + 110)
  const glow = beat(f, 4, 30) * (1 - beat(f, 5, 30))
  const lines = fade(f, 5 * BEAT + 10, 5 * BEAT + 60)
  const detour = fade(f, 5 * BEAT + 60, 5 * BEAT + 110)
  const goalDot = beat(f, 5, 30)
  const first = lerpQ(START, GOAL, STRAIGHT_HIT.first)
  const last = lerpQ(START, GOAL, STRAIGHT_HIT.last)
  const goPath: Q[] = [START, [-55, 112], [20, 125], [55, 50], GOAL]
  const a = px(SMALL, START)
  const g = px(SMALL, GOAL)
  const c1 = px(SMALL, first)
  const c2 = px(SMALL, last)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={frame}>
          <World v={v} lit={glow} />
          <Arm q={GOAL} v={v} opacity={goalDot * 0.3} />
          <Arm q={pose} v={v} hit={touching && f >= 3 * BEAT} />
          <CSpace rect={SMALL} reveal={reveal} glow={glow} labels={fade(f, 0, 30)} />
        </g>
        <Dot r={SMALL} q={pose} color={touching && f >= 3 * BEAT ? ANIM.object : ANIM.accent} size={7} opacity={dotIn * (1 - goalDot)} />
        <g opacity={goalDot}>
          <Arrow d={line(a.x, a.y, g.x, g.y)} t={lines} color={ANIM.muted} width={2} head={false} />
          <path d={`M ${c1.x} ${c1.y} L ${c2.x} ${c2.y}`} stroke={ANIM.object} strokeWidth={4} strokeLinecap="round" opacity={lines > 0.9 ? 1 : 0} />
          <Arrow d={pathD(SMALL, goPath)} t={detour} color={ANIM.accent} width={3} />
          <circle cx={a.x} cy={a.y} r={7} fill={ANIM.accent} />
          <circle cx={g.x} cy={g.y} r={7} fill={ANIM.text} />
          <text x={a.x} y={a.y + 24} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            출발
          </text>
          <text x={g.x} y={g.y + 24} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            목표
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '팔의 모양은 관절 각도만 정하면 하나로 정해집니다' },
          { from: 1 * BEAT, text: '관절 각도를 두 축으로 삼으면 자세 하나가 점 하나입니다' },
          { from: 2 * BEAT, text: '자세를 바꾸면 점도 따라 움직입니다' },
          { from: 3 * BEAT, text: '기둥에 닿는 자세는 빨갛게 칠해 봅시다' },
          { from: 4 * BEAT, text: '둥근 기둥이 비스듬하게 기운 띠가 됩니다' },
          { from: 5 * BEAT, text: '출발에서 목표까지 곧게 이으면 띠를 지납니다' },
          { from: 6 * BEAT, text: '띠를 돌아가는 길이 필요합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: too many cells ----------

const CELLS_BEATS = 4

function gridLines(x: number, y: number, cols: number, rows: number, c: number) {
  let d = ''
  for (let i = 0; i <= cols; i++) d += `M ${x + i * c} ${y} V ${y + rows * c} `
  for (let j = 0; j <= rows; j++) d += `M ${x} ${y + j * c} H ${x + cols * c} `
  return d
}

function Cells({ f }: { f: number }) {
  const one = fade(f, 0, 40)
  const two = fade(f, BEAT + 36, BEAT + 76)
  const asked = beat(f, 3, 30)
  const rowX = 300 + (50 - 300) * ease(fade(f, BEAT, BEAT + 40))
  const layers = [4, 3, 2, 1, 0]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={1 - asked}>
          <g opacity={one}>
            <path d={gridLines(rowX, 160, 10, 1, 20)} stroke={ANIM.border} strokeWidth={1.5} fill="none" />
            <text x={rowX + 100} y={206} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
              관절 하나
            </text>
          </g>
          <g opacity={two}>
            <path d={gridLines(300, 90, 10, 10, 17)} stroke={ANIM.border} strokeWidth={1.5} fill="none" />
            <text x={385} y={290} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
              관절 둘
            </text>
          </g>
          {layers.map((k) => (
            <g key={k} opacity={fade(f, 2 * BEAT + (4 - k) * 18, 2 * BEAT + (4 - k) * 18 + 24)}>
              <rect x={560 + k * 16} y={150 - k * 14} width={110} height={110} fill={ANIM.card} />
              <path d={gridLines(560 + k * 16, 150 - k * 14, 10, 10, 11)} stroke={k === 0 ? ANIM.accent : ANIM.border} strokeWidth={1.2} fill="none" />
            </g>
          ))}
          <text x={650} y={292} textAnchor="middle" fill={ANIM.muted} fontSize={14} opacity={beat(f, 2, 60)}>
            관절이 하나 늘 때마다
          </text>
        </g>
        <g opacity={asked}>
          <Chip x={60} y={140} w={150} h={50} label="고른 자세 하나" size={17} />
          <Arrow d={line(214, 165, 300, 165)} t={fade(f, 3 * BEAT + 20, 3 * BEAT + 50)} color={ANIM.muted} />
          <Chip x={304} y={140} w={190} h={50} label="부딪히나요?" size={19} lit={fade(f, 3 * BEAT + 30, 3 * BEAT + 60)} />
          <Arrow d={line(498, 156, 570, 118)} t={fade(f, 3 * BEAT + 60, 3 * BEAT + 90)} color={ANIM.object} />
          <Arrow d={line(498, 176, 570, 214)} t={fade(f, 3 * BEAT + 60, 3 * BEAT + 90)} color={ANIM.accent} />
          <Chip x={574} y={92} w={150} h={46} label="부딪힘" size={18} opacity={fade(f, 3 * BEAT + 80, 3 * BEAT + 100)} />
          <Chip x={574} y={192} w={150} h={46} label="괜찮음" size={18} opacity={fade(f, 3 * BEAT + 80, 3 * BEAT + 100)} lit={1} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '관절이 하나면 각도를 칸으로 나눠 하나씩 검사하면 됩니다' },
          { from: 1 * BEAT, text: '관절이 둘이면 칸이 판 하나로 늘어납니다' },
          { from: 2 * BEAT, text: '관절이 하나 늘 때마다 칸은 여러 배로 불어나는데, 팔의 관절은 많습니다' },
          { from: 3 * BEAT, text: '그래서 칸을 다 채우지 않고, 필요한 자세만 골라 충돌 여부를 검사합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: two random branches ----------

const BRANCH_BEATS = 6

const okEdges = (tree: Node[]) => tree.filter((n) => n.ok && n.parent >= 0).map((n) => [tree[n.parent].q, n.q] as [Q, Q])
const STUBS = PLAN.trees[0]
  .filter((n) => !n.ok)
  .slice(0, 6)
  .map((n) => [PLAN.trees[0][n.parent].q, n.q] as [Q, Q])
const EDGES_A = okEdges(PLAN.trees[0])
const EDGES_B = okEdges(PLAN.trees[1])

function Markers({ rect, opacity = 1 }: { rect: Rect; opacity?: number }) {
  const a = px(rect, START)
  const g = px(rect, GOAL)
  return (
    <g opacity={opacity}>
      <circle cx={a.x} cy={a.y} r={7} fill={ANIM.accent} />
      <circle cx={g.x} cy={g.y} r={7} fill={ANIM.text} />
      <text x={a.x} y={a.y + 24} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
        출발
      </text>
      <text x={g.x} y={g.y + 24} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
        목표
      </text>
    </g>
  )
}

function Branches({ f }: { f: number }) {
  const r = BIG
  const dim = fade(f, 2 * BEAT, 2 * BEAT + 24)
  const showA = Math.floor(fade(f, 2 * BEAT + 10, 3 * BEAT - 10) * EDGES_A.length)
  const showB = Math.floor(fade(f, 4 * BEAT + 10, 5 * BEAT - 10) * EDGES_B.length)
  const stubs = fade(f, 3 * BEAT + 10, 3 * BEAT + 50)
  const meet = fade(f, 5 * BEAT + 10, 5 * BEAT + 70)
  const edge = (a: Q, b: Q, color: string, key: string, opacity: number) => {
    const p = px(r, a)
    const s = px(r, b)
    return <line key={key} x1={p.x} y1={p.y} x2={s.x} y2={s.y} stroke={color} strokeWidth={2} strokeLinecap="round" opacity={opacity} />
  }
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <CSpace rect={r} />
        <Markers rect={r} />
        {SAMPLES.map((s, i) => {
          const appear = fade(f, 12 + i * 4, 28 + i * 4)
          const gone = s.blocked ? beat(f, 1, 40) : 0
          const faded = s.blocked ? 0 : dim
          return <Dot key={i} r={r} q={s.q} color={s.blocked && gone > 0 ? ANIM.object : ANIM.muted} size={5} opacity={appear * (1 - gone) * (1 - faded * 0.8)} />
        })}
        <g opacity={1 - meet * 0.6}>
          {EDGES_A.slice(0, showA).map(([a, b], i) => edge(a, b, ANIM.accent, `a${i}`, 0.9))}
          {EDGES_B.slice(0, showB).map(([a, b], i) => edge(a, b, ANIM.text, `b${i}`, 0.7))}
          {STUBS.map(([a, b], i) => edge(a, b, ANIM.object, `s${i}`, stubs * 0.9))}
        </g>
        <Arrow d={pathD(r, PATH)} t={meet} color={ANIM.accent} width={4} />
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '그 대신 자세를 무작위로 뽑아 봅시다' },
          { from: 1 * BEAT, text: '띠에 걸린 점은 버리고, 빈 곳의 점만 씁니다' },
          { from: 2 * BEAT, text: '출발 점에서 무작위 점 쪽으로 조금씩 가지를 뻗어 갑니다' },
          { from: 3 * BEAT, text: '뻗을 때마다 충돌 여부를 검사하고, 부딪히면 그 가지는 버립니다' },
          { from: 4 * BEAT, text: '목표에서도 가지를 뻗어 두 쪽의 가지가 서로를 향해 자랍니다' },
          { from: 5 * BEAT, text: '두 가지가 만나면 출발에서 목표까지 길이 이어집니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: straightening and timing ----------

const POLISH_BEATS = 4
const TICKS = 14

function Polish({ f }: { f: number }) {
  const r = BIG
  const original = fade(f, 0, 30)
  const pick = beat(f, 1, 30)
  const jump = fade(f, 1 * BEAT + 30, 1 * BEAT + 80)
  const done = fade(f, 2 * BEAT + 10, 2 * BEAT + 60)
  const a = px(r, PICK.from)
  const b = px(r, PICK.to)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <CSpace rect={r} />
        <Markers rect={r} />
        <path d={pathD(r, PATH)} fill="none" stroke={ANIM.text} strokeWidth={3} strokeLinejoin="round" opacity={original * (1 - done * 0.7)} />
        {PATH.map((q, i) => (
          <Dot key={i} r={r} q={q} color={ANIM.text} size={3.5} opacity={original * (1 - done)} />
        ))}
        <g opacity={pick * (1 - done)}>
          <Dot r={r} q={PICK.from} color={ANIM.accent} size={9} />
          <Dot r={r} q={PICK.to} color={ANIM.accent} size={9} />
          <Arrow d={line(a.x, a.y, b.x, b.y)} t={jump} color={ANIM.accent} width={2.5} head={false} />
        </g>
        <Arrow d={pathD(r, SHORT)} t={done} color={ANIM.accent} width={4} />
        {Array.from({ length: TICKS + 1 }, (_, i) => {
          const q = alongPath(SHORT, ease(i / TICKS))
          return <Dot key={i} r={r} q={q} color={ANIM.text} size={4} opacity={fade(f, 3 * BEAT + 8 + i * 5, 3 * BEAT + 20 + i * 5)} />
        })}
        <text x={r.x + r.w - 10} y={r.y + r.h - 10} textAnchor="end" fill={ANIM.accent} fontSize={13} opacity={fade(f, 3 * BEAT + 60, 3 * BEAT + 90)}>
          점 사이가 넓을수록 빠릅니다
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '무작위로 찾은 길은 쓸데없이 많이 꺾여 있습니다' },
          { from: 1 * BEAT, text: '길 위의 두 점을 골라 곧게 이어 봅니다' },
          { from: 2 * BEAT, text: '부딪히지 않으면 그 사이의 꺾임을 지워 길이 곧아집니다' },
          { from: 3 * BEAT, text: '마지막으로 길 위의 지점마다 도착할 시각과 속도를 붙입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 6: MoveIt ----------

const MOVEIT_BEATS = 5
const BOX = { w: 128, gap: 28, y: 92, h: 46 }
const STEPS = ['요청', '확인', '길 찾기', '다듬기·시간', '제어기']

function MoveIt({ f }: { f: number }) {
  const names = fade(f, 0, 30)
  // the row is centred for as many boxes as are on screen so far, and spreads out as more join
  const count = 2 + fade(f, 2 * BEAT, 2 * BEAT + 24) + 2 * fade(f, 3 * BEAT, 3 * BEAT + 24)
  const boxX = (i: number) => (W - (count * BOX.w + (count - 1) * BOX.gap)) / 2 + i * (BOX.w + BOX.gap)
  const second = fade(f, 50, 90)
  const appear = [beat(f, 1, 30), beat(f, 1, 30), beat(f, 2, 30), beat(f, 3, 30), beat(f, 3, 30)]
  const pipelineOut = 1 - fade(f, 4 * BEAT, 4 * BEAT + 24)
  const world = fade(f, 4 * BEAT, 4 * BEAT + 30)
  const v = PATH_VIEW
  const u = fade(f, 4 * BEAT + 30, 5 * BEAT - 10)
  const pose = alongPath(SHORT, ease(u))
  const scene = beat(f, 2, 30)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={(1 - beat(f, 1, 20)) * names}>
          <Chip x={110} y={90} w={200} h={52} label="자세의 공간" size={20} />
          <Arrow d={line(316, 116, 400, 116)} t={fade(f, 20, 50)} color={ANIM.muted} />
          <text x={412} y={124} fill={ANIM.accent} fontSize={22} fontWeight={500} opacity={fade(f, 40, 60)}>
            configuration space
          </text>
          <g opacity={second}>
            <Chip x={110} y={190} w={200} h={52} label="길 찾기" size={20} />
            <Arrow d={line(316, 216, 400, 216)} t={fade(f, 70, 100)} color={ANIM.muted} />
            <text x={412} y={224} fill={ANIM.accent} fontSize={22} fontWeight={500} opacity={fade(f, 90, 110)}>
              motion planning
            </text>
          </g>
        </g>
        <g opacity={pipelineOut}>
          {STEPS.map((s, i) => (
            <g key={s}>
              <Chip x={boxX(i)} y={BOX.y} w={BOX.w} h={BOX.h} label={s} size={17} opacity={appear[i]} lit={i === 2 ? beat(f, 2, 40) * 0.6 : 0} />
              {i > 0 && <Arrow d={line(boxX(i - 1) + BOX.w + 4, BOX.y + BOX.h / 2, boxX(i) - 4, BOX.y + BOX.h / 2)} t={appear[i]} color={ANIM.muted} width={2} />}
            </g>
          ))}
          <g opacity={scene}>
            <Chip x={200} y={230} w={400} h={50} label="장면 지도 (주변 물체)" size={18} />
            {[1, 2].map((i) => (
              <Arrow key={i} d={line(boxX(i) + BOX.w / 2, BOX.y + BOX.h + 4, boxX(i) + BOX.w / 2, 226)} t={fade(f, 2 * BEAT + 30, 2 * BEAT + 70)} color={ANIM.accent} width={1.8} />
            ))}
            <text x={boxX(1) + BOX.w / 2 + 12} y={190} fill={ANIM.accent} fontSize={14} opacity={fade(f, 2 * BEAT + 60, 2 * BEAT + 90)}>
              부딪히나요?
            </text>
          </g>
        </g>
        <g opacity={world}>
          <World v={v} />
          <Arm q={pose} v={v} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          {
            from: 0 * BEAT,
            text: (
              <>
                이 길 찾기를 motion planning 이라 하고,
                <br />
                자세의 공간을 configuration space 라고 부릅니다
              </>
            ),
          },
          { from: 1 * BEAT, text: 'MoveIt 은 요청이 오면 시작 자세와 목표 자세부터 확인합니다' },
          { from: 2 * BEAT, text: '길은 RRT-Connect 가 찾고, 자세마다 장면 지도와 충돌하는지 검사합니다' },
          { from: 3 * BEAT, text: '찾은 길은 다듬고 시간을 붙여, 팔을 움직이는 제어기에 보냅니다' },
          { from: 4 * BEAT, text: '팔은 그 길을 따라 기둥을 돌아 컵까지 갑니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '부딪히는 길', beats: PROBLEM_BEATS, Scene: Problem },
  { title: '자세의 공간', beats: SPACE_BEATS, Scene: Space },
  { title: '칸 나누기의 한계', beats: CELLS_BEATS, Scene: Cells },
  { title: '무작위 가지', beats: BRANCH_BEATS, Scene: Branches },
  { title: '경로 단순화', beats: POLISH_BEATS, Scene: Polish },
  { title: '로봇에서의 실행', beats: MOVEIT_BEATS, Scene: MoveIt },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function MotionPlanningIntro() {
  const frame = useCurrentFrame()
  return (
    <AbsoluteFill style={{ background: ANIM.bg, fontFamily: 'inherit' }}>
      {CHAPTERS.map((ch, i) => {
        if (frame < ch.from || frame >= ch.to) return null
        const opacity = within(frame, ch.from, ch.to)
        return (
          <AbsoluteFill key={ch.title} style={{ opacity }}>
            <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
              <ChapterHead index={i} title={ch.title} opacity={1} />
            </svg>
            <ch.Scene f={frame - ch.from} />
          </AbsoluteFill>
        )
      })}
    </AbsoluteFill>
  )
}

export const spec: AnimationSpec = {
  component: MotionPlanningIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
