import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole VAE lesson told without a number or a formula, with one example from start to end: a robot that must get
// around a box, and demonstrations that go over the top or under the bottom. Averaging them runs into the box → squeeze a
// demonstration into a small piece of information and rebuild it (the autoencoder), which leaves gaps → make the
// squeezed piece a range instead of a point (the Gaussian encoder, with the reparameterization trick as "draw the luck
// outside first") → pull all ranges toward the middle against the wish to keep them apart (KL and β, posterior
// collapse) so that drawing from the middle gives a new demonstration → how ACT uses it: the encoder only while
// learning, a fixed middle value while running. The arithmetic stays in the lesson. One beat is one caption; nothing
// moves that the caption does not talk about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

// ---------- drawing helpers local to this animation ----------

type Kind = 'up' | 'down' | 'mid' | 'wobble'
type Route = { kind: Kind; t: number; color: string; width?: number; shift?: number }

/** a path from the start mark to the goal mark of a map card: over the box, under it, straight through it, or a wobble */
const routeD = (kind: Kind, x: number, y: number, w: number, h: number, shift = 0) => {
  const sx = x + w * 0.1
  const ex = x + w * 0.86
  const cy = y + h / 2
  const peak = h * 0.36 + shift
  if (kind === 'up') return `M ${sx} ${cy} Q ${x + w / 2} ${cy - 2 * peak} ${ex} ${cy}`
  if (kind === 'down') return `M ${sx} ${cy} Q ${x + w / 2} ${cy + 2 * peak} ${ex} ${cy}`
  if (kind === 'mid') return line(sx, cy, ex, cy)
  return `M ${sx} ${cy} C ${x + w * 0.3} ${cy - h * 0.3}, ${x + w * 0.4} ${cy + h * 0.3}, ${x + w * 0.5} ${cy} S ${x + w * 0.7} ${cy - h * 0.3}, ${ex} ${cy}`
}

/** a small top-down card: start mark, box in the middle, goal mark, and the routes drawn on it */
function MapCard({
  x,
  y,
  w,
  h,
  opacity = 1,
  hit = 0,
  labels = false,
  routes,
}: {
  x: number
  y: number
  w: number
  h: number
  opacity?: number
  hit?: number
  labels?: boolean
  routes: Route[]
}) {
  const s = h * 0.2
  const cy = y + h / 2
  const r = Math.max(3, h * 0.03)
  return (
    <g opacity={opacity}>
      <rect x={x} y={y} width={w} height={h} rx={10} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
      <rect x={x + w / 2 - s / 2} y={cy - s / 2} width={s} height={s} rx={3} fill={ANIM.border} stroke={hit > 0 ? ANIM.object : ANIM.muted} strokeWidth={1 + hit * 2} />
      <circle cx={x + w * 0.1} cy={cy} r={r} fill={ANIM.text} />
      <circle cx={x + w * 0.9} cy={cy} r={r} fill={ANIM.muted} />
      {labels && (
        <>
          <text x={x + w * 0.1} y={cy + 24} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            출발
          </text>
          <text x={x + w * 0.9} y={cy + 24} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            도착
          </text>
          <text x={x + w / 2} y={cy + s / 2 + 18} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            상자
          </text>
        </>
      )}
      {routes.map((rt, i) => (
        <Arrow key={i} d={routeD(rt.kind, x, y, w, h, rt.shift)} t={rt.t} color={rt.color} width={rt.width ?? 2.5} />
      ))}
    </g>
  )
}

/** the number line the squeezed pieces of information sit on */
function Latent({ x1, x2, y, opacity = 1 }: { x1: number; x2: number; y: number; opacity?: number }) {
  return <line x1={x1} y1={y} x2={x2} y2={y} stroke={ANIM.border} strokeWidth={3} strokeLinecap="round" opacity={opacity} />
}

function Range({ cx, cy, rx, ry = 22, opacity = 1 }: { cx: number; cy: number; rx: number; ry?: number; opacity?: number }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={ANIM.accent} fillOpacity={0.2} stroke={ANIM.accent} strokeWidth={1.5} opacity={opacity} />
}

