import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole Particle Filter lesson told without a single number or formula, using one example from start to end: a robot
// switched on in a corridor with two identical doors. Two equally likely places → the old way (one hump) puts its peak
// where no door exists → dots as candidates: scatter, weigh by what the sensor saw, delete the poor ones and copy the
// good ones, move together, measure again until one candidate remains → what real robots add (noise when moving, how many
// dots, a robot carried elsewhere) → the same thing as Nav2's AMCL. The arithmetic lives in the lesson's tables. One beat
// is one caption; nothing moves that the caption does not talk about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)
const ease = (t: number) => t * t * (3 - 2 * t)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** a repeatable pseudo-random number in 0..1 */
const rnd = (i: number) => {
  const s = Math.sin(i * 12.9898 + 4.1) * 43758.5453
  return s - Math.floor(s)
}

// ---------- shared drawing: the corridor, the robot, the dots ----------

const CORR = { x: 50, y: 150, w: 700, h: 70 }
const MID_Y = 185
const DA = 190 // left door
const DB = 540 // right door
const WALL_END = CORR.x + CORR.w

function Corridor({ opacity = 1, lit = [0, 0], label = 0 }: { opacity?: number; lit?: number[]; label?: number }) {
  return (
    <g opacity={opacity}>
      <g stroke={ANIM.border} strokeWidth={3} strokeLinecap="round">
        <line x1={CORR.x} y1={CORR.y} x2={WALL_END} y2={CORR.y} />
        <line x1={CORR.x} y1={CORR.y + CORR.h} x2={WALL_END} y2={CORR.y + CORR.h} />
        <line x1={CORR.x} y1={CORR.y} x2={CORR.x} y2={CORR.y + CORR.h} />
        <line x1={WALL_END} y1={CORR.y} x2={WALL_END} y2={CORR.y + CORR.h} />
      </g>
      {[DA, DB].map((d, i) => (
        <g key={d}>
          <rect x={d - 18} y={CORR.y - 7} width={36} height={14} rx={3} fill={ANIM.object} stroke={lit[i] > 0 ? ANIM.accent : ANIM.card} strokeWidth={1.5 + 2 * lit[i]} />
          <text x={d} y={CORR.y - 16} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={label}>
            문
          </text>
        </g>
      ))}
    </g>
  )
}

function Robot({ x, y = MID_Y, opacity = 1, ghost = false }: { x: number; y?: number; opacity?: number; ghost?: boolean }) {
  return (
    <g opacity={opacity}>
      <circle cx={x} cy={y} r={11} fill={ghost ? 'none' : ANIM.text} stroke={ghost ? ANIM.text : 'none'} strokeWidth={1.5} strokeDasharray={ghost ? '3 3' : undefined} />
      {!ghost && <circle cx={x + 4} cy={y} r={3.5} fill={ANIM.bg} />}
    </g>
  )
}

function Dot({ x, y, r = 4.5, opacity = 1, color = ANIM.accent }: { x: number; y: number; r?: number; opacity?: number; color?: string }) {
  if (opacity <= 0) return null
  return <circle cx={x} cy={y} r={r} fill={color} opacity={opacity} />
}

/** a hump of belief over the corridor, drawn above it */
const HUMP_BASE = 128
const humpPoints = (c: number, s: number, h: number) =>
  Array.from({ length: 71 }, (_, k) => {
    const x = CORR.x + k * 10
    return `${x} ${HUMP_BASE - h * Math.exp(-0.5 * ((x - c) / s) ** 2)}`
  })
const humpLine = (c: number, s: number, h: number) => `M ${humpPoints(c, s, h).join(' L ')}`
const humpArea = (c: number, s: number, h: number) => `${humpLine(c, s, h)} L ${WALL_END} ${HUMP_BASE} L ${CORR.x} ${HUMP_BASE} Z`

// ---------- chapter 1: two candidates ----------

const CAND_BEATS = 6

