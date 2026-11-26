import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole Force & Impedance Control lesson told without a single number or formula, around one example, wiping a desk:
// a camera never knows the desk height exactly → a stiffly held fingertip either crushes the desk or wipes air → hanging
// the fingertip on a soft spring whose far end sits well below the desk keeps the pressing force steady → that fingertip
// force still has to be shared out among the joint motors → comparing expected and measured motor force notices a
// collision → the spring's softness can change during a task (pin into a hole), a learned model can choose it, and the
// lesson's term is named last. One beat is one caption; nothing moves that the caption does not talk about. The captions
// use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

// ---------- shared pieces of the desk-wiping side view ----------

const BASE = 220 // the height of the desk the camera believes in (y grows downward)
const SHOULDER = { x: 400, y: 52 }
const slideX = (f: number) => 400 + 250 * Math.sin(f / 60) // the fingertip wipes left and right across the whole width
const deskY = (x: number, amp: number, off = 0) => BASE + off + amp * Math.sin(x / 55)
const forceWidth = (force: number) => Math.min(8, 1.2 + 0.4 * force)

const deskPath = (amp: number, off: number) => {
  let d = ''
  for (let x = 40; x <= 760; x += 10) d += `${d ? ' L' : 'M'} ${x} ${deskY(x, amp, off)}`
  return d
}

const springPath = (x: number, y1: number, y2: number, amp = 9) => {
  const n = Math.max(4, Math.round(Math.abs(y2 - y1) / 7) * 2)
  let d = `M ${x} ${y1}`
  for (let i = 0; i < n; i++) d += ` L ${x + (i % 2 ? amp : -amp)} ${y1 + ((i + 0.5) * (y2 - y1)) / n}`
  return `${d} L ${x} ${y2}`
}

function Desk({ amp, off, opacity = 1 }: { amp: number; off: number; opacity?: number }) {
  return <path d={deskPath(amp, off)} fill="none" stroke={ANIM.muted} strokeWidth={4} strokeLinecap="round" opacity={opacity} />
}

/** the fingertip hanging from the arm; `bottom` is the y of its lower edge */
function Hand({ x, bottom, sx = SHOULDER.x, lit = 0 }: { x: number; bottom: number; sx?: number; lit?: number }) {
  return (
    <g>
      <line x1={sx} y1={SHOULDER.y} x2={x} y2={bottom - 26} stroke={ANIM.muted} strokeWidth={6} strokeLinecap="round" />
      <circle cx={sx} cy={SHOULDER.y} r={7} fill={ANIM.card} stroke={ANIM.muted} strokeWidth={2} />
      <Chip x={x - 34} y={bottom - 26} w={68} h={26} label="손끝" size={14} lit={lit} />
    </g>
  )
}

/** how stiff the spring is, as a bar */
function Gauge({ x, y, level, label, opacity = 1 }: { x: number; y: number; level: number; label: string; opacity?: number }) {
  return (
    <g opacity={opacity}>
      <text x={x} y={y - 8} fill={ANIM.muted} fontSize={13}>
        {label}
      </text>
      <rect x={x} y={y} width={150} height={10} rx={4} fill={ANIM.border} />
      <rect x={x} y={y} width={150 * level} height={10} rx={4} fill={ANIM.accent} />
    </g>
  )
}

function Press({ x, bottom, force }: { x: number; bottom: number; force: number }) {
  if (force < 0.3) return null
  return <Arrow d={line(x + 52, bottom - 70, x + 52, bottom - 2)} t={1} color={ANIM.accent} width={forceWidth(force)} />
}

// ---------- chapter 1: the problem ----------

const PROBLEM_BEATS = 5

