import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole Derivatives & Gradients lesson told without a number or a formula, so that someone meeting it for the first
// time can follow: a joint sensor that only reports an angle, so speed comes from comparing two readings → reading
// faster makes the encoder's coarse steps look like speed spikes, and averaging calms them but lags → adding speeds back
// into an angle makes a small bias grow with time → ratios multiply along a chain (motor, gear, joint, hand height) →
// a two-joint arm reaching for a cup asks each joint "how much closer does a small turn bring me", which is the
// gradient, and how joint speeds map to hand speed, which is the Jacobian. One beat is one caption; nothing moves that
// the caption does not talk about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

/** visible from the start of beat `a` until the start of beat `b` */
const span = (f: number, a: number, b: number, len = 20) => Math.min(beat(f, a, len), 1 - fade(f, b * BEAT, b * BEAT + len))

const poly = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'} ${x} ${y}`).join(' ')

// ---------- chapter 1: speed from two readings ----------

const DIAL = { r: 78, y: 170 }
const GRAPH = { x0: 340, x1: 740, base: 270, top: 80 }
const READ_U = [0.15, 0.3, 0.45, 0.6, 0.75, 0.9]
const angleAt = (u: number) => GRAPH.base - (GRAPH.base - GRAPH.top) * u * u
const px = (u: number) => GRAPH.x0 + (GRAPH.x1 - GRAPH.x0) * u

const READ_BEATS = 6

