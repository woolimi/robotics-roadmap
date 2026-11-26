import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole Perceptron lesson told without a single number or formula: a gripper with a touch sensor on each finger →
// a judgement made by giving each sensor an importance, adding what touched and comparing the sum with a bar → fixing
// those values only when an example is judged wrongly → "only one side touched" cannot be cut by one straight line →
// stacking judgements into layers (MLP) and where a robot policy uses it. One beat is one caption; nothing moves that the
// caption does not talk about. The same gripper example runs through every chapter. The captions use the lessons' voice:
// polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

/** the value of `vals[beat]`, moving from the previous beat's value over the first `len` frames of the beat */
const seq = (f: number, vals: number[], len = 30) => {
  const i = Math.min(vals.length - 1, Math.floor(f / BEAT))
  const prev = vals[Math.max(0, i - 1)]
  return prev + (vals[i] - prev) * fade(f, i * BEAT, i * BEAT + len)
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))

/** a sensor lamp: dark when off, filled with the accent when touched */
function Lamp({ x, y, lit, r = 20, label, opacity = 1 }: { x: number; y: number; lit: number; r?: number; label?: string; opacity?: number }) {
  return (
    <g opacity={opacity}>
      <circle cx={x} cy={y} r={r} fill={ANIM.card} stroke={lit > 0.5 ? ANIM.accent : ANIM.border} strokeWidth={1.5} />
      <circle cx={x} cy={y} r={r - 3} fill={ANIM.accent} opacity={lit} />
      {label && (
        <text x={x} y={y + r + 22} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
          {label}
        </text>
      )}
    </g>
  )
}

/** one situation: two lamps and the answer written under them */
function StateCard({ x, y, l, r, answer, opacity }: { x: number; y: number; l: number; r: number; answer: string; opacity: number }) {
  return (
    <g opacity={opacity}>
      <rect x={x} y={y} width={160} height={128} rx={12} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
      <Lamp x={x + 52} y={y + 42} lit={l} r={17} />
      <Lamp x={x + 108} y={y + 42} lit={r} r={17} />
      <Chip x={x + 30} y={y + 80} w={100} h={32} label={answer} size={15} lit={answer === '예' ? 1 : 0} />
    </g>
  )
}

// ---------- chapter 1: two touch sensors ----------

const GX = 270 // gripper left edge
const GY = 90 // gripper top
const IW = 212 // gap between the two fingers
const FW = 24 // finger width
const FH = 130 // finger height
const SENSORS_BEATS = 6

