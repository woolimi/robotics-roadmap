import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole One-step Flow lesson told without a single number or formula, with one example from start to end: a robot
// hand must reach past a box, and the demonstrations went around it half the time above and half the time below →
// the model builds the path in many small steps, which costs one model run per step → one big step along the starting
// direction runs into the middle (the box), because the path bends; what is needed is the direction from start to
// finish (the average speed) → methods that first need a trained "teacher" (reflow, distillation, consistency model) →
// methods that learn from scratch in one go (shortcut model, MeanFlow) → on a robot only the action-making part gets
// shorter, and the choice between the two routes can get weaker. One beat is one caption; nothing moves that the
// caption does not talk about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

// ---------- the stage shared by several chapters: hand on the left, box in the middle of the right, two ways round ----------

const START = { x: 90, y: 175 }
const BOX = { x: 690, y: 175, w: 56, h: 56 }
// the real path heads for the box first (the direction at the start), then bends round it: a cubic Bezier through these four points
const UP = [
  [90, 175],
  [400, 178],
  [570, 175],
  [690, 95],
]
const DOWN = UP.map(([x, y]) => [x, 350 - y])
const GOAL_UP = { x: UP[3][0], y: UP[3][1] }
const GOAL_DOWN = { x: DOWN[3][0], y: DOWN[3][1] }

const bez = (p: number[][], t: number) => {
  const u = 1 - t
  const k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]
  return { x: k[0] * p[0][0] + k[1] * p[1][0] + k[2] * p[2][0] + k[3] * p[3][0], y: k[0] * p[0][1] + k[1] * p[1][1] + k[2] * p[2][1] + k[3] * p[3][1] }
}
const bezD = (p: number[][]) => `M ${p[0][0]} ${p[0][1]} C ${p[1][0]} ${p[1][1]}, ${p[2][0]} ${p[2][1]}, ${p[3][0]} ${p[3][1]}`

function Hand({ opacity = 1 }: { opacity?: number }) {
  return (
    <g opacity={opacity}>
      <circle cx={START.x} cy={START.y} r={11} fill={ANIM.card} stroke={ANIM.text} strokeWidth={2.5} />
      <text x={START.x} y={START.y + 32} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
        손
      </text>
    </g>
  )
}

function Obstacle({ opacity = 1, lit = 0 }: { opacity?: number; lit?: number }) {
  return (
    <g opacity={opacity}>
      <rect x={BOX.x - BOX.w / 2} y={BOX.y - BOX.h / 2} width={BOX.w} height={BOX.h} rx={6} fill={ANIM.card} stroke={lit > 0 ? ANIM.object : ANIM.border} strokeWidth={1.5 + lit} />
      <text x={BOX.x} y={BOX.y + 5} textAnchor="middle" fill={ANIM.text} fontSize={16} fontWeight={500}>
        상자
      </text>
    </g>
  )
}

function Goal({ x, y, opacity = 1, lit = 0 }: { x: number; y: number; opacity?: number; lit?: number }) {
  return <circle cx={x} cy={y} r={13} fill="none" stroke={lit > 0 ? ANIM.accent : ANIM.muted} strokeWidth={1.5 + lit} strokeDasharray="4 4" opacity={opacity} />
}

// ---------- chapter 1: many small steps, many model runs ----------

const STEP_DOTS = 10
const SLOW_BEATS = 6

