import type { ReactElement } from 'react'
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole DAgger lesson told without a single number or formula, so that someone meeting it for the first time can
// follow, on the lesson's lane-keeping car: a car taught from an expert's driving slides sideways into places the expert
// never drove and runs out of the lane → recording the expert ten times over still leaves those places empty → one round
// of DAgger: the learned car drives, marks where it went, the expert says what to do at each mark, the answers join the
// old records and the car is taught again → round after round the records reach farther and the car stays in its lane →
// the expert may take the wheel at random moments, but the answer saved is always the expert's → a human expert cannot
// answer at every step, so he takes over only when it gets dangerous, on a car and on a robot arm, and only in the last
// beat the name DAgger appears. One beat is one caption; nothing moves that the caption does not talk about. The
// captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

const clampOpt = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const

/** a car seen from above, centred on (x, y), turned by `rot` degrees */
function Car({ x, y, rot = 0, color = ANIM.accent, opacity = 1, s = 1 }: { x: number; y: number; rot?: number; color?: string; opacity?: number; s?: number }) {
  return (
    <g opacity={opacity} transform={`rotate(${rot} ${x} ${y})`}>
      <rect x={x - 26 * s} y={y - 13 * s} width={52 * s} height={26 * s} rx={8 * s} fill={color} />
      <rect x={x + 2 * s} y={y - 9 * s} width={14 * s} height={18 * s} rx={3 * s} fill={ANIM.bg} opacity={0.55} />
    </g>
  )
}

/** two lane edges across the screen */
function Lane({ top, bottom, opacity = 1 }: { top: number; bottom: number; opacity?: number }) {
  return (
    <g opacity={opacity}>
      <line x1={40} y1={top} x2={760} y2={top} stroke={ANIM.border} strokeWidth={3} />
      <line x1={40} y1={bottom} x2={760} y2={bottom} stroke={ANIM.border} strokeWidth={3} />
    </g>
  )
}

/** a polyline through `pts`, drawn up to the fraction `t` of its length */
const polyD = (pts: { x: number; y: number }[], t: number) => {
  const n = pts.length - 1
  const pos = Math.max(0, Math.min(1, t)) * n
  const k = Math.min(n - 1, Math.floor(pos))
  const part = pos - k
  const out = pts.slice(0, k + 1)
  out.push({ x: pts[k].x + (pts[k + 1].x - pts[k].x) * part, y: pts[k].y + (pts[k + 1].y - pts[k].y) * part })
  return out.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')
}
const polyAt = (pts: { x: number; y: number }[], t: number) => {
  const n = pts.length - 1
  const pos = Math.max(0, Math.min(1, t)) * n
  const k = Math.min(n - 1, Math.floor(pos))
  const part = pos - k
  return { x: pts[k].x + (pts[k + 1].x - pts[k].x) * part, y: pts[k].y + (pts[k + 1].y - pts[k].y) * part }
}
const sample = (fn: (p: number) => { x: number; y: number }, n = 40) => Array.from({ length: n + 1 }, (_, i) => fn(i / n))

// ---------- chapter 1: the car slides out of its lane ----------

const R1 = { top: 80, bottom: 240, mid: 160 }
const BAND1 = 30
const slide1 = (p: number) => (p < 0.35 ? (BAND1 / 0.35) * p : BAND1 + 175 * (p - 0.35) * (p - 0.35))
const at1 = (p: number) => ({ x: 90 + 620 * p, y: R1.mid + slide1(p) })
const SLIDE_BEATS = 6