function Cross({ cx, cy, opacity }: { cx: number; cy: number; opacity: number }) {
  return (
    <g stroke={ANIM.object} strokeWidth={3} strokeLinecap="round" opacity={opacity}>
      <line x1={cx - 8} y1={cy - 8} x2={cx + 8} y2={cy + 8} />
      <line x1={cx - 8} y1={cy + 8} x2={cx + 8} y2={cy - 8} />
    </g>
  )
}

// ---------- chapter 1: split demonstrations ----------

const DEMOS_BEATS = 5

function Demos({ f }: { f: number }) {
  const M = { x: 100, y: 56, w: 600, h: 220 }
  const mapIn = fade(f, 0, 30)
  const upT = beat(f, 1, 60)
  const downT = beat(f, 2, 60)
  const avgIn = beat(f, 3, 20) * (1 - beat(f, 4, 20))
  const avgT = beat(f, 3, 60)
  const hit = fade(f, 3 * BEAT + 60, 3 * BEAT + 80)
  const dim = 1 - 0.55 * beat(f, 3, 20) + 0.55 * beat(f, 4, 20)
  const choose = beat(f, 4, 40)
  const shifts = [-8, 0, 8]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <MapCard x={M.x} y={M.y} w={M.w} h={M.h} opacity={mapIn} hit={hit} labels routes={[]} />
        <g opacity={dim}>
          {shifts.map((s) => (
            <Arrow key={`u${s}`} d={routeD('up', M.x, M.y, M.w, M.h, s)} t={upT} color={ANIM.accent} width={2} />
          ))}
          {shifts.map((s) => (
            <Arrow key={`d${s}`} d={routeD('down', M.x, M.y, M.w, M.h, s)} t={downT} color={ANIM.accent} width={2} />
          ))}
        </g>
        <g opacity={avgIn}>
          <Arrow d={routeD('mid', M.x, M.y, M.w, M.h)} t={avgT} color={ANIM.object} width={4} />
        </g>
        <text x={M.x + M.w / 2} y={298} textAnchor="middle" fill={ANIM.accent} fontSize={15} opacity={choose}>
          그때그때 하나 뽑기
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '사람이 로봇을 조종해 상자를 피해 가는 시연을 모았습니다' },
          { from: 1 * BEAT, text: '어떤 시연은 상자 위쪽으로 돌아갑니다' },
          { from: 2 * BEAT, text: '어떤 시연은 아래쪽으로 돌아갑니다' },
          { from: 3 * BEAT, text: '정답 하나를 맞히게 학습하면 위아래의 가운데로 갑니다' },
          { from: 3 * BEAT + 60, text: '거기는 상자 한가운데라 부딪힙니다' },
          { from: 4 * BEAT, text: '필요한 것은 갈라진 모양 그대로 배우고, 그때그때 하나를 뽑는 모델입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: squeeze and rebuild ----------

const SQUEEZE_BEATS = 6
const CLUSTER_LEFT = [
  [120, 144],
  [140, 156],
  [158, 146],
  [176, 158],
  [194, 148],
  [150, 138],
  [184, 140],
]
const CLUSTER_RIGHT = [
  [606, 146],
  [624, 156],
  [642, 144],
  [660, 158],
  [678, 148],
  [632, 138],
  [668, 140],
]

function Squeeze({ f }: { f: number }) {
  const cy = 190
  const pipeOut = 1 - beat(f, 4, 24)
  const s0 = beat(f, 0, 40)
  const s1 = beat(f, 1, 40)
  const s2 = beat(f, 2, 40)
  const s3 = beat(f, 3, 50)
  const gapIn = beat(f, 4, 30)
  const gapPick = beat(f, 5, 40)
  const lineY = 150
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={pipeOut}>
          <MapCard x={30} y={cy - 55} w={130} h={110} opacity={s0} routes={[{ kind: 'up', t: 1, color: ANIM.accent, width: 2 }]} />
          <Arrow d={line(162, cy, 188, cy)} t={s0} color={ANIM.muted} width={1.5} />
          <Chip x={188} y={cy - 23} w={100} label="줄이는 쪽" size={16} opacity={s0} />
          <Arrow d={line(290, cy, 326, cy)} t={s1} color={ANIM.muted} width={1.5} />
          <Latent x1={330} x2={490} y={cy} opacity={s1} />
          <circle cx={346} cy={cy} r={7} fill={ANIM.accent} opacity={s1} />
          <text x={332} y={cy + 30} fill={ANIM.muted} fontSize={12} opacity={s1}>
            위
          </text>
          <text x={488} y={cy + 30} textAnchor="end" fill={ANIM.muted} fontSize={12} opacity={s1}>
            아래
          </text>
          <Arrow d={line(494, cy, 528, cy)} t={s2} color={ANIM.muted} width={1.5} />
          <Chip x={530} y={cy - 23} w={100} label="되살리는 쪽" size={16} opacity={s2} />
          <Arrow d={line(632, cy, 648, cy)} t={s2} color={ANIM.muted} width={1.5} />
          <MapCard x={650} y={cy - 55} w={130} h={110} opacity={s2} routes={[{ kind: 'up', t: s2, color: ANIM.accent, width: 2 }]} />
          <Arrow d={arc(715, cy - 59, 95, cy - 59, -60)} t={s3} color={ANIM.accent} width={1.5} />
          <text x={405} y={cy - 98} textAnchor="middle" fill={ANIM.accent} fontSize={13} opacity={s3}>
            원래와 닮게
          </text>
        </g>
        <g opacity={gapIn}>
          <Latent x1={60} x2={740} y={lineY} />
          {CLUSTER_LEFT.map(([x, y], i) => (
            <circle key={`l${i}`} cx={x} cy={y} r={6} fill={ANIM.accent} />
          ))}
          {CLUSTER_RIGHT.map(([x, y], i) => (
            <circle key={`r${i}`} cx={x} cy={y} r={6} fill={ANIM.text} />
          ))}
          <text x={160} y={186} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            위로 돈 시연
          </text>
          <text x={640} y={186} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            아래로 돈 시연
          </text>
        </g>
        <g opacity={gapPick}>
          <text x={400} y={126} textAnchor="middle" fill={ANIM.object} fontSize={15}>
            빈 곳
          </text>
          <circle cx={400} cy={lineY} r={8} fill={ANIM.object} />
          <Arrow d={line(400, 162, 400, 214)} t={gapPick} color={ANIM.object} width={1.5} />
          <Chip x={358} y={216} w={84} h={46} label="되살리기" size={15} />
          <Arrow d={line(444, 239, 476, 239)} t={gapPick} color={ANIM.object} width={1.5} />
          <MapCard x={480} y={192} w={150} h={94} hit={1} routes={[{ kind: 'wobble', t: gapPick, color: ANIM.object, width: 2.5 }]} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '시연 하나를 아주 작은 정보로 줄여 봅시다' },
          { from: 1 * BEAT, text: '예를 들면 위로 돌았는지 아래로 돌았는지 같은 것입니다' },
          { from: 2 * BEAT, text: '그 정보만으로 원래 시연을 다시 그려 내는 쪽도 둡니다' },
          { from: 3 * BEAT, text: '되살린 시연이 원래와 닮도록 둘을 함께 학습합니다' },
          { from: 4 * BEAT, text: '그런데 학습에 쓴 시연들은 양쪽 몇 군데에만 모입니다' },
          { from: 5 * BEAT, text: '가운데 빈 곳은 본 적이 없어서 거기서 되살리면 엉뚱한 움직임이 나옵니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: a range instead of a point ----------

const RANGE_BEATS = 7

function RangeScene({ f }: { f: number }) {
  const lineY = 135
  const rx = 4 + 46 * beat(f, 0, 50) + 70 * beat(f, 3, 60)
  const label = beat(f, 0, 50)
  const pick = beat(f, 1, 30) * (1 - beat(f, 3, 20))
  const more = beat(f, 2, 30)
  const touch = beat(f, 3, 60)
  const lat = 1 - beat(f, 4, 20)
  const chain = beat(f, 4, 30)
  const luck = beat(f, 5, 40)
  const backT = f < 5 * BEAT ? 0.5 * beat(f, 4, 60) : 0.5 + 0.5 * beat(f, 5, 60)
  const crossOp = beat(f, 4, 60) * (1 - beat(f, 5, 20))
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={lat}>
          <Latent x1={60} x2={740} y={lineY} />
          <Range cx={280} cy={lineY} rx={rx} ry={30} />
          <Range cx={520} cy={lineY} rx={rx} ry={30} />
          <text x={280} y={186} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={label}>
            위로 돈 시연
          </text>
          <text x={520} y={186} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={label}>
            아래로 돈 시연
          </text>
          <text x={400} y={228} textAnchor="middle" fill={ANIM.accent} fontSize={15} opacity={touch}>
            빈 곳 없음
          </text>
          <g opacity={pick}>
            <circle cx={285} cy={lineY} r={6} fill={ANIM.text} />
            <g opacity={more}>
              <circle cx={258} cy={lineY} r={5} fill={ANIM.text} />
              <circle cx={312} cy={lineY} r={5} fill={ANIM.text} />
            </g>
            <Arrow d={line(285, 150, 285, 214)} t={pick} color={ANIM.muted} width={1.5} />
            <Chip x={243} y={216} w={84} h={46} label="되살리기" size={15} />
            <Arrow d={line(329, 239, 366, 239)} t={pick} color={ANIM.muted} width={1.5} />
            <MapCard x={370} y={192} w={140} h={94} routes={[{ kind: 'up', t: pick, color: ANIM.accent, width: 2.5 }]} />
            <text x={440} y={304} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={more}>
              범위 전체가 이 시연을 대표
            </text>
          </g>
        </g>
        <g opacity={chain}>
          <Chip x={90} y={190} w={130} label="줄이는 쪽" size={16} />
          <Arrow d={line(222, 213, 333, 213)} t={chain} color={ANIM.muted} width={1.5} />
          <Chip x={335} y={190} w={130} label={f < 5 * BEAT ? '뽑기 · 운' : '곱셈과 덧셈'} size={f < 5 * BEAT ? 17 : 14} lit={luck} />
          <Arrow d={line(467, 213, 578, 213)} t={chain} color={ANIM.muted} width={1.5} />
          <Chip x={580} y={190} w={130} label="되살리는 쪽" size={16} />
          <Arrow d={arc(645, 238, 155, 238, 55)} t={backT} color={ANIM.accent} width={1.5} />
          <Cross cx={400} cy={265} opacity={crossOp} />
          <text x={620} y={292} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            학습 신호
          </text>
        </g>
        <g opacity={luck}>
          <Chip x={335} y={100} w={130} label="운 먼저 뽑기" size={15} />
          <Arrow d={line(400, 148, 400, 188)} t={luck} color={ANIM.accent} width={1.5} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '그래서 줄이는 쪽이 점 대신 범위를 내게 합니다' },
          { from: 1 * BEAT, text: '학습할 때는 범위 안에서 점 하나를 뽑아 되살립니다' },
          { from: 2 * BEAT, text: '어디가 뽑혀도 같은 시연이 나와야 하니 범위 전체가 이 시연을 대표합니다' },
          { from: 3 * BEAT, text: '위쪽 시연의 범위와 아래쪽 시연의 범위가 맞닿으면 빈 곳이 사라집니다' },
          { from: 4 * BEAT, text: '그런데 뽑기는 운이라서, 학습 신호가 줄이는 쪽까지 거슬러 가지 못합니다' },
          { from: 5 * BEAT, text: '운을 바깥에서 먼저 뽑고, 범위의 폭을 곱한 뒤 중심을 더합니다' },
          { from: 5 * BEAT + 60, text: '이제 신호가 거슬러 갈 수 있습니다' },
          { from: 6 * BEAT, text: '이 방법을 reparameterization trick 이라고 부릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: pull toward the middle ----------

const PULL_BEATS = 7
const SCATTER = [100, 260, 540, 700]
const BALANCED = [290, 370, 430, 510]

function Pull({ f }: { f: number }) {
  const lineY = 150
  const p1 = beat(f, 1, 60)
  const p3 = beat(f, 3, 60)
  const p4 = beat(f, 4, 60)
  const cx = (i: number) => {
    if (f < 3 * BEAT) return SCATTER[i] * (1 - p1) + BALANCED[i] * p1
    if (f < 4 * BEAT) return BALANCED[i] * (1 - p3) + 400 * p3
    return 400 * (1 - p4) + BALANCED[i] * p4
  }
  const where = beat(f, 0, 30) * (1 - beat(f, 1, 20))
  const inward = beat(f, 1, 40) * (1 - beat(f, 5, 20))
  const outward = beat(f, 2, 40) * (1 - beat(f, 5, 20))
  const blob = beat(f, 3, 40) * (1 - beat(f, 4, 20))
  const filled = beat(f, 4, 40) * (1 - beat(f, 5, 20))
  const sample = beat(f, 5, 40)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Latent x1={60} x2={740} y={lineY} />
        {SCATTER.map((_, i) => (
          <Range key={i} cx={cx(i)} cy={lineY} rx={50} ry={28} />
        ))}
        <text x={400} y={228} textAnchor="middle" fill={ANIM.accent} fontSize={15} opacity={where}>
          어디서 뽑지?
        </text>
        <g opacity={inward}>
          <Arrow d={line(70, 225, 170, 225)} t={inward} color={ANIM.accent} />
          <Arrow d={line(730, 225, 630, 225)} t={inward} color={ANIM.accent} />
          <text x={400} y={229} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            한가운데로 당기는 힘
          </text>
        </g>
        <g opacity={outward}>
          <Arrow d={line(390, 90, 300, 90)} t={outward} color={ANIM.object} />
          <Arrow d={line(410, 90, 500, 90)} t={outward} color={ANIM.object} />
          <text x={400} y={72} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            서로 구별하려고 벌어지는 힘
          </text>
        </g>
        <g opacity={blob}>
          <MapCard x={330} y={244} w={140} h={64} hit={1} routes={[{ kind: 'mid', t: blob, color: ANIM.object, width: 3 }]} />
          <text x={482} y={281} fill={ANIM.object} fontSize={13}>
            구별 못 함 · 평균
          </text>
        </g>
        <text x={400} y={270} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={filled}>
          빈 곳 없이 가운데를 채움
        </text>
        <g opacity={sample}>
          <circle cx={400} cy={lineY} r={7} fill={ANIM.text} />
          <Arrow d={line(400, 164, 400, 218)} t={sample} color={ANIM.muted} width={1.5} />
          <Chip x={350} y={220} w={100} label="되살리는 쪽" size={16} />
          <Arrow d={line(452, 243, 490, 243)} t={sample} color={ANIM.muted} width={1.5} />
          <MapCard x={494} y={198} w={150} h={90} routes={[{ kind: 'up', t: sample, color: ANIM.accent, width: 2.5 }]} />
          <Chip x={120} y={220} w={100} label="VAE" lit={1} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '범위들이 제멋대로 퍼지면 새 시연을 뽑을 자리를 알 수 없습니다' },
          { from: 1 * BEAT, text: '그래서 모든 범위를 한가운데 쪽으로 끌어당깁니다' },
          { from: 2 * BEAT, text: '반대로 복원을 잘하려면 범위끼리 멀리 떨어져 서로 구별되어야 합니다' },
          { from: 3 * BEAT, text: '당기는 힘이 너무 세면 범위가 한 덩어리가 되어 시연을 구별하지 못합니다' },
          { from: 4 * BEAT, text: '두 힘이 맞으면 범위들이 겹치며 한가운데를 빈틈없이 채웁니다' },
          { from: 5 * BEAT, text: '이 구조가 VAE 입니다' },
          { from: 6 * BEAT, text: '한가운데에서 점을 뽑아 되살리면 새 시연이 나옵니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: ACT ----------

const ACT_BEATS = 7

function Act({ f }: { f: number }) {
  const cy = 175
  const threeIn = beat(f, 0, 40) * (1 - beat(f, 1, 20))
  const learn1 = beat(f, 1, 40)
  const learn2 = beat(f, 2, 40)
  const g1 = 1 - 0.8 * beat(f, 3, 20)
  const crossA = beat(f, 3, 30)
  const bOpa = 1 - 0.8 * beat(f, 3, 20) + 0.8 * beat(f, 4, 20)
  const fixed = f >= 4 * BEAT
  const bArrow = fixed ? beat(f, 4, 40) : learn2
  const unsure = beat(f, 5, 30)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={threeIn}>
          {[-22, 0, 22].map((s, i) => (
            <MapCard key={s} x={60 + i * 240} y={100} w={200} h={150} routes={[{ kind: 'up', t: threeIn, color: ANIM.accent, width: 2, shift: s }]} />
          ))}
        </g>
        <g opacity={g1}>
          <MapCard x={30} y={cy - 45} w={130} h={90} opacity={learn1} routes={[{ kind: 'up', t: 1, color: ANIM.accent, width: 2 }]} />
          <Arrow d={line(162, cy, 188, cy)} t={learn1} color={ANIM.muted} width={1.5} />
          <Chip x={188} y={cy - 23} w={100} label="줄이는 쪽" size={16} opacity={learn1} />
          <Arrow d={line(290, cy, 316, cy)} t={learn1} color={ANIM.muted} width={1.5} />
        </g>
        <Cross cx={238} cy={cy} opacity={crossA * (1 - beat(f, 4, 20))} />
        <Chip x={318} y={cy - 23} w={100} label={fixed ? '한가운데 값' : '작은 정보'} size={fixed ? 15 : 16} opacity={bOpa * Math.max(learn1, 0)} />
        <Arrow d={line(420, cy, 456, cy)} t={bArrow} color={ANIM.muted} width={1.5} />
        <Chip x={460} y={cy - 23} w={110} label="로봇 policy" size={16} opacity={learn2} />
        <Chip x={460} y={256} w={110} h={40} label="카메라 사진" size={15} opacity={learn2} />
        <Arrow d={line(515, 254, 515, 202)} t={learn2} color={ANIM.muted} width={1.5} />
        <Arrow d={line(572, cy, 616, cy)} t={learn2} color={ANIM.muted} width={1.5} />
        <MapCard x={620} y={cy - 45} w={150} h={90} opacity={learn2} routes={[{ kind: 'up', t: learn2, color: ANIM.accent, width: 2 }]} />
        <text x={695} y={cy + 70} textAnchor="middle" fill={ANIM.object} fontSize={15} opacity={unsure}>
          위? 아래?
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '실제 로봇 ACT 가 배우는 시연도 움직임이 조금씩 다릅니다' },
          { from: 1 * BEAT, text: '학습할 때는 시연을 줄이는 쪽이 그 시연의 특징을 작은 정보로 담습니다' },
          { from: 2 * BEAT, text: '로봇은 그 정보와 카메라 사진으로 시연의 움직임을 내도록 배웁니다' },
          { from: 2 * BEAT + 60, text: '이 구조가 CVAE 입니다' },
          { from: 3 * BEAT, text: '로봇을 움직일 때는 시연이 없으니 줄이는 쪽을 버립니다' },
          { from: 4 * BEAT, text: '대신 한가운데 값을 고정해 넣고, 사진만 보고 움직입니다' },
          { from: 5 * BEAT, text: '같은 사진에는 늘 같은 움직임이 나옵니다' },
          { from: 6 * BEAT, text: '위아래가 반반 갈린 시연이면 어느 쪽인지 보장이 없습니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '갈라진 시연', beats: DEMOS_BEATS, Scene: Demos },
  { title: '압축과 복원', beats: SQUEEZE_BEATS, Scene: Squeeze },
  { title: '점 대신 범위', beats: RANGE_BEATS, Scene: RangeScene },
  { title: '중심 수렴', beats: PULL_BEATS, Scene: Pull },
  { title: '로봇 ACT', beats: ACT_BEATS, Scene: Act },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function VaeIntro() {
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
  component: VaeIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
