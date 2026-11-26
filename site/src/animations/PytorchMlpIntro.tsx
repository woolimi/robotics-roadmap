import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole training-loop lesson told without a single number or formula: a handwritten "7" the machine first takes for
// a "1" → how wrong it is, as a share the right answer got → which way to turn each knob, a little → one lap repeated
// with a held-out check that says when to stop → the same lap for a robot learning from a demonstration, where the
// inputs are scaled, a big model's batch is split to fit memory, and the checkpoint is picked by success. The name
// "training loop" is only given in the last chapter. One beat is one caption; nothing moves that the caption does not
// talk about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)
/** 1 while beats a..b-1 are on screen, fading in at a and out just before b */
const show = (f: number, a: number, b: number) => Math.min(fade(f, a * BEAT, a * BEAT + 20), 1 - fade(f, b * BEAT - 14, b * BEAT))

// ---------- shared pieces ----------

const PHOTO = ['#######', '.....#.', '....#..', '...#...', '..#....', '..#....', '..#....']

function Photo({ x, y, cell, opacity = 1, lit = 0 }: { x: number; y: number; cell: number; opacity?: number; lit?: number }) {
  return (
    <g opacity={opacity}>
      {PHOTO.map((row, r) =>
        row.split('').map((c, k) => (
          <rect
            key={`${r}-${k}`}
            x={x + k * cell}
            y={y + r * cell}
            width={cell - 1}
            height={cell - 1}
            rx={2}
            fill={c === '#' ? ANIM.text : ANIM.card}
            opacity={c === '#' ? 0.9 : 1}
            stroke={lit > 0 ? ANIM.accent : ANIM.border}
            strokeWidth={lit > 0 ? 1.5 : 1}
          />
        )),
      )}
    </g>
  )
}

// what the machine's ten scores look like before training, and how the share each digit gets follows from them
const SCORES = [0.3, 0.9, 0.4, 0.2, 0.35, 0.25, 0.3, 0.12, 0.45, 0.2]
const PICKED = 1
const ANSWER = 7

function Bars({
  x,
  y,
  w,
  h,
  vals,
  grow = 1,
  hot = 0,
  label = 0,
  ghost,
}: {
  x: number
  y: number
  w: number
  h: number
  vals: number[]
  grow?: number
  hot?: number
  label?: number
  ghost?: number
}) {
  const bw = w / vals.length - 5
  return (
    <g>
      <line x1={x - 4} y1={y + h} x2={x + w} y2={y + h} stroke={ANIM.border} />
      {vals.map((v, i) => {
        const bx = x + i * (w / vals.length)
        const bh = v * h * grow
        const isPicked = i === PICKED
        const isAnswer = i === ANSWER
        const fill = isPicked && hot > 0 ? ANIM.object : isAnswer && label > 0 ? ANIM.accent : ANIM.muted
        return (
          <g key={i}>
            {ghost !== undefined && isAnswer && <rect x={bx} y={y + h - ghost * h} width={bw} height={ghost * h} rx={2} fill="none" stroke={ANIM.muted} strokeDasharray="3 3" />}
            <rect x={bx} y={y + h - bh} width={bw} height={bh} rx={2} fill={fill} opacity={isPicked || isAnswer ? 1 : 0.55} />
            {((isPicked && hot > 0) || (isAnswer && label > 0)) && (
              <text x={bx + bw / 2} y={y + h + 18} textAnchor="middle" fill={isPicked ? ANIM.object : ANIM.accent} fontSize={14} fontWeight={600} opacity={isPicked ? hot : label}>
                {i}
              </text>
            )}
          </g>
        )
      })}
    </g>
  )
}

const CYCLE = [
  { label: '점수 내기', dx: 0, dy: 0 },
  { label: '틀린 정도', dx: 170, dy: 0 },
  { label: '방향 알리기', dx: 170, dy: 110 },
  { label: '손잡이 돌리기', dx: 0, dy: 110 },
]

