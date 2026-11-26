import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole "VLA + RL" lesson told without a single number or formula, with one task, a robot arm that picks up a cup and
// puts it in a box: a robot taught only by demonstrations copies how often people grasped the middle or the rim of the cup,
// and has never seen a recovery from a slip → so let it try by itself and learn from success and failure → why that needs
// the probability of an action, easy for a robot that picks one of several choices and hard for one that smooths random
// values into an action, and four ways around it → a real robot where every try costs a person's time, so past tries are
// reused and a person takes over when it goes wrong. One beat is one caption; nothing moves that the caption does not talk
// about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

/** visible from the start of beat `a` to the end of beat `b - 1`, crossfading with the neighbours */
const win = (f: number, a: number, b: number) => within(f, a * BEAT - (a > 0 ? 8 : 0), b * BEAT + 8, 16)

const MID = 0.5 // where on the cup's side the gripper holds: 0 is the rim, 1 is the bottom
const EDGE = 0.1

// ---------- small drawings shared by the scenes of this file ----------

function Cup({
  cx,
  cy,
  w = 40,
  h = 48,
  rot = 0,
  grip,
  gripColor = ANIM.accent,
  opacity = 1,
}: {
  cx: number
  cy: number
  w?: number
  h?: number
  rot?: number
  grip?: number
  gripColor?: string
  opacity?: number
}) {
  const top = cy - h / 2
  const half = (level: number) => w / 2 - level * w * 0.15
  const gy = grip === undefined ? 0 : top + grip * h
  const gl = Math.max(8, h * 0.34)
  return (
    <g opacity={opacity} transform={`rotate(${rot} ${cx} ${cy})`}>
      <path
        d={`M ${cx - w / 2} ${top} L ${cx + w / 2} ${top} L ${cx + w * 0.35} ${top + h} L ${cx - w * 0.35} ${top + h} Z`}
        fill={ANIM.card}
        stroke={ANIM.text}
        strokeWidth={Math.max(1.5, w / 22)}
        strokeLinejoin="round"
      />
      {grip !== undefined && (
        <g stroke={gripColor} strokeWidth={Math.max(3, w / 11)} strokeLinecap="round">
          <line x1={cx - half(grip) - w * 0.12} y1={gy - gl / 2} x2={cx - half(grip) - w * 0.12} y2={gy + gl / 2} />
          <line x1={cx + half(grip) + w * 0.12} y1={gy - gl / 2} x2={cx + half(grip) + w * 0.12} y2={gy + gl / 2} />
        </g>
      )}
    </g>
  )
}

