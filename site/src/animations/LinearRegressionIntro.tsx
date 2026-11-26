import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole Linear Regression lesson told without a single number or formula, using one story all the way through: a
// robot vacuum's wheel motor. Measuring how far it rolls at different power levels gives scattered dots → the line that
// should stand for them, and how wrong a line is (vertical gaps, turned into squares, averaged into one "loss") → rolling
// down the loss curve step by step (gradient descent) → how big a step may be and why inputs are brought to one scale →
// checking on a fresh measurement instead of the dots used for fitting (a wiggly curve through every dot fails there) →
// where the same fitting shows up in robots (sensor calibration, motor force per current, the last layer of a learned
// arm policy). One beat is one caption; nothing moves that the caption does not talk about. The captions use the
// lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const ease = (t: number) => t * t * (3 - 2 * t)
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))

// ---------- shared data: the dots of the story ----------

type Pt = [number, number]
// (power, distance) in graph units 0..1, shaken a little by the floor
const PTS: Pt[] = [
  [0.14, 0.2],
  [0.38, 0.46],
  [0.62, 0.38],
  [0.86, 0.66],
]

/** least-squares line through the dots */
function fit(pts: Pt[]) {
  const n = pts.length
  const mx = pts.reduce((a, p) => a + p[0], 0) / n
  const my = pts.reduce((a, p) => a + p[1], 0) / n
  const sxx = pts.reduce((a, p) => a + (p[0] - mx) ** 2, 0)
  const sxy = pts.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0)
  const m = sxy / sxx
  return { m, b: my - m * mx, mx, my }
}
const FIT = fit(PTS)

/** the curve that passes through every dot */
function wiggle(u: number) {
  let s = 0
  PTS.forEach(([ui, vi], i) => {
    let t = vi
    PTS.forEach(([uj], j) => {
      if (j !== i) t *= (u - uj) / (ui - uj)
    })
    s += t
  })
  return s
}

type G = { ox: number; oy: number; w: number; h: number; uMax: number; vMax: number }
const gx = (g: G, u: number) => g.ox + (u / g.uMax) * g.w
const gy = (g: G, v: number) => g.oy - (v / g.vMax) * g.h

function Axes({ g, xl, yl, opacity = 1 }: { g: G; xl: string; yl: string; opacity?: number }) {
  return (
    <g opacity={opacity}>
      <line x1={g.ox} y1={g.oy} x2={g.ox + g.w} y2={g.oy} stroke={ANIM.muted} strokeWidth={1.5} />
      <line x1={g.ox} y1={g.oy} x2={g.ox} y2={g.oy - g.h} stroke={ANIM.muted} strokeWidth={1.5} />
      <text x={g.ox + g.w} y={g.oy + 18} textAnchor="end" fill={ANIM.muted} fontSize={13}>
        {xl}
      </text>
      <text x={g.ox} y={g.oy - g.h - 8} fill={ANIM.muted} fontSize={13}>
        {yl}
      </text>
    </g>
  )
}

const Dot = ({ cx, cy, r = 6, fill = ANIM.text, opacity = 1 }: { cx: number; cy: number; r?: number; fill?: string; opacity?: number }) => (
  <circle cx={cx} cy={cy} r={r} fill={fill} opacity={opacity} />
)

const Seg = ({ g, m, b, u0, u1, color, width = 3, opacity = 1 }: { g: G; m: number; b: number; u0: number; u1: number; color: string; width?: number; opacity?: number }) => (
  <line x1={gx(g, u0)} y1={gy(g, m * u0 + b)} x2={gx(g, u1)} y2={gy(g, m * u1 + b)} stroke={color} strokeWidth={width} strokeLinecap="round" opacity={opacity} />
)

// ---------- chapter 1: measuring ----------

const MG: G = { ox: 450, oy: 268, w: 290, h: 185, uMax: 1, vMax: 1 }
const WHEEL = { x: 100, y: 205, r: 38 }
const MEASURE_BEATS = 5

