import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole GR00T N1 lesson told without a single number or formula, around one task: "move the cup into the bowl" with a
// humanoid. Too few recordings of a humanoid being driven → stack other kinds of data under them (people's videos, computer-made
// recordings and generated videos, the real ones on top) → videos carry no joint values, so each gets a guessed motion
// (a short code from comparing two scenes, or a guess from a model trained on real recordings) → a two-part model (one part
// reads picture and words slowly, one makes the motion fast and picks what it needs from the first; each robot gets its own
// entrance and exit) → motion made by clearing noise in four steps, run in front-half pieces, and what the extra data buys.
// One beat is one caption; nothing moves that the caption does not talk about. Captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

/** a stick-figure humanoid centred on `cx`, `top` at the head; `hot` rings hands, waist and neck */
function Humanoid({ cx, top, s = 1, hot = 0, opacity = 1 }: { cx: number; top: number; s?: number; hot?: number; opacity?: number }) {
  const hands = [-34, 34]
  return (
    <g opacity={opacity} transform={`translate(${cx} ${top}) scale(${s})`}>
      <g stroke={ANIM.text} strokeWidth={3} strokeLinecap="round" fill="none">
        <circle cx={0} cy={13} r={13} fill={ANIM.card} />
        <line x1={0} y1={28} x2={0} y2={100} />
        <line x1={0} y1={42} x2={-34} y2={88} />
        <line x1={0} y1={42} x2={34} y2={88} />
        <line x1={0} y1={100} x2={-16} y2={150} />
        <line x1={0} y1={100} x2={16} y2={150} />
      </g>
      <g fill="none" stroke={ANIM.accent} strokeWidth={2.5} opacity={hot}>
        {hands.map((x) => (
          <circle key={x} cx={x} cy={88} r={10} />
        ))}
        <circle cx={0} cy={80} r={11} />
        <circle cx={0} cy={28} r={9} />
      </g>
    </g>
  )
}

function Cup({ x, y, opacity = 1 }: { x: number; y: number; opacity?: number }) {
  return <rect x={x} y={y} width={20} height={20} rx={3} fill={ANIM.object} opacity={opacity} />
}

function Bowl({ cx, y, w = 60, opacity = 1 }: { cx: number; y: number; w?: number; opacity?: number }) {
  return <path d={`M ${cx - w / 2} ${y} Q ${cx} ${y + w * 0.75} ${cx + w / 2} ${y}`} fill="none" stroke={ANIM.muted} strokeWidth={3} strokeLinecap="round" opacity={opacity} />
}

// ---------- chapter 1: too few recordings ----------

const HUM = { cx: 120, top: 70 }
const CUP1 = { x: 300, y: 196 }
const BOWL1 = { cx: 470, y: 196 }
const DATA_BEATS = 6

