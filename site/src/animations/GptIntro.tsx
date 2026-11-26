import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole GPT lesson told without a number or a formula: a game of guessing the next word, with "빨간 컵 집어" as the
// one sentence used all the way through → the answer is already inside the text, so any text is a practice sheet →
// hiding what comes later so every spot of a line is practised at once → writing by picking one word, appending it and
// asking again → three ways of picking from the same table of bars → bigger models guess better, and a robot's moves
// can be written the same way. How plausible a word is shows as a bar length, never as a figure. One beat is one
// caption; nothing moves that the caption does not talk about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

/** how plausible each candidate is after "빨간 컵", as a bar length (the lesson's table: 집어 most, 던져 least) */
const CANDS = ['집어', '놓아', '밀어', '던져']
const LEN = [1, 0.4, 0.22, 0.08]

/** the four words of the example line, "끝" being the end mark, laid out centred */
const LINE_WORDS = ['빨간', '컵', '집어', '끝']
const ROW = [155, 285, 415, 545]
const CHIP_W = 100

// ---------- chapter 1: guessing the next word ----------

const GUESS_BEATS = 5

function Guess({ f }: { f: number }) {
  const rowY = 100
  const chipsIn = beat(f, 0, 30)
  const ask = beat(f, 1)
  const table = beat(f, 2, 30)
  const bars = beat(f, 3, 50)
  const pick = beat(f, 4)
  const tx = 440
  const ty = (i: number) => 96 + i * 44
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Chip x={60} y={rowY} label="빨간" opacity={chipsIn} />
        <Chip x={165} y={rowY} label="컵" opacity={chipsIn} />
        <Chip x={270} y={rowY} label={pick > 0.5 ? '집어' : '?'} lit={Math.max(ask * 0.6, pick)} opacity={chipsIn} />
        <text x={314} y={rowY - 16} textAnchor="middle" fill={ANIM.accent} fontSize={15} opacity={ask}>
          다음 말은?
        </text>
        <g opacity={table}>
          <text x={tx} y={72} fill={ANIM.muted} fontSize={14}>
            다음에 올 말 후보
          </text>
          {CANDS.map((c, i) => (
            <g key={c}>
              <text x={tx} y={ty(i) + 18} fill={i === 0 && pick > 0.5 ? ANIM.accent : ANIM.text} fontSize={18} fontWeight={500}>
                {c}
              </text>
              <rect x={tx + 70} y={ty(i) + 4} width={240} height={16} rx={5} fill={ANIM.border} opacity={bars} />
              <rect x={tx + 70} y={ty(i) + 4} width={240 * LEN[i] * bars} height={16} rx={5} fill={i === 0 && pick > 0.5 ? ANIM.accent : ANIM.muted} />
            </g>
          ))}
          <text x={tx + 70} y={ty(3) + 46} fill={ANIM.muted} fontSize={13} opacity={bars}>
            막대 = 얼마나 그럴듯한가
          </text>
        </g>
        <Arrow d={line(360, rowY + 23, tx - 10, rowY + 30)} t={fade(f, 2 * BEAT, 2 * BEAT + 30)} color={ANIM.muted} width={1.5} />
        <Arrow d={arc(tx + 40, ty(0) + 28, 314, rowY + 50, 46)} t={fade(f, 4 * BEAT + 10, 4 * BEAT + 60)} color={ANIM.accent} />
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '다음 말을 맞히는 놀이를 해 봅시다' },
          { from: 1 * BEAT, text: '"빨간 컵" 까지 나왔습니다. 다음에는 무슨 말이 올까요?' },
          { from: 2 * BEAT, text: '"집어" 가 올 것 같고, "놓아" 나 "밀어" 도 올 수 있습니다' },
          { from: 3 * BEAT, text: '후보마다 얼마나 그럴듯한지를 막대 길이로 나타내 봅니다' },
          { from: 4 * BEAT, text: '이런 막대 표만 있으면 다음 말을 고를 수 있습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: the answer is already in the text ----------

const TEXT_BEATS = 5

function Answer({ f }: { f: number }) {
  const b = Math.min(TEXT_BEATS - 1, Math.floor(f / BEAT))
  const rowY = 110
  // which words are on screen in each beat, and which one is the question
  const shown = (beatIndex: number, i: number) => (beatIndex === 0 || beatIndex === 4 ? 1 : i <= beatIndex ? 1 : 0)
  const op = (i: number) => {
    const prev = shown(Math.max(0, b - 1), i)
    const cur = shown(b, i)
    return prev + (cur - prev) * fade(f, b * BEAT, b * BEAT + 16)
  }
  const asked = b >= 1 && b <= 3 ? b : -1
  const note = beat(f, 4, 30)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {LINE_WORDS.map((w, i) => (
          <Chip
            key={w}
            x={ROW[i]}
            y={rowY}
            w={CHIP_W}
            label={i === asked ? '?' : w}
            lit={i === asked ? 0.6 : b === 4 && i === 3 ? 0.4 : 0}
            opacity={op(i)}
          />
        ))}
        {asked >= 0 && (
          <text x={ROW[asked] + CHIP_W / 2} y={rowY - 16} textAnchor="middle" fill={ANIM.accent} fontSize={15} opacity={beat(f, b, 20)}>
            맞히기
          </text>
        )}
        <text x={400} y={rowY + 90} textAnchor="middle" fill={ANIM.muted} fontSize={15} opacity={note}>
          정답은 글 안에 이미 있습니다. 따로 달아 줄 필요가 없습니다
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '글 한 줄로 연습해 봅시다. 줄 끝에는 끝 표시가 붙어 있습니다' },
          { from: 1 * BEAT, text: '"빨간" 만 보이는 상태에서 다음 말을 맞혀 봅니다' },
          { from: 2 * BEAT, text: '"빨간 컵" 까지 보이면 "집어" 를 맞힙니다' },
          { from: 3 * BEAT, text: '"빨간 컵 집어" 까지 보이면 끝 표시가 올지를 맞힙니다' },
          { from: 4 * BEAT, text: '정답이 글 안에 있으니, 어떤 글이든 연습 문제가 됩니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: not looking ahead ----------

const HIDE_BEATS = 5

function Hide({ f }: { f: number }) {
  const rowY = 100
  const arcs = beat(f, 0, 40)
  const cheat = beat(f, 1, 40) * (1 - beat(f, 2, 20))
  const covered = beat(f, 2, 20) * (1 - beat(f, 3, 20))
  const stairs = beat(f, 3, 40) * (1 - beat(f, 4, 20))
  const rowOut = 1 - beat(f, 4, 24)
  const learn = beat(f, 4, 30)
  const growth = fade(f, 4 * BEAT + 30, 4 * BEAT + 90)
  const cx = (i: number) => ROW[i] + CHIP_W / 2
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={rowOut}>
          {LINE_WORDS.map((w, i) => (
            <Chip
              key={w}
              x={ROW[i]}
              y={rowY}
              w={CHIP_W}
              label={i >= 2 && covered > 0.5 ? '가림' : w}
              size={i >= 2 && covered > 0.5 ? 15 : 19}
              fill={i >= 2 && covered > 0.5 ? ANIM.border : ANIM.card}
              color={i >= 2 && covered > 0.5 ? ANIM.muted : ANIM.text}
              lit={i === 1 ? cheat : 0}
            />
          ))}
          <g opacity={arcs * (1 - beat(f, 1, 20))}>
            {[0, 1, 2].map((i) => (
              <Arrow key={i} d={arc(cx(i) + 20, rowY - 2, cx(i + 1) - 20, rowY - 2, -36)} t={arcs} color={ANIM.accent} width={1.5} />
            ))}
            <text x={400} y={rowY - 42} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
              칸마다 다음 말을 맞히는 문제
            </text>
          </g>
          <g opacity={cheat}>
            <Arrow d={arc(cx(1) + 10, rowY + 50, cx(2) - 10, rowY + 50, 34)} t={beat(f, 1, 40)} color={ANIM.object} />
            <text x={cx(2)} y={rowY + 108} textAnchor="middle" fill={ANIM.object} fontSize={15}>
              정답이 바로 옆에 있으면 베끼면 됩니다
            </text>
          </g>
        </g>
        <g opacity={stairs}>
          {LINE_WORDS.map((w, i) => (
            <rect key={w} x={ROW[0]} y={176 + i * 16} width={(i + 1) * 130 - 30} height={9} rx={4} fill={ANIM.accent} opacity={0.85} />
          ))}
          <text x={ROW[0]} y={258} fill={ANIM.muted} fontSize={13}>
            칸마다 볼 수 있는 범위
          </text>
        </g>
        <g opacity={learn}>
          <text x={400} y={96} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            정답 "집어" 에 준 막대
          </text>
          <text x={150} y={141} textAnchor="end" fill={ANIM.muted} fontSize={14}>
            연습 전
          </text>
          <rect x={170} y={126} width={480} height={20} rx={6} fill={ANIM.border} />
          <rect x={170} y={126} width={70} height={20} rx={6} fill={ANIM.muted} />
          <Arrow d={line(400, 156, 400, 192)} t={growth} color={ANIM.accent} width={1.5} />
          <text x={150} y={225} textAnchor="end" fill={ANIM.accent} fontSize={14}>
            연습 후
          </text>
          <rect x={170} y={210} width={480} height={20} rx={6} fill={ANIM.border} />
          <rect x={170} y={210} width={70 + 340 * growth} height={20} rx={6} fill={ANIM.accent} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '한 줄의 글에는 단어 위치마다 연습 문제가 하나씩 들어 있습니다' },
          { from: 1 * BEAT, text: '그런데 맞힐 말이 바로 옆에 보이면 베끼기만 하면 됩니다' },
          { from: 2 * BEAT, text: '그래서 자기 뒤에 있는 말은 가리고 풉니다' },
          { from: 3 * BEAT, text: '이렇게 가려 두면 한 줄로 모든 위치를 한꺼번에 연습할 수 있습니다' },
          { from: 4 * BEAT, text: '정답에 준 막대가 짧았다면 길어지도록 고치며 아주 많은 글로 되풀이합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: writing ----------

const WRITE_BEATS = 6
const SLOT = [50, 160, 270, 380]
const SLOT_W = 90
const TBL = { x: 520, y: 62, w: 240 }
const TABLES = [
  { words: ['컵', '…', '…'], len: [1, 0.25, 0.12] },
  { words: ['집어', '놓아', '밀어'], len: [1, 0.4, 0.22] },
  { words: ['끝', '…', '…'], len: [1, 0.2, 0.1] },
]
const trow = (i: number) => TBL.y + 52 + i * 44

function Write({ f }: { f: number }) {
  const rowY = 104
  // the table of beats 1..4: after "빨간", after "빨간 컵" (twice), after "빨간 컵 집어"
  const tableOp = [within(f, 1 * BEAT, 2 * BEAT, 16), within(f, 2 * BEAT, 4 * BEAT, 16), within(f, 4 * BEAT, 5 * BEAT, 16)]
  const chipOp = [beat(f, 0, 30), fade(f, 1 * BEAT + 50, 1 * BEAT + 80), fade(f, 3 * BEAT + 40, 3 * BEAT + 70), fade(f, 4 * BEAT + 40, 4 * BEAT + 70)]
  const feed = (from: number) => fade(f, from, from + 30)
  const centerOf = (i: number) => SLOT[i] + SLOT_W / 2
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {LINE_WORDS.map((w, i) => (
          <Chip key={w} x={SLOT[i]} y={rowY} w={SLOT_W} label={w} opacity={chipOp[i]} lit={i === 3 ? chipOp[3] * 0.4 : 0} />
        ))}
        <rect x={TBL.x} y={TBL.y} width={TBL.w} height={190} rx={10} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} opacity={beat(f, 1, 24)} />
        <text x={TBL.x + 16} y={TBL.y + 26} fill={ANIM.muted} fontSize={14} opacity={beat(f, 1, 24)}>
          다음 말 막대 표
        </text>
        {TABLES.map((t, k) => (
          <g key={k} opacity={tableOp[k]}>
            {t.words.map((w, i) => (
              <g key={i}>
                <text x={TBL.x + 16} y={trow(i) + 15} fill={i === 0 ? ANIM.accent : ANIM.text} fontSize={17} fontWeight={500}>
                  {w}
                </text>
                <rect x={TBL.x + 76} y={trow(i)} width={150 * t.len[i]} height={14} rx={5} fill={i === 0 ? ANIM.accent : ANIM.muted} />
              </g>
            ))}
          </g>
        ))}
        {/* the line so far goes into the table, the picked word comes back as the next chip */}
        <Arrow d={arc(centerOf(0) + 10, rowY + 50, TBL.x - 8, TBL.y + 150, 30)} t={feed(1 * BEAT) * (1 - fade(f, 2 * BEAT, 2 * BEAT + 12))} color={ANIM.muted} width={1.5} />
        <Arrow d={arc(centerOf(1) + 10, rowY + 50, TBL.x - 8, TBL.y + 150, 30)} t={feed(2 * BEAT) * (1 - fade(f, 3 * BEAT, 3 * BEAT + 12))} color={ANIM.muted} width={1.5} />
        <Arrow d={arc(centerOf(2) + 10, rowY + 50, TBL.x - 8, TBL.y + 150, 30)} t={feed(4 * BEAT)} color={ANIM.muted} width={1.5} />
        <Arrow d={arc(TBL.x - 6, trow(0) + 7, centerOf(1) + 20, rowY - 4, -50)} t={fade(f, 1 * BEAT + 20, 1 * BEAT + 60) * (1 - fade(f, 2 * BEAT, 2 * BEAT + 12))} color={ANIM.accent} />
        <Arrow d={arc(TBL.x - 6, trow(0) + 7, centerOf(2) + 20, rowY - 4, -56)} t={fade(f, 3 * BEAT + 10, 3 * BEAT + 50) * (1 - fade(f, 4 * BEAT, 4 * BEAT + 12))} color={ANIM.accent} />
        <Arrow d={arc(TBL.x - 6, trow(0) + 7, centerOf(3) + 20, rowY - 4, -60)} t={fade(f, 4 * BEAT + 20, 4 * BEAT + 60)} color={ANIM.accent} />
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '글을 쓰려면 첫 말만 주면 됩니다. "빨간" 으로 시작해 봅시다' },
          { from: 1 * BEAT, text: '막대 표에서 하나를 뽑으면 "컵" 이 나옵니다' },
          { from: 2 * BEAT, text: '뽑은 말을 뒤에 붙이고, 늘어난 글로 막대 표를 다시 만듭니다' },
          { from: 3 * BEAT, text: '이번에는 "집어" 가 뽑힙니다' },
          { from: 4 * BEAT, text: '끝 표시가 뽑히면 글이 끝납니다' },
          { from: 5 * BEAT, text: '한 번에 한 말씩 이어 쓰는 방법입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: ways of picking ----------

const PICK_BEATS = 4
const SEG = [0.6, 0.22, 0.13, 0.05]
const SEG_FILL = [ANIM.accent, ANIM.muted, ANIM.border, ANIM.card]
const SEG_TEXT = [ANIM.bg, ANIM.bg, ANIM.text, ANIM.muted]
const SPREAD = [
  { label: '차이를 키움', parts: [0.9, 0.07, 0.03, 0] },
  { label: '그대로', parts: SEG },
  { label: '차이를 줄임', parts: [0.35, 0.27, 0.22, 0.16] },
]

/** one table of bars as a single bar cut into pieces, a piece's length being how plausible the word is */
function Stacked({ x, y, w, h, parts, dim = 0, labels = true }: { x: number; y: number; w: number; h: number; parts: number[]; dim?: number; labels?: boolean }) {
  let acc = 0
  return (
    <g>
      {parts.map((p, i) => {
        const px = x + acc * w
        acc += p
        if (p <= 0) return null
        const gone = i >= 2 ? dim : 0
        return (
          <g key={i} opacity={1 - gone * 0.75}>
            <rect x={px + 1} y={y} width={Math.max(0, p * w - 2)} height={h} rx={5} fill={SEG_FILL[i]} stroke={ANIM.border} strokeWidth={1} />
            {labels && p * w > 44 && (
              <text x={px + (p * w) / 2} y={y + h / 2 + 6} textAnchor="middle" fill={SEG_TEXT[i]} fontSize={16} fontWeight={500}>
                {CANDS[i]}
              </text>
            )}
          </g>
        )
      })}
    </g>
  )
}

function Pick({ f }: { f: number }) {
  const bx = 120
  const bw = 560
  const aOp = f < 2 * BEAT ? 1 : f < 3 * BEAT ? 0 : fade(f, 3 * BEAT, 3 * BEAT + 20)
  const loop = beat(f, 0, 30) * (1 - beat(f, 1, 20))
  const needle = beat(f, 1, 20)
  const spots = [0.75, 0.2, 0.92, 0.45, 0.75]
  const k = Math.min(spots.length - 1, Math.floor(Math.max(0, f - 1 * BEAT - 12) / 20))
  const nx = bx + spots[k] * bw
  const cut = fade(f, 3 * BEAT + 20, 3 * BEAT + 60)
  const bOp = within(f, 2 * BEAT, 3 * BEAT, 16)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={aOp}>
          <Stacked x={bx} y={120} w={bw} h={46} parts={SEG} dim={cut} />
          <g opacity={loop}>
            <Arrow d={line(bx + SEG[0] * bw * 0.5, 84, bx + SEG[0] * bw * 0.5, 114)} t={loop} color={ANIM.accent} />
            <text x={bx + SEG[0] * bw * 0.5 + 14} y={84} fill={ANIM.accent} fontSize={14}>
              늘 여기
            </text>
            {['컵', '집어', '컵', '집어'].map((w, i) => (
              <Chip key={i} x={230 + i * 100} y={206} w={86} h={40} size={17} label={w} lit={0} />
            ))}
          </g>
          <g opacity={needle * (1 - beat(f, 2, 12))}>
            <Arrow d={line(nx, 84, nx, 114)} t={1} color={ANIM.object} />
          </g>
          <g opacity={cut}>
            <path d={`M ${bx} 106 L ${bx} 98 L ${bx + (SEG[0] + SEG[1]) * bw} 98 L ${bx + (SEG[0] + SEG[1]) * bw} 106`} fill="none" stroke={ANIM.accent} strokeWidth={1.5} />
            <text x={bx + ((SEG[0] + SEG[1]) * bw) / 2} y={88} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
              여기서만 뽑기
            </text>
          </g>
        </g>
        <g opacity={bOp}>
          {SPREAD.map((s, i) => (
            <g key={s.label}>
              <text x={40} y={100 + i * 62 + 28} fill={ANIM.muted} fontSize={14}>
                {s.label}
              </text>
              <Stacked x={190} y={100 + i * 62} w={540} h={40} parts={s.parts} />
            </g>
          ))}
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '늘 가장 긴 막대만 고르면 같은 말이 되풀이됩니다' },
          { from: 1 * BEAT, text: '막대 길이대로 제비를 뽑으면 뽑을 때마다 다른 글이 나옵니다' },
          { from: 2 * BEAT, text: '막대 차이를 키우거나 줄이는 조절을 temperature 라고 부릅니다' },
          { from: 3 * BEAT, text: '긴 막대 몇 개만 남기고 그 안에서 뽑는 방법은 top-k 입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 6: size, and a robot's moves written the same way ----------

const ROBOT_BEATS = 6
const BINS = 8

function Robot({ f }: { f: number }) {
  const size = beat(f, 0, 40)
  const sizeOut = 1 - beat(f, 1, 20)
  const model = beat(f, 1, 30)
  const modelOut = 1 - beat(f, 2, 20)
  const slider = beat(f, 2, 30) * (1 - beat(f, 3, 20))
  const row = beat(f, 3, 30)
  const fill = beat(f, 4, 40)
  const sx = 140
  const sw = 520
  const bin = (i: number) => sx + (i * sw) / BINS
  const dot = 5
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={size * sizeOut}>
          {[
            { label: '작은 모델', h: 50, color: ANIM.muted },
            { label: '더 큰 모델', h: 100, color: ANIM.muted },
            { label: '아주 큰 모델', h: 150, color: ANIM.accent },
          ].map((m, i) => (
            <g key={m.label}>
              <rect x={190 + i * 150} y={258 - m.h * size} width={90} height={m.h * size} rx={6} fill={m.color} />
              <text x={235 + i * 150} y={280} textAnchor="middle" fill={ANIM.text} fontSize={15}>
                {m.label}
              </text>
            </g>
          ))}
          <text x={190} y={92} fill={ANIM.muted} fontSize={14}>
            막대 = 다음 말을 맞히는 솜씨
          </text>
        </g>
        <g opacity={model * modelOut}>
          <Chip x={250} y={130} w={300} h={64} label="language model" size={24} lit={1} />
          <text x={400} y={228} textAnchor="middle" fill={ANIM.muted} fontSize={15}>
            다음 말 맞히기로 배운 모델
          </text>
        </g>
        <g opacity={slider}>
          <text x={sx} y={100} fill={ANIM.muted} fontSize={14}>
            팔을 뻗는 정도를 칸으로 나눕니다
          </text>
          {Array.from({ length: BINS }, (_, i) => (
            <rect key={i} x={bin(i) + 2} y={130} width={sw / BINS - 4} height={34} rx={4} fill={ANIM.card} stroke={i === dot ? ANIM.accent : ANIM.border} strokeWidth={i === dot ? 2.5 : 1.5} />
          ))}
          <circle cx={bin(dot) + 24} cy={147} r={7} fill={ANIM.object} />
          <Arrow d={line(bin(dot) + sw / BINS / 2, 172, bin(dot) + sw / BINS / 2, 214)} t={fade(f, 2 * BEAT + 50, 2 * BEAT + 90)} color={ANIM.accent} />
          <Chip x={bin(dot) + sw / BINS / 2 - 60} y={218} w={120} h={40} size={16} label="칸 이름표" lit={fade(f, 2 * BEAT + 80, 2 * BEAT + 110)} opacity={fade(f, 2 * BEAT + 70, 2 * BEAT + 100)} />
        </g>
        <g opacity={row}>
          {Array.from({ length: 12 }, (_, i) => (
            <rect key={i} x={46 + (i % 4) * 22} y={102 + Math.floor(i / 4) * 22} width={20} height={20} rx={3} fill={ANIM.card} stroke={ANIM.border} />
          ))}
          <text x={90} y={180} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            카메라 사진
          </text>
          {['빨간', '컵', '집어'].map((w, i) => (
            <Chip key={w} x={150 + i * 96} y={104} w={86} label={w} />
          ))}
          <Chip x={470} y={104} w={120} label={fill > 0.5 ? '팔 앞으로' : '…'} size={fill > 0.5 ? 17 : 19} lit={fill} opacity={0.5 + fill * 0.5} />
          <Chip x={610} y={104} w={120} label={fill > 0.5 ? '집게 닫기' : '…'} size={fill > 0.5 ? 17 : 19} lit={fill} opacity={0.5 + fill * 0.5} />
          <Arrow d={line(440, 127, 466, 127)} t={row} color={ANIM.muted} width={1.5} />
        </g>
        <g opacity={fill}>
          <rect x={470} y={186} width={260} height={96} rx={10} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          {[1, 0.35, 0.15].map((l, i) => (
            <rect key={i} x={490} y={200 + i * 26} width={200 * l * fill} height={14} rx={5} fill={i === 0 ? ANIM.accent : ANIM.muted} />
          ))}
          <Arrow d={line(530, 184, 530, 156)} t={fill} color={ANIM.accent} width={1.5} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '모델이 크고 읽은 글이 많을수록 다음 말을 더 잘 맞힙니다' },
          { from: 1 * BEAT, text: '다음 말 맞히기로 배운 모델을 language model 이라고 부릅니다' },
          { from: 2 * BEAT, text: '로봇 팔의 움직임도 구간으로 나눠 이름표를 붙이면 말처럼 쓸 수 있습니다' },
          { from: 3 * BEAT, text: '그러면 사진과 말 뒤에 움직임을 이어 쓰게 만들 수 있습니다' },
          { from: 4 * BEAT, text: '움직임도 막대 표에서 하나씩 뽑아 이어 씁니다' },
          { from: 5 * BEAT, text: 'OpenVLA 가 이 방법을 씁니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '다음 말 예측', beats: GUESS_BEATS, Scene: Guess },
  { title: '글 안에 있는 정답', beats: TEXT_BEATS, Scene: Answer },
  { title: '뒤쪽 마스킹', beats: HIDE_BEATS, Scene: Hide },
  { title: '글 생성', beats: WRITE_BEATS, Scene: Write },
  { title: '고르는 방법', beats: PICK_BEATS, Scene: Pick },
  { title: '크기와 로봇', beats: ROBOT_BEATS, Scene: Robot },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function GptIntro() {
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
  component: GptIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
