import type { ReactElement } from 'react'
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole Behavior Cloning lesson told without a single number or formula, so that someone meeting it for the first
// time can follow: a person drives and the car records "this scene, this much steering" → a robot driver is taught to
// guess the person's steering from those records → left to drive alone it steers slightly less, leaves the places the
// person ever drove, errs more there and slides out of the lane → a box in the road, where the person went left half
// the time and right half the time, so the middle (straight into the box) is the "average" answer → the same recipe
// on a robot arm picking a cup, and only in the last chapter the names: behavior cloning, compounding error,
// multimodal. One beat is one caption; nothing moves that the caption does not talk about. The captions use the
// lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

const clampOpt = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const

// the road every car scene is drawn on: two lane edges, the car runs left to right along the middle
const ROAD = { top: 90, bottom: 230, mid: 160 }

function Road({ opacity = 1 }: { opacity?: number }) {
  return (
    <g opacity={opacity}>
      <line x1={40} y1={ROAD.top} x2={760} y2={ROAD.top} stroke={ANIM.border} strokeWidth={3} />
      <line x1={40} y1={ROAD.bottom} x2={760} y2={ROAD.bottom} stroke={ANIM.border} strokeWidth={3} />
    </g>
  )
}

/** a car seen from above, centred on (x, y), turned by `rot` degrees */
function Car({ x, y, rot = 0, color = ANIM.accent, opacity = 1 }: { x: number; y: number; rot?: number; color?: string; opacity?: number }) {
  return (
    <g opacity={opacity} transform={`rotate(${rot} ${x} ${y})`}>
      <rect x={x - 26} y={y - 13} width={52} height={26} rx={8} fill={color} />
      <rect x={x + 2} y={y - 9} width={14} height={18} rx={3} fill={ANIM.bg} opacity={0.55} />
    </g>
  )
}

// ---------- chapter 1: a demonstration ----------

const DEMO_BEATS = 5