function Sensors({ f }: { f: number }) {
  const gripIn = fade(f, 0, 24)
  const gripOut = 1 - beat(f, 4)
  const cubeIn = fade(f, BEAT, BEAT + 20)
  const s1 = fade(f, BEAT + 20, BEAT + 70) // slides to the left finger
  const s2 = fade(f, 2 * BEAT + 10, 2 * BEAT + 50) // grows to fill the gap
  const s3 = fade(f, 3 * BEAT + 10, 3 * BEAT + 55) // shrinks and leans on the right finger
  const off = 31 + (0 - 31) * s1 + 62 * s3
  const cw = 150 + 62 * s2 - 62 * s3
  const litL = clamp01(1 - off / 4) * cubeIn
  const litR = clamp01(1 - (IW - (off + cw)) / 4) * cubeIn
  const cubeX = GX + FW + off
  const cubeY = GY + FH - 52
  const cards = beat(f, 4, 30)
  const examples = [
    { l: 0, r: 0, answer: '아니오' },
    { l: 1, r: 0, answer: '아니오' },
    { l: 0, r: 1, answer: '아니오' },
    { l: 1, r: 1, answer: '예' },
  ]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={gripIn * gripOut}>
          <rect x={GX} y={GY - 16} width={2 * FW + IW} height={18} rx={6} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          <rect x={GX} y={GY} width={FW} height={FH} rx={6} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          <rect x={GX + FW + IW} y={GY} width={FW} height={FH} rx={6} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          <g opacity={cubeIn}>
            <rect
              x={cubeX}
              y={cubeY}
              width={cw}
              height={52}
              rx={4}
              fill={ANIM.object}
              opacity={0.9}
              transform={`rotate(${-9 * s3} ${cubeX + cw / 2} ${cubeY + 26})`}
            />
          </g>
          <Lamp x={GX + FW / 2} y={GY + FH - 28} lit={litL} r={8} />
          <Lamp x={GX + FW + IW + FW / 2} y={GY + FH - 28} lit={litR} r={8} />
          <text x={GX + FW / 2} y={GY + FH + 28} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            왼쪽 센서
          </text>
          <text x={GX + FW + IW + FW / 2} y={GY + FH + 28} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            오른쪽 센서
          </text>
        </g>
        <g opacity={cards}>
          <text x={W / 2} y={80} textAnchor="middle" fill={ANIM.accent} fontSize={17}>
            둘 다 닿았나?
          </text>
        </g>
        {examples.map((e, i) => (
          <StateCard key={i} x={45 + i * 180} y={110} l={e.l} r={e.r} answer={e.answer} opacity={fade(f, 4 * BEAT + 10 + i * 12, 4 * BEAT + 40 + i * 12)} />
        ))}
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇 집게의 두 손가락 끝에 접촉 센서가 하나씩 있습니다' },
          { from: 1 * BEAT, text: '물체에 닿으면 센서에 불이 켜지고, 닿지 않으면 꺼져 있습니다' },
          { from: 2 * BEAT, text: '두 센서가 모두 켜지면 물체를 잡은 것입니다' },
          { from: 3 * BEAT, text: '한쪽만 켜지면 물체가 비스듬히 걸쳐 있는 것입니다' },
          { from: 4 * BEAT, text: '이 판단을 일일이 적는 대신 예시를 보여 줍니다' },
          { from: 5 * BEAT, text: '기계가 예시에서 규칙을 찾게 하려고 합니다' },
        ]}
      />
    </>
  )
}

// ---------- the judging board shared by chapters 2 and 3 ----------

const BAR = { x: 400, top: 70, w: 44, h: 190 }
const LAMP_L = { x: 100, y: 110 }
const LAMP_R = { x: 100, y: 220 }
const RESULT = { x: 590, y: 120, w: 150, h: 60 }

type BoardProps = {
  litL: number
  litR: number
  wL: number
  wR: number
  thr: number
  showWeights?: number
  showThr?: number
  showResult?: number
  emph?: number
  answer?: 0 | 1 | null
  showTag?: number
  showVerdict?: number
}