function Measure({ f }: { f: number }) {
  const device = fade(f, 0, 20)
  const meterIn = beat(f, 1)
  // a weak push first, then a strong one
  const weak = 40 * fade(f, BEAT + 10, BEAT + 30) * (1 - fade(f, BEAT + 56, BEAT + 64))
  const strong = 130 * fade(f, BEAT + 66, BEAT + 96)
  const power = weak + strong
  const roll = power * 1.45
  const wheelX = WHEEL.x + roll
  const graphIn = beat(f, 2)
  const wobbleIn = fade(f, 3 * BEAT, 3 * BEAT + 20) * (1 - fade(f, 4 * BEAT, 4 * BEAT + 20))
  const dotY = (i: number) => gy(MG, PTS[i][1]) + Math.sin(f * 0.25 + i * 2.1) * 5 * wobbleIn
  const best = fade(f, 4 * BEAT, 4 * BEAT + 40)
  const uNeed = (0.55 - FIT.b) / FIT.m
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={device * (f >= 2 * BEAT ? 1 - 0.45 * graphIn : 1)}>
          <line x1={50} y1={WHEEL.y + WHEEL.r + 2} x2={350} y2={WHEEL.y + WHEEL.r + 2} stroke={ANIM.border} strokeWidth={2} />
          <g transform={`rotate(${roll * 2.2} ${wheelX} ${WHEEL.y})`}>
            <circle cx={wheelX} cy={WHEEL.y} r={WHEEL.r} fill={ANIM.card} stroke={ANIM.text} strokeWidth={3} />
            {[0, 1, 2, 3].map((k) => (
              <line key={k} x1={wheelX} y1={WHEEL.y - WHEEL.r + 5} x2={wheelX} y2={WHEEL.y} stroke={ANIM.muted} strokeWidth={2} transform={`rotate(${k * 90} ${wheelX} ${WHEEL.y})`} />
            ))}
          </g>
          <text x={WHEEL.x} y={WHEEL.y + WHEEL.r + 22} textAnchor="middle" fill={ANIM.muted} fontSize={13} style={{ display: roll > 1 ? 'none' : undefined }}>
            바퀴 motor
          </text>
          <Chip x={50} y={76} w={72} h={36} label="전기" size={16} lit={beat(f, 0)} />
          <Arrow d={line(86, 116, 96, WHEEL.y - WHEEL.r - 6)} t={fade(f, 30, 60)} color={ANIM.accent} width={2} />
        </g>
        <g opacity={meterIn}>
          <rect x={150} y={88} width={150} height={12} rx={5} fill={ANIM.card} stroke={ANIM.border} />
          <rect x={150} y={88} width={power} height={12} rx={5} fill={ANIM.accent} />
          <text x={150} y={80} fill={ANIM.muted} fontSize={13}>
            전기 세기
          </text>
          <Arrow d={line(WHEEL.x, WHEEL.y + WHEEL.r + 22, wheelX, WHEEL.y + WHEEL.r + 22)} t={roll > 2 ? 1 : 0} color={ANIM.object} width={2.5} head={false} />
          <text x={50} y={WHEEL.y + WHEEL.r + 46} fill={ANIM.object} fontSize={13} style={{ display: roll > 2 ? undefined : 'none' }}>
            굴러간 거리
          </text>
        </g>
        <Axes g={MG} xl="전기 세기" yl="굴러간 거리" opacity={graphIn} />
        {PTS.map(([u], i) => {
          const t = fade(f, 2 * BEAT + 15 + i * 24, 2 * BEAT + 33 + i * 24)
          return <Dot key={i} cx={gx(MG, u)} cy={dotY(i) - (1 - t) * 26} opacity={t} />
        })}
        <g opacity={wobbleIn > 0 || f >= 4 * BEAT ? 1 : 0}>
          <g opacity={wobbleIn}>
            <line x1={gx(MG, PTS[0][0])} y1={gy(MG, PTS[0][1])} x2={gx(MG, PTS[3][0])} y2={gy(MG, PTS[3][1])} stroke={ANIM.muted} strokeWidth={1.5} strokeDasharray="5 5" />
            {[1, 2].map((i) => (
              <circle key={i} cx={gx(MG, PTS[i][0])} cy={gy(MG, PTS[i][1])} r={13} fill="none" stroke={ANIM.object} strokeWidth={2} />
            ))}
          </g>
        </g>
        <Arrow d={line(gx(MG, 0.05), gy(MG, FIT.m * 0.05 + FIT.b), gx(MG, 0.95), gy(MG, FIT.m * 0.95 + FIT.b))} t={best} color={ANIM.accent} width={3} head={false} />
        <Arrow d={line(MG.ox, gy(MG, 0.55), gx(MG, uNeed), gy(MG, 0.55))} t={fade(f, 4 * BEAT + 40, 4 * BEAT + 70)} color={ANIM.muted} width={1.5} />
        <Arrow d={line(gx(MG, uNeed), gy(MG, 0.55), gx(MG, uNeed), MG.oy)} t={fade(f, 4 * BEAT + 70, 4 * BEAT + 100)} color={ANIM.muted} width={1.5} />
        <text x={MG.ox + 6} y={gy(MG, 0.55) - 8} fill={ANIM.muted} fontSize={12} opacity={fade(f, 4 * BEAT + 40, 4 * BEAT + 60)}>
          가고 싶은 거리
        </text>
        <text x={gx(MG, uNeed)} y={MG.oy + 38} textAnchor="middle" fill={ANIM.accent} fontSize={13} opacity={fade(f, 4 * BEAT + 90, 4 * BEAT + 110)}>
          필요한 전기
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇 청소기 바퀴 motor 에 전기를 넣어 봅니다' },
          { from: 1 * BEAT, text: '전기를 세게 넣을수록 바퀴가 더 멀리 굴러갑니다' },
          { from: 2 * BEAT, text: '세기를 바꿔 가며 재고, 결과를 점으로 찍어 봅니다' },
          { from: 3 * BEAT, text: '바닥 상태에 따라 값이 흔들려서 점이 일직선에 놓이지 않습니다' },
          { from: 4 * BEAT, text: '그래도 필요한 전기를 알려면 점들을 대표하는 직선이 필요합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: how wrong a line is ----------

const BAD = { m: 0.05, b: 0.3 }
const WRONG_BEATS = 5

function Wrong({ f }: { f: number }) {
  const slide = ease(fade(f, 2 * BEAT, 2 * BEAT + 30))
  const g: G = { ox: lerp(230, 50, slide), oy: 285, w: 340, h: 215, uMax: 1, vMax: 1 }
  const segs = beat(f, 1, 40)
  const squares = beat(f, 3, 50)
  const sides = PTS.map(([u, v]) => Math.abs(gy(g, v) - gy(g, BAD.m * u + BAD.b)))
  const meanSq = sides.reduce((a, s) => a + s * s, 0) / sides.length
  const barLen = Math.min(230, meanSq / 10)
  // right panel: up and down gaps cancel, then become squares
  const base = 190
  const cancel = ease(fade(f, 2 * BEAT + 50, 2 * BEAT + 95))
  const barsIn = beat(f, 2) * (1 - beat(f, 3, 16))
  const sqIn = beat(f, 3, 30) * (1 - beat(f, 4, 16))
  const lossIn = beat(f, 4, 30)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Axes g={g} xl="전기 세기" yl="굴러간 거리" />
        <Seg g={g} m={BAD.m} b={BAD.b} u0={0.04} u1={0.96} color={ANIM.accent} width={3} opacity={beat(f, 0, 30)} />
        {PTS.map(([u, v], i) => {
          const x = gx(g, u)
          const yl = gy(g, BAD.m * u + BAD.b)
          const yp = gy(g, v)
          const s = sides[i]
          const sx = x + s > g.ox + g.w ? x - s : x
          return (
            <g key={i}>
              <rect x={sx} y={Math.min(yl, yp)} width={s * squares} height={s * squares} fill={ANIM.object} fillOpacity={0.22} stroke={ANIM.object} strokeWidth={1.5} opacity={squares} transform={sx < x ? `translate(${s * (1 - squares)} 0)` : undefined} />
              <line x1={x} y1={yl} x2={x} y2={lerp(yl, yp, segs)} stroke={ANIM.object} strokeWidth={3} strokeLinecap="round" opacity={segs} />
              <Dot cx={x} cy={yp} />
            </g>
          )
        })}
        {/* beat 2: gaps up and down cancel */}
        <g opacity={barsIn}>
          <line x1={480} y1={base} x2={750} y2={base} stroke={ANIM.muted} strokeWidth={1.5} />
          <rect x={lerp(540, 595, cancel) - 18} y={base - 40} width={36} height={40} fill={ANIM.accent} opacity={1 - 0.7 * cancel} />
          <rect x={lerp(650, 595, cancel) - 18} y={base} width={36} height={40} fill={ANIM.object} opacity={1 - 0.7 * cancel} />
          <text x={595} y={base + 78} textAnchor="middle" fill={ANIM.text} fontSize={15} opacity={fade(f, 2 * BEAT + 75, 2 * BEAT + 100)}>
            서로 지워집니다
          </text>
        </g>
        {/* beat 3: squares have no direction */}
        <g opacity={sqIn}>
          <line x1={480} y1={base} x2={750} y2={base} stroke={ANIM.muted} strokeWidth={1.5} />
          <rect x={530} y={base - 28} width={28} height={28} fill={ANIM.object} fillOpacity={0.22} stroke={ANIM.object} strokeWidth={1.5} />
          <rect x={620} y={base - 56} width={56} height={56} fill={ANIM.object} fillOpacity={0.22} stroke={ANIM.object} strokeWidth={1.5} />
        </g>
        {/* beat 4: the mean of the squares is one length: loss */}
        <g opacity={lossIn}>
          <text x={500} y={140} fill={ANIM.accent} fontSize={16} fontWeight={600}>
            loss
          </text>
          <rect x={500} y={152} width={240} height={22} rx={6} fill={ANIM.card} stroke={ANIM.border} />
          <rect x={500} y={152} width={barLen * lossIn} height={22} rx={6} fill={ANIM.object} opacity={0.85} />
          <text x={500} y={200} fill={ANIM.muted} fontSize={13}>
            직선이 안 맞을수록 길어집니다
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '직선을 아무렇게나 하나 그어 봅니다. 점들과 잘 맞을까요?' },
          { from: 1 * BEAT, text: '점에서 직선까지 세로로 잰 거리가 그 점의 틀린 정도입니다' },
          { from: 2 * BEAT, text: '그냥 더하면 위로 틀린 것과 아래로 틀린 것이 서로 지워집니다' },
          { from: 3 * BEAT, text: '그래서 정사각형으로 바꿉니다. 방향은 사라지고 많이 틀린 점은 훨씬 커집니다' },
          { from: 4 * BEAT, text: '넓이의 평균이 직선이 얼마나 안 맞는지 재는 값이고, loss 라고 부릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: rolling down the loss curve ----------

const DG: G = { ox: 40, oy: 285, w: 340, h: 215, uMax: 1, vMax: 1 }
const D0 = -0.5 // slope offset from the best line where the ball starts
const RATIO = 0.6 // what is left of the offset after one step
const CX = (d: number) => 600 + d * 230
const CY = (d: number) => 90 + 170 * (1 - (d / 0.6) ** 2)
const DESCEND_BEATS = 7

function Descend({ f }: { f: number }) {
  const sweep = f < 2 * BEAT
  const k = f < 3 * BEAT + 10 ? 0 : f < 4 * BEAT ? ease(fade(f, 3 * BEAT + 10, 3 * BEAT + 70)) : f < 5 * BEAT ? 1 + 4 * fade(f, 4 * BEAT, 5 * BEAT - 10) : 5 + 3 * fade(f, 5 * BEAT, 6 * BEAT - 10)
  const d = sweep ? D0 * Math.cos((2 * Math.PI * f) / (2 * BEAT)) : D0 * RATIO ** k
  const slope = FIT.m + d
  const bx = CX(d)
  const by = CY(d)
  // tangent direction of the curve at the ball, pointing downhill
  const dydd = (-170 * 2 * d) / 0.36
  const tx = 230
  const tn = Math.hypot(tx, dydd)
  const ux = (Math.sign(dydd === 0 ? 1 : dydd) * tx) / tn
  const uy = (Math.sign(dydd === 0 ? 1 : dydd) * dydd) / tn
  const look = beat(f, 2, 30) * (1 - fade(f, 3 * BEAT, 3 * BEAT + 20))
  const steps = Array.from({ length: 9 }, (_, j) => j).filter((j) => j <= Math.floor(k) && f >= 3 * BEAT + 10)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <defs>
          <clipPath id="descend-clip">
            <rect x={DG.ox} y={DG.oy - DG.h - 4} width={DG.w + 4} height={DG.h + 4} />
          </clipPath>
        </defs>
        <Axes g={DG} xl="전기 세기" yl="굴러간 거리" />
        <g clipPath="url(#descend-clip)">
          <Seg g={DG} m={slope} b={FIT.my - slope * FIT.mx} u0={0.02} u1={0.98} color={ANIM.accent} width={3} />
        </g>
        {PTS.map(([u, v], i) => (
          <Dot key={i} cx={gx(DG, u)} cy={gy(DG, v)} />
        ))}

        <g opacity={beat(f, 0, 30)}>
          <line x1={450} y1={276} x2={750} y2={276} stroke={ANIM.muted} strokeWidth={1.5} />
          <line x1={450} y1={276} x2={450} y2={84} stroke={ANIM.muted} strokeWidth={1.5} />
          <text x={750} y={294} textAnchor="end" fill={ANIM.muted} fontSize={13}>
            직선의 기울기
          </text>
          <text x={450} y={74} fill={ANIM.muted} fontSize={13}>
            loss
          </text>
          <path d={Array.from({ length: 49 }, (_, i) => -0.6 + i * 0.025).map((x, i) => `${i ? 'L' : 'M'} ${CX(x)} ${CY(x)}`).join(' ')} fill="none" stroke={ANIM.accent} strokeWidth={2.5} />
        </g>
        <g opacity={beat(f, 1, 30)}>
          <circle cx={CX(0)} cy={CY(0)} r={13} fill="none" stroke={ANIM.object} strokeWidth={1.5} strokeDasharray="3 3" />
          <text x={CX(0)} y={CY(0) + 34} textAnchor="middle" fill={ANIM.object} fontSize={13}>
            가장 잘 맞는 직선
          </text>
        </g>
        {steps.map((j) => (
          <circle key={j} cx={CX(D0 * RATIO ** j)} cy={CY(D0 * RATIO ** j)} r={3} fill={ANIM.muted} opacity={j === Math.floor(k) ? 0 : 0.8} />
        ))}
        <circle cx={bx} cy={by} r={8} fill={ANIM.object} />
        <g opacity={look}>
          <Arrow d={line(bx + ux * 12, by + uy * 12, bx + ux * 62, by + uy * 62)} t={look} color={ANIM.accent} width={3} />
          <Arrow d={line(bx - ux * 12, by - uy * 12, bx - ux * 40, by - uy * 40)} t={look} color={ANIM.muted} width={2} />
          <text x={bx + ux * 62 + 14} y={by + uy * 62 + 6} fill={ANIM.accent} fontSize={13}>
            내리막
          </text>
          <text x={bx - ux * 40 + 10} y={by - uy * 40 + 2} fill={ANIM.muted} fontSize={13}>
            오르막
          </text>
        </g>
        <text x={CX(0)} y={CY(0) - 26} textAnchor="middle" fill={ANIM.accent} fontSize={13} opacity={fade(f, 5 * BEAT + 30, 5 * BEAT + 60)}>
          걸음이 작아집니다
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '직선을 눕혔다 세웠다 하면 loss 도 따라서 바뀝니다' },
          { from: 1 * BEAT, text: '기울기마다 loss 를 그리면 U 자 모양입니다' },
          { from: 1 * BEAT + 60, text: '가장 낮은 곳이 가장 잘 맞는 직선입니다' },
          { from: 2 * BEAT, text: '지금 자리에서 어느 쪽이 내리막인지 살펴봅니다' },
          { from: 3 * BEAT, text: '내리막 쪽으로 한 걸음 옮깁니다. 직선도 조금 달라집니다' },
          { from: 4 * BEAT, text: '되풀이할수록 공이 바닥으로 굴러가고, 직선은 점들에 맞춰집니다' },
          { from: 5 * BEAT, text: '바닥 가까이에서는 걸음이 저절로 작아집니다' },
          { from: 6 * BEAT, text: '이 방법을 gradient descent 라고 부릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: how big a step ----------

const PANEL_W = 220
const PX = [40, 290, 540]
const pY = (a: number, w: number) => 270 - a * w * w * 150
const pX = (x0: number, w: number) => x0 + PANEL_W / 2 + w * 100
/** where the ball is after `k` steps; between whole steps it glides */
const ballAt = (w0: number, c: number, k: number) => {
  const i = Math.floor(k)
  const a = w0 * c ** i
  const b = w0 * c ** (i + 1)
  return a + (b - a) * ease(k - i)
}
const STEP_BEATS = 6

function GdPanel({ id, x0, a, w0, c, k, opacity = 1, title, titleOpacity = 1, step = 0 }: { id: string; x0: number; a: number; w0: number; c: number; k: number; opacity?: number; title?: string; titleOpacity?: number; step?: number }) {
  const w = ballAt(w0, c, k)
  const whole = Array.from({ length: Math.floor(k) + 1 }, (_, j) => w0 * c ** j)
  const pts = [...whole, w]
  return (
    <g opacity={opacity}>
      <defs>
        <clipPath id={id}>
          <rect x={x0 - 2} y={98} width={PANEL_W + 4} height={194} />
        </clipPath>
      </defs>
      {title && (
        <text x={x0 + PANEL_W / 2} y={90} textAnchor="middle" fill={ANIM.text} fontSize={15} fontWeight={500} opacity={titleOpacity}>
          {title}
        </text>
      )}
      <line x1={x0} y1={270} x2={x0 + PANEL_W} y2={270} stroke={ANIM.border} strokeWidth={1.5} />
      <g clipPath={`url(#${id})`}>
        <path d={Array.from({ length: 43 }, (_, i) => -1.05 + i * 0.05).map((x, i) => `${i ? 'L' : 'M'} ${pX(x0, x)} ${pY(a, x)}`).join(' ')} fill="none" stroke={ANIM.accent} strokeWidth={2.5} />
        {k > 0 && <polyline points={pts.map((x) => `${pX(x0, x)},${pY(a, x)}`).join(' ')} fill="none" stroke={ANIM.muted} strokeWidth={1.5} strokeDasharray="4 4" />}
        {whole.map((x, j) => (
          <circle key={j} cx={pX(x0, x)} cy={pY(a, x)} r={3} fill={ANIM.muted} />
        ))}
        <circle cx={pX(x0, w)} cy={pY(a, w)} r={8} fill={ANIM.object} />
      </g>
      {step > 0 && (
        <>
          <Arrow d={line(pX(x0, w0) - 4, pY(a, w0) - 8, pX(x0, w0 * c) + 6, pY(a, w0 * c) - 2)} t={step} color={ANIM.accent} width={2.5} />
          <text x={(pX(x0, w0) + pX(x0, w0 * c)) / 2} y={Math.min(pY(a, w0), pY(a, w0 * c)) - 22} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={step}>
            한 걸음
          </text>
        </>
      )}
    </g>
  )
}

function Step({ f }: { f: number }) {
  const kMid = f < 3 * BEAT ? fade(f, 80, 110) : 1 + 3 * fade(f, 3 * BEAT + 10, 3 * BEAT + 130)
  const kLeft = clamp((f - BEAT - 20) / 40, 0, 8)
  const kRight = clamp((f - 2 * BEAT - 20) / 40, 0, 4)
  const first = fade(f, 30, 75) * (1 - fade(f, BEAT - 10, BEAT))
  const groupA = 1 - fade(f, 4 * BEAT, 4 * BEAT + 20)
  const groupB = fade(f, 4 * BEAT + 10, 4 * BEAT + 30)
  const kB = clamp((f - 4 * BEAT - 40) / 36, 0, 2.2)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={groupA}>
          <GdPanel id="p-left" x0={PX[0]} a={1} w0={0.8} c={0.9} k={kLeft} opacity={beat(f, 1, 20)} title="작게" titleOpacity={beat(f, 1, 30)} />
          <GdPanel id="p-mid" x0={PX[1]} a={1} w0={0.8} c={0.4} k={kMid} title="알맞게" titleOpacity={beat(f, 3, 20)} step={first} />
          <GdPanel id="p-right" x0={PX[2]} a={1} w0={0.4} c={-1.3} k={kRight} opacity={beat(f, 2, 20)} title="너무 크게" titleOpacity={beat(f, 2, 30)} />
        </g>
        <g opacity={groupB}>
          <GdPanel id="q-left" x0={PX[0]} a={0.5} w0={0.5} c={0.35} k={kB} title="입력 단위가 작을 때" />
          <GdPanel id="q-right" x0={PX[2]} a={2.4} w0={0.25} c={-2.12} k={kB} title="입력 단위가 클 때" />
          <Chip x={340} y={168} w={120} h={40} label="크기 맞추기" size={15} lit={groupB} />
          <Arrow d={line(536, 188, 466, 188)} t={fade(f, 4 * BEAT + 70, 4 * BEAT + 100)} color={ANIM.accent} width={2} />
          <Arrow d={line(334, 188, 266, 188)} t={fade(f, 4 * BEAT + 80, 4 * BEAT + 110)} color={ANIM.accent} width={2} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '한 번에 옮기는 걸음의 크기를 정하는 값이 learning rate 입니다' },
          { from: 1 * BEAT, text: '걸음이 너무 작으면 바닥까지 가는 데 오래 걸립니다' },
          { from: 2 * BEAT, text: '너무 크면 바닥을 넘어 반대편으로 튀고, 점점 더 멀리 갑니다' },
          { from: 3 * BEAT, text: '알맞은 크기면 몇 걸음 만에 바닥에 닿습니다' },
          { from: 4 * BEAT, text: '입력 단위가 크면 곡선이 가팔라져 같은 걸음도 너무 큽니다' },
          { from: 5 * BEAT, text: '그래서 학습 전에 입력의 크기를 맞춥니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: a fresh measurement ----------

const NG: G = { ox: 200, oy: 270, w: 400, h: 225, uMax: 1.25, vMax: 1.4 }
const TEST: Pt = [1.1, 0.745]
const NEW_BEATS = 6

function Fresh({ f }: { f: number }) {
  const curveEnd = lerp(0.9, 1.03, fade(f, 2 * BEAT, 2 * BEAT + 50))
  const curvePts: string[] = []
  for (let u = 0.07; u <= curveEnd; u += 0.01) {
    const v = wiggle(u)
    if (v > 1.4) break
    curvePts.push(`${gx(NG, u)},${gy(NG, v)}`)
  }
  const lineEnd = lerp(0.95, 1.2, fade(f, 2 * BEAT, 2 * BEAT + 50))
  const testIn = beat(f, 1, 30)
  const gap = fade(f, 2 * BEAT + 30, 2 * BEAT + 70)
  const lineAt = FIT.m * TEST[0] + FIT.b
  const rings = beat(f, 3, 30) * (1 - beat(f, 4, 20))
  const legend = beat(f, 4, 30)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Axes g={NG} xl="전기 세기" yl="굴러간 거리" />
        <Seg g={NG} m={FIT.m} b={FIT.b} u0={0.05} u1={lineEnd} color={ANIM.accent} width={3} opacity={beat(f, 0, 30)} />
        <polyline points={curvePts.join(' ')} fill="none" stroke={ANIM.object} strokeWidth={3} strokeLinecap="round" opacity={beat(f, 0, 40)} />
        <text x={gx(NG, 1.2) + 6} y={gy(NG, FIT.m * 1.2 + FIT.b) + 4} fill={ANIM.accent} fontSize={13} opacity={beat(f, 0, 30)}>
          직선
        </text>
        <text x={gx(NG, 0.26)} y={gy(NG, wiggle(0.26)) - 14} textAnchor="middle" fill={ANIM.object} fontSize={13} opacity={beat(f, 0, 30)}>
          곡선
        </text>
        {PTS.map(([u, v], i) => (
          <Dot key={i} cx={gx(NG, u)} cy={gy(NG, v)} />
        ))}
        <g opacity={rings}>
          {PTS.map(([u, v], i) => (
            <circle key={i} cx={gx(NG, u)} cy={gy(NG, v)} r={13} fill="none" stroke={ANIM.object} strokeWidth={2} />
          ))}
        </g>
        <g opacity={testIn}>
          <line x1={gx(NG, TEST[0])} y1={gy(NG, TEST[1])} x2={gx(NG, TEST[0])} y2={NG.oy} stroke={ANIM.muted} strokeWidth={1.2} strokeDasharray="4 4" />
          <circle cx={gx(NG, TEST[0])} cy={gy(NG, TEST[1])} r={7} fill={ANIM.bg} stroke={ANIM.text} strokeWidth={2.5} />
          <text x={gx(NG, TEST[0])} y={NG.oy + 38} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            아직 안 잰 세기
          </text>
        </g>
        {/* beat 2: the miss of each */}
        <Arrow d={line(gx(NG, TEST[0]), gy(NG, TEST[1]) - 10, gx(NG, TEST[0]), NG.oy - NG.h + 4)} t={gap} color={ANIM.object} width={3} />
        <text x={gx(NG, TEST[0]) + 12} y={NG.oy - NG.h + 40} fill={ANIM.object} fontSize={13} opacity={gap}>
          크게 빗나감
        </text>
        <line x1={gx(NG, TEST[0]) + 10} y1={gy(NG, TEST[1])} x2={gx(NG, TEST[0]) + 10} y2={gy(NG, lineAt)} stroke={ANIM.accent} strokeWidth={3} opacity={gap} />
        <text x={gx(NG, TEST[0]) + 20} y={gy(NG, TEST[1]) + 18} fill={ANIM.accent} fontSize={13} opacity={gap}>
          조금만 틀림
        </text>
        <text x={gx(NG, 0.5)} y={gy(NG, wiggle(0.5)) - 60} textAnchor="middle" fill={ANIM.object} fontSize={13} opacity={rings}>
          흔들린 값까지 따라감
        </text>
        <g opacity={legend}>
          <Dot cx={52} cy={110} />
          <text x={66} y={115} fill={ANIM.text} fontSize={13}>
            train
          </text>
          <text x={52} y={134} fill={ANIM.muted} fontSize={12}>
            학습에 쓴 점
          </text>
          <circle cx={52} cy={176} r={7} fill={ANIM.bg} stroke={ANIM.text} strokeWidth={2.5} />
          <text x={66} y={181} fill={ANIM.text} fontSize={13}>
            test
          </text>
          <text x={52} y={200} fill={ANIM.muted} fontSize={12}>
            새로 잰 점
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '점을 모두 지나는 굽은 곡선도 그을 수 있고, loss 는 더 작습니다' },
          { from: 1 * BEAT, text: '이번에는 아직 재지 않은 전기 세기에서 새로 재 봅니다' },
          { from: 2 * BEAT, text: '곡선은 새 점에서 크게 빗나가고, 직선은 조금만 틀립니다' },
          { from: 3 * BEAT, text: '곡선은 흔들린 값까지 외웠기 때문에 새 값에는 약합니다' },
          { from: 4 * BEAT, text: '학습에 쓴 점은 train 으로, 새로 잰 점은 test 로 나눕니다' },
          { from: 5 * BEAT, text: 'test 로 성능을 확인합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 6: in robots ----------

const CALIB: Pt[] = [
  [0.2, 0.25],
  [0.5, 0.55],
  [0.8, 0.72],
]
const MOTOR: Pt[] = [
  [0.3, 0.3],
  [0.55, 0.55],
  [0.85, 0.82],
]
const G1: G = { ox: 50, oy: 212, w: 180, h: 104, uMax: 1, vMax: 1 }
const G2: G = { ox: 310, oy: 212, w: 180, h: 104, uMax: 1, vMax: 1 }
const ROBOT_BEATS = 5

function Robots({ f }: { f: number }) {
  const c1 = fade(f, 0, 20) * lerp(0.3, 1, beat(f, 1, 30))
  const c2 = fade(f, 0, 20) * lerp(0.3, 1, beat(f, 2, 30))
  const c3 = fade(f, 0, 20) * lerp(0.3, 1, beat(f, 3, 30))
  const all = beat(f, 4, 30)
  const f1 = fit(CALIB)
  const k2 = MOTOR.reduce((a, [u, v]) => a + u * v, 0) / MOTOR.reduce((a, [u]) => a + u * u, 0)
  const THICK = [1.5, 4.5, 2, 5.5, 1]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={c1}>
          <text x={140} y={80} textAnchor="middle" fill={ANIM.accent} fontSize={15} fontWeight={500}>
            센서 보정
          </text>
          <Axes g={G1} xl="센서 값" yl="실제 길이" />
          <Seg g={G1} m={f1.m} b={f1.b} u0={0.05} u1={0.95} color={ANIM.accent} width={3} />
          {CALIB.map(([u, v], i) => (
            <Dot key={i} cx={gx(G1, u)} cy={gy(G1, v)} r={5} />
          ))}
        </g>
        <g opacity={c2}>
          <text x={400} y={80} textAnchor="middle" fill={ANIM.accent} fontSize={15} fontWeight={500}>
            motor 의 힘
          </text>
          <Axes g={G2} xl="전류" yl="힘" />
          <Seg g={G2} m={k2} b={0} u0={0} u1={0.95} color={ANIM.accent} width={3} />
          {MOTOR.map(([u, v], i) => (
            <Dot key={i} cx={gx(G2, u)} cy={gy(G2, v)} r={5} />
          ))}
        </g>
        <g opacity={c3}>
          <text x={660} y={80} textAnchor="middle" fill={ANIM.accent} fontSize={15} fontWeight={500}>
            로봇 팔의 마지막 층
          </text>
          {THICK.map((t, i) => (
            <g key={i}>
              <line x1={578} y1={106 + i * 28} x2={690} y2={158} stroke={ANIM.accent} strokeWidth={t} strokeLinecap="round" opacity={0.75} />
              <Dot cx={572} cy={106 + i * 28} r={6} fill={ANIM.muted} />
            </g>
          ))}
          <Chip x={690} y={134} w={80} h={48} label="관절 목표" size={14} />
        </g>
        <g opacity={all}>
          <Arrow d={line(140, 244, 326, 274)} t={all} color={ANIM.muted} width={1.5} />
          <Arrow d={line(400, 244, 400, 268)} t={all} color={ANIM.muted} width={1.5} />
          <Arrow d={line(660, 244, 474, 274)} t={all} color={ANIM.muted} width={1.5} />
          <Chip x={290} y={270} w={220} h={34} label="loss 를 줄이는 쪽으로 고치기" size={14} lit={all} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '이렇게 직선을 맞추는 계산은 로봇 곳곳에 들어 있습니다' },
          { from: 1 * BEAT, text: '센서가 읽은 값을 실제 길이로 바꾸는 보정이 하나입니다' },
          { from: 2 * BEAT, text: 'motor 에 흐르는 전류와 힘의 관계도 직선으로 구합니다' },
          { from: 3 * BEAT, text: '학습한 로봇 팔의 마지막 층도 같은 계산입니다' },
          { from: 3 * BEAT + 60, text: '여러 숫자에 곱할 값을 정해 더해 관절 목표를 냅니다' },
          { from: 4 * BEAT, text: '직선에서 익힌 loss 와 gradient descent 는 큰 모델에도 그대로 씁니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '측정', beats: MEASURE_BEATS, Scene: Measure },
  { title: '틀린 정도', beats: WRONG_BEATS, Scene: Wrong },
  { title: '경사 하강', beats: DESCEND_BEATS, Scene: Descend },
  { title: '걸음 크기', beats: STEP_BEATS, Scene: Step },
  { title: '새 측정', beats: NEW_BEATS, Scene: Fresh },
  { title: '로봇 적용', beats: ROBOT_BEATS, Scene: Robots },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function LinearRegressionIntro() {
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
  component: LinearRegressionIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
