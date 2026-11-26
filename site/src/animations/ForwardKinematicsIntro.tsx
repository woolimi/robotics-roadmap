import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole Forward Kinematics lesson told without a number or a formula: a robot arm that sees a cup but only knows
// how far each joint has turned → the arm as bars joined by joints, and why the second angle is read from the first
// bar → walking the arm joint by joint (turn, walk along the bar, turn, walk) to reach the hand → how far off a real
// hand lands and why the joint nearest the base matters most → the file of body measurements, the program that turns
// it plus the angles into per-joint moves, and the one that chains them when asked. The two-link arm of the lesson
// (first joint 30°, second joint 60°) is used from start to end. One beat is one caption; nothing moves that the
// caption does not talk about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)
/** 1 while beat `i` is the current one: fades in with the beat and out when the next one starts */
const only = (f: number, i: number, len = 24) => beat(f, i, len) * (1 - beat(f, i + 1, len))

const rad = (d: number) => (d * Math.PI) / 180
const mix = (a: number, b: number, t: number) => a + (b - a) * t

type P = { x: number; y: number }

/** the end of a bar that leaves `from` at `deg` degrees counter-clockwise from the +x axis (screen y points down) */
const reach = (from: P, deg: number, len: number): P => ({ x: from.x + len * Math.cos(rad(deg)), y: from.y - len * Math.sin(rad(deg)) })

/** a circular arc around `c` from angle `a0` to `a1` (degrees, counter-clockwise from +x) */
const sweep = (c: P, r: number, a0: number, a1: number) => {
  const s = reach(c, a0, r)
  const e = reach(c, a1, r)
  return `M ${s.x} ${s.y} A ${r} ${r} 0 0 ${a1 >= a0 ? 0 : 1} ${e.x} ${e.y}`
}

/** the two joints and the hand of the two-bar arm: `t1` is the first angle from the floor, `t2` the second from the first bar */
const pose = (base: P, len: number, t1: number, t2: number) => {
  const elbow = reach(base, t1, len)
  const hand = reach(elbow, t1 + t2, len)
  return { elbow, hand }
}

function Arm({
  base,
  len,
  t1,
  t2,
  opacity = 1,
  bar = ANIM.text,
  bar1,
  bar2,
  dash,
}: {
  base: P
  len: number
  t1: number
  t2: number
  opacity?: number
  bar?: string
  bar1?: string
  bar2?: string
  dash?: string
}) {
  const { elbow, hand } = pose(base, len, t1, t2)
  return (
    <g opacity={opacity}>
      <rect x={base.x - 24} y={base.y - 6} width={48} height={16} rx={4} fill={ANIM.card} stroke={ANIM.border} />
      <g strokeWidth={10} strokeLinecap="round" strokeDasharray={dash}>
        <line x1={base.x} y1={base.y} x2={elbow.x} y2={elbow.y} stroke={bar1 ?? bar} />
        <line x1={elbow.x} y1={elbow.y} x2={hand.x} y2={hand.y} stroke={bar2 ?? bar} />
      </g>
      {[base, elbow].map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={9} fill={ANIM.bg} stroke={ANIM.accent} strokeWidth={3} />
      ))}
    </g>
  )
}

const Label = ({ x, y, text, color = ANIM.muted, size = 14, anchor = 'start', opacity = 1 }: { x: number; y: number; text: string; color?: string; size?: number; anchor?: 'start' | 'middle' | 'end'; opacity?: number }) => (
  <text x={x} y={y} fill={color} fontSize={size} textAnchor={anchor} opacity={opacity}>
    {text}
  </text>
)

const Table = ({ y, opacity = 1 }: { y: number; opacity?: number }) => <line x1={40} y1={y} x2={760} y2={y} stroke={ANIM.border} strokeWidth={2} opacity={opacity} />

// ---------- chapter 1: where is the hand ----------

const R_BASE: P = { x: 170, y: 290 }
const R_LEN = 130
const R_POSE = pose(R_BASE, R_LEN, 30, 60)
const CUP = { x: 610, y: 270 }
const REACH_BEATS = 5