/** each sensor's importance (arrow width), the sum of what touched (the bar) and the bar line it must pass */
function Board({ litL, litR, wL, wR, thr, showWeights = 1, showThr = 1, showResult = 1, emph = 0, answer = null, showTag = 0, showVerdict = 0 }: BoardProps) {
  const sum = litL * wL + litR * wR
  const pass = sum > thr
  const fillH = sum * BAR.h
  const lineY = BAR.top + BAR.h - thr * BAR.h
  const colorL = litL > 0.5 || emph > 0.5 ? ANIM.accent : ANIM.muted
  const colorR = litR > 0.5 || emph > 0.5 ? ANIM.accent : ANIM.muted
  const right = answer === null ? false : (pass ? 1 : 0) === answer
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
      <Lamp x={LAMP_L.x} y={LAMP_L.y} lit={litL} label="왼쪽 센서" />
      <Lamp x={LAMP_R.x} y={LAMP_R.y} lit={litR} label="오른쪽 센서" />
      <g opacity={showWeights}>
        <Arrow d={line(LAMP_L.x + 26, LAMP_L.y, BAR.x - 8, BAR.top + BAR.h * 0.45)} t={showWeights} color={colorL} width={1.5 + wL * 10} head={false} />
        <Arrow d={line(LAMP_R.x + 26, LAMP_R.y, BAR.x - 8, BAR.top + BAR.h * 0.65)} t={showWeights} color={colorR} width={1.5 + wR * 10} head={false} />
        <text x={230} y={104} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
          중요도
        </text>
      </g>
      <rect x={BAR.x} y={BAR.top} width={BAR.w} height={BAR.h} rx={6} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
      <rect x={BAR.x + 2} y={BAR.top + BAR.h - fillH} width={BAR.w - 4} height={Math.max(0, fillH - 2)} rx={4} fill={ANIM.accent} opacity={0.75} />
      <text x={BAR.x + BAR.w / 2} y={BAR.top + BAR.h + 24} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
        더한 값
      </text>
      <g opacity={showThr}>
        <line x1={BAR.x - 12} y1={lineY} x2={BAR.x + BAR.w + 12} y2={lineY} stroke={emph > 0.5 ? ANIM.accent : ANIM.object} strokeWidth={3} strokeLinecap="round" />
        <text x={BAR.x + BAR.w + 20} y={lineY + 5} fill={emph > 0.5 ? ANIM.accent : ANIM.object} fontSize={14}>
          기준선
        </text>
      </g>
      <g opacity={showResult}>
        <Arrow d={line(BAR.x + BAR.w + 70, 150, RESULT.x - 8, 150)} t={showResult} color={ANIM.muted} width={1.5} />
        <Chip x={RESULT.x} y={RESULT.y} w={RESULT.w} h={RESULT.h} label={pass ? '잡았다' : '아니다'} size={22} lit={pass ? 1 : 0} />
      </g>
      <g opacity={showTag}>
        <text x={RESULT.x + RESULT.w / 2} y={RESULT.y + RESULT.h + 34} textAnchor="middle" fill={ANIM.text} fontSize={15}>
          정답: {answer === 1 ? '잡았다' : '아니다'}
        </text>
        <text
          x={RESULT.x + RESULT.w / 2}
          y={RESULT.y + RESULT.h + 62}
          textAnchor="middle"
          fill={right ? ANIM.accent : ANIM.object}
          fontSize={17}
          fontWeight={600}
          opacity={showVerdict}
        >
          {right ? '맞음' : '틀림'}
        </text>
      </g>
    </svg>
  )
}

// ---------- chapter 2: the judgement ----------

const JUDGE_BEATS = 6

