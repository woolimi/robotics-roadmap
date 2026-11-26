import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole Trajectory Generation lesson told without a number or a formula: a planner hands over a line of poses with no
// time on it → one joint is sent from rest to rest as fast as its limits allow (speed graph = trapezoid, whose sharp
// corners shake the arm until they are rounded) → several joints must arrive together or the straight line bends → a path
// with a corner is taken without stopping by rounding the corner and slowing only where the limits ask → where this
// happens in MoveIt 2. The same path (A → B → C) and the same three joints are used throughout. One beat is one caption;
// nothing moves that the caption does not talk about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

/** how far (0..1) a joint has gone at normalised time `u` when it speeds up for the first `a` of the time, cruises, and slows for the last `a` */
const trap = (u: number, a: number) => {
  const x = Math.min(1, Math.max(0, u))
  const peak = 1 / (1 - a)
  if (x < a) return (0.5 * peak * x * x) / a
  if (x < 1 - a) return 0.5 * peak * a + peak * (x - a)
  return 1 - (0.5 * peak * (1 - x) * (1 - x)) / a
}

// ---------- chapter 1: a line of poses with no time on it ----------

const PA = { x: 90, y: 270 }
const PB = { x: 280, y: 270 }
const PC = { x: 280, y: 80 }
const LEG = 190
/** the point `d` (0..1) of the way along A → B → C */
const along = (d: number) => {
  const s = Math.min(1, Math.max(0, d)) * 2 * LEG
  return s <= LEG ? { x: PA.x + s, y: PA.y } : { x: PB.x, y: PB.y - (s - LEG) }
}
const GAUGES = [
  { label: '어깨', y: 96, len: 170 },
  { label: '팔꿈치', y: 156, len: 100 },
  { label: '손목', y: 216, len: 140 },
]
const GAUGE_X = 560
const POSES_BEATS = 6

