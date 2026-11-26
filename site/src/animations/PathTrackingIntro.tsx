import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole Path Tracking lesson told without a single number or formula: a delivery robot has a path drawn for it and
// can only be told "how fast forward, how fast to turn" → steering by the sideways offset alone overshoots and swings
// back and forth → aiming at a point a little ahead on the path gives a smooth arc (near point: twitchy, far point:
// cuts corners) → trying several turning plans a few seconds ahead, scoring them and using only the first step of the
// best one (MPC) → repeating all this many times a second, and finally the names (pure pursuit, MPC, path tracking,
// Nav2 controller). One beat is one caption; nothing moves that the caption does not talk about. The captions use the
// lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

type P = { x: number; y: number }
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** the robot: a small triangle pointing along `deg` */
function Robot({ x, y, deg, color = ANIM.text, opacity = 1 }: { x: number; y: number; deg: number; color?: string; opacity?: number }) {
  return (
    <polygon
      points="15,0 -10,-9 -10,9"
      transform={`translate(${x} ${y}) rotate(${deg})`}
      fill={color}
      stroke={ANIM.bg}
      strokeWidth={1.5}
      opacity={opacity}
    />
  )
}

// ---------- the one path the first three chapters share ----------

// a straight run, a gentle climb, a straight run: sampled so a point can be asked for by distance along it
const PATH_D = 'M 60 255 L 250 255 C 360 255 380 130 490 130 L 740 130'
const PATH_PTS: (P & { s: number })[] = (() => {
  const pts: (P & { s: number })[] = []
  const add = (x: number, y: number) => {
    const last = pts[pts.length - 1]
    pts.push({ x, y, s: last ? last.s + Math.hypot(x - last.x, y - last.y) : 0 })
  }
  for (let x = 60; x < 250; x += 5) add(x, 255)
  for (let i = 0; i <= 40; i++) {
    const t = i / 40
    const u = 1 - t
    add(
      u * u * u * 250 + 3 * u * u * t * 360 + 3 * u * t * t * 380 + t * t * t * 490,
      u * u * u * 255 + 3 * u * u * t * 255 + 3 * u * t * t * 130 + t * t * t * 130,
    )
  }
  for (let x = 495; x <= 740; x += 5) add(x, 130)
  return pts
})()

/** the point and direction (radians) on the path `s` pixels from its start */
function pathAt(s: number): P & { a: number } {
  const total = PATH_PTS[PATH_PTS.length - 1].s
  const c = Math.max(0, Math.min(total - 1, s))
  const i = PATH_PTS.findIndex((p) => p.s >= c)
  const p1 = PATH_PTS[Math.max(1, i)]
  const p0 = PATH_PTS[Math.max(1, i) - 1]
  const k = (c - p0.s) / Math.max(1e-6, p1.s - p0.s)
  return { x: lerp(p0.x, p1.x, k), y: lerp(p0.y, p1.y, k), a: Math.atan2(p1.y - p0.y, p1.x - p0.x) }
}

function PathLine({ opacity = 1 }: { opacity?: number }) {
  return <path d={PATH_D} fill="none" stroke={ANIM.muted} strokeWidth={4} strokeLinecap="round" opacity={0.55 * opacity} />
}

// ---------- chapter 1: the path and the two commands ----------

const R1 = { x: 140, y: 298 } // the robot starts below the path
const PATH_NEAR = { x: 140, y: 255 } // the path point right above the robot
const PATH_BEATS = 5