function Slow({ f }: { f: number }) {
  const stage = beat(f, 0, 30)
  const ways = beat(f, 1, 40)
  const dotOn = (i: number) => fade(f, 2 * BEAT + 6 + i * 9, 2 * BEAT + 15 + i * 9)
  const runStart = 3 * BEAT
  const running = f >= runStart && f < 4 * BEAT
  const active = running ? Math.min(STEP_DOTS - 1, Math.floor((f - runStart) / 12)) : -1
  const modelIn = beat(f, 3)
  const clock = fade(f, 4 * BEAT + 10, 5 * BEAT - 10)
  const clockIn = beat(f, 4) * (1 - beat(f, 5))
  const ask = beat(f, 5)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Hand opacity={stage} />
        <Obstacle opacity={stage} />
        <g opacity={ways}>
          <Arrow d={bezD(UP)} t={ways} color={ANIM.muted} width={3} head={false} />
          <Arrow d={bezD(DOWN)} t={ways} color={ANIM.muted} width={3} head={false} />
          <Goal x={GOAL_UP.x} y={GOAL_UP.y} />
          <Goal x={GOAL_DOWN.x} y={GOAL_DOWN.y} />
        </g>
        {Array.from({ length: STEP_DOTS }, (_, i) => {
          const p = bez(UP, (i + 1) / STEP_DOTS)
          const on = i === active
          return <circle key={i} cx={p.x} cy={p.y} r={on ? 8 : 5} fill={on ? ANIM.accent : ANIM.text} opacity={dotOn(i) * (1 - 0.7 * ask)} />
        })}
        <Chip x={350} y={48} w={100} h={34} label="모델" size={15} opacity={modelIn} lit={running ? 1 : 0} />
        <g opacity={clockIn}>
          <text x={START.x} y={278} fill={ANIM.muted} fontSize={13}>
            걸린 시간
          </text>
          <rect x={START.x} y={286} width={600} height={8} rx={4} fill={ANIM.card} stroke={ANIM.border} />
          <rect x={START.x} y={286} width={600 * clock} height={8} rx={4} fill={ANIM.accent} />
        </g>
        <text x={390} y={150} textAnchor="middle" fill={ANIM.accent} fontSize={22} fontWeight={600} opacity={ask}>
          한 걸음?
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇 팔이 상자 너머로 손을 뻗어야 합니다' },
          { from: 1 * BEAT, text: '사람 시연에서는 상자의 위로도, 아래로도 돌아갔습니다' },
          { from: 2 * BEAT, text: '모델은 출발점에서 길을 따라 조금씩 걸어가며 손의 경로를 만듭니다' },
          { from: 3 * BEAT, text: '걸음마다 모델 계산이 한 번씩 필요합니다' },
          { from: 4 * BEAT, text: '걸음이 많을수록 오래 걸리고, 로봇 옆의 작은 컴퓨터에서는 더 그렇습니다' },
          { from: 5 * BEAT, text: '그렇다면 한 걸음에 도착할 수는 없을까요?' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: the direction at the start is not the direction to the finish ----------

const ONE_BEATS = 6

function OneStep({ f }: { f: number }) {
  const pathsIn = fade(f, 0, 30)
  const first = beat(f, 0, 40)
  const middle = beat(f, 1)
  const full = beat(f, 2, 60)
  const bend = beat(f, 3, 60)
  const chord = beat(f, 4, 60)
  const names = beat(f, 5)
  const tipX = 250 + (BOX.x - BOX.w / 2 - 6 - 250) * full
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={pathsIn * 0.35}>
          <Arrow d={bezD(UP)} t={1} color={ANIM.muted} width={3} head={false} />
          <Arrow d={bezD(DOWN)} t={1} color={ANIM.muted} width={3} head={false} />
        </g>
        <Hand />
        <Obstacle lit={full > 0.9 && bend === 0 ? 1 : 0} />
        <Goal x={GOAL_UP.x} y={GOAL_UP.y} opacity={pathsIn} lit={chord} />
        <Goal x={GOAL_DOWN.x} y={GOAL_DOWN.y} opacity={pathsIn} />
        <g opacity={1 - 0.65 * bend}>
          <Arrow d={line(START.x + 16, START.y, 250, START.y)} t={first} color={ANIM.object} width={3.5} head={full === 0} />
          <Arrow d={line(250, START.y, tipX, START.y)} t={full} color={ANIM.object} width={3.5} />
        </g>
        <text x={190} y={150} textAnchor="middle" fill={ANIM.object} fontSize={14} opacity={middle * (1 - full)}>
          두 길의 가운데
        </text>
        <text x={BOX.x} y={BOX.y - 40} textAnchor="middle" fill={ANIM.object} fontSize={14} opacity={full > 0.9 ? 1 - bend : 0}>
          부딪힘
        </text>
        <Arrow d={bezD(UP)} t={bend} color={ANIM.accent} width={3.5} head={false} />
        <Arrow d={line(START.x + 14, START.y - 10, GOAL_UP.x - 18, GOAL_UP.y + 6)} t={chord} color={ANIM.accent} width={3.5} />
        <g opacity={names}>
          <text x={170} y={205} textAnchor="middle" fill={ANIM.object} fontSize={15}>
            순간 속도
          </text>
          <text x={330} y={118} textAnchor="middle" fill={ANIM.accent} fontSize={15}>
            평균 속도
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '한 걸음에 가 봅시다. 먼저 출발할 때 모델이 가리키는 방향을 봅니다' },
          { from: 1 * BEAT, text: '위로 가는 시연과 아래로 가는 시연이 반반이라, 방향은 두 길의 가운데입니다' },
          { from: 2 * BEAT, text: '그 방향으로 한 걸음을 끝까지 가면 상자에 부딪힙니다' },
          { from: 3 * BEAT, text: '실제 길은 휘어서 위쪽으로 돌아갑니다' },
          { from: 4 * BEAT, text: '필요한 것은 출발점에서 도착점까지 곧장 건너뛰는 방향입니다' },
          { from: 5 * BEAT, text: '처음 방향은 순간 속도, 건너뛰는 방향은 평균 속도라고 부릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: methods that need a trained teacher ----------

const FROM_Y = [140, 165, 185, 210]
const TO_Y = [82, 106, 244, 268]
const FROM_X = 100
const TO_X = 690
const TEACHER_BEATS = 7

function Teacher({ f }: { f: number }) {
  const starts = beat(f, 0, 30)
  const ask = beat(f, 0, 50) * (1 - beat(f, 1))
  const curves = beat(f, 1, 70)
  const pairs = beat(f, 2, 60)
  const student = beat(f, 3, 50)
  const tags = beat(f, 4)
  const same = beat(f, 5, 60)
  const two = beat(f, 6, 40)
  const pairScene = 1 - beat(f, 5, 24)
  const cx = [0, 0.3, 0.55, 0.75].map((t) => bez(UP, t))
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={pairScene}>
          {FROM_Y.map((y, i) => (
            <g key={i}>
              <circle cx={FROM_X} cy={y} r={6} fill={ANIM.text} opacity={starts} />
              <circle cx={TO_X} cy={TO_Y[i]} r={6} fill={ANIM.text} opacity={curves} />
              <g opacity={1 - 0.8 * pairs}>
                <Arrow d={`M ${FROM_X} ${y} C 380 ${y}, 440 ${TO_Y[i]}, ${TO_X} ${TO_Y[i]}`} t={curves} color={ANIM.muted} width={2} head={false} />
              </g>
              <Arrow d={line(FROM_X + 8, y, TO_X - 10, TO_Y[i])} t={pairs} color={student > 0.5 ? ANIM.accent : ANIM.muted} width={1.5 + student * 1.5} />
            </g>
          ))}
          <text x={TO_X - 40} y={180} textAnchor="middle" fill={ANIM.accent} fontSize={16} opacity={ask}>
            어디에 닿아야 할까?
          </text>
          <Chip x={350} y={48} w={100} h={34} label={student > 0.5 ? '학생' : '선생'} size={15} opacity={curves} lit={1} />
          <g opacity={tags}>
            <text x={250} y={296} textAnchor="middle" fill={ANIM.accent} fontSize={16}>
              reflow
            </text>
            <text x={550} y={296} textAnchor="middle" fill={ANIM.accent} fontSize={16}>
              distillation
            </text>
          </g>
        </g>
        <g opacity={same * (1 - two)}>
          <Arrow d={bezD(UP)} t={same} color={ANIM.muted} width={3} head={false} />
          <Goal x={GOAL_UP.x} y={GOAL_UP.y} lit={1} />
          {cx.map((p, i) => (
            <g key={i}>
              <circle cx={p.x} cy={p.y} r={6} fill={ANIM.text} />
              <Arrow d={arc(p.x + 6, p.y - 10, GOAL_UP.x - 16, GOAL_UP.y - 6, -50 - i * 8)} t={fade(f, 5 * BEAT + 20 + i * 14, 5 * BEAT + 60 + i * 14)} color={ANIM.accent} width={1.5} />
            </g>
          ))}
        </g>
        <g opacity={two}>
          <text x={190} y={140} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            먼저
          </text>
          <Chip x={110} y={150} w={160} h={46} label="선생 학습" lit={0.5} />
          <Arrow d={line(278, 173, 392, 173)} t={two} color={ANIM.accent} />
          <text x={530} y={140} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            그다음
          </text>
          <Chip x={450} y={150} w={160} h={46} label="학생 학습" lit={0.5} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '한 걸음에 가는 법을 배우려면, 시작점마다 닿을 자리를 알려 줘야 합니다' },
          { from: 1 * BEAT, text: '먼저 여러 걸음으로 가는 모델, 선생이 길을 끝까지 가 봅니다' },
          { from: 2 * BEAT, text: '시작점과 도착점을 이은 짝을 모읍니다' },
          { from: 3 * BEAT, text: '한 걸음으로 가는 모델, 학생이 그 짝을 보고 배웁니다' },
          { from: 4 * BEAT, text: '짝을 곧게 편 직선으로 다시 배우면 reflow 입니다' },
          { from: 4 * BEAT + 60, text: '선생의 결과를 따라 하면 distillation 입니다' },
          { from: 5 * BEAT, text: '같은 길 위의 점을 같은 도착점으로 보내면 consistency model 입니다' },
          { from: 6 * BEAT, text: '이 방법들은 대부분 선생을 먼저 학습해야 해서 학습이 두 단계입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: learning in one go, without a teacher ----------

const SCRATCH_BEATS = 5
const LADDER = [
  { y: 100, n: 4 },
  { y: 170, n: 2 },
  { y: 240, n: 1 },
]

function Scratch({ f }: { f: number }) {
  const base = beat(f, 0, 30)
  const twoSmall = beat(f, 1, 60)
  const sceneA = 1 - fade(f, 2 * BEAT - 12, 2 * BEAT)
  const ladder = fade(f, 2 * BEAT, 2 * BEAT + 12) * (1 - fade(f, 3 * BEAT - 12, 3 * BEAT))
  const mean = fade(f, 3 * BEAT, 3 * BEAT + 12) * (1 - fade(f, 4 * BEAT - 12, 4 * BEAT))
  const chips = fade(f, 4 * BEAT, 4 * BEAT + 24)
  const mid = bez(UP, 0.5)
  const xs = [90, 690]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={sceneA}>
          <g opacity={base}>
            <Arrow d={bezD(UP)} t={1} color={ANIM.muted} width={3} head={false} />
            <Hand />
            <Goal x={GOAL_UP.x} y={GOAL_UP.y} />
          </g>
          <Arrow d={line(START.x + 12, START.y + 4, mid.x - 8, mid.y)} t={twoSmall} color={ANIM.accent} width={3.5} />
          <Arrow d={line(mid.x + 4, mid.y - 4, GOAL_UP.x - 16, GOAL_UP.y + 8)} t={fade(f, BEAT + 40, BEAT + 90)} color={ANIM.accent} width={3.5} />
          <g opacity={fade(f, BEAT + 70, BEAT + 110)}>
            <Arrow d={line(START.x + 12, START.y + 40, GOAL_UP.x - 16, GOAL_UP.y + 50)} t={1} color={ANIM.text} width={2.5} />
            <text x={400} y={246} textAnchor="middle" fill={ANIM.text} fontSize={14}>
              큰 걸음 한 번
            </text>
            <text x={250} y={140} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
              작은 걸음 두 번
            </text>
          </g>
        </g>
        <g opacity={ladder}>
          <text x={xs[0]} y={62} fill={ANIM.accent} fontSize={16} fontWeight={600}>
            shortcut model
          </text>
          {LADDER.map((r, k) => (
            <g key={k} opacity={fade(f, 2 * BEAT + 12 + k * 30, 2 * BEAT + 42 + k * 30)}>
              {Array.from({ length: r.n }, (_, j) => {
                const w = (xs[1] - xs[0]) / r.n
                return <Arrow key={j} d={line(xs[0] + j * w + 6, r.y, xs[0] + (j + 1) * w - 10, r.y)} t={1} color={k === 2 ? ANIM.accent : ANIM.muted} width={3.5} />
              })}
            </g>
          ))}
        </g>
        <g opacity={mean}>
          <text x={120} y={62} fill={ANIM.accent} fontSize={16} fontWeight={600}>
            MeanFlow
          </text>
          <Arrow d={line(120, 220, 300, 220)} t={fade(f, 3 * BEAT + 12, 3 * BEAT + 50)} color={ANIM.object} width={3.5} />
          <Arrow d={line(300, 220, 620, 130)} t={fade(f, 3 * BEAT + 50, 3 * BEAT + 90)} color={ANIM.muted} width={3.5} />
          <Arrow d={line(120, 220, 620, 130)} t={fade(f, 3 * BEAT + 90, 4 * BEAT - 12)} color={ANIM.accent} width={3.5} />
          <text x={210} y={246} textAnchor="middle" fill={ANIM.object} fontSize={14} opacity={fade(f, 3 * BEAT + 12, 3 * BEAT + 40)}>
            순간 방향
          </text>
          <text x={480} y={206} textAnchor="middle" fill={ANIM.muted} fontSize={14} opacity={fade(f, 3 * BEAT + 50, 3 * BEAT + 80)}>
            방향이 바뀌는 만큼
          </text>
          <text x={340} y={152} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={fade(f, 3 * BEAT + 90, 3 * BEAT + 110)}>
            평균 방향
          </text>
        </g>
        <g opacity={chips}>
          <Chip x={210} y={150} w={140} h={46} label="선생" lit={0} opacity={0.4} />
          <line x1={200} y1={190} x2={360} y2={156} stroke={ANIM.object} strokeWidth={3} strokeLinecap="round" />
          <Chip x={450} y={150} w={150} h={46} label="한 번에 학습" lit={1} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '선생 없이 처음부터 배우는 방법도 있습니다' },
          { from: 1 * BEAT, text: '작은 걸음 두 번의 평균 방향은 큰 걸음 한 번의 방향과 같아야 합니다' },
          { from: 2 * BEAT, text: '작은 걸음을 쌓아 큰 걸음의 정답을 만드는 방법이 shortcut model 입니다' },
          { from: 3 * BEAT, text: '순간 방향에 방향이 바뀌는 만큼을 더하면 평균 방향이 됩니다' },
          { from: 3 * BEAT + 60, text: '이것이 MeanFlow 입니다' },
          { from: 4 * BEAT, text: '두 방법 모두 선생 없이 처음부터 한 번에 학습합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: on a robot ----------

const ROBOT_BEATS = 6
const BAR = { x: 150, w: 540, readW: 150 }

function Robot({ f }: { f: number }) {
  const bars = 1 - fade(f, 3 * BEAT - 12, 3 * BEAT)
  const first = beat(f, 0, 40)
  const shrink = fade(f, BEAT + 10, 2 * BEAT - 20)
  const keep = beat(f, 2)
  const routes = fade(f, 3 * BEAT, 3 * BEAT + 12) * (1 - fade(f, 4 * BEAT - 12, 4 * BEAT))
  const stray = beat(f, 3, 60)
  const precise = fade(f, 4 * BEAT, 4 * BEAT + 12) * (1 - fade(f, 5 * BEAT - 12, 5 * BEAT))
  const pick = fade(f, 5 * BEAT, 5 * BEAT + 24)
  const actW = (BAR.w - BAR.readW) * (1 - 0.9 * shrink)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={bars}>
          <text x={40} y={134} fill={ANIM.muted} fontSize={14} opacity={first}>
            여러 걸음
          </text>
          <g opacity={first}>
            <rect x={BAR.x} y={110} width={BAR.readW} height={36} rx={6} fill={ANIM.card} stroke={ANIM.muted} strokeWidth={1.5} />
            <text x={BAR.x + BAR.readW / 2} y={133} textAnchor="middle" fill={ANIM.text} fontSize={15}>
              사진·말 읽기
            </text>
            <rect x={BAR.x + BAR.readW} y={110} width={BAR.w - BAR.readW} height={36} rx={6} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={1.5} />
            <text x={BAR.x + BAR.readW + (BAR.w - BAR.readW) / 2} y={133} textAnchor="middle" fill={ANIM.text} fontSize={15}>
              동작 만들기
            </text>
          </g>
          <g opacity={beat(f, 1, 30)}>
            <text x={40} y={214} fill={ANIM.muted} fontSize={14}>
              한 걸음
            </text>
            <rect x={BAR.x} y={190} width={BAR.readW} height={36} rx={6} fill={ANIM.card} stroke={ANIM.muted} strokeWidth={1.5} />
            <text x={BAR.x + BAR.readW / 2} y={213} textAnchor="middle" fill={ANIM.text} fontSize={15}>
              사진·말 읽기
            </text>
            <rect x={BAR.x + BAR.readW} y={190} width={actW} height={36} rx={6} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={1.5} />
          </g>
          <g opacity={keep}>
            <text x={BAR.x + BAR.readW / 2} y={266} textAnchor="middle" fill={ANIM.object} fontSize={14}>
              그대로
            </text>
            <Arrow d={line(BAR.x + BAR.readW / 2, 252, BAR.x + BAR.readW / 2, 232)} t={1} color={ANIM.object} width={2} />
          </g>
        </g>
        <g opacity={routes}>
          <Hand />
          <Obstacle />
          <Arrow d={bezD(UP)} t={1} color={ANIM.muted} width={3} head={false} />
          <Arrow d={bezD(DOWN)} t={1} color={ANIM.muted} width={3} head={false} />
          <Goal x={GOAL_UP.x} y={GOAL_UP.y} />
          <Goal x={GOAL_DOWN.x} y={GOAL_DOWN.y} />
          <Arrow d={line(START.x + 16, START.y, BOX.x - BOX.w / 2 - 8, START.y)} t={stray} color={ANIM.object} width={4} />
          <text x={250} y={158} textAnchor="middle" fill={ANIM.object} fontSize={14} opacity={stray}>
            가끔 가운데로
          </text>
        </g>
        <g opacity={precise}>
          <circle cx={430} cy={160} r={34} fill="none" stroke={ANIM.muted} strokeWidth={2} />
          <circle cx={430} cy={160} r={5} fill={ANIM.muted} />
          <Arrow d={line(230, 160, 456, 138)} t={fade(f, 4 * BEAT + 20, 4 * BEAT + 70)} color={ANIM.object} width={3.5} />
          <text x={430} y={226} textAnchor="middle" fill={ANIM.object} fontSize={14} opacity={fade(f, 4 * BEAT + 60, 4 * BEAT + 90)}>
            조금 빗나감
          </text>
        </g>
        <g opacity={pick}>
          <Chip x={130} y={110} w={170} h={46} label="선생이 있다" size={17} />
          <Arrow d={line(308, 133, 392, 133)} t={pick} color={ANIM.accent} />
          <Chip x={400} y={110} w={270} h={46} label="선생으로 삼아 따라 하기" size={17} lit={1} />
          <Chip x={130} y={190} w={170} h={46} label="선생이 없다" size={17} />
          <Arrow d={line(308, 213, 392, 213)} t={pick} color={ANIM.accent} />
          <Chip x={400} y={190} w={270} h={46} label="처음부터 한 번에 배우기" size={17} lit={1} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇이 동작을 내는 시간은 두 부분입니다' },
          { from: 0 * BEAT + 60, text: '사진과 말을 읽는 시간과 동작을 만드는 시간입니다' },
          { from: 1 * BEAT, text: '한 걸음 모델은 동작을 만드는 부분만 줄입니다' },
          { from: 2 * BEAT, text: '읽는 시간은 그대로라서 전체는 그만큼 줄지 않습니다' },
          { from: 3 * BEAT, text: '위로 갈지 아래로 갈지 분명하지 않게 되어 가끔 가운데로 갈 수 있습니다' },
          { from: 4 * BEAT, text: '정밀해야 하는 과제에서는 성공률이 더 떨어질 수 있습니다' },
          { from: 5 * BEAT, text: '이미 쓰는 모델이 있으면 선생으로 삼고, 없으면 처음부터 배우게 합니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '느린 계산', beats: SLOW_BEATS, Scene: Slow },
  { title: '한 걸음의 한계', beats: ONE_BEATS, Scene: OneStep },
  { title: '선생이 필요한 방법', beats: TEACHER_BEATS, Scene: Teacher },
  { title: '선생 없는 학습', beats: SCRATCH_BEATS, Scene: Scratch },
  { title: '로봇 적용', beats: ROBOT_BEATS, Scene: Robot },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function OneStepFlowIntro() {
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
  component: OneStepFlowIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