function Demo({ f }: { f: number }) {
  const rule = fade(f, 10, 34) * (1 - beat(f, 1))
  const drive = beat(f, 1, 40)
  const carX = 90 + 290 * drive
  const sensors = beat(f, 2, 40)
  const wheel = beat(f, 3, 40)
  const pairs = [0, 1, 2].map((k) => fade(f, 4 * BEAT + k * 24, 4 * BEAT + 24 + k * 24))
  const wheelCx = 560
  const wheelCy = 160
  const turn = 24 * wheel
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Road />
        <Car x={carX} y={ROAD.mid} />
        {/* beat 0: a rulebook nobody can finish */}
        <g opacity={rule}>
          <Chip x={330} y={ROAD.mid - 23} w={140} label="운전 규칙" lit={0} />
          <line x1={322} y1={ROAD.mid + 28} x2={478} y2={ROAD.mid - 28} stroke={ANIM.object} strokeWidth={3} strokeLinecap="round" />
        </g>
        {/* beat 1: a person drives */}
        <Chip x={330} y={34} w={140} h={36} label="사람이 운전" size={16} opacity={drive} />
        {/* beat 2: where the car is on the road */}
        <g opacity={sensors}>
          <Arrow d={line(carX, ROAD.mid - 16, carX, ROAD.top + 4)} t={sensors} color={ANIM.accent} width={1.5} />
          <Arrow d={line(carX, ROAD.mid + 16, carX, ROAD.bottom - 4)} t={sensors} color={ANIM.accent} width={1.5} />
          <text x={carX + 14} y={ROAD.top + 42} fill={ANIM.muted} fontSize={14}>
            왼쪽 경계까지
          </text>
          <text x={carX + 14} y={ROAD.bottom - 32} fill={ANIM.muted} fontSize={14}>
            오른쪽 경계까지
          </text>
        </g>
        {/* beat 3: how far the person turned the wheel */}
        <g opacity={wheel}>
          <circle cx={wheelCx} cy={wheelCy} r={28} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={2} />
          <g transform={`rotate(${turn} ${wheelCx} ${wheelCy})`} stroke={ANIM.text} strokeWidth={3} strokeLinecap="round">
            <line x1={wheelCx - 20} y1={wheelCy} x2={wheelCx + 20} y2={wheelCy} />
            <line x1={wheelCx} y1={wheelCy} x2={wheelCx} y2={wheelCy + 20} />
          </g>
          <text x={wheelCx} y={wheelCy + 54} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            핸들을 꺾은 정도
          </text>
        </g>
        {/* beat 4: scene and steering as pairs */}
        {pairs.map((p, k) => {
          const x = 60 + k * 240
          return (
            <g key={k} opacity={p}>
              <Chip x={x} y={252} w={90} h={38} label="장면" size={16} />
              <Arrow d={line(x + 96, 271, x + 124, 271)} t={p} color={ANIM.muted} width={1.5} />
              <Chip x={x + 130} y={252} w={90} h={38} label="핸들" size={16} lit={0.5} />
            </g>
          )
        })}
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '차를 스스로 달리게 하고 싶은데, 운전 규칙을 일일이 적기는 어렵습니다' },
          { from: 1 * BEAT, text: '그래서 운전을 잘하는 사람이 한 번 달려 보입니다' },
          { from: 2 * BEAT, text: '차는 달리는 동안 도로 위의 위치를 기록합니다' },
          { from: 3 * BEAT, text: '그 순간 사람이 핸들을 얼마나 꺾었는지도 함께 적습니다' },
          { from: 4 * BEAT, text: '순간마다 (장면, 핸들 각도) 쌍이 쌓입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: learning to copy the person ----------

const LEARN_BEATS = 5
const HUMAN_LEN = 170

function Learn({ f }: { f: number }) {
  const cards = [0, 1, 2].map((k) => fade(f, 8 + k * 14, 32 + k * 14))
  const robotIn = fade(f, 20, 50)
  const guess = beat(f, 1, 40)
  const compare = beat(f, 2, 40)
  const fix = beat(f, 3, 40)
  const robotLen = 40 + 90 * fade(f, 3 * BEAT + 20, 4 * BEAT - 10) + 40 * fade(f, 4 * BEAT, 4 * BEAT + 70)
  const gap = HUMAN_LEN - robotLen
  const done = fade(f, 4 * BEAT + 40, 4 * BEAT + 70)
  const bx = 560
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {cards.map((c, k) => (
          <Chip key={k} x={40} y={70 + k * 56} w={200} h={42} label="장면 → 핸들" size={16} opacity={c} lit={k === 0 ? guess : 0} />
        ))}
        <text x={40} y={60} fill={ANIM.muted} fontSize={14} opacity={cards[0]}>
          사람의 기록
        </text>
        <Chip x={330} y={115} w={150} h={70} label="로봇 운전자" size={18} opacity={robotIn} lit={guess} />
        <Arrow d={line(246, 91, 326, 140)} t={guess} color={ANIM.accent} width={2} />
        <Arrow d={line(484, 150, 548, 150)} t={guess} color={ANIM.accent} width={2} />
        {/* the two answers as bars */}
        <g opacity={guess}>
          <text x={bx} y={116} fill={ANIM.muted} fontSize={14}>
            로봇의 답
          </text>
          <rect x={bx} y={124} width={HUMAN_LEN} height={14} rx={5} fill={ANIM.border} />
          <rect x={bx} y={124} width={robotLen} height={14} rx={5} fill={ANIM.accent} />
        </g>
        <g opacity={compare}>
          <text x={bx} y={166} fill={ANIM.muted} fontSize={14}>
            사람의 답
          </text>
          <rect x={bx} y={174} width={HUMAN_LEN} height={14} rx={5} fill={ANIM.muted} />
          <text x={bx} y={226} fill={ANIM.object} fontSize={14} opacity={Math.min(1, gap / 40)}>
            틀린 만큼
          </text>
          <rect x={bx + robotLen} y={206} width={Math.max(0, gap)} height={14} rx={5} fill={ANIM.object} />
        </g>
        {/* beat 3: fix the robot by what was wrong, again and again */}
        <g opacity={fix}>
          <Arrow d={arc(bx + 60, 248, 420, 192, 50)} t={fix} color={ANIM.object} width={2} />
          <text x={470} y={290} fill={ANIM.muted} fontSize={14}>
            틀린 만큼 고치기
          </text>
        </g>
        <g opacity={done}>
          <Chip x={bx + 90} y={232} w={110} h={34} label="거의 같음" size={15} lit={1} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '이 기록으로 로봇 운전자를 가르칩니다' },
          { from: 1 * BEAT, text: '기록 속 장면을 보여 주고, 핸들을 어떻게 꺾을지 로봇이 먼저 맞혀 봅니다' },
          { from: 2 * BEAT, text: '그 답을 사람이 실제로 꺾은 만큼과 견주면 얼마나 틀렸는지 알 수 있습니다' },
          { from: 3 * BEAT, text: '틀린 만큼 로봇을 고치고, 같은 일을 기록마다 되풀이합니다' },
          { from: 4 * BEAT, text: '되풀이할수록 로봇의 답이 사람의 답에 가까워집니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: sliding out of the lane ----------

const SLIDE_BEATS = 6
const BAND = 26 // half-height of the places the person ever drove

/** how far below the middle the car has slid when it has covered `p` of the road */
const slide = (p: number) => (p < 0.35 ? (BAND / 0.35) * p : BAND + 175 * (p - 0.35) * (p - 0.35))
const pathPoint = (p: number) => ({ x: 90 + 620 * p, y: ROAD.mid + slide(p) })
const pathD = (p0: number, p1: number) => {
  const n = 40
  return Array.from({ length: n + 1 }, (_, i) => {
    const p = p0 + ((p1 - p0) * i) / n
    const { x, y } = pathPoint(p)
    return `${i === 0 ? 'M' : 'L'} ${x} ${y}`
  }).join(' ')
}

function Slide({ f }: { f: number }) {
  const p = interpolate(f, [0, BEAT, 2 * BEAT, 3 * BEAT, 4 * BEAT, 5 * BEAT, 6 * BEAT], [0, 0, 0.2, 0.38, 0.6, 0.85, 1], clampOpt)
  const pos = pathPoint(p)
  const ahead = pathPoint(Math.min(1, p + 0.01))
  const rot = (Math.atan2(ahead.y - pos.y, ahead.x - pos.x) * 180) / Math.PI
  const band = beat(f, 2, 30)
  const little = beat(f, 1, 30) * (1 - beat(f, 2, 20))
  const more = beat(f, 3, 30)
  const inside = Math.min(p, 0.35)
  const out = Math.max(p, 0.35)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Road />
        <g opacity={band}>
          <rect x={40} y={ROAD.mid - BAND} width={720} height={BAND * 2} rx={8} fill="none" stroke={ANIM.muted} strokeDasharray="6 6" strokeWidth={1.5} />
          <text x={48} y={ROAD.mid - BAND - 8} fill={ANIM.muted} fontSize={14}>
            사람이 달려 본 곳
          </text>
        </g>
        <path d={pathD(0, inside)} fill="none" stroke={ANIM.accent} strokeWidth={3} strokeLinecap="round" />
        {p > 0.35 && <path d={pathD(0.35, out)} fill="none" stroke={ANIM.object} strokeWidth={3} strokeLinecap="round" />}
        <Car x={pos.x} y={pos.y} rot={rot} color={p > 0.9 ? ANIM.object : ANIM.accent} />
        <text x={400} y={66} textAnchor="middle" fill={ANIM.accent} fontSize={15} opacity={little}>
          사람보다 조금 덜 꺾음
        </text>
        <text x={400} y={66} textAnchor="middle" fill={ANIM.object} fontSize={15} opacity={more * (1 - beat(f, 5, 20))}>
          처음 보는 곳이라 더 크게 틀림
        </text>
        <g opacity={beat(f, 0, 30) * (1 - beat(f, 1, 20))}>
          <Chip x={330} y={36} w={140} h={36} label="로봇이 운전" size={16} lit={1} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '이제 배운 로봇에게 운전을 맡겨 봅니다' },
          { from: 1 * BEAT, text: '배운 대로 거의 같게 꺾지만 사람보다 아주 조금 덜 꺾습니다' },
          { from: 2 * BEAT, text: '그러면 차는 사람이 한 번도 달리지 않은 곳으로 조금 벗어납니다' },
          { from: 3 * BEAT, text: '기록에 없던 장면이라 이번에는 더 많이 틀립니다' },
          { from: 4 * BEAT, text: '벗어날수록 더 틀리고, 더 틀릴수록 더 벗어납니다' },
          { from: 5 * BEAT, text: '작은 실수가 쌓여 결국 차는 차선 밖으로 나갑니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: two right answers ----------

const FORK_BEATS = 6
const BOX = { x: 470, y: ROAD.mid, s: 38 }
const START_X = 80
const LEFT = arc(START_X, ROAD.mid, 700, ROAD.mid, -104)
const RIGHT = arc(START_X, ROAD.mid, 700, ROAD.mid, 104)

function Fork({ f }: { f: number }) {
  const boxIn = fade(f, 10, 40)
  const leftT = fade(f, BEAT, BEAT + 50)
  const rightT = fade(f, BEAT + 40, BEAT + 90)
  const chips = beat(f, 2, 30)
  const mid = beat(f, 3, 30)
  const straightT = fade(f, 4 * BEAT, 4 * BEAT + 70)
  const pick = beat(f, 5, 30)
  const hit = fade(f, 4 * BEAT + 60, 4 * BEAT + 80) * (1 - pick)
  const carX = START_X + (BOX.x - BOX.s / 2 - 26 - START_X) * straightT * (1 - fade(f, 5 * BEAT, 5 * BEAT + 12))
  const straightGone = 1 - pick
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Road />
        <rect x={BOX.x - BOX.s / 2} y={BOX.y - BOX.s / 2} width={BOX.s} height={BOX.s} rx={4} fill={ANIM.card} stroke={hit > 0 ? ANIM.object : ANIM.muted} strokeWidth={2 + hit * 2} opacity={boxIn} />
        <Arrow d={LEFT} t={leftT} color={pick > 0 ? ANIM.accent : ANIM.muted} width={pick > 0 ? 3.5 : 2.5} />
        <g opacity={1 - pick * 0.7}>
          <Arrow d={RIGHT} t={rightT} color={ANIM.muted} width={2.5} />
        </g>
        <g opacity={straightGone}>
          <Arrow d={line(START_X, ROAD.mid, BOX.x - BOX.s / 2 - 24, ROAD.mid)} t={straightT} color={ANIM.object} width={3} />
        </g>
        <Car x={carX} y={ROAD.mid} color={hit > 0.5 ? ANIM.object : ANIM.accent} />
        {/* the two answers, then the one in the middle */}
        <g opacity={chips}>
          <Chip x={120} y={252} w={150} h={38} label="왼쪽으로 피함" size={16} />
          <Chip x={530} y={252} w={150} h={38} label="오른쪽으로 피함" size={16} />
          <text x={400} y={277} textAnchor="middle" fill={ANIM.muted} fontSize={15} opacity={1 - mid}>
            반반
          </text>
        </g>
        <g opacity={mid * (1 - pick)}>
          <Chip x={335} y={252} w={130} h={38} label="한가운데" size={16} lit={1} />
          <Arrow d={line(276, 271, 330, 271)} t={mid} color={ANIM.muted} width={1.5} />
          <Arrow d={line(524, 271, 470, 271)} t={mid} color={ANIM.muted} width={1.5} />
        </g>
        <g opacity={pick}>
          <Chip x={330} y={40} w={140} h={32} label="하나를 고름" size={15} lit={1} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '이번에는 길 한가운데에 상자가 떨어져 있습니다' },
          { from: 1 * BEAT, text: '사람은 어떤 때는 왼쪽으로, 어떤 때는 오른쪽으로 피했습니다' },
          { from: 2 * BEAT, text: '같은 장면인데 정답이 반반으로 갈립니다' },
          { from: 3 * BEAT, text: '로봇은 장면 하나에 답을 하나만 내야 해서, 두 답의 한가운데를 고릅니다' },
          { from: 4 * BEAT, text: '한가운데는 곧장 가는 길이라 상자에 부딪힙니다' },
          { from: 5 * BEAT, text: '정답이 둘로 갈리면 평균을 내지 말고 하나를 골라야 합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: a robot arm, and the names ----------

const ARM_BEATS = 9
const DEMO_SPOTS = [
  { x: 300, y: 150 },
  { x: 380, y: 215 },
  { x: 450, y: 140 },
  { x: 520, y: 205 },
  { x: 350, y: 180 },
]

function Arm({ f }: { f: number }) {
  const photo = fade(f, 10, 40)
  const joints = fade(f, 24, 54)
  const target = beat(f, 1, 40)
  const model = beat(f, 2, 40)
  const pipeline = 1 - beat(f, 3, 24)
  const table = beat(f, 3, 24) * (1 - beat(f, 5, 24))
  const inside = beat(f, 3, 40) * (1 - beat(f, 4, 20))
  const outside = beat(f, 4, 40)
  const recap = [5, 6, 7].map((i) => beat(f, i, 36))
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {/* beats 0-2: what is recorded and what is taught */}
        <g opacity={pipeline * (1 - beat(f, 5, 24))}>
          <Chip x={60} y={90} w={160} h={54} label="카메라 사진" size={17} opacity={photo} />
          <Chip x={60} y={170} w={160} h={54} label="관절 각도" size={17} opacity={joints} />
          <g opacity={model}>
            <Chip x={320} y={108} w={150} h={96} label="작은 모델" size={18} lit={model} />
            <Arrow d={line(226, 117, 314, 142)} t={model} color={ANIM.muted} width={2} />
            <Arrow d={line(226, 197, 314, 172)} t={model} color={ANIM.muted} width={2} />
            <Arrow d={line(476, 156, 584, 156)} t={model} color={ANIM.accent} width={2} />
          </g>
          <Chip x={590} y={126} w={150} h={60} label="다음 목표 각도" size={17} opacity={target} lit={target} />
        </g>
        {/* beats 3-4: where the cup was during the demonstrations */}
        <g opacity={table}>
          <rect x={160} y={64} width={480} height={236} rx={14} fill="none" stroke={ANIM.border} strokeWidth={2} />
          <rect x={250} y={112} width={300} height={140} rx={20} fill="none" stroke={ANIM.accent} strokeWidth={1.5} strokeDasharray="6 6" />
          <text x={256} y={104} fill={ANIM.accent} fontSize={14}>
            시연 때 컵을 놓은 자리
          </text>
          {DEMO_SPOTS.map((s, i) => (
            <circle key={i} cx={s.x} cy={s.y} r={7} fill={ANIM.muted} />
          ))}
          <g opacity={inside}>
            <rect x={405} y={160} width={26} height={26} rx={3} fill={ANIM.accent} />
            <text x={418} y={206} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
              잘 집음
            </text>
          </g>
          <g opacity={outside}>
            <rect x={562} y={236} width={26} height={26} rx={3} fill={ANIM.object} />
            <text x={540} y={284} textAnchor="middle" fill={ANIM.object} fontSize={14}>
              어떻게 움직일지 모름
            </text>
          </g>
        </g>
        {/* beats 5-7: the names, one column per beat */}
        <g opacity={recap[0]}>
          <Chip x={34} y={110} w={64} h={40} label="사진" size={14} />
          <Arrow d={line(102, 130, 126, 130)} t={recap[0]} color={ANIM.muted} width={1.5} />
          <Chip x={130} y={110} w={64} h={40} label="모델" size={14} lit={1} />
          <Arrow d={line(198, 130, 222, 130)} t={recap[0]} color={ANIM.muted} width={1.5} />
          <Chip x={226} y={110} w={64} h={40} label="각도" size={14} />
          <text x={162} y={204} textAnchor="middle" fill={ANIM.text} fontSize={17} fontWeight={600}>
            behavior cloning
          </text>
        </g>
        <g opacity={recap[1]}>
          <line x1={330} y1={110} x2={520} y2={110} stroke={ANIM.border} strokeWidth={2} />
          <line x1={330} y1={190} x2={520} y2={190} stroke={ANIM.border} strokeWidth={2} />
          <path d="M 336 150 Q 430 150 512 200" fill="none" stroke={ANIM.object} strokeWidth={3} strokeLinecap="round" />
          <text x={425} y={226} textAnchor="middle" fill={ANIM.text} fontSize={17} fontWeight={600}>
            compounding error
          </text>
        </g>
        <g opacity={recap[2]}>
          <rect x={650} y={133} width={28} height={28} rx={4} fill={ANIM.card} stroke={ANIM.muted} strokeWidth={2} />
          <path d={arc(572, 147, 756, 147, -60)} fill="none" stroke={ANIM.accent} strokeWidth={2.5} strokeLinecap="round" />
          <path d={arc(572, 147, 756, 147, 60)} fill="none" stroke={ANIM.accent} strokeWidth={2.5} strokeLinecap="round" />
          <line x1={572} y1={147} x2={640} y2={147} stroke={ANIM.object} strokeWidth={2.5} strokeLinecap="round" />
          <text x={664} y={226} textAnchor="middle" fill={ANIM.text} fontSize={17} fontWeight={600}>
            multimodal
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇 팔도 같습니다' },
          { from: 0 * BEAT + 60, text: '사람이 컵을 집는 동안 카메라 사진과 관절 각도를 기록합니다' },
          { from: 1 * BEAT, text: '같은 순간에 사람이 정한 다음 목표 각도도 함께 기록합니다' },
          { from: 2 * BEAT, text: '사진과 관절로 목표 각도를 맞히는 작은 모델을 같은 방식으로 가르칩니다' },
          { from: 3 * BEAT, text: '시연 때 컵을 놓았던 자리 사이라면 잘 집습니다' },
          { from: 4 * BEAT, text: '시연에 없던 자리에서는 어떻게 움직일지 알 수 없습니다' },
          { from: 5 * BEAT, text: '시연에서 (장면, 행동) 쌍을 배웁니다' },
          { from: 5 * BEAT + 60, text: '이 방법을 behavior cloning 이라고 부릅니다' },
          { from: 6 * BEAT, text: '벗어나 실수가 쌓이는 현상은 compounding error 입니다' },
          { from: 7 * BEAT, text: '정답이 여럿으로 갈린 시연을 multimodal 이라고 합니다' },
          { from: 8 * BEAT, text: '이런 시연은 평균을 내면 두 길 사이로 가 버립니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '시연', beats: DEMO_BEATS, Scene: Demo },
  { title: '시연 모방 학습', beats: LEARN_BEATS, Scene: Learn },
  { title: '밀려나는 차', beats: SLIDE_BEATS, Scene: Slide },
  { title: '갈라진 시연', beats: FORK_BEATS, Scene: Fork },
  { title: '로봇 팔', beats: ARM_BEATS, Scene: Arm },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function BehaviorCloningIntro() {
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
  component: BehaviorCloningIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
