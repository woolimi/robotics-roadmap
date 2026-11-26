import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole tokenizer lesson told without a single number, so that someone meeting it for the first time can follow:
// a model can only calculate, so words must become numbers → how to cut a sentence (letters, words, in between) →
// BPE as "glue letters that keep appearing side by side into one lump and add the lump to the dictionary, then repeat" →
// why a language trained mostly on English cuts Korean into more pieces → how a robot's motion gets cut into pieces the
// same way (bins, then waves + gluing = FAST). One beat is one caption; nothing moves that the caption does not talk
// about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

// ---------- chapter 1: words become numbers ----------

const SENT = ['빨간', '컵', '집어']
const SENT_X = [60, 170, 280]
const SENT_Y = 116
const NUM_BEATS = 7

function Numbers({ f }: { f: number }) {
  const sentence = beat(f, 0)
  const model = beat(f, 1)
  const blocked = beat(f, 2, 40)
  const split = beat(f, 3, 30)
  const tags = beat(f, 4, 30)
  const toModel = fade(f, 4 * BEAT + 50, 4 * BEAT + 90)
  const names = beat(f, 5)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <text x={60} y={146} fill={ANIM.text} fontSize={28} opacity={sentence * (1 - split)}>
          "빨간 컵 집어"
        </text>
        <g opacity={model}>
          <Chip x={600} y={SENT_Y} w={130} label="모델" />
          <text x={665} y={SENT_Y + 72} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            곱하기 · 더하기만 함
          </text>
        </g>
        <g opacity={1 - split}>
          <Arrow d={line(340, 139, 590, 139)} t={blocked} color={ANIM.muted} />
          <g opacity={blocked > 0.9 ? 1 : 0}>
            <line x1={440} y1={119} x2={480} y2={159} stroke={ANIM.object} strokeWidth={4} strokeLinecap="round" />
            <line x1={480} y1={119} x2={440} y2={159} stroke={ANIM.object} strokeWidth={4} strokeLinecap="round" />
          </g>
        </g>
        {SENT.map((w, i) => (
          <Chip key={w} x={SENT_X[i]} y={SENT_Y} label={w} opacity={split} />
        ))}
        {SENT.map((w, i) => (
          <g key={w} opacity={tags}>
            <rect x={SENT_X[i]} y={176} width={88} height={28} rx={8} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={1.5} />
            <text x={SENT_X[i] + 44} y={195} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
              번호표
            </text>
          </g>
        ))}
        <g opacity={tags}>
          <rect x={430} y={100} width={120} height={110} rx={10} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          {[0, 1, 2, 3].map((k) => (
            <line key={k} x1={446} y1={124 + k * 22} x2={534} y2={124 + k * 22} stroke={ANIM.border} strokeWidth={2} />
          ))}
          <text x={490} y={226} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            사전
          </text>
          <Arrow d={line(376, 190, 424, 190)} t={tags} color={ANIM.accent} width={1.5} />
        </g>
        <Arrow d={line(556, 139, 594, 139)} t={toModel} color={ANIM.accent} />
        <g opacity={names}>
          <text x={SENT_X[1] + 44} y={SENT_Y - 14} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            token
          </text>
          <text x={490} y={SENT_Y - 14} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            vocabulary
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇에게 말을 걸어 봅시다. "빨간 컵 집어"' },
          { from: 1 * BEAT, text: '말을 알아듣는 모델 안에서는 곱하기와 더하기 계산만 합니다' },
          { from: 2 * BEAT, text: '그래서 글자를 그대로 넣을 수 없습니다. 숫자로 바꿔야 하지요' },
          { from: 3 * BEAT, text: '먼저 문장을 작은 조각으로 자릅니다' },
          { from: 4 * BEAT, text: '조각마다 사전에서 번호표를 찾아 붙이면, 모델에 넣을 숫자가 됩니다' },
          { from: 5 * BEAT, text: '이 조각을 token 이라고 부릅니다' },
          { from: 6 * BEAT, text: '조각을 모아 둔 사전은 vocabulary 입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: how big a piece ----------

const ROW_Y = [72, 142, 212]
const LETTERS = ['빨', '간', '컵', '집', '어']
const WORDS_ROW = ['빨간', '컵', '집어']
const SUB_ROW = [
  { label: '빨간', w: 80 },
  { label: '컵', w: 56 },
  { label: '처음', w: 66 },
  { label: '본', w: 44 },
  { label: '말', w: 44 },
]
const SIZE_BEATS = 6

/** two bars at the right of a row: how many pieces, how big the dictionary (0..1 of the full length) */
function SizeBars({ y, pieces, dict, opacity }: { y: number; pieces: number; dict: number; opacity: number }) {
  const full = 190
  return (
    <g opacity={opacity}>
      <text x={470} y={y + 15} fill={ANIM.muted} fontSize={13}>
        조각 수
      </text>
      <rect x={540} y={y + 6} width={full} height={10} rx={4} fill={ANIM.border} />
      <rect x={540} y={y + 6} width={full * pieces * opacity} height={10} rx={4} fill={ANIM.object} />
      <text x={470} y={y + 38} fill={ANIM.muted} fontSize={13}>
        사전 크기
      </text>
      <rect x={540} y={y + 29} width={full} height={10} rx={4} fill={ANIM.border} />
      <rect x={540} y={y + 29} width={full * dict * opacity} height={10} rx={4} fill={ANIM.accent} />
    </g>
  )
}

function Size({ f }: { f: number }) {
  const intro = beat(f, 0)
  const rowA = beat(f, 1, 30)
  const rowB = beat(f, 2, 30)
  const unknown = beat(f, 3, 30)
  const rowC = beat(f, 4, 30)
  const named = beat(f, 5)
  let sx = 40
  const subX = SUB_ROW.map((s) => {
    const x = sx
    sx += s.w + 8
    return x
  })
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <text x={40} y={140} fill={ANIM.text} fontSize={28} opacity={intro * (1 - rowA)}>
          "빨간 컵 집어"
        </text>
        <g opacity={rowA}>
          <text x={40} y={ROW_Y[0] - 8} fill={ANIM.muted} fontSize={13}>
            글자 하나씩
          </text>
          {LETTERS.map((l, i) => (
            <Chip key={l} x={40 + i * 60} y={ROW_Y[0]} w={54} h={40} label={l} size={18} />
          ))}
        </g>
        <SizeBars y={ROW_Y[0]} pieces={1} dict={0.2} opacity={rowA} />
        <g opacity={rowB}>
          <text x={40} y={ROW_Y[1] - 8} fill={ANIM.muted} fontSize={13}>
            단어 하나씩
          </text>
          {WORDS_ROW.map((l, i) => (
            <Chip key={l} x={40 + i * 108} y={ROW_Y[1]} w={100} h={40} label={l} size={18} />
          ))}
          <g opacity={unknown}>
            <Chip x={40 + 3 * 108} y={ROW_Y[1]} w={100} h={40} label="처음 본 말" size={14} color={ANIM.object} lit={0} />
            <text x={40 + 3 * 108 + 50} y={ROW_Y[1] - 8} textAnchor="middle" fill={ANIM.object} fontSize={13}>
              읽지 못함
            </text>
          </g>
        </g>
        <SizeBars y={ROW_Y[1]} pieces={0.2} dict={1} opacity={rowB} />
        <g opacity={rowC}>
          <text x={40} y={ROW_Y[2] - 8} fill={ANIM.muted} fontSize={13}>
            그 사이 크기
          </text>
          {SUB_ROW.map((s, i) => (
            <Chip key={s.label} x={subX[i]} y={ROW_Y[2]} w={s.w} h={40} label={s.label} size={s.w < 60 ? 16 : 18} lit={i < 2 ? 1 : 0} />
          ))}
          <text x={40} y={ROW_Y[2] + 62} fill={ANIM.muted} fontSize={13}>
            자주 나오는 말은 통째로, 드문 말은 몇 조각으로
          </text>
        </g>
        <SizeBars y={ROW_Y[2]} pieces={0.55} dict={0.5} opacity={rowC} />
        <text x={40} y={ROW_Y[2] + 84} fill={ANIM.accent} fontSize={14} opacity={named}>
          subword
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '문장을 어떤 크기로 자를지부터 정해야 합니다' },
          { from: 1 * BEAT, text: '글자 하나씩 자르면 사전은 작지만, 조각이 너무 많아집니다' },
          { from: 2 * BEAT, text: '단어 하나씩 자르면 조각은 적지만, 사전이 끝없이 커집니다' },
          { from: 3 * BEAT, text: '게다가 사전에 없는 말을 만나면 읽을 수가 없습니다' },
          { from: 4 * BEAT, text: '그래서 가운데 크기가 좋습니다' },
          { from: 4 * BEAT + 60, text: '자주 나오는 말은 통째로, 드문 말은 몇 조각으로 나눕니다' },
          { from: 5 * BEAT, text: '이런 가운데 크기의 조각을 subword 라고 부릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: glue what keeps appearing together ----------

const CH = 40 // letter chip width
const STEP = 44
const LY = 100 // letter row y
const WORD_START = [70, 290, 500]
const WORD_LETTERS = ['cat', 'hat', 'that']
const cxOf = (g: number, i: number) => WORD_START[g] + i * STEP + CH / 2

// the pieces of each word after 0, 1 and 2 glue rounds; every piece sits where its letters were, so nothing shifts
type Piece = { g: number; at: number; len: number; label: string; fresh: boolean }
const STAGE0: Piece[] = WORD_LETTERS.flatMap((w, g) => [...w].map((l, i) => ({ g, at: i, len: 1, label: l, fresh: false })))
const STAGE1: Piece[] = [
  { g: 0, at: 0, len: 1, label: 'c', fresh: false },
  { g: 0, at: 1, len: 2, label: 'at', fresh: true },
  { g: 1, at: 0, len: 1, label: 'h', fresh: false },
  { g: 1, at: 1, len: 2, label: 'at', fresh: true },
  { g: 2, at: 0, len: 1, label: 't', fresh: false },
  { g: 2, at: 1, len: 1, label: 'h', fresh: false },
  { g: 2, at: 2, len: 2, label: 'at', fresh: true },
]
const STAGE2: Piece[] = [
  { g: 0, at: 0, len: 1, label: 'c', fresh: false },
  { g: 0, at: 1, len: 2, label: 'at', fresh: false },
  { g: 1, at: 0, len: 3, label: 'hat', fresh: true },
  { g: 2, at: 0, len: 1, label: 't', fresh: false },
  { g: 2, at: 1, len: 3, label: 'hat', fresh: true },
]
const PAIR_ARCS: { g: number; i: number; at: boolean }[] = [
  { g: 0, i: 0, at: false },
  { g: 0, i: 1, at: true },
  { g: 1, i: 0, at: false },
  { g: 1, i: 1, at: true },
  { g: 2, i: 0, at: false },
  { g: 2, i: 1, at: false },
  { g: 2, i: 2, at: true },
]
const GLUE_BEATS = 8

function Pieces({ pieces, opacity }: { pieces: Piece[]; opacity: number }) {
  if (opacity <= 0) return null
  return (
    <g opacity={opacity}>
      {pieces.map((p, k) => (
        <Chip key={k} x={WORD_START[p.g] + p.at * STEP} y={LY} w={p.len * STEP - 4} h={CH} label={p.label} size={20} lit={p.fresh ? 1 : 0} />
      ))}
    </g>
  )
}

function Glue({ f }: { f: number }) {
  const letters = beat(f, 0)
  const look = beat(f, 1, 40)
  const pick = beat(f, 2, 40)
  const glue1 = beat(f, 3, 36)
  const shorter = beat(f, 4, 40)
  const glue2 = beat(f, 5, 36)
  const named = beat(f, 6)
  const stage0 = letters * (1 - glue1)
  const stage1 = glue1 * (1 - glue2)
  const stage2 = glue2
  const barLen = 300 * (10 - 3 * shorter - 2 * glue2 * shorter) / 10
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Pieces pieces={STAGE0} opacity={stage0} />
        <Pieces pieces={STAGE1} opacity={stage1} />
        <Pieces pieces={STAGE2} opacity={stage2} />
        {/* beat 1: look at every neighbouring pair; beat 2: the one pair that keeps coming back */}
        <g opacity={1 - glue1}>
          {PAIR_ARCS.map((a, k) => {
            const strong = a.at
            const o = look * (strong ? 1 : 1 - pick)
            return (
              <Arrow
                key={k}
                d={arc(cxOf(a.g, a.i) + 8, LY + CH + 4, cxOf(a.g, a.i + 1) - 8, LY + CH + 4, 22)}
                t={o}
                color={strong && pick > 0.2 ? ANIM.accent : ANIM.muted}
                width={strong ? 1.5 + 2 * pick : 1.5}
                head={false}
              />
            )
          })}
        </g>
        {/* the dictionary gets each new lump */}
        <g opacity={glue1}>
          <text x={70} y={186} fill={ANIM.muted} fontSize={13}>
            사전에 새 조각
          </text>
          <Chip x={170} y={170} w={60} h={34} label="at" size={17} lit={1} />
          <g opacity={glue2}>
            <Chip x={240} y={170} w={70} h={34} label="hat" size={17} lit={1} />
          </g>
        </g>
        {/* the number of pieces shrinks */}
        <g opacity={shorter}>
          <text x={70} y={246} fill={ANIM.muted} fontSize={13}>
            조각 수
          </text>
          <rect x={140} y={236} width={300} height={10} rx={4} fill="none" stroke={ANIM.border} />
          <rect x={140} y={236} width={barLen} height={10} rx={4} fill={ANIM.object} />
        </g>
        <text x={WORD_START[0]} y={LY - 24} fill={ANIM.accent} fontSize={15} opacity={named}>
          BPE
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '영어 단어 몇 개로 해 봅시다. 글자 하나가 조각 하나입니다' },
          { from: 1 * BEAT, text: '이웃한 글자 쌍마다 얼마나 자주 붙어 나오는지 살핍니다' },
          { from: 2 * BEAT, text: 'a 와 t 가 세 군데에서 붙어 다닙니다. 가장 자주 붙는 쌍입니다' },
          { from: 3 * BEAT, text: '이 쌍을 한 덩어리로 묶어, 사전에 새 조각으로 올립니다' },
          { from: 4 * BEAT, text: '묶은 만큼 조각이 줄어, 같은 문장이 짧아집니다' },
          { from: 5 * BEAT, text: '이걸 되풀이합니다. 이번에는 h 와 at 이 자주 붙어 다니니 묶습니다' },
          { from: 6 * BEAT, text: '자주 쓰는 말일수록 큰 덩어리가 됩니다' },
          { from: 7 * BEAT, text: '이 방법을 BPE 라고 부릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: why Korean gets more pieces ----------

const EN_Y = 80
const KO_Y = 160
const SMALL_N = 6

function Korean({ f }: { f: number }) {
  const intro = beat(f, 0)
  const english = beat(f, 1, 30)
  const korean = beat(f, 2, 30)
  const learned = beat(f, 3, 40)
  const merged = beat(f, 4, 40)
  const tradeoff = beat(f, 5, 40)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={intro}>
          <text x={40} y={EN_Y + 30} fill={ANIM.text} fontSize={18}>
            red cup
          </text>
          <text x={40} y={KO_Y + 30} fill={ANIM.text} fontSize={18}>
            빨간 컵
          </text>
        </g>
        <g opacity={english}>
          <Chip x={170} y={EN_Y} w={100} h={46} label="red" />
          <Chip x={280} y={EN_Y} w={100} h={46} label="cup" />
        </g>
        <g opacity={korean * (1 - merged)}>
          {Array.from({ length: SMALL_N }, (_, i) => (
            <Chip key={i} x={170 + i * 36} y={KO_Y} w={32} h={46} label="" />
          ))}
        </g>
        <g opacity={merged}>
          <Chip x={170} y={KO_Y} w={100} h={46} label="빨간" lit={1} />
          <Chip x={280} y={KO_Y} w={100} h={46} label="컵" lit={1} />
        </g>
        <g opacity={learned * (1 - tradeoff)}>
          <text x={40} y={238} fill={ANIM.muted} fontSize={13}>
            사전을 만든 글
          </text>
          <rect x={170} y={226} width={440} height={16} rx={4} fill={ANIM.accent} opacity={0.85} />
          <rect x={612} y={226} width={32} height={16} rx={4} fill={ANIM.object} />
          <text x={170} y={262} fill={ANIM.muted} fontSize={13}>
            영어
          </text>
          <text x={612} y={262} fill={ANIM.object} fontSize={13}>
            한국어
          </text>
        </g>
        <g opacity={tradeoff}>
          <text x={40} y={236} fill={ANIM.muted} fontSize={13}>
            조각 수
          </text>
          <rect x={170} y={226} width={300} height={10} rx={4} fill="none" stroke={ANIM.border} />
          <rect x={170} y={226} width={300 - 140 * tradeoff} height={10} rx={4} fill={ANIM.object} />
          <text x={40} y={266} fill={ANIM.muted} fontSize={13}>
            사전 크기
          </text>
          <rect x={170} y={256} width={300} height={10} rx={4} fill="none" stroke={ANIM.border} />
          <rect x={170} y={256} width={80 + 180 * tradeoff} height={10} rx={4} fill={ANIM.accent} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '같은 뜻의 말을 영어와 한국어로 적어 봅시다' },
          { from: 1 * BEAT, text: '영어는 큰 덩어리 몇 개로 읽힙니다' },
          { from: 2 * BEAT, text: '한국어는 같은 뜻인데 훨씬 잘게 쪼개집니다. 조각이 많으면 계산도 늘지요' },
          { from: 3 * BEAT, text: '묶는 규칙을 대부분 영어 글에서 배웠기 때문입니다. 한국어는 덜 묶였습니다' },
          { from: 4 * BEAT, text: '한국어를 더 많이 배운 사전은 한국어도 크게 묶습니다' },
          { from: 5 * BEAT, text: '다만 사전이 클수록 조각은 줄어도, 사전을 익혀야 하는 부담이 커집니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: the robot's motion cut into pieces ----------

const CURVE = { x: 60, w: 420, base: 178, amp: 56 }
const curveY = (t: number) => CURVE.base - CURVE.amp * Math.sin(t * 3)
const curveX = (t: number) => CURVE.x + t * CURVE.w
const CURVE_PATH = Array.from({ length: 61 }, (_, i) => `${i === 0 ? 'M' : 'L'} ${curveX(i / 60)} ${curveY(i / 60)}`).join(' ')
const SLOT_TOP = 72
const SLOT_H = 30
const SLOT_LINES = [0, 1, 2, 3, 4, 5]
const slotCenter = (y: number) => SLOT_TOP + (Math.floor((y - SLOT_TOP) / SLOT_H) + 0.5) * SLOT_H
const FEW = [0, 0.25, 0.5, 0.75, 1]
const MANY = Array.from({ length: 24 }, (_, i) => i / 23)
const ROBOT_BEATS = 7

function Robot({ f }: { f: number }) {
  const motion = beat(f, 0, 40)
  const slots = beat(f, 1, 30)
  const many = beat(f, 2, 40)
  const near = beat(f, 3, 40)
  const waves = beat(f, 4, 40)
  const glued = beat(f, 5, 40)
  const dots = (ts: number[], show: number) =>
    ts.map((t, i) => (
      <g key={i} opacity={show}>
        <circle cx={curveX(t)} cy={curveY(t)} r={3} fill={ANIM.text} />
        <rect x={curveX(t) - 4} y={slotCenter(curveY(t)) - 4} width={8} height={8} rx={2} fill={ANIM.accent} />
      </g>
    ))
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={1 - waves * 0.7}>
          <text x={CURVE.x} y={60} fill={ANIM.muted} fontSize={13} opacity={motion}>
            팔의 움직임
          </text>
          <path d={CURVE_PATH} fill="none" stroke={ANIM.text} strokeWidth={2} opacity={motion} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - motion} />
          <g opacity={slots}>
            {SLOT_LINES.map((k) => (
              <line key={k} x1={CURVE.x - 10} y1={SLOT_TOP + k * SLOT_H} x2={CURVE.x + CURVE.w + 10} y2={SLOT_TOP + k * SLOT_H} stroke={ANIM.border} strokeWidth={1} />
            ))}
            <text x={CURVE.x} y={SLOT_TOP + 6 * SLOT_H + 20} fill={ANIM.muted} fontSize={13}>
              칸 하나마다 조각 하나
            </text>
          </g>
          {dots(FEW, slots * (1 - many))}
          {dots(MANY, many)}
          <g opacity={near}>
            <Arrow d={arc(curveX(MANY[7]), curveY(MANY[7]) - 10, curveX(MANY[8]), curveY(MANY[8]) - 10, -22)} t={near} color={ANIM.accent} width={1.5} head={false} />
            <Arrow d={arc(curveX(MANY[8]), curveY(MANY[8]) - 10, curveX(MANY[9]), curveY(MANY[9]) - 10, -22)} t={near} color={ANIM.accent} width={1.5} head={false} />
          </g>
        </g>
        {/* beat 4: the curve told as a few waves */}
        <g opacity={waves}>
          {['큰 물결', '작은 물결', '더 작은 물결'].map((l, i) => (
            <g key={l} opacity={i < 2 || glued < 0.5 ? 1 : 0}>
              {i > 0 && (
                <text x={612} y={104 + i * 62 - 8} textAnchor="middle" fill={ANIM.muted} fontSize={18}>
                  +
                </text>
              )}
              <Chip x={530} y={96 + i * 62} w={164} h={40} label={l} size={16} lit={i === 0 ? 1 : 0} />
            </g>
          ))}
          <g opacity={glued}>
            <Chip x={530} y={158} w={164} h={102} label="" lit={1} />
            <text x={612} y={196} textAnchor="middle" fill={ANIM.text} fontSize={16} fontWeight={500}>
              작은 물결들을
            </text>
            <text x={612} y={218} textAnchor="middle" fill={ANIM.text} fontSize={16} fontWeight={500}>
              한 덩어리로
            </text>
            <text x={612} y={282} textAnchor="middle" fill={ANIM.accent} fontSize={15}>
              FAST
            </text>
          </g>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇 팔의 움직임도 언어 모델이 읽으려면 조각으로 바꿔야 합니다' },
          { from: 1 * BEAT, text: '움직임의 범위를 칸으로 나누고, 칸마다 조각 하나를 짝지을 수 있습니다' },
          { from: 2 * BEAT, text: '그런데 촘촘히 잴수록 값마다 조각이 하나씩 필요해, 조각이 아주 많아집니다' },
          { from: 3 * BEAT, text: '팔은 부드럽게 움직여서 이웃한 값이 거의 같은데도 말입니다' },
          { from: 4 * BEAT, text: '그래서 움직임을 큰 물결 몇 개를 겹친 것으로 적으면 조각이 크게 줄어듭니다' },
          { from: 5 * BEAT, text: '남은 작은 물결도 글자처럼 자주 붙는 것끼리 묶습니다' },
          { from: 6 * BEAT, text: '이 방법이 FAST 입니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '글을 숫자로', beats: NUM_BEATS, Scene: Numbers },
  { title: '자르는 크기', beats: SIZE_BEATS, Scene: Size },
  { title: '빈도 기반 병합', beats: GLUE_BEATS, Scene: Glue },
  { title: '한국어와 사전', beats: 6, Scene: Korean },
  { title: '로봇의 움직임', beats: ROBOT_BEATS, Scene: Robot },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function TokenizerIntro() {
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
  component: TokenizerIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
