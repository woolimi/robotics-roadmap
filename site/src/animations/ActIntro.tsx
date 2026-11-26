import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole ACT lesson told without a single number or formula: a person drives two small arms and the two big ALOHA
// arms copy them while the camera and joint angles are recorded → deciding one step at a time lets small slips pile up
// → deciding a whole run of steps at once (action chunking) → demonstrations that differ although the photo is the same,
// and the note z that tells them apart while learning and is held fixed when the robot moves → what ACT reads, asks and
// outputs. One example runs through it: the right arm picks the red cube and hands it to the left arm. One beat is one
// caption; nothing moves that the caption does not talk about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

type P = { x: number; y: number }
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const lerpP = (a: P, b: P, t: number): P => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) })
const ease = (t: number) => t * t * (3 - 2 * t)

// ---------- the two-armed robot and the cube ----------

/** two-link arm: where the elbow is when the hand reaches `target`, elbow kept above the line */
function reach(base: P, l1: number, l2: number, target: P) {
  const dx = target.x - base.x
  const dy = target.y - base.y
  const d = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(l1 - l2) + 1), l1 + l2 - 1)
  const a = Math.atan2(dy, dx)
  const b = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))
  const up = { x: base.x + l1 * Math.cos(a - b), y: base.y + l1 * Math.sin(a - b) }
  const down = { x: base.x + l1 * Math.cos(a + b), y: base.y + l1 * Math.sin(a + b) }
  return { elbow: up.y < down.y ? up : down, hand: { x: base.x + d * Math.cos(a), y: base.y + d * Math.sin(a) } }
}

function Arm({ base, l1, l2, target, color, width }: { base: P; l1: number; l2: number; target: P; color: string; width: number }) {
  const { elbow, hand } = reach(base, l1, l2, target)
  return (
    <g>
      <polyline points={`${base.x},${base.y} ${elbow.x},${elbow.y} ${hand.x},${hand.y}`} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={base.x} cy={base.y} r={width + 1} fill={ANIM.card} stroke={color} strokeWidth={1.5} />
      <circle cx={elbow.x} cy={elbow.y} r={width / 2 + 1} fill={ANIM.bg} stroke={color} strokeWidth={1.5} />
      <circle cx={hand.x} cy={hand.y} r={width / 2 + 2} fill={color} />
    </g>
  )
}

const FOLLOWER = { left: { x: 450, y: 272 } as P, right: { x: 650, y: 272 } as P, l1: 75, l2: 65 }
const LEADER = { left: { x: 70, y: 272 } as P, right: { x: 170, y: 272 } as P, scale: 0.55 }
const R_HOME: P = { x: 590, y: 205 }
const L_HOME: P = { x: 495, y: 210 }
const CUBE_AT: P = { x: 560, y: 262 }
const R_MEET: P = { x: 535, y: 200 }
const L_MEET: P = { x: 512, y: 205 }

/** the pick-and-hand-over, `t` from 0 (arms at home, cube on the table) to 1 (cube handed over) */
function pickPose(t: number) {
  const reachCube = ease(fade(t, 0, 0.3))
  const carry = ease(fade(t, 0.45, 0.85))
  const right = t < 0.45 ? lerpP(R_HOME, CUBE_AT, reachCube) : lerpP(CUBE_AT, R_MEET, carry)
  const left = lerpP(L_HOME, L_MEET, carry)
  return { left, right, cube: t < 0.45 ? CUBE_AT : right }
}

function Cube({ at, opacity = 1 }: { at: P; opacity?: number }) {
  return <rect x={at.x - 9} y={at.y - 9} width={18} height={18} rx={2} fill={ANIM.object} opacity={opacity} />
}

