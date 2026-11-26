import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole Autonomous Driving Stack lesson told without a single number or formula, following one example: a car meets
// a pedestrian ahead. The car keeps moving while it thinks → the work is split into steps that each run on their own
// beat → two maps (a dot map to find "where am I", a lane map for lanes, lights and stop lines) → guessing where the
// pedestrian will be and planning where to stop → the distance driven during a delay → how much the car is trusted with,
// and splitting the steps versus learning everything as one block. The terms (SAE level, ODD, autonomous driving stack,
// end-to-end) are named only in the last chapter. One beat is one caption; nothing moves that the caption does not talk
// about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

function Car({ x, y, color = ANIM.accent, opacity = 1 }: { x: number; y: number; color?: string; opacity?: number }) {
  return (
    <g opacity={opacity}>
      <rect x={x - 34} y={y - 14} width={68} height={28} rx={9} fill={ANIM.card} stroke={color} strokeWidth={2} />
      <rect x={x - 6} y={y - 9} width={22} height={18} rx={4} fill={color} opacity={0.35} />
      <circle cx={x - 20} cy={y + 14} r={5} fill={ANIM.border} />
      <circle cx={x + 20} cy={y + 14} r={5} fill={ANIM.border} />
    </g>
  )
}

function Walker({ x, y, opacity = 1 }: { x: number; y: number; opacity?: number }) {
  return (
    <g opacity={opacity} stroke={ANIM.object} strokeWidth={3} strokeLinecap="round" fill="none">
      <circle cx={x} cy={y - 20} r={6} fill={ANIM.object} />
      <line x1={x} y1={y - 12} x2={x} y2={y + 6} />
      <line x1={x} y1={y + 6} x2={x - 6} y2={y + 18} />
      <line x1={x} y1={y + 6} x2={x + 6} y2={y + 18} />
      <line x1={x - 8} y1={y - 6} x2={x + 8} y2={y - 6} />
    </g>
  )
}

// ---------- chapter 1: the moment to stop ----------

const STOP_BEATS = 4