function Reading({ f }: { f: number }) {
  const prog = Math.min(1, f / (READ_BEATS * BEAT))
  const needle = 20 + 90 * prog * prog
  const dialX = 400 - 230 * beat(f, 2, 40)
  const tip = { x: dialX + DIAL.r * Math.cos((needle * Math.PI) / 180), y: DIAL.y - DIAL.r * Math.sin((needle * Math.PI) / 180) }
  const label = beat(f, 1)
  const curve = beat(f, 2, 60)
  const pair = beat(f, 3, 40)
  const slope = beat(f, 4, 50)
  const speed = beat(f, 5, 50)
  const p3 = { x: px(READ_U[3]), y: angleAt(READ_U[3]) }
  const p4 = { x: px(READ_U[4]), y: angleAt(READ_U[4]) }
  const curvePts: [number, number][] = Array.from({ length: 41 }, (_, k) => [px(k / 40), angleAt(k / 40)])
  const dy = (p3.y - p4.y) / (p4.x - p3.x)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={fade(f, 0, 20)}>
          <circle cx={dialX} cy={DIAL.y} r={DIAL.r} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          {Array.from({ length: 24 }, (_, k) => {
            const a = (k * 15 * Math.PI) / 180
            return (
              <line
                key={k}
                x1={dialX + (DIAL.r - 9) * Math.cos(a)}
                y1={DIAL.y - (DIAL.r - 9) * Math.sin(a)}
                x2={dialX + (DIAL.r - 2) * Math.cos(a)}
                y2={DIAL.y - (DIAL.r - 2) * Math.sin(a)}
                stroke={ANIM.muted}
                strokeWidth={1.5}
              />
            )
          })}
          <line x1={dialX} y1={DIAL.y} x2={tip.x} y2={tip.y} stroke={ANIM.accent} strokeWidth={4} strokeLinecap="round" />
          <circle cx={dialX} cy={DIAL.y} r={6} fill={ANIM.text} />
          <text x={dialX} y={DIAL.y + DIAL.r + 28} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            관절
          </text>
        </g>
        <text x={dialX} y={DIAL.y - DIAL.r - 14} textAnchor="middle" fill={ANIM.accent} fontSize={15} opacity={label}>
          재는 것은 각도뿐
        </text>

        <g opacity={1 - speed * 0.75}>
          <line x1={GRAPH.x0} y1={GRAPH.base} x2={GRAPH.x1} y2={GRAPH.base} stroke={ANIM.border} strokeWidth={1.5} opacity={curve} />
          <line x1={GRAPH.x0} y1={GRAPH.base} x2={GRAPH.x0} y2={GRAPH.top - 10} stroke={ANIM.border} strokeWidth={1.5} opacity={curve} />
          <text x={GRAPH.x0 + 6} y={GRAPH.top - 14} fill={ANIM.muted} fontSize={13} opacity={curve}>
            각도
          </text>
          <text x={GRAPH.x1} y={GRAPH.base + 22} textAnchor="end" fill={ANIM.muted} fontSize={13} opacity={curve}>
            시간
          </text>
          <Arrow d={poly(curvePts)} t={curve} color={ANIM.muted} width={2} head={false} />
          {READ_U.map((u, k) => (
            <circle key={k} cx={px(u)} cy={angleAt(u)} r={5.5} fill={ANIM.text} opacity={fade(f, 2 * BEAT + 50 + k * 8, 2 * BEAT + 62 + k * 8)} />
          ))}
          <g opacity={pair}>
            <line x1={p3.x} y1={p3.y} x2={p4.x} y2={p3.y} stroke={ANIM.object} strokeWidth={2} />
            <line x1={p4.x} y1={p3.y} x2={p4.x} y2={p4.y} stroke={ANIM.object} strokeWidth={2} />
            <text x={(p3.x + p4.x) / 2} y={p3.y + 20} textAnchor="middle" fill={ANIM.object} fontSize={13}>
              걸린 시간
            </text>
            <text x={p4.x + 8} y={(p3.y + p4.y) / 2 + 4} fill={ANIM.object} fontSize={13}>
              변한 각도
            </text>
          </g>
          <g opacity={slope}>
            <Arrow d={line(p3.x - 50, p3.y + 50 * dy, p4.x + 50, p4.y - 50 * dy)} t={slope} color={ANIM.accent} width={3} head={false} />
            <text x={p3.x - 56} y={p3.y + 50 * dy - 10} textAnchor="end" fill={ANIM.accent} fontSize={14}>
              비스듬한 정도 = 속도
            </text>
          </g>
        </g>
        <g opacity={speed}>
          <Arrow d={line(GRAPH.x0 + 20, GRAPH.base - 8, GRAPH.x1 - 20, GRAPH.base - 130)} t={speed} color={ANIM.accent} width={2.5} head={false} />
          <text x={GRAPH.x1 - 20} y={GRAPH.base - 142} textAnchor="end" fill={ANIM.accent} fontSize={14}>
            속도
          </text>
          <text x={GRAPH.x0 + 30} y={GRAPH.top + 24} fill={ANIM.accent} fontSize={14}>
            점점 빨라지는 정도 = 가속도
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇 팔 관절에는 각도를 재는 센서가 있습니다' },
          { from: 1 * BEAT, text: '센서가 읽은 것은 속도가 아니라 각도뿐입니다' },
          { from: 2 * BEAT, text: '그래서 일정한 시간마다 각도를 읽어 둡니다' },
          { from: 3 * BEAT, text: '두 번 읽은 각도의 차이는 그 사이에 움직인 양입니다' },
          { from: 4 * BEAT, text: '움직인 양을 걸린 시간으로 나누면 속도가 나옵니다' },
          { from: 5 * BEAT, text: '속도가 얼마나 늘었는지 보면 가속도도 구할 수 있습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: reading faster, and the price of averaging ----------

const TL = { x0: 130, x1: 730 }
const STAIRS = 8
const SW = (TL.x1 - TL.x0) / STAIRS
const STEP_H = 20
const FLOOR = 270
const TICKS = 40
const tickX = (k: number) => TL.x0 + ((TL.x1 - TL.x0) / TICKS) * k

const FAST_BEATS = 7

function Faster({ f }: { f: number }) {
  const ruler = beat(f, 0, 30)
  const stair = beat(f, 0, 70)
  const dense = beat(f, 1, 50)
  const graphA = 1 - fade(f, 2 * BEAT, 2 * BEAT + 20)
  const zero = beat(f, 2, 30)
  const spikes = beat(f, 3, 40)
  const compare = span(f, 4, 5)
  const avg = beat(f, 5, 40)
  const lag = beat(f, 6, 40)
  const barsOut = 1 - fade(f, 6 * BEAT, 6 * BEAT + 20)
  const stairPts: [number, number][] = []
  for (let j = 0; j < STAIRS; j++) {
    stairPts.push([TL.x0 + j * SW, FLOOR - j * STEP_H], [TL.x0 + (j + 1) * SW, FLOOR - j * STEP_H])
  }
  const BASE = 282
  const TOP_BASE = 150
  const edges = Array.from({ length: STAIRS - 1 }, (_, j) => (j + 1) * (TICKS / STAIRS))
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={graphA}>
          {Array.from({ length: STAIRS + 1 }, (_, j) => (
            <line key={j} x1={TL.x0 - 12} y1={FLOOR - j * STEP_H} x2={TL.x0} y2={FLOOR - j * STEP_H} stroke={ANIM.muted} strokeWidth={1.5} opacity={ruler} />
          ))}
          <text x={TL.x0 - 20} y={FLOOR - 4 * STEP_H + 4} textAnchor="end" fill={ANIM.muted} fontSize={13} opacity={ruler}>
            눈금
          </text>
          <Arrow d={line(TL.x0, FLOOR, TL.x1, FLOOR - STAIRS * STEP_H)} t={stair} color={ANIM.muted} width={2} head={false} />
          <Arrow d={poly(stairPts)} t={stair} color={ANIM.accent} width={3} head={false} />
          <text x={TL.x0 + 250} y={FLOOR - 4 * STEP_H - 30} fill={ANIM.muted} fontSize={14} opacity={stair}>
            실제 각도
          </text>
          <text x={TL.x0 + 400} y={FLOOR - 3 * STEP_H + 10} fill={ANIM.accent} fontSize={14} opacity={stair}>
            센서가 내는 값
          </text>
          <g opacity={dense}>
            {Array.from({ length: TICKS + 1 }, (_, k) => (
              <line key={k} x1={tickX(k)} y1={FLOOR + 14} x2={tickX(k)} y2={FLOOR + 24} stroke={ANIM.text} strokeWidth={1.5} />
            ))}
            <text x={TL.x0 - 20} y={FLOOR + 24} textAnchor="end" fill={ANIM.muted} fontSize={13}>
              읽는 순간
            </text>
          </g>
        </g>

        <g opacity={1 - fade(f, 5 * BEAT, 5 * BEAT + 20) * 0.7}>
          <g opacity={barsOut * zero}>
            <line x1={TL.x0} y1={BASE} x2={TL.x1} y2={BASE} stroke={ANIM.border} strokeWidth={1.5} />
            <text x={40} y={BASE - 50} fill={ANIM.muted} fontSize={14}>
              자주 읽기
            </text>
            <text x={40} y={BASE - 30} fill={ANIM.muted} fontSize={13}>
              속도
            </text>
            {Array.from({ length: TICKS }, (_, k) => (
              <rect key={k} x={tickX(k) + 2} y={BASE - 3} width={8} height={3} fill={ANIM.muted} />
            ))}
            {edges.map((k) => (
              <rect key={k} x={tickX(k) + 2} y={BASE - 110 * spikes} width={8} height={110 * spikes} fill={ANIM.object} />
            ))}
          </g>
          <g opacity={compare * barsOut}>
            <line x1={TL.x0} y1={TOP_BASE} x2={TL.x1} y2={TOP_BASE} stroke={ANIM.border} strokeWidth={1.5} />
            <text x={40} y={TOP_BASE - 30} fill={ANIM.muted} fontSize={14}>
              덜 자주 읽기
            </text>
            <text x={40} y={TOP_BASE - 10} fill={ANIM.muted} fontSize={13}>
              속도
            </text>
            {Array.from({ length: STAIRS }, (_, j) => (
              <rect key={j} x={TL.x0 + j * SW + SW / 2 - 4} y={TOP_BASE - 36 * compare} width={8} height={36 * compare} fill={ANIM.object} opacity={0.8} />
            ))}
          </g>
        </g>
        <g opacity={avg * barsOut}>
          <Arrow d={poly(Array.from({ length: 31 }, (_, k): [number, number] => [TL.x0 + 20 * k, BASE - 22 - Math.sin(k * 0.9) * 2]))} t={avg} color={ANIM.accent} width={3} head={false} />
          <text x={TL.x1} y={BASE - 36} textAnchor="end" fill={ANIM.accent} fontSize={14}>
            평균
          </text>
        </g>
        <g opacity={lag}>
          <line x1={TL.x0} y1={BASE} x2={TL.x1} y2={BASE} stroke={ANIM.border} strokeWidth={1.5} />
          <Arrow d={poly([[TL.x0, 190], [440, 190], [440, BASE], [TL.x1, BASE]])} t={lag} color={ANIM.muted} width={2} head={false} />
          <Arrow d={poly([[TL.x0, 190], [440, 190], [560, BASE], [TL.x1, BASE]])} t={lag} color={ANIM.accent} width={3} head={false} />
          <text x={TL.x0 + 10} y={176} fill={ANIM.muted} fontSize={14}>
            실제 속도
          </text>
          <text x={560} y={BASE - 20} fill={ANIM.accent} fontSize={14}>
            평균
          </text>
          <text x={520} y={BASE - 74} textAnchor="middle" fill={ANIM.object} fontSize={14}>
            늦게 따라옴
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '센서는 각도를 눈금 단위로만 읽습니다' },
          { from: 1 * BEAT, text: '아주 천천히 도는 관절을 아주 자주 읽어 봅시다' },
          { from: 2 * BEAT, text: '대부분의 순간은 눈금이 그대로라서 속도가 멈춘 것으로 나옵니다' },
          { from: 3 * BEAT, text: '눈금이 바뀌는 순간에는 속도가 크게 튑니다' },
          { from: 4 * BEAT, text: '더 자주 읽을수록 나누는 시간이 짧아져 튀는 정도도 더 커집니다' },
          { from: 5 * BEAT, text: '최근 값 여러 개를 평균하면 매끄러워집니다' },
          { from: 6 * BEAT, text: '대신 평균은 지난 값이라 실제 움직임보다 늦게 따라옵니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: adding speeds back into an angle ----------

const SUM_BEATS = 5

function Adding({ f }: { f: number }) {
  const slide = fade(f, 40, 100)
  const row = 1 - beat(f, 1, 20)
  const sensor = span(f, 1, 2)
  const bias = beat(f, 2, 40)
  const grow = beat(f, 3, 80)
  const noise = beat(f, 4, 50)
  const BASE_B = 150
  const BASE_E = 296
  const noisePts: [number, number][] = Array.from({ length: 31 }, (_, k) => {
    const u = k / 30
    const wob = Math.sin(k * 1.7) * 6 + Math.sin(k * 0.6 + 1) * 7
    return [110 + 590 * u, BASE_E - 14 * Math.sqrt(u) - wob * 0.5 * Math.sqrt(u) - 3]
  })
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={row}>
          <text x={100} y={78} fill={ANIM.muted} fontSize={14} opacity={fade(f, 0, 20)}>
            작은 움직임
          </text>
          <text x={100} y={226} fill={ANIM.accent} fontSize={14} opacity={slide}>
            더한 각도
          </text>
          {Array.from({ length: 8 }, (_, i) => {
            const x = 100 + i * (84 - 24 * slide)
            const y = 96 + 104 * slide
            return (
              <rect key={i} x={x} y={y} width={56 + 4 * slide} height={30} rx={5} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={1.5} opacity={fade(f, 4 + i * 4, 18 + i * 4)} />
            )
          })}
        </g>
        <g opacity={sensor}>
          <Chip x={110} y={130} w={200} h={54} label="회전 속도 센서" />
          <Chip x={490} y={130} w={200} h={54} label="바라보는 방향" lit={1} />
          <Arrow d={line(318, 157, 482, 157)} t={sensor} color={ANIM.accent} />
          <text x={400} y={146} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            더하기
          </text>
        </g>
        <g opacity={bias}>
          <line x1={110} y1={BASE_B} x2={700} y2={BASE_B} stroke={ANIM.border} strokeWidth={1.5} />
          <text x={110} y={BASE_B - 38} fill={ANIM.muted} fontSize={14}>
            멈춰 있는 센서의 값
          </text>
          {Array.from({ length: 10 }, (_, i) => (
            <rect key={i} x={118 + i * 59} y={BASE_B - 18} width={40} height={18} rx={3} fill={ANIM.object} opacity={0.85} />
          ))}
        </g>
        <g opacity={fade(f, 3 * BEAT, 3 * BEAT + 20)}>
          <line x1={110} y1={BASE_E} x2={700} y2={BASE_E} stroke={ANIM.border} strokeWidth={1.5} />
          <text x={110} y={BASE_E - 62} fill={ANIM.muted} fontSize={14}>
            더해서 쌓인 오차
          </text>
          <Arrow d={line(110, BASE_E, 110 + 590 * grow, BASE_E - 100 * grow)} t={1} color={ANIM.object} width={3.5} head={false} />
        </g>
        <g opacity={noise}>
          <Arrow d={poly(noisePts)} t={noise} color={ANIM.muted} width={2.5} head={false} />
          <text x={700} y={BASE_E - 34} textAnchor="end" fill={ANIM.muted} fontSize={14}>
            불규칙한 오차
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '반대로 속도를 알면, 작은 움직임을 차례로 더해 각도를 구합니다' },
          { from: 1 * BEAT, text: '로봇은 회전 속도 센서의 값을 더해 바라보는 방향을 압니다' },
          { from: 2 * BEAT, text: '그런데 멈춰 있어도 센서는 한쪽으로 조금 치우친 값을 냅니다' },
          { from: 3 * BEAT, text: '치우친 값을 계속 더하면 오차가 시간에 비례해 쌓입니다' },
          { from: 4 * BEAT, text: '불규칙한 오차는 서로 지워져서 천천히 커집니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: ratios multiply along a chain ----------

const CHAIN_BEATS = 5

function Chain({ f }: { f: number }) {
  const parts = beat(f, 0, 40)
  const amounts = beat(f, 1, 50)
  const arms = span(f, 2, 3, 30)
  const product = span(f, 3, 5, 30)
  const layers = beat(f, 4, 40)
  const topRow = 1 - fade(f, 2 * BEAT, 2 * BEAT + 20)
  const hArm = { x: 130, y: 238, len: 130 }
  const vArm = { x: 560, y: 258, len: 130 }
  const rot = (15 * Math.PI) / 180
  const hTip0 = { x: hArm.x + hArm.len, y: hArm.y }
  const hTip1 = { x: hArm.x + hArm.len * Math.cos(rot), y: hArm.y - hArm.len * Math.sin(rot) }
  const vTip0 = { x: vArm.x, y: vArm.y - vArm.len }
  const vTip1 = { x: vArm.x + vArm.len * Math.sin(rot), y: vArm.y - vArm.len * Math.cos(rot) }
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={topRow}>
          {['모터', '감속기', '관절'].map((label, i) => (
            <Chip key={label} x={80 + i * 270} y={90} w={140} h={54} label={label} opacity={fade(f, 14 + i * 14, 34 + i * 14)} />
          ))}
          <Arrow d={line(226, 117, 344, 117)} t={parts} color={ANIM.muted} width={1.5} />
          <Arrow d={line(496, 117, 614, 117)} t={parts} color={ANIM.muted} width={1.5} />
          <g opacity={amounts}>
            <rect x={80} y={190} width={140 * amounts} height={14} rx={4} fill={ANIM.accent} />
            <rect x={620} y={190} width={14 * amounts} height={14} rx={4} fill={ANIM.accent} />
            <text x={150} y={228} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
              많이 돈다
            </text>
            <text x={627} y={228} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
              조금 돈다
            </text>
          </g>
        </g>
        <g opacity={arms}>
          <line x1={hArm.x} y1={hArm.y} x2={hTip0.x} y2={hTip0.y} stroke={ANIM.muted} strokeWidth={5} strokeLinecap="round" />
          <line x1={hArm.x} y1={hArm.y} x2={hTip1.x} y2={hTip1.y} stroke={ANIM.accent} strokeWidth={5} strokeLinecap="round" />
          <line x1={hTip0.x + 20} y1={hTip0.y} x2={hTip0.x + 20} y2={hTip1.y} stroke={ANIM.object} strokeWidth={2.5} />
          <line x1={hTip1.x} y1={hTip1.y} x2={hTip0.x + 26} y2={hTip1.y} stroke={ANIM.object} strokeWidth={1.5} strokeDasharray="4 4" />
          <text x={hArm.x + hArm.len / 2} y={hArm.y + 36} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            수평으로 든 팔
          </text>
          <text x={hTip0.x + 34} y={(hTip0.y + hTip1.y) / 2 + 4} fill={ANIM.object} fontSize={13}>
            높이가 크게 변함
          </text>
          <line x1={vArm.x} y1={vArm.y} x2={vTip0.x} y2={vTip0.y} stroke={ANIM.muted} strokeWidth={5} strokeLinecap="round" />
          <line x1={vArm.x} y1={vArm.y} x2={vTip1.x} y2={vTip1.y} stroke={ANIM.accent} strokeWidth={5} strokeLinecap="round" />
          <line x1={vTip1.x + 20} y1={vTip0.y} x2={vTip1.x + 20} y2={vTip1.y} stroke={ANIM.object} strokeWidth={2.5} />
          <line x1={vTip0.x} y1={vTip0.y} x2={vTip1.x + 26} y2={vTip0.y} stroke={ANIM.object} strokeWidth={1.5} strokeDasharray="4 4" />
          <text x={vArm.x} y={vArm.y + 36} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            똑바로 든 팔
          </text>
          <text x={vTip1.x + 32} y={vTip0.y + 20} fill={ANIM.object} fontSize={13}>
            높이는 거의 그대로
          </text>
        </g>
        <g opacity={product}>
          <rect x={90} y={122} width={150} height={16} rx={4} fill={ANIM.accent} />
          <rect x={300} y={122} width={190} height={16} rx={4} fill={ANIM.muted} />
          <rect x={550} y={122} width={40} height={16} rx={4} fill={ANIM.object} />
          <text x={265} y={136} textAnchor="middle" fill={ANIM.text} fontSize={20}>
            ×
          </text>
          <text x={520} y={136} textAnchor="middle" fill={ANIM.text} fontSize={20}>
            =
          </text>
          <text x={165} y={166} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            모터 → 관절
          </text>
          <text x={395} y={166} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            관절 → 손끝 높이
          </text>
          <text x={570} y={166} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            모터 → 손끝 높이
          </text>
        </g>
        <g opacity={layers}>
          {['층', '층', '층', '결과'].map((label, i) => (
            <Chip key={i} x={110 + i * 150} y={214} w={96} h={42} label={label} size={16} lit={i === 3 ? 1 : 0} />
          ))}
          {[0, 1, 2].map((i) => (
            <Arrow key={i} d={line(110 + (i + 1) * 150 - 6, 246, 110 + i * 150 + 100, 246)} t={layers} color={ANIM.accent} width={1.5} />
          ))}
          <text x={400} y={286} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            결과에서 거꾸로, 층마다의 비율을 곱합니다
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '모터와 관절 사이에는 감속기가 있습니다' },
          { from: 1 * BEAT, text: '모터가 많이 돌아도 관절은 조금만 돕니다' },
          { from: 2 * BEAT, text: '관절이 돌 때 손끝 높이가 변하는 비율은 팔을 든 정도에 따라 다릅니다' },
          { from: 3 * BEAT, text: '단계마다 구한 비율을 곱하면 모터에서 손끝 높이까지의 비율이 나옵니다' },
          { from: 4 * BEAT, text: '인공지능 모델을 학습시킬 때도 층마다 구한 비율을 이렇게 곱합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: a two-joint arm reaching for a cup ----------

const ARM = { sx: 170, sy: 264, len: 150 }
const START = { a1: 0, a2: 90 }
const GOAL = { a1: 15, a2: 100 }
const rad = (d: number) => (d * Math.PI) / 180
function pose(a1: number, a2: number) {
  const ex = ARM.sx + ARM.len * Math.cos(rad(a1))
  const ey = ARM.sy - ARM.len * Math.sin(rad(a1))
  return { ex, ey, hx: ex + ARM.len * Math.cos(rad(a1 + a2)), hy: ey - ARM.len * Math.sin(rad(a1 + a2)) }
}
const CUP = pose(GOAL.a1, GOAL.a2)
/** an arc around (cx, cy) from math-angle a0 to a1 in degrees, counter-clockwise on screen */
const ring = (cx: number, cy: number, r: number, a0: number, a1: number) =>
  `M ${cx + r * Math.cos(rad(a0))} ${cy - r * Math.sin(rad(a0))} A ${r} ${r} 0 0 0 ${cx + r * Math.cos(rad(a1))} ${cy - r * Math.sin(rad(a1))}`

const ARM_BEATS = 10

function Reach({ f }: { f: number }) {
  const move = fade(f, 4 * BEAT + 20, 4 * BEAT + 100)
  const a1 = START.a1 + (GOAL.a1 - START.a1) * move
  const a2 = START.a2 + (GOAL.a2 - START.a2) * move
  const p = pose(a1, a2)
  const start = pose(START.a1, START.a2)
  const ask = span(f, 1, 3)
  const bars = span(f, 2, 5)
  const turn = span(f, 3, 5)
  const trail = fade(f, 4 * BEAT + 20, 4 * BEAT + 40)
  const rev = span(f, 5, 6)
  const names = [beat(f, 6, 30), beat(f, 7, 30), beat(f, 8, 30)]
  const LEG = [
    { label: 'derivative', note: '변하는 비율', t: names[0], y: 92 },
    { label: 'chain rule', note: '단계마다 비율을 곱함', t: names[1], y: 152 },
    { label: 'gradient', note: '관절마다 모은 답', t: names[2], y: 212 },
    { label: 'Jacobian', note: '관절 속도와 손끝 속도를 잇는 표', t: names[2], y: 266 },
  ]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={fade(f, 0, 20)}>
          <circle cx={CUP.hx} cy={CUP.hy} r={13} fill="none" stroke={ANIM.object} strokeWidth={3} />
          <rect x={CUP.hx - 11} y={CUP.hy - 11} width={22} height={22} rx={3} fill={ANIM.object} opacity={0.35} />
          <text x={CUP.hx} y={CUP.hy - 22} textAnchor="middle" fill={ANIM.object} fontSize={14}>
            컵
          </text>
          <circle cx={start.hx} cy={start.hy} r={5} fill="none" stroke={ANIM.muted} strokeWidth={1.5} opacity={trail} />
          <line x1={ARM.sx} y1={ARM.sy} x2={p.ex} y2={p.ey} stroke={ANIM.muted} strokeWidth={9} strokeLinecap="round" />
          <line x1={p.ex} y1={p.ey} x2={p.hx} y2={p.hy} stroke={ANIM.text} strokeWidth={9} strokeLinecap="round" opacity={0.9} />
          <circle cx={ARM.sx} cy={ARM.sy} r={8} fill={ANIM.card} stroke={ANIM.text} strokeWidth={2.5} />
          <circle cx={p.ex} cy={p.ey} r={8} fill={ANIM.card} stroke={ANIM.text} strokeWidth={2.5} />
          <circle cx={p.hx} cy={p.hy} r={6} fill={ANIM.accent} />
          <text x={ARM.sx - 14} y={ARM.sy + 26} fill={ANIM.muted} fontSize={13}>
            관절 하나
          </text>
          <text x={p.ex + 14} y={p.ey + 24} fill={ANIM.muted} fontSize={13}>
            관절 둘
          </text>
        </g>
        <g opacity={ask}>
          <Arrow d={ring(ARM.sx, ARM.sy, 24, 20, 120)} t={ask} color={ANIM.accent} width={2} />
          <Arrow d={ring(start.ex, start.ey, 24, 20, 120)} t={ask} color={ANIM.accent} width={2} />
          <text x={ARM.sx + 30} y={ARM.sy - 30} fill={ANIM.accent} fontSize={14}>
            조금 돌리면?
          </text>
        </g>
        <g opacity={bars}>
          <text x={470} y={92} fill={ANIM.muted} fontSize={14}>
            컵에 가까워지는 정도
          </text>
          {[
            { label: '관절 하나', v: 0.95, y: 130 },
            { label: '관절 둘', v: 0.5, y: 190 },
          ].map((b) => (
            <g key={b.label}>
              <text x={470} y={b.y} fill={ANIM.text} fontSize={15}>
                {b.label}
              </text>
              <rect x={470} y={b.y + 10} width={260} height={14} rx={5} fill={ANIM.border} />
              <rect x={470} y={b.y + 10} width={260 * b.v * bars * (1 - move)} height={14} rx={5} fill={ANIM.accent} />
            </g>
          ))}
        </g>
        <g opacity={turn}>
          <Arrow d={ring(ARM.sx, ARM.sy, 30, 15, 125)} t={turn} color={ANIM.accent} width={6} />
          <Arrow d={ring(p.ex, p.ey, 30, 15, 125)} t={turn} color={ANIM.accent} width={3} />
          <text x={470} y={266} fill={ANIM.accent} fontSize={14}>
            굵을수록 더 많이 돌립니다
          </text>
        </g>
        <g opacity={rev}>
          <Chip x={470} y={90} w={250} h={46} label="관절이 도는 빠르기" size={17} />
          <Chip x={470} y={220} w={250} h={46} label="손끝이 가는 방향과 빠르기" size={16} lit={1} />
          <Arrow d={line(595, 142, 595, 214)} t={rev} color={ANIM.accent} />
          <Arrow d={line(p.hx, p.hy, p.hx - 52, p.hy - 10)} t={rev} color={ANIM.accent} width={4} />
        </g>
        {LEG.map((l) => (
          <g key={l.label} opacity={l.t}>
            <Chip x={440} y={l.y} w={120} h={38} label={l.label} size={15} lit={l.t} />
            <text x={572} y={l.y + 24} fill={ANIM.muted} fontSize={13}>
              {l.note}
            </text>
          </g>
        ))}
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '관절이 둘인 팔이 컵 쪽으로 손을 뻗어야 합니다' },
          { from: 1 * BEAT, text: '관절마다 조금 돌렸을 때 컵에 얼마나 가까워지는지 계산합니다' },
          { from: 2 * BEAT, text: '답은 관절마다 하나씩이고, 막대가 길수록 효과가 큽니다' },
          { from: 3 * BEAT, text: '두 답을 합하면 관절을 얼마씩 돌려야 가장 빨리 가까워지는지 나옵니다' },
          { from: 4 * BEAT, text: '조금 돌리고 다시 계산하기를 되풀이하면 손끝이 컵에 닿습니다' },
          { from: 5 * BEAT, text: '반대로 관절 속도를 정하면 손끝이 갈 방향과 빠르기가 나옵니다' },
          { from: 6 * BEAT, text: '이렇게 변하는 비율을 구하는 계산을 미분(derivative)이라 합니다' },
          { from: 7 * BEAT, text: '단계마다 비율을 곱하는 방법은 chain rule 입니다' },
          { from: 8 * BEAT, text: '관절마다 모은 답을 gradient 라고 부릅니다' },
          { from: 9 * BEAT, text: '손끝과 관절을 잇는 표는 Jacobian 입니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '속도의 계산', beats: READ_BEATS, Scene: Reading },
  { title: '읽는 간격의 영향', beats: FAST_BEATS, Scene: Faster },
  { title: '속도 누적', beats: SUM_BEATS, Scene: Adding },
  { title: '비율의 곱', beats: CHAIN_BEATS, Scene: Chain },
  { title: '관절 두 개', beats: ARM_BEATS, Scene: Reach },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function DerivativesIntro() {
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
  component: DerivativesIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
