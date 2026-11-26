import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole World Model lesson told without a number or a formula, on the lesson's rail robot (a robot on a row of
// eight cells that must reach the charger): trying things for real is slow → a model in the head that turns a photo into
// a short summary and predicts the next one when told an action → imagining a few action candidates and picking the best
// (planning) → the model is a little wrong, errors pile up, so move one step, look again, plan again (MPC) → practising
// inside the model and acting from what was learned (Dreamer) → video models that draw the next scene, and the
// prediction-only alternative. One beat is one caption; nothing moves that the caption does not talk about. The captions
// use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds
const CHARGER = 4

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

/** x of the middle of cell `c` (may be fractional) on a rail starting at `x` */
const cellX = (x: number, cell: number, c: number) => x + c * cell + cell / 2

function Rail({ x, y, cell, h, opacity = 1 }: { x: number; y: number; cell: number; h: number; opacity?: number }) {
  return (
    <g opacity={opacity}>
      {Array.from({ length: 8 }, (_, c) => (
        <g key={c}>
          <rect x={x + c * cell + 1} y={y} width={cell - 2} height={h} rx={4} fill={ANIM.card} stroke={ANIM.border} />
          {c === CHARGER && <rect x={cellX(x, cell, c) - cell * 0.2} y={y + h * 0.25} width={cell * 0.4} height={h * 0.5} rx={3} fill={ANIM.object} />}
        </g>
      ))}
    </g>
  )
}

function Bot({ cx, cy, r = 14, ghost = false, color = ANIM.accent, opacity = 1 }: { cx: number; cy: number; r?: number; ghost?: boolean; color?: string; opacity?: number }) {
  return (
    <circle cx={cx} cy={cy} r={r} fill={ghost ? 'none' : color} stroke={color} strokeWidth={2} strokeDasharray={ghost ? '4 3' : undefined} opacity={opacity} />
  )
}

// ---------- chapter 1: trying for real ----------

const R1 = { x: 80, y: 176, cell: 80, h: 48 }
const TRY_BEATS = 5