function Aloha({ left, right, cube, follower = 1, leader = 0 }: { left: P; right: P; cube: P; follower?: number; leader?: number }) {
  const lb = LEADER.left
  const rb = LEADER.right
  return (
    <g>
      <line x1={420} y1={274} x2={700} y2={274} stroke={ANIM.border} strokeWidth={2} opacity={follower} />
      <g opacity={leader}>
        <line x1={40} y1={274} x2={210} y2={274} stroke={ANIM.border} strokeWidth={2} />
        <Arm base={lb} l1={75 * LEADER.scale} l2={65 * LEADER.scale} target={{ x: lb.x + (left.x - FOLLOWER.left.x) * LEADER.scale, y: lb.y + (left.y - FOLLOWER.left.y) * LEADER.scale }} color={ANIM.muted} width={4} />
        <Arm base={rb} l1={75 * LEADER.scale} l2={65 * LEADER.scale} target={{ x: rb.x + (right.x - FOLLOWER.right.x) * LEADER.scale, y: rb.y + (right.y - FOLLOWER.right.y) * LEADER.scale }} color={ANIM.muted} width={4} />
      </g>
      <g opacity={follower}>
        <Arm base={FOLLOWER.left} l1={FOLLOWER.l1} l2={FOLLOWER.l2} target={left} color={ANIM.text} width={7} />
        <Arm base={FOLLOWER.right} l1={FOLLOWER.l1} l2={FOLLOWER.l2} target={right} color={ANIM.text} width={7} />
        <Cube at={cube} />
      </g>
    </g>
  )
}

/** a small eye: the moment the robot looks and decides */
function Eye({ x, y, opacity = 1, lit = 0 }: { x: number; y: number; opacity?: number; lit?: number }) {
  const c = lit > 0 ? ANIM.accent : ANIM.muted
  return (
    <g opacity={opacity}>
      <ellipse cx={x} cy={y} rx={11} ry={7} fill={ANIM.card} stroke={c} strokeWidth={1.5 + lit} />
      <circle cx={x} cy={y} r={3} fill={c} />
    </g>
  )
}

// ---------- chapter 1: demonstrations ----------

const DEMO_BEATS = 5

function Demo({ f }: { f: number }) {
  let wiggle = 1 - fade(f, 2 * BEAT, 2 * BEAT + 20)
  let t = fade(f, 2 * BEAT + 10, 3 * BEAT - 10)
  if (f >= 4 * BEAT) {
    const cycle = ((f - 4 * BEAT) % 110) / 110
    t = fade(cycle, 0.05, 0.92)
    wiggle = 0
  }
  const p = pickPose(t)
  const left = { x: p.left.x + Math.sin(f / 18) * 12 * wiggle, y: p.left.y + Math.sin(f / 13 + 1) * 8 * wiggle }
  const right = { x: p.right.x + Math.sin(f / 15 + 2) * 10 * wiggle, y: p.right.y + Math.sin(f / 11) * 9 * wiggle }
  const cube = t < 0.45 ? p.cube : right
  const follower = beat(f, 1, 30)
  const record = beat(f, 3, 30)
  const learn = beat(f, 4, 30)
  const cards = (dx: number, dy: number, op: number) => (
    <g opacity={op}>
      <rect x={330 + dx} y={56 + dy} width={100} height={64} rx={8} fill={ANIM.card} stroke={ANIM.border} />
      <rect x={400 + dx} y={74 + dy} width={14} height={14} rx={2} fill={ANIM.object} />
      <rect x={346 + dx} y={96 + dy} width={26} height={16} rx={3} fill="none" stroke={ANIM.text} strokeWidth={2} />
      <rect x={450 + dx} y={56 + dy} width={100} height={64} rx={8} fill={ANIM.card} stroke={ANIM.border} />
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={462 + dx} y={66 + dy + i * 12} width={[60, 44, 72, 32][i]} height={6} rx={3} fill={ANIM.accent} />
      ))}
    </g>
  )
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Aloha left={left} right={right} cube={cube} follower={follower} leader={f >= 4 * BEAT ? 0.25 : 1} />
        <text x={125} y={296} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
          사람이 움직이는 팔
        </text>
        <text x={550} y={296} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={follower}>
          로봇 팔
        </text>
        <Arrow d={line(232, 232, 418, 232)} t={fade(f, BEAT + 10, BEAT + 50)} color={ANIM.accent} width={1.5} />
        <text x={325} y={222} textAnchor="middle" fill={ANIM.accent} fontSize={13} opacity={beat(f, 1, 50)}>
          그대로 따라 합니다
        </text>
        {learn > 0 && cards(16, 16, learn * 0.5)}
        {learn > 0 && cards(8, 8, learn * 0.7)}
        {cards(0, 0, record)}
        <text x={330} y={48} fill={ANIM.muted} fontSize={13} opacity={record}>
          카메라 사진
        </text>
        <text x={450} y={48} fill={ANIM.muted} fontSize={13} opacity={record}>
          팔 자세
        </text>
        <text x={570} y={96} fill={ANIM.accent} fontSize={14} opacity={learn}>
          시연 모음
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '사람이 작은 조종용 팔 두 개를 움직입니다' },
          { from: 1 * BEAT, text: '큰 로봇 팔 두 개가 그 움직임을 그대로 따라 합니다' },
          { from: 2 * BEAT, text: '이렇게 팔로 큐브를 집어 다른 팔에 건네는 시연을 합니다' },
          { from: 3 * BEAT, text: '시연하는 동안 카메라 사진과 팔의 자세를 함께 기록합니다' },
          { from: 4 * BEAT, text: '로봇은 이 시연을 모아 놓고 같은 일을 하도록 배웁니다' },
        ]}
      />
    </>
  )
}

