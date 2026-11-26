import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole PID Control lesson told without a single number or formula, around one example, a cart on a rail that must
// reach a flag: a motor can only push, so the cart has to be watched and re-pushed → pushing harder the farther it is
// overshoots and swings forever → braking against the speed settles it → a tilted rail stops it short, and piling up the
// leftover distance pushes it the rest of the way → checking often enough, adding the known pull in advance, and moving
// the goal smoothly → only then the lesson's terms (P, D, I, PID, feedback) get their names, and the robot arm whose
// joints each do this under a learned model. One beat is one caption; nothing moves that the caption does not talk about.
// The captions use the lessons' voice: polite 합니다체. The carts really move: each run is simulated once up front.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds
const FPS = 30

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

// ---------- a tiny physics run, computed once per scene ----------

interface Run {
  kp: number
  kd?: number
  ki?: number
  /** the pull of the tilted rail, as an acceleration */
  g?: number
  /** a push added in advance */
  ff?: number
  /** seconds between two looks at the cart */
  dtc?: number
  /** second at which the leftover distance starts piling up */
  kiFrom?: number
  /** where the goal is at second t (default: the flag, 1) */
  target?: (t: number) => number
  /** push added for the goal's own acceleration */
  accel?: (t: number) => number
  seconds: number
}

/** per frame: [position, total push, piled-up push, goal position]; one step of the cart is a tenth of a frame */
function simulate(run: Run): [number, number, number, number][] {
  const { kp, kd = 0, ki = 0, g = 0, ff = 0, dtc = 1 / FPS, kiFrom = 0, target = () => 1, accel = () => 0 } = run
  const sub = 10
  const h = 1 / FPS / sub
  let x = 0
  let v = 0
  let pile = 0
  let force = 0
  let next = 0
  const out: [number, number, number, number][] = []
  for (let fr = 0; fr < run.seconds * FPS; fr++) {
    for (let s = 0; s < sub; s++) {
      const t = (fr * sub + s) * h
      if (t >= next - 1e-9) {
        const e = target(t) - x
        if (t >= kiFrom) pile += ki * e * dtc
        force = kp * e - kd * v + pile + ff + accel(t)
        next += dtc
      }
      v += (force - g) * h
      x += v * h
    }
    out.push([x, force, pile, target(fr / FPS)])
  }
  return out
}

/** a run's value at frame `f` of the scene, the run starting at frame `start` (before it: the cart waits at the start) */
const at = (r: [number, number, number, number][], f: number, start: number) => r[Math.min(r.length - 1, Math.max(0, Math.round(f - start)))]

// ---------- the flat rail ----------

const px = (x: number) => 130 + 270 * x // the cart's position in the picture; the flag is at 1
const RAIL_Y = 246

function Rail({ y = RAIL_Y, opacity = 1 }: { y?: number; opacity?: number }) {
  return <line x1={50} y1={y} x2={750} y2={y} stroke={ANIM.border} strokeWidth={3} strokeLinecap="round" opacity={opacity} />
}

function Flag({ x, y = RAIL_Y, h = 62, opacity = 1 }: { x: number; y?: number; h?: number; opacity?: number }) {
  return (
    <g opacity={opacity}>
      <line x1={x} y1={y} x2={x} y2={y - h} stroke={ANIM.muted} strokeWidth={2.5} strokeLinecap="round" />
      <path d={`M ${x} ${y - h} L ${x + 30} ${y - h + 11} L ${x} ${y - h + 22} Z`} fill={ANIM.accent} />
    </g>
  )
}

function Cart({ cx, y = RAIL_Y, w = 64, h = 34, opacity = 1, lit = 0 }: { cx: number; y?: number; w?: number; h?: number; opacity?: number; lit?: number }) {
  return (
    <g opacity={opacity}>
      <rect x={cx - w / 2} y={y - h - 8} width={w} height={h} rx={6} fill={ANIM.card} stroke={lit > 0 ? ANIM.accent : ANIM.muted} strokeWidth={1.5 + lit} />
      <circle cx={cx - w / 4} cy={y - 6} r={6} fill={ANIM.muted} />
      <circle cx={cx + w / 4} cy={y - 6} r={6} fill={ANIM.muted} />
    </g>
  )
}