function Candidates({ f }: { f: number }) {
  const corr = fade(f, 0, 30)
  const labels = fade(f, 24, 54)
  const robot = beat(f, 1)
  const beams = beat(f, 2)
  const second = beat(f, 3, 40)
  const two = beat(f, 4)
  const both = fade(f, 5 * BEAT, 5 * BEAT + 50)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Corridor opacity={corr} label={labels} lit={[beams, second]} />
        <Robot x={DA} opacity={robot} />
        <text x={DA} y={171} textAnchor="middle" fill={ANIM.accent} fontSize={12} opacity={robot * (1 - beams)}>
          나는 어디?
        </text>
        <g stroke={ANIM.accent} strokeWidth={1.5} strokeLinecap="round" opacity={beams}>
          {[-18, 0, 18].map((dx) => (
            <line key={dx} x1={DA + dx * 0.3} y1={MID_Y - 12} x2={DA + dx} y2={CORR.y + 6} />
          ))}
        </g>
        <g opacity={second}>
          <Robot x={DB} ghost />
          <g stroke={ANIM.accent} strokeWidth={1.5} strokeLinecap="round" opacity={0.7}>
            {[-18, 0, 18].map((dx) => (
              <line key={dx} x1={DB + dx * 0.3} y1={MID_Y - 12} x2={DB + dx} y2={CORR.y + 6} />
            ))}
          </g>
        </g>
        <g opacity={two}>
          <text x={DA} y={252} textAnchor="middle" fill={ANIM.accent} fontSize={16}>
            왼쪽 문 앞?
          </text>
          <text x={DB} y={252} textAnchor="middle" fill={ANIM.accent} fontSize={16}>
            오른쪽 문 앞?
          </text>
        </g>
        <Arrow d={arc(DA + 10, 112, DB - 10, 112, -64)} t={both} color={ANIM.accent} width={1.5} />
        <text x={(DA + DB) / 2} y={78} textAnchor="middle" fill={ANIM.accent} fontSize={16} opacity={both}>
          후보 둘
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '복도 양쪽에 똑같이 생긴 문이 하나씩 있습니다' },
          { from: 1 * BEAT, text: '이 복도에서 로봇을 켰습니다. 자기가 어디 있는지는 모릅니다' },
          { from: 2 * BEAT, text: '센서로 둘러보니 바로 옆에 문이 있습니다' },
          { from: 3 * BEAT, text: '그런데 저쪽 문도 똑같이 생겼습니다' },
          { from: 4 * BEAT, text: '그러니 "왼쪽 문 앞이거나 오른쪽 문 앞" 이라고밖에 말할 수 없습니다' },
          { from: 5 * BEAT, text: '후보가 둘이라는 것을 기억할 방법이 필요합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: the old way, one hump ----------

const HUMP_BEATS = 6

function OneHump({ f }: { f: number }) {
  const first = fade(f, 10, 40)
  const peak1 = beat(f, 1) * (1 - fade(f, 2 * BEAT, 2 * BEAT + 15))
  const ghosts = beat(f, 2, 30)
  const morph = ease(fade(f, 2 * BEAT + 40, 3 * BEAT + 30))
  const peak2 = beat(f, 3, 30)
  const cross = beat(f, 4)
  const verdict = beat(f, 5, 30)
  const c = lerp(DA, (DA + DB) / 2, morph)
  const s = lerp(34, 130, morph)
  const h = lerp(50, 26, morph)
  const mainOpacity = first * (1 - 0.6 * verdict)
  const peakY = HUMP_BASE - h
  const mid = (DA + DB) / 2
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Corridor />
        <Robot x={DA} />
        <g opacity={ghosts}>
          {[DA, DB].map((d) => (
            <path key={d} d={humpLine(d, 24, 50)} fill="none" stroke={verdict > 0 ? ANIM.accent : ANIM.muted} strokeWidth={1.5} strokeDasharray={verdict > 0 ? undefined : '4 4'} />
          ))}
        </g>
        <g opacity={mainOpacity}>
          <path d={humpArea(c, s, h)} fill={ANIM.accent} opacity={0.2} />
          <path d={humpLine(c, s, h)} fill="none" stroke={ANIM.accent} strokeWidth={2.5} />
        </g>
        <g opacity={peak1}>
          <text x={DA} y={54} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            가장 그럴듯한 위치
          </text>
          <Arrow d={line(DA, 62, DA, HUMP_BASE - 50 - 4)} t={peak1} color={ANIM.accent} width={1.5} />
        </g>
        <g opacity={peak2 * (1 - 0.6 * verdict)}>
          <text x={mid} y={peakY - 40} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            가장 높은 곳
          </text>
          <Arrow d={line(mid, peakY - 32, mid, peakY - 4)} t={peak2} color={ANIM.accent} width={1.5} />
        </g>
        <g opacity={cross} stroke={ANIM.object} strokeWidth={4} strokeLinecap="round">
          <line x1={mid - 12} y1={MID_Y - 12} x2={mid + 12} y2={MID_Y + 12} />
          <line x1={mid + 12} y1={MID_Y - 12} x2={mid - 12} y2={MID_Y + 12} />
        </g>
        <text x={mid} y={252} textAnchor="middle" fill={ANIM.object} fontSize={16} opacity={cross}>
          문이 없는 자리
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '앞 강의의 방법은 위치를 산 모양 하나로 기억합니다' },
          { from: 1 * BEAT, text: '산이 높은 곳이 가장 그럴듯한 위치입니다' },
          { from: 2 * BEAT, text: '그런데 후보가 둘입니다. 산 하나로 둘을 덮으면 산이 넓게 퍼집니다' },
          { from: 3 * BEAT, text: '산은 두 문의 한가운데에서 가장 높아집니다' },
          { from: 4 * BEAT, text: '그런데 한가운데에는 문이 없습니다. 로봇이 있을 수 없는 자리입니다' },
          { from: 5 * BEAT, text: '산 하나로는 후보 둘을 함께 적을 수 없습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: dots as candidates ----------

const N0 = 40
const S0 = Array.from({ length: N0 }, (_, i) => ({ x: 56 + i * 17.4 + (rnd(i) - 0.5) * 8, y: 160 + rnd(i + 50) * 50 }))
const doorDist = (x: number) => Math.min(Math.abs(x - DA), Math.abs(x - DB))
const weight = (x: number) => Math.exp(-(doorDist(x) ** 2) / (2 * 38 ** 2))
const SINGLE = 22
const byWeight = (door: number) =>
  S0.map((p, i) => ({ i, w: weight(p.x) }))
    .filter(({ i }) => Math.abs(S0[i].x - door) < Math.abs(S0[i].x - (door === DA ? DB : DA)))
    .sort((a, b) => b.w - a.w)
    .slice(0, 4)
    .map(({ i }) => i)
const TOP = { [DA]: byWeight(DA), [DB]: byWeight(DB) }
const TOP_ALL = new Set([...TOP[DA], ...TOP[DB]])
/** after resampling: each new dot is a copy of one heavy dot, ending near the door that dot stood by */
const COPIES = Array.from({ length: N0 }, (_, j) => {
  const door = j % 2 === 0 ? DA : DB
  const src = TOP[door][Math.floor(j / 2) % 4]
  return { door, src, x: door + (rnd(j + 200) - 0.5) * 70, y: 160 + rnd(j + 300) * 50 }
})
const MOVE = 90
const ROBOT_END = DA + MOVE
const EXTRA = Array.from({ length: 16 }, (_, k) => ({ x: ROBOT_END + (rnd(k + 600) - 0.5) * 70, y: 160 + rnd(k + 700) * 50 }))

const DOTS_BEATS = 8

function Dots({ f }: { f: number }) {
  const single = fade(f, 10, 34)
  const label = single * (1 - fade(f, BEAT, BEAT + 20))
  const spread = (i: number) => (i === SINGLE ? Math.max(single, fade(f, BEAT + i * 1.5, BEAT + 20 + i * 1.5)) : fade(f, BEAT + i * 1.5, BEAT + 20 + i * 1.5))
  const weigh = ease(fade(f, 2 * BEAT + 20, 2 * BEAT + 80))
  const beams = beat(f, 2) * (1 - fade(f, 5 * BEAT, 5 * BEAT + 20))
  const res = ease(fade(f, 3 * BEAT + 10, 3 * BEAT + 90))
  const resOn = fade(res, 0, 0.1)
  const labels = beat(f, 4) * (1 - fade(f, 5 * BEAT, 5 * BEAT + 20))
  const move = ease(fade(f, 5 * BEAT + 10, 5 * BEAT + 80))
  const shift = MOVE * move
  const bars = fade(f, 6 * BEAT, 6 * BEAT + 20) * (1 - fade(f, 7 * BEAT, 7 * BEAT + 20))
  const row = (start: number) => ease(fade(f, 6 * BEAT + start, 6 * BEAT + start + 30))
  const gone = fade(f, 7 * BEAT + 10, 7 * BEAT + 70)
  const robotX = DA + shift
  const barX = robotX
  const rowY = [244, 262, 280]
  const barH = 8
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Corridor />
        <Robot x={robotX} />
        <g stroke={ANIM.accent} strokeWidth={1.5} strokeLinecap="round" opacity={beams}>
          {[-18, 0, 18].map((dx) => (
            <line key={dx} x1={DA + dx * 0.3} y1={MID_Y - 12} x2={DA + dx} y2={CORR.y + 6} />
          ))}
        </g>
        {/* the first dots, weighed by how well each fits what the sensor saw */}
        {S0.map((p, i) => {
          const w = weight(p.x)
          const keepOpacity = TOP_ALL.has(i) ? 1 - resOn : 1 - fade(res, 0, 0.5)
          return <Dot key={i} x={p.x} y={p.y} r={lerp(4, 2.6 + 7 * w, weigh)} opacity={spread(i) * lerp(1, 0.3 + 0.7 * w, weigh) * keepOpacity} />
        })}
        {/* the copies: they leave their heavy dot and gather by the doors, then follow the robot */}
        {res > 0 &&
          COPIES.map((c, j) => {
            const src = S0[c.src]
            const x = lerp(src.x, c.x, res) + shift
            const y = lerp(src.y, c.y, res)
            const right = c.door === DB
            const gonePart = right ? 1 - gone : 1
            return <Dot key={j} x={x} y={y} r={lerp(2.6 + 7 * weight(src.x), 4.5, res)} opacity={resOn * gonePart * (right ? 1 - 0.5 * row(70) * (1 - gone) : 1)} />
          })}
        {EXTRA.map((e, k) => (
          <Dot key={k} x={e.x} y={e.y} r={4.5} opacity={gone} />
        ))}
        <g opacity={label}>
          <text x={S0[SINGLE].x} y={S0[SINGLE].y - 18} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            여기 있을지도 몰라
          </text>
        </g>
        <g opacity={labels}>
          <text x={DA} y={252} textAnchor="middle" fill={ANIM.accent} fontSize={16}>
            왼쪽 문 앞
          </text>
          <text x={DB} y={252} textAnchor="middle" fill={ANIM.accent} fontSize={16}>
            오른쪽 문 앞
          </text>
        </g>
        {/* beat 6: how far the end wall is, as the sensor measured it and as each candidate would expect it */}
        <g opacity={bars}>
          {[
            { label: '센서가 잰 거리', x: barX, color: ANIM.text, t: row(0), verdict: '' },
            { label: '왼쪽 후보의 예상', x: barX, color: ANIM.accent, t: row(30), verdict: '맞음' },
            { label: '오른쪽 후보의 예상', x: DB + MOVE, color: ANIM.object, t: row(60), verdict: '어긋남' },
          ].map((r, k) => (
            <g key={r.label}>
              <text x={r.x - 10} y={rowY[k] + barH} textAnchor="end" fill={ANIM.muted} fontSize={13} opacity={r.t}>
                {r.label}
              </text>
              <rect x={r.x} y={rowY[k]} width={(WALL_END - r.x) * r.t} height={barH} rx={4} fill={r.color} opacity={0.85} />
              <text x={WALL_END + 8} y={rowY[k] + barH} fill={r.color} fontSize={13} opacity={r.t > 0.95 ? 1 : 0}>
                {r.verdict}
              </text>
            </g>
          ))}
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '후보 하나를 점 하나로 찍어 둡니다' },
          { from: 1 * BEAT, text: '처음에는 어디인지 모르니 복도 전체에 고르게 뿌립니다' },
          { from: 2 * BEAT, text: '문을 본 센서와 맞는 점은 크게, 어긋난 점은 작게 그립니다' },
          { from: 3 * BEAT, text: '작은 점은 지우고, 큰 점은 복사해서 늘립니다' },
          { from: 4 * BEAT, text: '점이 두 문 앞에 모였습니다. 후보 둘이 모두 남았습니다' },
          { from: 5 * BEAT, text: '로봇이 앞으로 가면 점도 같은 만큼 함께 움직입니다' },
          { from: 6 * BEAT, text: '복도 끝 벽까지의 거리를 재니 왼쪽 후보의 예상과만 맞습니다' },
          { from: 7 * BEAT, text: '어긋난 오른쪽 점은 사라지고 후보가 하나로 좁혀졌습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: what real robots add ----------

const POOL = Array.from({ length: 60 }, (_, i) => ({ o: (rnd(i + 400) - 0.5) * 2, y: 160 + rnd(i + 500) * 50 }))
const ROBOT_AT = 480
const BAR = { x: 130, y: 268, w: 560, h: 10 }
const FEW = [120, 330, 620]
const SCATTER = [100, 250, 390, 590, 650, 730]

const TUNE_BEATS = 7

function Tuning({ f }: { f: number }) {
  const walk = ease(fade(f, 10, 90))
  const slip = ease(fade(f, BEAT + 10, BEAT + 60))
  const ghostOp = beat(f, 1)
  const few = beat(f, 2, 30)
  const many = ease(fade(f, 3 * BEAT + 10, 3 * BEAT + 60))
  const adapt = ease(fade(f, 4 * BEAT + 10, 4 * BEAT + 90))
  const jump = ease(fade(f, 5 * BEAT + 10, 5 * BEAT + 50))
  const fresh = beat(f, 6, 40)

  // beats 0, 1: one tight bunch moves 200 → 370 and spreads on the way
  const centre = 200 + 170 * walk
  const walkDots = POOL.slice(0, 30).map((p) => ({ x: centre + p.o * (4 + 41 * walk), y: p.y }))
  const walkOp = 1 - fade(f, 2 * BEAT, 2 * BEAT + 20)
  const robotWalk = 200 + 170 * walk - 30 * slip

  // beat 3: many dots
  const dense = POOL.map((p, i) => ({ x: 56 + i * 11.4 + (rnd(i + 800) - 0.5) * 6, y: p.y }))
  // beat 4: many wide dots shrink to a few tight ones around the robot
  const n = lerp(60, 10, adapt)
  const spreadRange = lerp(240, 40, adapt)
  const adaptDots = POOL.map((p) => ({ x: ROBOT_AT + p.o * spreadRange, y: p.y }))
  const barFill = f < 3 * BEAT ? 30 : f < 4 * BEAT ? lerp(30, BAR.w, many) : lerp(BAR.w, 60, adapt)
  const barOp = fade(f, 2 * BEAT, 2 * BEAT + 20) * (1 - fade(f, 5 * BEAT, 5 * BEAT + 20))

  const robotKidnapX = jump < 0.5 ? ROBOT_AT : 650
  const robotKidnapOp = f < 5 * BEAT ? 1 : Math.abs(jump - 0.5) * 2
  const showWalk = f < 2 * BEAT + 20 ? 1 : 0
  const stageOp = fade(f, 2 * BEAT, 2 * BEAT + 20) * (1 - fade(f, 4 * BEAT, 4 * BEAT + 12))
  const staleOp = 1 - 0.55 * fresh
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Corridor />
        {/* beats 0 and 1 */}
        <g opacity={showWalk * walkOp}>
          {walkDots.map((d, i) => (
            <Dot key={i} x={d.x} y={d.y} />
          ))}
          <Robot x={robotWalk} />
          <g opacity={ghostOp}>
            <Robot x={370} ghost />
            <text x={370 + 14} y={252} fill={ANIM.muted} fontSize={13}>
              바퀴가 센 위치
            </text>
            <text x={robotWalk - 8} y={252} textAnchor="end" fill={ANIM.text} fontSize={13}>
              실제 위치
            </text>
          </g>
        </g>
        {/* beats 2 and 3: too few, too many */}
        <g opacity={f < 4 * BEAT + 12 ? stageOp : 0}>
          {f < 3 * BEAT
            ? FEW.map((x, i) => <Dot key={x} x={x} y={175 + (i % 2) * 20} opacity={few} />)
            : dense.map((d, i) => <Dot key={i} x={d.x} y={d.y} opacity={fade(f, 3 * BEAT + i * 0.8, 3 * BEAT + 14 + i * 0.8)} r={3.6} />)}
          <text x={ROBOT_AT} y={244} textAnchor="middle" fill={ANIM.object} fontSize={13} opacity={few * (1 - fade(f, 3 * BEAT, 3 * BEAT + 10))}>
            근처에 후보가 없음
          </text>
        </g>
        {/* beat 4: many wide dots become a few tight ones */}
        <g opacity={f >= 4 * BEAT && f < 5 * BEAT ? 1 : 0}>
          {adaptDots.map((d, i) => (
            <Dot key={i} x={d.x} y={d.y} r={lerp(3.6, 4.5, adapt)} opacity={Math.max(0, Math.min(1, n - i)) * fade(f, 4 * BEAT, 4 * BEAT + 12)} />
          ))}
        </g>
        {f >= 2 * BEAT && f < 5 * BEAT && <Robot x={ROBOT_AT} opacity={fade(f, 2 * BEAT, 2 * BEAT + 20)} />}
        {/* the time bar of beats 2 to 4 */}
        <g opacity={barOp}>
          <text x={BAR.x - 10} y={BAR.y + BAR.h} textAnchor="end" fill={ANIM.muted} fontSize={13}>
            계산 시간
          </text>
          <rect x={BAR.x} y={BAR.y} width={BAR.w} height={BAR.h} rx={5} fill={ANIM.border} opacity={0.5} />
          <rect x={BAR.x} y={BAR.y} width={barFill} height={BAR.h} rx={5} fill={ANIM.muted} />
        </g>
        {/* beats 5 and 6: the robot is carried away */}
        <g opacity={f >= 5 * BEAT ? 1 : 0}>
          {adaptDots.map((d, i) => (
            <Dot key={i} x={d.x} y={d.y} r={4.5} opacity={Math.max(0, Math.min(1, 10 - i)) * staleOp} color={fresh > 0 ? ANIM.muted : ANIM.accent} />
          ))}
          <Robot x={robotKidnapX} opacity={robotKidnapOp} />
          <Arrow d={arc(ROBOT_AT, 140, 650, 140, -50)} t={jump} color={ANIM.accent} width={1.5} />
          <text x={565} y={104} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={jump}>
            들어서 옮김
          </text>
          <text x={ROBOT_AT} y={252} textAnchor="middle" fill={ANIM.muted} fontSize={14} opacity={jump * (1 - fresh)}>
            점은 옛 자리에
          </text>
          {SCATTER.map((x, i) => (
            <Dot key={x} x={x} y={165 + rnd(i + 900) * 40} r={x === 650 ? 7 : 4.5} opacity={fresh} />
          ))}
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '점을 움직일 때는 점마다 오차를 조금씩 섞어 줍니다' },
          { from: 1 * BEAT, text: '바퀴가 미끄러져 덜 가도 실제 위치가 점 무리 안에 있습니다' },
          { from: 2 * BEAT, text: '점이 너무 적으면 맞는 후보를 놓칠 수 있습니다' },
          { from: 3 * BEAT, text: '너무 많으면 계산하는 데 시간이 오래 걸립니다' },
          { from: 4 * BEAT, text: '그래서 위치가 불확실하면 점을 많이, 확실하면 적게 씁니다' },
          { from: 5 * BEAT, text: '누가 로봇을 들어 옮기면 점은 모두 옛 자리에 남습니다' },
          { from: 6 * BEAT, text: '그래서 가끔 아무 자리에나 새 점을 섞어 두는 방법이 있습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: the same thing inside a real robot ----------

const CARD = { x: 310, y: 52, w: 190, h: 226 }
const INPUTS = [
  { label: '지도', y: 56 },
  { label: '센서가 본 것', y: 116 },
  { label: '바퀴가 움직인 양', y: 176 },
  { label: '처음 위치(사람이 짚어 줌)', y: 236 },
]
const CLOUD = Array.from({ length: 34 }, (_, i) => ({ ox: (rnd(i + 1000) - 0.5) * 2, oy: (rnd(i + 1100) - 0.5) * 2 }))

const ROBOT_BEATS = 5

function Amcl({ f }: { f: number }) {
  const card = fade(f, 0, 30)
  const dots = fade(f, 20, 60)
  const name1 = beat(f, 0) * (1 - beat(f, 1))
  const name2 = beat(f, 1)
  const inputs = beat(f, 2, 40)
  const output = beat(f, 3, 40)
  const first = beat(f, 4, 40)
  const tight = ease(fade(f, 3 * BEAT + 10, 3 * BEAT + 90))
  const cx = CARD.x + CARD.w / 2
  const cy = CARD.y + 140
  const range = (k: number) => lerp(k, k * 0.3, tight)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={card}>
          <rect x={CARD.x} y={CARD.y} width={CARD.w} height={CARD.h} rx={12} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={1.5} />
        </g>
        <text x={cx} y={CARD.y + 28} textAnchor="middle" fill={ANIM.accent} fontSize={17} fontWeight={600} opacity={name1}>
          particle filter
        </text>
        <text x={cx} y={CARD.y + 28} textAnchor="middle" fill={ANIM.accent} fontSize={17} fontWeight={600} opacity={name2}>
          Nav2 의 AMCL
        </text>
        {CLOUD.map((p, i) => (
          <Dot key={i} x={cx + p.ox * range(76)} y={cy + p.oy * range(80)} r={4} opacity={dots * fade(f, 20 + i * 1.2, 40 + i * 1.2)} />
        ))}
        <text x={cx} y={CARD.y + CARD.h + 22} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={name1}>
          점 하나 = 후보 하나
        </text>
        {INPUTS.map((c, i) => {
          const t = i < 3 ? inputs : first
          return (
            <g key={c.label}>
              <Chip x={50} y={c.y} w={220} h={40} label={c.label} size={15} opacity={t} />
              <Arrow d={line(274, c.y + 20, CARD.x - 6, Math.min(CARD.y + 150, Math.max(CARD.y + 40, c.y + 20)))} t={t} color={ANIM.muted} width={1.5} />
            </g>
          )
        })}
        <Arrow d={line(CARD.x + CARD.w + 6, 166, 566, 166)} t={output} color={ANIM.accent} />
        <Chip x={570} y={146} w={180} h={40} label="지도 위 로봇 위치" size={15} opacity={output} lit={output} />
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '점으로 위치를 기억하는 이 방법을 particle filter 라고 부릅니다' },
          { from: 1 * BEAT, text: 'Nav2 는 점 수를 알아서 바꾸는 이 방법을 AMCL 이라는 이름으로 씁니다' },
          { from: 2 * BEAT, text: '넣어 주는 것은 지도, 센서가 본 것, 바퀴가 움직인 양입니다' },
          { from: 3 * BEAT, text: '그러면 점이 한곳으로 모이며 지도 위 로봇의 위치가 나옵니다' },
          { from: 4 * BEAT, text: '시작할 때는 사람이 지도에서 대략적인 위치를 짚어 줍니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '두 후보', beats: CAND_BEATS, Scene: Candidates },
  { title: '산 하나로 기억', beats: HUMP_BEATS, Scene: OneHump },
  { title: '점으로 기억', beats: DOTS_BEATS, Scene: Dots },
  { title: '점 다루기', beats: TUNE_BEATS, Scene: Tuning },
  { title: '로봇 AMCL', beats: ROBOT_BEATS, Scene: Amcl },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function ParticleFilterIntro() {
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
  component: ParticleFilterIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