// ---------- the path of the gripper, shared by chapters 2 and 3 ----------

const TRACK = { x0: 90, x1: 680, n: 8 }
const dotX = (i: number) => TRACK.x0 + (i * (TRACK.x1 - TRACK.x0)) / (TRACK.n - 1)
const demoY = (i: number) => {
  const t = i / (TRACK.n - 1)
  return 230 - 240 * t * (1 - t)
}
const SLIP = [0, 3, 8, 15, 25, 38, 50, 60]
const PATH_D = `M ${TRACK.x0} 230 Q ${(TRACK.x0 + TRACK.x1) / 2} 110 ${TRACK.x1} 230`

function Track({ label = true }: { label?: boolean }) {
  return (
    <g>
      <path d={PATH_D} fill="none" stroke={ANIM.muted} strokeWidth={1.5} strokeDasharray="5 5" />
      <rect x={TRACK.x1 - 11} y={236} width={22} height={22} rx={3} fill={ANIM.object} />
      <text x={TRACK.x1 + 18} y={252} fill={ANIM.muted} fontSize={13}>
        큐브
      </text>
      <text x={TRACK.x0} y={278} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
        집게
      </text>
      {label && (
        <g>
          <line x1={40} y1={50} x2={64} y2={50} stroke={ANIM.muted} strokeWidth={1.5} strokeDasharray="5 5" />
          <text x={72} y={54} fill={ANIM.muted} fontSize={13}>
            시연에서 집게가 지나간 길
          </text>
        </g>
      )}
    </g>
  )
}

// ---------- chapter 2: one step at a time ----------

const SLIP_BEATS = 5

