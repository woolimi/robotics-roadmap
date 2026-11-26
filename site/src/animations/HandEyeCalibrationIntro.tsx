import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole Hand-Eye Calibration lesson told without a single number or formula, with one example from start to end: a
// robot arm with a camera on its wrist looks at a mark on the table, both the camera and the joint angles are right, yet
// the hand lands beside the mark → the missing piece is the position and direction of the camera on the hand, which a
// ruler cannot give (the lens centre hides inside the body, and a small tilt grows with distance) → moving the arm and
// comparing how far the hand moved (joint angles) with how far the camera moved (two photos) pins that piece down → which
// movements are enough (one axis, or moving without turning, is not) → checking the result on new poses, sending the hand
// to the mark again, and finally the name. One beat is one caption; nothing moves that the caption does not talk about.
// The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

type P = { x: number; y: number }

const rad = (d: number) => (d * Math.PI) / 180
/** a point given in the hand's own coordinates (x right, y down) as it lies in the scene */
const place = (x: number, y: number, rot: number, s: number, lx: number, ly: number): P => {
  const a = rad(rot)
  return { x: x + s * (lx * Math.cos(a) - ly * Math.sin(a)), y: y + s * (lx * Math.sin(a) + ly * Math.cos(a)) }
}
const tipOf = (x: number, y: number, rot = 0, s = 1) => place(x, y, rot, s, 0, 36)
const lensOf = (x: number, y: number, rot = 0, s = 1) => place(x, y, rot, s, 27, 24)
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const ease = (t: number) => t * t * (3 - 2 * t)

const TABLE_Y = 280
const BASE: P = { x: 70, y: TABLE_Y }

/** the elbow of a two-link arm that reaches `wrist` from the base, bending upward */
const elbowOf = (wrist: P): P => {
  const dx = wrist.x - BASE.x
  const dy = wrist.y - BASE.y
  const d = Math.hypot(dx, dy)
  const reach = d * 0.58
  const h = Math.sqrt(Math.max(0, reach * reach - (d / 2) * (d / 2)))
  return { x: BASE.x + dx / 2 + (h * dy) / d, y: BASE.y + dy / 2 - (h * dx) / d }
}

function Arm({ wrist, opacity = 1 }: { wrist: P; opacity?: number }) {
  const e = elbowOf(wrist)
  return (
    <g opacity={opacity}>
      <rect x={BASE.x - 30} y={TABLE_Y - 12} width={60} height={12} rx={3} fill={ANIM.card} stroke={ANIM.border} />
      <polyline points={`${BASE.x},${BASE.y - 6} ${e.x},${e.y} ${wrist.x},${wrist.y}`} fill="none" stroke={ANIM.border} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={e.x} cy={e.y} r={6} fill={ANIM.card} stroke={ANIM.muted} strokeWidth={1.5} />
      <circle cx={BASE.x} cy={BASE.y - 6} r={6} fill={ANIM.card} stroke={ANIM.muted} strokeWidth={1.5} />
    </g>
  )
}

/** the gripper with a small camera on its side; `lit` strengthens the camera's accent border */
function Hand({ x, y, rot = 0, s = 1, opacity = 1, lit = 0 }: { x: number; y: number; rot?: number; s?: number; opacity?: number; lit?: number }) {
  return (
    <g opacity={opacity} transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
      <line x1={7} y1={0} x2={18} y2={10} stroke={ANIM.muted} strokeWidth={2} strokeLinecap="round" />
      <g stroke={ANIM.text} strokeWidth={3} strokeLinecap="round">
        <line x1={-8} y1={10} x2={8} y2={10} />
        <line x1={-8} y1={10} x2={-8} y2={36} />
        <line x1={8} y1={10} x2={8} y2={36} />
      </g>
      <circle r={7} fill={ANIM.card} stroke={ANIM.text} strokeWidth={2} />
      <rect x={16} y={4} width={22} height={20} rx={4} fill={ANIM.card} stroke={lit > 0 ? ANIM.accent : ANIM.muted} strokeWidth={1.5 + lit} />
      <circle cx={27} cy={24} r={3.5} fill={ANIM.accent} />
    </g>
  )
}