/** a horizontal push from the cart: forward when `force` is positive, backward when negative; longer and thicker as it grows */
function Push({ cx, y = RAIL_Y, force, color, k = 300, w = 64, drawn = 1 }: { cx: number; y?: number; force: number; color: string; k?: number; w?: number; drawn?: number }) {
  const len = Math.min(150, Math.abs(force) * k)
  if (len < 4) return null
  const dir = force > 0 ? 1 : -1
  const x1 = cx + dir * (w / 2 + 6)
  return <Arrow d={line(x1, y - 25, x1 + dir * len, y - 25)} t={drawn} color={color} width={Math.min(9, 1.5 + len / 14)} />
}

function Label({ x, y, text, color = ANIM.muted, size = 14, opacity = 1, anchor = 'middle' }: { x: number; y: number; text: string; color?: string; size?: number; opacity?: number; anchor?: 'start' | 'middle' | 'end' }) {
  return (
    <text x={x} y={y} textAnchor={anchor} fill={color} fontSize={size} opacity={opacity}>
      {text}
    </text>
  )
}

/** a bracket under or over the rail between two x positions */
function Span({ x1, x2, y, opacity = 1, color = ANIM.muted }: { x1: number; x2: number; y: number; opacity?: number; color?: string }) {
  return (
    <g opacity={opacity} stroke={color} strokeWidth={1.5} fill="none" strokeLinecap="round">
      <path d={`M ${x1} ${y} L ${x2} ${y}`} strokeDasharray="5 5" />
      <path d={`M ${x1} ${y - 7} L ${x1} ${y + 7}`} />
      <path d={`M ${x2} ${y - 7} L ${x2} ${y + 7}`} />
    </g>
  )
}

// ---------- chapter 1: the cart and the flag ----------

const GOAL_BEATS = 5