function OneStep({ f }: { f: number }) {
  const appear = (i: number) => fade(f, 14 + i * 12, 30 + i * 12)
  const slip = 0.15 * ease(fade(f, BEAT, BEAT + 40)) + 0.55 * fade(f, 2 * BEAT, 2 * BEAT + 90) + 0.3 * fade(f, 3 * BEAT, 3 * BEAT + 60)
  const lost = beat(f, 4, 30)
  const y = (i: number) => demoY(i) + SLIP[i] * slip
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Track />
        {Array.from({ length: TRACK.n }, (_, i) => (
          <g key={i}>
            <line x1={dotX(i)} y1={78} x2={dotX(i)} y2={y(i) - 6} stroke={ANIM.border} strokeWidth={1} opacity={appear(i)} />
            <Eye x={dotX(i)} y={68} opacity={appear(i)} />
            {slip > 0.001 && i > 0 && <line x1={dotX(i)} y1={demoY(i)} x2={dotX(i)} y2={y(i)} stroke={ANIM.object} strokeWidth={2} />}
            <circle cx={dotX(i)} cy={y(i)} r={6} fill={i === TRACK.n - 1 && slip > 0.9 ? ANIM.object : ANIM.accent} opacity={appear(i)} />
          </g>
        ))}
        <text x={dotX(TRACK.n - 1) - 20} y={y(TRACK.n - 1) + 6} textAnchor="end" fill={ANIM.object} fontSize={26} fontWeight={600} opacity={lost}>
          ?
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '예전 방식은 한 걸음 볼 때마다 한 걸음만 정합니다' },
          { from: 1 * BEAT, text: '그런데 걸음마다 시연에서 아주 조금씩 어긋납니다' },
          { from: 2 * BEAT, text: '어긋난 자리에서 다음 걸음을 또 정하니, 어긋남이 쌓입니다' },
          { from: 3 * BEAT, text: '끝에 가면 큐브에서 한참 벗어나 있습니다' },
          { from: 4 * BEAT, text: '시연에 없던 자세라 어떻게 움직일지 몰라, 멈추기도 합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: many steps at once ----------

const CHUNK_BEATS = 7

function Chunks({ f }: { f: number }) {
  const first = beat(f, 1, 30)
  const move = ease(fade(f, 2 * BEAT, 3 * BEAT - 10))
  const second = fade(f, 3 * BEAT, 3 * BEAT + 30)
  const move2 = ease(fade(f, 3 * BEAT + 40, 4 * BEAT - 10))
  const calm = ease(fade(f, 4 * BEAT, 4 * BEAT + 50))
  const named = beat(f, 5, 30)
  const progress = 3 * move + 4 * move2 // dot index the marker has reached (0 .. 7)
  const y = (i: number) => demoY(i) + SLIP[i] * 0.12 * calm
  const lit = (i: number) => (progress >= i - 0.01 && (i === 0 ? first > 0 : i <= 3 ? move > 0 : move2 > 0) ? 1 : 0)
  const markerX = lerp(dotX(Math.floor(Math.min(progress, 6.999))), dotX(Math.floor(Math.min(progress, 6.999)) + 1), progress - Math.floor(Math.min(progress, 6.999)))
  const markerY = lerp(y(Math.floor(Math.min(progress, 6.999))), y(Math.floor(Math.min(progress, 6.999)) + 1), progress - Math.floor(Math.min(progress, 6.999)))
  const bracket = (i0: number, i1: number, op: number) => (
    <rect x={dotX(i0) - 22} y={146} width={dotX(i1) - dotX(i0) + 44} height={110} rx={12} fill="none" stroke={ANIM.accent} strokeWidth={1.5} opacity={op} />
  )
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Track />
        {Array.from({ length: TRACK.n }, (_, i) => (
          <circle key={i} cx={dotX(i)} cy={y(i)} r={6} fill={lit(i) > 0 ? ANIM.accent : ANIM.card} stroke={lit(i) > 0 ? ANIM.accent : ANIM.muted} strokeWidth={1.5} opacity={fade(f, 0 + i * 8, 20 + i * 8)} />
        ))}
        {calm > 0 && Array.from({ length: TRACK.n }, (_, i) => (i > 0 ? <line key={i} x1={dotX(i)} y1={demoY(i)} x2={dotX(i)} y2={y(i)} stroke={ANIM.object} strokeWidth={2} /> : null))}
        {bracket(0, 3, first)}
        {bracket(4, 7, second)}
        <Eye x={dotX(0)} y={68} opacity={first} lit={1} />
        <line x1={dotX(0)} y1={78} x2={dotX(0)} y2={y(0) - 8} stroke={ANIM.accent} strokeWidth={1} opacity={first} />
        <Eye x={dotX(4)} y={68} opacity={second} lit={1} />
        <line x1={dotX(4)} y1={78} x2={dotX(4)} y2={y(4) - 8} stroke={ANIM.accent} strokeWidth={1} opacity={second} />
        {move > 0 && move2 < 1 && <circle cx={markerX} cy={markerY} r={12} fill="none" stroke={ANIM.accent} strokeWidth={2.5} />}
        <text x={(dotX(0) + dotX(3)) / 2} y={138} textAnchor="middle" fill={ANIM.accent} fontSize={15} fontWeight={600} opacity={named}>
          action chunk
        </text>
        <text x={(dotX(4) + dotX(7)) / 2} y={138} textAnchor="middle" fill={ANIM.accent} fontSize={15} fontWeight={600} opacity={named}>
          action chunk
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '그래서 한 걸음이 아니라 여러 걸음을 한꺼번에 정합니다' },
          { from: 1 * BEAT, text: '한 번 보고, 앞으로 갈 여러 걸음을 묶어서 정해 둡니다' },
          { from: 2 * BEAT, text: '로봇은 그 묶음을 차례로 실행합니다' },
          { from: 3 * BEAT, text: '묶음을 다 쓰면 다시 보고, 다음 묶음을 정합니다' },
          { from: 4 * BEAT, text: '보고 정하는 횟수가 적으니, 어긋남이 덜 쌓입니다' },
          { from: 5 * BEAT, text: '이 묶음을 action chunk 라고 부릅니다' },
          { from: 6 * BEAT, text: '이렇게 정하는 방식은 action chunking 입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: demonstrations that differ ----------

const STYLE_BEATS = 8

const G = { x0: 170, x1: 560, top: 114, floor: 262 }
// three demonstrations of the same descent: they wait different lengths, then come down to the cube
const STYLES = [
  { start: 200, end: 246, color: ANIM.accent },
  { start: 270, end: 234, color: ANIM.text },
  { start: 340, end: 222, color: ANIM.muted },
]
const heightAt = (s: { start: number; end: number }, x: number) => lerp(G.top, s.end, ease(fade(x, s.start, s.start + 110)))
const curveD = (s: { start: number; end: number }) => {
  const pts: string[] = []
  for (let x = G.x0; x <= G.x1; x += 10) pts.push(`${pts.length ? 'L' : 'M'} ${x} ${heightAt(s, x).toFixed(1)}`)
  return pts.join(' ')
}
const averageD = () => {
  const pts: string[] = []
  for (let x = G.x0; x <= G.x1; x += 10) {
    const y = STYLES.reduce((sum, s) => sum + heightAt(s, x), 0) / STYLES.length
    pts.push(`${pts.length ? 'L' : 'M'} ${x} ${y.toFixed(1)}`)
  }
  return pts.join(' ')
}
// the path the robot draws when z is held fixed: its own waiting time, not a copy of any demonstration
const ROBOT = { start: 305, end: 228 }

function Styles({ f }: { f: number }) {
  const second = fade(f, BEAT, BEAT + 50)
  const photo = beat(f, 2, 30)
  const average = beat(f, 3, 40)
  const notes = beat(f, 4, 30)
  const named = beat(f, 5, 30)
  const fixed = beat(f, 6, 40)
  const robot = fade(f, 7 * BEAT, 7 * BEAT + 70)
  const chipY = [264, 232, 200] // tags in the same top-to-bottom order as the curves end
  const dim = 1 - 0.75 * fixed
  const draw = (t: number) => ({ pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - t })
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <line x1={G.x0} y1={G.top - 14} x2={G.x0} y2={G.floor} stroke={ANIM.border} strokeWidth={1.5} />
        <line x1={G.x0} y1={G.floor} x2={G.x1} y2={G.floor} stroke={ANIM.border} strokeWidth={1.5} />
        <rect x={G.x1 - 60} y={G.floor - 18} width={18} height={18} rx={2} fill={ANIM.object} />
        <text x={G.x0} y={G.top - 24} fill={ANIM.muted} fontSize={13}>
          큐브 쪽으로 내려가는 집게의 높이
        </text>
        <text x={G.x1} y={G.floor + 20} textAnchor="end" fill={ANIM.muted} fontSize={13}>
          시간
        </text>
        {STYLES.map((s, i) => (
          <path key={i} d={curveD(s)} fill="none" stroke={s.color} strokeWidth={2.5} strokeLinecap="round" opacity={(i === 0 ? 1 : second) * dim} />
        ))}
        <path d={averageD()} fill="none" stroke={ANIM.object} strokeWidth={2.5} strokeDasharray="3 6" strokeLinecap="round" opacity={average * (1 - notes * 0.85)} />
        <text x={G.x1 + 10} y={238} fill={ANIM.object} fontSize={13} opacity={average * (1 - notes)}>
          셋의 평균
        </text>
        <g opacity={photo}>
          <rect x={40} y={104} width={96} height={60} rx={8} fill={ANIM.card} stroke={ANIM.border} />
          <rect x={92} y={122} width={14} height={14} rx={2} fill={ANIM.object} />
          <rect x={56} y={140} width={24} height={14} rx={3} fill="none" stroke={ANIM.text} strokeWidth={2} />
          <text x={88} y={184} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            같은 사진
          </text>
        </g>
        <Arrow d={line(138, 126, 166, G.top)} t={photo} color={ANIM.accent} width={1.5} />
        {/* tags: one per demonstration while learning, one fixed value when the robot moves */}
        {STYLES.map((s, i) => (
          <g key={i} opacity={notes * (1 - fixed)}>
            <line x1={G.x1} y1={s.end} x2={G.x1 + 40} y2={chipY[i] + 14} stroke={s.color} strokeWidth={1.5} opacity={0.7} />
            <rect x={G.x1 + 40} y={chipY[i]} width={96} height={28} rx={9} fill={ANIM.card} stroke={s.color} strokeWidth={1.5} />
            <text x={G.x1 + 88} y={chipY[i] + 19} textAnchor="middle" fill={ANIM.text} fontSize={14} fontWeight={500}>
              {named > 0.5 ? 'z' : '쪽지'}
            </text>
          </g>
        ))}
        <text x={G.x1 + 88} y={178} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={notes * (1 - fixed)}>
          {named > 0.5 ? '시연을 보고 만듦' : '시연마다 하나씩'}
        </text>
        <g opacity={fixed}>
          <Chip x={G.x1 + 40} y={232} w={96} h={28} label="z 고정" size={14} lit={1} />
        </g>
        <path d={curveD(ROBOT)} fill="none" stroke={ANIM.accent} strokeWidth={3.5} strokeLinecap="round" {...draw(robot)} />
        <text x={G.x0 + 215} y={128} fill={ANIM.accent} fontSize={14} opacity={robot}>
          로봇의 움직임
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '큐브를 집으러 내려가는 움직임을 사람이 시연합니다' },
          { from: 1 * BEAT, text: '같은 일인데도 어떤 때는 바로, 어떤 때는 잠깐 기다렸다 내려갑니다' },
          { from: 2 * BEAT, text: '그런데 모델이 보는 사진은 세 번 모두 거의 같습니다' },
          { from: 3 * BEAT, text: '정답이 하나뿐이라 셋의 평균 같은 어정쩡한 움직임이 나올 수 있습니다' },
          { from: 4 * BEAT, text: '그래서 배울 때는 시연마다 "이번엔 이렇게 했다" 는 쪽지를 함께 줍니다' },
          { from: 5 * BEAT, text: '쪽지가 다르면 사진이 같아도 정답이 겹치지 않습니다' },
          { from: 5 * BEAT + 60, text: '이 쪽지를 z 라고 부릅니다' },
          { from: 6 * BEAT, text: '로봇이 움직일 때는 시연이 없어서, z 를 정해 둔 값 하나로 고정합니다' },
          { from: 7 * BEAT, text: '그러면 로봇은 늘 한 가지 방식으로 움직입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: ACT ----------

const ACT_BEATS = 5

function Act({ f }: { f: number }) {
  const inputs = beat(f, 0, 40)
  const layers = beat(f, 1, 40)
  const queries = beat(f, 2, 40)
  const answers = beat(f, 3, 40)
  const run = f >= 4 * BEAT
  const grid = { x: 50, y: 92, cols: 6, rows: 4, cell: 16 }
  const QUESTIONS = ['첫 걸음은?', '다음 걸음은?', '그다음은?', '…']
  // beat 4: the chunk is played step by step while the arms do the pick, then the robot looks again
  const cycle = ((f - 4 * BEAT) % 150) / 150
  const t = fade(cycle, 0.04, 0.88)
  const pose = pickPose(t)
  const cursor = fade(cycle, 0.04, 0.88)
  const looking = fade(cycle, 0.9, 0.96)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {!run && (
          <>
            <g opacity={inputs}>
              {Array.from({ length: grid.rows }, (_, r) =>
                Array.from({ length: grid.cols }, (_, c) => (
                  <rect key={`${r}${c}`} x={grid.x + c * grid.cell} y={grid.y + r * grid.cell} width={grid.cell - 2} height={grid.cell - 2} rx={2} fill={r === 1 && c === 4 ? ANIM.object : ANIM.card} stroke={ANIM.border} />
                )),
              )}
              <text x={grid.x} y={grid.y - 12} fill={ANIM.muted} fontSize={13}>
                카메라 사진 조각
              </text>
              <Chip x={grid.x} y={186} w={110} h={32} label="팔의 지금 자세" size={13} />
            </g>
            <Arrow d={line(172, 150, 232, 150)} t={layers} color={ANIM.muted} width={1.5} />
            <g opacity={layers}>
              {[3, 2, 1, 0].map((k) => (
                <rect key={k} x={236 + k * 6} y={96 - k * 6} width={150} height={120} rx={10} fill={ANIM.card} stroke={ANIM.border} />
              ))}
              <text x={311} y={150} textAnchor="middle" fill={ANIM.text} fontSize={16} fontWeight={500}>
                Transformer
              </text>
              <text x={311} y={172} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
                서로 정보를 주고받음
              </text>
            </g>
            <g opacity={queries}>
              {QUESTIONS.map((q, i) => (
                <Chip key={q} x={452} y={88 + i * 36} w={116} h={28} label={q} size={13} />
              ))}
            </g>
            <Arrow d={line(448, 150, 392, 150)} t={answers} color={ANIM.accent} />
            <text x={420} y={140} textAnchor="middle" fill={ANIM.accent} fontSize={12} opacity={answers}>
              답
            </text>
            <g opacity={answers}>
              <Arrow d={line(572, 150, 616, 150)} t={answers} color={ANIM.muted} width={1.5} />
              {Array.from({ length: 8 }, (_, i) => (
                <rect key={i} x={624} y={92 + i * 13} width={80} height={9} rx={3} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={1} />
              ))}
              <text x={664} y={208} textAnchor="middle" fill={ANIM.text} fontSize={13}>
                동작 한 묶음
              </text>
            </g>
          </>
        )}
        {run && (
          <>
            <Aloha left={pose.left} right={pose.right} cube={t < 0.45 ? pose.cube : pose.right} />
            <text x={550} y={296} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
              로봇 팔
            </text>
            {Array.from({ length: 12 }, (_, i) => (
              <rect key={i} x={110 + i * 46} y={94} width={38} height={10} rx={4} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={1} strokeOpacity={i / 12 < cursor ? 1 : 0.4} />
            ))}
            {Array.from({ length: 12 }, (_, i) => (
              <rect key={`f${i}`} x={110 + i * 46} y={94} width={38} height={10} rx={4} fill={ANIM.accent} opacity={i / 12 < cursor ? 0.85 : 0} />
            ))}
            <text x={110} y={84} fill={ANIM.muted} fontSize={13}>
              동작 한 묶음
            </text>
            <Eye x={704} y={68} opacity={looking > 0 ? 1 : 0.35} lit={looking} />
            <text x={704} y={88} textAnchor="middle" fill={ANIM.muted} fontSize={12}>
              다시 봄
            </text>
          </>
        )}
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: 'ACT 는 카메라 사진과 팔의 지금 자세를 읽습니다' },
          { from: 1 * BEAT, text: 'Transformer 층을 지나며 조각마다 다른 조각의 정보를 반영합니다' },
          { from: 2 * BEAT, text: '그다음 앞으로 할 걸음마다 "이 걸음은 어떻게 할까?" 질문을 한꺼번에 넣습니다' },
          { from: 3 * BEAT, text: '질문마다 답을 가져오고, 그 답들이 한 묶음의 동작이 됩니다' },
          { from: 4 * BEAT, text: '로봇은 이 묶음을 차례로 실행하다가, 다 쓰면 다시 보고 새 묶음을 정합니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '시연', beats: DEMO_BEATS, Scene: Demo },
  { title: '한 걸음씩 정하는 방식', beats: SLIP_BEATS, Scene: OneStep },
  { title: '여러 걸음의 묶음', beats: CHUNK_BEATS, Scene: Chunks },
  { title: '갈라진 시연', beats: STYLE_BEATS, Scene: Styles },
  { title: '로봇 ACT', beats: ACT_BEATS, Scene: Act },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function ActIntro() {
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
  component: ActIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
