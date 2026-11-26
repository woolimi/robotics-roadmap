import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole Vectors & Matrices lesson told without a single number or formula, using the lesson's own example, a LiDAR
// that reports an obstacle "this far ahead, this far to the left" while it is mounted turned away from the robot's front:
// two lengths written together as one bundle → measuring how far an arrow points along a direction (its shadow) →
// the turned LiDAR and a rule that is fixed by where the two axis arrows land → doing two changes in a row (order matters)
// and undoing one → a change that squashes the plane onto a line cannot be undone, as with a fully stretched arm → the
// names. One beat is one caption; nothing moves that the caption does not talk about. The captions use the lessons'
// voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

/** an SVG circular arc between two points on the same circle; sweep 1 turns clockwise on screen, 0 counterclockwise */
const turn = (r: number, x1: number, y1: number, x2: number, y2: number, sweep: 0 | 1) => `M ${x1} ${y1} A ${r} ${r} 0 0 ${sweep} ${x2} ${y2}`

const Robot = ({ x, y, opacity = 1 }: { x: number; y: number; opacity?: number }) => (
  <polygon points={`${x},${y - 14} ${x - 11},${y + 10} ${x + 11},${y + 10}`} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={2} opacity={opacity} />
)

const Obstacle = ({ x, y, opacity = 1, ghost = false }: { x: number; y: number; opacity?: number; ghost?: boolean }) => (
  <rect
    x={x - 9}
    y={y - 9}
    width={18}
    height={18}
    rx={2}
    fill={ghost ? 'none' : ANIM.object}
    stroke={ghost ? ANIM.object : 'none'}
    strokeDasharray={ghost ? '4 3' : undefined}
    opacity={opacity}
  />
)

const Dot = ({ x, y, r = 6, fill = ANIM.card, stroke = ANIM.muted, opacity = 1 }: { x: number; y: number; r?: number; fill?: string; stroke?: string; opacity?: number }) => (
  <circle cx={x} cy={y} r={r} fill={fill} stroke={stroke} strokeWidth={2} opacity={opacity} />
)

const Label = ({ x, y, text, color = ANIM.muted, size = 14, anchor = 'start', opacity = 1 }: { x: number; y: number; text: string; color?: string; size?: number; anchor?: 'start' | 'middle' | 'end'; opacity?: number }) => (
  <text x={x} y={y} fill={color} fontSize={size} textAnchor={anchor} opacity={opacity}>
    {text}
  </text>
)

/** two bars: how far ahead and how far to the left */
function Bars({ x, y, front, left, tint = ANIM.accent, opacity = 1 }: { x: number; y: number; front: number; left: number; tint?: string; opacity?: number }) {
  const rows = [
    ['앞', front],
    ['왼쪽', left],
  ] as const
  return (
    <g opacity={opacity}>
      {rows.map(([label, len], i) => (
        <g key={label}>
          <text x={x} y={y + i * 30 + 12} fill={ANIM.muted} fontSize={14}>
            {label}
          </text>
          <rect x={x + 50} y={y + i * 30} width={len} height={14} rx={4} fill={tint} />
        </g>
      ))}
    </g>
  )
}

const Card = ({ x, y, w, h, opacity = 1, stroke = ANIM.border }: { x: number; y: number; w: number; h: number; opacity?: number; stroke?: string }) => (
  <rect x={x} y={y} width={w} height={h} rx={10} fill={ANIM.card} stroke={stroke} strokeWidth={1.5} opacity={opacity} />
)

// ---------- chapter 1: two lengths written as one bundle ----------

const INPUT_BEATS = 5