/** what the camera sees: a thin wedge from the lens to a point */
function Cone({ from, to, opacity = 1 }: { from: P; to: P; opacity?: number }) {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const d = Math.hypot(dx, dy) || 1
  const nx = (-dy / d) * 16
  const ny = (dx / d) * 16
  return <polygon points={`${from.x},${from.y} ${to.x + nx},${to.y + ny} ${to.x - nx},${to.y - ny}`} fill={ANIM.accent} opacity={0.14 * opacity} />
}

function Table({ opacity = 1 }: { opacity?: number }) {
  return <line x1={40} y1={TABLE_Y} x2={760} y2={TABLE_Y} stroke={ANIM.border} strokeWidth={2} opacity={opacity} />
}

function Mark({ x, y = TABLE_Y, opacity = 1, label = true }: { x: number; y?: number; opacity?: number; label?: boolean }) {
  return (
    <g opacity={opacity}>
      <rect x={x - 22} y={y - 6} width={44} height={6} rx={1.5} fill={ANIM.object} />
      {label && (
        <text x={x} y={y + 18} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
          표식
        </text>
      )}
    </g>
  )
}

const Dot = ({ p, color = ANIM.accent, r = 5, opacity = 1 }: { p: P; color?: string; r?: number; opacity?: number }) => (
  <circle cx={p.x} cy={p.y} r={r} fill={color} opacity={opacity} />
)

const Label = ({ x, y, text, color = ANIM.muted, anchor = 'middle', opacity = 1, size = 14 }: { x: number; y: number; text: string; color?: string; anchor?: 'start' | 'middle' | 'end'; opacity?: number; size?: number }) => (
  <text x={x} y={y} textAnchor={anchor} fill={color} fontSize={size} opacity={opacity}>
    {text}
  </text>
)

// ---------- chapter 1: both are right, the hand still misses ----------

const MARK1 = 560
const START: P = { x: 330, y: 130 }
const MISS: P = { x: 520, y: 246 }
const HIT: P = { x: 560, y: 246 }
const MISMATCH_BEATS = 7

