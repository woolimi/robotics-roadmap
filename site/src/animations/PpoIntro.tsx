import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole PPO lesson told without a single number or formula, so that someone meeting it for the first time can follow.
// One example runs through it: two slot machines, A that always pays a little and B that pays a lot or nothing, and a
// "habit" bar showing how often each is chosen. Chapters: one unlucky result and the habit it changes → fixing the habit
// too much cuts off the news that B is better → comparing the new habit with the old one as a multiple → a fence around
// that multiple, which is clipping and PPO → thousands of simulated robots collect results, the habit is fixed several
// times inside the fence, the results are thrown away. One beat is one caption; nothing moves that the caption does not
// talk about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

/** the habit: how often each machine is chosen, as one bar. `p` is the share of B */
function Habit({ x, y, w = 400, h = 18, p, label, opacity = 1, color = ANIM.accent }: { x: number; y: number; w?: number; h?: number; p: number; label?: string; opacity?: number; color?: string }) {
  const bw = w * p
  const aw = w - bw
  return (
    <g opacity={opacity}>
      <rect x={x} y={y} width={aw} height={h} rx={4} fill={ANIM.border} />
      <rect x={x + aw} y={y} width={Math.max(0, bw)} height={h} rx={4} fill={color} opacity={0.9} />
      {aw > 24 && (
        <text x={x + aw / 2} y={y + h * 0.72} textAnchor="middle" fill={ANIM.text} fontSize={12}>
          A
        </text>
      )}
      {bw > 24 && (
        <text x={x + aw + bw / 2} y={y + h * 0.72} textAnchor="middle" fill={ANIM.bg} fontSize={12} fontWeight={600}>
          B
        </text>
      )}
      {label && (
        <text x={x - 12} y={y + h * 0.75} textAnchor="end" fill={ANIM.muted} fontSize={13}>
          {label}
        </text>
      )}
    </g>
  )
}

const Coin = ({ cx, cy, opacity = 1 }: { cx: number; cy: number; opacity?: number }) => (
  <circle cx={cx} cy={cy} r={9} fill={ANIM.object} opacity={opacity} />
)

// ---------- chapter 1: two machines and a habit ----------

const MA = { x: 90, y: 64, w: 200, h: 80 }
const MB = { x: 510, y: 64, w: 200, h: 80 }
const MACHINE_BEATS = 8