function Scarce({ f }: { f: number }) {
  const task = beat(f, 0, 50)
  const person = fade(f, BEAT, BEAT + 24) * (1 - fade(f, 4 * BEAT - 12, 4 * BEAT + 6))
  const link = beat(f, 1, 50)
  const hot = beat(f, 2)
  const bars = fade(f, 3 * BEAT, 3 * BEAT + 24) * (1 - fade(f, 4 * BEAT - 12, 4 * BEAT + 6))
  const fill = fade(f, 3 * BEAT + 30, 3 * BEAT + 60)
  const others = beat(f, 4) * (1 - fade(f, 5 * BEAT - 12, 5 * BEAT + 6))
  const crossed = fade(f, 4 * BEAT + 30, 4 * BEAT + 60)
  const ask = beat(f, 5)
  const chips = ['팔 하나', '바퀴 달린', '네발']
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Humanoid cx={HUM.cx} top={HUM.top} hot={hot * (1 - fade(f, 4 * BEAT - 12, 4 * BEAT + 6))} opacity={fade(f, 0, 20)} />
        <line x1={240} y1={218} x2={540} y2={218} stroke={ANIM.border} strokeWidth={2} opacity={fade(f, 0, 20)} />
        <Cup x={CUP1.x} y={CUP1.y} opacity={fade(f, 8, 28)} />
        <Bowl cx={BOWL1.cx} y={BOWL1.y} opacity={fade(f, 16, 36)} />
        <Arrow d={arc(CUP1.x + 10, CUP1.y - 12, BOWL1.cx, BOWL1.y - 12, -64)} t={task} color={ANIM.accent} />
        <text x={HUM.cx} y={250} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={hot * (1 - fade(f, 4 * BEAT - 12, 4 * BEAT + 6))}>
          손가락 · 두 팔 · 허리 · 목
        </text>

        {/* beat 1: a person drives it */}
        <g opacity={person}>
          <Humanoid cx={650} top={70} s={0.8} />
          <text x={650} y={212} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            사람
          </text>
        </g>
        <g opacity={person}>
          <Arrow d={arc(612, 112, 160, 104, -56)} t={link} color={ANIM.muted} width={1.5} />
        </g>
        <text x={385} y={80} textAnchor="middle" fill={ANIM.muted} fontSize={14} opacity={link * person}>
          사람이 직접 조종
        </text>

        {/* beat 3: how little was gathered */}
        <g opacity={bars}>
          <text x={540} y={236} fill={ANIM.muted} fontSize={13}>
            필요한 기록
          </text>
          <rect x={540} y={242} width={210} height={12} rx={5} fill="none" stroke={ANIM.border} strokeWidth={1.5} />
          <text x={540} y={278} fill={ANIM.muted} fontSize={13}>
            모은 기록
          </text>
          <rect x={540} y={284} width={210} height={12} rx={5} fill="none" stroke={ANIM.border} strokeWidth={1.5} />
          <rect x={540} y={284} width={16 * fill} height={12} rx={5} fill={ANIM.accent} />
        </g>

        {/* beat 4: other robots' recordings do not fit */}
        <g opacity={others}>
          {chips.map((c, i) => (
            <Chip key={c} x={290 + i * 112} y={60} w={100} h={36} label={c} size={14} />
          ))}
          <Arrow d={line(284, 80, 190, 100)} t={crossed} color={ANIM.muted} width={1.5} head={false} />
          <text x={236} y={98} textAnchor="middle" fill={ANIM.object} fontSize={26} fontWeight={600} opacity={crossed}>
            ×
          </text>
        </g>

        {/* beat 5: the open question */}
        <text x={635} y={175} textAnchor="middle" fill={ANIM.accent} fontSize={96} fontWeight={600} opacity={ask}>
          ?
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '휴머노이드에게 컵을 그릇에 옮기는 일을 가르치고 싶습니다' },
          { from: 1 * BEAT, text: '가르치려면 사람이 로봇을 직접 조종한 기록이 필요합니다' },
          { from: 2 * BEAT, text: '손가락, 두 팔, 허리, 목까지 움직여야 해서 기록 하나 모으기가 무척 힘듭니다' },
          { from: 3 * BEAT, text: '그래서 모은 기록은 필요한 양에 한참 모자랍니다' },
          { from: 4 * BEAT, text: '다른 로봇의 공개 기록은 몸이 달라서 그냥 합칠 수 없습니다' },
          { from: 5 * BEAT, text: '로봇 기록 말고 쓸 수 있는 데이터는 없을까요?' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: stacking other kinds of data ----------

const PYR = { cx: 340, top: 60, base: 296, half: 270 }
const halfAt = (y: number) => ((y - PYR.top) / (PYR.base - PYR.top)) * PYR.half
const LAYERS = [
  { y0: 60, y1: 128 }, // top
  { y0: 128, y1: 212 }, // middle
  { y0: 212, y1: 296 }, // bottom
]
const layerPath = (y0: number, y1: number) => {
  const a = halfAt(y0)
  const b = halfAt(y1)
  return `M ${PYR.cx - a} ${y0} L ${PYR.cx + a} ${y0} L ${PYR.cx + b} ${y1} L ${PYR.cx - b} ${y1} Z`
}
const PYR_BEATS = 5

function Pyramid({ f }: { f: number }) {
  const bottom = beat(f, 0, 40)
  const middle = beat(f, 1, 40)
  const grow = beat(f, 2)
  const top = beat(f, 3, 40)
  const together = beat(f, 4, 40)
  const show = [top, middle, bottom]
  const notes = [
    { y: 108, text: '적지만 진짜', op: top },
    { y: 176, text: '컴퓨터로 늘릴 수 있음', op: middle * (0.55 + 0.45 * grow) },
    { y: 262, text: '관절 값이 없음', op: bottom },
  ]
  const labels = ['진짜 로봇', '컴퓨터 속 기록 · 만든 영상', '사람 영상 · 인터넷 사진과 글']
  const labelY = [112, 176, 260]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {LAYERS.map((l, i) => (
          <g key={i} opacity={show[i]}>
            <path d={layerPath(l.y0, l.y1)} fill={ANIM.card} stroke={together > 0 || (i === 1 && grow > 0.5) ? ANIM.accent : ANIM.border} strokeWidth={1.5 + (i === 1 ? grow : 0) + together} />
            <text x={PYR.cx} y={labelY[i]} textAnchor="middle" fill={ANIM.text} fontSize={i === 0 ? 14 : 15} fontWeight={500}>
              {labels[i]}
            </text>
          </g>
        ))}
        {notes.map((n) => (
          <text key={n.text} x={PYR.cx + PYR.half + 20} y={n.y} fill={ANIM.muted} fontSize={13} opacity={n.op * (1 - together)}>
            {n.text}
          </text>
        ))}
        {/* beat 4: one model learns all three layers */}
        <g opacity={together}>
          <Arrow d={arc(PYR.cx + halfAt(212) - 20, 200, 636, 168, -30)} t={together} color={ANIM.accent} width={1.5} />
          <Arrow d={line(PYR.cx + halfAt(128) - 10, 128, 636, 150)} t={together} color={ANIM.accent} width={1.5} />
          <Arrow d={arc(PYR.cx + halfAt(280) - 20, 280, 636, 180, 30)} t={together} color={ANIM.accent} width={1.5} />
          <Chip x={640} y={136} w={110} h={60} label="한 모델" size={20} lit={1} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '바닥에는 사람이 찍은 영상과 인터넷의 사진, 글이 있습니다' },
          { from: 0 * BEAT + 60, text: '많지만 관절 값이 없습니다' },
          { from: 1 * BEAT, text: '가운데에는 컴퓨터 안에서 만든 로봇 기록과 로봇 영상이 있습니다' },
          { from: 2 * BEAT, text: '사람이 조종하지 않아도 컴퓨터 시간만 들이면 얼마든지 늘어납니다' },
          { from: 3 * BEAT, text: '꼭대기에는 진짜 로봇을 조종한 기록이 있습니다. 적지만 진짜입니다' },
          { from: 4 * BEAT, text: '이렇게 층층이 쌓은 데이터를 한 모델이 함께 배웁니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: giving videos a motion ----------

const SCENE_W = 120
const SCENE_H = 84
const SCENE_A = { x: 40, y: 86 }
const SCENE_B = { x: 200, y: 86 }
const CARD = { x: 520, y: 86, w: 240, h: 84 }
const GUESS_BEATS = 6

function SceneCard({ x, y, cupDone, opacity }: { x: number; y: number; cupDone: boolean; opacity: number }) {
  return (
    <g opacity={opacity}>
      <rect x={x} y={y} width={SCENE_W} height={SCENE_H} rx={8} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
      <Bowl cx={x + 84} y={y + 50} w={44} />
      <Cup x={cupDone ? x + 74 : x + 18} y={cupDone ? y + 28 : y + 50} />
    </g>
  )
}

function Guess({ f }: { f: number }) {
  const frames = fade(f, 0, 24)
  const need = beat(f, 1, 40)
  const code = beat(f, 2, 40)
  const same = beat(f, 3, 40)
  const model = beat(f, 4, 40)
  const filled = beat(f, 5, 40)
  const barH = [30, 46, 24, 54, 38, 20, 44, 32]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <SceneCard x={SCENE_A.x} y={SCENE_A.y} cupDone={false} opacity={frames} />
        <SceneCard x={SCENE_B.x} y={SCENE_B.y} cupDone opacity={frames} />
        <Arrow d={line(SCENE_A.x + SCENE_W + 6, SCENE_A.y + 42, SCENE_B.x - 6, SCENE_B.y + 42)} t={frames} color={ANIM.muted} width={1.5} />
        <text x={SCENE_A.x + SCENE_W / 2} y={SCENE_A.y + SCENE_H + 20} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={frames}>
          지금
        </text>
        <text x={SCENE_B.x + SCENE_W / 2} y={SCENE_B.y + SCENE_H + 20} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={frames}>
          나중
        </text>

        {/* the joint values a video lacks */}
        <g opacity={frames}>
          <rect x={CARD.x} y={CARD.y} width={CARD.w} height={CARD.h} rx={10} fill={ANIM.card} stroke={filled > 0 ? ANIM.accent : ANIM.border} strokeWidth={1.5} strokeDasharray={filled > 0.5 ? undefined : '6 4'} />
          <text x={CARD.x + CARD.w / 2} y={CARD.y + 24} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            두 장면 사이의 관절 값
          </text>
          <text x={CARD.x + CARD.w / 2} y={CARD.y + 58} textAnchor="middle" fill={ANIM.muted} fontSize={15} opacity={1 - filled}>
            비어 있음
          </text>
          {barH.map((h, i) => (
            <rect key={i} x={CARD.x + 28 + i * 24} y={CARD.y + CARD.h - 10 - h * 0.9 * filled} width={14} height={h * 0.9 * filled} rx={3} fill={ANIM.accent} opacity={0.85} />
          ))}
        </g>
        <Arrow d={arc(SCENE_B.x + SCENE_W + 8, SCENE_B.y + 20, CARD.x - 8, CARD.y + 20, -24)} t={need} color={ANIM.accent} width={1.5} />
        <text x={420} y={82} textAnchor="middle" fill={ANIM.accent} fontSize={13} opacity={need * (1 - code)}>
          이 사이의 동작이 정답
        </text>

        {/* method 1: a short code from comparing the two scenes */}
        <g opacity={code}>
          <Arrow d={line(SCENE_A.x + 60, SCENE_A.y + SCENE_H + 28, 240, 232)} t={code} color={ANIM.muted} width={1.5} />
          <Arrow d={line(SCENE_B.x + 60, SCENE_B.y + SCENE_H + 28, 290, 232)} t={code} color={ANIM.muted} width={1.5} />
          <Chip x={200} y={236} w={150} h={46} label="움직임 암호" size={16} lit={same * 0.6 + 0.4} />
        </g>
        <g opacity={same}>
          <Chip x={40} y={222} w={100} h={34} label="사람 영상" size={14} />
          <Chip x={40} y={266} w={100} h={34} label="로봇 영상" size={14} />
          <Arrow d={line(146, 239, 196, 252)} t={same} color={ANIM.accent} width={1.5} />
          <Arrow d={line(146, 283, 196, 270)} t={same} color={ANIM.accent} width={1.5} />
        </g>

        {/* method 2: a model trained on real recordings guesses the motion */}
        <g opacity={model}>
          <Arrow d={arc(SCENE_B.x + 100, SCENE_B.y + SCENE_H + 28, 540, 232, 10)} t={model} color={ANIM.muted} width={1.5} />
          <Chip x={500} y={236} w={230} h={46} label="진짜 기록으로 익힌 모델" size={15} lit={0.6} />
        </g>
        <Arrow d={line(615, 232, 615, CARD.y + CARD.h + 6)} t={filled} color={ANIM.accent} />
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '그런데 영상에는 관절을 어떻게 움직였는지가 적혀 있지 않습니다' },
          { from: 1 * BEAT, text: '배우려면 한 장면에서 다음 장면으로 가는 동작이 정답으로 필요합니다' },
          { from: 2 * BEAT, text: '첫 방법은 두 장면을 비교해 움직임을 짧은 암호로 요약하는 것입니다' },
          { from: 3 * BEAT, text: '사람 영상이든 로봇 영상이든 같은 움직임이면 비슷한 암호가 나옵니다' },
          { from: 4 * BEAT, text: '둘째 방법은 진짜 기록으로 익힌 모델이 두 장면 사이의 동작을 짐작합니다' },
          { from: 5 * BEAT, text: '이렇게 붙인 동작이 영상의 정답이 되어 영상도 학습에 쓸 수 있습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: a model in two parts ----------

const PART_A = { x: 210, y: 70, w: 150, h: 130 }
const PART_B = { x: 440, y: 70, w: 150, h: 130 }
const TOKENS = [0, 1, 2, 3, 4]
const TOKEN_W = [1, 4.5, 1, 3, 1] // how much the hand part takes from each piece of understanding
const MODEL_BEATS = 7

function TwoParts({ f }: { f: number }) {
  const parts = beat(f, 0, 40)
  const inputs = beat(f, 1, 30)
  const reads = beat(f, 1, 60)
  const hand = beat(f, 2, 40)
  const pick = beat(f, 3, 50)
  const oneWay = beat(f, 4, 40)
  const late = 1 - fade(f, 5 * BEAT, 5 * BEAT + 20)
  const robots = beat(f, 5, 40)
  const doors = beat(f, 6, 40)
  const outBars = [34, 52, 26, 60, 40, 22]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={parts}>
          <rect x={PART_A.x} y={PART_A.y} width={PART_A.w} height={PART_A.h} rx={12} fill={ANIM.card} stroke={inputs > 0.3 ? ANIM.accent : ANIM.border} strokeWidth={1.5 + inputs * 0.5} />
          <text x={PART_A.x + 56} y={PART_A.y + 56} textAnchor="middle" fill={ANIM.text} fontSize={16} fontWeight={500}>
            눈·말 담당
          </text>
          <text x={PART_A.x + 56} y={PART_A.y + 78} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            천천히
          </text>
          <rect x={PART_B.x} y={PART_B.y} width={PART_B.w} height={PART_B.h} rx={12} fill={ANIM.card} stroke={hand > 0.3 ? ANIM.accent : ANIM.border} strokeWidth={1.5 + hand * 0.5} />
          <text x={PART_B.x + PART_B.w / 2} y={PART_B.y + 56} textAnchor="middle" fill={ANIM.text} fontSize={16} fontWeight={500}>
            손 담당
          </text>
          <text x={PART_B.x + PART_B.w / 2} y={PART_B.y + 78} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={hand}>
            빠르게
          </text>
        </g>

        {/* beat 1: picture and words go in; the first part turns them into pieces of understanding */}
        <g opacity={inputs * late}>
          <rect x={40} y={78} width={130} height={80} rx={8} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          <Bowl cx={125} y={126} w={44} />
          <Cup x={62} y={122} />
          <Chip x={40} y={174} w={130} h={34} label="컵을 그릇에 옮겨" size={12} />
          <Arrow d={line(176, 118, 206, 118)} t={inputs} color={ANIM.muted} width={1.5} />
          <Arrow d={line(176, 191, 206, 191)} t={inputs} color={ANIM.muted} width={1.5} />
        </g>
        <g opacity={reads * late}>
          {TOKENS.map((i) => (
            <rect key={i} x={330} y={PART_A.y + 16 + i * 22} width={20} height={16} rx={3} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={1.5} />
          ))}
        </g>

        {/* beat 2: the hand part makes motion */}
        <g opacity={hand * late}>
          {outBars.map((h, i) => (
            <rect key={i} x={640 + i * 18} y={200 - h * hand} width={12} height={h * hand} rx={3} fill={ANIM.accent} opacity={0.85} />
          ))}
          <text x={694} y={222} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            팔과 손의 움직임
          </text>
          <Arrow d={line(596, 135, 632, 135)} t={hand} color={ANIM.accent} width={1.5} />
        </g>

        {/* beat 3: it takes only what it needs, thick where needed */}
        <g opacity={pick * late}>
          {TOKENS.map((i) => (
            <Arrow key={i} d={line(436, PART_A.y + 24 + i * 22, 356, PART_A.y + 24 + i * 22)} t={pick} color={TOKEN_W[i] > 2 ? ANIM.accent : ANIM.muted} width={1 + TOKEN_W[i]} />
          ))}
        </g>

        {/* beat 4: the first part never looks at the motion */}
        <g opacity={oneWay * late * (1 - fade(f, 5 * BEAT, 5 * BEAT + 20))}>
          <Arrow d={arc(700, 232, 285, 210, 52)} t={oneWay} color={ANIM.muted} width={1.5} />
          <text x={492} y={256} textAnchor="middle" fill={ANIM.object} fontSize={28} fontWeight={600}>
            ×
          </text>
        </g>

        {/* beat 5: robots with different numbers of joints */}
        <g opacity={robots}>
          <text x={60} y={232} fill={ANIM.muted} fontSize={13}>
            로봇 A
          </text>
          {Array.from({ length: 6 }, (_, i) => (
            <rect key={i} x={60 + i * 12} y={266 - (14 + ((i * 7) % 12))} width={8} height={14 + ((i * 7) % 12)} rx={2} fill={ANIM.muted} />
          ))}
          <text x={60} y={292} fill={ANIM.muted} fontSize={13}>
            로봇 B
          </text>
          {Array.from({ length: 14 }, (_, i) => (
            <rect key={i} x={120 + i * 12} y={296 - (12 + ((i * 5) % 14))} width={8} height={12 + ((i * 5) % 14)} rx={2} fill={ANIM.muted} />
          ))}
        </g>

        {/* beat 6: each robot has its own entrance and exit around the shared parts */}
        <g opacity={doors}>
          <Chip x={380} y={226} w={76} h={30} label="A 입구" size={13} color={ANIM.object} />
          <Chip x={380} y={268} w={76} h={30} label="B 입구" size={13} color={ANIM.object} />
          <Chip x={574} y={226} w={76} h={30} label="A 출구" size={13} color={ANIM.object} />
          <Chip x={574} y={268} w={76} h={30} label="B 출구" size={13} color={ANIM.object} />
          <Arrow d={line(206, 250, 376, 241)} t={doors} color={ANIM.muted} width={1.5} />
          <Arrow d={line(260, 280, 376, 283)} t={doors} color={ANIM.muted} width={1.5} />
          <Arrow d={line(440, 224, 480, 204)} t={doors} color={ANIM.accent} width={1.5} />
          <Arrow d={line(440, 270, 500, 204)} t={doors} color={ANIM.accent} width={1.5} />
          <Arrow d={line(540, 204, 590, 224)} t={doors} color={ANIM.accent} width={1.5} />
          <Arrow d={line(560, 204, 610, 266)} t={doors} color={ANIM.accent} width={1.5} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '이 모델은 눈과 말을 맡는 부분과 손을 맡는 부분으로 나뉩니다' },
          { from: 1 * BEAT, text: '앞부분은 사진과 "컵을 그릇에 옮겨" 를 읽고 무엇을 할지 천천히 이해합니다' },
          { from: 2 * BEAT, text: '뒷부분은 그 이해를 바탕으로 팔과 손의 움직임을 빠르게 만듭니다' },
          { from: 3 * BEAT, text: '이해한 내용 가운데 지금 필요한 것만 골라 가져옵니다' },
          { from: 4 * BEAT, text: '앞부분은 뒷부분의 출력을 입력으로 받지 않습니다' },
          { from: 5 * BEAT, text: '로봇마다 관절 수가 달라서 움직임을 적은 숫자의 길이도 다릅니다' },
          { from: 6 * BEAT, text: '그래서 로봇마다 입구와 출구를 따로 두고, 가운데는 모두 함께 씁니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: clearing noise, then what the extra data buys ----------

const DOTS = 16
const dotX = (i: number) => 70 + i * 44
const dotY = (i: number) => 140 + 30 * Math.sin(i * 0.45)
const NOISE = [
  [10, -38], [-14, 30], [8, 44], [-6, -30], [16, 20], [-10, -44], [12, 36], [-16, -24],
  [6, 40], [-12, -36], [14, 28], [-8, -42], [10, 34], [-14, -20], [8, 44], [-6, -32],
]
const FINISH_BEATS = 7

function Finish({ f }: { f: number }) {
  const p = fade(f, BEAT + 10, 3 * BEAT - 10)
  const k = p * 4
  const base = Math.min(3, Math.floor(k))
  const eased = p >= 1 ? 4 : base + Math.min(1, (k - base) * 2.5)
  const scale = 1 - eased / 4
  const motionOp = 1 - fade(f, 4 * BEAT, 4 * BEAT + 14)
  const steps = beat(f, 1) * (1 - fade(f, 3 * BEAT, 3 * BEAT + 14))
  const line1 = fade(f, 2 * BEAT, 2 * BEAT + 40)
  const chunk = beat(f, 3)
  const runP = fade(f, 3 * BEAT + 30, 3 * BEAT + 110)
  const runCount = Math.floor(8 * runP)
  const calcP = fade(f, 3 * BEAT + 20, 3 * BEAT + 70)
  const results = fade(f, 4 * BEAT, 4 * BEAT + 14) * (1 - fade(f, 5 * BEAT, 5 * BEAT + 14))
  const names = beat(f, 5)
  const pts = Array.from({ length: DOTS }, (_, i) => ({ x: dotX(i) + NOISE[i][0] * scale, y: dotY(i) + NOISE[i][1] * scale }))
  const curve = pts.map((q, i) => `${i ? 'L' : 'M'} ${q.x} ${q.y}`).join(' ')
  const val = (v: number) => (v / 80) * 190
  const base0 = 280
  const bar = (x: number, v: number, color: string, from: number) => {
    const h = val(v) * fade(f, from, from + 40)
    return <rect x={x} y={base0 - h} width={56} height={h} rx={5} fill={color} />
  }
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {/* beats 0 - 3: noise, cleared in steps */}
        <g opacity={motionOp * fade(f, 0, 20)}>
          <path d={curve} fill="none" stroke={ANIM.accent} strokeWidth={2} opacity={line1 * 0.8} />
          {pts.map((q, i) => (
            <circle key={i} cx={q.x} cy={q.y} r={5} fill={eased >= 4 ? ANIM.accent : ANIM.muted} />
          ))}
        </g>
        <g opacity={steps}>
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={330 + i * 34} y={252} width={28} height={16} rx={4} fill={eased > i + 0.5 ? ANIM.accent : ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          ))}
          <text x={320} y={265} textAnchor="end" fill={ANIM.muted} fontSize={13}>
            걷어 내는 단계
          </text>
        </g>

        {/* beat 3: run the front half, compute the next piece meanwhile */}
        <g opacity={chunk * motionOp}>
          <text x={70} y={196} fill={ANIM.muted} fontSize={13}>
            움직임 덩어리를 실행하는 중
          </text>
          {Array.from({ length: DOTS }, (_, i) => (
            <rect key={i} x={70 + i * 41} y={204} width={36} height={22} rx={4} fill={i < runCount ? ANIM.accent : ANIM.card} stroke={i < 8 ? ANIM.accent : ANIM.border} strokeWidth={1.5} opacity={i < 8 ? 1 : 0.55} />
          ))}
          <text x={70} y={248} fill={ANIM.muted} fontSize={13}>
            그동안 다음 덩어리를 계산
          </text>
          <rect x={70} y={256} width={8 * 41 - 5} height={14} rx={5} fill="none" stroke={ANIM.border} strokeWidth={1.5} />
          <rect x={70} y={256} width={(8 * 41 - 5) * calcP} height={14} rx={5} fill={ANIM.muted} />
        </g>

        {/* beat 4: how much extra data helps */}
        <g opacity={results}>
          <rect x={70} y={56} width={12} height={12} rx={3} fill={ANIM.muted} />
          <text x={90} y={67} fill={ANIM.muted} fontSize={13}>
            처음부터 배운 모델
          </text>
          <rect x={290} y={56} width={12} height={12} rx={3} fill={ANIM.accent} />
          <text x={310} y={67} fill={ANIM.muted} fontSize={13}>
            먼저 쌓은 데이터로 배운 모델
          </text>
          <line x1={150} y1={base0} x2={650} y2={base0} stroke={ANIM.border} strokeWidth={1.5} />
          <line x1={150} y1={base0 - val(46.4)} x2={650} y2={base0 - val(46.4)} stroke={ANIM.muted} strokeWidth={1} strokeDasharray="5 4" opacity={fade(f, 4 * BEAT + 70, 4 * BEAT + 100)} />
          {bar(194, 10.2, ANIM.muted, 4 * BEAT + 20)}
          {bar(270, 42.6, ANIM.accent, 4 * BEAT + 20)}
          {bar(474, 46.4, ANIM.muted, 4 * BEAT + 70)}
          {bar(550, 76.8, ANIM.accent, 4 * BEAT + 70)}
          <text x={270} y={302} textAnchor="middle" fill={ANIM.text} fontSize={14}>
            시연 조금
          </text>
          <text x={550} y={302} textAnchor="middle" fill={ANIM.text} fontSize={14} opacity={fade(f, 4 * BEAT + 70, 4 * BEAT + 90)}>
            시연 전부
          </text>
        </g>

        {/* beat 5: the names */}
        <g opacity={names}>
          <path d="M 140 96 L 60 210 L 220 210 Z" fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          <line x1={100} y1={153} x2={180} y2={153} stroke={ANIM.border} strokeWidth={1.5} />
          <text x={140} y={238} textAnchor="middle" fill={ANIM.text} fontSize={16} fontWeight={500}>
            data pyramid
          </text>
          <Arrow d={line(236, 150, 306, 150)} t={names} color={ANIM.muted} width={1.5} />
          <Chip x={312} y={118} w={180} h={64} label="GR00T N1" size={26} lit={1} />
          <Arrow d={line(498, 150, 568, 150)} t={names} color={ANIM.accent} width={1.5} />
          {Array.from({ length: 6 }, (_, i) => (
            <rect key={i} x={580 + i * 22} y={196 - [34, 52, 26, 60, 40, 22][i]} width={14} height={[34, 52, 26, 60, 40, 22][i]} rx={3} fill={ANIM.accent} opacity={0.85} />
          ))}
          <text x={642} y={222} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            로봇의 움직임
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '움직임은 흐릿한 잡음에서 시작합니다' },
          { from: 1 * BEAT, text: '그 잡음을 네 번에 나눠 조금씩 걷어 냅니다' },
          { from: 2 * BEAT, text: '걷어 낼수록 움직임이 또렷해집니다' },
          { from: 2 * BEAT + 60, text: '이 방식을 flow matching 이라고 부릅니다' },
          { from: 3 * BEAT, text: '만든 움직임은 앞부분만 실행하고, 그동안 다음 움직임을 계산합니다' },
          { from: 4 * BEAT, text: '시연이 적을 때 먼저 쌓은 데이터로 배운 모델이 훨씬 잘합니다' },
          { from: 5 * BEAT, text: '이 모델이 GR00T N1 입니다' },
          { from: 6 * BEAT, text: '층층이 쌓은 데이터는 data pyramid 라고 부릅니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '모자란 데이터', beats: DATA_BEATS, Scene: Scarce },
  { title: '데이터 층', beats: PYR_BEATS, Scene: Pyramid },
  { title: '영상의 동작 보충', beats: GUESS_BEATS, Scene: Guess },
  { title: '두 부분의 모델', beats: MODEL_BEATS, Scene: TwoParts },
  { title: '동작 생성', beats: FINISH_BEATS, Scene: Finish },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function GrootIntro() {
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
  component: GrootIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