function Moment({ f }: { f: number }) {
  const carIn = fade(f, 0, 20)
  const walkIn = beat(f, 1)
  const drive = fade(f, 2 * BEAT, 3 * BEAT)
  const carX = 90 + 170 * drive
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <line x1={0} y1={190} x2={W} y2={190} stroke={ANIM.border} strokeWidth={2} />
        <line x1={0} y1={250} x2={W} y2={250} stroke={ANIM.border} strokeWidth={2} />
        <line x1={0} y1={220} x2={W} y2={220} stroke={ANIM.border} strokeWidth={2} strokeDasharray="14 12" />
        <line x1={90} y1={220} x2={carX} y2={220} stroke={ANIM.accent} strokeWidth={3} strokeDasharray="4 8" opacity={drive > 0 ? 0.7 : 0} />
        <Car x={carX} y={220} opacity={carIn} />
        <Walker x={640} y={165} opacity={walkIn} />
        <text x={640} y={135} textAnchor="middle" fill={ANIM.muted} fontSize={14} opacity={walkIn}>
          앞의 사람
        </text>
        {[
          { x: 100, label: '내 위치' },
          { x: 325, label: '사람이 갈 곳' },
          { x: 550, label: '내 길과 속도' },
        ].map((c, k) => (
          <Chip key={c.label} x={c.x} y={70} w={150} label={c.label} size={17} opacity={fade(f, 3 * BEAT + k * 14, 3 * BEAT + 30 + k * 14)} />
        ))}
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '차가 길을 달리고 있습니다' },
          { from: 1 * BEAT, text: '앞에 사람이 나타났습니다' },
          { from: 2 * BEAT, text: '차는 생각하는 동안에도 계속 달립니다' },
          { from: 3 * BEAT, text: '그 짧은 사이에 알 것과 정할 것이 많습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: splitting the work ----------

const SPLIT_BEATS = 6
const STEPS = [
  { label: '내 위치 알기', sub: '지도 위 어디?', period: 6 },
  { label: '주변 보기', sub: '앞에 사람!', period: 11 },
  { label: '앞일 짐작', sub: '건널 것 같다', period: 17 },
  { label: '경로 결정', sub: '앞에서 서자', period: 14 },
  { label: '핸들·브레이크', sub: '천천히 밟기', period: 8 },
]

function Split({ f }: { f: number }) {
  const x = (i: number) => 35 + i * 150
  const rhythm = fade(f, 5 * BEAT, 5 * BEAT + 24)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {STEPS.map((s, i) => {
          const t = beat(f, i)
          const ticks = 9
          const lit = Math.floor(Math.max(0, f - 5 * BEAT) / s.period) % ticks
          return (
            <g key={s.label}>
              <Chip x={x(i)} y={100} w={130} label={s.label} size={16} opacity={t} />
              {i < STEPS.length - 1 && <Arrow d={line(x(i) + 134, 123, x(i + 1) - 4, 123)} t={fade(f, (i + 1) * BEAT, (i + 1) * BEAT + 24)} color={ANIM.muted} width={1.5} />}
              <text x={x(i) + 65} y={178} textAnchor="middle" fill={ANIM.muted} fontSize={14} opacity={t}>
                {s.sub}
              </text>
              <g opacity={rhythm}>
                {Array.from({ length: ticks }, (_, k) => (
                  <rect key={k} x={x(i) + 5 + k * 13.5} y={226} width={6} height={22} rx={2} fill={k === lit ? ANIM.accent : ANIM.border} />
                ))}
              </g>
            </g>
          )
        })}
        <text x={400} y={278} textAnchor="middle" fill={ANIM.muted} fontSize={14} opacity={rhythm}>
          막대가 깜박이는 박자 = 단계마다 새 결과를 내는 박자
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '그래서 일을 나눠 맡깁니다. 먼저 내가 지금 어디 있는지 압니다' },
          { from: 1 * BEAT, text: '다음은 주변 살피기입니다. 앞에 사람이 있군요' },
          { from: 2 * BEAT, text: '그 사람이 앞으로 어디로 갈지 짐작합니다' },
          { from: 3 * BEAT, text: '그러면 내가 갈 길과 속도를 정할 수 있습니다' },
          { from: 4 * BEAT, text: '마지막으로 핸들과 브레이크를 움직입니다' },
          { from: 5 * BEAT, text: '각 단계는 앞 단계를 기다리지 않고 제 주기로 결과를 냅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: two maps ----------

const MAP_BEATS = 6
const WALL_Y = 150
const SCAN_X = [100, 120, 140, 160, 180, 200, 220, 240]

function Maps({ f }: { f: number }) {
  const wallDots = [
    ...Array.from({ length: 21 }, (_, k) => ({ x: 70 + k * 14, y: WALL_Y })),
    ...Array.from({ length: 8 }, (_, k) => ({ x: 350, y: WALL_Y + 14 + k * 14 })),
  ]
  const scanIn = beat(f, 1)
  const near = beat(f, 2)
  const ease = fade(f, 3 * BEAT, 3 * BEAT + 70)
  const dx = 16 * (1 - ease)
  const dy = 24 * (1 - ease)
  const lanes = beat(f, 4, 40)
  const rules = beat(f, 5, 40)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <rect x={40} y={60} width={340} height={230} rx={12} fill="none" stroke={ANIM.border} strokeWidth={1.5} />
        <text x={58} y={84} fill={ANIM.muted} fontSize={14} opacity={beat(f, 0)}>
          점 지도
        </text>
        {wallDots.map((d, k) => (
          <circle key={k} cx={d.x} cy={d.y} r={2.6} fill={ANIM.muted} opacity={fade(f, k * 2, k * 2 + 20)} />
        ))}
        <g opacity={scanIn}>
          <Car x={170 + dx} y={225 + dy} />
          {SCAN_X.map((sx) => (
            <g key={sx}>
              <line x1={sx + dx} y1={WALL_Y + dy} x2={sx + dx} y2={WALL_Y} stroke={ANIM.object} strokeWidth={1.5} opacity={near * (1 - ease)} />
              <circle cx={sx + dx} cy={WALL_Y + dy} r={3.6} fill={ease > 0.95 ? ANIM.accent : ANIM.object} />
            </g>
          ))}
        </g>
        <text x={170} y={274} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={ease}>
          내 자리
        </text>

        <g opacity={lanes}>
          <rect x={420} y={60} width={340} height={230} rx={12} fill="none" stroke={ANIM.border} strokeWidth={1.5} />
          <text x={438} y={84} fill={ANIM.muted} fontSize={14}>
            차로 지도
          </text>
          <line x1={440} y1={170} x2={740} y2={170} stroke={ANIM.text} strokeWidth={2} opacity={0.7} />
          <line x1={440} y1={250} x2={740} y2={250} stroke={ANIM.text} strokeWidth={2} opacity={0.7} />
          <line x1={440} y1={210} x2={740} y2={210} stroke={ANIM.muted} strokeWidth={2} strokeDasharray="12 10" />
          <Arrow d={line(470, 230, 700, 230)} t={lanes} color={ANIM.accent} width={2} />
        </g>
        <g opacity={rules}>
          <line x1={620} y1={212} x2={620} y2={250} stroke={ANIM.object} strokeWidth={4} />
          <text x={620} y={273} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            정지선
          </text>
          <rect x={650} y={104} width={26} height={52} rx={6} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          <circle cx={663} cy={118} r={7} fill={ANIM.object} />
          <circle cx={663} cy={142} r={7} fill={ANIM.border} />
          <text x={700} y={134} fill={ANIM.muted} fontSize={13}>
            신호등
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '내 자리를 알려면 지도가 필요합니다' },
          { from: 0 * BEAT + 60, text: '먼저 미리 달리며 모은 점 지도가 있습니다' },
          { from: 1 * BEAT, text: '지금 센서가 본 점들을 이 지도에 겹쳐 봅니다' },
          { from: 2 * BEAT, text: '점이 벽에 가까울수록 잘 맞는 것으로 칩니다' },
          { from: 3 * BEAT, text: '잘 맞는 쪽으로 조금씩 옮기면 내 자리가 나옵니다' },
          { from: 4 * BEAT, text: '또 하나는 차로 지도입니다. 차로의 경계와 이어짐이 적혀 있습니다' },
          { from: 5 * BEAT, text: '지도에 신호등과 정지선도 적혀 있어 어디서 서야 하는지 알 수 있습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: guessing and planning ----------

const PLAN_BEATS = 5
const SPEED_PATH = 'M 90 268 L 250 268 C 340 268 390 298 450 298 L 520 298'

function Plan({ f }: { f: number }) {
  const aim = beat(f, 0, 40)
  const guess = beat(f, 1, 40)
  const weigh = fade(f, 2 * BEAT, 2 * BEAT + 50)
  const drive = fade(f, 3 * BEAT, 3 * BEAT + 80)
  const mark = beat(f, 3)
  const graph = fade(f, 4 * BEAT, 4 * BEAT + 60)
  const carX = 90 + 320 * drive
  const pathA = Array.from({ length: 6 }, (_, k) => ({ x: 510, y: 150 + k * 20 }))
  const pathB = Array.from({ length: 6 }, (_, k) => ({ x: 535 + k * 22, y: 125 }))
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <line x1={40} y1={160} x2={760} y2={160} stroke={ANIM.border} strokeWidth={2} />
        <line x1={40} y1={240} x2={760} y2={240} stroke={ANIM.border} strokeWidth={2} />
        <line x1={40} y1={200} x2={760} y2={200} stroke={ANIM.border} strokeWidth={2} strokeDasharray="14 12" />
        {Array.from({ length: 5 }, (_, k) => (
          <rect key={k} x={480} y={166 + k * 15} width={60} height={8} fill={ANIM.muted} opacity={0.4} />
        ))}
        <Car x={carX} y={220} />
        <Walker x={510} y={125} />
        <g opacity={aim * (1 - mark)}>
          <Arrow d={line(135, 220, 470, 220)} t={aim} color={ANIM.accent} width={2} />
        </g>
        <g opacity={guess}>
          {pathA.map((d, k) => (
            <circle key={`a${k}`} cx={d.x} cy={d.y + 14} r={4 + 1.6 * weigh} fill={ANIM.object} opacity={0.5 + 0.5 * weigh} />
          ))}
          {pathB.map((d, k) => (
            <circle key={`b${k}`} cx={d.x} cy={d.y} r={4 - 1.6 * weigh} fill={ANIM.object} opacity={1 - 0.5 * weigh} />
          ))}
        </g>
        <g opacity={mark}>
          <line x1={450} y1={200} x2={450} y2={240} stroke={ANIM.accent} strokeWidth={4} />
          <text x={410} y={152} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            서는 자리
          </text>
          <line x1={430} y1={158} x2={448} y2={196} stroke={ANIM.accent} strokeWidth={1.2} opacity={0.7} />
        </g>
        <g opacity={graph > 0 ? 1 : 0}>
          <text x={40} y={262} fill={ANIM.muted} fontSize={13}>
            속도
          </text>
          <Arrow d={SPEED_PATH} t={graph} color={ANIM.accent} width={3} head={false} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '사람이 지금 있는 곳이 아니라 내 차가 지날 때 있을 곳을 봅니다' },
          { from: 1 * BEAT, text: '그래서 사람이 갈 수 있는 길마다 앞으로의 위치를 짐작합니다' },
          { from: 2 * BEAT, text: '길이 여럿이면 그럴듯한 정도를 굵기로 나눕니다' },
          { from: 3 * BEAT, text: '내 차는 건널 자리 앞에서 서기로 합니다' },
          { from: 4 * BEAT, text: '서기까지 언제부터 속도를 줄일지도 함께 정합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: distance driven during the delay ----------

const LATE_BEATS = 4
const X0 = 90
const SEGS = [
  { label: '센서', w: 80 },
  { label: '계산', w: 110 },
  { label: '명령', w: 50 },
  { label: '브레이크', w: 80 },
]
const LANE_A = 180
const LANE_B = 250

function Late({ f }: { f: number }) {
  const stretch = fade(f, 3 * BEAT, 3 * BEAT + 60)
  const widths = SEGS.map((s, k) => (k === 1 ? s.w + 80 * stretch : s.w))
  const total = widths.reduce((a, b) => a + b, 0)
  const driveA = fade(f, 1 * BEAT, 1 * BEAT + 90)
  const driveB = fade(f, 2 * BEAT, 2 * BEAT + 90)
  const posA = X0 + total * driveA
  const posB = X0 + 640 * driveB
  const bOpacity = beat(f, 2) * (1 - stretch)
  let acc = X0
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <text x={X0} y={68} fill={ANIM.muted} fontSize={13} opacity={fade(f, 0, 20)}>
          사람을 본 순간
        </text>
        <text x={X0 + total} y={68} textAnchor="end" fill={ANIM.muted} fontSize={13} opacity={fade(f, 3 * 20, 3 * 20 + 20)}>
          브레이크가 걸림
        </text>
        {SEGS.map((s, k) => {
          const x = acc
          acc += widths[k]
          const late = k === 1 && stretch > 0
          return (
            <g key={s.label} opacity={fade(f, k * 25, k * 25 + 20)}>
              <rect x={x} y={78} width={widths[k] - 3} height={36} rx={8} fill={ANIM.card} stroke={late ? ANIM.object : ANIM.border} strokeWidth={1.5 + stretch} />
              <text x={x + (widths[k] - 3) / 2} y={101} textAnchor="middle" fill={late ? ANIM.object : ANIM.text} fontSize={14}>
                {s.label}
              </text>
            </g>
          )
        })}
        <line x1={X0} y1={LANE_A} x2={760} y2={LANE_A} stroke={ANIM.border} strokeWidth={1.5} strokeDasharray="10 10" opacity={beat(f, 1)} />
        <line x1={X0} y1={LANE_B} x2={760} y2={LANE_B} stroke={ANIM.border} strokeWidth={1.5} strokeDasharray="10 10" opacity={bOpacity} />
        <line x1={X0} y1={150} x2={X0} y2={280} stroke={ANIM.muted} strokeWidth={1.5} strokeDasharray="4 6" opacity={beat(f, 1)} />
        <g opacity={beat(f, 1)}>
          <line x1={X0} y1={LANE_A} x2={Math.min(posA, X0 + 320)} y2={LANE_A} stroke={ANIM.accent} strokeWidth={3} />
          <line x1={X0 + 320} y1={LANE_A} x2={Math.max(posA, X0 + 320)} y2={LANE_A} stroke={ANIM.object} strokeWidth={3} opacity={stretch > 0 ? 1 : 0} />
          <Car x={posA - 34} y={LANE_A} />
          <text x={posA} y={LANE_A - 28} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={driveA > 0.98 ? 1 : 0}>
            이만큼 달림
          </text>
        </g>
        <g opacity={bOpacity}>
          <line x1={X0} y1={LANE_B} x2={posB} y2={LANE_B} stroke={ANIM.accent} strokeWidth={3} />
          <Car x={posB - 34} y={LANE_B} />
          <text x={posB} y={LANE_B - 28} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={driveB > 0.98 ? 1 : 0}>
            두 배 빠르면 두 배
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '사람을 본 순간부터 브레이크가 걸리기까지도 시간이 걸립니다' },
          { from: 1 * BEAT, text: '그동안 차는 달리던 속도 그대로 갑니다' },
          { from: 2 * BEAT, text: '빠르게 달릴수록 같은 시간에 훨씬 더 멀리 갑니다' },
          { from: 3 * BEAT, text: '계산이 가끔 한 번 늦어져도 그만큼 더 가므로 대비해야 합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 6: how much to trust, and the other way ----------

const SCOPE_BEATS = 6
const COLS = [0, 0.2, 0.45, 0.75, 0.95, 1]
const COL_BASE = 274
const COL_H = 130
const CHAIN = ['위치', '주변 보기', '앞일', '경로 결정', '움직임']

function Scope({ f }: { f: number }) {
  const cols = 1 - fade(f, BEAT - 16, BEAT)
  const box = fade(f, 50, 90)
  const chain = beat(f, 1)
  const whole = beat(f, 2, 30)
  const costs = beat(f, 3)
  const named = beat(f, 4)
  const x = (i: number) => 65 + i * 140
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={cols}>
          <rect x={60} y={62} width={14} height={14} rx={3} fill={ANIM.muted} opacity={0.35} />
          <text x={82} y={74} fill={ANIM.muted} fontSize={13}>
            사람이 맡음
          </text>
          <rect x={170} y={62} width={14} height={14} rx={3} fill={ANIM.accent} opacity={0.8} />
          <text x={192} y={74} fill={ANIM.muted} fontSize={13}>
            차가 맡음
          </text>
          {COLS.map((c, i) => {
            const cx = 100 + i * 120
            const carH = COL_H * c * fade(f, i * 8, i * 8 + 24)
            return (
              <g key={i}>
                <rect x={cx - 28} y={COL_BASE - COL_H} width={56} height={COL_H - carH} rx={4} fill={ANIM.muted} opacity={0.3} />
                <rect x={cx - 28} y={COL_BASE - carH} width={56} height={carH} rx={4} fill={ANIM.accent} opacity={0.8} />
              </g>
            )
          })}
          <g opacity={box}>
            <rect x={180} y={132} width={400} height={150} rx={14} fill="none" stroke={ANIM.accent} strokeWidth={1.5} strokeDasharray="8 6" />
            <text x={380} y={124} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
              정한 길·날씨·속도 안에서만
            </text>
          </g>
        </g>

        <g opacity={chain}>
          <text x={65} y={94} fill={ANIM.muted} fontSize={14} opacity={1 - named}>
            사람이 나눈 단계
          </text>
          <text x={65} y={94} fill={ANIM.accent} fontSize={14} opacity={named}>
            autonomous driving stack
          </text>
          {CHAIN.map((c, i) => (
            <g key={c}>
              <Chip x={x(i)} y={106} w={110} label={c} size={16} />
              {i < CHAIN.length - 1 && <Arrow d={line(x(i) + 112, 129, x(i + 1) - 2, 129)} t={chain} color={ANIM.muted} width={1.5} />}
            </g>
          ))}
        </g>

        <g opacity={whole}>
          <text x={65} y={196} fill={ANIM.muted} fontSize={14} opacity={1 - named}>
            한 덩어리로 배우는 방식
          </text>
          <text x={65} y={196} fill={ANIM.accent} fontSize={14} opacity={named}>
            end-to-end
          </text>
          <rect x={65} y={208} width={670} height={46} rx={12} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={2} />
          <text x={400} y={237} textAnchor="middle" fill={ANIM.text} fontSize={18} fontWeight={500}>
            센서 영상 → 한 덩어리 → 계획 경로
          </text>
        </g>
        <g opacity={costs}>
          <text x={250} y={284} textAnchor="middle" fill={ANIM.object} fontSize={14}>
            계산이 오래 걸림
          </text>
          <text x={560} y={284} textAnchor="middle" fill={ANIM.object} fontSize={14}>
            틀린 곳을 찾기 어려움
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '차가 맡는 범위를 SAE level 로 나눕니다' },
          { from: 0 * BEAT + 60, text: '맡는 곳은 ODD 라는 조건 안입니다' },
          { from: 1 * BEAT, text: '지금까지 본 것은 사람이 단계를 나눠 이어 붙인 방식입니다' },
          { from: 2 * BEAT, text: '센서에서 경로까지를 한 덩어리로 배우는 방식도 있습니다' },
          { from: 3 * BEAT, text: '대신 계산이 오래 걸리고, 틀린 곳을 찾기 어렵습니다' },
          { from: 4 * BEAT, text: '앞의 것이 autonomous driving stack 입니다' },
          { from: 5 * BEAT, text: '뒤의 것은 end-to-end 입니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '멈춰야 할 순간', beats: STOP_BEATS, Scene: Moment },
  { title: '업무 분담', beats: SPLIT_BEATS, Scene: Split },
  { title: '지도와 내 자리', beats: MAP_BEATS, Scene: Maps },
  { title: '앞일 짐작과 경로 결정', beats: PLAN_BEATS, Scene: Plan },
  { title: '계산 지연과 주행 거리', beats: LATE_BEATS, Scene: Late },
  { title: '맡기는 범위와 다른 방식', beats: SCOPE_BEATS, Scene: Scope },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function DrivingStackIntro() {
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
  component: DrivingStackIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