function Try({ f }: { f: number }) {
  const pos = 1 - fade(f, 1 * BEAT + 10, 1 * BEAT + 60) + fade(f, 2 * BEAT + 10, 2 * BEAT + 60)
  const cy = R1.y + R1.h / 2
  const cx = (c: number) => cellX(R1.x, R1.cell, c)
  const back = fade(f, 2 * BEAT + 20, 2 * BEAT + 70)
  const more = fade(f, 3 * BEAT + 10, 3 * BEAT + 60)
  const time = fade(f, 3 * BEAT + 10, 4 * BEAT - 10)
  const thought = beat(f, 4, 40)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Rail x={R1.x} y={R1.y} cell={R1.cell} h={R1.h} opacity={fade(f, 0, 20)} />
        <text x={cx(CHARGER)} y={R1.y + R1.h + 24} textAnchor="middle" fill={ANIM.object} fontSize={14} opacity={fade(f, 20, 40)}>
          충전기
        </text>
        <Bot cx={R1.x + pos * R1.cell + R1.cell / 2} cy={cy} opacity={fade(f, 10, 30)} />
        <g opacity={1 - thought}>
          <Arrow d={arc(cx(0), R1.y - 6, cx(1), R1.y - 6, -30)} t={back} color={ANIM.muted} width={2} />
          <text x={(cx(0) + cx(1)) / 2} y={R1.y - 34} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={back}>
            되돌리기
          </text>
          <g opacity={more * 0.8}>
            <Arrow d={arc(cx(1), R1.y - 6, cx(3), R1.y - 6, -50)} t={more} color={ANIM.muted} width={1.5} />
            <Arrow d={arc(cx(3), R1.y - 6, cx(2), R1.y - 6, -22)} t={more} color={ANIM.muted} width={1.5} />
            <Arrow d={arc(cx(2), R1.y - 6, cx(6), R1.y - 6, -64)} t={more} color={ANIM.muted} width={1.5} />
          </g>
          <text x={R1.x} y={70} fill={ANIM.muted} fontSize={14} opacity={time}>
            걸린 시간
          </text>
          <rect x={R1.x} y={80} width={640} height={10} rx={5} fill={ANIM.border} opacity={time > 0 ? 1 : 0} />
          <rect x={R1.x} y={80} width={640 * time} height={10} rx={5} fill={ANIM.object} />
        </g>
        <g opacity={thought}>
          <Chip x={240} y={76} w={320} h={50} label="머릿속에서 먼저 해 본다면?" size={19} lit={1} />
          <Arrow d={line(cx(1), 132, cx(1), R1.y - 8)} t={thought} color={ANIM.accent} width={2} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇이 레일 위를 움직여 충전기까지 가야 합니다' },
          { from: 1 * BEAT, text: '어느 쪽이 좋은지 모르니 일단 한쪽으로 움직여 봅니다' },
          { from: 2 * BEAT, text: '틀렸다면 처음 자리로 되돌려 놓고 다시 해야 합니다' },
          { from: 3 * BEAT, text: '이것을 수없이 되풀이하니 시간이 아주 많이 듭니다' },
          { from: 4 * BEAT, text: '실제로 움직이기 전에 머릿속에서 먼저 해 볼 수 있다면 어떨까요?' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: the model in the head ----------

const track = (x0: number, w: number, c: number) => x0 + ((c + 0.5) / 8) * w

function Summary({ x0, w, y, c, opacity = 1 }: { x0: number; w: number; y: number; c: number; opacity?: number }) {
  return (
    <g opacity={opacity}>
      <rect x={x0} y={y - 4} width={w} height={8} rx={4} fill={ANIM.border} />
      <circle cx={track(x0, w, c)} cy={y} r={8} fill={ANIM.accent} />
    </g>
  )
}

const MODEL_BEATS = 5

function Model({ f }: { f: number }) {
  const photo = beat(f, 0, 30)
  const toSummary = beat(f, 1, 40)
  const model = beat(f, 2, 40)
  const reward = beat(f, 3, 50)
  const name = beat(f, 4, 40)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={photo}>
          <text x={50} y={102} fill={ANIM.muted} fontSize={14}>
            카메라 사진
          </text>
          <Rail x={50} y={112} cell={24} h={36} />
          <Bot cx={cellX(50, 24, 1)} cy={130} r={8} />
        </g>
        <Arrow d={line(250, 130, 290, 130)} t={toSummary} color={ANIM.muted} width={1.5} />
        <g opacity={toSummary}>
          <text x={300} y={102} fill={ANIM.muted} fontSize={14}>
            요약
          </text>
          <Summary x0={300} w={140} y={130} c={1} />
        </g>
        <Arrow d={line(446, 130, 476, 130)} t={model} color={ANIM.muted} width={1.5} />
        <g opacity={model}>
          <Chip x={480} y={107} w={100} h={46} label="모형" size={19} lit={0.5} />
          <Chip x={460} y={214} w={140} h={40} label="오른쪽 한 칸" size={15} />
        </g>
        <Arrow d={line(530, 212, 530, 158)} t={model} color={ANIM.accent} width={1.5} />
        <Arrow d={line(584, 130, 622, 130)} t={model} color={ANIM.muted} width={1.5} />
        <g opacity={model}>
          <text x={630} y={102} fill={ANIM.muted} fontSize={14}>
            다음 요약
          </text>
          <Summary x0={630} w={120} y={130} c={2} />
        </g>
        <g opacity={reward}>
          <text x={630} y={192} fill={ANIM.muted} fontSize={13}>
            충전기에 가까운 정도
          </text>
          <rect x={630} y={202} width={120} height={10} rx={5} fill={ANIM.border} />
          <rect x={630} y={202} width={120 * 0.55 * reward} height={10} rx={5} fill={ANIM.accent} />
        </g>
        <g opacity={name}>
          <rect x={36} y={70} width={728} height={204} rx={14} fill="none" stroke={ANIM.accent} strokeWidth={1.5} strokeDasharray="6 5" />
          <text x={400} y={62} textAnchor="middle" fill={ANIM.accent} fontSize={16} fontWeight={600}>
            world model
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇이 보는 것은 카메라 사진입니다. 사진에 로봇의 자리가 찍혀 있습니다' },
          { from: 1 * BEAT, text: '사진을 요약으로 줄입니다. 이 예에서는 로봇의 자리만 남깁니다' },
          { from: 2 * BEAT, text: '이 모형은 요약과 행동을 넣으면 다음 요약을 내놓습니다' },
          { from: 2 * BEAT + 60, text: '움직여 본 기록으로 배웁니다' },
          { from: 3 * BEAT, text: '다음 자리가 충전기에 얼마나 가까운지도 함께 내놓습니다' },
          { from: 4 * BEAT, text: '행동의 결과를 미리 내다보는 이 모형을 world model 이라고 부릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: comparing in imagination ----------

const R3 = { x: 100, cell: 64, h: 40 }
const ROWS = [
  { label: 'A', y: 70, to: 4, score: 1 },
  { label: 'B', y: 140, to: 3, score: 0.6 },
  { label: 'C', y: 210, to: 1, score: 0.25 },
]
const PLAN_BEATS = 5

function Plan({ f }: { f: number }) {
  const rows = beat(f, 0, 40)
  const go = beat(f, 1, 70)
  const score = beat(f, 2, 60)
  const pick = beat(f, 3, 40)
  const name = beat(f, 4, 40)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <text x={640} y={58} fill={ANIM.muted} fontSize={13} opacity={score}>
          점수
        </text>
        {ROWS.map((r, i) => {
          const cx = (c: number) => cellX(R3.x, R3.cell, c)
          const cy = r.y + R3.h / 2
          const best = i === 0
          const dim = 1 - pick * (best ? 0 : 0.65)
          return (
            <g key={r.label} opacity={rows * dim}>
              <text x={56} y={cy + 7} textAnchor="middle" fill={best && pick > 0 ? ANIM.accent : ANIM.text} fontSize={20} fontWeight={600}>
                {r.label}
              </text>
              <Rail x={R3.x} y={r.y} cell={R3.cell} h={R3.h} />
              <Bot cx={cx(1)} cy={cy} r={11} opacity={0.5} />
              {r.to > 1 ? (
                <Arrow d={line(cx(1) + 14, cy, cx(1) + 14 + (cx(r.to) - cx(1) - 40) * go, cy)} t={go > 0 ? 1 : 0} color={ANIM.accent} width={3} head={go > 0.97} />
              ) : (
                <text x={cx(1)} y={cy - 28} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={go}>
                  제자리
                </text>
              )}
              <g opacity={go}>
                <Bot cx={cx(r.to)} cy={cy} r={11} ghost={r.to === 1 ? false : true} />
              </g>
              <g opacity={score}>
                <rect x={640} y={cy - 6} width={110} height={12} rx={6} fill={ANIM.border} />
                <rect x={640} y={cy - 6} width={110 * r.score * score} height={12} rx={6} fill={best ? ANIM.accent : ANIM.muted} />
              </g>
              {best && <rect x={40} y={r.y - 8} width={720} height={R3.h + 16} rx={10} fill="none" stroke={ANIM.accent} strokeWidth={1.5} opacity={pick} />}
            </g>
          )
        })}
        <text x={400} y={292} textAnchor="middle" fill={ANIM.accent} fontSize={16} fontWeight={600} opacity={name}>
          planning
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇은 앞으로 할 행동 후보를 여러 개 떠올립니다' },
          { from: 1 * BEAT, text: '후보마다 머릿속 모형 안에서 끝까지 해 봅니다' },
          { from: 2 * BEAT, text: '충전기에 가까이 간 후보일수록 점수가 높습니다' },
          { from: 3 * BEAT, text: '점수가 가장 높은 후보를 고릅니다' },
          { from: 4 * BEAT, text: '이렇게 상상으로 비교해 고르는 일을 planning 이라고 부릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: a wrong model ----------

const R4 = { x: 80, y: 200, cell: 80, h: 48 }
const WRONG_BEATS = 6
// where the robot really goes after each step, and where the slightly wrong model says it goes
const REAL = [2, 3, 4]
const PREDICTED = [2.5, 4, 5.5]

function Wrong({ f }: { f: number }) {
  const cx = (c: number) => cellX(R4.x, R4.cell, c)
  const cy = R4.y + R4.h / 2
  const pairs = (1 - beat(f, 2, 30)) * fade(f, 0, 20)
  const step = (i: number) => (i === 0 ? fade(f, 10, 50) : fade(f, 1 * BEAT + (i - 1) * 40, 1 * BEAT + (i - 1) * 40 + 40))
  const loop = beat(f, 2, 40)
  const mpc = beat(f, 4, 40)
  const a = fade(f, 2 * BEAT + 40, 2 * BEAT + 80)
  const b = fade(f, 3 * BEAT + 0, 3 * BEAT + 40)
  const c = fade(f, 3 * BEAT + 50, 3 * BEAT + 90)
  const pos = 1 + a + b + c
  const record = beat(f, 5, 40)
  const lit = pos >= 3.99 ? beat(f, 3, 40) : 0
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Rail x={R4.x} y={R4.y} cell={R4.cell} h={R4.h} />
        <g opacity={pairs}>
          {REAL.map((r, i) => {
            const t = step(i)
            return (
              <g key={i} opacity={t}>
                <Bot cx={cx(r)} cy={cy} r={11} opacity={0.55} />
                <Bot cx={cx(PREDICTED[i])} cy={130} r={11} ghost color={ANIM.muted} />
                <path d={`M ${cx(r)} ${cy - 16} L ${cx(r)} ${R4.y - 6}`} stroke={ANIM.border} strokeWidth={1} fill="none" />
                <path d={`M ${cx(PREDICTED[i])} 143 L ${cx(PREDICTED[i])} ${R4.y - 6}`} stroke={ANIM.border} strokeWidth={1} fill="none" />
                <line x1={cx(r)} y1={R4.y - 6} x2={cx(PREDICTED[i])} y2={R4.y - 6} stroke={ANIM.object} strokeWidth={3} strokeLinecap="round" />
              </g>
            )
          })}
          <text x={cx(REAL[0])} y={cy + 56} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={fade(f, 10, 40)}>
            실제 자리
          </text>
          <text x={cx(PREDICTED[0])} y={106} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={fade(f, 10, 40)}>
            모형의 예측
          </text>
        </g>
        <Bot cx={cx(pos)} cy={cy} r={14} opacity={fade(f, 0, 10)} />
        <g>
          <g opacity={loop}>
            <Chip x={110} y={66} w={140} h={46} label="계획" size={18} lit={mpc} />
            <Chip x={330} y={66} w={140} h={46} label="한 걸음" size={18} lit={mpc} />
            <Chip x={550} y={66} w={140} h={46} label="다시 보기" size={18} lit={mpc} />
            <Arrow d={line(254, 89, 326, 89)} t={loop} color={ANIM.muted} width={1.5} />
            <Arrow d={line(474, 89, 546, 89)} t={loop} color={ANIM.muted} width={1.5} />
            <Arrow d={arc(620, 118, 180, 118, 56)} t={loop} color={ANIM.muted} width={1.5} />
          </g>
          <text x={400} y={166} textAnchor="middle" fill={ANIM.accent} fontSize={18} fontWeight={600} opacity={mpc}>
            MPC
          </text>
        </g>
        <rect x={cx(CHARGER) - 38} y={R4.y - 6} width={76} height={R4.h + 12} rx={8} fill="none" stroke={ANIM.accent} strokeWidth={2} opacity={lit} />
        <g opacity={record}>
          <Chip x={540} y={264} w={160} h={38} label="새 기록" size={16} />
          <Chip x={290} y={264} w={160} h={38} label="모형" size={16} lit={record} />
          <Arrow d={line(536, 283, 454, 283)} t={record} color={ANIM.accent} width={2} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '그런데 모형이 조금 틀렸다고 해 봅시다' },
          { from: 0 * BEAT + 60, text: '한 걸음을 실제보다 멀리 예측합니다' },
          { from: 1 * BEAT, text: '예측 위에 예측을 쌓으면 어긋남이 점점 커집니다' },
          { from: 2 * BEAT, text: '그래서 한 걸음만 실제로 움직인 뒤, 카메라로 다시 보고 다시 계획합니다' },
          { from: 3 * BEAT, text: '모형이 틀려도 걸음마다 바로잡으니 충전기에 닿습니다' },
          { from: 4 * BEAT, text: '이렇게 걸음마다 다시 계획하는 방법을 MPC 라고 부릅니다' },
          { from: 5 * BEAT, text: '움직여 본 새 기록을 모아 모형도 다시 배웁니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: practising inside the model ----------

const R5 = { cell: 32, h: 28 }
const LEFT = 62
const RIGHT = 474
const PRACTICE = [
  { y: 112, to: 4, good: true },
  { y: 166, to: 2, good: false },
  { y: 220, to: 4, good: true },
]
const DREAM_BEATS = 5

function Dream({ f }: { f: number }) {
  const cxL = (c: number) => cellX(LEFT, R5.cell, c)
  const cxR = (c: number) => cellX(RIGHT, R5.cell, c)
  const fan = beat(f, 0, 40) * (1 - beat(f, 1, 30))
  const stack = beat(f, 0, 40) * (1 - beat(f, 1, 30))
  const practice = beat(f, 1, 50)
  const hand = beat(f, 2, 40)
  const walk = fade(f, 2 * BEAT + 30, 2 * BEAT + 90)
  const done = beat(f, 3, 40)
  const ry = 150
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <rect x={450} y={62} width={310} height={220} rx={12} fill="none" stroke={ANIM.border} />
        <text x={466} y={86} fill={ANIM.muted} fontSize={14}>
          실제 레일
        </text>
        <Rail x={RIGHT} y={ry} cell={R5.cell} h={R5.h} />
        <Bot cx={cxR(1 + 3 * walk)} cy={ry + R5.h / 2} r={10} />
        <g opacity={fan * 0.9}>
          <Arrow d={arc(cxR(1), ry - 4, cxR(2), ry - 4, -24)} t={fan} color={ANIM.muted} width={1.5} />
          <Arrow d={arc(cxR(1), ry - 4, cxR(3), ry - 4, -44)} t={fan} color={ANIM.muted} width={1.5} />
          <Arrow d={arc(cxR(1), ry - 4, cxR(4), ry - 4, -66)} t={fan} color={ANIM.muted} width={1.5} />
          <Arrow d={arc(cxR(1), ry + R5.h + 4, cxR(0), ry + R5.h + 4, 20)} t={fan} color={ANIM.muted} width={1.5} />
        </g>
        <g opacity={stack}>
          {['이번 걸음의 후보 비교', '다음 걸음의 후보 비교', '그다음 걸음의 후보 비교'].map((t, i) => (
            <Chip key={t} x={60} y={94 + i * 62} w={260} h={46} label={t} size={16} />
          ))}
        </g>
        <g opacity={practice}>
          <rect x={40} y={62} width={310} height={220} rx={12} fill="none" stroke={ANIM.accent} strokeWidth={1.5} />
          <text x={56} y={86} fill={ANIM.accent} fontSize={14}>
            모형 안의 연습
          </text>
          {PRACTICE.map((p) => (
            <g key={p.y}>
              <Rail x={LEFT} y={p.y} cell={R5.cell} h={R5.h} />
              <Bot cx={cxL(1)} cy={p.y + R5.h / 2} r={9} opacity={0.6} />
              <Arrow d={line(cxL(1) + 12, p.y + R5.h / 2, cxL(1) + 12 + (cxL(p.to) - cxL(1) - 24) * practice, p.y + R5.h / 2)} t={practice > 0 ? 1 : 0} color={p.good ? ANIM.accent : ANIM.muted} width={2.5} head={practice > 0.97} />
            </g>
          ))}
        </g>
        <g opacity={hand}>
          <text x={400} y={146} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            익힌 요령
          </text>
          <Arrow d={line(356, 170, 444, 170)} t={hand} color={ANIM.accent} width={2.5} />
        </g>
        <text x={605} y={232} textAnchor="middle" fill={ANIM.accent} fontSize={15} opacity={done}>
          실제 로봇도 걷기를 배웁니다
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '그런데 걸음마다 후보를 다시 비교하면 계산이 많이 듭니다' },
          { from: 1 * BEAT, text: '대신 모형 안에서 연습을 미리 많이 해 둘 수도 있습니다' },
          { from: 2 * BEAT, text: '연습으로 익힌 요령이 있으면 실제로는 보고 바로 움직입니다' },
          { from: 3 * BEAT, text: '이 방법이 Dreamer 입니다' },
          { from: 4 * BEAT, text: '다리 달린 실제 로봇도 이렇게 걷기를 배웠습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 6: video models ----------

const FRAMES = [
  { x: 60, bot: 1, label: '지금까지의 영상' },
  { x: 300, bot: 2, label: '지금까지의 영상' },
  { x: 540, bot: 3, label: '그려 낸 다음 장면' },
]
const VIDEO_BEATS = 5

function Video({ f }: { f: number }) {
  const frames = beat(f, 0, 50)
  const data = beat(f, 1, 40) * (1 - beat(f, 2, 20))
  const wrong = beat(f, 2, 40)
  const sums = beat(f, 3, 50)
  const all = beat(f, 4, 40)
  const fy = 70
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {FRAMES.map((fr, i) => {
          const last = i === 2
          const bot = last && wrong > 0 ? 3 + 3 * wrong : fr.bot
          return (
            <g key={i} opacity={fade(f, i * 14, i * 14 + 30) * frames}>
              <rect x={fr.x} y={fy} width={200} height={108} rx={10} fill={ANIM.card} stroke={last && wrong > 0 ? ANIM.object : ANIM.border} strokeWidth={last ? 1.5 : 1} strokeDasharray={last ? '6 4' : undefined} />
              <Rail x={fr.x + 20} y={fy + 38} cell={20} h={24} />
              <Bot cx={cellX(fr.x + 20, 20, bot)} cy={fy + 50} r={7} color={last && wrong > 0 ? ANIM.object : ANIM.accent} />
              <text x={fr.x + 100} y={fy + 90} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
                {fr.label}
              </text>
            </g>
          )
        })}
        <Arrow d={line(264, fy + 54, 296, fy + 54)} t={frames} color={ANIM.muted} width={1.5} />
        <Arrow d={line(504, fy + 54, 536, fy + 54)} t={frames} color={ANIM.muted} width={1.5} />
        <text x={640} y={fy + 134} textAnchor="middle" fill={ANIM.object} fontSize={14} opacity={wrong}>
          갑자기 엉뚱한 곳에 나타남
        </text>
        <g opacity={data}>
          <Arrow d={line(640, fy + 114, 500, 218)} t={data} color={ANIM.accent} width={2} />
          <Chip x={300} y={216} w={200} h={46} label="로봇의 연습 자료" size={17} lit={1} />
        </g>
        <g opacity={sums}>
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <Summary x0={60 + i * 240} y={226} w={160} c={[1, 2, 3][i]} />
              {i < 2 && <Arrow d={line(60 + i * 240 + 168, 226, 60 + (i + 1) * 240 - 8, 226)} t={sums} color={ANIM.muted} width={1.5} />}
            </g>
          ))}
          <text x={400} y={258} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            그림 없이 요약만 예측
          </text>
        </g>
        <g opacity={all}>
          <rect x={36} y={52} width={728} height={218} rx={14} fill="none" stroke={ANIM.accent} strokeWidth={1.5} strokeDasharray="6 5" />
          <text x={400} y={292} textAnchor="middle" fill={ANIM.accent} fontSize={15}>
            먼저 상상으로 해 보고, 실제로 움직입니다
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '요즘은 다음 장면을 영상으로 그려 내는 아주 큰 모형도 있습니다' },
          { from: 1 * BEAT, text: '그려 낸 영상은 로봇이 연습할 자료가 됩니다' },
          { from: 2 * BEAT, text: '다만 그림으로 그리는 모형도 물리를 틀리게 그립니다' },
          { from: 3 * BEAT, text: '그림은 건너뛰고 요약만 예측하는 모형은 훨씬 빨리 고릅니다' },
          { from: 4 * BEAT, text: '어느 쪽이든 움직이기 전에 상상으로 먼저 해 본다는 생각은 같습니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '직접 시도', beats: TRY_BEATS, Scene: Try },
  { title: '머릿속 모형', beats: MODEL_BEATS, Scene: Model },
  { title: '상상으로 비교', beats: PLAN_BEATS, Scene: Plan },
  { title: '틀린 모형', beats: WRONG_BEATS, Scene: Wrong },
  { title: '상상 속 연습', beats: DREAM_BEATS, Scene: Dream },
  { title: '영상 모형', beats: VIDEO_BEATS, Scene: Video },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function WorldModelIntro() {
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
  component: WorldModelIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