function Goal({ f }: { f: number }) {
  const RY = 196 // this chapter's rail sits higher, so the chips fit under it
  const intro = fade(f, 0, 30)
  const motor = beat(f, 1)
  const chain = beat(f, 2)
  const watch = beat(f, 3)
  const loop = beat(f, 4)
  // the cart drifts a little way along while the caption talks about push → speed → position
  const x = 0.35 * fade(f, 2 * BEAT + 20, 2 * BEAT + 110)
  const chainOut = 1 - fade(f, 3 * BEAT, 3 * BEAT + 24)
  const c = px(x)
  const CH = [
    { x: 150, label: '힘' },
    { x: 350, label: '속도' },
    { x: 550, label: '위치' },
  ]
  const LOOP = [
    { x: 160, label: '측정' },
    { x: 350, label: '결정' },
    { x: 540, label: '출력' },
  ]
  const CY = 256 // the chips' top
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Rail y={RY} opacity={intro} />
        <Flag x={px(1)} y={RY} opacity={intro} />
        <Cart cx={c} y={RY} opacity={intro} lit={motor * (1 - chain)} />
        <g opacity={motor}>
          <Push cx={c} y={RY} force={0.22} color={ANIM.accent} drawn={motor} />
          <Label x={c + 110} y={RY - 56} text="미는 힘" color={ANIM.accent} opacity={1 - chain} />
        </g>
        <g opacity={chain * chainOut}>
          {CH.map((ch, i) => (
            <g key={ch.label}>
              <Chip x={ch.x} y={CY} w={100} h={42} label={ch.label} />
              {i < 2 && <Arrow d={line(ch.x + 106, CY + 21, CH[i + 1].x - 6, CY + 21)} t={fade(f, 2 * BEAT + 30 + i * 30, 2 * BEAT + 60 + i * 30)} color={ANIM.accent} width={2} />}
            </g>
          ))}
        </g>
        <g opacity={watch}>
          <Span x1={c} x2={px(1)} y={RY - 96} opacity={1} />
          <Label x={(c + px(1)) / 2} y={RY - 110} text="남은 거리" color={ANIM.text} />
        </g>
        <g opacity={loop}>
          {LOOP.map((ch, i) => (
            <g key={ch.label}>
              <Chip x={ch.x} y={CY} w={110} h={42} label={ch.label} lit={fade(f, 4 * BEAT + 20 + i * 24, 4 * BEAT + 44 + i * 24)} />
              {i < 2 && <Arrow d={line(ch.x + 116, CY + 21, LOOP[i + 1].x - 6, CY + 21)} t={fade(f, 4 * BEAT + 30 + i * 24, 4 * BEAT + 54 + i * 24)} color={ANIM.accent} width={2} />}
            </g>
          ))}
          <Arrow d={arc(LOOP[2].x + 55, CY - 4, LOOP[0].x + 55, CY - 4, -34)} t={fade(f, 4 * BEAT + 80, 4 * BEAT + 116)} color={ANIM.muted} width={1.8} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '레일 위의 카트를 깃발이 있는 곳까지 보내려 합니다' },
          { from: 1 * BEAT, text: '카트에 달린 motor 가 할 수 있는 일은 미는 것뿐입니다' },
          { from: 2 * BEAT, text: '미는 힘이 속도를 바꾸고, 속도가 위치를 바꿉니다' },
          { from: 3 * BEAT, text: '한 번 밀고 끝낼 수는 없습니다. 어디쯤인지 계속 봐야 하지요' },
          { from: 4 * BEAT, text: '남은 거리를 보고 힘을 정하고, 움직이면 다시 봅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: the harder, the farther ----------

const SWING_BEATS = 5
const SWING_RUN = simulate({ kp: 0.222, seconds: 14 }) // pushes in proportion to the distance left, nothing else

function Swing({ f }: { f: number }) {
  const [x, force] = at(SWING_RUN, f, BEAT)
  const c = px(x)
  const bracket = 1 - fade(f, BEAT, BEAT + 20)
  const marks = beat(f, 4, 30)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Rail />
        <Flag x={px(1)} />
        <g opacity={marks}>
          <path d={line(px(0), RAIL_Y - 100, px(0), RAIL_Y + 8)} stroke={ANIM.border} strokeWidth={1.5} strokeDasharray="4 5" />
          <path d={line(px(2), RAIL_Y - 100, px(2), RAIL_Y + 8)} stroke={ANIM.border} strokeWidth={1.5} strokeDasharray="4 5" />
          <Arrow d={line(px(1) - 8, RAIL_Y - 84, px(0) + 4, RAIL_Y - 84)} t={marks} color={ANIM.muted} width={1.5} />
          <Arrow d={line(px(1) + 8, RAIL_Y - 84, px(2) - 4, RAIL_Y - 84)} t={marks} color={ANIM.muted} width={1.5} />
          <Label x={(px(0) + px(1)) / 2} y={RAIL_Y - 94} text="같은 폭" />
          <Label x={(px(1) + px(2)) / 2} y={RAIL_Y - 94} text="같은 폭" />
        </g>
        <Cart cx={c} />
        <Push cx={c} force={force} color={force > 0 ? ANIM.accent : ANIM.object} />
        <g opacity={beat(f, 0) * bracket}>
          <Span x1={px(0)} x2={px(1)} y={RAIL_Y - 100} />
          <Label x={(px(0) + px(1)) / 2} y={RAIL_Y - 114} text="멀다" color={ANIM.text} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '가장 먼저 떠오르는 방법은 멀수록 세게 미는 것입니다' },
          { from: 1 * BEAT, text: '깃발에 가까워지면 힘이 줄고, 깃발 앞에서는 힘이 없습니다' },
          { from: 2 * BEAT, text: '그런데 그 순간 카트는 이미 달리는 중이라, 힘이 없어도 멈추지 못합니다' },
          { from: 3 * BEAT, text: '지나친 쪽에서는 반대로 밀려 돌아오고, 또 지나칩니다' },
          { from: 4 * BEAT, text: '마찰이 없으면 이 왕복은 끝나지 않습니다' },
          { from: 4 * BEAT + 60, text: '힘을 키워도 오가는 폭은 같습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: braking against the speed ----------

const BRAKE_BEATS = 5
const BRAKE_RUN = simulate({ kp: 0.5, kd: 0.8, seconds: 14 })
const HARD_RUN = simulate({ kp: 0.5, kd: 3.5, seconds: 14 })

function Brake({ f }: { f: number }) {
  // the push splits in two: the pull toward the flag, and the brake against the speed (their difference is the run's total push)
  const split = (r: [number, number, number, number][], start: number, kd: number) => {
    const [x, force] = at(r, f, start)
    const prev = r[Math.max(0, Math.min(r.length - 1, Math.round(f - start) - 1))][0]
    const v = (x - prev) * FPS
    const brake = kd * v
    return { x, pull: force + brake, brake }
  }
  const a = split(BRAKE_RUN, 10, 0.8)
  const b = split(HARD_RUN, 3 * BEAT + 10, 3.5)
  const aOn = 1 - fade(f, 3 * BEAT - 14, 3 * BEAT)
  const bOn = fade(f, 3 * BEAT, 3 * BEAT + 14) * (1 - fade(f, 4 * BEAT - 14, 4 * BEAT))
  const last = fade(f, 4 * BEAT, 4 * BEAT + 24)
  const limit = beat(f, 2, 30) * (1 - fade(f, 3 * BEAT - 14, 3 * BEAT))
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Rail opacity={1 - last * 0.6} />
        <Flag x={px(1)} opacity={1 - last} />
        <g opacity={aOn}>
          <Cart cx={px(a.x)} />
          <Push cx={px(a.x)} force={a.pull} color={ANIM.accent} k={260} />
          <Arrow d={line(px(a.x) - 38, RAIL_Y - 14, px(a.x) - 38 - a.brake * 260, RAIL_Y - 14)} t={a.brake > 0.015 ? 1 : 0} color={ANIM.object} width={Math.min(9, 1.5 + a.brake * 18)} />
        </g>
        <g opacity={bOn}>
          <Cart cx={px(b.x)} />
          <Push cx={px(b.x)} force={b.pull} color={ANIM.accent} k={260} />
          <Arrow d={line(px(b.x) - 38, RAIL_Y - 14, px(b.x) - 38 - b.brake * 260, RAIL_Y - 14)} t={b.brake > 0.015 ? 1 : 0} color={ANIM.object} width={Math.min(9, 1.5 + b.brake * 18)} />
        </g>
        <g opacity={limit}>
          <path d={line(px(2), RAIL_Y - 100, px(2), RAIL_Y + 8)} stroke={ANIM.object} strokeWidth={1.5} strokeDasharray="4 5" />
          <Label x={px(2)} y={RAIL_Y - 108} text="브레이크가 없을 때는 여기까지" color={ANIM.object} />
        </g>
        <g opacity={beat(f, 0) * (1 - fade(f, BEAT, BEAT + 20))}>
          <Label x={px(0) + 80} y={RAIL_Y - 112} text="미는 힘" color={ANIM.accent} />
          <Label x={px(0) - 6} y={RAIL_Y - 112} text="브레이크" color={ANIM.object} />
        </g>
        <g opacity={last}>
          {[
            { x: 230, load: false, label: '빈 카트', brake: 36 },
            { x: 570, load: true, label: '짐 실은 카트', brake: 92 },
          ].map((k) => (
            <g key={k.label}>
              <Cart cx={k.x} />
              {k.load && <rect x={k.x - 20} y={RAIL_Y - 66} width={40} height={24} rx={4} fill={ANIM.object} opacity={0.85} />}
              <Arrow d={line(k.x - 38, RAIL_Y - 14, k.x - 38 - k.brake, RAIL_Y - 14)} t={last} color={ANIM.object} width={1.5 + k.brake / 16} />
              <Label x={k.x} y={RAIL_Y - 88} text={k.label} color={ANIM.text} size={15} />
            </g>
          ))}
        </g>
        <g opacity={bOn}>
          <Label x={px(1)} y={RAIL_Y - 108} text="브레이크가 너무 센 카트" color={ANIM.object} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '이번에는 속도도 봅니다. 빠를수록 반대로 브레이크를 겁니다' },
          { from: 1 * BEAT, text: '깃발에 다가갈수록 브레이크가 먼저 속도를 줄여 줍니다' },
          { from: 2 * BEAT, text: '브레이크가 없던 때는 여기까지 갔지만 이제는 조금만 지나치고 멈춥니다' },
          { from: 3 * BEAT, text: '브레이크가 너무 세면 지나치지는 않지만 아주 느리게 다가갑니다' },
          { from: 4 * BEAT, text: '카트에 짐을 실으면 알맞은 브레이크 세기도 달라집니다' },
        ]}
      />
    </>
  )
}