function Input({ f }: { f: number }) {
  const R = { x: 250, y: 255 }
  const S = 65
  const obs = { x: R.x - S, y: R.y - 2 * S }
  const scene = fade(f, 0, 30)
  const leg1 = fade(f, BEAT + 10, BEAT + 55)
  const leg2 = fade(f, BEAT + 55, BEAT + 95)
  const legs = beat(f, 1)
  const card1 = beat(f, 2, 30)
  const card2 = beat(f, 3, 30)
  const ghost = beat(f, 3, 30)
  const stretch = beat(f, 4, 40)
  const showLegs = (1 - beat(f, 4)) * legs
  const swapped = (1 - beat(f, 4)) * card2
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Robot x={R.x} y={R.y} opacity={scene} />
        <Label x={R.x} y={R.y + 32} text="로봇" anchor="middle" opacity={scene} />
        <Obstacle x={obs.x} y={obs.y} opacity={scene} />
        <Label x={obs.x + 14} y={obs.y + 4} text="장애물" color={ANIM.object} opacity={scene * (1 - stretch)} />
        <g opacity={showLegs}>
          <Arrow d={line(R.x, R.y - 16, R.x, obs.y + 2)} t={leg1} color={ANIM.accent} />
          <Arrow d={line(R.x - 2, obs.y, obs.x + 14, obs.y)} t={leg2} color={ANIM.accent} />
          <Label x={R.x + 10} y={(R.y + obs.y) / 2} text="앞으로" color={ANIM.accent} />
          <Label x={(R.x + obs.x) / 2 + 6} y={obs.y + 24} text="왼쪽으로" anchor="middle" color={ANIM.accent} />
        </g>
        <g opacity={card1}>
          <Card x={530} y={60} w={220} h={100} />
          <Label x={545} y={84} text="LiDAR 가 알려 준 두 길이" size={13} />
          <Bars x={545} y={98} front={120} left={60} />
        </g>
        <g opacity={swapped}>
          <Card x={530} y={180} w={220} h={100} stroke={ANIM.object} />
          <Label x={545} y={204} text="순서를 바꾸면" size={13} color={ANIM.object} />
          <Bars x={545} y={218} front={60} left={120} tint={ANIM.object} />
        </g>
        <g opacity={ghost * (1 - beat(f, 4))}>
          <Obstacle x={R.x - 2 * S} y={R.y - S} ghost />
          <Label x={R.x - 2 * S} y={R.y - S + 30} text="다른 자리" anchor="middle" size={13} color={ANIM.object} />
        </g>
        <g opacity={stretch}>
          <Arrow d={line(R.x, R.y - 16, obs.x + 6, obs.y + 12)} t={stretch} color={ANIM.accent} />
          <Arrow d={line(obs.x - 4, obs.y - 14, R.x - 98, R.y - 196)} t={stretch} color={ANIM.muted} width={2} />
          <Label x={R.x - 84} y={R.y - 190} text="같은 방향, 더 긴 화살표" size={13} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇 앞에 장애물이 있고, 거리 센서인 LiDAR 가 장애물 위치를 읽습니다' },
          { from: 1 * BEAT, text: "LiDAR 의 답은 '앞으로 이만큼, 왼쪽으로 이만큼' 입니다" },
          { from: 2 * BEAT, text: '이 두 길이를 순서대로 묶으면 위치를 하나로 말할 수 있습니다' },
          { from: 3 * BEAT, text: '순서가 바뀌면 다른 자리가 되니, 어느 쪽이 먼저인지도 정해 둡니다' },
          { from: 4 * BEAT, text: '묶음에 같은 수를 곱하면 방향은 그대로이고 길이만 늘어납니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: the shadow of an arrow on a direction ----------

const MEASURE_BEATS = 5

function Measure({ f }: { f: number }) {
  const O = { x: 400, y: 235 }
  const S = 65
  const A = { x: O.x - S, y: O.y - 2 * S }
  const B = { x: O.x + 150, y: O.y - 30 }
  const C = { x: O.x + 40, y: O.y + 60 }
  const first = fade(f, 0, 30)
  const axis = beat(f, 1, 30)
  const shadowA = fade(f, BEAT + 40, BEAT + 80)
  const bIn = beat(f, 2, 30)
  const bOut = beat(f, 3, 20)
  const cIn = beat(f, 3, 30)
  const cOut = beat(f, 4, 20)
  const side = beat(f, 4, 30)
  const dash = { stroke: ANIM.muted, strokeWidth: 1.5, strokeDasharray: '4 4' }
  const thick = { strokeWidth: 7, strokeLinecap: 'round' as const }
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={axis}>
          <line x1={O.x} y1={300} x2={O.x} y2={70} stroke={ANIM.border} strokeWidth={2} />
          <Label x={O.x + 10} y={80} text="앞 방향" />
        </g>
        <g opacity={side}>
          <line x1={560} y1={O.y} x2={240} y2={O.y} stroke={ANIM.border} strokeWidth={2} />
          <Label x={244} y={O.y - 10} text="왼쪽 방향" />
        </g>
        <Robot x={O.x} y={O.y} opacity={first} />
        <Obstacle x={A.x} y={A.y} opacity={first} />
        <Arrow d={line(O.x - 3, O.y - 14, A.x + 5, A.y + 11)} t={first} color={ANIM.accent} />
        <g opacity={axis}>
          <line x1={A.x} y1={A.y} x2={O.x} y2={A.y} {...dash} />
          <line x1={O.x} y1={O.y} x2={O.x} y2={O.y + (A.y - O.y) * shadowA} stroke={ANIM.accent} opacity={0.85} {...thick} />
          <Label x={O.x + 12} y={(O.y + A.y) / 2 + 5} text="긴 그림자" color={ANIM.accent} />
        </g>
        <g opacity={bIn * (1 - bOut)}>
          <Arrow d={line(O.x + 14, O.y - 3, B.x - 4, B.y + 1)} t={bIn} color={ANIM.muted} />
          <line x1={B.x} y1={B.y} x2={O.x} y2={B.y} {...dash} />
          <line x1={O.x} y1={O.y} x2={O.x} y2={B.y} stroke={ANIM.muted} {...thick} />
          <Label x={B.x} y={B.y - 12} text="옆을 향함" anchor="middle" />
          <Label x={O.x - 12} y={B.y - 8} text="짧은 그림자" anchor="end" />
        </g>
        <g opacity={cIn * (1 - cOut)}>
          <Arrow d={line(O.x + 4, O.y + 14, C.x - 2, C.y - 4)} t={cIn} color={ANIM.object} />
          <line x1={C.x} y1={C.y} x2={O.x} y2={C.y} {...dash} />
          <line x1={O.x} y1={O.y} x2={O.x} y2={C.y} stroke={ANIM.object} opacity={0.85} {...thick} />
          <Label x={O.x - 14} y={O.y + 38} text="반대편 그림자" color={ANIM.object} anchor="end" />
        </g>
        <g opacity={side}>
          <line x1={A.x} y1={A.y} x2={A.x} y2={O.y} {...dash} />
          <line x1={O.x} y1={O.y} x2={O.x + (A.x - O.x) * side} y2={O.y} stroke={ANIM.accent} opacity={0.85} {...thick} />
          <Label x={(O.x + A.x) / 2} y={O.y + 26} text="그림자" color={ANIM.accent} anchor="middle" />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '이번에는 장애물이 로봇의 앞쪽으로 얼마나 향하는지 재 봅시다' },
          { from: 1 * BEAT, text: '앞 방향 선 위로 수직으로 빛을 비추면 화살표의 그림자가 생깁니다' },
          { from: 2 * BEAT, text: '앞쪽을 많이 향할수록 그림자가 길고, 옆을 향하면 짧습니다' },
          { from: 3 * BEAT, text: '뒤쪽을 향하면 그림자가 반대편에 생깁니다' },
          { from: 4 * BEAT, text: '왼쪽 방향 선에도 비추면 두 그림자가 장애물의 두 길이가 됩니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: the turned LiDAR ----------

const TURN_BEATS = 6

function Turned({ f }: { f: number }) {
  const O = { x: 330, y: 245 }
  const U = 70 // one axis arrow
  // robot axes: forward is up on screen, left is left. The LiDAR is turned 30° counterclockwise: its axes are those rotated
  const robotF = { x: O.x, y: O.y - U }
  const robotL = { x: O.x - U, y: O.y }
  const lidarF = { x: O.x - 0.5 * U, y: O.y - 0.866 * U }
  const lidarL = { x: O.x - 0.866 * U, y: O.y + 0.5 * U }
  const P = { x: O.x - 1.866 * U, y: O.y - 1.232 * U } // the obstacle: 1.866 to the left, 1.232 ahead in robot axes
  const axesIn = fade(f, 0, 40)
  const lidarIn = fade(f, 30, 70)
  const obsIn = beat(f, 1, 30)
  const card1 = beat(f, 1, 30)
  const card2 = beat(f, 2, 30)
  const dist = beat(f, 3, 40)
  const cardsOut = 1 - beat(f, 4)
  const arcs = fade(f, 4 * BEAT + 10, 4 * BEAT + 60)
  const robotAxesOut = 1 - beat(f, 5)
  const l1 = fade(f, 5 * BEAT, 5 * BEAT + 30)
  const l2 = fade(f, 5 * BEAT + 30, 5 * BEAT + 60)
  const l3 = fade(f, 5 * BEAT + 60, 5 * BEAT + 90)
  const mid = { x: O.x - U * 0.5 * 2, y: O.y - U * 0.866 * 2 }
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={robotAxesOut * axesIn}>
          <Arrow d={line(O.x, O.y - 8, robotF.x, robotF.y)} t={1} color={ANIM.muted} width={2} />
          <Arrow d={line(O.x - 8, O.y, robotL.x, robotL.y)} t={1} color={ANIM.muted} width={2} />
          <Label x={robotF.x + 8} y={robotF.y + 4} text="로봇 앞" />
          <Label x={robotL.x - 8} y={robotL.y - 8} text="로봇 왼쪽" anchor="end" />
        </g>
        <g opacity={lidarIn * (1 - 0.7 * beat(f, 5))}>
          <Arrow d={line(O.x - 3, O.y - 8, lidarF.x, lidarF.y)} t={lidarIn} color={ANIM.accent} width={3} />
          <Arrow d={line(O.x - 8, O.y + 2, lidarL.x, lidarL.y)} t={lidarIn} color={ANIM.accent} width={3} />
          <Label x={lidarF.x - 12} y={lidarF.y - 6} text="LiDAR 앞" color={ANIM.accent} anchor="end" />
          <Label x={lidarL.x - 6} y={lidarL.y + 18} text="LiDAR 왼쪽" color={ANIM.accent} anchor="end" />
        </g>
        <Dot x={O.x} y={O.y} r={8} />
        <g opacity={obsIn}>
          <Obstacle x={P.x} y={P.y} />
          <Label x={P.x} y={P.y - 20} text="장애물" color={ANIM.object} anchor="middle" />
        </g>
        <g opacity={dist * cardsOut}>
          <Arrow d={line(O.x - 8, O.y - 8, P.x + 10, P.y + 7)} t={dist} color={ANIM.object} width={2} />
        </g>
        <g opacity={card1 * cardsOut}>
          <Card x={530} y={60} w={220} h={100} />
          <Label x={545} y={84} text="LiDAR 로 잰 두 길이" size={13} />
          <Bars x={545} y={98} front={120} left={60} />
        </g>
        <g opacity={card2 * cardsOut}>
          <Card x={530} y={180} w={220} h={100} stroke={ANIM.object} />
          <Label x={545} y={204} text="로봇 기준 두 길이" size={13} color={ANIM.object} />
          <Bars x={545} y={218} front={74} left={112} tint={ANIM.object} />
        </g>
        <g opacity={dist * cardsOut}>
          <Label x={(O.x + P.x) / 2 + 34} y={(O.y + P.y) / 2 + 24} text="거리는 그대로" size={13} color={ANIM.object} anchor="middle" />
        </g>
        <g opacity={arcs * robotAxesOut}>
          <Arrow d={arc(robotF.x - 4, robotF.y + 2, lidarF.x + 4, lidarF.y + 2, -14)} t={arcs} color={ANIM.text} width={1.5} />
          <Arrow d={arc(robotL.x + 2, robotL.y + 4, lidarL.x + 6, lidarL.y - 2, 14)} t={arcs} color={ANIM.text} width={1.5} />
          <Label x={O.x + 90} y={O.y - 38} text="도착한 자리" size={13} color={ANIM.text} />
          <Arrow d={line(O.x + 86, O.y - 42, robotF.x + 6, robotF.y + 18)} t={arcs} color={ANIM.text} width={1} head={false} />
        </g>
        <g>
          <Arrow d={line(O.x - 4, O.y - 8, lidarF.x - 1, lidarF.y)} t={l1} color={ANIM.accent} width={3} />
          <Arrow d={line(lidarF.x, lidarF.y, mid.x, mid.y)} t={l2} color={ANIM.accent} width={3} />
          <Arrow d={line(mid.x, mid.y, P.x + 8, P.y + 5)} t={l3} color={ANIM.accent} width={3} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '그런데 LiDAR 는 로봇 정면에서 왼쪽으로 돌아간 채 달려 있습니다' },
          { from: 1 * BEAT, text: '화면의 두 길이는 LiDAR 의 앞쪽과 왼쪽 방향으로 잰 값입니다' },
          { from: 2 * BEAT, text: '같은 장애물을 로봇의 앞과 왼쪽으로 재면 두 길이가 달라집니다' },
          { from: 3 * BEAT, text: '길이가 달라져도 장애물까지의 거리는 그대로입니다' },
          { from: 4 * BEAT, text: '바꾸는 규칙은 축 화살표 둘이 어디에 도착하는지만 알면 정해집니다' },
          { from: 5 * BEAT, text: '돌아간 첫 화살표 두 번과 둘째 화살표 한 번을 이은 점이 장애물입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: two changes in a row, and undoing one ----------

const ORDER_BEATS = 6

function Order({ f }: { f: number }) {
  const L = { x: 190, y: 240 }
  const Rr = { x: 590, y: 240 }
  const U = 40
  const at = (o: { x: number; y: number }, x: number, y: number) => ({ x: o.x + x * U, y: o.y - y * U })
  const p0L = at(L, 2, 1)
  const p1L = at(L, -1, 2)
  const p2L = at(L, -2, 2)
  const p0R = at(Rr, 2, 1)
  const p1R = at(Rr, 4, 1)
  const p2R = at(Rr, -1, 4)
  const leftIn = fade(f, 0, 30)
  const rotL = fade(f, 20, 80)
  const stretchL = fade(f, BEAT + 10, BEAT + 60)
  const rightIn = beat(f, 2, 30)
  const stretchR = fade(f, 2 * BEAT + 40, 2 * BEAT + 90)
  const rotR = fade(f, 3 * BEAT + 10, 3 * BEAT + 80)
  const compare = beat(f, 4, 30)
  const panelsOut = 1 - beat(f, 5)
  const undoIn = beat(f, 5)
  // the undo scene: the obstacle read in robot axes is turned back to its LiDAR reading
  const O = { x: 400, y: 240 }
  const V = 60
  const P = { x: O.x - 1.866 * V, y: O.y - 1.232 * V }
  const Q = { x: O.x - 1 * V, y: O.y - 2 * V }
  const r = Math.hypot(P.x - O.x, P.y - O.y)
  const back = fade(f, 5 * BEAT + 10, 5 * BEAT + 80)
  const ring = fade(f, 5 * BEAT + 80, 5 * BEAT + 110)
  const axisLine = { stroke: ANIM.border, strokeWidth: 1.5 }
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={panelsOut}>
          <line x1={400} y1={60} x2={400} y2={300} {...axisLine} strokeDasharray="3 5" />
          <g opacity={leftIn}>
            <line x1={L.x - 130} y1={L.y} x2={L.x + 130} y2={L.y} {...axisLine} />
            <line x1={L.x} y1={L.y + 30} x2={L.x} y2={L.y - 170} {...axisLine} />
            <Label x={L.x} y={58} text="돌리고, 늘이기" color={ANIM.accent} anchor="middle" size={15} />
            <Dot x={p0L.x} y={p0L.y} />
            <Label x={p0L.x + 10} y={p0L.y + 20} text="처음" size={13} />
          </g>
          <Arrow d={turn(Math.hypot(p0L.x - L.x, p0L.y - L.y), p0L.x - 4, p0L.y - 6, p1L.x + 2, p1L.y + 8, 0)} t={rotL} color={ANIM.accent} />
          <Dot x={p1L.x} y={p1L.y} stroke={ANIM.accent} opacity={rotL > 0.95 ? 1 : 0} />
          <Arrow d={line(p1L.x - 8, p1L.y, p2L.x + 6, p2L.y)} t={stretchL} color={ANIM.accent} />
          <Dot x={p2L.x} y={p2L.y} r={8} fill={ANIM.object} stroke={ANIM.object} opacity={stretchL > 0.95 ? 1 : 0} />
          <g opacity={rightIn}>
            <line x1={Rr.x - 130} y1={Rr.y} x2={Rr.x + 190} y2={Rr.y} {...axisLine} />
            <line x1={Rr.x} y1={Rr.y + 30} x2={Rr.x} y2={Rr.y - 170} {...axisLine} />
            <Label x={Rr.x + 30} y={58} text="늘이고, 돌리기" color={ANIM.accent} anchor="middle" size={15} />
            <Dot x={p0R.x} y={p0R.y} />
            <Label x={p0R.x + 10} y={p0R.y + 20} text="처음" size={13} />
          </g>
          <Arrow d={line(p0R.x + 8, p0R.y, p1R.x - 8, p1R.y)} t={stretchR} color={ANIM.accent} />
          <Dot x={p1R.x} y={p1R.y} stroke={ANIM.accent} opacity={stretchR > 0.95 ? 1 : 0} />
          <Arrow d={turn(Math.hypot(p1R.x - Rr.x, p1R.y - Rr.y), p1R.x - 4, p1R.y - 8, p2R.x + 4, p2R.y + 10, 0)} t={rotR} color={ANIM.accent} />
          <Dot x={p2R.x} y={p2R.y} r={8} fill={ANIM.object} stroke={ANIM.object} opacity={rotR > 0.95 ? 1 : 0} />
          <g opacity={compare}>
            <Dot x={p2L.x} y={p2L.y} r={13} fill="none" stroke={ANIM.accent} />
            <Dot x={p2R.x} y={p2R.y} r={13} fill="none" stroke={ANIM.accent} />
            <Dot x={p2R.x - 400} y={p2R.y} r={8} fill="none" stroke={ANIM.object} />
            <Dot x={p2L.x + 400} y={p2L.y} r={8} fill="none" stroke={ANIM.object} />
            <Label x={p2L.x} y={p2L.y + 30} text="여기" size={13} color={ANIM.accent} anchor="middle" />
            <Label x={p2R.x} y={p2R.y + 30} text="여기" size={13} color={ANIM.accent} anchor="middle" />
          </g>
        </g>
        <g opacity={undoIn}>
          <line x1={O.x - 190} y1={O.y} x2={O.x + 190} y2={O.y} {...axisLine} />
          <line x1={O.x} y1={O.y + 30} x2={O.x} y2={O.y - 180} {...axisLine} />
          <Dot x={O.x} y={O.y} r={8} />
          <Dot x={P.x} y={P.y} r={8} fill={ANIM.object} stroke={ANIM.object} />
          <Label x={P.x - 14} y={P.y + 4} text="로봇 기준" color={ANIM.object} anchor="end" />
          <Arrow d={turn(r, P.x + 8, P.y - 6, Q.x - 8, Q.y + 8, 1)} t={back} color={ANIM.accent} />
          <Dot x={Q.x} y={Q.y} r={ring > 0 ? 14 : 8} fill={ring > 0 ? 'none' : ANIM.card} stroke={ANIM.accent} opacity={back > 0.95 ? 1 : 0} />
          <Label x={Q.x - 22} y={Q.y + 4} text="LiDAR 기준, 처음 값" color={ANIM.accent} anchor="end" opacity={ring} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '변환 두 개를 차례로 해 봅시다. 먼저 점을 돌립니다' },
          { from: 1 * BEAT, text: '그다음 가로로 늘입니다' },
          { from: 2 * BEAT, text: '이번에는 순서를 바꿔, 먼저 가로로 늘입니다' },
          { from: 3 * BEAT, text: '그다음 돌립니다' },
          { from: 4 * BEAT, text: '같은 두 변환인데 도착한 자리가 다릅니다. 순서가 중요합니다' },
          { from: 5 * BEAT, text: '반대로 돌리면 처음 자리로 돌아와서 결과에서 처음 값을 구할 수 있습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: a change that cannot be undone ----------

const SQUASH_BEATS = 5

function Squash({ f }: { f: number }) {
  const L = { x: 190, y: 230 }
  const Rr = { x: 590, y: 230 }
  const U = 40
  const V = 25
  const at = (o: { x: number; y: number }, s: number, x: number, y: number) => ({ x: o.x + x * s, y: o.y - y * s })
  // the change sends (1, 0) to (1, 2) and (0, 1) to (2, 4): both land on one line
  const send = (x: number, y: number) => at(Rr, V, x * 1 + y * 2, x * 2 + y * 4)
  const e1 = at(L, U, 1, 0)
  const e2 = at(L, U, 0, 1)
  const e1s = send(1, 0)
  const e2s = send(0, 1)
  const a = at(L, U, 2, 0)
  const b = at(L, U, 0, 1)
  const c = at(L, U, 1, 1)
  const d = at(L, U, -1, 0)
  const as = send(2, 0)
  const cs = send(1, 1)
  const ds = send(-1, 0)
  const axes = beat(f, 0, 40)
  const lineIn = beat(f, 1, 30)
  const same = beat(f, 2, 30)
  const back = beat(f, 3, 30)
  const panelsOut = 1 - beat(f, 4)
  const arm = beat(f, 4, 30)
  const axisLine = { stroke: ANIM.border, strokeWidth: 1.5 }
  const tip = { x: 520, y: 230 }
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={panelsOut}>
          <line x1={400} y1={60} x2={400} y2={300} {...axisLine} strokeDasharray="3 5" />
          <line x1={L.x - 100} y1={L.y} x2={L.x + 110} y2={L.y} {...axisLine} />
          <line x1={L.x} y1={L.y + 30} x2={L.x} y2={L.y - 130} {...axisLine} />
          <line x1={Rr.x - 100} y1={Rr.y} x2={Rr.x + 110} y2={Rr.y} {...axisLine} />
          <line x1={Rr.x} y1={Rr.y + 60} x2={Rr.x} y2={Rr.y - 160} {...axisLine} />
          <g opacity={axes}>
            <Arrow d={line(L.x + 4, L.y, e1.x - 2, e1.y)} t={axes} color={ANIM.accent} width={3} />
            <Arrow d={line(L.x, L.y - 4, e2.x, e2.y + 2)} t={axes} color={ANIM.text} width={3} />
            <Arrow d={line(Rr.x + 3, Rr.y - 6, e2s.x - 2, e2s.y + 5)} t={axes} color={ANIM.text} width={3} />
            <Arrow d={line(Rr.x + 3, Rr.y - 6, e1s.x - 1, e1s.y + 2)} t={axes} color={ANIM.accent} width={3} />
          </g>
          <g opacity={lineIn}>
            <line x1={Rr.x - 40} y1={Rr.y + 80} x2={Rr.x + 80} y2={Rr.y - 160} stroke={ANIM.accent} strokeWidth={1.5} strokeDasharray="5 4" />
            <Dot x={c.x} y={c.y} r={5} />
            <Dot x={d.x} y={d.y} r={5} />
            <Dot x={cs.x} y={cs.y} r={5} />
            <Dot x={ds.x} y={ds.y} r={5} />
          </g>
          <g opacity={same}>
            <Dot x={a.x} y={a.y} r={7} fill={ANIM.object} stroke={ANIM.object} />
            <Dot x={b.x} y={b.y} r={7} fill={ANIM.object} stroke={ANIM.object} />
            <Dot x={as.x} y={as.y} r={10} fill={ANIM.object} stroke={ANIM.object} />
          </g>
          <g opacity={same * (1 - back)}>
            <Arrow d={arc(a.x + 8, a.y - 6, as.x - 12, as.y + 8, 40)} t={same} color={ANIM.object} width={1.5} />
            <Arrow d={arc(b.x + 8, b.y - 6, as.x - 12, as.y - 4, -60)} t={same} color={ANIM.object} width={1.5} />
          </g>
          <g opacity={back}>
            <Arrow d={arc(as.x - 14, as.y + 10, a.x + 10, a.y - 4, 70)} t={back} color={ANIM.muted} width={1.5} />
            <Arrow d={arc(as.x - 14, as.y - 2, b.x + 10, b.y - 6, -70)} t={back} color={ANIM.muted} width={1.5} />
            <Label x={as.x + 16} y={as.y + 5} text="어느 쪽에서 왔을까?" size={14} color={ANIM.text} />
          </g>
        </g>
        <g opacity={arm}>
          <line x1={140} y1={tip.y} x2={tip.x} y2={tip.y} stroke={ANIM.muted} strokeWidth={8} strokeLinecap="round" />
          <Dot x={140} y={tip.y} r={12} />
          <Dot x={330} y={tip.y} r={10} />
          <Dot x={tip.x} y={tip.y} r={10} fill={ANIM.object} stroke={ANIM.object} />
          <Arrow d={line(tip.x, tip.y - 24, tip.x, tip.y - 80)} t={arm} color={ANIM.accent} />
          <Arrow d={line(tip.x, tip.y + 24, tip.x, tip.y + 70)} t={arm} color={ANIM.accent} />
          <line x1={tip.x + 26} y1={tip.y} x2={tip.x + 130} y2={tip.y} stroke={ANIM.muted} strokeWidth={2} strokeDasharray="5 5" />
          <Label x={tip.x + 78} y={tip.y - 12} text="움직일 수 없음" size={14} anchor="middle" />
          <Label x={tip.x + 16} y={tip.y - 52} text="움직일 수 있음" size={14} color={ANIM.accent} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '이번에는 두 축 화살표가 같은 방향에 도착하는 변환입니다' },
          { from: 1 * BEAT, text: '그러면 평면 전체가 선 하나 위로 눌립니다' },
          { from: 2 * BEAT, text: '서로 다른 두 점이 같은 자리에 도착하기도 합니다' },
          { from: 3 * BEAT, text: '도착한 자리만 봐서는 어느 점에서 왔는지 알 수 없습니다' },
          { from: 4 * BEAT, text: '쭉 편 로봇 팔이 이렇습니다' },
          { from: 4 * BEAT + 60, text: '팔이 뻗은 방향으로는 손끝이 움직일 수 없습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 6: the names ----------

const NAME_BEATS = 5

function Names({ f }: { f: number }) {
  const cards = [
    { x: 60, y: 60, name: 'vector', sub: '숫자를 순서대로 묶은 것' },
    { x: 420, y: 60, name: 'dot product', sub: '그림자 길이를 재는 계산' },
    { x: 60, y: 190, name: '행렬', sub: '축 화살표가 도착하는 곳의 표' },
    { x: 420, y: 190, name: 'inverse · singular', sub: '되돌리는 변환 · 되돌릴 수 없는 행렬' },
  ]
  const w = 320
  const h = 110
  const icon = (i: number, x: number, y: number) => {
    if (i === 0)
      return (
        <g>
          <rect x={x} y={y} width={46} height={12} rx={3} fill={ANIM.accent} />
          <rect x={x} y={y + 22} width={24} height={12} rx={3} fill={ANIM.accent} />
        </g>
      )
    if (i === 1)
      return (
        <g>
          <line x1={x + 6} y1={y - 4} x2={x + 6} y2={y + 40} stroke={ANIM.border} strokeWidth={2} />
          <line x1={x + 6} y1={y + 36} x2={x + 6} y2={y + 6} stroke={ANIM.accent} strokeWidth={6} strokeLinecap="round" />
          <Arrow d={line(x + 6, y + 40, x + 40, y + 6)} t={1} color={ANIM.muted} width={2} />
        </g>
      )
    if (i === 2)
      return (
        <g>
          {[0, 1].map((r) =>
            [0, 1].map((c) => <rect key={`${r}${c}`} x={x + c * 22} y={y + r * 22} width={18} height={18} rx={3} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={1.5} />),
          )}
        </g>
      )
    return <Arrow d={turn(18, x + 36, y + 6, x + 4, y + 30, 1)} t={1} color={ANIM.accent} width={2.5} />
  }
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {cards.map((c, i) => (
          <g key={c.name} opacity={beat(f, i, 30)}>
            <Card x={c.x} y={c.y} w={w} h={h} stroke={ANIM.accent} />
            {icon(i, c.x + 24, c.y + 36)}
            <text x={c.x + 96} y={c.y + 54} fill={ANIM.text} fontSize={i === 3 ? 20 : 24} fontWeight={600}>
              {c.name}
            </text>
            <text x={c.x + 96} y={c.y + 82} fill={ANIM.muted} fontSize={13}>
              {c.sub}
            </text>
          </g>
        ))}
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '숫자를 순서대로 묶은 것을 vector 라고 부릅니다' },
          { from: 1 * BEAT, text: '그림자 길이를 재는 계산은 dot product 입니다' },
          { from: 2 * BEAT, text: '축 화살표가 도착하는 곳을 적은 표가 행렬입니다' },
          { from: 3 * BEAT, text: '되돌리는 변환을 inverse 라고 합니다' },
          { from: 4 * BEAT, text: '되돌릴 수 없는 행렬을 singular 라고 합니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '장애물 위치의 입력', beats: INPUT_BEATS, Scene: Input },
  { title: '방향 성분', beats: MEASURE_BEATS, Scene: Measure },
  { title: '돌아간 LiDAR', beats: TURN_BEATS, Scene: Turned },
  { title: '순서와 역변환', beats: ORDER_BEATS, Scene: Order },
  { title: '되돌릴 수 없는 경우', beats: SQUASH_BEATS, Scene: Squash },
  { title: '용어 정리', beats: NAME_BEATS, Scene: Names },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function VectorsMatricesIntro() {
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
  component: VectorsMatricesIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