function Reach({ f }: { f: number }) {
  const { elbow, hand } = R_POSE
  const armIn = fade(f, 0, 30)
  const cupLit = beat(f, 1)
  const handLit = beat(f, 2)
  const arrowT = fade(f, 2 * BEAT + 30, 2 * BEAT + 80)
  const anglesIn = beat(f, 3, 40)
  const computeT = fade(f, 4 * BEAT, 4 * BEAT + 50)
  const chipY = 72
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Table y={R_BASE.y} opacity={armIn} />
        <Arm base={R_BASE} len={R_LEN} t1={30} t2={60} opacity={armIn} />
        <g opacity={armIn}>
          <rect x={CUP.x - 16} y={CUP.y - 20} width={32} height={40} rx={4} fill={ANIM.object} />
        </g>
        <circle cx={CUP.x} cy={CUP.y} r={32} fill="none" stroke={ANIM.accent} strokeWidth={2.5} opacity={cupLit} />
        <circle cx={hand.x} cy={hand.y} r={16} fill="none" stroke={ANIM.accent} strokeWidth={2.5} opacity={handLit} />
        <Label x={hand.x + 24} y={hand.y - 8} text="?" color={ANIM.accent} size={24} opacity={handLit} />
        <Arrow d={arc(hand.x + 18, hand.y + 4, CUP.x - 12, CUP.y - 34, -60)} t={arrowT} color={ANIM.accent} width={2} />
        <Label x={470} y={190} text="얼마나 남았지?" color={ANIM.accent} size={15} anchor="middle" opacity={arrowT} />

        {/* beat 3: only the joint angles are known */}
        <g opacity={anglesIn}>
          <path d={sweep(R_BASE, 56, 0, 30)} fill="none" stroke={ANIM.accent} strokeWidth={3} />
          <path d={sweep(elbow, 46, 30, 90)} fill="none" stroke={ANIM.accent} strokeWidth={3} />
          <line x1={elbow.x} y1={elbow.y} x2={reach(elbow, 30, 70).x} y2={reach(elbow, 30, 70).y} stroke={ANIM.muted} strokeWidth={2} strokeDasharray="4 5" />
          <Label x={R_BASE.x + 68} y={R_BASE.y - 12} text="각도" color={ANIM.accent} />
          <Label x={elbow.x + 34} y={elbow.y - 44} text="각도" color={ANIM.accent} />
        </g>

        <Chip x={450} y={chipY} w={100} h={40} label="컵 자리" size={16} opacity={cupLit} lit={cupLit} />
        <Chip x={565} y={chipY} w={100} h={40} label="마디 각도" size={16} opacity={anglesIn} lit={anglesIn} />
        <Chip x={680} y={chipY} w={100} h={40} label="손끝 자리 ?" size={16} color={ANIM.muted} opacity={handLit} />
        <Arrow d={arc(620, chipY - 4, 730, chipY - 4, -34)} t={computeT} color={ANIM.accent} width={2} />
        <Label x={675} y={46} text="계산" color={ANIM.accent} anchor="middle" opacity={computeT} />
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '컵을 집으려는 로봇 팔입니다. 손끝이 컵까지 얼마나 남았는지 알아야 합니다' },
          { from: 1 * BEAT, text: '컵이 어디 있는지는 카메라가 찾아 줍니다' },
          { from: 2 * BEAT, text: '그런데 손끝 위치를 직접 재는 센서는 없습니다' },
          { from: 3 * BEAT, text: '팔 안의 motor 에서 읽을 수 있는 것은 마디가 돈 각도뿐입니다' },
          { from: 4 * BEAT, text: '각도만으로 손끝 자리를 알아낼 수 있다면 컵까지의 거리도 알 수 있습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: bars and joints ----------

const P_BASE: P = { x: 330, y: 290 }
const P_LEN = 110
const PARTS_BEATS = 6

function Parts({ f }: { f: number }) {
  // beat 2: the first joint swings and everything after it goes along
  const swing = fade(f, 2 * BEAT + 6, 3 * BEAT - 6)
  const t1 = 30 + 28 * Math.sin(Math.PI * swing)
  const still = pose(P_BASE, P_LEN, 30, 60)
  const swingLit = within(f, 2 * BEAT, 3 * BEAT, 20)
  const bars = beat(f, 0)
  const ends = beat(f, 1)
  const ref = only(f, 3)
  const wrong = only(f, 4)
  const sum = beat(f, 5)
  const wrongHand = reach(still.elbow, 60, P_LEN)
  const ext = reach(still.elbow, 30, 80)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Table y={P_BASE.y} />
        <Arm base={P_BASE} len={P_LEN} t1={t1} t2={60} bar1={swingLit > 0.5 ? ANIM.accent : undefined} bar2={swingLit > 0.5 ? ANIM.accent : undefined} />
        <g opacity={bars * (1 - beat(f, 2))}>
          <Label x={P_BASE.x - 30} y={P_BASE.y - 20} text="마디 1" anchor="end" />
          <Label x={still.elbow.x + 18} y={still.elbow.y + 16} text="마디 2" />
          <Label x={still.elbow.x - 56} y={still.elbow.y + 24} text="막대 1" anchor="end" />
          <Label x={still.elbow.x + 18} y={still.elbow.y - 56} text="막대 2" />
        </g>
        <g opacity={ends * (1 - beat(f, 2))}>
          <Label x={P_BASE.x} y={P_BASE.y + 20} text="고정" anchor="middle" />
          <Label x={still.hand.x + 18} y={still.hand.y + 4} text="손끝" color={ANIM.accent} />
        </g>

        {/* beat 3: the second angle is measured from the first bar */}
        <g opacity={ref}>
          <line x1={still.elbow.x} y1={still.elbow.y} x2={ext.x} y2={ext.y} stroke={ANIM.muted} strokeWidth={2} strokeDasharray="4 5" />
          <path d={sweep(still.elbow, 42, 30, 90)} fill="none" stroke={ANIM.accent} strokeWidth={3} />
          <Label x={ext.x + 6} y={ext.y + 20} text="첫째 막대를 뻗은 방향" />
          <Label x={still.elbow.x + 26} y={still.elbow.y - 52} text="둘째 각도" color={ANIM.accent} />
        </g>

        {/* beat 4: read from the floor instead and the hand lands elsewhere */}
        <g opacity={wrong}>
          <line x1={still.elbow.x} y1={still.elbow.y} x2={still.elbow.x + 80} y2={still.elbow.y} stroke={ANIM.object} strokeWidth={2} strokeDasharray="4 5" />
          <path d={sweep(still.elbow, 42, 0, 60)} fill="none" stroke={ANIM.object} strokeWidth={3} />
          <line x1={still.elbow.x} y1={still.elbow.y} x2={wrongHand.x} y2={wrongHand.y} stroke={ANIM.object} strokeWidth={10} strokeLinecap="round" opacity={0.55} />
          <circle cx={wrongHand.x} cy={wrongHand.y} r={14} fill="none" stroke={ANIM.object} strokeWidth={2.5} />
          <Label x={wrongHand.x + 22} y={wrongHand.y + 4} text="엉뚱한 자리" color={ANIM.object} />
          <Label x={still.elbow.x + 88} y={still.elbow.y + 4} text="바닥 기준" color={ANIM.object} />
        </g>

        {/* beat 5: the direction a bar points is the sum of the angles so far */}
        <g opacity={sum}>
          <path d={sweep(P_BASE, 50, 0, 30)} fill="none" stroke={ANIM.accent} strokeWidth={3} />
          <path d={sweep(still.elbow, 42, 30, 90)} fill="none" stroke={ANIM.accent} strokeWidth={3} />
          <line x1={still.elbow.x} y1={still.elbow.y} x2={ext.x} y2={ext.y} stroke={ANIM.muted} strokeWidth={2} strokeDasharray="4 5" />
          <Chip x={150} y={52} w={150} h={40} label="첫째 각도" size={16} lit={sum} />
          <Label x={312} y={78} text="+" color={ANIM.text} size={22} anchor="middle" />
          <Chip x={325} y={52} w={150} h={40} label="둘째 각도" size={16} lit={sum} />
          <Label x={487} y={78} text="=" color={ANIM.text} size={22} anchor="middle" />
          <Chip x={500} y={52} w={150} h={40} label="둘째 막대 방향" size={16} lit={sum} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '팔은 휘지 않는 막대 둘을 회전하는 마디로 이은 모양입니다' },
          { from: 1 * BEAT, text: '맨 아래는 책상에 고정되어 있고, 맨 끝에서 물건을 집습니다' },
          { from: 2 * BEAT, text: '첫째 마디가 돌면 그 뒤의 막대가 모두 함께 따라 돕니다' },
          { from: 3 * BEAT, text: '둘째 마디의 motor 는 첫째 막대 끝에 실려 있습니다' },
          { from: 3 * BEAT + 60, text: '그래서 첫째 막대가 기준입니다' },
          { from: 4 * BEAT, text: '둘째 각도를 바닥 기준으로 읽으면 손끝이 엉뚱한 곳에 놓입니다' },
          { from: 5 * BEAT, text: '막대가 향하는 방향은 지나온 마디의 각도를 모두 더한 값입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: walking the arm joint by joint ----------

const C_BASE: P = { x: 260, y: 290 }
const C_LEN = 120
const C_POSE = pose(C_BASE, C_LEN, 30, 60)
const CHAIN_BEATS = 8
const STEPS = ['첫째 관절만큼 돌기', '첫째 마디 길이만큼 나아가기', '둘째 관절만큼 돌기', '둘째 마디 길이만큼 나아가기']

/** a small pair of axes that stands for "where I am and which way I face" */
function Marker({ at, deg, color = ANIM.accent, opacity = 1 }: { at: P; deg: number; color?: string; opacity?: number }) {
  const tip = reach(at, deg, 40)
  return (
    <g opacity={opacity}>
      <circle cx={at.x} cy={at.y} r={5} fill={color} />
      <Arrow d={line(at.x, at.y, tip.x, tip.y)} t={1} color={color} width={3.5} />
    </g>
  )
}

function Chain({ f }: { f: number }) {
  const { elbow, hand } = C_POSE
  const e1 = fade(f, 1 * BEAT + 10, 1 * BEAT + 70)
  const e2 = fade(f, 2 * BEAT + 10, 2 * BEAT + 80)
  const e3 = fade(f, 3 * BEAT + 10, 3 * BEAT + 70)
  const e4 = fade(f, 4 * BEAT + 10, 4 * BEAT + 80)
  const deg = 30 * e1 + 60 * e3
  const at: P = e4 > 0 ? { x: mix(elbow.x, hand.x, e4), y: mix(elbow.y, hand.y, e4) } : { x: mix(C_BASE.x, elbow.x, e2), y: mix(C_BASE.y, elbow.y, e2) }
  const intro = beat(f, 0)
  const done = beat(f, 5)
  const swapped = beat(f, 6)
  const ghost: P = { x: C_BASE.x + C_LEN, y: C_BASE.y }
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Table y={C_BASE.y} />
        <Arm base={C_BASE} len={C_LEN} t1={30} t2={60} bar={ANIM.border} bar1={within(f, 2 * BEAT, 3 * BEAT, 20) > 0.5 ? ANIM.accent : undefined} bar2={within(f, 4 * BEAT, 5 * BEAT, 20) > 0.5 ? ANIM.accent : undefined} />
        <g opacity={beat(f, 1)}>
          <path d={sweep(C_BASE, 52, 0, 30 * e1)} fill="none" stroke={ANIM.accent} strokeWidth={3} />
        </g>
        <g opacity={beat(f, 3)}>
          <line x1={elbow.x} y1={elbow.y} x2={reach(elbow, 30, 70).x} y2={reach(elbow, 30, 70).y} stroke={ANIM.muted} strokeWidth={2} strokeDasharray="4 5" />
          <path d={sweep(elbow, 44, 30, 30 + 60 * e3)} fill="none" stroke={ANIM.accent} strokeWidth={3} />
        </g>
        <Marker at={at} deg={deg} opacity={intro} />
        <g opacity={done}>
          <circle cx={hand.x} cy={hand.y} r={18} fill="none" stroke={ANIM.accent} strokeWidth={2.5} />
          <Label x={hand.x + 28} y={hand.y + 4} text="손끝 자리" color={ANIM.accent} />
          <Label x={hand.x + 12} y={hand.y - 52} text="손의 방향" color={ANIM.accent} />
        </g>

        {STEPS.map((s, k) => (
          <Chip key={s} x={520} y={70 + k * 54} w={230} h={40} label={s} size={16} opacity={intro} lit={fade(f, (k + 1) * BEAT, (k + 1) * BEAT + 20)} />
        ))}

        {/* beat 6: the same moves in the other order */}
        <g opacity={swapped}>
          <Arrow d={line(C_BASE.x + 28, C_BASE.y - 12, ghost.x - 10, ghost.y - 12)} t={swapped} color={ANIM.object} width={2.5} />
          <Marker at={{ x: ghost.x, y: ghost.y - 12 }} deg={30} color={ANIM.object} />
          <Label x={ghost.x + 20} y={ghost.y - 52} text="걷고 나서 돌리면" color={ANIM.object} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '손끝의 자리는 한 번에 구하지 않고, 마디를 하나씩 지나며 구합니다' },
          { from: 1 * BEAT, text: '먼저 첫째 마디의 각도만큼 방향을 돌립니다' },
          { from: 2 * BEAT, text: '그 방향으로 첫째 막대의 길이만큼 나아가 둘째 마디에 도착합니다' },
          { from: 3 * BEAT, text: '둘째 마디에서는 지금 방향에서 둘째 각도만큼 더 돌립니다' },
          { from: 4 * BEAT, text: '다시 그 방향으로 둘째 막대의 길이만큼 나아갑니다' },
          { from: 5 * BEAT, text: '도착한 자리가 손끝의 자리이고, 축이 향한 쪽이 손의 방향입니다' },
          { from: 6 * BEAT, text: '나아가기와 돌리기의 순서를 바꾸면 엉뚱한 곳에 닿습니다' },
          { from: 7 * BEAT, text: '팔의 차례를 지켜야 합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: real arm vs. calculated arm ----------

const E_BASE: P = { x: 140, y: 240 }
const E_LEN = 150
const ERR = 10 // degrees, drawn large enough to see
const E_IDEAL = pose(E_BASE, E_LEN, 0, 0)
const E_BIG = pose(E_BASE, E_LEN, ERR, 0) // the first joint reads too much
const E_SMALL = pose(E_BASE, E_LEN, 0, ERR) // the second joint reads too much
const DIFF_BEATS = 5

function Diff({ f }: { f: number }) {
  const ideal = E_IDEAL.hand
  const bigErr = Math.hypot(E_BIG.hand.x - ideal.x, E_BIG.hand.y - ideal.y)
  const smallErr = Math.hypot(E_SMALL.hand.x - ideal.x, E_SMALL.hand.y - ideal.y)
  const fix = fade(f, 4 * BEAT + 10, 4 * BEAT + 80)
  const realStart = E_BIG.hand
  const real: P = { x: mix(realStart.x, ideal.x, fix), y: mix(realStart.y, ideal.y, fix) }
  const rings = beat(f, 0)
  const causes = only(f, 1)
  const first = fade(f, 2 * BEAT, 2 * BEAT + 24)
  const second = beat(f, 3)
  const bars = first * (1 - beat(f, 4))
  const barMax = 3
  const fixIn = beat(f, 4)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Table y={E_BASE.y + 20} />
        <Arm base={E_BASE} len={E_LEN} t1={0} t2={0} />
        <g opacity={rings}>
          <circle cx={ideal.x} cy={ideal.y} r={14} fill="none" stroke={ANIM.accent} strokeWidth={2.5} />
          <Label x={ideal.x + 4} y={ideal.y + 38} text="계산한 자리" color={ANIM.accent} anchor="middle" />
          <circle cx={real.x} cy={real.y} r={14} fill="none" stroke={ANIM.object} strokeWidth={2.5} />
          <Label x={real.x + 4} y={real.y - 24} text="실제 자리" color={ANIM.object} anchor="middle" />
        </g>

        <g opacity={causes}>
          {['motor 의 0 점', '치수의 차이', '기어의 틈'].map((c, i) => (
            <Chip key={c} x={560} y={80 + i * 56} w={190} h={40} label={c} size={16} />
          ))}
        </g>

        {/* beat 2: the joint at the base is off by a little */}
        <g opacity={first * (1 - beat(f, 4)) * (1 - 0.6 * second)}>
          <Arm base={E_BASE} len={E_LEN} t1={ERR} t2={0} bar={ANIM.object} opacity={0.55} />
          <path d={sweep(E_BASE, 110, 0, ERR)} fill="none" stroke={ANIM.object} strokeWidth={3} />
        </g>
        <g opacity={bars}>
          <Label x={560} y={92} text="막대 = 손끝이 어긋난 크기" />
          <Label x={560} y={128} text="첫째 마디가 틀리면" size={13} />
          <rect x={560} y={136} width={bigErr * barMax * first} height={12} rx={4} fill={ANIM.object} />
          <g opacity={second}>
            <Label x={560} y={184} text="둘째 마디가 틀리면" size={13} />
            <rect x={560} y={192} width={smallErr * barMax * second} height={12} rx={4} fill={ANIM.accent} />
          </g>
        </g>
        <g opacity={second * (1 - beat(f, 4))}>
          <Arm base={E_BASE} len={E_LEN} t1={0} t2={ERR} bar={ANIM.accent} opacity={0.55} />
        </g>

        {/* beat 4: measure the real arm and fix the numbers */}
        <g opacity={fixIn}>
          <Chip x={560} y={80} w={190} h={40} label="실물에서 잰 치수" size={16} lit={fixIn} />
          <Arrow d={line(655, 124, 655, 154)} t={fixIn} color={ANIM.accent} width={2} />
          <Chip x={560} y={158} w={190} h={40} label="팔 치수를 고침" size={16} lit={fixIn} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '계산이 정확해도 실물의 손끝은 계산한 자리에서 조금 어긋납니다' },
          { from: 1 * BEAT, text: 'motor 의 0 점이 틀리거나 치수가 다르거나 기어에 틈이 있어서입니다' },
          { from: 2 * BEAT, text: '첫째 마디의 각도가 조금만 틀려도 먼 손끝은 크게 어긋납니다' },
          { from: 3 * BEAT, text: '손끝에 가까운 마디는 같은 오차라도 손끝을 덜 움직입니다' },
          { from: 4 * BEAT, text: '그래서 실물을 재어 팔의 치수를 고쳐야 계산이 실물에 맞춰집니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: on a ROS 2 robot ----------

const FILE = { x: 60, y: 62, w: 190, h: 140 }
const MOTOR = { x: 60, y: 230, w: 190, h: 46 }
const CALC = { x: 330, y: 150, w: 170, h: 46 }
const CHAIN = { x: 560, y: 150, w: 170, h: 46 }
const ASK = { x: 560, y: 230, w: 170, h: 46 }
const ROS_BEATS = 7

function Ros({ f }: { f: number }) {
  const entries = beat(f, 0)
  const file = beat(f, 1)
  const motor = beat(f, 2)
  const calc = beat(f, 3)
  const chain = beat(f, 4)
  const names = beat(f, 5)
  const fk = beat(f, 6, 40)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={entries}>
          <rect x={FILE.x} y={FILE.y} width={FILE.w} height={FILE.h} rx={10} fill={ANIM.card} stroke={file > 0 ? ANIM.accent : ANIM.border} strokeWidth={1.5 + file} />
          {['막대의 길이', '마디의 자리', '도는 축의 방향'].map((t, i) => (
            <text key={t} x={FILE.x + 20} y={FILE.y + 62 + i * 26} fill={ANIM.text} fontSize={16}>
              {t}
            </text>
          ))}
        </g>
        <text x={FILE.x + 20} y={FILE.y + 28} fill={ANIM.accent} fontSize={16} fontWeight={600} opacity={file}>
          몸 치수 파일
        </text>
        <Chip x={MOTOR.x} y={MOTOR.y} w={MOTOR.w} h={MOTOR.h} label="motor 가 알려 주는 각도" size={15} opacity={motor} lit={motor} />
        <Arrow d={line(FILE.x + FILE.w + 4, FILE.y + 84, CALC.x - 4, CALC.y + 14)} t={calc} color={ANIM.muted} width={2} />
        <Arrow d={line(MOTOR.x + MOTOR.w + 4, MOTOR.y + 12, CALC.x - 4, CALC.y + 32)} t={calc} color={ANIM.muted} width={2} />
        <Chip x={CALC.x} y={CALC.y} w={CALC.w} h={CALC.h} label="마디마다 계산" size={16} opacity={calc} lit={calc} />
        <Arrow d={line(CALC.x + CALC.w + 4, CALC.y + 23, CHAIN.x - 4, CHAIN.y + 23)} t={chain} color={ANIM.muted} width={2} />
        <Chip x={CHAIN.x} y={CHAIN.y} w={CHAIN.w} h={CHAIN.h} label="이어서 곱하기" size={16} opacity={chain} lit={chain} />
        <Chip x={ASK.x} y={ASK.y} w={ASK.w} h={ASK.h} label="손끝 자리를 묻는 쪽" size={15} opacity={chain} />
        <Arrow d={line(CHAIN.x + 40, ASK.y - 4, CHAIN.x + 40, CHAIN.y + CHAIN.h + 6)} t={chain} color={ANIM.muted} width={2} />
        <Arrow d={line(CHAIN.x + 130, CHAIN.y + CHAIN.h + 6, CHAIN.x + 130, ASK.y - 4)} t={fade(f, 4 * BEAT + 50, 4 * BEAT + 90)} color={ANIM.accent} width={2.5} />

        <g opacity={names}>
          <Label x={FILE.x + FILE.w / 2} y={FILE.y - 10} text="URDF" color={ANIM.accent} size={15} anchor="middle" />
          <Label x={CALC.x + CALC.w / 2} y={CALC.y - 12} text="robot_state_publisher" color={ANIM.accent} size={15} anchor="middle" />
          <Label x={CHAIN.x + CHAIN.w / 2} y={CHAIN.y - 12} text="tf2" color={ANIM.accent} size={15} anchor="middle" />
        </g>

        <Arrow d={arc(MOTOR.x + MOTOR.w + 4, MOTOR.y + MOTOR.h - 6, ASK.x - 4, ASK.y + ASK.h - 6, 44)} t={fk} color={ANIM.accent} width={3} />
        <Label x={405} y={268} text="forward kinematics" color={ANIM.accent} size={17} anchor="middle" opacity={fk} />
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇마다 막대 길이도, 마디의 자리도, 도는 방향도 다릅니다' },
          { from: 1 * BEAT, text: '이 치수를 파일 하나에 적으면 어느 로봇에나 같은 계산을 쓸 수 있습니다' },
          { from: 2 * BEAT, text: '파일에는 각도가 없습니다. 각도는 motor 에서 매 순간 읽어 옵니다' },
          { from: 3 * BEAT, text: '프로그램 하나가 파일과 각도를 합쳐 마디마다 이동량을 계산합니다' },
          { from: 4 * BEAT, text: '그 값을 저장해 두었다가, 손끝 자리 요청이 오면 이어서 곱해 계산합니다' },
          { from: 5 * BEAT, text: '파일은 URDF 입니다' },
          { from: 5 * BEAT + 60, text: '계산은 robot_state_publisher 와 tf2 가 나눠 맡습니다' },
          { from: 6 * BEAT, text: '각도에서 손끝 자리를 구하는 계산을 forward kinematics 라고 부릅니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '손끝 자리', beats: REACH_BEATS, Scene: Reach },
  { title: '막대와 마디', beats: PARTS_BEATS, Scene: Parts },
  { title: '마디별 계산 순서', beats: CHAIN_BEATS, Scene: Chain },
  { title: '실물과의 차이', beats: DIFF_BEATS, Scene: Diff },
  { title: '로봇에서의 계산', beats: ROS_BEATS, Scene: Ros },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function ForwardKinematicsIntro() {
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
  component: ForwardKinematicsIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