function Poses({ f }: { f: number }) {
  const legAB = fade(f, 10, 50)
  const legBC = fade(f, 40, 90)
  const ask = beat(f, 1)
  const gauges = beat(f, 2)
  const over = beat(f, 3, 40)
  const tags = beat(f, 4)
  const run = fade(f, 5 * BEAT, 5 * BEAT + 100)
  const runner = along(trap(run, 0.2))
  const markers = [
    { p: PA, label: 'A' },
    { p: PB, label: 'B' },
    { p: PC, label: 'C' },
  ]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Arrow d={line(PA.x, PA.y, PB.x, PB.y)} t={legAB} color={ANIM.muted} width={2} head={false} />
        <Arrow d={line(PB.x, PB.y, PC.x, PC.y)} t={legBC} color={ANIM.muted} width={2} head={false} />
        {markers.map((m) => (
          <g key={m.label} opacity={fade(f, 0, 20)}>
            <circle cx={m.p.x} cy={m.p.y} r={14} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={1.5} />
            <text x={m.p.x} y={m.p.y + 5} textAnchor="middle" fill={ANIM.text} fontSize={14} fontWeight={600}>
              {m.label}
            </text>
          </g>
        ))}
        <g opacity={ask * (1 - tags)}>
          {[0.25, 0.75].map((d) => {
            const p = along(d)
            return (
              <text key={d} x={p.x + 16} y={p.y - 14} textAnchor="middle" fill={ANIM.accent} fontSize={20} fontWeight={600}>
                ?
              </text>
            )
          })}
        </g>
        <text x={PA.x - 20} y={PC.y - 6} fill={ANIM.muted} fontSize={14} opacity={fade(f, 0, 20)}>
          지나갈 자세의 선
        </text>

        <g opacity={gauges * (1 - tags)}>
          <text x={GAUGE_X - 50} y={GAUGES[0].y - 30} fill={ANIM.muted} fontSize={14}>
            관절마다 낼 수 있는 속도
          </text>
          {GAUGES.map((g) => (
            <g key={g.label}>
              <text x={GAUGE_X - 50} y={g.y + 5} textAnchor="end" fill={ANIM.text} fontSize={16}>
                {g.label}
              </text>
              <rect x={GAUGE_X - 40} y={g.y - 8} width={g.len} height={16} rx={6} fill={ANIM.card} stroke={ANIM.border} />
              <rect x={GAUGE_X - 40} y={g.y - 8} width={g.len * 0.6} height={16} rx={6} fill={ANIM.muted} opacity={0.6} />
              <line x1={GAUGE_X - 40 + g.len} y1={g.y - 14} x2={GAUGE_X - 40 + g.len} y2={g.y + 14} stroke={ANIM.text} strokeWidth={2} />
            </g>
          ))}
        </g>
        <g opacity={over * (1 - tags)}>
          <rect x={GAUGE_X - 40 + GAUGES[1].len * 0.6} y={GAUGES[1].y - 8} width={(GAUGES[1].len * 0.4 + 70) * over} height={16} rx={6} fill={ANIM.object} />
          <text x={GAUGE_X + 80} y={GAUGES[1].y + 30} textAnchor="middle" fill={ANIM.object} fontSize={14}>
            한계를 넘는 명령
          </text>
        </g>

        <g opacity={tags}>
          {Array.from({ length: 11 }, (_, k) => {
            const p = along(trap(k / 10, 0.2))
            return <circle key={k} cx={p.x} cy={p.y} r={5} fill={ANIM.accent} opacity={fade(f, 4 * BEAT + k * 6, 4 * BEAT + 14 + k * 6)} />
          })}
        </g>
        <g opacity={fade(f, 5 * BEAT, 5 * BEAT + 12)}>
          <circle cx={runner.x} cy={runner.y} r={11} fill={ANIM.accent} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '플래너가 장애물을 피해 지나갈 자세를 이었습니다' },
          { from: 1 * BEAT, text: '그런데 이 선에는 "언제 어디에 있을지" 가 없습니다' },
          { from: 2 * BEAT, text: '관절마다 낼 수 있는 속도에는 한계가 있고, 한계도 제각각입니다' },
          { from: 3 * BEAT, text: '한계를 넘는 명령을 내리면 팔이 멈추거나 따라가지 못합니다' },
          { from: 4 * BEAT, text: '그래서 선 위의 자세마다 지나갈 때를 정해 줍니다' },
          { from: 5 * BEAT, text: '그러면 매 순간 팔이 있어야 할 자리가 나옵니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: one joint, rest to rest ----------

const TRACK = { x0: 100, x1: 700, y: 82 }
const GRAPH = { x0: 100, x1: 700, base: 282, top: 150 }
const ACCEL = 0.18 // share of the time spent speeding up, and again slowing down
const SINGLE_BEATS = 6

function Single({ f }: { f: number }) {
  const rise = beat(f, 1, 100)
  const flat = fade(f, 2 * BEAT, 3 * BEAT - 10)
  const fall = fade(f, 3 * BEAT, 4 * BEAT - 10)
  const drawn = ACCEL * rise + (1 - 2 * ACCEL) * flat + ACCEL * fall
  const pos = trap(drawn, ACCEL)
  const shake = beat(f, 4)
  const round = fade(f, 5 * BEAT, 5 * BEAT + 80)
  const gx = (u: number) => GRAPH.x0 + u * (GRAPH.x1 - GRAPH.x0)
  const corners = [
    [gx(0), GRAPH.base],
    [gx(ACCEL), GRAPH.top],
    [gx(1 - ACCEL), GRAPH.top],
    [gx(1), GRAPH.base],
  ]
  const jitter = Math.sin(f * 1.3) * 3 * shake * (1 - round)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={fade(f, 0, 20)}>
          <line x1={TRACK.x0} y1={TRACK.y} x2={TRACK.x1} y2={TRACK.y} stroke={ANIM.border} strokeWidth={3} strokeLinecap="round" />
          <rect x={TRACK.x1 - 6} y={TRACK.y - 16} width={12} height={32} rx={3} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={1.5} />
          <text x={TRACK.x0} y={TRACK.y - 22} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            출발
          </text>
          <text x={TRACK.x1} y={TRACK.y - 22} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            도착
          </text>
          <circle cx={TRACK.x0 + pos * (TRACK.x1 - TRACK.x0) + jitter} cy={TRACK.y} r={10} fill={ANIM.accent} />
        </g>
        <g opacity={fade(f, 0, 20)}>
          <line x1={GRAPH.x0} y1={GRAPH.base} x2={GRAPH.x1 + 30} y2={GRAPH.base} stroke={ANIM.border} strokeWidth={1.5} />
          <line x1={GRAPH.x0} y1={GRAPH.base} x2={GRAPH.x0} y2={GRAPH.top - 24} stroke={ANIM.border} strokeWidth={1.5} />
          <text x={GRAPH.x0 - 10} y={GRAPH.top - 18} textAnchor="end" fill={ANIM.muted} fontSize={13}>
            속도
          </text>
          <text x={GRAPH.x0} y={GRAPH.base + 18} fill={ANIM.muted} fontSize={13}>
            시간
          </text>
          <line x1={GRAPH.x0} y1={GRAPH.top} x2={GRAPH.x1 + 16} y2={GRAPH.top} stroke={ANIM.muted} strokeWidth={1} strokeDasharray="5 5" opacity={fade(f, 1 * BEAT, 1 * BEAT + 20)} />
          <text x={(GRAPH.x0 + GRAPH.x1) / 2} y={GRAPH.top - 8} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={fade(f, 1 * BEAT, 1 * BEAT + 20)}>
            낼 수 있는 가장 빠른 속도
          </text>
        </g>
        <g opacity={1 - 0.55 * round}>
          <Arrow d={line(gx(0), GRAPH.base, gx(ACCEL), GRAPH.top)} t={rise} color={ANIM.accent} head={false} />
          <Arrow d={line(gx(ACCEL), GRAPH.top, gx(1 - ACCEL), GRAPH.top)} t={flat} color={ANIM.accent} head={false} />
          <Arrow d={line(gx(1 - ACCEL), GRAPH.top, gx(1), GRAPH.base)} t={fall} color={ANIM.accent} head={false} />
        </g>
        <g opacity={shake * (1 - round)}>
          {corners.map(([cx, cy], i) => (
            <circle key={i} cx={cx} cy={cy} r={10 + 3 * Math.sin(f * 0.5 + i)} fill="none" stroke={ANIM.object} strokeWidth={2.5} />
          ))}
        </g>
        <Arrow
          d={`M ${gx(0)} ${GRAPH.base} C ${gx(0.09)} ${GRAPH.base}, ${gx(0.1)} ${GRAPH.top}, ${gx(0.2)} ${GRAPH.top} L ${gx(0.84)} ${GRAPH.top} C ${gx(0.93)} ${GRAPH.top}, ${gx(0.94)} ${GRAPH.base}, ${gx(1.03)} ${GRAPH.base}`}
          t={round}
          color={ANIM.accent}
          head={false}
        />
        <text x={gx(1.03)} y={GRAPH.base + 18} textAnchor="end" fill={ANIM.muted} fontSize={13} opacity={round}>
          끝이 조금 늦어집니다
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '관절 하나를 멈춘 자리에서 출발해 멈출 자리까지 보내 봅시다' },
          { from: 1 * BEAT, text: '가장 빨리 가려면 출발할 때 가속을 최대로 올립니다' },
          { from: 2 * BEAT, text: '한계 속도에 닿으면 그 속도로 달립니다' },
          { from: 3 * BEAT, text: '멈출 때도 최대로 줄입니다. 그래프가 사다리꼴이 됩니다' },
          { from: 4 * BEAT, text: '그런데 모서리마다 가속이 갑자기 바뀌어 팔이 떨립니다' },
          { from: 5 * BEAT, text: '모서리를 둥글게 깎으면 떨림이 줄고, 끝은 조금만 늦어집니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: several joints must arrive together ----------

const JOINTS = [
  { label: '어깨', y: 92, len: 340, time: 2.5, a: 0.2 },
  { label: '팔꿈치', y: 172, len: 204, time: 3.4, a: 0.12 },
  { label: '손목', y: 252, len: 85, time: 1.0, a: 0.5 },
]
const J_X0 = 110
const SLOWEST = 3.4
const FRAMES_PER_SECOND = 100 / SLOWEST // the slowest joint takes 100 frames
const PLOT = { x: 530, y: 96, w: 230, h: 170 }
const SYNC_BEATS = 6

function Many({ f }: { f: number }) {
  const race1 = (j: (typeof JOINTS)[number]) => trap((f - (BEAT + 12)) / (j.time * FRAMES_PER_SECOND), j.a)
  const race2 = (f - (4 * BEAT + 12)) / (SLOWEST * FRAMES_PER_SECOND)
  const progress = (j: (typeof JOINTS)[number]) => (f < 4 * BEAT ? race1(j) : trap(race2, 0.12))
  const showPlot = beat(f, 2)
  const slow = beat(f, 3)
  const straight = fade(f, 5 * BEAT, 5 * BEAT + 60)
  const px = (p: number) => PLOT.x + 20 + p * (PLOT.w - 40)
  const py = (p: number) => PLOT.y + PLOT.h - 20 - p * (PLOT.h - 40)
  // the road the wrist and the elbow take when each goes as fast as it can: the wrist finishes first, then the elbow keeps going
  const kinked = Array.from({ length: 41 }, (_, k) => {
    const u = (k / 40) * SLOWEST
    return `${k === 0 ? 'M' : 'L'} ${px(trap(u / JOINTS[2].time, JOINTS[2].a))} ${py(trap(u / JOINTS[1].time, JOINTS[1].a))}`
  }).join(' ')
  const kinkDraw = fade(f, 2 * BEAT + 10, 2 * BEAT + 80)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {JOINTS.map((j, i) => (
          <g key={j.label} opacity={fade(f, i * 8, i * 8 + 20)}>
            <text x={J_X0 - 22} y={j.y + 5} textAnchor="end" fill={i === 1 && slow > 0 ? ANIM.accent : ANIM.text} fontSize={16}>
              {j.label}
            </text>
            <line x1={J_X0} y1={j.y} x2={J_X0 + j.len} y2={j.y} stroke={ANIM.border} strokeWidth={3} strokeLinecap="round" />
            <rect x={J_X0 + j.len - 5} y={j.y - 14} width={10} height={28} rx={3} fill={ANIM.card} stroke={i === 1 && slow > 0 ? ANIM.accent : ANIM.border} strokeWidth={1.5} />
            <circle cx={J_X0 + progress(j) * j.len} cy={j.y} r={10} fill={i === 1 ? ANIM.accent : ANIM.muted} />
          </g>
        ))}
        <text x={J_X0 + JOINTS[1].len + 24} y={JOINTS[1].y + 5} fill={ANIM.accent} fontSize={14} opacity={slow * (1 - fade(f, 4 * BEAT, 4 * BEAT + 20))}>
          가장 늦음
        </text>
        <g opacity={showPlot}>
          <rect x={PLOT.x} y={PLOT.y} width={PLOT.w} height={PLOT.h} rx={10} fill={ANIM.card} stroke={ANIM.border} />
          <text x={PLOT.x + 10} y={PLOT.y - 8} fill={ANIM.muted} fontSize={13}>
            팔꿈치 ↑
          </text>
          <text x={PLOT.x + PLOT.w} y={PLOT.y + PLOT.h + 18} textAnchor="end" fill={ANIM.muted} fontSize={13}>
            손목 →
          </text>
          <line x1={px(0)} y1={py(0)} x2={px(1)} y2={py(1)} stroke={ANIM.muted} strokeWidth={1.5} strokeDasharray="5 5" />
        </g>
        <g opacity={1 - 0.7 * straight}>
          <Arrow d={kinked} t={kinkDraw} color={ANIM.object} width={2.5} head={false} />
        </g>
        <Arrow d={line(px(0), py(0), px(1), py(1))} t={straight} color={ANIM.accent} head={false} />
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '관절은 여러 개이고 움직일 거리가 저마다 다릅니다' },
          { from: 1 * BEAT, text: '각자 가장 빨리 가면 도착하는 때가 제각각입니다' },
          { from: 2 * BEAT, text: '충돌을 검사한 곧은 선에서 벗어나 꺾인 길로 갑니다' },
          { from: 3 * BEAT, text: '가장 늦는 쪽은 한계가 낮은 팔꿈치입니다. 모두 여기에 맞춥니다' },
          { from: 4 * BEAT, text: '맞추면 모든 관절이 같이 출발해 같이 도착합니다' },
          { from: 5 * BEAT, text: '모두 같은 비율로 나아가니 선이 곧게 남습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: a corner without stopping ----------

const CA = { x: 80, y: 270 }
const CB = { x: 320, y: 270 }
const CC = { x: 320, y: 80 }
const CORNER_FROM = { x: 262, y: 270 }
const CORNER_TO = { x: 320, y: 212 }
const G4 = { x0: 450, base: 282, top: 150, dip: 208, xStop: 750, xRound: 690 }
const CORNER_BEATS = 6

function Corner({ f }: { f: number }) {
  const stop = fade(f, 1 * BEAT, 2 * BEAT - 10)
  const roundShow = beat(f, 2, 50)
  const ceiling = beat(f, 3, 50)
  const fast = fade(f, 4 * BEAT, 4 * BEAT + 100)
  const compare = beat(f, 5)
  // the dot goes A → B (stops) → C while the first graph draws, then A → round corner → C while the second draws
  const leg = 190
  const stopPoint = (u: number) => {
    const half = u < 0.5 ? trap(u * 2, 0.2) : trap(u * 2 - 1, 0.2)
    return u < 0.5 ? { x: CA.x + (CB.x - CA.x) * half, y: CA.y } : { x: CB.x, y: CB.y - leg * half }
  }
  const roundPoint = (u: number) => {
    const s = trap(u, 0.15)
    const total = 2 * leg
    const d = s * total
    if (d < leg - 58) return { x: CA.x + d, y: CA.y }
    if (d < leg + 58) {
      const t = (d - (leg - 58)) / 116
      const x = (1 - t) * (1 - t) * CORNER_FROM.x + 2 * (1 - t) * t * CB.x + t * t * CORNER_TO.x
      const y = (1 - t) * (1 - t) * CORNER_FROM.y + 2 * (1 - t) * t * CB.y + t * t * CORNER_TO.y
      return { x, y }
    }
    return { x: CB.x, y: CB.y - (d - leg) }
  }
  const dot = f < 2 * BEAT ? stopPoint(stop) : f < 4 * BEAT ? { x: CA.x, y: CA.y } : roundPoint(fast)
  const dotShown = fade(f, 0, 20)
  const gx = (x: number) => x
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Arrow d={line(CA.x, CA.y, CB.x, CB.y)} t={fade(f, 0, 40)} color={ANIM.muted} width={2} head={false} />
        <Arrow d={line(CB.x, CB.y, CC.x, CC.y)} t={fade(f, 20, 60)} color={ANIM.muted} width={2} head={false} />
        {[
          { p: CA, label: 'A' },
          { p: CB, label: 'B' },
          { p: CC, label: 'C' },
        ].map((m) => (
          <g key={m.label} opacity={fade(f, 0, 20)}>
            <circle cx={m.p.x} cy={m.p.y} r={14} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={1.5} />
            <text x={m.p.x} y={m.p.y + 5} textAnchor="middle" fill={ANIM.text} fontSize={14} fontWeight={600}>
              {m.label}
            </text>
          </g>
        ))}
        <Arrow d={`M ${CORNER_FROM.x} ${CORNER_FROM.y} Q ${CB.x} ${CB.y} ${CORNER_TO.x} ${CORNER_TO.y}`} t={roundShow} color={ANIM.accent} width={4} head={false} />
        <circle cx={dot.x} cy={dot.y} r={10} fill={ANIM.accent} opacity={dotShown} />

        <g opacity={fade(f, 0, 20)}>
          <line x1={G4.x0} y1={G4.base} x2={G4.xStop + 20} y2={G4.base} stroke={ANIM.border} strokeWidth={1.5} />
          <line x1={G4.x0} y1={G4.base} x2={G4.x0} y2={G4.top - 30} stroke={ANIM.border} strokeWidth={1.5} />
          <text x={G4.x0 - 8} y={G4.top - 24} textAnchor="end" fill={ANIM.muted} fontSize={13}>
            속도
          </text>
          <text x={G4.x0} y={G4.base + 18} fill={ANIM.muted} fontSize={13}>
            시간
          </text>
        </g>
        <g opacity={fade(f, 1 * BEAT, 1 * BEAT + 20)}>
          <Arrow d={`M ${G4.x0} ${G4.base} L ${G4.x0 + 50} ${G4.top + 20} L ${G4.x0 + 100} ${G4.top + 20} L ${(G4.x0 + G4.xStop) / 2} ${G4.base}`} t={Math.min(1, stop * 2)} color={ANIM.muted} head={false} />
          <Arrow d={`M ${(G4.x0 + G4.xStop) / 2} ${G4.base} L ${(G4.x0 + G4.xStop) / 2 + 50} ${G4.top + 20} L ${G4.xStop - 50} ${G4.top + 20} L ${G4.xStop} ${G4.base}`} t={Math.max(0, stop * 2 - 1)} color={ANIM.muted} head={false} />
        </g>
        <text x={(G4.x0 + G4.xStop) / 2} y={G4.top + 4} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={stop > 0.5 ? beat(f, 1, 60) * (1 - ceiling) : 0}>
          B 에서 멈춤
        </text>
        <g opacity={ceiling}>
          <path
            d={`M ${G4.x0} ${G4.top} L ${G4.x0 + 100} ${G4.top} C ${G4.x0 + 125} ${G4.top}, ${G4.x0 + 130} ${G4.dip}, ${G4.x0 + 150} ${G4.dip} C ${G4.x0 + 170} ${G4.dip}, ${G4.x0 + 175} ${G4.top}, ${G4.x0 + 200} ${G4.top} L ${G4.xRound + 20} ${G4.top}`}
            fill="none"
            stroke={ANIM.muted}
            strokeWidth={1.2}
            strokeDasharray="5 5"
          />
          <text x={G4.xRound + 20} y={G4.top - 8} textAnchor="end" fill={ANIM.muted} fontSize={13}>
            허용되는 가장 빠른 속도
          </text>
        </g>
        <Arrow
          d={`M ${G4.x0} ${G4.base} L ${G4.x0 + 55} ${G4.top + 8} L ${G4.x0 + 95} ${G4.top + 8} L ${G4.x0 + 117} ${G4.dip - 4} L ${G4.x0 + 138} ${G4.dip - 4} L ${G4.x0 + 160} ${G4.top + 8} L ${G4.xRound - 55} ${G4.top + 8} L ${G4.xRound} ${G4.base}`}
          t={fast}
          color={ANIM.accent}
          head={false}
        />
        <g opacity={compare}>
          <line x1={G4.xRound} y1={G4.base} x2={G4.xRound} y2={G4.top - 36} stroke={ANIM.accent} strokeWidth={1} strokeDasharray="4 4" />
          <line x1={G4.xStop} y1={G4.base} x2={G4.xStop} y2={G4.top - 36} stroke={ANIM.muted} strokeWidth={1} strokeDasharray="4 4" />
          <Arrow d={line(G4.xRound + 4, G4.top - 24, G4.xStop - 4, G4.top - 24)} t={compare} color={ANIM.accent} width={2} />
          <text x={gx((G4.xRound + G4.xStop) / 2)} y={G4.top - 32} textAnchor="middle" fill={ANIM.accent} fontSize={13}>
            아낀 시간
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '이번에는 경로가 모퉁이에서 꺾입니다' },
          { from: 1 * BEAT, text: '꺾인 곳을 정확히 지나려면 거기서 멈춰야 합니다' },
          { from: 2 * BEAT, text: '모퉁이를 조금 둥글게 돌면 멈추지 않아도 됩니다' },
          { from: 3 * BEAT, text: '다만 도는 동안에는 낼 수 있는 속도가 줄어듭니다' },
          { from: 4 * BEAT, text: '그 한계 아래에서 최대로 가속하고 최대로 감속합니다' },
          { from: 5 * BEAT, text: '멈추고 도는 것보다 끝나는 때가 훨씬 빠릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: where it sits in MoveIt 2 ----------

const STAGES = ['목표 자세', '경로 찾기', '시각 붙이기', '떨림 다듬기', '팔']
const STAGE_W = 118
const stageX = (i: number) => 30 + i * 155
const STAGE_Y = 118
const MOVEIT_BEATS = 7

function MoveIt({ f }: { f: number }) {
  // the stages appear: goal and path in beat 0, timing in beat 1, smoothing in beat 4, arm in beat 5
  const appear = [fade(f, 0, 20), fade(f, 0, 40), beat(f, 1), beat(f, 4), beat(f, 5)]
  const link = [fade(f, 20, 60), beat(f, 1, 40), beat(f, 4, 40), beat(f, 5, 40)]
  const limits = beat(f, 2)
  const scale = beat(f, 3)
  const names = beat(f, 5)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {STAGES.map((s, i) => (
          <Chip
            key={s}
            x={stageX(i)}
            y={STAGE_Y}
            w={STAGE_W}
            h={60}
            label={s}
            size={18}
            opacity={appear[i]}
            lit={i === 2 ? beat(f, 1) : i === 3 ? beat(f, 4) : i === 4 ? beat(f, 5) : 0}
          />
        ))}
        {[0, 1, 2, 3].map((i) => (
          <Arrow key={i} d={line(stageX(i) + STAGE_W + 4, STAGE_Y + 30, stageX(i + 1) - 6, STAGE_Y + 30)} t={link[i]} color={i === 1 ? ANIM.accent : ANIM.muted} width={2} />
        ))}
        <g opacity={limits}>
          <Chip x={320} y={226} w={150} h={46} label="관절마다의 한계" size={15} />
          <Arrow d={line(395, 222, 395, 186)} t={limits} color={ANIM.accent} width={2} />
        </g>
        <g opacity={scale}>
          <text x={520} y={226} fill={ANIM.muted} fontSize={14}>
            한계에 곱하는 배율
          </text>
          <rect x={520} y={246} width={230} height={10} rx={5} fill={ANIM.card} stroke={ANIM.border} />
          <rect x={520} y={246} width={26} height={10} rx={5} fill={ANIM.accent} />
          <circle cx={546} cy={251} r={9} fill={ANIM.accent} />
          <Arrow d={arc(520, 240, 452, 186, -20)} t={scale} color={ANIM.accent} width={2} />
          <text x={520} y={284} fill={ANIM.muted} fontSize={13}>
            처음에는 작게 잡혀 있습니다
          </text>
        </g>
        <g opacity={names}>
          <text x={stageX(1) + STAGE_W / 2} y={STAGE_Y - 14} textAnchor="middle" fill={ANIM.accent} fontSize={15} fontWeight={600}>
            path
          </text>
          <text x={stageX(2) + STAGE_W / 2 + 40} y={STAGE_Y - 14} textAnchor="middle" fill={ANIM.accent} fontSize={15} fontWeight={600}>
            trajectory
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: 'MoveIt 2 에서 목표를 정하면 먼저 경로가 나옵니다' },
          { from: 1 * BEAT, text: '그다음 단계가 경로에 시각을 붙이는 일입니다' },
          { from: 2 * BEAT, text: '관절마다 정해 둔 속도·가속 한계를 읽어 옵니다' },
          { from: 3 * BEAT, text: '한계에 곱하는 배율로 전체 속도를 정합니다' },
          { from: 3 * BEAT + 60, text: '처음 값이 작아서 팔이 느립니다' },
          { from: 4 * BEAT, text: '더 부드럽게 하려면 끝에 떨림을 다듬는 단계를 더합니다' },
          { from: 5 * BEAT, text: '경로에 시각을 붙인 것이 trajectory 입니다' },
          { from: 6 * BEAT, text: '이 계산을 trajectory generation 이라고 부릅니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '자세의 목록', beats: POSES_BEATS, Scene: Poses },
  { title: '관절 하나', beats: SINGLE_BEATS, Scene: Single },
  { title: '여러 관절', beats: SYNC_BEATS, Scene: Many },
  { title: '꺾인 경로', beats: CORNER_BEATS, Scene: Corner },
  { title: 'MoveIt 2', beats: MOVEIT_BEATS, Scene: MoveIt },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function TrajectoryGenerationIntro() {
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
  component: TrajectoryGenerationIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