function Judge({ f }: { f: number }) {
  const litL = seq(f, [0, 1, 1, 1, 1, 1])
  const litR = seq(f, [0, 0, 0, 1, 0, 0])
  const thr = seq(f, [0.75, 0.75, 0.75, 0.75, 0.4, 0.4])
  return (
    <>
      <Board
        litL={litL}
        litR={litR}
        wL={0.5}
        wR={0.5}
        thr={thr}
        showWeights={fade(f, 0, 40)}
        showThr={beat(f, 2, 30)}
        showResult={beat(f, 2, 30)}
        emph={beat(f, 5, 30)}
      />
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '센서마다 중요도를 정해 둡니다. 선이 굵을수록 중요합니다' },
          { from: 1 * BEAT, text: '닿은 센서의 중요도를 더합니다' },
          { from: 2 * BEAT, text: '더한 값이 기준선을 넘으면 "잡았다", 못 넘으면 "아니다" 입니다' },
          { from: 3 * BEAT, text: '둘 다 닿으면 더한 값이 기준선을 넘어 "잡았다" 가 됩니다' },
          { from: 4 * BEAT, text: '기준선을 낮추면 한쪽만 닿아도 "잡았다" 가 되어 버립니다' },
          { from: 5 * BEAT, text: '중요도와 기준선, 이 값들이 규칙을 정합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: fixing the rule where it is wrong ----------

const FIX_BEATS = 7
// the four situations in the order the cycle shows them: nothing, left only, right only, both
const CYCLE = [
  { l: 0, r: 0, a: 0 },
  { l: 1, r: 0, a: 0 },
  { l: 0, r: 1, a: 0 },
  { l: 1, r: 1, a: 1 },
] as const

function Fix({ f }: { f: number }) {
  const cycling = f >= 6 * BEAT
  const c = CYCLE[cycling ? Math.floor((f - 6 * BEAT) / 30) % 4 : 0]
  const litL = cycling ? c.l : seq(f, [0, 1, 1, 1, 1, 1], 20)
  const litR = cycling ? c.r : seq(f, [0, 1, 1, 1, 0, 0], 20)
  const wL = seq(f, [0.2, 0.2, 0.2, 0.4, 0.4, 0.25, 0.25], 50)
  const wR = seq(f, [0.2, 0.2, 0.2, 0.4, 0.4, 0.4, 0.4], 50)
  const thr = seq(f, [0.5, 0.5, 0.5, 0.3, 0.3, 0.45, 0.45], 50)
  const answer: 0 | 1 | null = f < BEAT ? null : cycling ? c.a : f < 4 * BEAT ? 1 : 0
  return (
    <>
      <Board
        litL={litL}
        litR={litR}
        wL={wL}
        wR={wR}
        thr={thr}
        showResult={beat(f, 1, 20)}
        answer={answer}
        showTag={beat(f, 1, 20)}
        showVerdict={fade(f, 2 * BEAT, 2 * BEAT + 20)}
      />
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '처음에는 아무렇게나 정한 규칙으로 시작합니다' },
          { from: 0 * BEAT + 60, text: '중요도는 약하고 기준선은 높습니다' },
          { from: 1 * BEAT, text: '예시를 하나 넣어 봅니다. 둘 다 닿았으니 정답은 "잡았다" 입니다' },
          { from: 2 * BEAT, text: '규칙은 "아니다" 라고 답했으니 틀렸습니다. 이럴 때 규칙을 고칩니다' },
          { from: 3 * BEAT, text: '닿았던 센서의 중요도를 키우고 기준선을 낮추면 같은 예시를 맞힙니다' },
          { from: 4 * BEAT, text: '다음은 한쪽만 닿은 예시입니다' },
          { from: 4 * BEAT + 60, text: '정답은 "아니다" 인데 규칙은 "잡았다" 라고 합니다' },
          { from: 5 * BEAT, text: '이번에는 반대로, 닿은 센서의 중요도를 줄이고 기준선을 올립니다' },
          { from: 6 * BEAT, text: '예시를 돌려 가며 틀린 것만 고치면 모든 예시를 맞히는 규칙이 나옵니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: "only one side touched" ----------

const PLANE = { x: 250, y: 52, size: 200 }
const px = (l: number) => PLANE.x + PLANE.size * (l ? 0.85 : 0.15)
const py = (r: number) => PLANE.y + PLANE.size * (r ? 0.15 : 0.85)
const POINTS = [
  { l: 0, r: 0, yes: false },
  { l: 1, r: 0, yes: true },
  { l: 0, r: 1, yes: true },
  { l: 1, r: 1, yes: false },
]
const cell = (u: number, v: number) => [PLANE.x + u * PLANE.size, PLANE.y + (1 - v) * PLANE.size] as const
// three straight lines a judgement could draw, with the side each one calls "yes"
const CUTS = [
  { a: cell(0.5, 0), b: cell(0, 0.5), poly: [cell(0.5, 0), cell(1, 0), cell(1, 1), cell(0, 1), cell(0, 0.5)], yes: (l: number, r: number) => l + r > 0.5 },
  { a: cell(0.5, 1), b: cell(1, 0.5), poly: [cell(0.5, 1), cell(1, 1), cell(1, 0.5)], yes: (l: number, r: number) => l + r > 1.5 },
  { a: cell(0.5, 0), b: cell(0.5, 1), poly: [cell(0.5, 0), cell(1, 0), cell(1, 1), cell(0.5, 1)], yes: (l: number) => l > 0.5 },
]
const pts = (poly: readonly (readonly [number, number])[]) => poly.map((p) => p.join(',')).join(' ')

function OneSide({ f }: { f: number }) {
  const cardsOut = 1 - beat(f, 1, 24)
  const planeIn = beat(f, 1, 30)
  const pulse = beat(f, 2, 30)
  const cutIdx = f < 4 * BEAT ? 0 : (1 + Math.floor((f - 4 * BEAT) / 40)) % 3
  const cutT = f < 4 * BEAT ? fade(f, 3 * BEAT + 20, 3 * BEAT + 60) : fade((f - 4 * BEAT) % 40, 0, 15)
  const cutOn = f < 5 * BEAT ? 1 : 0
  const cut = CUTS[cutIdx]
  const rings = fade(f, 4 * BEAT, 4 * BEAT + 20) * (f < 5 * BEAT ? 1 : 0)
  const cross = beat(f, 5, 50)
  const cards = [
    { l: 0, r: 0, answer: '아니오' },
    { l: 1, r: 0, answer: '예' },
    { l: 0, r: 1, answer: '예' },
    { l: 1, r: 1, answer: '아니오' },
  ]
  const ctr = cell(0.5, 0.5)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <text x={W / 2} y={80} textAnchor="middle" fill={ANIM.accent} fontSize={17} opacity={cardsOut}>
          한쪽만 닿았나?
        </text>
        {cards.map((e, i) => (
          <StateCard key={i} x={45 + i * 180} y={110} l={e.l} r={e.r} answer={e.answer} opacity={fade(f, 8 + i * 12, 34 + i * 12) * cardsOut} />
        ))}
        <g opacity={planeIn}>
          <rect x={PLANE.x} y={PLANE.y} width={PLANE.size} height={PLANE.size} rx={8} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          <text x={PLANE.x + PLANE.size / 2} y={PLANE.y + PLANE.size + 24} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            왼쪽 센서 닿음 →
          </text>
          <text x={PLANE.x - 14} y={PLANE.y + PLANE.size / 2} textAnchor="middle" fill={ANIM.muted} fontSize={14} transform={`rotate(-90 ${PLANE.x - 14} ${PLANE.y + PLANE.size / 2})`}>
            오른쪽 센서 닿음 →
          </text>
          <g opacity={cutOn}>
            <polygon points={pts(cut.poly)} fill={ANIM.accent} opacity={0.12 * cutT} />
            <Arrow d={line(cut.a[0], cut.a[1], cut.b[0], cut.b[1])} t={cutT} color={ANIM.accent} width={3} head={false} />
          </g>
          <g opacity={cross}>
            <Arrow d={line(px(1), py(0), px(0), py(1))} t={cross} color={ANIM.object} width={2.5} head={false} />
            <Arrow d={line(px(0), py(0), px(1), py(1))} t={cross} color={ANIM.muted} width={2.5} head={false} />
            <circle cx={ctr[0]} cy={ctr[1]} r={5} fill={ANIM.accent} />
          </g>
          {POINTS.map((p, i) => {
            const wrong = cut.yes(p.l, p.r) !== p.yes
            const lit = i === 1 || i === 2 ? pulse : 0
            return (
              <g key={i}>
                <circle cx={px(p.l)} cy={py(p.r)} r={16} fill={p.yes ? ANIM.object : ANIM.card} stroke={p.yes ? ANIM.object : ANIM.muted} strokeWidth={1.5 + lit * 2} opacity={p.yes ? 0.9 : 1} />
                {wrong && <circle cx={px(p.l)} cy={py(p.r)} r={23} fill="none" stroke={ANIM.text} strokeWidth={2} strokeDasharray="4 4" opacity={rings * cutT} />}
              </g>
            )
          })}
        </g>
        <g opacity={planeIn}>
          <circle cx={540} cy={120} r={9} fill={ANIM.object} opacity={0.9} />
          <text x={560} y={125} fill={ANIM.text} fontSize={15}>
            한쪽만 닿음 (예)
          </text>
          <circle cx={540} cy={156} r={9} fill={ANIM.card} stroke={ANIM.muted} strokeWidth={1.5} />
          <text x={560} y={161} fill={ANIM.text} fontSize={15}>
            그 밖 (아니오)
          </text>
          <g opacity={rings}>
            <circle cx={540} cy={192} r={11} fill="none" stroke={ANIM.text} strokeWidth={2} strokeDasharray="4 4" />
            <text x={560} y={197} fill={ANIM.text} fontSize={15}>
              선이 틀리게 가른 점
            </text>
          </g>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '이번에는 "한쪽만 닿았나" 를 맞혀 보겠습니다' },
          { from: 1 * BEAT, text: '센서 상태를 점으로 찍으면, 네 점이 네모의 네 꼭짓점에 놓입니다' },
          { from: 2 * BEAT, text: '"한쪽만" 인 두 점은 서로 반대쪽 꼭짓점에 있습니다' },
          { from: 3 * BEAT, text: '지금까지의 판단은 곧은 선을 긋고 한쪽을 "예" 로 삼는 일입니다' },
          { from: 4 * BEAT, text: '선을 어떻게 그어도 틀리게 가르는 점이 남습니다' },
          { from: 5 * BEAT, text: '반대쪽 꼭짓점의 두 점을 한편으로 묶는 곧은 선은 없기 때문입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: stacking judgements ----------

const LAYER_BEATS = 7
const A = { x: 250, y: 84, w: 150, h: 52 }
const B = { x: 250, y: 204, w: 150, h: 52 }
const C = { x: 480, y: 144, w: 130, h: 52 }
const OUT = { x: 676, y: 144, w: 100, h: 52 }

function Layers({ f }: { f: number }) {
  const mid = beat(f, 0, 30)
  const aLab = beat(f, 1, 24)
  const bLab = beat(f, 2, 24)
  const fin = beat(f, 3, 40)
  const names = beat(f, 4, 30)
  const structure = 1 - beat(f, 5, 20)
  const curves = within(f, 5 * BEAT, 6 * BEAT, 20)
  const robot = beat(f, 6, 30)
  const lampY = [LAMP_L.y, LAMP_R.y]
  const from = (i: number) => ({ x: 128, y: lampY[i] })
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={structure}>
          <Lamp x={90} y={LAMP_L.y} lit={0} label="왼쪽 센서" />
          <Lamp x={90} y={LAMP_R.y} lit={0} label="오른쪽 센서" />
          <g opacity={mid}>
            {[A, B].map((t, ti) =>
              [0, 1].map((i) => (
                <Arrow key={`${ti}${i}`} d={line(from(i).x - 12, from(i).y, t.x - 8, t.y + t.h / 2)} t={mid} color={ANIM.muted} width={1.5} />
              )),
            )}
            <Chip x={A.x} y={A.y} w={A.w} h={A.h} label={aLab > 0 ? '하나라도 닿았나?' : ''} size={15} />
            <Chip x={B.x} y={B.y} w={B.w} h={B.h} label={bLab > 0 ? '둘 다는 아닌가?' : ''} size={15} />
          </g>
          <g opacity={fin}>
            <Arrow d={line(A.x + A.w + 6, A.y + A.h / 2, C.x - 8, C.y + 14)} t={fin} color={ANIM.accent} width={1.5} />
            <Arrow d={line(B.x + B.w + 6, B.y + B.h / 2, C.x - 8, C.y + C.h - 14)} t={fin} color={ANIM.accent} width={1.5} />
            <Chip x={C.x} y={C.y} w={C.w} h={C.h} label="둘 다 예?" size={16} lit={fin} />
            <Arrow d={line(C.x + C.w + 6, C.y + C.h / 2, OUT.x - 8, OUT.y + OUT.h / 2)} t={fin} color={ANIM.accent} width={1.5} />
            <Chip x={OUT.x} y={OUT.y} w={OUT.w} h={OUT.h} label="한쪽만" size={16} lit={fin} />
          </g>
          <g opacity={names}>
            {[A, B, C].map((t, i) => (
              <text key={i} x={t.x + t.w / 2} y={t.y + t.h + 22} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
                perceptron
              </text>
            ))}
            <rect x={A.x - 16} y={A.y - 26} width={C.x + C.w - A.x + 32} height={B.y + B.h - A.y + 80} rx={14} fill="none" stroke={ANIM.accent} strokeWidth={1.5} strokeDasharray="6 6" />
            <text x={A.x - 6} y={A.y - 8} fill={ANIM.accent} fontSize={16} fontWeight={600}>
              MLP
            </text>
          </g>
        </g>
        <g opacity={curves}>
          <text x={220} y={96} textAnchor="middle" fill={ANIM.muted} fontSize={15}>
            딱 끊기는 판단
          </text>
          <text x={580} y={96} textAnchor="middle" fill={ANIM.muted} fontSize={15}>
            매끄러운 판단
          </text>
          <polyline points="120,240 220,240 220,130 320,130" fill="none" stroke={ANIM.object} strokeWidth={3} strokeLinejoin="round" />
          <path d="M 480 240 C 560 240, 540 130, 680 130" fill="none" stroke={ANIM.accent} strokeWidth={3} />
          <line x1={120} y1={250} x2={320} y2={250} stroke={ANIM.border} strokeWidth={1.5} />
          <line x1={480} y1={250} x2={680} y2={250} stroke={ANIM.border} strokeWidth={1.5} />
        </g>
        <g opacity={robot}>
          <Chip x={40} y={118} w={120} h={70} label="몸 상태" size={17} />
          {[
            { x: 210, h: 150 },
            { x: 330, h: 110 },
            { x: 450, h: 70 },
          ].map((l, i) => (
            <g key={i}>
              <rect x={l.x} y={153 - l.h / 2} width={80} height={l.h} rx={10} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
              <text x={l.x + 40} y={158} textAnchor="middle" fill={ANIM.text} fontSize={16}>
                층
              </text>
            </g>
          ))}
          <Chip x={600} y={118} w={160} h={70} label="관절 목표 각도" size={16} lit={robot} />
          <Arrow d={line(164, 153, 206, 153)} t={robot} color={ANIM.muted} width={1.5} />
          <Arrow d={line(294, 153, 326, 153)} t={robot} color={ANIM.muted} width={1.5} />
          <Arrow d={line(414, 153, 446, 153)} t={robot} color={ANIM.muted} width={1.5} />
          <Arrow d={line(534, 153, 596, 153)} t={robot} color={ANIM.muted} width={1.5} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '판단 하나로 안 되면, 판단을 두 개 나란히 놓고 같은 센서를 보게 합니다' },
          { from: 1 * BEAT, text: '첫째 판단은 "하나라도 닿았나" 를 묻습니다' },
          { from: 2 * BEAT, text: '둘째 판단은 "둘 다 닿은 것은 아닌가" 를 묻습니다' },
          { from: 3 * BEAT, text: '셋째 판단이 두 답을 모읍니다' },
          { from: 3 * BEAT + 60, text: '둘 다 "예" 일 때만 "한쪽만 닿음" 이라고 답합니다' },
          { from: 4 * BEAT, text: '판단 하나는 perceptron 입니다' },
          { from: 4 * BEAT + 60, text: '이것을 층으로 쌓은 것이 MLP 입니다' },
          { from: 5 * BEAT, text: '딱 끊기는 판단을 매끄럽게 바꾸면, 모든 층의 값을 고쳐 갈 수 있습니다' },
          { from: 6 * BEAT, text: '보행 로봇의 policy 도 이런 층으로 몸 상태를 관절 목표 각도로 바꿉니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '센서 두 개', beats: SENSORS_BEATS, Scene: Sensors },
  { title: '판단의 계산', beats: JUDGE_BEATS, Scene: Judge },
  { title: '오류 기반 수정', beats: FIX_BEATS, Scene: Fix },
  { title: '한쪽만 닿은 경우', beats: 6, Scene: OneSide },
  { title: '층 쌓기와 MLP', beats: LAYER_BEATS, Scene: Layers },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function PerceptronIntro() {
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
  component: PerceptronIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