function Problem({ f }: { f: number }) {
  const deskIn = beat(f, 0, 30)
  const press = beat(f, 1, 40)
  const cam = beat(f, 2, 40)
  const high = beat(f, 3, 40)
  const low = beat(f, 4, 40)
  const wobble = cam * (1 - high) * 6 * Math.sin(Math.max(0, f - 2 * BEAT) / 16)
  const off = wobble - 16 * high * (1 - low) + 16 * low
  const x = slideX(f)
  const dy = deskY(x, 0, off)
  const bottom = Math.min(BASE, dy)
  const force = dy <= BASE + 0.5 ? 2.5 * press + 0.9 * Math.max(0, BASE - dy) : 0
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Desk amp={0} off={off} opacity={deskIn} />
        <g opacity={cam}>
          <line x1={40} y1={BASE} x2={760} y2={BASE} stroke={ANIM.accent} strokeWidth={1.5} strokeDasharray="6 6" />
          <text x={48} y={BASE + 52} fill={ANIM.accent} fontSize={14}>
            카메라가 아는 높이
          </text>
          <text x={752} y={BASE + 52} textAnchor="end" fill={ANIM.muted} fontSize={14}>
            진짜 책상
          </text>
        </g>
        <Hand x={x} bottom={bottom} />
        <Press x={x} bottom={bottom} force={force} />
        <text x={400} y={298} textAnchor="middle" fill={ANIM.object} fontSize={16} opacity={high * (1 - low)}>
          너무 센 힘
        </text>
        <text x={400} y={298} textAnchor="middle" fill={ANIM.object} fontSize={16} opacity={low}>
          허공
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇 팔로 책상을 닦아 봅시다' },
          { from: 1 * BEAT, text: '닦으려면 손끝이 책상을 살짝 누르며 움직여야 합니다' },
          { from: 2 * BEAT, text: '그런데 카메라로 잰 책상 높이는 조금씩 틀립니다' },
          { from: 3 * BEAT, text: '책상이 생각보다 높으면 손끝이 너무 세게 눌립니다' },
          { from: 4 * BEAT, text: '낮으면 손끝이 허공을 닦게 됩니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: holding the fingertip stiffly ----------

const STIFF_BEATS = 5

function Stiff({ f }: { f: number }) {
  const gaugeIn = beat(f, 0, 30)
  const deskIn = beat(f, 1, 30)
  const say = beat(f, 2, 30) * (1 - beat(f, 3, 20))
  const bumpy = beat(f, 3, 60)
  const status = beat(f, 4, 30)
  const x = slideX(f)
  const dy = deskY(x, 14 * bumpy)
  const target = BASE + 6
  const bottom = lerp(target, Math.min(target, dy), deskIn)
  const stretch = target - bottom
  const force = stretch
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Desk amp={14 * bumpy} off={0} opacity={deskIn} />
        <Gauge x={590} y={92} level={1} label="용수철 세기" opacity={gaugeIn} />
        <Hand x={x} bottom={bottom} />
        {stretch > 1 && <line x1={x} y1={bottom} x2={x} y2={target} stroke={ANIM.accent} strokeWidth={8} strokeLinecap="round" />}
        <circle cx={x} cy={target} r={5} fill={ANIM.bg} stroke={ANIM.accent} strokeWidth={2} />
        <text x={x + 14} y={target + 22} fill={ANIM.accent} fontSize={13}>
          목표
        </text>
        <Press x={x} bottom={bottom} force={force * deskIn} />
        <text x={x + 66} y={bottom - 32} fill={ANIM.accent} fontSize={14} opacity={say}>
          아주 센 힘
        </text>
        <text x={400} y={298} textAnchor="middle" fill={ANIM.object} fontSize={16} opacity={status * (force > 7 ? 1 : 0)}>
          너무 센 힘
        </text>
        <text x={400} y={298} textAnchor="middle" fill={ANIM.object} fontSize={16} opacity={status * (dy > target + 0.5 ? 1 : 0)}>
          허공
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '지금까지는 손끝을 목표 위치에 꽉 붙잡아 두는 방식을 썼습니다' },
          { from: 1 * BEAT, text: '책상 면보다 조금 아래에 목표를 두면, 손끝이 책상에서 막힙니다' },
          { from: 2 * BEAT, text: '단단한 용수철에 매달린 것과 같아서, 조금만 늘어도 아주 세게 누릅니다' },
          { from: 3 * BEAT, text: '책상이 조금만 울퉁불퉁해도 누르는 힘이 크게 오르내립니다' },
          { from: 4 * BEAT, text: '그래서 세게 눌러 멈추거나 허공을 닦거나, 둘 중 하나가 됩니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: a soft spring to a target far below the desk ----------

const SPRING_BEATS = 6

function SoftSpring({ f }: { f: number }) {
  const gaugeIn = beat(f, 0, 30)
  const deskIn = beat(f, 1, 30)
  const descend = fade(f, BEAT + 20, BEAT + 100)
  const arrowIn = beat(f, 2, 30)
  const osc = beat(f, 3, 10) * (1 - beat(f, 4, 20))
  const bumpy = beat(f, 4, 60)
  const x = slideX(f)
  const dy = deskY(x, 14 * bumpy)
  const target = 282 + 18 * osc * Math.sin(Math.max(0, f - 3 * BEAT) / 26)
  const bottom = lerp(170, Math.min(target, dy), descend)
  const force = 0.08 * (target - bottom) * arrowIn
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Desk amp={14 * bumpy} off={0} opacity={deskIn} />
        <Gauge x={590} y={92} level={0.2} label="용수철 세기" opacity={gaugeIn} />
        <g opacity={gaugeIn}>
          <path d={springPath(x, bottom, target)} fill="none" stroke={ANIM.accent} strokeWidth={2} strokeLinejoin="round" />
          <circle cx={x} cy={target} r={6} fill={ANIM.bg} stroke={ANIM.accent} strokeWidth={2} />
          <text x={x + 16} y={target + 5} fill={ANIM.accent} fontSize={14}>
            목표
          </text>
        </g>
        <Hand x={x} bottom={bottom} />
        <Press x={x} bottom={bottom} force={force} />
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '이번에는 손끝을 무른 용수철로 목표에 매달아 봅시다' },
          { from: 1 * BEAT, text: '목표를 책상보다 한참 아래에 두면, 손끝은 내려가다 책상에서 멈춥니다' },
          { from: 2 * BEAT, text: '늘어난 용수철이 당기는 만큼 책상을 누릅니다' },
          { from: 3 * BEAT, text: '누르는 힘은 목표를 얼마나 깊이 두느냐로 정합니다' },
          { from: 4 * BEAT, text: '책상 높이가 조금 틀려도 용수철이 늘어난 정도는 거의 같습니다' },
          { from: 5 * BEAT, text: '그래서 책상을 따라 닦는 동안 누르는 힘이 고르게 유지됩니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: sharing the fingertip force out among the joints ----------

const JOINT_BEATS = 5

/** a two-link arm seen from the side: `side` pushes sideways on a wall, otherwise it presses down on the floor */
function ArmPose({ ox, side, opacity, motor, share }: { ox: number; side: boolean; opacity: number; motor: number; share: number }) {
  const s = { x: ox - 80, y: 110 }
  const e = { x: ox + 80, y: 110 }
  const h = { x: ox + 80, y: 200 }
  const elbowShare = side ? 5 : 0
  return (
    <g opacity={opacity}>
      {side ? (
        <line x1={h.x + 90} y1={150} x2={h.x + 90} y2={250} stroke={ANIM.muted} strokeWidth={4} strokeLinecap="round" />
      ) : (
        <line x1={h.x - 70} y1={h.y + 78} x2={h.x + 70} y2={h.y + 78} stroke={ANIM.muted} strokeWidth={4} strokeLinecap="round" />
      )}
      <line x1={s.x} y1={s.y} x2={e.x} y2={e.y} stroke={ANIM.muted} strokeWidth={8} strokeLinecap="round" />
      <line x1={e.x} y1={e.y} x2={h.x} y2={h.y} stroke={ANIM.muted} strokeWidth={8} strokeLinecap="round" />
      <rect x={h.x - 14} y={h.y - 6} width={28} height={14} rx={4} fill={ANIM.card} stroke={ANIM.text} strokeWidth={2} />
      {[s, e].map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={9} fill={ANIM.card} stroke={motor > 0.5 ? ANIM.accent : ANIM.muted} strokeWidth={2.5} />
      ))}
      {side ? (
        <>
          <Arrow d={line(h.x + 18, h.y, h.x + 84, h.y)} t={1} color={ANIM.accent} width={5} />
          <text x={h.x + 52} y={h.y - 14} textAnchor="middle" fill={ANIM.accent} fontSize={13}>
            손끝 힘
          </text>
        </>
      ) : (
        <>
          <Arrow d={line(h.x, h.y + 16, h.x, h.y + 72)} t={1} color={ANIM.accent} width={5} />
          <text x={h.x + 12} y={h.y + 50} fill={ANIM.accent} fontSize={13}>
            손끝 힘
          </text>
        </>
      )}
      <g opacity={motor}>
        <text x={s.x} y={s.y - 52} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
          모터
        </text>
        <text x={e.x} y={e.y - 52} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
          모터
        </text>
      </g>
      <Arrow d={arc(s.x - 26, s.y - 20, s.x + 26, s.y - 20, -26)} t={share} color={ANIM.accent} width={5} />
      {elbowShare > 0 ? (
        <Arrow d={arc(e.x - 26, e.y - 20, e.x + 26, e.y - 20, -26)} t={share} color={ANIM.accent} width={elbowShare} />
      ) : (
        <text x={e.x} y={e.y - 24} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={share}>
          몫 없음
        </text>
      )}
    </g>
  )
}

function Joints({ f }: { f: number }) {
  const armIn = beat(f, 0, 30)
  const motor = beat(f, 1, 30)
  const share = beat(f, 2, 50)
  const other = beat(f, 3, 50)
  const flow = beat(f, 4, 30)
  const armsOut = 1 - flow
  const chip = (i: number) => 100 + i * 235
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <ArmPose ox={400 - 200 * other} side={false} opacity={armIn * armsOut} motor={motor} share={share} />
        <ArmPose ox={600} side opacity={other * armsOut} motor={motor} share={other} />
        <g opacity={other * armsOut}>
          <text x={200} y={304} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            아래로 누를 때
          </text>
          <text x={600} y={304} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            옆으로 밀 때
          </text>
        </g>
        <g opacity={flow}>
          {['손끝 힘', '관절 몫', '모터'].map((label, i) => (
            <Chip key={label} x={chip(i)} y={130} w={130} h={56} label={label} size={20} lit={i === 1 ? 1 : 0} />
          ))}
          <Arrow d={line(chip(0) + 134, 158, chip(1) - 4, 158)} t={flow} color={ANIM.accent} />
          <Arrow d={line(chip(1) + 134, 158, chip(2) - 4, 158)} t={flow} color={ANIM.accent} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '이제 손끝이 낼 힘이 정해졌습니다' },
          { from: 1 * BEAT, text: '그런데 팔을 움직이는 것은 관절마다 달린 모터입니다' },
          { from: 2 * BEAT, text: '손끝 힘 하나를 관절마다 얼마씩 낼지로 바꿔야 합니다' },
          { from: 3 * BEAT, text: '팔 자세와 힘의 방향이 달라지면 관절마다 맡는 몫도 달라집니다' },
          { from: 4 * BEAT, text: '그래서 손끝 힘을 먼저 정하고, 관절 몫으로 바꿔 모터에 보냅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: noticing a collision ----------

const COLLISION_BEATS = 4

function Collision({ f }: { f: number }) {
  const expectIn = beat(f, 0, 30)
  const actualIn = beat(f, 1, 30)
  const personIn = beat(f, 2, 20)
  const lineIn = beat(f, 3, 30)
  const handX = lerp(100, 330, fade(f, 20, 200))
  const personX = lerp(560, 390, fade(f, 2 * BEAT + 10, 2 * BEAT + 70))
  const actual = 30 + 125 * fade(f, 2 * BEAT + 70, 4 * BEAT - 10)
  const stopped = fade(f, 400, 420)
  const base = 280
  const limit = 100
  const over = actual > limit
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <line x1={40} y1={250} x2={460} y2={250} stroke={ANIM.muted} strokeWidth={3} strokeLinecap="round" />
        <Hand x={handX} bottom={210} sx={100} lit={stopped} />
        <text x={handX} y={238} textAnchor="middle" fill={ANIM.object} fontSize={18} opacity={stopped}>
          멈춤
        </text>
        <g opacity={personIn} stroke={ANIM.text} strokeWidth={4} strokeLinecap="round" fill="none">
          <circle cx={personX} cy={160} r={12} fill={ANIM.card} />
          <line x1={personX} y1={172} x2={personX} y2={222} />
          <line x1={personX} y1={222} x2={personX - 12} y2={250} />
          <line x1={personX} y1={222} x2={personX + 12} y2={250} />
          <line x1={personX} y1={186} x2={personX - 26} y2={200} />
        </g>
        <line x1={500} y1={base} x2={730} y2={base} stroke={ANIM.muted} strokeWidth={2} />
        <g opacity={expectIn}>
          <rect x={540} y={base - 30} width={56} height={30} rx={4} fill={ANIM.muted} />
          <text x={568} y={base + 22} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            계산한 힘
          </text>
        </g>
        <g opacity={actualIn}>
          <rect x={650} y={base - actual} width={56} height={actual} rx={4} fill={over ? ANIM.object : ANIM.accent} />
          <text x={678} y={base + 22} textAnchor="middle" fill={ANIM.accent} fontSize={13}>
            잰 힘
          </text>
        </g>
        <g opacity={lineIn}>
          <line x1={510} y1={base - limit} x2={730} y2={base - limit} stroke={ANIM.object} strokeWidth={1.5} strokeDasharray="6 6" />
          <text x={512} y={base - limit - 8} fill={ANIM.object} fontSize={13}>
            멈추는 선
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '팔은 움직일 때 모터가 낼 힘을 미리 계산해 둡니다' },
          { from: 1 * BEAT, text: '허공에서는 실제로 잰 힘이 계산한 값과 같습니다' },
          { from: 2 * BEAT, text: '무언가에 부딪히면 실제 힘이 계산보다 커집니다' },
          { from: 3 * BEAT, text: '그 차이가 정해 둔 선을 넘으면 충돌로 보고 팔을 멈춥니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 6: changing the softness, a learned choice, and the name ----------

const TUNING_BEATS = 5
const DESK = 222
const HOLE = { left: 390, right: 430, bottom: 264, chamfer: 8 }

function Tuning({ f }: { f: number }) {
  const pinOut = 1 - beat(f, 3, 20)
  const stiffIn = beat(f, 1, 30)
  const ghostIn = beat(f, 1, 30)
  const chain = beat(f, 3, 20) * (1 - beat(f, 4, 20))
  const name = beat(f, 4, 20)
  const px = lerp(150, 398, fade(f, BEAT + 10, BEAT + 90)) + 12 * fade(f, 2 * BEAT + 45, 2 * BEAT + 85)
  const py = 172 + 55 * fade(f, 2 * BEAT + 10, 2 * BEAT + 45) + 17 * fade(f, 2 * BEAT + 45, 2 * BEAT + 85)
  const level = lerp(0.9, 0.2, fade(f, 2 * BEAT + 10, 2 * BEAT + 50))
  const chip = (i: number) => 40 + i * 190
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={pinOut}>
          <g stroke={ANIM.muted} strokeWidth={4} strokeLinecap="round" fill="none">
            <path d={`M 40 ${DESK} L ${HOLE.left - HOLE.chamfer} ${DESK} L ${HOLE.left} ${DESK + 10} L ${HOLE.left} ${HOLE.bottom} L ${HOLE.right} ${HOLE.bottom} L ${HOLE.right} ${DESK + 10} L ${HOLE.right + HOLE.chamfer} ${DESK} L 760 ${DESK}`} />
          </g>
          <rect x={386} y={138} width={24} height={34} rx={3} fill="none" stroke={ANIM.accent} strokeWidth={1.5} strokeDasharray="5 4" opacity={ghostIn * (1 - beat(f, 2, 40))} />
          <line x1={SHOULDER.x} y1={SHOULDER.y} x2={px} y2={py - 60} stroke={ANIM.muted} strokeWidth={6} strokeLinecap="round" />
          <circle cx={SHOULDER.x} cy={SHOULDER.y} r={7} fill={ANIM.card} stroke={ANIM.muted} strokeWidth={2} />
          <rect x={px - 12} y={py - 34} width={24} height={34} rx={3} fill={ANIM.object} />
          <Chip x={px - 30} y={py - 60} w={60} h={26} label="손끝" size={14} />
          <Gauge x={560} y={96} level={level} label="옆 방향 용수철 세기" opacity={stiffIn} />
        </g>
        <g opacity={chain}>
          {['학습한 모델', '목표 + 세기', '용수철 제어', '모터'].map((label, i) => (
            <Chip key={label} x={chip(i)} y={120} w={150} h={56} label={label} size={19} lit={i === 0 ? 1 : 0} />
          ))}
          {[0, 1, 2].map((i) => (
            <Arrow key={i} d={line(chip(i) + 154, 148, chip(i + 1) - 4, 148)} t={1} color={ANIM.accent} width={2} />
          ))}
          <text x={chip(1) + 75} y={214} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            천천히
          </text>
          <text x={chip(2) + 75} y={214} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            아주 빠르게
          </text>
          {[0, 1].map((i) => (
            <line key={i} x1={chip(1) + 52 + i * 46} y1={228} x2={chip(1) + 52 + i * 46} y2={244} stroke={ANIM.accent} strokeWidth={2} />
          ))}
          {Array.from({ length: 14 }, (_, i) => (
            <line key={i} x1={chip(2) + 14 + i * 9} y1={228} x2={chip(2) + 14 + i * 9} y2={244} stroke={ANIM.accent} strokeWidth={2} />
          ))}
        </g>
        <g opacity={name}>
          <Chip x={186} y={96} w={68} h={26} label="손끝" size={14} />
          <path d={springPath(220, 122, 270)} fill="none" stroke={ANIM.accent} strokeWidth={2} strokeLinejoin="round" />
          <circle cx={220} cy={270} r={6} fill={ANIM.bg} stroke={ANIM.accent} strokeWidth={2} />
          <text x={236} y={275} fill={ANIM.accent} fontSize={14}>
            목표
          </text>
          <Arrow d={line(290, 196, 426, 196)} t={name} color={ANIM.accent} />
          <Chip x={440} y={164} w={290} h={64} label="impedance control" size={24} lit={1} />
          <text x={585} y={256} textAnchor="middle" fill={ANIM.muted} fontSize={15}>
            용수철처럼 힘을 내는 제어
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '이번에는 구멍에 핀을 꽂는 일을 해 봅시다' },
          { from: 1 * BEAT, text: '구멍 위로 옮기는 동안에는 용수철을 단단하게 해서 빠르고 정확하게 갑니다' },
          { from: 2 * BEAT, text: '꽂는 순간에는 옆 방향을 무르게 해서, 구멍이 조금 어긋나도 미끄러져 들어갑니다' },
          { from: 3 * BEAT, text: '이 목표와 용수철 세기를 학습한 모델이 고르게 할 수도 있습니다' },
          { from: 4 * BEAT, text: '이렇게 용수철처럼 힘을 내는 제어를 impedance control 이라고 부릅니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '닦기의 문제', beats: PROBLEM_BEATS, Scene: Problem },
  { title: '단단한 제어', beats: STIFF_BEATS, Scene: Stiff },
  { title: '가상 용수철', beats: SPRING_BEATS, Scene: SoftSpring },
  { title: '손끝 힘을 관절로', beats: JOINT_BEATS, Scene: Joints },
  { title: '충돌 알아채기', beats: COLLISION_BEATS, Scene: Collision },
  { title: '세기 바꾸기', beats: TUNING_BEATS, Scene: Tuning },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function ImpedanceControlIntro() {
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
  component: ImpedanceControlIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