function PathAndCommands({ f }: { f: number }) {
  const path = fade(f, 4, 50)
  const planner = beat(f, 1)
  const cmds = beat(f, 2)
  const side = beat(f, 3)
  const measure = beat(f, 4)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <PathLine opacity={path} />
        <text x={500} y={112} fill={ANIM.muted} fontSize={14} opacity={path}>
          가야 할 길
        </text>
        <Robot x={R1.x} y={R1.y} deg={0} opacity={fade(f, 0, 20)} />

        {/* beat 1: the path-drawing program */}
        <g opacity={planner}>
          <Chip x={150} y={150} w={110} h={42} label="길 찾기" size={17} lit={planner} />
          <Arrow d={line(205, 196, 205, 246)} t={planner} color={ANIM.accent} width={1.5} />
        </g>

        {/* beat 2: the two commands */}
        <g opacity={cmds}>
          <Chip x={540} y={196} w={200} h={42} label="앞으로 가는 빠르기" size={16} />
          <Arrow d={line(560, 268, 700, 268)} t={cmds} color={ANIM.text} width={2.5} />
          <Chip x={540} y={246} w={200} h={42} label="도는 빠르기" size={16} />
        </g>

        {/* beat 3: no sideways move, so turn and approach at a slant */}
        <g opacity={side * (1 - measure)}>
          <Arrow d={line(R1.x, R1.y - 14, R1.x, R1.y - 34)} t={side} color={ANIM.object} width={2.5} />
          <text x={R1.x - 12} y={R1.y - 18} textAnchor="end" fill={ANIM.object} fontSize={14}>
            옆으로는 안 됨
          </text>
          <Arrow d={line(R1.x + 18, R1.y - 6, R1.x + 90, R1.y - 38)} t={side} color={ANIM.accent} width={2.5} />
          <text x={R1.x + 100} y={R1.y - 14} fill={ANIM.accent} fontSize={14}>
            비스듬히
          </text>
        </g>

        {/* beat 4: how far off the path the robot is */}
        <g opacity={measure}>
          <Arrow d={line(R1.x, R1.y - 14, PATH_NEAR.x, PATH_NEAR.y + 6)} t={measure} color={ANIM.object} width={2.5} head={false} />
          <text x={R1.x - 12} y={R1.y - 14} textAnchor="end" fill={ANIM.object} fontSize={14}>
            벗어난 거리
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '배달 로봇이 있습니다. 로봇은 지금 길에서 조금 벗어나 있습니다' },
          { from: 1 * BEAT, text: '길은 길 찾는 프로그램이 미리 그려 줬습니다' },
          { from: 2 * BEAT, text: '로봇에 내릴 수 있는 명령은 앞으로 가는 속도와 도는 속도 두 가지뿐입니다' },
          { from: 3 * BEAT, text: '옆으로는 곧장 못 움직여서, 몸을 돌려 비스듬히 다가가야 합니다' },
          { from: 4 * BEAT, text: '그래서 길에서 얼마나 벗어났는지를 재면서 명령을 고칩니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: turning by the offset alone ----------

const LANE_Y = 182
const LANE_X0 = 60
// the robot's swing: it starts below the lane heading along it, and the swing slowly grows
const swingAmp = (u: number) => 60 + u * 0.012
const swingY = (u: number) => LANE_Y + swingAmp(u) * Math.cos((2 * Math.PI * u) / 360)
const swingDeg = (u: number) => {
  const du = 0.5
  return (Math.atan2(swingY(u + du) - swingY(u - du), 2 * du) * 180) / Math.PI
}
const swingPoints = (to: number) => {
  let d = ''
  for (let u = 0; u <= to; u += 4) d += `${u === 0 ? 'M' : 'L'} ${LANE_X0 + u} ${swingY(u)} `
  return d + `L ${LANE_X0 + to} ${swingY(to)}`
}
const FIRST_CROSS = 90 // where the swing first reaches the lane
const SWING_BEATS = 6

function Swing({ f }: { f: number }) {
  const u = FIRST_CROSS * fade(f, 1 * BEAT + 10, 2 * BEAT - 10) + 100 * fade(f, 4 * BEAT + 10, 5 * BEAT - 10) + 430 * fade(f, 5 * BEAT + 10, 6 * BEAT - 10)
  const turn = beat(f, 0) * (1 - beat(f, 1))
  const zero = beat(f, 2) * (1 - beat(f, 3))
  const aim = beat(f, 3) * (1 - beat(f, 4))
  const rx = LANE_X0 + u
  const ry = swingY(u)
  const deg = swingDeg(u)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <line x1={LANE_X0} y1={LANE_Y} x2={740} y2={LANE_Y} stroke={ANIM.muted} strokeWidth={4} strokeLinecap="round" opacity={0.55} />
        {u > 0 && <path d={swingPoints(u)} fill="none" stroke={ANIM.accent} strokeWidth={2} opacity={0.55} />}
        <Robot x={rx} y={ry} deg={deg} />

        {/* beat 0: turn back toward the path by as much as the robot is off it */}
        <g opacity={turn}>
          <Arrow d={arc(LANE_X0 + 24, ry - 6, LANE_X0 + 96, LANE_Y + 8, -26)} t={turn} color={ANIM.accent} />
          <text x={LANE_X0 + 6} y={ry + 36} fill={ANIM.accent} fontSize={14}>
            벗어난 만큼 돌립니다
          </text>
        </g>

        {/* beat 2: on the path there is no offset left to turn by */}
        <g opacity={zero}>
          <circle cx={LANE_X0 + FIRST_CROSS} cy={LANE_Y} r={5} fill={ANIM.accent} />
          <text x={LANE_X0 + FIRST_CROSS} y={LANE_Y - 40} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            벗어난 거리가 없음
          </text>
          <text x={LANE_X0 + FIRST_CROSS} y={LANE_Y - 20} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            돌리는 명령도 없음
          </text>
        </g>

        {/* beat 3: but the robot is already pointing across the path */}
        <g opacity={aim}>
          <Arrow d={line(rx + 18, ry, rx + 18 + 70 * Math.cos((deg * Math.PI) / 180), ry + 70 * Math.sin((deg * Math.PI) / 180))} t={aim} color={ANIM.object} width={3} />
          <text x={rx + 40} y={ry + 64} fill={ANIM.object} fontSize={14}>
            이미 비스듬히 향함
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '가장 단순한 방법은 벗어난 만큼 길 쪽으로 돌리는 것입니다' },
          { from: 1 * BEAT, text: '그러면 로봇이 길에 닿습니다' },
          { from: 2 * BEAT, text: '닿은 순간에는 벗어난 거리가 없으니 돌리는 명령도 사라집니다' },
          { from: 3 * BEAT, text: '하지만 로봇은 이미 길을 비스듬히 가로지르는 방향을 향하고 있습니다' },
          { from: 4 * BEAT, text: '그대로 반대편으로 넘어가 버립니다' },
          { from: 5 * BEAT, text: '다시 돌아오고 또 넘어가기를 되풀이하며 계속 흔들립니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: aiming at a point ahead ----------

const LOOK = 150 // how far ahead of the robot the aimed point sits, along the path
const OFF_START = 43 // the robot starts this far below the path, and closes in as it goes

/** where the robot is when it has gone `s` along the path: still off the path by a shrinking amount */
function robotAt(s: number): P & { a: number } {
  const off = (q: number) => OFF_START * (1 - fade(q, 0, 320))
  const place = (q: number) => {
    const p = pathAt(q)
    return { x: p.x - Math.sin(p.a) * off(q), y: p.y + Math.cos(p.a) * off(q) }
  }
  const p = place(s)
  const n = place(s + 4)
  return { ...p, a: Math.atan2(n.y - p.y, n.x - p.x) }
}

/** the circular arc that leaves the robot along its heading and passes through the target, as a quadratic curve */
function pursuitArc(r: P & { a: number }, t: P) {
  const dx = t.x - r.x
  const dy = t.y - r.y
  const chord = Math.hypot(dx, dy)
  const alpha = Math.atan2(dy, dx) - r.a
  const d = chord / 2 / Math.max(0.3, Math.cos(alpha))
  return `M ${r.x} ${r.y} Q ${r.x + Math.cos(r.a) * d} ${r.y + Math.sin(r.a) * d} ${t.x} ${t.y}`
}

// the two side-by-side corner demos: a lane that turns left, with the robot starting below it
const COL_X = [40, 420]
const CORNER = { run: 230, y: 240, top: 80 }
const ROBOT_Y = 284
const cornerPath = (x0: number) => `M ${x0} ${CORNER.y} L ${x0 + CORNER.run} ${CORNER.y} L ${x0 + CORNER.run} ${CORNER.top}`

/** the near-point robot: it swings across the lane the whole way, also around the corner */
function wiggleD(x0: number) {
  let d = ''
  for (let x = 14; x <= CORNER.run; x += 4) {
    const dec = 1 - 0.4 * (x / CORNER.run)
    d += `${d ? 'L' : 'M'} ${x0 + x} ${CORNER.y + 44 * dec * Math.cos((2 * Math.PI * (x - 14)) / 120)} `
  }
  for (let y = CORNER.y; y >= CORNER.top; y -= 4) {
    d += `L ${x0 + CORNER.run + 18 * Math.cos((2 * Math.PI * (CORNER.y - y)) / 70)} ${y} `
  }
  return d
}

/** the far-point robot: one smooth curve that cuts inside the corner */
const cutD = (x0: number) =>
  `M ${x0 + 14} ${ROBOT_Y} C ${x0 + 120} ${ROBOT_Y - 18} ${x0 + 165} ${CORNER.y - 5} ${x0 + 188} ${CORNER.y - 45} C ${x0 + 206} ${CORNER.y - 90} ${x0 + 230} ${CORNER.top + 50} ${x0 + CORNER.run} ${CORNER.top}`

const AIM_BEATS = 7

function Aim({ f }: { f: number }) {
  const mainOut = 1 - fade(f, 3 * BEAT, 3 * BEAT + 14)
  const colIn = fade(f, 3 * BEAT, 3 * BEAT + 14)
  const sRobot = 220 * fade(f, 2 * BEAT, 3 * BEAT - 10)
  const r = robotAt(sRobot)
  const target = pathAt(sRobot + LOOK + 20 * Math.sin(r.a))
  const targetIn = beat(f, 0, 30)
  const arcIn = fade(f, 1 * BEAT, 1 * BEAT + 50)
  const farIn = beat(f, 4)
  const wiggle = fade(f, 5 * BEAT, 5 * BEAT + 100)
  const cut = fade(f, 6 * BEAT, 6 * BEAT + 100)
  const r0 = { x: COL_X[0] + 14, y: ROBOT_Y, a: 0 }
  const r1 = { x: COL_X[1] + 14, y: ROBOT_Y, a: 0 }
  const near = { x: COL_X[0] + 90, y: CORNER.y }
  const far = { x: COL_X[1] + 190, y: CORNER.y }
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={mainOut}>
          <PathLine />
          <Robot x={r.x} y={r.y} deg={(r.a * 180) / Math.PI} />
          <circle cx={target.x} cy={target.y} r={7} fill={ANIM.accent} opacity={targetIn} />
          <text x={target.x} y={target.y - 16} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={targetIn}>
            앞의 점
          </text>
          <Arrow d={pursuitArc(r, target)} t={arcIn} color={ANIM.accent} />
        </g>

        <g opacity={colIn}>
          <text x={COL_X[0]} y={68} fill={ANIM.muted} fontSize={14}>
            가까운 점을 보면
          </text>
          <path d={cornerPath(COL_X[0])} fill="none" stroke={ANIM.muted} strokeWidth={4} strokeLinecap="round" opacity={0.55} />
          <Robot x={r0.x} y={r0.y} deg={0} />
          <circle cx={near.x} cy={near.y} r={6} fill={ANIM.accent} />
          <Arrow d={pursuitArc(r0, near)} t={beat(f, 3, 60)} color={ANIM.accent} />
          {wiggle > 0 && (
            <>
              <Arrow d={wiggleD(COL_X[0])} t={wiggle} color={ANIM.accent} width={2} head={false} />
              <text x={COL_X[0] + 14} y={150} fill={ANIM.accent} fontSize={14} opacity={wiggle}>
                길 양쪽으로 흔들림
              </text>
            </>
          )}
        </g>

        <g opacity={farIn}>
          <text x={COL_X[1]} y={68} fill={ANIM.muted} fontSize={14}>
            먼 점을 보면
          </text>
          <path d={cornerPath(COL_X[1])} fill="none" stroke={ANIM.muted} strokeWidth={4} strokeLinecap="round" opacity={0.55} />
          <Robot x={r1.x} y={r1.y} deg={0} />
          <circle cx={far.x} cy={far.y} r={6} fill={ANIM.accent} />
          <Arrow d={pursuitArc(r1, far)} t={farIn} color={ANIM.accent} />
          {cut > 0 && (
            <>
              <Arrow d={cutD(COL_X[1])} t={cut} color={ANIM.accent} width={2} head={false} />
              <text x={COL_X[1] + 20} y={130} fill={ANIM.accent} fontSize={14} opacity={cut}>
                모퉁이를 안쪽으로 가로지름
              </text>
            </>
          )}
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '그래서 이번에는 길의 조금 앞쪽에 점을 하나 찍습니다' },
          { from: 1 * BEAT, text: '로봇은 지금 향한 방향에서 시작해 그 점을 지나는 부드러운 호를 그립니다' },
          { from: 2 * BEAT, text: '조금 가면 점도 함께 앞으로 옮겨 가고, 호도 다시 그립니다' },
          { from: 3 * BEAT, text: '점이 가까우면 작은 어긋남에도 크게 꺾습니다' },
          { from: 4 * BEAT, text: '점이 멀면 같은 어긋남에도 완만하게 꺾습니다' },
          { from: 5 * BEAT, text: '그래서 가까운 점은 길에 바짝 붙지만, 길 양쪽으로 흔들리기 쉽습니다' },
          { from: 6 * BEAT, text: '먼 점은 흔들리지 않지만, 모퉁이에서는 안쪽을 가로지릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: trying plans ahead ----------

const MPC_LANE_Y = 150
const MPC_END = 500
const PLANS = [
  { name: '가', d: 'M 90 240 L 500 240', end: 240, cost: 0.6 },
  { name: '나', d: 'M 90 240 C 180 120 250 60 500 70', end: 70, cost: 1 },
  { name: '다', d: 'M 90 240 C 230 240 300 150 500 150', end: 150, cost: 0.3 },
  { name: '라', d: 'M 90 240 C 300 240 380 200 500 185', end: 185, cost: 0.45 },
]
const BEST = 2
const bezierC = (t: number): P & { a: number } => {
  // plan 다: M 90 240 C 230 240 300 150 500 150
  const u = 1 - t
  const x = u * u * u * 90 + 3 * u * u * t * 230 + 3 * u * t * t * 300 + t * t * t * 500
  const y = u * u * u * 240 + 3 * u * u * t * 240 + 3 * u * t * t * 150 + t * t * t * 150
  const dx = 3 * u * u * (230 - 90) + 6 * u * t * (300 - 230) + 3 * t * t * (500 - 300)
  const dy = 3 * u * u * 0 + 6 * u * t * (150 - 240) + 3 * t * t * 0
  return { x, y, a: Math.atan2(dy, dx) }
}
const COST_X = 580
const COST_Y = [100, 148, 196, 244]
const MPC_BEATS = 6

function Plans({ f }: { f: number }) {
  const candidates = fade(f, 1 * BEAT, 1 * BEAT + 70)
  const score = beat(f, 2, 60)
  const pick = beat(f, 3, 30)
  const step = fade(f, 4 * BEAT + 10, 4 * BEAT + 80)
  const again = beat(f, 5, 40)
  const stepPos = bezierC(0.14 * step)
  const robot = again > 0 ? bezierC(0.14) : stepPos
  // after the first step the old plans are dropped and fresh ones start from the new place
  const fresh = [
    `M ${robot.x} ${robot.y} C ${robot.x + 120} ${robot.y - 20} 330 ${MPC_LANE_Y + 30} ${MPC_END} ${MPC_LANE_Y}`,
    `M ${robot.x} ${robot.y} C ${robot.x + 100} ${robot.y - 60} 300 ${MPC_LANE_Y - 40} ${MPC_END} ${MPC_LANE_Y - 50}`,
    `M ${robot.x} ${robot.y} C ${robot.x + 140} ${robot.y} 340 ${MPC_LANE_Y + 40} ${MPC_END} ${MPC_LANE_Y + 30}`,
  ]
  const oldOpacity = (i: number) => {
    const base = candidates * (1 - pick * (i === BEST ? 0 : 0.75)) * (1 - again * (i === BEST ? 0.7 : 1))
    return base
  }
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <line x1={60} y1={MPC_LANE_Y} x2={MPC_END} y2={MPC_LANE_Y} stroke={ANIM.muted} strokeWidth={4} strokeLinecap="round" opacity={0.55} />
        <text x={64} y={MPC_LANE_Y - 12} fill={ANIM.muted} fontSize={14}>
          길
        </text>
        <Robot x={robot.x} y={robot.y} deg={(robot.a * 180) / Math.PI} />

        {PLANS.map((p, i) => (
          <g key={p.name} opacity={oldOpacity(i)}>
            <Arrow d={p.d} t={candidates} color={i === BEST && pick > 0 ? ANIM.accent : ANIM.muted} width={i === BEST && pick > 0 ? 3.5 : 2} head={false} />
            <text x={MPC_END + 10} y={p.end + 5} fill={i === BEST && pick > 0 ? ANIM.accent : ANIM.muted} fontSize={15}>
              {p.name}
            </text>
          </g>
        ))}

        {/* beat 2: a score bar per plan, shorter is better */}
        <g opacity={score}>
          <text x={COST_X - 20} y={72} fill={ANIM.muted} fontSize={14}>
            점수 (짧을수록 좋음)
          </text>
          {PLANS.map((p, i) => (
            <g key={p.name}>
              <text x={COST_X - 20} y={COST_Y[i] + 12} textAnchor="end" fill={i === BEST && pick > 0 ? ANIM.accent : ANIM.muted} fontSize={15}>
                {p.name}
              </text>
              <rect x={COST_X} y={COST_Y[i]} width={120} height={16} rx={5} fill={ANIM.border} opacity={0.5} />
              <rect x={COST_X} y={COST_Y[i]} width={120 * p.cost * score} height={16} rx={5} fill={i === BEST && pick > 0 ? ANIM.accent : ANIM.muted} />
            </g>
          ))}
        </g>

        {/* beat 3: the best plan */}
        <text x={COST_X + 130} y={COST_Y[BEST] + 13} fill={ANIM.accent} fontSize={14} opacity={pick}>
          가장 좋음
        </text>

        {/* beat 4: only its first step is taken */}
        <g opacity={beat(f, 4, 20) * (1 - again)}>
          <text x={robot.x + 14} y={robot.y + 34} fill={ANIM.accent} fontSize={14}>
            첫걸음만 냅니다
          </text>
        </g>

        {/* beat 5: new plans from the new place */}
        <g opacity={again}>
          {fresh.map((d, i) => (
            <Arrow key={i} d={d} t={again} color={ANIM.muted} width={2} head={false} />
          ))}
          <text x={robot.x + 10} y={robot.y + 34} fill={ANIM.muted} fontSize={14}>
            새 자리에서 다시
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '이번에는 몇 초 앞까지의 움직임을 미리 계산해 봅니다' },
          { from: 1 * BEAT, text: '돌리는 방법을 여러 가지로 바꿔 가며 각각 달려 보는 것입니다' },
          { from: 2 * BEAT, text: '길에서 얼마나 벗어나는지, 얼마나 급하게 도는지로 점수를 매깁니다' },
          { from: 3 * BEAT, text: '점수가 가장 좋은 방법을 고릅니다' },
          { from: 4 * BEAT, text: '그런데 그 방법의 첫걸음만 실제로 냅니다' },
          { from: 5 * BEAT, text: '다음 순간에는 새 자리에서 처음부터 다시 계산합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: again and again, and the names ----------

const TICKS = Array.from({ length: 24 }, (_, i) => 80 + i * 26)
const SLOW_X = [80, 240, 400, 560, 720]
const SLOW_Y = [130, 130 - 36, 130 + 34, 130 - 30, 130 + 26]
const NAMES_BEATS = 6

function Names({ f }: { f: number }) {
  const rowsOut = 1 - fade(f, 3 * BEAT, 3 * BEAT + 20)
  const fastShown = (i: number) => fade(f, 6 + i * 4, 14 + i * 4)
  const span = beat(f, 1, 30)
  const slow = fade(f, 2 * BEAT, 2 * BEAT + 90)
  const pp = beat(f, 3)
  const mpc = beat(f, 4)
  const top = beat(f, 5, 36)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={rowsOut}>
          <text x={80} y={62} fill={ANIM.muted} fontSize={14} opacity={beat(f, 0)}>
            계산 사이의 간격이 짧으면
          </text>
          <line x1={80} y1={110} x2={740} y2={110} stroke={ANIM.muted} strokeWidth={4} strokeLinecap="round" opacity={0.4 * beat(f, 0)} />
          {TICKS.map((x, i) => (
            <circle key={x} cx={x} cy={110} r={5} fill={ANIM.accent} opacity={fastShown(i)} />
          ))}
          <g opacity={span}>
            <Arrow d={line(TICKS[7], 134, TICKS[8], 134)} t={span} color={ANIM.accent} width={2} head={false} />
            <text x={(TICKS[7] + TICKS[8]) / 2} y={158} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
              한 번 계산하는 동안 아주 조금만 감
            </text>
          </g>

          <g opacity={slow}>
            <text x={80} y={186} fill={ANIM.muted} fontSize={14}>
              간격이 길면
            </text>
            <line x1={80} y1={225} x2={740} y2={225} stroke={ANIM.muted} strokeWidth={4} strokeLinecap="round" opacity={0.4} />
            <Arrow d={SLOW_X.map((x, i) => `${i ? 'L' : 'M'} ${x} ${SLOW_Y[i] + 95}`).join(' ')} t={slow} color={ANIM.object} width={2.5} head={false} />
            {SLOW_X.map((x, i) => (
              <circle key={x} cx={x} cy={SLOW_Y[i] + 95} r={5} fill={ANIM.object} />
            ))}
            <text x={400} y={290} textAnchor="middle" fill={ANIM.object} fontSize={14}>
              낡은 명령대로 멀리 가서 길을 벗어남
            </text>
          </g>
        </g>

        <g opacity={pp}>
          <Chip x={100} y={170} w={220} h={52} label="앞의 점 쫓기" size={19} lit={pp} />
          <text x={210} y={246} textAnchor="middle" fill={ANIM.accent} fontSize={16}>
            pure pursuit
          </text>
        </g>
        <g opacity={mpc}>
          <Chip x={480} y={170} w={220} h={52} label="후보를 미리 달려 보기" size={17} lit={mpc} />
          <text x={590} y={246} textAnchor="middle" fill={ANIM.accent} fontSize={16}>
            MPC
          </text>
        </g>
        <g opacity={top}>
          <Chip x={290} y={62} w={220} h={46} label="path tracking" size={19} lit={top} />
          <Arrow d={line(210, 166, 340, 114)} t={top} color={ANIM.accent} width={1.5} />
          <Arrow d={line(590, 166, 460, 114)} t={top} color={ANIM.accent} width={1.5} />
          <text x={400} y={140} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            Nav2 에서는 controller 가 맡음
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '실제 로봇은 이 계산을 쉬지 않고 아주 촘촘하게 되풀이합니다' },
          { from: 1 * BEAT, text: '그래서 한 번 계산하는 동안 로봇은 아주 조금만 갑니다' },
          { from: 2 * BEAT, text: '계산 간격이 길면 그동안 낡은 명령대로 멀리 가서 길을 벗어납니다' },
          { from: 3 * BEAT, text: '앞의 점을 쫓는 방법을 pure pursuit 라고 부릅니다' },
          { from: 4 * BEAT, text: '후보를 미리 달려 보고 고르는 방법은 MPC 입니다' },
          { from: 5 * BEAT, text: '길을 따라가도록 명령을 정하는 일을 path tracking 이라고 합니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '길과 명령', beats: PATH_BEATS, Scene: PathAndCommands },
  { title: '단순한 방법', beats: SWING_BEATS, Scene: Swing },
  { title: '전방 주시점', beats: AIM_BEATS, Scene: Aim },
  { title: '사전 계산', beats: MPC_BEATS, Scene: Plans },
  { title: '로봇 적용', beats: NAMES_BEATS, Scene: Names },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function PathTrackingIntro() {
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
  component: PathTrackingIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