function Machines({ f }: { f: number }) {
  const coinA = fade(f, 10, 30) * (1 - beat(f, 2, 20))
  const tiles = beat(f, 1, 30) * (1 - beat(f, 2, 20))
  const avg = beat(f, 2, 40) * (1 - beat(f, 3, 20))
  const habit = beat(f, 3, 40)
  const pick = beat(f, 4, 50)
  const fix = beat(f, 5, 60)
  const badTile = Math.max(tiles, beat(f, 4, 30))
  const goodTile = Math.max(tiles, beat(f, 6, 30))
  const pickOut = 1 - beat(f, 6, 20)
  const newP = 0.5 - 0.15 * fix
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Chip x={MA.x} y={MA.y} w={MA.w} h={MA.h} label="기계 A" size={22} opacity={fade(f, 0, 14)} />
        <Chip x={MB.x} y={MB.y} w={MB.w} h={MB.h} label="기계 B" size={22} opacity={fade(f, 0, 14)} lit={pick} />
        <Coin cx={190} cy={182} opacity={coinA} />
        <g opacity={goodTile}>
          <rect x={486} y={160} width={124} height={44} rx={10} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          {[0, 1, 2, 3].map((i) => (
            <Coin key={i} cx={508 + i * 27} cy={182} />
          ))}
        </g>
        <g opacity={badTile}>
          <rect x={626} y={160} width={88} height={44} rx={10} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          <text x={670} y={188} textAnchor="middle" fill={ANIM.muted} fontSize={18} fontWeight={500}>
            꽝
          </text>
        </g>
        <g opacity={avg}>
          <text x={90} y={172} fill={ANIM.muted} fontSize={13}>
            평균으로 받는 동전
          </text>
          <rect x={90} y={180} width={200} height={14} rx={4} fill={ANIM.border} />
          <rect x={90} y={180} width={100 * avg} height={14} rx={4} fill={ANIM.muted} />
          <text x={510} y={172} fill={ANIM.muted} fontSize={13}>
            평균으로 받는 동전
          </text>
          <rect x={510} y={180} width={200} height={14} rx={4} fill={ANIM.border} />
          <rect x={510} y={180} width={200 * avg} height={14} rx={4} fill={ANIM.accent} />
        </g>
        <Habit x={200} y={236} p={0.5} label="습관" opacity={habit} />
        <g opacity={pickOut}>
          <Arrow d={line(520, 232, 580, 150)} t={pick} color={ANIM.accent} width={2} />
        </g>
        <g opacity={fix}>
          <Habit x={200} y={272} p={newP} label="고친 뒤" />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '기계가 두 대 있습니다. 기계 A 는 늘 동전을 하나 줍니다' },
          { from: 1 * BEAT, text: '기계 B 는 어떤 때는 동전을 많이 주고, 어떤 때는 하나도 안 줍니다' },
          { from: 2 * BEAT, text: '평균으로 따지면 B 가 더 낫습니다' },
          { from: 3 * BEAT, text: '습관은 두 기계를 얼마나 자주 고르는지입니다. 막대로 나타내 봅시다' },
          { from: 4 * BEAT, text: '그런데 B 를 골랐더니 하필 꽝이 나왔습니다' },
          { from: 5 * BEAT, text: '이 결과만 보고 습관을 고치면 B 를 덜 고르게 됩니다' },
          { from: 6 * BEAT, text: '다음에는 동전을 많이 줄 수도 있었습니다' },
          { from: 7 * BEAT, text: '한 번의 결과는 운일 수 있습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: fixing the habit too much ----------

const BIG_BEATS = 6

function Big({ f }: { f: number }) {
  const small = beat(f, 0, 40)
  const big = beat(f, 1, 50)
  const boxes = beat(f, 2, 30)
  const news = beat(f, 3, 50)
  const stuck = beat(f, 4, 40)
  const waste = beat(f, 5, 30)
  const phaseA = 1 - beat(f, 5, 20)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={phaseA}>
          <Habit x={200} y={64} p={0.5} label="전" opacity={fade(f, 0, 14)} />
          <Habit x={200} y={96} p={0.5 - 0.07 * small} label="조금 고침" opacity={small} />
          <Habit x={200} y={128} p={0.5 - 0.48 * big} label="크게 고침" opacity={big} color={ANIM.object} />
          <g opacity={boxes}>
            <Chip x={90} y={206} w={200} h={60} label="기계 A" size={20} lit={stuck > 0 ? 1 : 0} />
            <Chip x={510} y={206} w={200} h={60} label="기계 B" size={20} opacity={1 - 0.65 * stuck} />
            <Arrow d={line(170, 150, 170, 204)} t={boxes} color={ANIM.accent} width={6} />
            <Arrow d={line(592, 150, 592, 204)} t={boxes} color={ANIM.accent} width={1.2} />
          </g>
          <g opacity={news}>
            <Arrow d={line(240, 204, 240, 150)} t={news} color={ANIM.muted} width={5} />
            <Arrow d={line(640, 204, 640, 150)} t={news} color={ANIM.muted} width={1.2} />
            <text x={654} y={184} fill={ANIM.object} fontSize={13}>
              거의 없음
            </text>
            <text x={254} y={184} fill={ANIM.muted} fontSize={13}>
              결과가 쌓임
            </text>
          </g>
        </g>
        <g opacity={waste}>
          <Chip x={70} y={130} w={170} h={64} label="비싸게 모은 결과" size={17} />
          <Arrow d={line(246, 162, 306, 162)} t={waste} color={ANIM.accent} width={1.5} />
          <Chip x={312} y={130} w={170} h={64} label="조금 고침" size={17} lit={0.5} />
          <Arrow d={line(488, 162, 548, 162)} t={waste} color={ANIM.muted} width={1.5} />
          <Chip x={554} y={130} w={170} h={64} label="한 번 쓰고 버림" size={17} color={ANIM.object} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '습관을 조금만 고치면 B 막대가 살짝 줄어듭니다' },
          { from: 1 * BEAT, text: '한 번에 크게 고치면 B 막대가 거의 사라집니다' },
          { from: 2 * BEAT, text: '그러면 B 는 거의 고르지 않고 A 만 계속 고르게 됩니다' },
          { from: 3 * BEAT, text: '습관은 모은 결과로 고치는데, B 의 결과는 거의 들어오지 않습니다' },
          { from: 4 * BEAT, text: 'B 가 더 좋다는 것을 알 길이 없으니 한번 망가지면 회복하기 어렵습니다' },
          { from: 5 * BEAT, text: '그렇다고 아주 조금씩만 고치면 비싸게 모은 결과를 한 번 쓰고 버립니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: how far the habit has moved ----------

const COMPARE_BEATS = 5
// bar lengths of the old and new habit for each machine
const B_OLD = 240
const B_NEW = 300
const A_OLD = 240
const A_NEW = 180

function Compare({ f }: { f: number }) {
  const reuse = fade(f, 0, 14) * (1 - beat(f, 1, 20))
  const habits = beat(f, 1, 30) * (1 - beat(f, 2, 20))
  const pairs = beat(f, 2, 40)
  const guide = beat(f, 3, 40)
  const meter = beat(f, 3, 50)
  const meterA = beat(f, 4, 50)
  const base = 620
  const row = (y: number, len: number, color: string, label: string) => (
    <g>
      <text x={150} y={y + 12} textAnchor="end" fill={ANIM.muted} fontSize={12}>
        {label}
      </text>
      <rect x={160} y={y} width={len * pairs} height={16} rx={4} fill={color} opacity={0.9} />
    </g>
  )
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={reuse}>
          <Chip x={90} y={110} w={170} h={64} label="모은 결과" size={19} />
          <Chip x={540} y={110} w={140} h={64} label="습관" size={19} />
          <Arrow d={arc(264, 128, 536, 128, -34)} t={fade(f, 20, 60)} color={ANIM.accent} width={1.8} />
          <Arrow d={line(264, 142, 536, 142)} t={fade(f, 40, 80)} color={ANIM.accent} width={1.8} />
          <Arrow d={arc(264, 156, 536, 156, 34)} t={fade(f, 60, 100)} color={ANIM.accent} width={1.8} />
          <text x={400} y={206} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            같은 결과로 여러 번
          </text>
        </g>
        <g opacity={habits}>
          <Habit x={200} y={96} p={0.5} label="모을 때 습관" />
          <Habit x={200} y={140} p={0.6} label="지금 습관" color={ANIM.object} />
        </g>
        <g opacity={pairs}>
          <text x={60} y={72} fill={ANIM.text} fontSize={16} fontWeight={500}>
            기계 B
          </text>
          {row(82, B_OLD, ANIM.muted, '옛')}
          {row(106, B_NEW, ANIM.accent, '새')}
          <text x={60} y={162} fill={ANIM.text} fontSize={16} fontWeight={500}>
            기계 A
          </text>
          {row(172, A_OLD, ANIM.muted, '옛')}
          {row(196, A_NEW, ANIM.object, '새')}
        </g>
        <g opacity={guide}>
          <line x1={160 + B_OLD} y1={78} x2={160 + B_OLD} y2={126} stroke={ANIM.muted} strokeWidth={1.2} strokeDasharray="4 4" />
          <text x={160 + B_NEW + 10} y={118} fill={ANIM.accent} fontSize={13}>
            옛 막대의 몇 배?
          </text>
        </g>
        <g opacity={meter}>
          <text x={base} y={72} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            배수
          </text>
          <line x1={base} y1={80} x2={base} y2={214} stroke={ANIM.border} strokeWidth={2} />
          <text x={base} y={232} textAnchor="middle" fill={ANIM.muted} fontSize={12}>
            그대로
          </text>
          <rect x={base} y={92} width={60 * meter} height={18} rx={4} fill={ANIM.accent} />
          <text x={base + 70} y={106} fill={ANIM.accent} fontSize={13} opacity={meter}>
            늘어남
          </text>
        </g>
        <g opacity={meterA}>
          <rect x={base - 45 * meterA} y={182} width={45 * meterA} height={18} rx={4} fill={ANIM.object} />
          <text x={base - 53} y={196} textAnchor="end" fill={ANIM.object} fontSize={13}>
            줄어듦
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '한 번 모은 결과로 습관을 여러 번 고치고 싶습니다' },
          { from: 1 * BEAT, text: '그런데 고칠수록 습관은 결과를 모을 때의 습관과 달라집니다' },
          { from: 2 * BEAT, text: '그래서 같은 기계를 고르는 정도를 옛 습관과 새 습관끼리 견줍니다' },
          { from: 3 * BEAT, text: '새 막대가 옛 막대의 몇 배인지 보면 얼마나 달라졌는지 압니다' },
          { from: 4 * BEAT, text: '배수가 크면 많이 늘어난 것이고, 작으면 많이 줄어든 것입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: the fence ----------

const FENCE_BEATS = 9
const BASE_X = 400
const FENCE_L = 340
const FENCE_R = 460
const AXIS_Y = 190
// where the dot sits in beats 0..4
const DOT_AT = [400, 430, 460, 340, 280]

function Fence({ f }: { f: number }) {
  let dotX = DOT_AT[0]
  for (let i = 1; i < DOT_AT.length; i++) dotX += (DOT_AT[i] - DOT_AT[i - 1]) * fade(f, i * BEAT + 10, i * BEAT + 50)
  const meterOn = fade(f, 0, 20) * (1 - beat(f, 5, 20))
  const headers = ['', '보통의 경우', '결과가 좋았던 기계', '결과가 나빴던 기계', '결과가 좋았는데 배수가 줄어 있는 기계']
  const header = headers.reduce((acc, h, i) => (f >= i * BEAT ? h : acc), '')
  const stopR = beat(f, 2, 40) * (1 - beat(f, 3, 20))
  const stopL = beat(f, 3, 40) * (1 - beat(f, 4, 20))
  const back = beat(f, 4, 50)
  const posts = fade(f, 10, 40)
  const race = fade(f, 5 * BEAT + 10, 5 * BEAT + 90)
  const fenced = fade(f, 5 * BEAT + 10, 5 * BEAT + 60)
  const rows = beat(f, 5, 30) * (1 - beat(f, 6, 20))
  const names = beat(f, 6, 30)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={meterOn}>
          <text x={400} y={108} textAnchor="middle" fill={ANIM.accent} fontSize={15}>
            {header}
          </text>
          <rect x={FENCE_L} y={AXIS_Y - 28} width={FENCE_R - FENCE_L} height={56} rx={6} fill={ANIM.card} opacity={posts} />
          <line x1={150} y1={AXIS_Y} x2={650} y2={AXIS_Y} stroke={ANIM.border} strokeWidth={2} />
          <line x1={BASE_X} y1={AXIS_Y - 10} x2={BASE_X} y2={AXIS_Y + 10} stroke={ANIM.border} strokeWidth={2} />
          <text x={BASE_X} y={AXIS_Y + 50} textAnchor="middle" fill={ANIM.muted} fontSize={12}>
            그대로
          </text>
          <text x={170} y={AXIS_Y + 24} fill={ANIM.muted} fontSize={12}>
            줄어듦
          </text>
          <text x={630} y={AXIS_Y + 24} textAnchor="end" fill={ANIM.muted} fontSize={12}>
            늘어남
          </text>
          <g opacity={posts}>
            <line x1={FENCE_L} y1={AXIS_Y - 36} x2={FENCE_L} y2={AXIS_Y + 36} stroke={ANIM.accent} strokeWidth={4} strokeLinecap="round" />
            <line x1={FENCE_R} y1={AXIS_Y - 36} x2={FENCE_R} y2={AXIS_Y + 36} stroke={ANIM.accent} strokeWidth={4} strokeLinecap="round" />
          </g>
          <circle cx={dotX} cy={AXIS_Y} r={11} fill={dotX > FENCE_R + 1 || dotX < FENCE_L - 1 ? ANIM.object : ANIM.accent} />
          <Arrow d={line(405, AXIS_Y - 40, 440, AXIS_Y - 40)} t={beat(f, 1, 40) * (1 - beat(f, 2, 10))} color={ANIM.accent} width={2} />
          <text x={FENCE_R + 18} y={AXIS_Y - 46} fill={ANIM.accent} fontSize={15} opacity={stopR}>
            여기서 멈춤
          </text>
          <text x={FENCE_L - 18} y={AXIS_Y - 46} textAnchor="end" fill={ANIM.accent} fontSize={15} opacity={stopL}>
            여기서 멈춤
          </text>
          <Arrow d={line(dotX + 14, AXIS_Y + 44, FENCE_L + 4, AXIS_Y + 44)} t={back} color={ANIM.object} width={2.5} />
        </g>
        <g opacity={rows}>
          <Habit x={200} y={96} p={0.5} label="처음" />
          <Habit x={200} y={150} p={0.5 - 0.42 * race} label="울타리 없음" color={ANIM.object} />
          <Habit x={200} y={204} p={0.5 - 0.18 * fenced} label="울타리 있음" />
        </g>
        <g opacity={names}>
          <Chip x={60} y={120} w={170} h={56} label="옛 습관의 배수" size={17} />
          <Arrow d={line(236, 148, 306, 148)} t={names} color={ANIM.muted} width={1.5} />
          <Chip x={312} y={120} w={170} h={56} label="배수에 친 울타리" size={17} />
          <Arrow d={line(488, 148, 558, 148)} t={names} color={ANIM.muted} width={1.5} />
          <Chip x={564} y={120} w={170} h={56} label="이 방법" size={19} lit={1} />
          <text x={145} y={204} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={beat(f, 6, 40)}>
            probability ratio
          </text>
          <text x={397} y={204} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={beat(f, 6, 60)}>
            clip
          </text>
          <text x={649} y={204} textAnchor="middle" fill={ANIM.accent} fontSize={16} fontWeight={600} opacity={beat(f, 6, 80)}>
            PPO
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '새 습관이 옛 습관에서 너무 멀어지지 않게 배수에 울타리를 칩니다' },
          { from: 1 * BEAT, text: '배수가 울타리 안에 있으면 평소대로 고칩니다' },
          { from: 2 * BEAT, text: '결과가 좋았던 기계의 배수가 울타리 끝까지 늘면 더 늘리지 않습니다' },
          { from: 3 * BEAT, text: '결과가 나빴던 기계의 배수가 울타리 끝까지 줄면 더 줄이지 않습니다' },
          { from: 4 * BEAT, text: '좋았던 기계의 배수가 오히려 줄어 울타리 밖이라면, 다시 늘립니다' },
          { from: 5 * BEAT, text: '그래서 꽝이 나온 결과를 여러 번 써도 B 막대는 어느 선에서 멈춥니다' },
          { from: 6 * BEAT, text: '배수를 probability ratio 라고 부릅니다' },
          { from: 7 * BEAT, text: '울타리를 clip 이라고 부릅니다' },
          { from: 8 * BEAT, text: '이 방법이 PPO 입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: thousands of simulated robots ----------

const ROBOT_BEATS = 7
const GRID = { x: 40, y: 84, cols: 8, rows: 4, cell: 34 }
const ROBOT_LUCK = { row: 1, col: 5 }

function RobotGlyph({ cx, cy, color, opacity }: { cx: number; cy: number; color: string; opacity: number }) {
  return (
    <g opacity={opacity} stroke={color} strokeWidth={2} strokeLinecap="round">
      <rect x={cx - 9} y={cy - 8} width={18} height={10} rx={3} fill={color} />
      <line x1={cx - 6} y1={cy + 3} x2={cx - 6} y2={cy + 9} />
      <line x1={cx + 6} y1={cy + 3} x2={cx + 6} y2={cy + 9} />
    </g>
  )
}

function Robots({ f }: { f: number }) {
  const first = fade(f, 10, 30)
  const crowd = (row: number, col: number) => (row === 0 && col === 0 ? first : fade(f, BEAT + (row + col) * 3, BEAT + 24 + (row + col) * 3))
  const toResults = fade(f, BEAT + 50, BEAT + 90)
  const results = fade(f, BEAT + 40, BEAT + 80)
  const unlucky = beat(f, 2, 30)
  const fixes = beat(f, 3, 30)
  const dropped = beat(f, 4, 40)
  const loop = fade(f, 4 * BEAT + 40, 4 * BEAT + 90)
  const labels = beat(f, 5, 30)
  const cx = (col: number) => GRID.x + col * GRID.cell + GRID.cell / 2
  const cy = (row: number) => GRID.y + row * GRID.cell + GRID.cell / 2
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {Array.from({ length: GRID.rows }, (_, row) =>
          Array.from({ length: GRID.cols }, (_, col) => {
            const isLuck = row === ROBOT_LUCK.row && col === ROBOT_LUCK.col
            return <RobotGlyph key={`${row}-${col}`} cx={cx(col)} cy={cy(row)} color={isLuck && unlucky > 0.5 ? ANIM.object : ANIM.muted} opacity={crowd(row, col)} />
          }),
        )}
        <text x={GRID.x} y={GRID.y + GRID.rows * GRID.cell + 28} fill={ANIM.muted} fontSize={13} opacity={beat(f, 1, 30)}>
          같은 로봇을 한꺼번에
        </text>
        <Arrow d={line(322, 152, 380, 152)} t={toResults} color={ANIM.accent} width={2} />
        <g opacity={results * (1 - 0.6 * dropped)}>
          <Chip x={386} y={120} w={120} h={64} label="결과 묶음" size={18} lit={unlucky * 0.5} />
        </g>
        <g opacity={fixes}>
          <Arrow d={arc(512, 138, 614, 138, -34)} t={fade(f, 3 * BEAT + 10, 3 * BEAT + 50)} color={ANIM.accent} width={1.8} />
          <Arrow d={line(512, 152, 614, 152)} t={fade(f, 3 * BEAT + 30, 3 * BEAT + 70)} color={ANIM.accent} width={1.8} />
          <Arrow d={arc(512, 166, 614, 166, 34)} t={fade(f, 3 * BEAT + 50, 3 * BEAT + 90)} color={ANIM.accent} width={1.8} />
        </g>
        <Chip x={620} y={120} w={140} h={64} label="습관" size={18} opacity={fixes} lit={fixes * 0.5} />
        <Arrow d={arc(690, 116, 176, 82, -80)} t={loop} color={ANIM.muted} width={1.8} />
        <g opacity={labels}>
          <text x={176} y={GRID.y - 30} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            모으기
          </text>
          <text x={446} y={112} textAnchor="middle" fill={ANIM.object} fontSize={14}>
            버리기
          </text>
          <text x={690} y={206} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            고치기
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇의 보행도 같은 방식으로 배웁니다. 시뮬레이션 속 로봇이 걸어 봅니다' },
          { from: 1 * BEAT, text: '같은 로봇 수천 대를 한꺼번에 걷게 해서 결과를 모읍니다' },
          { from: 2 * BEAT, text: '결과가 많으면 운 나쁜 한 번이 많은 결과 속에 묻힙니다' },
          { from: 3 * BEAT, text: '모은 결과로 울타리 안에서 여러 번 고칩니다' },
          { from: 4 * BEAT, text: '다 쓴 결과는 버리고, 고친 습관으로 다시 모읍니다' },
          { from: 5 * BEAT, text: '모으고, 고치고, 버리는 한 바퀴를 되풀이합니다' },
          { from: 6 * BEAT, text: '보행 학습 도구도 PPO 를 기본으로 씁니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '기계 두 대와 습관', beats: MACHINE_BEATS, Scene: Machines },
  { title: '크게 고친 대가', beats: BIG_BEATS, Scene: Big },
  { title: '변화량 측정', beats: COMPARE_BEATS, Scene: Compare },
  { title: '울타리', beats: FENCE_BEATS, Scene: Fence },
  { title: '로봇 보행', beats: ROBOT_BEATS, Scene: Robots },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function PpoIntro() {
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
  component: PpoIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