function Cycle({ x, y, lit = [0, 0, 0, 0], opacity = 1 }: { x: number; y: number; lit?: number[]; opacity?: number }) {
  const w = 130
  const h = 44
  return (
    <g opacity={opacity}>
      {CYCLE.map((c, i) => (
        <Chip key={c.label} x={x + c.dx} y={y + c.dy} w={w} h={h} label={c.label} size={16} lit={lit[i]} />
      ))}
      <Arrow d={line(x + w + 4, y + h / 2, x + 170 - 4, y + h / 2)} t={1} color={ANIM.muted} width={1.5} />
      <Arrow d={line(x + 170 + w / 2, y + h + 4, x + 170 + w / 2, y + 110 - 4)} t={1} color={ANIM.muted} width={1.5} />
      <Arrow d={line(x + 170 - 4, y + 110 + h / 2, x + w + 4, y + 110 + h / 2)} t={1} color={ANIM.muted} width={1.5} />
      <Arrow d={line(x + w / 2, y + 110 - 4, x + w / 2, y + h + 4)} t={1} color={ANIM.muted} width={1.5} />
    </g>
  )
}

// ---------- chapter 1: a photo, ten scores ----------

const PHOTO_BEATS = 5

function Reading({ f }: { f: number }) {
  const shot = beat(f, 0, 30)
  const table = beat(f, 1, 40)
  const strip = beat(f, 2, 40)
  const scores = beat(f, 3, 60)
  const wrong = beat(f, 4)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Photo x={50} y={76} cell={26} opacity={shot} lit={table * (1 - strip)} />
        <text x={141} y={286} textAnchor="middle" fill={ANIM.accent} fontSize={16} opacity={shot}>
          정답은 7
        </text>
        <text x={141} y={62} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={table * (1 - strip)}>
          칸마다 밝기
        </text>
        <g opacity={strip}>
          <Arrow d={line(238, 168, 336, 168)} t={strip} color={ANIM.muted} width={1.5} />
          {Array.from({ length: 7 }, (_, i) => (
            <rect key={i} x={250 + i * 11} y={150} width={9} height={10} rx={2} fill={ANIM.text} opacity={i % 2 === 0 ? 0.9 : 0.35} />
          ))}
          <text x={287} y={190} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            한 줄로 펴기
          </text>
        </g>
        <Chip x={340} y={128} w={110} h={80} label="계산 장치" size={18} opacity={strip} lit={scores * (1 - wrong)} />
        <g opacity={scores}>
          <Arrow d={line(454, 168, 510, 168)} t={scores} color={ANIM.muted} width={1.5} />
          <Bars x={520} y={80} w={250} h={170} vals={SCORES} grow={scores} hot={wrong} />
          <text x={645} y={62} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            숫자마다 점수
          </text>
        </g>
        <text x={645} y={286} textAnchor="middle" fill={ANIM.object} fontSize={15} opacity={wrong}>
          가장 높은 점수가 엉뚱한 숫자
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '손글씨 숫자 사진 한 장입니다. 정답은 7 이지요' },
          { from: 1 * BEAT, text: '컴퓨터에게 사진은 칸마다 밝기를 적어 둔 표입니다' },
          { from: 2 * BEAT, text: '그 칸들을 한 줄로 길게 펴서 계산 장치에 넣습니다' },
          { from: 3 * BEAT, text: '장치는 숫자마다 점수를 하나씩 냅니다' },
          { from: 4 * BEAT, text: '처음에는 엉뚱합니다. 점수가 가장 높은 것은 1 입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: how wrong ----------

const WRONG_BEATS = 5
const SUM = SCORES.reduce((a, b) => a + b, 0)

/** ten digits sharing one long bar; `answerShare` overrides the answer's share (the rest shrink to fit) */
function ShareBar({ x, y, w, h, grow, hot, answerShare }: { x: number; y: number; w: number; h: number; grow: number; hot: number; answerShare?: number }) {
  const base = SCORES.map((s) => s / SUM)
  const shares =
    answerShare === undefined
      ? base
      : base.map((s, i) => (i === ANSWER ? answerShare : (s / (1 - base[ANSWER])) * (1 - answerShare)))
  let acc = 0
  return (
    <g>
      {shares.map((s, i) => {
        const sx = x + acc * w
        acc += s
        const isAnswer = i === ANSWER
        return (
          <rect
            key={i}
            x={sx}
            y={y}
            width={Math.max(0, s * w * grow - 2)}
            height={h}
            rx={3}
            fill={isAnswer ? ANIM.accent : ANIM.muted}
            opacity={isAnswer ? 0.55 + hot * 0.45 : 0.3}
          />
        )
      })}
    </g>
  )
}

function Wrong({ f }: { f: number }) {
  const share = beat(f, 0, 60)
  const small = beat(f, 1, 30)
  const meterA = beat(f, 2, 60)
  const rowB = beat(f, 3, 50)
  const avg = beat(f, 4, 40)
  const first = 1 - avg
  const BX = 150
  const BW = 560
  const shareB = 0.6
  const shareA = SCORES[ANSWER] / SUM
  const sevenX = BX + SCORES.slice(0, ANSWER).reduce((a, b) => a + b, 0) / SUM * BW
  const bars = [0.9, 0.5, 0.7, 0.3]
  const mean = bars.reduce((a, b) => a + b, 0) / bars.length
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={first}>
          <text x={40} y={98} fill={ANIM.muted} fontSize={14} opacity={share}>
            지금
          </text>
          <ShareBar x={BX} y={80} w={BW} h={26} grow={share} hot={small} />
          <text x={sevenX + (shareA * BW) / 2} y={132} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={small}>
            7 의 비율
          </text>
          <g opacity={meterA}>
            <text x={40} y={168} fill={ANIM.muted} fontSize={14}>
              틀린 정도
            </text>
            <rect x={BX} y={154} width={BW} height={14} rx={5} fill={ANIM.border} />
            <rect x={BX} y={154} width={BW * 0.9 * meterA} height={14} rx={5} fill={ANIM.object} />
          </g>
          <g opacity={rowB}>
            <text x={40} y={218} fill={ANIM.muted} fontSize={14}>
              잘 맞힌 뒤
            </text>
            <ShareBar x={BX} y={200} w={BW} h={26} grow={rowB} hot={1} answerShare={shareB} />
            <text x={40} y={268} fill={ANIM.muted} fontSize={14}>
              틀린 정도
            </text>
            <rect x={BX} y={254} width={BW} height={14} rx={5} fill={ANIM.border} />
            <rect x={BX} y={254} width={BW * 0.2 * rowB} height={14} rx={5} fill={ANIM.object} />
          </g>
        </g>
        <g opacity={avg}>
          {bars.map((v, i) => (
            <g key={i}>
              <rect x={160 + i * 70} y={250 - v * 160} width={44} height={v * 160 * avg} rx={3} fill={ANIM.object} opacity={0.7} />
              <Photo x={162 + i * 70} y={262} cell={5} opacity={0.8} />
            </g>
          ))}
          <Arrow d={line(450, 170, 540, 170)} t={avg} color={ANIM.accent} />
          <rect x={560} y={250 - mean * 160} width={60} height={mean * 160 * avg} rx={3} fill={ANIM.object} />
          <text x={590} y={278} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            평균
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '점수를 합이 1 인 비율로 바꿉니다' },
          { from: 1 * BEAT, text: '정답 7 의 비율은 아주 작습니다' },
          { from: 2 * BEAT, text: '정답의 비율이 작을수록 크게 틀렸다고 칩니다' },
          { from: 3 * BEAT, text: '정답에 비율이 몰리면 틀린 정도는 작아집니다' },
          { from: 4 * BEAT, text: '사진이 여러 장이면 장마다 구한 값을 평균합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: turning the knobs ----------

const KNOB_BEATS = 6
const KNOBS = Array.from({ length: 12 }, (_, i) => ({
  cx: 305 + (i % 4) * 63,
  cy: 115 + Math.floor(i / 4) * 60,
  base: ((i * 47) % 120) - 60,
  dir: [1, -1, 1, 1, -1, -1, 1, -1, 1, -1, 1, 1][i],
}))

function Knobs({ f }: { f: number }) {
  const knobsIn = beat(f, 0, 40)
  const back = beat(f, 1, 60)
  const dirs = beat(f, 2, 40)
  const turn = fade(f, 3 * BEAT, 3 * BEAT + 70)
  const better = beat(f, 4, 60)
  const device = 1 - beat(f, 5, 20)
  const avgIn = beat(f, 5, 30)
  const avgArrow = fade(f, 5 * BEAT + 50, 5 * BEAT + 90)
  const bars = SCORES.map((v, i) => (i === ANSWER ? 0.12 + 0.2 * better : v))
  const dy = [-34, 8, 40]
  const meanDy = dy.reduce((a, b) => a + b, 0) / dy.length
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={device}>
          <Photo x={50} y={134} cell={12} opacity={knobsIn} />
          <Arrow d={line(142, 178, 262, 178)} t={knobsIn} color={ANIM.muted} width={1.5} />
          <rect x={268} y={70} width={262} height={190} rx={12} fill={ANIM.card} stroke={ANIM.border} opacity={knobsIn} />
          {KNOBS.map((k, i) => {
            const a = ((k.base + k.dir * 18 * turn - 90) * Math.PI) / 180
            return (
              <g key={i} opacity={knobsIn}>
                <circle cx={k.cx} cy={k.cy} r={17} fill={ANIM.bg} stroke={ANIM.muted} strokeWidth={1.5} />
                <line x1={k.cx} y1={k.cy} x2={k.cx + Math.cos(a) * 14} y2={k.cy + Math.sin(a) * 14} stroke={ANIM.text} strokeWidth={2.5} strokeLinecap="round" />
                <g opacity={dirs * (1 - turn * 0.6)}>
                  <Arrow d={k.dir > 0 ? line(k.cx + 27, k.cy + 10, k.cx + 27, k.cy - 10) : line(k.cx + 27, k.cy - 10, k.cx + 27, k.cy + 10)} t={dirs} color={k.dir > 0 ? ANIM.accent : ANIM.object} width={2} />
                </g>
              </g>
            )
          })}
          <Arrow d={line(540, 178, 586, 178)} t={knobsIn} color={ANIM.muted} width={1.5} />
          <Bars x={592} y={90} w={170} h={120} vals={bars} hot={1} label={1} ghost={better > 0 ? 0.12 : undefined} />
          <Arrow d={arc(580, 62, 280, 62, -10)} t={back} color={ANIM.accent} width={2} />
          <text x={430} y={50} textAnchor="middle" fill={ANIM.accent} fontSize={13} opacity={back}>
            거꾸로 알려 주기
          </text>
        </g>
        <g opacity={avgIn}>
          {dy.map((d, i) => (
            <g key={i}>
              <Photo x={100} y={90 + i * 72} cell={8} />
              <Arrow d={line(170, 118 + i * 72, 330, 118 + i * 72 + d)} t={avgIn} color={ANIM.muted} width={1.5} />
            </g>
          ))}
          <Arrow d={line(430, 190, 640, 190 + meanDy)} t={avgArrow} color={ANIM.accent} width={5} />
          <text x={535} y={168} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={avgArrow}>
            평균 방향
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '계산 장치 안에는 돌릴 수 있는 손잡이가 아주 많습니다' },
          { from: 1 * BEAT, text: '손잡이마다 돌릴 방향을 틀린 정도에서 거꾸로 계산합니다' },
          { from: 2 * BEAT, text: '손잡이마다 돌릴 방향이 다릅니다' },
          { from: 3 * BEAT, text: '그 방향으로 아주 조금만 돌립니다' },
          { from: 4 * BEAT, text: '돌리고 나면 7 의 점수가 조금 올라갑니다' },
          { from: 5 * BEAT, text: '한 장만 보면 방향이 제각각이어서, 여러 장의 평균 방향으로 돌립니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: lap after lap, and when to stop ----------

const LAP_BEATS = 5
const CH = { x: 440, y: 76, w: 320, h: 190 }
const trainAt = (t: number) => 0.05 + 0.85 * Math.exp(-3.4 * t)
const checkAt = (t: number) => 0.15 + 0.8 * Math.exp(-4 * t) + 0.9 * Math.max(0, t - 0.45) ** 2
const T_MIN = (() => {
  let best = 0
  for (let t = 0; t <= 1; t += 0.005) if (checkAt(t) < checkAt(best)) best = t
  return best
})()
const curve = (fn: (t: number) => number) =>
  Array.from({ length: 61 }, (_, i) => {
    const t = i / 60
    return `${i === 0 ? 'M' : 'L'} ${CH.x + t * CH.w} ${CH.y + CH.h - fn(t) * CH.h}`
  }).join(' ')

function Laps({ f }: { f: number }) {
  const litSeq = (k: number) => (f >= BEAT + k * 28 && f < BEAT + (k + 1) * 28 ? 1 : 0)
  const chart = beat(f, 2, 20)
  const trainT = fade(f, 2 * BEAT, 3 * BEAT - 10)
  const checkT = fade(f, 3 * BEAT, 4 * BEAT - 10)
  const stop = beat(f, 4, 30)
  const stopX = CH.x + T_MIN * CH.w
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Cycle x={50} y={96} lit={[litSeq(0), litSeq(1), litSeq(2), litSeq(3)]} opacity={beat(f, 0, 30)} />
        {[2, 1, 0].map((k) => (
          <g key={k} opacity={beat(f, 0, 30)}>
            <rect x={185 + k * 6} y={152 - k * 6} width={50} height={36} rx={5} fill={ANIM.card} stroke={ANIM.border} />
          </g>
        ))}
        <g opacity={chart}>
          <line x1={CH.x} y1={CH.y} x2={CH.x} y2={CH.y + CH.h} stroke={ANIM.border} />
          <line x1={CH.x} y1={CH.y + CH.h} x2={CH.x + CH.w} y2={CH.y + CH.h} stroke={ANIM.border} />
          <text x={CH.x} y={CH.y - 10} fill={ANIM.muted} fontSize={13}>
            틀린 정도
          </text>
          <text x={CH.x + CH.w} y={CH.y + CH.h + 44} textAnchor="end" fill={ANIM.muted} fontSize={13}>
            한 바퀴씩 지날수록
          </text>
        </g>
        <path d={curve(trainAt)} fill="none" stroke={ANIM.accent} strokeWidth={2.5} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - trainT} />
        <path d={curve(checkAt)} fill="none" stroke={ANIM.object} strokeWidth={2.5} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - checkT} />
        <g opacity={trainT > 0.05 ? 1 : 0}>
          <text x={CH.x + CH.w - 6} y={CH.y + 28} textAnchor="end" fill={ANIM.accent} fontSize={13}>
            연습한 사진
          </text>
        </g>
        <g opacity={beat(f, 3, 30)}>
          <text x={CH.x + CH.w - 6} y={CH.y + 50} textAnchor="end" fill={ANIM.object} fontSize={13}>
            처음 보는 사진
          </text>
        </g>
        <g opacity={stop}>
          <line x1={stopX} y1={CH.y + 10} x2={stopX} y2={CH.y + CH.h} stroke={ANIM.text} strokeDasharray="4 4" />
          <text x={stopX} y={CH.y + CH.h + 22} textAnchor="middle" fill={ANIM.text} fontSize={14} fontWeight={600}>
            여기서 멈춤
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '사진 한 묶음으로 네 단계를 한 바퀴 진행합니다' },
          { from: 1 * BEAT, text: '다음 묶음으로 같은 한 바퀴를 또 진행합니다' },
          { from: 2 * BEAT, text: '한 바퀴를 반복할수록 틀린 정도가 줄어듭니다' },
          { from: 3 * BEAT, text: '연습에 쓴 사진만 잘 맞히면 곤란해서 처음 보는 사진으로도 재 봅니다' },
          { from: 4 * BEAT, text: '처음 보는 사진에서 다시 나빠지기 시작하면 거기서 멈춥니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: the same lap for a robot ----------

const ROBOT_BEATS = 7

function Robot({ f }: { f: number }) {
  const a = show(f, 0, 2)
  const b = show(f, 2, 3)
  const c = show(f, 3, 4)
  const d = show(f, 4, 5)
  const e = show(f, 5, 6)
  const g = show(f, 6, 99)
  const human = beat(f, 1, 40)
  const diff = fade(f, BEAT + 60, BEAT + 100)
  const eq = fade(f, 2 * BEAT + 50, 2 * BEAT + 100)
  const dots = Math.floor(fade(f, 3 * BEAT, 4 * BEAT - 10) * 100)
  const split = fade(f, 4 * BEAT + 55, 4 * BEAT + 85)
  const CELL = 30
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {/* beats 0-1: a camera frame goes in, a motion comes out, the demonstration is the answer */}
        <g opacity={a}>
          {Array.from({ length: 4 }, (_, r) =>
            Array.from({ length: 6 }, (_, k) => (
              <rect key={`${r}-${k}`} x={50 + k * CELL} y={90 + r * CELL} width={CELL - 2} height={CELL - 2} rx={3} fill={ANIM.card} stroke={ANIM.border} />
            )),
          )}
          <rect x={50 + 4 * CELL + 6} y={90 + CELL + 6} width={18} height={18} rx={2} fill={ANIM.object} />
          <g stroke={ANIM.text} strokeWidth={3} strokeLinecap="round">
            <line x1={50 + 1 * CELL + 8} y1={90 + 3 * CELL + 6} x2={50 + 1 * CELL + 8} y2={90 + 3 * CELL + 24} />
            <line x1={50 + 1 * CELL + 22} y1={90 + 3 * CELL + 6} x2={50 + 1 * CELL + 22} y2={90 + 3 * CELL + 24} />
          </g>
          <text x={140} y={78} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            로봇 카메라 장면
          </text>
          <Arrow d={line(238, 150, 296, 150)} t={1} color={ANIM.muted} width={1.5} />
          <Chip x={300} y={115} w={110} h={70} label="계산 장치" size={18} />
          <Arrow d={line(414, 150, 506, 150)} t={1} color={ANIM.muted} width={1.5} />
          <Chip x={510} y={127} w={130} h={46} label="장치가 낸 동작" size={15} />
          <g opacity={human}>
            <Chip x={510} y={207} w={130} h={46} label="사람이 시연한 동작" size={14} lit={1} />
            <Arrow d={line(575, 178, 575, 203)} t={diff} color={ANIM.object} width={2} head={false} />
            <text x={655} y={196} fill={ANIM.object} fontSize={13} opacity={diff}>
              이 차이
            </text>
          </g>
        </g>
        {/* beat 2: values of very different size are brought to a similar size */}
        <g opacity={b}>
          <text x={120} y={118} fill={ANIM.text} fontSize={16}>
            관절 각도
          </text>
          <rect x={290} y={104} width={40 + 110 * eq} height={18} rx={5} fill={ANIM.accent} />
          <text x={120} y={188} fill={ANIM.text} fontSize={16}>
            집게 벌림
          </text>
          <rect x={290} y={174} width={340 - 190 * eq} height={18} rx={5} fill={ANIM.object} />
          <text x={400} y={240} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={eq}>
            비슷한 크기로 맞춰서 넣기
          </text>
        </g>
        {/* beat 3: the lap is repeated a great many times */}
        <g opacity={c}>
          {Array.from({ length: 100 }, (_, i) => (
            <circle key={i} cx={125 + (i % 20) * 30} cy={95 + Math.floor(i / 20) * 34} r={7} fill={i < dots ? ANIM.accent : ANIM.card} stroke={i < dots ? ANIM.accent : ANIM.border} opacity={i < dots ? 0.85 : 1} />
          ))}
          <text x={400} y={290} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            점 하나 = 한 바퀴
          </text>
        </g>
        {/* beat 4: the batch that does not fit in memory is split */}
        <g opacity={d}>
          <rect x={120} y={84} width={300} height={150} rx={10} fill="none" stroke={ANIM.muted} strokeWidth={1.5} />
          <text x={270} y={72} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            장치의 기억 공간
          </text>
          <rect x={140} y={120} width={340} height={80} rx={8} fill={ANIM.object} opacity={0.75 * (1 - split)} />
          <text x={310} y={166} textAnchor="middle" fill={ANIM.bg} fontSize={16} fontWeight={600} opacity={1 - split}>
            한 묶음 통째로
          </text>
          <g opacity={split}>
            <rect x={140} y={120} width={150} height={80} rx={8} fill={ANIM.accent} opacity={0.85} />
            <text x={215} y={166} textAnchor="middle" fill={ANIM.bg} fontSize={15} fontWeight={600}>
              절반
            </text>
            <rect x={470} y={120} width={150} height={80} rx={8} fill="none" stroke={ANIM.accent} strokeDasharray="5 4" />
            <text x={545} y={166} textAnchor="middle" fill={ANIM.accent} fontSize={15}>
              나머지 절반
            </text>
            <Arrow d={line(466, 160, 440, 160)} t={split} color={ANIM.accent} width={1.5} head={false} />
            <text x={545} y={222} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
              다음에 이어서
            </text>
          </g>
        </g>
        {/* beat 5: the name */}
        <g opacity={e}>
          <Cycle x={225} y={86} opacity={1} />
          <text x={360} y={169} textAnchor="middle" fill={ANIM.accent} fontSize={19} fontWeight={600}>
            training loop
          </text>
        </g>
        {/* beat 6: which saved model to keep */}
        <g opacity={g}>
          <line x1={120} y1={176} x2={690} y2={176} stroke={ANIM.border} strokeWidth={1.5} />
          {Array.from({ length: 6 }, (_, i) => (
            <Chip key={i} x={140 + i * 100} y={156} w={44} h={40} label="" lit={i === 4 ? 1 : 0} />
          ))}
          <circle cx={140 + 2 * 100 + 22} cy={226} r={6} fill={ANIM.object} />
          <text x={140 + 2 * 100 + 22} y={254} textAnchor="middle" fill={ANIM.object} fontSize={13}>
            틀린 정도가 가장 낮음
          </text>
          <circle cx={140 + 4 * 100 + 22} cy={126} r={6} fill={ANIM.accent} />
          <text x={140 + 4 * 100 + 22} y={108} textAnchor="middle" fill={ANIM.accent} fontSize={13}>
            성공이 가장 많음
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇 학습도 같은 한 바퀴입니다' },
          { from: 0 * BEAT + 60, text: '숫자 사진 자리에 로봇 카메라 장면이 들어갑니다' },
          { from: 1 * BEAT, text: '정답은 사람이 시연한 동작이고, 둘의 차이가 틀린 정도입니다' },
          { from: 2 * BEAT, text: '관절 각도처럼 작은 값과 집게 벌림처럼 큰 값은 크기를 맞춰 넣습니다' },
          { from: 3 * BEAT, text: '이 한 바퀴를 아주 많이 되풀이합니다' },
          { from: 4 * BEAT, text: '모델이 크면 기억 공간이 모자라니, 묶음을 쪼개 나눠 계산합니다' },
          { from: 5 * BEAT, text: '한 바퀴씩 되풀이하는 학습 과정을 training loop 라고 부릅니다' },
          { from: 6 * BEAT, text: '마지막에는 저장해 둔 모델을 실제로 움직여 보고 성공이 많은 것을 고릅니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '사진 입력', beats: PHOTO_BEATS, Scene: Reading },
  { title: '틀린 정도', beats: WRONG_BEATS, Scene: Wrong },
  { title: '손잡이 조정', beats: KNOB_BEATS, Scene: Knobs },
  { title: '되풀이와 멈춤', beats: LAP_BEATS, Scene: Laps },
  { title: '로봇 학습', beats: ROBOT_BEATS, Scene: Robot },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function PytorchMlpIntro() {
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
  component: PytorchMlpIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