// ---------- the tilted rail, shared by chapters 4 and 5 ----------

const TILT = { x: 90, y: 290, deg: 9 }
const tu = (x: number) => 70 + 400 * x // position along the tilted rail; the flag is at 1

/** where a point at u along the tilted rail and v above it lands on screen */
const pos = (u: number, v: number): [number, number] => {
  const d = (TILT.deg * Math.PI) / 180
  return [TILT.x + u * Math.cos(d) + v * Math.sin(d), TILT.y - u * Math.sin(d) - v * Math.cos(d)]
}

/** everything drawn in the rail's own frame: u runs up the slope, y is up from the rail */
function Slope({ children, opacity = 1 }: { children: ReactElement | ReactElement[]; opacity?: number }) {
  return (
    <g opacity={opacity} transform={`translate(${TILT.x} ${TILT.y}) rotate(${-TILT.deg})`}>
      <line x1={0} y1={0} x2={700} y2={0} stroke={ANIM.border} strokeWidth={3} strokeLinecap="round" />
      {children}
    </g>
  )
}

/** a push along the slope from the cart at u; `up` is positive up the slope */
function SlopePush({ u, up, color, k = 250, y = -25, drawn = 1 }: { u: number; up: number; color: string; k?: number; y?: number; drawn?: number }) {
  const len = Math.min(150, Math.abs(up) * k)
  if (len < 4) return null
  const dir = up > 0 ? 1 : -1
  const x1 = u + dir * 38
  return <Arrow d={line(x1, y, x1 + dir * len, y)} t={drawn} color={color} width={Math.min(9, 1.5 + len / 14)} />
}