function Tick({ x, y, color = ANIM.accent, s = 1, opacity = 1 }: { x: number; y: number; color?: string; s?: number; opacity?: number }) {
  return (
    <path
      d={`M ${x - 7 * s} ${y} L ${x - 2 * s} ${y + 6 * s} L ${x + 8 * s} ${y - 7 * s}`}
      fill="none"
      stroke={color}
      strokeWidth={2.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity={opacity}
    />
  )
}

function Cross({ x, y, color = ANIM.object, s = 1, opacity = 1 }: { x: number; y: number; color?: string; s?: number; opacity?: number }) {
  return (
    <g stroke={color} strokeWidth={2.6} strokeLinecap="round" opacity={opacity}>
      <line x1={x - 6 * s} y1={y - 6 * s} x2={x + 6 * s} y2={y + 6 * s} />
      <line x1={x + 6 * s} y1={y - 6 * s} x2={x - 6 * s} y2={y + 6 * s} />
    </g>
  )
}

/** a small card holding a cup and where the gripper holds it, with an optional result mark in the corner */
function MiniCard({
  x,
  y,
  w = 84,
  h = 70,
  grip,
  gripColor,
  mark,
  markT = 1,
  border = ANIM.border,
  opacity = 1,
}: {
  x: number
  y: number
  w?: number
  h?: number
  grip: number
  gripColor: string
  mark?: 'ok' | 'no'
  markT?: number
  border?: string
  opacity?: number
}) {
  return (
    <g opacity={opacity}>
      <rect x={x} y={y} width={w} height={h} rx={8} fill={ANIM.card} stroke={border} strokeWidth={1.5} />
      <Cup cx={x + w / 2} cy={y + h / 2 + 2} w={26} h={32} grip={grip} gripColor={gripColor} />
      {mark === 'ok' && <Tick x={x + w - 14} y={y + 15} s={0.8} opacity={markT} />}
      {mark === 'no' && <Cross x={x + w - 14} y={y + 15} s={0.8} opacity={markT} />}
    </g>
  )
}

// ---------- chapter 1: learning from demonstrations ----------

const DEMO_EDGE = new Set([2, 6, 9]) // the demonstrations that held the rim
const DEMO_BEATS = 6

function Demo({ f }: { f: number }) {
  const showA = within(f, 0, BEAT + 12, 16)
  const t = fade(f, 24, BEAT - 14)
  const cupX = 190 + 410 * t
  const cupY = 205 - 70 * Math.sin(Math.PI * t)
  const cardIn = (i: number) => fade(f, BEAT + 8 + i * 5, BEAT + 28 + i * 5)
  const colored = beat(f, 2, 30)
  const robotIn = beat(f, 3, 40)
  const arrowT = fade(f, 3 * BEAT + 20, 3 * BEAT + 70)
  const barIn = beat(f, 4, 30)
  const allOk = beat(f, 5, 30)
  const cardX = (i: number) => 168 - 118 * robotIn + (i % 5) * 96
  const cardY = (i: number) => 72 + Math.floor(i / 5) * 100
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={showA}>
          <Chip x={340} y={62} w={120} h={38} label="사람이 보여 줌" size={15} />
          <Cup cx={cupX} cy={cupY} w={58} h={68} grip={MID} gripColor={ANIM.accent} />
          <rect x={520} y={215} width={170} height={64} rx={8} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} opacity={0.96} />
          <text x={605} y={254} textAnchor="middle" fill={ANIM.muted} fontSize={15}>
            상자
          </text>
          <Arrow d={arc(240, 180, 540, 180, -110)} t={fade(f, 14, BEAT - 20)} color={ANIM.muted} width={1.5} />
        </g>
        <g opacity={fade(f, BEAT - 6, BEAT + 18)}>
          {Array.from({ length: 10 }, (_, i) => {
            const edge = DEMO_EDGE.has(i)
            return (
              <MiniCard
                key={i}
                x={cardX(i)}
                y={cardY(i)}
                w={80}
                h={84}
                grip={edge ? EDGE : MID}
                gripColor={colored > 0.5 ? (edge ? ANIM.object : ANIM.accent) : ANIM.muted}
                mark={allOk > 0 ? 'ok' : undefined}
                markT={allOk}
                border={allOk > 0 && edge ? ANIM.object : ANIM.border}
                opacity={cardIn(i)}
              />
            )
          })}
          <g opacity={robotIn}>
            <Chip x={620} y={78} w={120} h={52} label="로봇" size={20} lit={robotIn * 0.6} />
            <Arrow d={line(526, 150, 612, 114)} t={arrowT} color={ANIM.accent} />
          </g>
          <g opacity={barIn}>
            <text x={680} y={168} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
              로봇이 고르는 잡기
            </text>
            <rect x={620} y={178} width={84} height={14} rx={4} fill={ANIM.accent} />
            <rect x={704} y={178} width={36} height={14} rx={4} fill={ANIM.object} />
          </g>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '사람이 로봇 팔로 컵을 집어 상자에 넣는 모습을 보여 줍니다' },
          { from: 1 * BEAT, text: '이런 시연을 여러 개 모읍니다' },
          { from: 2 * BEAT, text: '대부분은 컵의 가운데를 잡았고, 몇 개는 가장자리를 잡았습니다' },
          { from: 3 * BEAT, text: '로봇은 이 시연을 정답으로 보고 따라 합니다' },
          { from: 4 * BEAT, text: '그래서 사람이 하던 대로 가운데를 자주, 가장자리를 가끔 잡습니다' },
          { from: 5 * BEAT, text: '가장자리를 잡은 시연도 똑같이 정답으로 씁니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: what demonstrations cannot teach ----------

const LIMIT_BEATS = 6

function Limits({ f }: { f: number }) {
  const panels = 1 - fade(f, 4 * BEAT - 12, 4 * BEAT + 6)
  const lift = 10 * fade(f, 20, 70)
  const rightIn = beat(f, 1, 30)
  const tilt = 30 * fade(f, BEAT + 40, BEAT + 90)
  const drop = 6 * fade(f, BEAT + 40, BEAT + 90)
  const barIn = beat(f, 2, 30)
  const dots1 = fade(f, 3 * BEAT + 10, 3 * BEAT + 40)
  const dots2 = fade(f, 3 * BEAT + 60, 3 * BEAT + 90)
  const tl = within(f, 4 * BEAT - 6, 6 * BEAT, 16)
  const fail = beat(f, 5, 40)
  const cx = (i: number) => 90 + i * 88
  const dotX = (i: number) => 286 + i * 12
  const dotColor = (i: number) => (i < 14 ? ANIM.accent : ANIM.object)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={panels}>
          <rect x={50} y={56} width={320} height={168} rx={12} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          <text x={210} y={82} textAnchor="middle" fill={ANIM.text} fontSize={15} fontWeight={500}>
            가운데 잡기
          </text>
          <Cup cx={210} cy={148 - lift} w={56} h={68} grip={MID} gripColor={ANIM.accent} />
          <Tick x={190} y={209} s={0.9} opacity={beat(f, 0, 40) * fade(f, 70, 100)} />
          <text x={206} y={214} fill={ANIM.accent} fontSize={15} opacity={fade(f, 70, 100)}>
            잘 듭니다
          </text>
          <g opacity={rightIn}>
            <rect x={430} y={56} width={320} height={168} rx={12} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
            <text x={590} y={82} textAnchor="middle" fill={ANIM.text} fontSize={15} fontWeight={500}>
              가장자리 잡기
            </text>
            <Cup cx={590} cy={148 + drop} w={56} h={68} rot={tilt} grip={EDGE} gripColor={ANIM.object} />
            <Cross x={558} y={209} s={0.9} opacity={fade(f, BEAT + 80, BEAT + 105)} />
            <text x={574} y={214} fill={ANIM.object} fontSize={15} opacity={fade(f, BEAT + 80, BEAT + 105)}>
              자주 놓칩니다
            </text>
          </g>
          <g opacity={barIn}>
            <text x={160} y={264} fill={ANIM.muted} fontSize={13}>
              로봇이 고르는 잡기
            </text>
            <rect x={160} y={272} width={336} height={14} rx={4} fill={ANIM.accent} />
            <rect x={496} y={272} width={144} height={14} rx={4} fill={ANIM.object} />
          </g>
          <g>
            {Array.from({ length: 20 }, (_, i) => (
              <g key={i}>
                <circle cx={dotX(i)} cy={230} r={4} fill={dotColor(i)} opacity={dots1} />
                <circle cx={dotX(i)} cy={243} r={4} fill={dotColor(i)} opacity={dots2} />
              </g>
            ))}
            <text x={540} y={238} fill={ANIM.muted} fontSize={13} opacity={dots1}>
              시연 더 모으기
            </text>
          </g>
        </g>
        <g opacity={tl}>
          <line x1={cx(0)} y1={160} x2={cx(7)} y2={160} stroke={ANIM.border} strokeWidth={2} />
          {Array.from({ length: 8 }, (_, i) => {
            const stroke = i < 3 ? ANIM.accent : i === 3 ? ANIM.object : fail > 0.5 ? ANIM.object : ANIM.muted
            return (
              <g key={i}>
                <circle cx={cx(i)} cy={160} r={18} fill={ANIM.card} stroke={stroke} strokeWidth={2} strokeDasharray={i >= 4 && fail < 0.5 ? '4 4' : undefined} />
                {i === 4 && fail < 0.5 && (
                  <text x={cx(i)} y={167} textAnchor="middle" fill={ANIM.accent} fontSize={20}>
                    ?
                  </text>
                )}
                {i >= 4 && fail >= 0.5 && <Cross x={cx(i)} y={160} s={0.7} opacity={fail} />}
              </g>
            )
          })}
          <text x={cx(3)} y={120} textAnchor="middle" fill={ANIM.object} fontSize={14}>
            컵이 미끄러짐
          </text>
          <Cup cx={cx(3)} cy={228} w={36} h={44} rot={36} />
          <text x={cx(5)} y={266} textAnchor="middle" fill={ANIM.object} fontSize={14} opacity={fail}>
            이후 동작이 모두 어긋남
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '컵의 가운데를 잡으면 들어 옮기기가 쉽습니다' },
          { from: 1 * BEAT, text: '가장자리를 잡으면 들어 옮기다 자주 놓칩니다' },
          { from: 2 * BEAT, text: '시연을 따라 하는 로봇도 두 가지를 시연의 비율대로 섞어 씁니다' },
          { from: 3 * BEAT, text: '시연을 더 모아도 비율이 그대로라서 로봇도 나아지지 않습니다' },
          { from: 4 * BEAT, text: '또 하나, 옮기다 컵이 미끄러져도 다시 잡는 시연은 거의 없습니다' },
          { from: 5 * BEAT, text: '다시 잡는 법을 모르니, 한 번 미끄러지면 끝까지 어긋납니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: learning from success and failure ----------

const TRY_KINDS = [MID, EDGE, MID, MID, EDGE, MID]
const TRY_OK = [true, false, true, true, false, true]
const TRY_BEATS = 7

function Tries({ f }: { f: number }) {
  const tryIn = (i: number) => fade(f, 10 + i * 14, 30 + i * 14)
  const marks = beat(f, 1, 40)
  const judge = within(f, 2 * BEAT - 8, 3 * BEAT + 8, 16)
  const gx0 = 242 - 192 * fade(f, 3 * BEAT, 3 * BEAT + 30)
  const barsIn = fade(f, 3 * BEAT, 3 * BEAT + 30)
  const grow = fade(f, 3 * BEAT + 40, 3 * BEAT + 100)
  const strip = within(f, 4 * BEAT - 6, 5 * BEAT + 8, 16)
  const allFail = beat(f, 5, 40)
  const barW = 270
  const mid = barW * (0.7 + 0.2 * grow)
  const edge = barW * (0.3 - 0.2 * grow)
  const sx = (i: number) => 60 + i * 58
  const gx = (i: number) => gx0 + (i % 3) * 112
  const gy = (i: number) => 84 + Math.floor(i / 3) * 82
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <text x={gx0} y={76} fill={ANIM.muted} fontSize={14}>
          로봇이 직접 해 본 시도
        </text>
        {TRY_KINDS.map((k, i) => {
          const ok = allFail > 0.5 ? false : TRY_OK[i]
          return (
            <MiniCard
              key={i}
              x={gx(i)}
              y={gy(i)}
              w={92}
              h={68}
              grip={k}
              gripColor={k === MID ? ANIM.accent : ANIM.object}
              mark={ok ? 'ok' : 'no'}
              markT={Math.max(marks, allFail)}
              opacity={tryIn(i)}
            />
          )
        })}
        <g opacity={judge}>
          <text x={gx0 + 30} y={252} fill={ANIM.muted} fontSize={13}>
            성공 여부를 판정하는 쪽
          </text>
          <Chip x={gx0 + 30} y={260} w={160} h={36} label="영상을 보는 모델" size={14} />
          <Chip x={gx0 + 206} y={260} w={80} h={36} label="사람" size={14} />
        </g>
        <g opacity={barsIn * (1 - 0.7 * allFail)}>
          <text x={470} y={96} fill={ANIM.muted} fontSize={14}>
            가운데 잡기
          </text>
          <rect x={470} y={106} width={barW} height={16} rx={5} fill={ANIM.border} />
          <rect x={470} y={106} width={mid} height={16} rx={5} fill={ANIM.accent} />
          <text x={470} y={166} fill={ANIM.muted} fontSize={14}>
            가장자리 잡기
          </text>
          <rect x={470} y={176} width={barW} height={16} rx={5} fill={ANIM.border} />
          <rect x={470} y={176} width={Math.max(0, edge)} height={16} rx={5} fill={ANIM.object} />
        </g>
        <text x={605} y={240} textAnchor="middle" fill={ANIM.object} fontSize={15} opacity={allFail}>
          배울 단서가 없습니다
        </text>
        <g opacity={strip}>
          <line x1={sx(0)} y1={280} x2={sx(6)} y2={280} stroke={ANIM.border} strokeWidth={2} />
          {Array.from({ length: 7 }, (_, i) => (
            <circle key={i} cx={sx(i)} cy={280} r={11} fill={ANIM.card} stroke={i === 3 ? ANIM.object : ANIM.accent} strokeWidth={2} />
          ))}
          <text x={sx(3)} y={258} textAnchor="middle" fill={ANIM.object} fontSize={13}>
            미끄러짐
          </text>
          <text x={sx(5)} y={258} textAnchor="middle" fill={ANIM.accent} fontSize={13}>
            다시 잡음
          </text>
          <Tick x={sx(6) + 44} y={280} s={0.9} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '정답을 알려 주는 대신, 로봇이 직접 여러 번 해 보게 합니다' },
          { from: 1 * BEAT, text: '컵을 상자에 넣으면 성공, 놓치면 실패입니다' },
          { from: 2 * BEAT, text: '성공인지 아닌지는 영상을 보는 모델이나 사람이 판정합니다' },
          { from: 3 * BEAT, text: '성공한 행동은 더 자주 하고, 실패한 행동은 덜 하게 고칩니다' },
          { from: 4 * BEAT, text: '컵이 미끄러진 뒤 우연히 다시 잡아 성공한 시도가 있으면, 그 행동도 늘어납니다' },
          { from: 5 * BEAT, text: '다만 성공이 하나도 없으면 배울 것이 없습니다' },
          { from: 6 * BEAT, text: '그래서 시연으로 먼저 어느 정도 익혀 둡니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: the probability problem ----------

const PROB_BEATS = 7
const BIN_HEIGHTS = [40, 100, 60, 24, 72, 32]

function Probability({ f }: { f: number }) {
  const s0 = win(f, 0, 1)
  const s1 = win(f, 1, 2)
  const s2 = win(f, 2, 4)
  const s3 = win(f, 4, 5)
  const s4 = win(f, 5, 6)
  const after = fade(f, 50, 90)
  const grow = fade(f, 60, 110)
  const chain = (i: number) => fade(f, 2 * BEAT + 6 + i * 16, 2 * BEAT + 26 + i * 16)
  const ask = beat(f, 3, 30)
  const bx = (i: number) => 110 + i * 98
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={s0}>
          <Chip x={70} y={134} w={150} h={64} label="행동 A" size={22} />
          <text x={330} y={120} fill={ANIM.muted} fontSize={14}>
            고치기 전, 이 행동을 고를 확률
          </text>
          <rect x={330} y={130} width={400} height={22} rx={6} fill={ANIM.border} />
          <rect x={330} y={130} width={400 * 0.4} height={22} rx={6} fill={ANIM.muted} />
          <g opacity={after}>
            <text x={330} y={200} fill={ANIM.accent} fontSize={14}>
              고친 뒤
            </text>
            <rect x={330} y={210} width={400} height={22} rx={6} fill={ANIM.border} />
            <rect x={330} y={210} width={400 * (0.4 + 0.3 * grow)} height={22} rx={6} fill={ANIM.accent} />
          </g>
          <Arrow d={line(226, 166, 322, 142)} t={fade(f, 20, 50)} color={ANIM.muted} width={1.5} />
        </g>
        <g opacity={s1}>
          {BIN_HEIGHTS.map((h, i) => (
            <rect key={i} x={bx(i)} y={262 - h} width={60} height={h} rx={5} fill={i === 1 ? ANIM.accent : ANIM.muted} opacity={i === 1 ? 1 : 0.45} />
          ))}
          <line x1={90} y1={262} x2={710} y2={262} stroke={ANIM.border} strokeWidth={2} />
          <text x={bx(1) + 30} y={262 - 100 - 10} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            고른 행동
          </text>
          <text x={90} y={62 + 30} fill={ANIM.muted} fontSize={14}>
            막대 = 후보마다의 확률
          </text>
        </g>
        <g opacity={s2}>
          <Chip x={50} y={140} w={130} h={52} label="무작위 값" size={17} opacity={chain(0)} />
          {[220, 370, 520].map((x, k) => (
            <Chip key={x} x={x} y={140} w={110} h={52} label="다듬기" size={17} opacity={chain(k + 1)} />
          ))}
          <Chip x={670} y={140} w={80} h={52} label="행동" size={19} opacity={chain(4)} lit={chain(4) * 0.6} />
          <Arrow d={line(184, 166, 216, 166)} t={chain(1)} color={ANIM.muted} width={1.5} />
          <Arrow d={line(334, 166, 366, 166)} t={chain(2)} color={ANIM.muted} width={1.5} />
          <Arrow d={line(484, 166, 516, 166)} t={chain(3)} color={ANIM.muted} width={1.5} />
          <Arrow d={line(634, 166, 666, 166)} t={chain(4)} color={ANIM.muted} width={1.5} />
          <text x={400} y={236} textAnchor="middle" fill={ANIM.muted} fontSize={14} opacity={ask}>
            출발이 같으면 행동도 늘 같습니다
          </text>
          <text x={695} y={116} textAnchor="middle" fill={ANIM.accent} fontSize={26} fontWeight={600} opacity={ask}>
            확률은?
          </text>
        </g>
        <g opacity={s3}>
          <rect x={50} y={66} width={330} height={190} rx={12} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          <text x={215} y={96} textAnchor="middle" fill={ANIM.text} fontSize={16} fontWeight={500}>
            단계마다 조금 흔들기
          </text>
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              <circle cx={96 + i * 76} cy={186} r={22} fill="none" stroke={ANIM.accent} strokeWidth={1.5} strokeDasharray="4 4" />
              <circle cx={96 + i * 76} cy={186} r={6} fill={ANIM.accent} />
              {i < 3 && <Arrow d={line(96 + i * 76 + 24, 186, 96 + i * 76 + 52, 186)} t={1} color={ANIM.muted} width={1.5} />}
            </g>
          ))}
          <rect x={420} y={66} width={330} height={190} rx={12} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          <text x={585} y={96} textAnchor="middle" fill={ANIM.text} fontSize={16} fontWeight={500}>
            성공한 시도만 다시 배우기
          </text>
          {[0, 1, 2, 3, 4].map((i) => (
            <MiniCard
              key={i}
              x={438 + i * 62}
              y={118}
              w={54}
              h={50}
              grip={i === 1 || i === 3 ? EDGE : MID}
              gripColor={i === 1 || i === 3 ? ANIM.object : ANIM.accent}
              mark={i === 1 || i === 3 ? 'no' : 'ok'}
              opacity={i === 1 || i === 3 ? 0.35 : 1}
              border={i === 1 || i === 3 ? ANIM.border : ANIM.accent}
            />
          ))}
          <Arrow d={line(585, 176, 585, 204)} t={1} color={ANIM.accent} width={1.5} />
          <Chip x={525} y={208} w={120} h={36} label="다시 배움" size={15} />
        </g>
        <g opacity={s4}>
          <rect x={50} y={66} width={330} height={190} rx={12} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          <text x={215} y={96} textAnchor="middle" fill={ANIM.text} fontSize={16} fontWeight={500}>
            출발점만 따로 고르기
          </text>
          <circle cx={120} cy={178} r={52} fill="none" stroke={ANIM.border} strokeWidth={2} />
          <circle cx={134} cy={166} r={20} fill={ANIM.accent} opacity={0.35} stroke={ANIM.accent} strokeWidth={1.5} />
          <Arrow d={line(190, 178, 240, 178)} t={1} color={ANIM.muted} width={1.5} />
          <Chip x={248} y={152} w={116} h={52} label="로봇은 그대로" size={14} />
          <rect x={420} y={66} width={330} height={190} rx={12} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          <text x={585} y={96} textAnchor="middle" fill={ANIM.text} fontSize={16} fontWeight={500}>
            좋음·나쁨 표시 붙이기
          </text>
          <MiniCard x={450} y={124} w={100} h={84} grip={MID} gripColor={ANIM.accent} border={ANIM.accent} />
          <MiniCard x={620} y={124} w={100} h={84} grip={EDGE} gripColor={ANIM.object} border={ANIM.object} />
          <text x={500} y={232} textAnchor="middle" fill={ANIM.accent} fontSize={15}>
            좋음
          </text>
          <text x={670} y={232} textAnchor="middle" fill={ANIM.object} fontSize={15}>
            나쁨
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '행동을 더 자주 하게 고치려면, 그 행동을 고를 확률을 알아야 합니다' },
          { from: 1 * BEAT, text: '후보 중에서 하나를 고르는 로봇은 후보마다 확률이 바로 나옵니다' },
          { from: 2 * BEAT, text: '무작위 값에서 출발해 조금씩 다듬어 행동을 만드는 로봇도 있습니다' },
          { from: 3 * BEAT, text: '이 로봇은 출발이 같으면 행동이 같아 한 행동의 확률을 구하기 어렵습니다' },
          { from: 4 * BEAT, text: '그래서 다른 방법을 씁니다' },
          { from: 4 * BEAT + 60, text: '다듬는 단계마다 조금 흔들어 확률을 만들거나 성공한 시도만 다시 배웁니다' },
          { from: 5 * BEAT, text: '출발점을 고르는 작은 모델만 따로 배웁니다' },
          { from: 6 * BEAT, text: '또는 시도마다 좋음·나쁨 표시를 붙여 배웁니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: the real robot ----------

const REAL_BEATS = 7

function RealRobot({ f }: { f: number }) {
  const a = win(f, 0, 2)
  const b = win(f, 2, 3)
  const c = win(f, 3, 7)
  const realIn = beat(f, 1, 30)
  const simOk = (i: number) => fade(f, 20 + i * 6, 36 + i * 6)
  const simX = 244 - 184 * fade(f, BEAT + 4, BEAT + 40)
  const fill = (i: number) => fade(f, 2 * BEAT + 20 + i * 8, 2 * BEAT + 40 + i * 8)
  const loop = fade(f, 2 * BEAT + 70, 2 * BEAT + 110)
  const human = beat(f, 3, 30)
  const toDemo = fade(f, 4 * BEAT + 10, 4 * BEAT + 60)
  const toLog = fade(f, 5 * BEAT + 10, 5 * BEAT + 60)
  const named = beat(f, 6, 30)
  const segColor = (i: number) => (i >= 3 && i <= 5 ? ANIM.text : ANIM.accent)
  const sx = (i: number) => 60 + i * 54
  const regrasp = fade(f, 3 * BEAT + 40, 3 * BEAT + 90) * (1 - fade(f, 4 * BEAT, 4 * BEAT + 20))
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={a}>
          <text x={simX} y={76} fill={ANIM.muted} fontSize={14}>
            가상 세계
          </text>
          {Array.from({ length: 12 }, (_, i) => {
            const x = simX + (i % 4) * 78
            const y = 90 + Math.floor(i / 4) * 66
            return (
              <g key={i}>
                <rect x={x} y={y} width={64} height={52} rx={8} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
                <Cup cx={x + 32} cy={y + 30} w={20} h={26} grip={MID} gripColor={ANIM.accent} />
                <Tick x={x + 51} y={y + 12} s={0.6} opacity={simOk(i)} />
              </g>
            )
          })}
          <g opacity={realIn}>
            <text x={470} y={76} fill={ANIM.muted} fontSize={14}>
              실물 로봇
            </text>
            <rect x={470} y={90} width={150} height={100} rx={10} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
            <Cup cx={545} cy={142} w={46} h={56} grip={MID} gripColor={ANIM.accent} />
            <Chip x={650} y={150} w={90} h={42} label="사람" size={16} lit={realIn * 0.5} />
            <Arrow d={arc(648, 196, 560, 176, 30)} t={fade(f, BEAT + 40, BEAT + 90)} color={ANIM.accent} width={1.5} />
            <text x={695} y={226} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
              컵을 되돌려 놓음
            </text>
          </g>
        </g>
        <g opacity={b}>
          <Chip x={110} y={130} w={120} h={60} label="로봇" size={20} />
          <rect x={340} y={80} width={360} height={170} rx={12} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          <text x={520} y={108} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            지난 시도 기록
          </text>
          {Array.from({ length: 10 }, (_, i) => (
            <MiniCard
              key={i}
              x={358 + (i % 5) * 66}
              y={122 + Math.floor(i / 5) * 62}
              w={56}
              h={52}
              grip={i % 3 === 1 ? EDGE : MID}
              gripColor={i % 3 === 1 ? ANIM.object : ANIM.accent}
              opacity={fill(i)}
            />
          ))}
          <Arrow d={line(236, 150, 334, 150)} t={fade(f, 2 * BEAT + 10, 2 * BEAT + 50)} color={ANIM.muted} width={1.5} />
          <Arrow d={arc(334, 176, 236, 176, 26)} t={loop} color={ANIM.accent} width={1.5} />
        </g>
        <g opacity={c}>
          <text x={sx(4) + 22} y={90} textAnchor="middle" fill={ANIM.text} fontSize={14} opacity={human}>
            사람이 넘겨받음
          </text>
          {Array.from({ length: 12 }, (_, i) => (
            <rect key={i} x={sx(i)} y={104} width={50} height={28} rx={6} fill={ANIM.card} stroke={segColor(i)} strokeWidth={i >= 3 && i <= 5 ? 2.5 : 1.5} opacity={fade(f, 3 * BEAT - 8 + i * 3, 3 * BEAT + 12 + i * 3)} />
          ))}
          <Tick x={sx(11) + 74} y={118} s={0.9} opacity={toLog} />
          <Cup cx={sx(4) + 22} cy={196} w={44} h={54} grip={MID} gripColor={ANIM.text} opacity={regrasp} />
          <rect x={60} y={200} width={250} height={70} rx={10} fill={ANIM.card} stroke={toDemo > 0 ? ANIM.accent : ANIM.border} strokeWidth={1.5} opacity={fade(f, 4 * BEAT, 4 * BEAT + 20)} />
          <text x={185} y={242} textAnchor="middle" fill={ANIM.text} fontSize={16} fontWeight={500} opacity={fade(f, 4 * BEAT, 4 * BEAT + 20)}>
            회복 동작이 든 시연
          </text>
          <rect x={440} y={200} width={300} height={70} rx={10} fill={ANIM.card} stroke={toLog > 0 ? ANIM.accent : ANIM.border} strokeWidth={1.5} opacity={fade(f, 5 * BEAT, 5 * BEAT + 20)} />
          <text x={590} y={242} textAnchor="middle" fill={ANIM.text} fontSize={16} fontWeight={500} opacity={fade(f, 5 * BEAT, 5 * BEAT + 20)}>
            성공 여부로 배울 기록
          </text>
          <Arrow d={line(sx(4) + 24, 138, 200, 194)} t={toDemo} color={ANIM.accent} />
          <Arrow d={line(sx(9) + 24, 138, 560, 194)} t={toLog} color={ANIM.accent} />
          <rect x={52} y={192} width={696} height={86} rx={14} fill="none" stroke={ANIM.accent} strokeWidth={1.5} opacity={named * 0.8} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '가상 세계에서는 로봇 수십 대가 동시에 시도합니다' },
          { from: 0 * BEAT + 60, text: '성공 판정도 프로그램이 합니다' },
          { from: 1 * BEAT, text: '실물 로봇은 한 대이고, 시도마다 사람이 컵을 되돌려 놓아야 합니다' },
          { from: 2 * BEAT, text: '그래서 지난 시도 기록을 쌓아 두고, 여러 번 다시 꺼내 씁니다' },
          { from: 3 * BEAT, text: '위험해지면 사람이 넘겨받아 컵을 다시 잡아 줍니다' },
          { from: 4 * BEAT, text: '사람이 조종한 구간은 회복 동작을 담은 시연이 됩니다' },
          { from: 5 * BEAT, text: '로봇이 한 나머지 구간과 성공 여부는 점수로 배우는 데 씁니다' },
          { from: 6 * BEAT, text: (
              <>
                시연으로 배운 로봇 모델(VLA)을 성공 여부로 더 학습하는
                <br />이 방법을 RL fine-tuning 이라고 부릅니다
              </>
            ) },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '시연 기반 학습', beats: DEMO_BEATS, Scene: Demo },
  { title: '시연의 한계', beats: LIMIT_BEATS, Scene: Limits },
  { title: '성공 기반 학습', beats: TRY_BEATS, Scene: Tries },
  { title: '확률 문제', beats: PROB_BEATS, Scene: Probability },
  { title: '실물 로봇', beats: REAL_BEATS, Scene: RealRobot },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function VlaRlIntro() {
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
  component: VlaRlIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