function Slide({ f }: { f: number }) {
  const p = interpolate(f, [0, 2 * BEAT, 3 * BEAT, 4 * BEAT, 5 * BEAT], [0, 0, 0.35, 0.6, 1], clampOpt)
  const pos = at1(p)
  const ahead = at1(Math.min(1, p + 0.01))
  const rot = (Math.atan2(ahead.y - pos.y, ahead.x - pos.x) * 180) / Math.PI
  const band = beat(f, 1, 30)
  const inside = Math.min(p, 0.35)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Lane top={R1.top} bottom={R1.bottom} opacity={fade(f, 0, 20)} />
        <g opacity={band}>
          <rect x={40} y={R1.mid - BAND1} width={720} height={BAND1 * 2} rx={8} fill="none" stroke={ANIM.muted} strokeDasharray="6 6" strokeWidth={1.5} />
          <text x={400} y={R1.mid - BAND1 - 10} textAnchor="middle" fill={ANIM.muted} fontSize={15}>
            전문가가 달린 곳
          </text>
        </g>
        <text x={90} y={R1.mid - 30} textAnchor="middle" fill={ANIM.muted} fontSize={14} opacity={fade(f, 10, 30) * (1 - beat(f, 1, 20))}>
          배운 차
        </text>
        <path d={polyD(sample((q) => at1(q * inside), 30), 1)} fill="none" stroke={ANIM.accent} strokeWidth={3} strokeLinecap="round" opacity={p > 0 ? 1 : 0} />
        {p > 0.35 && <path d={polyD(sample((q) => at1(0.35 + q * (p - 0.35)), 30), 1)} fill="none" stroke={ANIM.object} strokeWidth={3} strokeLinecap="round" />}
        <Car x={pos.x} y={pos.y} rot={rot} color={p > 0.9 ? ANIM.object : ANIM.accent} opacity={fade(f, 0, 20)} />
        <text x={400} y={R1.bottom + 40} textAnchor="middle" fill={ANIM.object} fontSize={15} opacity={beat(f, 3, 30)}>
          한 번도 배운 적 없는 곳
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '전문가의 운전을 보고 배운 자율주행 차가 있습니다' },
          { from: 1 * BEAT, text: '전문가는 늘 차선 가운데 근처만 달렸습니다' },
          { from: 2 * BEAT, text: '배운 차에게 운전을 맡기면 조금씩 옆으로 밀려납니다' },
          { from: 3 * BEAT, text: '전문가가 한 번도 가 본 적 없는 곳으로 들어섭니다' },
          { from: 4 * BEAT, text: '거기서는 어떻게 꺾을지 배운 적이 없어 더 크게 틀립니다' },
          { from: 5 * BEAT, text: '결국 차선 밖으로 나갑니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: recording more does not fill the gap ----------

const R2 = { top: 70, bottom: 230, mid: 150 }
const BAND2 = 30
const TRAIL_OFFSETS = [-26, -16, -7, 0, 9, 18, 27]
const trail = (off: number, k: number) => Array.from({ length: 18 }, (_, i) => ({ x: 60 + i * 40, y: R2.mid + off + 4 * Math.sin(i * 0.8 + k) }))
const EMPTY_SPOTS = [
  ...[110, 210, 310, 490, 590, 690].map((x) => ({ x, y: R2.mid - 52 })),
  ...[150, 270, 400, 530, 650].map((x) => ({ x, y: R2.mid + 60 })),
]
const GAP_BEATS = 5

function Gap({ f }: { f: number }) {
  const lastCar = [
    { x: 90, y: R2.mid },
    { x: 260, y: R2.mid + 14 },
    { x: 400, y: R2.mid + 36 },
    { x: 540, y: R2.mid + 66 },
  ]
  const carT = beat(f, 3, 60)
  const carPos = polyAt(lastCar, carT)
  const ask = fade(f, 4 * BEAT + 10, 4 * BEAT + 60)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Lane top={R2.top} bottom={R2.bottom} />
        {TRAIL_OFFSETS.map((off, k) => (
          <Arrow key={off} d={polyD(trail(off, k), 1)} t={fade(f, 8 + k * 10, 8 + k * 10 + 50)} color={ANIM.accent} width={1.5} head={false} />
        ))}
        <g opacity={beat(f, 1, 30)}>
          <rect x={40} y={R2.mid - BAND2} width={720} height={BAND2 * 2} rx={8} fill="none" stroke={ANIM.muted} strokeDasharray="6 6" strokeWidth={1.5} />
          <text x={400} y={R2.mid - BAND2 - 10} textAnchor="middle" fill={ANIM.muted} fontSize={15}>
            기록이 쌓인 곳
          </text>
        </g>
        <g opacity={beat(f, 2, 30)}>
          {EMPTY_SPOTS.map((s, i) => (
            <text key={i} x={s.x} y={s.y} textAnchor="middle" fill={ANIM.object} fontSize={22} opacity={0.8}>
              ?
            </text>
          ))}
          <text x={400} y={R2.bottom + 36} textAnchor="middle" fill={ANIM.object} fontSize={15}>
            기록이 하나도 없는 곳
          </text>
        </g>
        <Arrow d={polyD(lastCar, 1)} t={carT} color={ANIM.object} width={2.5} head={false} />
        <Car x={carPos.x} y={carPos.y} rot={Math.atan2(30, 150) * (180 / Math.PI)} color={ANIM.object} opacity={beat(f, 3, 20)} s={0.8} />
        <g opacity={ask}>
          <Chip x={640} y={248} w={120} h={42} label="전문가" lit={ask} />
          <Arrow d={arc(carPos.x + 20, carPos.y + 16, 700, 246, 20)} t={ask} color={ANIM.accent} width={2} />
          <text x={640} y={274} textAnchor="end" fill={ANIM.accent} fontSize={14}>
            여기선요?
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '전문가의 운전을 열 배로 더 모으면 어떨까요?' },
          { from: 1 * BEAT, text: '전문가는 어차피 가운데 근처만 달리니, 기록도 그곳에만 쌓입니다' },
          { from: 2 * BEAT, text: '가장자리 쪽에는 아무리 모아도 기록이 하나도 없습니다' },
          { from: 3 * BEAT, text: '정답이 필요한 곳은 배운 차가 밀려난 그 자리입니다' },
          { from: 4 * BEAT, text: '그러니 배운 차가 직접 달리고, 간 곳마다 전문가에게 물으면 됩니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: one round ----------

const R3 = { top: 56, bottom: 150, mid: 103 }
const BAND3 = 22
const slide3 = (p: number) => (p < 0.35 ? (BAND3 / 0.35) * p : BAND3 + 110 * (p - 0.35) * (p - 0.35))
const at3 = (p: number) => ({ x: 90 + 620 * p, y: R3.mid + slide3(p) })
const MARK_P = [0.1, 0.25, 0.4, 0.55, 0.7]
const LOOP_BEATS = 6

function Loop({ f }: { f: number }) {
  const drive = interpolate(f, [10, BEAT - 10], [0, 0.72], clampOpt)
  const pos = at3(drive)
  const ahead = at3(Math.min(1, drive + 0.01))
  const rot = (Math.atan2(ahead.y - pos.y, ahead.x - pos.x) * 180) / Math.PI
  const marks = MARK_P.map((p, k) => ({ ...at3(p), off: slide3(p), in: fade(f, BEAT + k * 14, BEAT + k * 14 + 18) }))
  const ask = beat(f, 2, 40)
  const answer = beat(f, 3, 40)
  const merged = beat(f, 4, 40)
  const retrain = beat(f, 5, 40)
  const clearAsk = 1 - beat(f, 4, 20)
  const second = fade(f, 5 * BEAT + 60, 5 * BEAT + 100)
  const newCarX = 90 + 620 * interpolate(f, [5 * BEAT + 70, 6 * BEAT - 10], [0, 1], clampOpt)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Lane top={R3.top} bottom={R3.bottom} />
        <path d={polyD(sample((q) => at3(q * drive), 30), 1)} fill="none" stroke={ANIM.muted} strokeWidth={3} strokeLinecap="round" opacity={1 - 0.6 * second} />
        <Car x={pos.x} y={pos.y} rot={rot} color={ANIM.muted} opacity={(1 - second) * fade(f, 0, 12)} />
        {marks.map((m, k) => (
          <g key={k} opacity={m.in * (1 - 0.7 * merged)}>
            <circle cx={m.x} cy={m.y} r={6} fill={ANIM.object} />
          </g>
        ))}
        <g opacity={clearAsk}>
          <Chip x={340} y={178} w={120} h={40} label="전문가" lit={ask} opacity={ask} />
          {marks.map((m, k) => (
            <Arrow key={k} d={line(m.x, m.y + 8, 400 + (m.x - 400) * 0.18, 176)} t={ask} color={ANIM.muted} width={1.2} />
          ))}
          {marks.map((m, k) => (
            <Arrow key={`a${k}`} d={line(m.x, m.y - 8, m.x, m.y - 8 - (m.off * 0.9 + 6))} t={answer} color={ANIM.accent} width={2.5} />
          ))}
          <text x={400} y={238} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={answer}>
            돌아오려면 이만큼 꺾으라는 답
          </text>
        </g>
        <g opacity={merged}>
          <Chip x={40} y={215} w={150} h={44} label="지금까지 기록" size={16} />
          <text x={208} y={244} textAnchor="middle" fill={ANIM.muted} fontSize={22}>
            +
          </text>
          <Chip x={226} y={215} w={124} h={44} label="새 정답" size={16} lit={1} />
          <Arrow d={line(358, 237, 392, 237)} t={merged} color={ANIM.muted} width={1.5} />
          <Chip x={400} y={215} w={150} h={44} label="합친 기록" size={16} />
        </g>
        <g opacity={retrain}>
          <Arrow d={line(558, 237, 598, 237)} t={retrain} color={ANIM.accent} width={2} />
          <Chip x={606} y={215} w={150} h={44} label="다시 배우기" size={16} lit={1} />
        </g>
        <Car x={newCarX} y={R3.mid + 8 * ((newCarX - 90) / 620)} color={ANIM.accent} opacity={second} />
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '배운 차가 먼저 달려 봅니다' },
          { from: 1 * BEAT, text: '달리는 동안 지나간 자리마다 표시를 남깁니다' },
          { from: 2 * BEAT, text: '표시마다 전문가에게 묻습니다. "여기서는 어떻게 꺾겠어요?"' },
          { from: 3 * BEAT, text: '전문가는 거기서 돌아오려면 이만큼 꺾으라고 답해 줍니다' },
          { from: 4 * BEAT, text: '이 답을 지금까지의 기록에 더합니다' },
          { from: 5 * BEAT, text: '합친 기록 전체로 차를 다시 가르치고, 새로 배운 차로 또 달립니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: the records reach farther each round ----------

const ROW_TOP = [74, 154, 234]
const ROW_H = 60
const ROW_BAND = [8, 18, 30]
const rowOff = (row: number, p: number) => {
  if (row === 0) return p < 0.3 ? (8 * p) / 0.3 : 8 + 100 * (p - 0.3) * (p - 0.3)
  if (row === 1) return p < 0.6 ? (18 * p) / 0.6 : 18 + 100 * (p - 0.6) * (p - 0.6)
  return 17 * p
}
const rowAt = (row: number, p: number) => ({ x: 90 + 620 * p, y: ROW_TOP[row] + ROW_H / 2 + rowOff(row, p) })
const EXIT_P = [0.77, 0.946, 2]
const WIDER_BEATS = 6

function Wider({ f }: { f: number }) {
  const runStart = [10, 2 * BEAT + 10, 4 * BEAT + 10]
  const rowIn = [1, beat(f, 1, 24), beat(f, 3, 24)]
  const bandIn = [fade(f, 0, 24), beat(f, 1, 30), beat(f, 3, 30)]
  const lit = beat(f, 5, 30)
  const names = ['처음 배운 차', '한 바퀴 돌고 다시 배운 차', '한 바퀴 더 돌고 다시 배운 차']
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {[0, 1, 2].map((row) => {
          const p = interpolate(f, [runStart[row], runStart[row] + BEAT - 20], [0, 1], clampOpt)
          const pos = rowAt(row, p)
          const exitP = EXIT_P[row]
          const ahead = rowAt(row, Math.min(1, p + 0.01))
          const rot = (Math.atan2(ahead.y - pos.y, ahead.x - pos.x) * 180) / Math.PI
          const mid = ROW_TOP[row] + ROW_H / 2
          const hw = ROW_BAND[row]
          const rowLit = row === 2 ? lit : 0
          return (
            <g key={row} opacity={rowIn[row]}>
              <text x={40} y={ROW_TOP[row] - 8} fill={ANIM.muted} fontSize={14}>
                {names[row]}
              </text>
              <Lane top={ROW_TOP[row]} bottom={ROW_TOP[row] + ROW_H} />
              <rect x={42} y={mid - hw} width={716} height={hw * 2} rx={6} fill="none" stroke={rowLit > 0 ? ANIM.accent : ANIM.muted} strokeDasharray="6 6" strokeWidth={1.5 + rowLit} opacity={bandIn[row]} />
              {p > 0 && <path d={polyD(sample((q) => rowAt(row, q * Math.min(p, exitP)), 40), 1)} fill="none" stroke={ANIM.accent} strokeWidth={2.5 + rowLit} strokeLinecap="round" />}
              {p > exitP && <path d={polyD(sample((q) => rowAt(row, exitP + q * (p - exitP)), 20), 1)} fill="none" stroke={ANIM.object} strokeWidth={2.5} strokeLinecap="round" />}
              <Car x={pos.x} y={pos.y} rot={rot} color={p > exitP ? ANIM.object : ANIM.accent} s={0.6} opacity={p > 0 ? 1 : 0} />
            </g>
          )
        })}
        <text x={760} y={ROW_TOP[0] - 8} textAnchor="end" fill={ANIM.muted} fontSize={13} opacity={fade(f, 0, 24)}>
          점선 = 정답이 있는 곳
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '가운데 근처밖에 모르는 처음 배운 차는 금방 밀려납니다' },
          { from: 1 * BEAT, text: '한 바퀴 달려 밀려난 곳의 정답까지 모으면 기록이 넓어집니다' },
          { from: 2 * BEAT, text: '다시 배운 차는 훨씬 멀리까지 버팁니다' },
          { from: 3 * BEAT, text: '한 바퀴를 더 달리면 기록이 차선 가장자리까지 퍼집니다' },
          { from: 4 * BEAT, text: '이제 차는 차선 안에서 끝까지 달립니다' },
          { from: 5 * BEAT, text: '차가 실제로 가는 곳이 모두 기록 안에 들어 있기 때문입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: sharing the wheel ----------

const R5 = { top: 56, bottom: 180, mid: 112 }
const PX = 50 // pixels per unit of sideways offset
const STEP_X = (i: number) => 80 + i * 70
const ALONE_Y = [0, 0.1, 0.2, 0.3, 0.4, 0.6, 1.0, 1.8]
const MIX_Y = [0, 0.1, 0.1, 0.2, 0.3, 0.3, 0.4, 0.6, 1.0, 1.0]
const MIX_WHO = ['P', 'E', 'P', 'P', 'E', 'P', 'P', 'P', 'E'] // who drove step i: the car (P) or the expert (E)
const alonePts = ALONE_Y.map((y, i) => ({ x: STEP_X(i), y: R5.mid + y * PX }))
const mixPts = MIX_Y.map((y, i) => ({ x: STEP_X(i), y: R5.mid + y * PX }))
const SHARE_BEATS = 4

function Share({ f }: { f: number }) {
  const aloneT = interpolate(f, [10, BEAT - 10], [0, 1], clampOpt)
  const alonePos = polyAt(alonePts, aloneT)
  const aloneOut = 1 - beat(f, 1, 24)
  const coin = beat(f, 2, 24)
  const keep = beat(f, 3, 30)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Lane top={R5.top} bottom={R5.bottom} />
        <g opacity={aloneOut}>
          <Arrow d={polyD(alonePts, 1)} t={aloneT} color={ANIM.muted} width={3} head={false} />
          <Car x={alonePos.x} y={alonePos.y} color={ANIM.muted} rot={aloneT > 0.8 ? 40 : 14} />
        </g>
        {MIX_WHO.map((who, i) => (
          <Arrow
            key={i}
            d={line(mixPts[i].x, mixPts[i].y, mixPts[i + 1].x, mixPts[i + 1].y)}
            t={fade(f, BEAT + 10 + i * 9, BEAT + 24 + i * 9)}
            color={who === 'E' ? ANIM.accent : ANIM.muted}
            width={4}
            head={false}
          />
        ))}
        <g opacity={coin}>
          <text x={60} y={212} fill={ANIM.muted} fontSize={14}>
            걸음마다 동전: 파랑 = 전문가가 운전, 회색 = 차가 운전
          </text>
          {MIX_WHO.map((who, i) => (
            <rect
              key={i}
              x={STEP_X(i) - 20}
              y={222}
              width={40}
              height={30}
              rx={6}
              fill={who === 'E' ? ANIM.accent : ANIM.card}
              stroke={who === 'E' ? ANIM.accent : ANIM.muted}
              strokeWidth={1.5}
              opacity={fade(f, 2 * BEAT + i * 8, 2 * BEAT + 14 + i * 8)}
            />
          ))}
        </g>
        <g opacity={keep}>
          {mixPts.slice(0, 9).map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={5} fill={ANIM.accent} />
          ))}
          <text x={400} y={286} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            점마다 붙이는 정답은 모두 전문가의 것
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '처음의 차는 서툴러서, 혼자 두면 금방 위험한 곳으로 갑니다' },
          { from: 1 * BEAT, text: '그래서 가끔은 전문가가 운전대를 잡습니다' },
          { from: 1 * BEAT + 60, text: '그동안은 차가 밀려나지 않습니다' },
          { from: 2 * BEAT, text: '누가 잡을지는 걸음마다 동전을 던져 정합니다' },
          { from: 3 * BEAT, text: '누가 운전했든 기록하는 정답은 늘 전문가의 것입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 6: a person as the expert ----------

const ASK_TICKS = 26
const TAKEOVERS = [
  { x: 130, w: 60 },
  { x: 340, w: 50 },
  { x: 540, w: 70 },
]

/** a two-link arm from its base at (x, y); angles in degrees from straight up */
function Arm({ x, y, a1, a2, color }: { x: number; y: number; a1: number; a2: number; color: string }) {
  const r1 = (a1 * Math.PI) / 180
  const r2 = ((a1 + a2) * Math.PI) / 180
  const j1 = { x: x + 70 * Math.sin(r1), y: y - 70 * Math.cos(r1) }
  const j2 = { x: j1.x + 60 * Math.sin(r2), y: j1.y - 60 * Math.cos(r2) }
  return (
    <g stroke={color} strokeWidth={7} strokeLinecap="round" fill="none">
      <rect x={x - 22} y={y} width={44} height={14} rx={4} fill={ANIM.card} stroke={ANIM.border} strokeWidth={2} />
      <line x1={x} y1={y} x2={j1.x} y2={j1.y} />
      <line x1={j1.x} y1={j1.y} x2={j2.x} y2={j2.y} />
      <circle cx={j1.x} cy={j1.y} r={6} fill={ANIM.bg} strokeWidth={3} />
      <circle cx={j2.x} cy={j2.y} r={5} fill={color} strokeWidth={1} />
    </g>
  )
}

const HUMAN_BEATS = 7

function Human({ f }: { f: number }) {
  const duo = fade(f, 10, 34) * (1 - beat(f, 1, 20))
  const asking = beat(f, 1, 24)
  const only = beat(f, 2, 30)
  const record = beat(f, 3, 30)
  const rowsOut = 1 - beat(f, 4, 20)
  const arms = beat(f, 4, 30) * (1 - beat(f, 5, 20))
  const finale = beat(f, 5, 30)
  const sway = Math.sin(f / 18) * 14
  const LOOP = ['달리기', '정답 묻기', '합치기', '다시 배우기']
  const lx = (i: number) => 50 + i * 185
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={duo}>
          <Chip x={70} y={120} w={130} h={56} label="사람" size={22} />
          <Chip x={600} y={120} w={130} h={56} label="로봇" size={22} />
          <Arrow d={line(592, 148, 210, 148)} t={fade(f, 40, 90)} color={ANIM.accent} width={2.5} />
          <text x={400} y={136} textAnchor="middle" fill={ANIM.accent} fontSize={16} opacity={fade(f, 50, 80)}>
            지금 어떻게 할까요?
          </text>
        </g>
        <g opacity={rowsOut * (1 - 0.65 * only)}>
          <text x={80} y={92} fill={ANIM.muted} fontSize={15} opacity={asking}>
            걸음마다 묻기
          </text>
          {Array.from({ length: ASK_TICKS }, (_, i) => (
            <rect key={i} x={80 + i * 25} y={104} width={18} height={36} rx={4} fill={ANIM.accent} opacity={0.85 * fade(f, BEAT + i * 3, BEAT + i * 3 + 10)} />
          ))}
        </g>
        <g opacity={rowsOut * only}>
          <text x={80} y={192} fill={ANIM.muted} fontSize={15}>
            위험할 때만 넘겨받기
          </text>
          <rect x={80} y={204} width={640} height={36} rx={4} fill={ANIM.card} stroke={ANIM.border} />
          {TAKEOVERS.map((t, i) => (
            <rect key={i} x={t.x} y={204} width={t.w * only} height={36} rx={4} fill={ANIM.accent} opacity={0.9} />
          ))}
        </g>
        <g opacity={rowsOut * record}>
          {TAKEOVERS.map((t, i) => (
            <g key={i}>
              <Arrow d={line(t.x + t.w / 2, 276, t.x + t.w / 2, 248)} t={record} color={ANIM.accent} width={2} />
              <text x={t.x + t.w / 2} y={296} textAnchor="middle" fill={ANIM.accent} fontSize={15}>
                정답 기록
              </text>
            </g>
          ))}
        </g>
        <g opacity={arms}>
          <Arm x={190} y={220} a1={-20 + sway} a2={50 - sway} color={ANIM.accent} />
          <Arm x={610} y={220} a1={-20 + sway} a2={50 - sway} color={ANIM.muted} />
          <Arrow d={line(300, 150, 500, 150)} t={arms} color={ANIM.accent} width={2} />
          <text x={400} y={138} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            따라 움직임
          </text>
          <text x={190} y={256} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            사람이 쥔 조종용 팔
          </text>
          <text x={610} y={256} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            로봇 팔
          </text>
        </g>
        <g opacity={finale}>
          <text x={400} y={96} textAnchor="middle" fill={ANIM.accent} fontSize={26} fontWeight={600}>
            DAgger
          </text>
          {LOOP.map((l, i) => (
            <g key={l}>
              <Chip x={lx(i)} y={150} w={150} h={50} label={l} size={18} lit={i === 1 ? 1 : 0} />
              {i < 3 && <Arrow d={line(lx(i) + 154, 175, lx(i + 1) - 4, 175)} t={finale} color={ANIM.muted} width={1.8} />}
            </g>
          ))}
          <Arrow d={arc(lx(3) + 75, 206, lx(0) + 75, 206, 70)} t={finale} color={ANIM.accent} width={2} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '실제 로봇에서 전문가는 대개 사람입니다' },
          { from: 1 * BEAT, text: '걸음마다 정답을 물으면 사람이 따라가기 어렵습니다' },
          { from: 2 * BEAT, text: '그래서 사람은 지켜보다가 위험할 때만 운전대를 넘겨받습니다' },
          { from: 3 * BEAT, text: '넘겨받은 구간의 조작만 정답으로 기록합니다' },
          { from: 4 * BEAT, text: '로봇 팔도 같습니다. 사람이 조종용 팔로 넘겨받아 바로잡습니다' },
          { from: 5 * BEAT, text: '로봇이 간 곳의 정답을 모아 다시 가르칩니다' },
          { from: 6 * BEAT, text: '이 반복을 DAgger 라고 부릅니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '밀려나는 차', beats: SLIDE_BEATS, Scene: Slide },
  { title: '시연의 빈자리', beats: GAP_BEATS, Scene: Gap },
  { title: '정답 모으기 한 바퀴', beats: LOOP_BEATS, Scene: Loop },
  { title: '넓어지는 기록', beats: WIDER_BEATS, Scene: Wider },
  { title: '운전 주체의 분담', beats: SHARE_BEATS, Scene: Share },
  { title: '사람 전문가', beats: HUMAN_BEATS, Scene: Human },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function DaggerIntro() {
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
  component: DaggerIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