// ---------- chapter 4: the tilted rail ----------

const TILT_BEATS = 6
const PULL = 0.25 // how hard the slope pulls the cart back
const TILT_RUN = simulate({ kp: 0.5, kd: 1, g: PULL, ki: 0.15, kiFrom: 10, seconds: 20 })

function Tilted({ f }: { f: number }) {
  const [x, force, pile] = at(TILT_RUN, f, 60)
  const u = tu(x)
  const gaugeIn = beat(f, 3)
  const stopped = beat(f, 2, 30) * (1 - fade(f, 3 * BEAT, 3 * BEAT + 20))
  const GAUGE = { x: 690, y: 56, w: 26, h: 96 }
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Slope opacity={fade(f, 0, 24)}>
          <g>
            <line x1={tu(1)} y1={0} x2={tu(1)} y2={-62} stroke={ANIM.muted} strokeWidth={2.5} strokeLinecap="round" />
            <path d={`M ${tu(1)} -62 L ${tu(1) + 30} -51 L ${tu(1)} -40 Z`} fill={ANIM.accent} />
          </g>
          <g>
            <rect x={u - 32} y={-42} width={64} height={34} rx={6} fill={ANIM.card} stroke={stopped > 0 ? ANIM.accent : ANIM.muted} strokeWidth={1.5 + stopped} />
            <circle cx={u - 16} cy={-6} r={6} fill={ANIM.muted} />
            <circle cx={u + 16} cy={-6} r={6} fill={ANIM.muted} />
          </g>
          <SlopePush u={u} up={force} color={ANIM.accent} y={-25} />
          <SlopePush u={u} up={-PULL} color={ANIM.object} y={-14} />
        </Slope>
        <g opacity={gaugeIn}>
          <rect x={GAUGE.x} y={GAUGE.y} width={GAUGE.w} height={GAUGE.h} rx={5} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          <rect x={GAUGE.x} y={GAUGE.y + GAUGE.h * (1 - Math.min(1, pile / 0.3))} width={GAUGE.w} height={GAUGE.h * Math.min(1, pile / 0.3)} rx={5} fill={ANIM.accent} opacity={0.85} />
          <Label x={GAUGE.x + GAUGE.w / 2} y={GAUGE.y - 10} text="쌓인 힘" color={ANIM.accent} />
        </g>
        <g opacity={beat(f, 0) * (1 - fade(f, BEAT + 30, BEAT + 50))}>
          <Label x={pos(tu(0), 0)[0] + 16} y={pos(tu(0), 0)[1] - 84} text="끌어당기는 힘" color={ANIM.object} />
        </g>
        <g opacity={stopped}>
          <Label x={pos(tu(0.5), 0)[0]} y={pos(tu(0.5), 0)[1] - 90} text="서로 같은 힘" color={ANIM.text} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '이번에는 레일이 기울어, 카트를 늘 아래로 끌어당깁니다' },
          { from: 1 * BEAT, text: '같은 방법으로 보내 보면 깃발까지 가지 못하고 중간에서 멈춥니다' },
          { from: 2 * BEAT, text: '멈춘 자리에서는 미는 힘이 끌어당기는 힘과 딱 맞아 더 움직이지 않습니다' },
          { from: 3 * BEAT, text: '남은 거리가 있어도 더 밀지 않으니, 남은 거리를 계속 쌓아 힘에 더합니다' },
          { from: 4 * BEAT, text: '쌓인 힘이 커지며 카트를 깃발까지 밀어 올립니다' },
          { from: 5 * BEAT, text: '도착한 뒤에는 끌어당기는 힘을 대신 버팁니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: how often to look, and pushing in advance ----------

const LOOK_BEATS = 6
const OFTEN_RUN = simulate({ kp: 0.5, kd: 1.2, seconds: 14 })
const RARE_RUN = simulate({ kp: 0.5, kd: 1.2, dtc: 1.8, seconds: 14 })
const FF_RUN = simulate({ kp: 0.5, kd: 1, g: PULL, ff: PULL, seconds: 14 })
/** the goal slides to the flag over 8 seconds, speeding up and slowing down gently (s-curve) */
const S_T = 8
const slide = (t: number) => {
  const s = Math.min(1, t / S_T)
  return 10 * s ** 3 - 15 * s ** 4 + 6 * s ** 5
}
const slideAccel = (t: number) => {
  const s = Math.min(1, t / S_T)
  return (60 * s - 180 * s ** 2 + 120 * s ** 3) / (S_T * S_T)
}
const SLIDE_RUN = simulate({ kp: 0.5, kd: 1, g: PULL, ff: PULL, target: slide, accel: slideAccel, seconds: 12 })

function Look({ f }: { f: number }) {
  const lane = { top: 150, low: 262 }
  const often = at(OFTEN_RUN, f, 10)
  const rare = at(RARE_RUN, f, BEAT)
  const flat = 1 - fade(f, 3 * BEAT - 20, 3 * BEAT)
  const lowIn = beat(f, 1)
  const tilt = fade(f, 3 * BEAT, 3 * BEAT + 24)
  const ffRun = at(FF_RUN, f, 3 * BEAT + 10)
  const bars = beat(f, 4)
  const cartOut = 1 - fade(f, 5 * BEAT - 14, 5 * BEAT)
  const slideIn = fade(f, 5 * BEAT, 5 * BEAT + 14)
  const slideRun = at(SLIDE_RUN, f, 5 * BEAT + 30)
  const u1 = tu(ffRun[0])
  const u2 = tu(slideRun[0])
  const goalU = tu(slideRun[3])
  const feedback = ffRun[1] - PULL // what the error and the speed still ask for, beyond the push added in advance
  const BAR = { x: 300, w: 300 }
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={flat}>
          <Rail y={lane.top} />
          <Flag x={px(1)} y={lane.top} h={50} />
          <Cart cx={px(often[0])} y={lane.top} w={52} h={28} />
          <Push cx={px(often[0])} y={lane.top + 6} force={often[1]} color={often[1] > 0 ? ANIM.accent : ANIM.object} k={200} w={52} />
          <Label x={50} y={lane.top - 66} text="아주 자주 확인" color={ANIM.text} anchor="start" />
          <g opacity={lowIn}>
            <Rail y={lane.low} />
            <Flag x={px(1)} y={lane.low} h={50} />
            <Cart cx={px(rare[0])} y={lane.low} w={52} h={28} />
            <Push cx={px(rare[0])} y={lane.low + 6} force={rare[1]} color={rare[1] > 0 ? ANIM.accent : ANIM.object} k={200} w={52} />
            <Label x={50} y={lane.low - 66} text="가끔만 확인" color={ANIM.text} anchor="start" />
          </g>
        </g>
        <g opacity={tilt}>
          <Slope>
            <g>
              <line x1={tu(1)} y1={0} x2={tu(1)} y2={-62} stroke={ANIM.muted} strokeWidth={2.5} strokeLinecap="round" />
              <path d={`M ${tu(1)} -62 L ${tu(1) + 30} -51 L ${tu(1)} -40 Z`} fill={ANIM.accent} />
            </g>
            <g opacity={cartOut}>
              <rect x={u1 - 32} y={-42} width={64} height={34} rx={6} fill={ANIM.card} stroke={ANIM.muted} strokeWidth={1.5} />
              <circle cx={u1 - 16} cy={-6} r={6} fill={ANIM.muted} />
              <circle cx={u1 + 16} cy={-6} r={6} fill={ANIM.muted} />
              <SlopePush u={u1} up={PULL} color={ANIM.accent} y={-25} drawn={beat(f, 3, 40)} />
              <SlopePush u={u1} up={-PULL} color={ANIM.object} y={-14} />
            </g>
            <g opacity={slideIn}>
              <rect x={u2 - 32} y={-42} width={64} height={34} rx={6} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={2} />
              <circle cx={u2 - 16} cy={-6} r={6} fill={ANIM.muted} />
              <circle cx={u2 + 16} cy={-6} r={6} fill={ANIM.muted} />
              <circle cx={goalU} cy={-78} r={9} fill="none" stroke={ANIM.accent} strokeWidth={2} strokeDasharray="3 3" />
              <line x1={goalU} y1={-69} x2={goalU} y2={-46} stroke={ANIM.accent} strokeWidth={1.5} strokeDasharray="3 3" />
            </g>
          </Slope>
          <g opacity={bars * cartOut}>
            <Label x={BAR.x - 12} y={92} text="미리 얹은 힘" color={ANIM.accent} anchor="end" />
            <rect x={BAR.x} y={78} width={BAR.w * (PULL / 0.5)} height={18} rx={4} fill={ANIM.accent} opacity={0.85} />
            <Label x={BAR.x - 12} y={128} text="오차로 고치는 힘" color={ANIM.text} anchor="end" />
            <rect x={BAR.x} y={114} width={Math.max(2, Math.abs(feedback) * (BAR.w / 0.5))} height={18} rx={4} fill={ANIM.text} opacity={0.85} />
          </g>
          <g opacity={slideIn}>
            <Label x={pos(goalU, 78)[0]} y={pos(goalU, 78)[1] - 18} text="움직이는 목표" color={ANIM.accent} />
          </g>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '위쪽 카트는 위치를 아주 자주 확인하며 브레이크를 겁니다' },
          { from: 1 * BEAT, text: '아래쪽 카트는 가끔만 확인하는데, 확인 사이에 브레이크가 그대로 유지됩니다' },
          { from: 2 * BEAT, text: '그러면 멈춘 카트를 도로 밀어 흔들림이 커집니다' },
          { from: 2 * BEAT + 60, text: '그래서 관절 제어는 아주 자주 계산합니다' },
          { from: 3 * BEAT, text: '기울어진 레일이 끌어당기는 힘을 미리 안다면, 처음부터 그만큼을 얹어서 밉니다' },
          { from: 4 * BEAT, text: '미리 얹은 힘이 끌어당김을 지워서, 오차를 고치는 힘은 조금만 필요합니다' },
          { from: 5 * BEAT, text: '목표도 한 번에 옮기지 않고 부드럽게 옮기면, 카트가 목표를 바짝 따라갑니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 6: names, and the robot arm ----------

const NAME_BEATS = 7

function Names({ f }: { f: number }) {
  const COLS = [
    { x: 60, key: 'P', what: '남은 거리에 맞춰 밉니다' },
    { x: 290, key: 'D', what: '속도에 맞서 브레이크를 겁니다' },
    { x: 520, key: 'I', what: '쌓인 남은 거리로 더 밉니다' },
  ]
  const lit = (i: number) => (f >= i * BEAT ? fade(f, i * BEAT, i * BEAT + 24) : 0)
  const names = 1 - fade(f, 4 * BEAT - 14, 4 * BEAT)
  const sum = fade(f, 3 * BEAT + 20, 3 * BEAT + 60)
  const robot = fade(f, 4 * BEAT, 4 * BEAT + 24) * (1 - fade(f, 5 * BEAT - 14, 5 * BEAT))
  const layers = fade(f, 5 * BEAT, 5 * BEAT + 24)
  const JOINTS = [
    { x: 250, y: 236 },
    { x: 390, y: 150 },
    { x: 540, y: 112 },
  ]
  const scan = Math.floor(((f - 5 * BEAT) / 3) % 30)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={names}>
          {COLS.map((c, i) => (
            <g key={c.key} opacity={Math.max(lit(i), i < 3 ? (f >= 3 * BEAT ? 1 : 0) : 0)}>
              <Chip x={c.x} y={84} w={220} h={64} label={c.key} size={30} lit={f < 3 * BEAT ? lit(i) : 1} />
              <Label x={c.x + 110} y={174} text={c.what} color={ANIM.text} size={15} />
              <Arrow d={line(c.x + 110, 184, 400 + (i - 1) * 90, 228)} t={sum} color={ANIM.accent} width={2} />
            </g>
          ))}
          <g opacity={sum}>
            <Chip x={300} y={232} w={200} h={42} label="미는 힘" lit={1} />
            <Label x={400} y={296} text="셋을 더한 것이 PID" color={ANIM.accent} size={15} />
          </g>
        </g>
        <g opacity={robot}>
          <path d={`M ${JOINTS[0].x} ${JOINTS[0].y} L ${JOINTS[1].x} ${JOINTS[1].y} L ${JOINTS[2].x} ${JOINTS[2].y}`} stroke={ANIM.muted} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <rect x={JOINTS[0].x - 60} y={JOINTS[0].y + 14} width={120} height={12} rx={4} fill={ANIM.border} />
          {JOINTS.map((j, i) => (
            <g key={i}>
              <circle cx={j.x} cy={j.y} r={12} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={2.5} />
              <Chip x={i === 0 ? j.x - 84 : j.x + 22} y={i === 0 ? j.y - 40 : j.y + 8} w={60} h={30} label="PID" size={15} lit={fade(f, 4 * BEAT + 30 + i * 18, 4 * BEAT + 54 + i * 18)} opacity={fade(f, 4 * BEAT + 30 + i * 18, 4 * BEAT + 54 + i * 18)} />
            </g>
          ))}
          <Label x={400} y={300} text="관절마다 목표 각도를 따라갑니다" color={ANIM.muted} opacity={fade(f, 4 * BEAT + 70, 4 * BEAT + 100)} />
        </g>
        <g opacity={layers}>
          <Label x={50} y={104} text="학습한 모델" color={ANIM.accent} size={15} anchor="start" />
          <Label x={50} y={226} text="PID" color={ANIM.text} size={15} anchor="start" />
          {[200, 470, 740].map((x, i) => (
            <g key={x} opacity={fade(f, 5 * BEAT + 20 + i * 20, 5 * BEAT + 40 + i * 20)}>
              <circle cx={x - 40} cy={100} r={7} fill={ANIM.accent} />
              <Arrow d={line(x - 40, 112, x - 40, 176)} t={fade(f, 5 * BEAT + 34 + i * 20, 5 * BEAT + 60 + i * 20)} color={ANIM.accent} width={1.8} />
            </g>
          ))}
          <Label x={470} y={140} text="목표 각도" color={ANIM.accent} opacity={fade(f, 5 * BEAT + 60, 5 * BEAT + 84)} />
          {Array.from({ length: 30 }, (_, i) => (
            <line key={i} x1={130 + i * 21} y1={190} x2={130 + i * 21} y2={236} stroke={i === scan ? ANIM.text : ANIM.border} strokeWidth={i === scan ? 3 : 2} strokeLinecap="round" />
          ))}
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '남은 거리에 맞춰 미는 힘을 P 라고 부릅니다' },
          { from: 1 * BEAT, text: '속도에 맞서 브레이크를 거는 힘은 D 입니다' },
          { from: 2 * BEAT, text: '남은 거리를 쌓아 더하는 힘은 I 입니다' },
          { from: 3 * BEAT, text: '셋을 더한 방법이 PID 입니다' },
          { from: 3 * BEAT + 60, text: '재서 다시 고치는 구조가 feedback 입니다' },
          { from: 4 * BEAT, text: '로봇 팔은 관절마다 이 계산으로 목표 각도를 따라갑니다' },
          { from: 5 * BEAT, text: '학습한 모델은 가끔 목표 각도를 냅니다' },
          { from: 6 * BEAT, text: '그 사이를 PID 가 아주 자주 계산해 채웁니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '목표 위치 이동', beats: GOAL_BEATS, Scene: Goal },
  { title: '멀수록 세게', beats: SWING_BEATS, Scene: Swing },
  { title: '속도에 맞선 브레이크', beats: BRAKE_BEATS, Scene: Brake },
  { title: '기울어진 레일', beats: TILT_BEATS, Scene: Tilted },
  { title: '확인 주기와 선행 보정', beats: LOOK_BEATS, Scene: Look },
  { title: '이름과 로봇', beats: NAME_BEATS, Scene: Names },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function PidControlIntro() {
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
  component: PidControlIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: FPS,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