function Mismatch({ f }: { f: number }) {
  const seen = beat(f, 1)
  const known = beat(f, 2)
  const sendArrow = fade(f, 3 * BEAT, 3 * BEAT + 30)
  const move = ease(fade(f, 3 * BEAT + 30, 4 * BEAT - 10))
  const miss = beat(f, 4)
  const ask = beat(f, 5)
  const link = beat(f, 6)
  const w: P = { x: mix(START.x, MISS.x, move), y: mix(START.y, MISS.y, move) }
  const tip = tipOf(w.x, w.y)
  const lens = lensOf(w.x, w.y)
  const startTip = tipOf(START.x, START.y)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Table />
        <Arm wrist={w} opacity={fade(f, 0, 20)} />
        <Mark x={MARK1} opacity={fade(f, 0, 20)} />
        <Hand x={w.x} y={w.y} opacity={fade(f, 0, 20)} lit={link} />
        <Cone from={lens} to={{ x: MARK1, y: TABLE_Y }} opacity={seen} />
        {/* beat 1: the camera's reading of the mark */}
        <g opacity={seen * (1 - beat(f, 3))}>
          <Dot p={{ x: MARK1, y: TABLE_Y - 14 }} />
          <Label x={MARK1} y={TABLE_Y - 26} text="카메라가 본 자리" color={ANIM.accent} />
        </g>
        {/* beat 2: the hand tip as the joint angles give it */}
        <g opacity={known * (1 - beat(f, 3))}>
          <Dot p={startTip} />
          <Label x={startTip.x - 16} y={startTip.y + 6} text="관절로 계산한 손 끝" color={ANIM.accent} anchor="end" />
        </g>
        {/* beat 3: join the two and send the hand */}
        <g opacity={1 - beat(f, 4)}>
          <Arrow d={arc(startTip.x, startTip.y, MARK1, TABLE_Y - 16, 30)} t={sendArrow} color={ANIM.accent} />
        </g>
        {/* beat 4: it lands beside the mark */}
        <g opacity={miss * (1 - ask)}>
          <Arrow d={line(tip.x + 2, TABLE_Y + 10, MARK1 - 24, TABLE_Y + 10)} t={miss} color={ANIM.object} width={2} head={false} />
          <Label x={(tip.x + MARK1) / 2 - 10} y={TABLE_Y + 30} text="어긋남" color={ANIM.object} />
        </g>
        <g opacity={ask * (1 - link)}>
          <text x={w.x + 80} y={w.y - 4} fill={ANIM.accent} fontSize={34} fontWeight={600}>
            ?
          </text>
        </g>
        {/* beat 6: the piece that is wrong */}
        <g opacity={link}>
          <Arrow d={line(w.x + 10, w.y + 8, lens.x - 6, lens.y - 8)} t={link} color={ANIM.accent} width={4} head={false} />
          <Label x={w.x + 48} y={w.y - 8} text="손 → 카메라" color={ANIM.accent} anchor="start" />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '손목에 카메라를 단 로봇 팔이 책상 위의 표식을 봅니다' },
          { from: 1 * BEAT, text: '카메라가 잰 표식의 자리는 정확합니다' },
          { from: 2 * BEAT, text: '관절 각도로 계산한 손끝의 자리도 정확하지요' },
          { from: 3 * BEAT, text: '두 값을 이어서 손을 표식 위로 보내 봅시다' },
          { from: 4 * BEAT, text: '그런데 손가락이 표식 옆에 내려앉습니다' },
          { from: 5 * BEAT, text: '카메라도 맞고 관절 계산도 맞는데, 어디가 틀렸을까요?' },
          { from: 6 * BEAT, text: '틀린 곳은 둘을 이어 주는 값, 손에서 카메라까지의 위치와 방향입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: a ruler cannot give it ----------

const CY = 205
const RULER_BEATS = 5
const LENS2: P = { x: 110 + 90 * Math.cos(rad(6)), y: CY + 90 * Math.sin(rad(6)) }
const FAR_X = 690
const rayY = (x: number) => LENS2.y + (x - LENS2.x) * Math.tan(rad(6))

function Ruler({ f }: { f: number }) {
  const ruler = beat(f, 0)
  const lens = beat(f, 1)
  const tilt = ease(fade(f, 2 * BEAT, 2 * BEAT + 50))
  const rays = beat(f, 2, 50)
  const near = beat(f, 3)
  const far = beat(f, 4)
  const NEAR_X = 300
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Chip x={40} y={CY - 24} w={70} h={48} label="손" size={17} />
        <g transform={`rotate(${6 * tilt} 110 ${CY})`}>
          <rect x={110} y={CY - 28} width={90} height={56} rx={8} fill={ANIM.card} stroke={ANIM.muted} strokeWidth={1.5} />
          <circle cx={190} cy={CY} r={10} fill={ANIM.bg} stroke={ANIM.accent} strokeWidth={2} />
          <circle cx={150} cy={CY} r={15} fill="none" stroke={ANIM.accent} strokeWidth={2} strokeDasharray="4 4" opacity={lens} />
          <circle cx={150} cy={CY} r={2.5} fill={ANIM.accent} opacity={lens} />
        </g>
        <g opacity={ruler * (1 - 0.6 * lens)}>
          <rect x={90} y={CY + 52} width={150} height={16} rx={2} fill={ANIM.card} stroke={ANIM.muted} />
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
            <line key={i} x1={100 + i * 14} y1={CY + 52} x2={100 + i * 14} y2={CY + 52 + (i % 2 ? 6 : 10)} stroke={ANIM.muted} />
          ))}
        </g>
        <Label x={150} y={CY - 42} text="렌즈 중심" color={ANIM.accent} opacity={lens} />
        {/* beat 2: where the camera really looks versus where it was meant to look */}
        <g opacity={rays}>
          <Arrow d={line(LENS2.x, LENS2.y, FAR_X + 10, LENS2.y)} t={rays} color={ANIM.muted} width={1.5} head={false} />
          <Arrow d={line(LENS2.x, LENS2.y, FAR_X + 10, rayY(FAR_X + 10))} t={rays} color={ANIM.accent} width={2} head={false} />
        </g>
        {/* beat 3: the gap close to the camera */}
        <g opacity={near}>
          <Arrow d={line(NEAR_X, LENS2.y + 1, NEAR_X, rayY(NEAR_X) - 1)} t={near} color={ANIM.object} width={3} head={false} />
          <Label x={NEAR_X} y={LENS2.y - 12} text="작다" color={ANIM.muted} />
        </g>
        {/* beat 4: and far away */}
        <g opacity={far}>
          <Dot p={{ x: FAR_X, y: LENS2.y }} color={ANIM.text} />
          <Dot p={{ x: FAR_X, y: rayY(FAR_X) }} color={ANIM.object} />
          <Arrow d={line(FAR_X, LENS2.y + 6, FAR_X, rayY(FAR_X) - 6)} t={far} color={ANIM.object} width={3} head={false} />
          <Label x={FAR_X - 14} y={LENS2.y - 8} text="진짜 자리" color={ANIM.text} anchor="end" />
          <Label x={FAR_X - 14} y={rayY(FAR_X) + 24} text="카메라가 믿는 자리" color={ANIM.object} anchor="end" />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '손에서 카메라까지의 위치와 방향을 자로 재면 될까요?' },
          { from: 1 * BEAT, text: '재야 할 렌즈 중심은 카메라 몸체 안쪽에 숨어 있습니다' },
          { from: 2 * BEAT, text: '카메라가 조금만 기울어진 채 붙어 있어도 보는 방향이 달라집니다' },
          { from: 3 * BEAT, text: '카메라와 가까운 표식에서는 그 어긋남이 작지만' },
          { from: 4 * BEAT, text: '멀리 있는 표식에서는 어긋남이 크게 벌어집니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: find it by moving ----------

const MARK3 = 610
const POSES = [
  { x: 250, y: 145, rot: 0 },
  { x: 460, y: 135, rot: 50 },
  { x: 350, y: 190, rot: -25 },
  { x: 540, y: 185, rot: 20 },
]
const FIND_BEATS = 7

function Find({ f }: { f: number }) {
  const move = ease(fade(f, BEAT, BEAT + 50))
  const handArrow = beat(f, 2, 40)
  const camArrow = beat(f, 3, 40)
  const rigid = beat(f, 4, 40)
  const target = beat(f, 5)
  const more = beat(f, 6, 40)
  const [a, b] = POSES
  const cur = { x: mix(a.x, b.x, move), y: mix(a.y, b.y, move), rot: mix(a.rot, b.rot, move) }
  const lens = lensOf(cur.x, cur.y, cur.rot)
  const w1: P = { x: a.x, y: a.y }
  const w2: P = { x: b.x, y: b.y }
  const l1 = lensOf(a.x, a.y, a.rot)
  const l2 = lensOf(b.x, b.y, b.rot)
  const arrowsFade = 1 - 0.8 * more
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Table />
        <Mark x={MARK3} />
        <Arm wrist={{ x: cur.x, y: cur.y }} />
        <Cone from={lens} to={{ x: MARK3, y: TABLE_Y }} opacity={1} />
        <Hand x={a.x} y={a.y} rot={a.rot} opacity={0.35 * move} />
        <Hand x={cur.x} y={cur.y} rot={cur.rot} lit={target} />
        {/* the extra poses of beat 6 */}
        {POSES.slice(2).map((p, i) => (
          <g key={i} opacity={more}>
            <Hand x={p.x} y={p.y} rot={p.rot} opacity={0.35} />
          </g>
        ))}
        {/* beat 2: how far the hand moved, known from the joints */}
        <g opacity={handArrow * arrowsFade}>
          <Arrow d={arc(w1.x, w1.y - 10, w2.x, w2.y - 10, -60)} t={handArrow} color={ANIM.accent} />
          <Label x={(w1.x + w2.x) / 2} y={80} text="손이 움직인 만큼" color={ANIM.accent} />
        </g>
        {/* beat 3: how far the camera moved, known from the two photos */}
        <g opacity={camArrow * arrowsFade}>
          <Arrow d={arc(l1.x + 6, l1.y + 4, l2.x - 6, l2.y + 4, 56)} t={camArrow} color={ANIM.text} />
          <Label x={(l1.x + l2.x) / 2} y={Math.max(l1.y, l2.y) + 72} text="카메라가 움직인 만큼" color={ANIM.text} />
        </g>
        {/* beat 4: the camera sits rigidly on the hand, in the same way at both poses */}
        <g opacity={rigid}>
          <Arrow d={line(w1.x + 6, w1.y + 5, l1.x - 4, l1.y - 6)} t={rigid} color={ANIM.accent} width={2} head={false} />
          <Arrow d={line(w2.x + 6, w2.y + 5, l2.x - 4, l2.y - 6)} t={rigid} color={ANIM.accent} width={2} head={false} />
        </g>
        <Label x={l2.x + 40} y={l2.y - 20} text="찾는 값" color={ANIM.accent} anchor="start" opacity={target} />
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '표식은 책상에 고정해 두고, 로봇을 움직여 가며 찍습니다' },
          { from: 1 * BEAT, text: '자세를 바꿔 한 장 더 찍습니다' },
          { from: 2 * BEAT, text: '관절 각도로 손이 얼마나 움직였는지는 계산할 수 있습니다' },
          { from: 3 * BEAT, text: '두 장의 사진으로는 카메라가 얼마나 움직였는지 알 수 있고요' },
          { from: 4 * BEAT, text: '카메라는 손에 단단히 붙어 있습니다' },
          { from: 4 * BEAT + 60, text: '그래서 둘은 같은 움직임을 서로 다른 눈으로 본 것입니다' },
          { from: 5 * BEAT, text: '두 움직임을 맞춰 보면 손에서 카메라까지의 값이 하나로 정해집니다' },
          { from: 6 * BEAT, text: '자세를 여러 번 바꿔 모을수록 값이 단단해집니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: which movements are enough ----------

const COLS = [140, 400, 660]
const MOVES_BEATS = 6
const HAND_Y = 145
const S4 = 1.3

function Moves({ f }: { f: number }) {
  const heads = beat(f, 0)
  const oneAxis = beat(f, 1, 40)
  const slide = beat(f, 2, 40)
  const many = beat(f, 3, 40)
  const best = beat(f, 4)
  const poses = fade(f, 5 * BEAT, 5 * BEAT + 90)
  const dim = (c: number) => (c === 2 ? 1 : 1 - 0.55 * best)
  const camLocal = (cx: number, dy: number) => (
    <g transform={`translate(${cx} ${HAND_Y}) scale(${S4})`}>
      <rect x={16} y={4 + dy} width={22} height={20} rx={4} fill="none" stroke={ANIM.muted} strokeWidth={1.2} strokeDasharray="3 3" />
    </g>
  )
  const ring = Array.from({ length: 6 }, (_, i) => {
    const a = rad(-90 + i * 60)
    return { x: COLS[2] + 92 * Math.cos(a), y: HAND_Y + 40 + 52 * Math.sin(a) }
  })
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {COLS.map((c, i) => (
          <g key={c} opacity={heads * dim(i)}>
            <rect x={c - 120} y={50} width={240} height={240} rx={12} fill="none" stroke={i === 2 && best > 0 ? ANIM.accent : ANIM.border} strokeWidth={1.5 + (i === 2 ? best : 0)} />
            <Label x={c} y={72} text={['한 축 회전만', '이동만', '여러 방향 회전'][i]} />
          </g>
        ))}
        {/* column 1: turning about one axis; the camera could sit higher or lower on that axis */}
        <g opacity={dim(0)}>
          <Hand x={COLS[0]} y={HAND_Y} s={S4} opacity={heads} />
          <g opacity={oneAxis}>
            {camLocal(COLS[0], -34)}
            {camLocal(COLS[0], 34)}
            <line x1={COLS[0]} y1={100} x2={COLS[0]} y2={265} stroke={ANIM.accent} strokeWidth={1.5} strokeDasharray="5 4" />
            <Arrow d={arc(100, 240, 180, 240, 30)} t={oneAxis} color={ANIM.accent} />
            <Label x={COLS[0] + 80} y={HAND_Y + 16} text="?" size={26} color={ANIM.accent} />
          </g>
        </g>
        {/* column 2: moving without turning; a camera on either side moves the same way */}
        <g opacity={dim(1)}>
          <Hand x={COLS[1]} y={HAND_Y} s={S4} opacity={heads} />
          <g opacity={slide}>
            <g transform={`translate(${COLS[1]} ${HAND_Y}) scale(${S4})`}>
              <rect x={-38} y={4} width={22} height={20} rx={4} fill="none" stroke={ANIM.muted} strokeWidth={1.2} strokeDasharray="3 3" />
            </g>
            <Arrow d={line(COLS[1] + 34, 232, COLS[1] + 84, 232)} t={slide} color={ANIM.accent} />
            <Arrow d={line(COLS[1] - 66, 232, COLS[1] - 16, 232)} t={slide} color={ANIM.accent} />
          </g>
        </g>
        {/* column 3: turning about several axes; only one place fits */}
        <g opacity={dim(2)}>
          <Hand x={COLS[2]} y={HAND_Y} s={S4} opacity={heads} />
          <g opacity={many}>
            <line x1={COLS[2]} y1={100} x2={COLS[2]} y2={265} stroke={ANIM.accent} strokeWidth={1.5} strokeDasharray="5 4" />
            <line x1={COLS[2] - 100} y1={HAND_Y} x2={COLS[2] + 100} y2={HAND_Y} stroke={ANIM.accent} strokeWidth={1.5} strokeDasharray="5 4" />
            <Arrow d={arc(COLS[2] - 40, 240, COLS[2] + 40, 240, 30)} t={many} color={ANIM.accent} />
            <Arrow d={`M ${COLS[2] + 96} ${HAND_Y - 24} Q ${COLS[2] + 118} ${HAND_Y} ${COLS[2] + 96} ${HAND_Y + 24}`} t={many} color={ANIM.accent} />
            <path d={`M ${COLS[2] - 100} ${HAND_Y + 60} l 9 9 l 20 -20`} fill="none" stroke={ANIM.accent} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" opacity={many} />
          </g>
          <g opacity={poses}>
            {ring.map((p, i) => (
              <Dot key={i} p={p} r={4} opacity={fade(f, 5 * BEAT + i * 12, 5 * BEAT + i * 12 + 12)} />
            ))}
          </g>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '아무 움직임이나 모으면 될까요? 세 가지를 비교해 봅시다' },
          { from: 1 * BEAT, text: '한 축으로만 돌면, 카메라가 그 축 위 어디에 달렸는지 알 수 없습니다' },
          { from: 2 * BEAT, text: '옮기기만 하면, 카메라가 어디에 달렸든 똑같이 옮겨집니다' },
          { from: 3 * BEAT, text: '여러 방향으로 돌면 카메라가 달린 자리가 하나로 정해집니다' },
          { from: 4 * BEAT, text: '그래서 손목을 이쪽저쪽 크게 돌려 가며 자세를 모읍니다' },
          { from: 5 * BEAT, text: '표식에 가까이 다가가서 자세를 여러 개 모읍니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: check it, then use it ----------

const CHECK_BEATS = 5
const CHECK_POSES = [
  { x: 110, rot: -20 },
  { x: 260, rot: 10 },
  { x: 400, rot: -5 },
  { x: 540, rot: 25 },
  { x: 690, rot: -15 },
]
const CHECK_MARK: P = { x: 400, y: TABLE_Y - 14 }
const TIGHT: P[] = [
  { x: -7, y: 2 },
  { x: 6, y: -4 },
  { x: 2, y: 5 },
  { x: -3, y: -6 },
  { x: 8, y: 3 },
]
const SPREAD: P[] = [
  { x: -150, y: 6 },
  { x: -60, y: -20 },
  { x: 20, y: 8 },
  { x: 90, y: -24 },
  { x: 165, y: 2 },
]

function Check({ f }: { f: number }) {
  const poses = beat(f, 0)
  const tight = beat(f, 1)
  const spread = ease(fade(f, 2 * BEAT, 2 * BEAT + 50))
  const sceneA = 1 - beat(f, 3)
  const land = ease(fade(f, 3 * BEAT + 20, 4 * BEAT - 10))
  const name = beat(f, 4)
  const w: P = { x: mix(START.x, HIT.x, land), y: mix(START.y, HIT.y, land) }
  const lens = lensOf(w.x, w.y)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Table />
        <g opacity={sceneA}>
          <Mark x={400} label={false} />
          {CHECK_POSES.map((p, i) => {
            const lensPos = lensOf(p.x, 84, p.rot, 0.8)
            return (
              <g key={i} opacity={poses}>
                <Cone from={lensPos} to={{ x: 400, y: TABLE_Y }} opacity={0.8} />
                <Hand x={p.x} y={84} rot={p.rot} s={0.8} />
              </g>
            )
          })}
          <g opacity={tight}>
            {TIGHT.map((p, i) => {
              const s = SPREAD[i]
              return <Dot key={i} p={{ x: CHECK_MARK.x + mix(p.x, s.x, spread), y: CHECK_MARK.y + mix(p.y, s.y, spread) }} color={spread > 0.5 ? ANIM.muted : ANIM.accent} />
            })}
            <Label x={CHECK_MARK.x} y={CHECK_MARK.y - 64} text="자세마다 계산한 표식의 자리" color={spread > 0.5 ? ANIM.muted : ANIM.accent} />
          </g>
        </g>
        <g opacity={beat(f, 3)}>
          <Arm wrist={w} />
          <Mark x={MARK1} />
          <Cone from={lens} to={{ x: MARK1, y: TABLE_Y }} />
          <Hand x={w.x} y={w.y} lit={name} />
          <Arrow d={line(w.x + 10, w.y + 8, lens.x - 6, lens.y - 8)} t={name} color={ANIM.accent} width={4} head={false} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '구한 값이 맞는지는 새 자세에서 찍어 확인합니다' },
          { from: 1 * BEAT, text: '자세마다 계산한 표식의 자리가 한곳에 모이면 맞는 값입니다' },
          { from: 2 * BEAT, text: '값이 틀렸다면 같은 표식인데도 점들이 넓게 흩어집니다' },
          { from: 3 * BEAT, text: '구한 값을 넣고 손을 다시 보내면, 손가락이 표식 위에 내려앉습니다' },
          { from: 4 * BEAT, text: '손과 카메라 사이를 구하는 일이 hand-eye calibration 입니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '어긋남', beats: MISMATCH_BEATS, Scene: Mismatch },
  { title: '재기 어려운 값', beats: RULER_BEATS, Scene: Ruler },
  { title: '움직임 기반 추정', beats: FIND_BEATS, Scene: Find },
  { title: '필요한 움직임', beats: MOVES_BEATS, Scene: Moves },
  { title: '확인과 사용', beats: CHECK_BEATS, Scene: Check },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function HandEyeCalibrationIntro() {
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
  component: HandEyeCalibrationIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
