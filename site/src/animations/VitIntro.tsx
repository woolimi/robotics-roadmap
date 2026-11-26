import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole ViT lesson told without a single number or formula: a camera photo is far too fine-grained to read dot by
// dot → cut it into equal pieces and turn each piece into one bundle, so the photo becomes a line of word-like pieces →
// that line loses where each piece came from, so every piece gets a position tag and one blank "summary" piece is put in
// front → the line goes into a Transformer, which is what ViT is → smaller pieces see more detail but make the number
// of piece pairs explode, and a model with few built-in assumptions needs many photos → how a robot model hands all the
// piece bundles (not one summary) to its language model so "컵" can find the piece where the cup is. One beat is one
// caption; nothing moves that the caption does not talk about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

/** visible only during beat `i`, fading in and out */
const only = (f: number, i: number, to = i + 1) => within(f, i * BEAT, to * BEAT, 14)

// ---------- the photo every chapter reuses ----------

const GRID = { x: 60, y: 64, cols: 8, rows: 6, cell: 36 }
const CUBE = { row: 1, col: 5 }
const GRIPPER = { row: 4, col: 2 }
const cellCenter = (row: number, col: number) => ({ cx: GRID.x + col * GRID.cell + GRID.cell / 2, cy: GRID.y + row * GRID.cell + GRID.cell / 2 })
const PHOTO_W = GRID.cols * GRID.cell
const PHOTO_H = GRID.rows * GRID.cell

function Photo({ opacity = 1, dots = 0 }: { opacity?: number; dots?: number }) {
  const cube = cellCenter(CUBE.row, CUBE.col)
  const g = cellCenter(GRIPPER.row, GRIPPER.col)
  return (
    <g opacity={opacity}>
      <defs>
        <pattern id="vit-dots" width={6} height={6} patternUnits="userSpaceOnUse">
          <circle cx={3} cy={3} r={1} fill={ANIM.muted} />
        </pattern>
      </defs>
      <rect x={GRID.x} y={GRID.y} width={PHOTO_W} height={PHOTO_H} rx={6} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
      <rect x={GRID.x} y={GRID.y} width={PHOTO_W} height={PHOTO_H} rx={6} fill="url(#vit-dots)" opacity={dots * 0.7} />
      <rect x={cube.cx - 14} y={cube.cy - 14} width={28} height={28} rx={3} fill={ANIM.object} />
      <g stroke={ANIM.text} strokeWidth={4} strokeLinecap="round">
        <line x1={g.cx - 10} y1={g.cy - 14} x2={g.cx - 10} y2={g.cy + 14} />
        <line x1={g.cx + 10} y1={g.cy - 14} x2={g.cx + 10} y2={g.cy + 14} />
        <line x1={g.cx - 10} y1={g.cy - 14} x2={g.cx + 10} y2={g.cy - 14} />
      </g>
    </g>
  )
}

/** the cut lines over the photo; `t` 0..1 draws the cells in from the top left, `lit` marks one cell */
function Cuts({ t, lit }: { t: number; lit?: { row: number; col: number; amount: number } }) {
  return (
    <g>
      {Array.from({ length: GRID.rows }, (_, row) =>
        Array.from({ length: GRID.cols }, (_, col) => {
          const own = Math.min(1, Math.max(0, t * 2.2 - (row + col) / (GRID.rows + GRID.cols)))
          const isLit = lit && lit.row === row && lit.col === col
          return (
            <rect
              key={`${row}-${col}`}
              x={GRID.x + col * GRID.cell + 1}
              y={GRID.y + row * GRID.cell + 1}
              width={GRID.cell - 2}
              height={GRID.cell - 2}
              rx={3}
              fill="none"
              stroke={isLit && lit.amount > 0 ? ANIM.accent : ANIM.border}
              strokeWidth={isLit ? 1 + 2 * lit.amount : 1.2}
              opacity={own}
            />
          )
        }),
      )}
    </g>
  )
}

// ---------- chapter 1: the photo ----------

const WORD_LABELS = ['빨간', '컵', '집어']
const PHOTO_BEATS = 6

function PhotoScene({ f }: { f: number }) {
  const photoIn = fade(f, 0, 24)
  const dots = beat(f, 1, 40)
  const words = only(f, 2)
  const swatch = only(f, 3)
  const crowd = only(f, 4)
  const cuts = fade(f, 5 * BEAT, 5 * BEAT + 60)
  const rest = 1 - fade(f, 5 * BEAT, 5 * BEAT + 30)
  const cube = cellCenter(CUBE.row, CUBE.col)
  const ring = [
    [570, 190],
    [640, 215],
    [620, 275],
    [530, 280],
    [500, 225],
  ]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Photo opacity={photoIn} dots={dots} />
        <Cuts t={cuts} />
        <g opacity={words}>
          <text x={400} y={88} fill={ANIM.muted} fontSize={13}>
            글은 단어로 나눕니다
          </text>
          {WORD_LABELS.map((w, i) => (
            <Chip key={w} x={400 + i * 92} y={100} w={80} label={w} />
          ))}
        </g>
        <g opacity={swatch * rest}>
          <rect x={470} y={190} width={50} height={50} rx={6} fill={ANIM.object} />
          <text x={495} y={262} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            점 하나 = 색 하나
          </text>
          <text x={580} y={222} fill={ANIM.accent} fontSize={18}>
            컵? 사과?
          </text>
          <Arrow d={line(cube.cx + 16, cube.cy + 10, 462, 208)} t={swatch} color={ANIM.muted} width={1.5} />
        </g>
        <g opacity={crowd * rest}>
          {ring.map(([x1, y1], i) =>
            ring.slice(i + 1).map(([x2, y2], j) => <Arrow key={`${i}-${j}`} d={line(x1, y1, x2, y2)} t={crowd} color={ANIM.muted} width={1} head={false} />),
          )}
          {ring.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={7} fill={ANIM.object} />
          ))}
          <text x={570} y={302} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            서로 비교할 쌍
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇 카메라가 사진을 한 장 찍었습니다' },
          { from: 1 * BEAT, text: '사진은 아주 작은 점이 빽빽하게 모인 그림입니다' },
          { from: 2 * BEAT, text: '글은 단어 단위로 나누어 읽었는데요, 사진은 무엇으로 나눌까요?' },
          { from: 3 * BEAT, text: '점 하나에는 색 하나뿐이라 컵인지 사과인지 알 수 없습니다' },
          { from: 4 * BEAT, text: '점마다 서로 비교하기에는 점이 너무 많습니다' },
          { from: 5 * BEAT, text: '그래서 점 여러 개를 묶은 조각으로 자릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: pieces ----------

const PIECE_BEATS = 6
// the zoomed cube piece: which of its 4×4 small cells the cube covers
const ZOOM_CELL = 22
const ZOOM_X = 440
const ZOOM_Y = 100
const zoomOn = (r: number, c: number) => r >= 1 && r <= 2 && c >= 1 && c <= 2
const cubeRow = (i: number) => (i >= 5 && i <= 6) || (i >= 9 && i <= 10)

function Pieces({ f }: { f: number }) {
  const cuts = fade(f, 0, 70)
  const zoom = only(f, 1)
  const flat = only(f, 2)
  const bundle = only(f, 3)
  const rule = only(f, 4)
  const both = beat(f, 5, 30)
  const cube = cellCenter(CUBE.row, CUBE.col)
  const gridOut = 1 - fade(f, 5 * BEAT, 5 * BEAT + 20)
  const litAmount = within(f, BEAT, 4 * BEAT, 20)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={gridOut}>
          <Photo />
          <Cuts t={cuts} lit={{ row: CUBE.row, col: CUBE.col, amount: litAmount }} />
        </g>
        {/* beat 1: one piece, enlarged, next to a single dot */}
        <g opacity={zoom * gridOut}>
          <Arrow d={line(cube.cx + 20, cube.cy, ZOOM_X - 8, ZOOM_Y + 44)} t={zoom} color={ANIM.accent} width={1.5} />
          {Array.from({ length: 16 }, (_, i) => (
            <rect key={i} x={ZOOM_X + (i % 4) * ZOOM_CELL} y={ZOOM_Y + Math.floor(i / 4) * ZOOM_CELL} width={ZOOM_CELL - 2} height={ZOOM_CELL - 2} rx={2} fill={zoomOn(Math.floor(i / 4), i % 4) ? ANIM.object : ANIM.card} stroke={ANIM.border} />
          ))}
          <text x={ZOOM_X + 44} y={ZOOM_Y + 4 * ZOOM_CELL + 22} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            색 + 모양
          </text>
          <rect x={600} y={ZOOM_Y + 22} width={44} height={44} rx={6} fill={ANIM.object} />
          <text x={622} y={ZOOM_Y + 4 * ZOOM_CELL + 22} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            점 하나는 색뿐
          </text>
        </g>
        {/* beat 2: unrolled into one line */}
        <g opacity={flat * gridOut}>
          <Arrow d={line(cube.cx + 20, cube.cy, 408, 150)} t={flat} color={ANIM.accent} width={1.5} />
          {Array.from({ length: 16 }, (_, i) => (
            <rect key={i} x={416 + i * 20} y={140} width={18} height={18} rx={2} fill={cubeRow(i) ? ANIM.object : ANIM.card} stroke={ANIM.border} />
          ))}
          <text x={576} y={186} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            한 줄로 펼침
          </text>
        </g>
        {/* beat 3: that line becomes one bundle */}
        <g opacity={bundle * gridOut}>
          {Array.from({ length: 16 }, (_, i) => (
            <rect key={i} x={416 + i * 20} y={120} width={18} height={18} rx={2} fill={cubeRow(i) ? ANIM.object : ANIM.card} stroke={ANIM.border} />
          ))}
          <Arrow d={line(576, 146, 576, 196)} t={bundle} color={ANIM.accent} />
          <text x={592} y={176} fill={ANIM.accent} fontSize={14}>
            규칙 하나
          </text>
          <Chip x={528} y={202} w={96} label="꾸러미" lit={bundle} />
        </g>
        {/* beat 4: the same rule for every piece */}
        <g opacity={rule * gridOut}>
          <Arrow d={line(GRID.x + PHOTO_W + 6, 170, 414, 170)} t={rule} color={ANIM.muted} width={1.5} />
          <Chip x={418} y={140} w={110} h={60} label="같은 규칙" size={17} lit={0.5} />
          <Arrow d={line(532, 170, 566, 170)} t={rule} color={ANIM.accent} width={1.5} />
          {[0, 1, 2, 3].map((i) => (
            <Chip key={i} x={570 + i * 52} y={152} w={44} h={36} label="꾸러미" size={11} opacity={fade(f, 4 * BEAT + 20 + i * 8, 4 * BEAT + 40 + i * 8)} />
          ))}
          <text x={790} y={176} textAnchor="end" fill={ANIM.muted} fontSize={14}>
            …
          </text>
        </g>
        {/* beat 5: a photo is now a line of pieces, like a sentence is a line of words */}
        <g opacity={both}>
          <text x={40} y={128} fill={ANIM.muted} fontSize={14}>
            글
          </text>
          {WORD_LABELS.map((w, i) => (
            <Chip key={w} x={120 + i * 100} y={104} w={88} label={w} />
          ))}
          <text x={40} y={228} fill={ANIM.muted} fontSize={14}>
            사진
          </text>
          {Array.from({ length: 6 }, (_, i) => (
            <Chip key={i} x={120 + i * 76} y={204} w={66} label="꾸러미" size={14} lit={i === 2 ? 0.5 : 0} />
          ))}
          <text x={584} y={232} fill={ANIM.muted} fontSize={16}>
            …
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '사진을 같은 크기의 네모 조각으로 자릅니다' },
          { from: 1 * BEAT, text: '조각 하나에는 점 하나와 달리 색뿐 아니라 작은 모양이 담겨 있습니다' },
          { from: 2 * BEAT, text: '조각 안의 점을 한 줄로 펼칩니다' },
          { from: 3 * BEAT, text: '펼친 줄을 규칙 하나로 짧은 꾸러미에 담습니다' },
          { from: 4 * BEAT, text: '모든 조각에 같은 규칙을 씁니다. 규칙은 학습으로 정합니다' },
          { from: 5 * BEAT, text: '이제 사진도 단어처럼 조각 꾸러미의 줄이 되었습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: position and summary ----------

const ORDER_BEATS = 5
const SLOT_X = (i: number) => 170 + i * 130
const SLOT_W = 110
const ROW1_Y = 110
const ROW2_Y = 214
const PIECE_NAMES = ['가', '나', '다', '라']
const SWAPPED = [3, 1, 2, 0]
const TAGS = ['왼쪽 위', '오른쪽 위', '왼쪽 아래', '오른쪽 아래']

function Order({ f }: { f: number }) {
  const lost = beat(f, 0, 30)
  const swapped = beat(f, 1, 30)
  const tags = beat(f, 2, 30)
  const blank = beat(f, 3, 30)
  const gather = fade(f, 4 * BEAT, 4 * BEAT + 60)
  const row2 = swapped * (1 - fade(f, 3 * BEAT, 3 * BEAT + 20))
  const mark = tags > 0.5 ? '≠' : '='
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <text x={170} y={92} fill={ANIM.muted} fontSize={14} opacity={fade(f, 0, 20) * (1 - fade(f, BEAT, BEAT + 20))}>
          사진 조각 네 개
        </text>
        {PIECE_NAMES.map((p, i) => (
          <Chip key={p} x={SLOT_X(i)} y={ROW1_Y} w={SLOT_W} label={p} opacity={fade(f, i * 6, i * 6 + 14)} />
        ))}
        <text x={SLOT_X(3) + SLOT_W / 2} y={ROW1_Y - 28} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={lost * (1 - swapped)}>
          어디 있던 조각?
        </text>
        {/* beat 1: the same pieces with two swapped look like the same line */}
        <g opacity={row2}>
          {SWAPPED.map((k, i) => (
            <Chip key={i} x={SLOT_X(i)} y={ROW2_Y} w={SLOT_W} label={PIECE_NAMES[k]} />
          ))}
          <text x={SLOT_X(1) + SLOT_W + 5} y={196} textAnchor="middle" fill={ANIM.accent} fontSize={30} fontWeight={600}>
            {mark}
          </text>
          <text x={40} y={ROW2_Y + 28} fill={ANIM.muted} fontSize={14}>
            자리를 바꾼 줄
          </text>
        </g>
        {/* beat 2: position tags tell the two lines apart */}
        {TAGS.map((t, i) => (
          <g key={t} opacity={tags}>
            <text x={SLOT_X(i) + SLOT_W / 2} y={ROW1_Y + 70} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
              {t}
            </text>
            <g opacity={row2}>
              <text x={SLOT_X(i) + SLOT_W / 2} y={ROW2_Y + 70} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
                {t}
              </text>
            </g>
          </g>
        ))}
        {/* beats 3 and 4: one blank piece in front gathers from the rest */}
        <g opacity={blank}>
          <Chip x={40} y={ROW1_Y} w={100} label="빈 조각" size={16} lit={1} />
        </g>
        {PIECE_NAMES.map((p, i) => (
          <Arrow key={p} d={arc(SLOT_X(i) + SLOT_W / 2, ROW1_Y - 4, 90, ROW1_Y - 4, -50 - i * 8)} t={gather} color={ANIM.accent} width={1.5} />
        ))}
        <text x={90} y={ROW1_Y + 70} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={gather}>
          사진 전체의 요약
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '조각을 줄 세우면 어디에 있던 조각인지는 줄에서 사라집니다' },
          { from: 1 * BEAT, text: '두 조각의 자리를 바꾼 사진도 모델에게는 같은 줄입니다' },
          { from: 2 * BEAT, text: '그래서 조각마다 자리 표시를 더해 줍니다. 이제 두 줄은 다릅니다' },
          { from: 3 * BEAT, text: '사진 전체를 대표할 빈 조각도 맨 앞에 하나 붙입니다' },
          { from: 4 * BEAT, text: '이 빈 조각에 다른 조각의 정보를 반영해 사진 전체를 요약합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: into a Transformer ----------

const VIT_BEATS = 4
const COL_IN = 70
const COL_OUT = 660
const STACK = { x: 320, w: 160, h: 40 }
const ROW_LABELS = ['조각', '집게', '조각', '조각', '큐브']
const ROW_X = (i: number) => 90 + i * 124

function VitStack({ f }: { f: number }) {
  const flow = Math.max(within(f, 0, BEAT, 16), fade(f, 3 * BEAT, 3 * BEAT + 20))
  const row = within(f, BEAT, 3 * BEAT, 16)
  const ask = beat(f, 1, 50)
  const far = beat(f, 2, 40)
  const name = beat(f, 3, 40)
  const rc = (i: number) => ROW_X(i) + 40
  const farGate = fade(f, 2 * BEAT, 2 * BEAT + 30)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={flow}>
          {[0, 1, 2, 3, 4].map((i) => (
            <g key={i}>
              <Chip x={COL_IN} y={70 + i * 40} w={76} h={30} label="꾸러미" size={12} opacity={fade(f, i * 5, i * 5 + 14)} />
              <Chip x={COL_OUT} y={70 + i * 40} w={76} h={30} label="꾸러미" size={12} opacity={fade(f, 2 * 30 + i * 5, 2 * 30 + i * 5 + 14)} />
            </g>
          ))}
          <Arrow d={line(COL_IN + 82, 160, STACK.x - 6, 160)} t={fade(f, 30, 60)} color={ANIM.muted} width={1.5} />
          {[0, 1, 2].map((k) => (
            <g key={k} opacity={fade(f, 50 + k * 10, 70 + k * 10)}>
              <rect x={STACK.x} y={86 + k * 56} width={STACK.w} height={STACK.h + 4} rx={10} fill={ANIM.card} stroke={k === 0 ? ANIM.accent : ANIM.border} strokeWidth={1.5} />
              <text x={STACK.x + STACK.w / 2} y={86 + k * 56 + 28} textAnchor="middle" fill={ANIM.text} fontSize={15} fontWeight={500}>
                {k === 0 ? '조각끼리 정보 교환' : '같은 계산'}
              </text>
            </g>
          ))}
          <Arrow d={line(STACK.x + STACK.w + 6, 160, COL_OUT - 6, 160)} t={fade(f, 80, 105)} color={ANIM.muted} width={1.5} />
          <text x={STACK.x + STACK.w / 2} y={274} textAnchor="middle" fill={ANIM.accent} fontSize={22} fontWeight={600} opacity={name}>
            ViT
          </text>
        </g>
        <g opacity={row}>
          {ROW_LABELS.map((l, i) => (
            <Chip key={i} x={ROW_X(i)} y={190} w={80} label={l} lit={i === 1 ? 0.6 : i === 4 ? far : 0} />
          ))}
          <g opacity={1 - farGate}>
            {[0, 2, 3].map((i) => (
              <Arrow key={i} d={arc(rc(1), 186, rc(i), 186, -(Math.abs(i - 1) * 16 + 18))} t={ask} color={ANIM.muted} width={1.5} />
            ))}
          </g>
          <Arrow d={arc(rc(1), 186, rc(4), 186, -64)} t={ask} color={ANIM.accent} width={ask > 0 ? 5 : 1} />
          <g opacity={far}>
            <rect x={ROW_X(0) - 10} y={176} width={ROW_X(2) + 90 - ROW_X(0)} height={80} rx={12} fill="none" stroke={ANIM.muted} strokeWidth={1.5} strokeDasharray="6 5" />
            <text x={(ROW_X(0) + ROW_X(2) + 80) / 2} y={278} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
              예전 방식은 여기까지
            </text>
            <text x={rc(4)} y={278} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
              이 구조는 처음부터
            </text>
          </g>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '줄 선 조각들은 글의 단어와 똑같이 Transformer 에 들어갑니다' },
          { from: 1 * BEAT, text: '조각마다 다른 조각이 얼마나 관련 있는지 계산해 정보를 반영합니다' },
          { from: 2 * BEAT, text: '예전 방식은 가까운 곳만 보지만, 이 구조는 처음부터 먼 조각도 봅니다' },
          { from: 3 * BEAT, text: '사진을 조각으로 잘라 Transformer 에 넣는 방법을 ViT 라고 부릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: piece size and data ----------

const COST_BEATS = 4
const CHART = { x0: 120, x1: 680, y0: 280, y1: 70 }
const OLD_CURVE = 'M 120 250 Q 200 90 680 105'
const NEW_CURVE = 'M 120 275 Q 480 270 680 60'

function Cost({ f }: { f: number }) {
  const grids = within(f, 0, BEAT, 16)
  const bars = within(f, BEAT, 2 * BEAT, 16)
  const chart = Math.max(beat(f, 2, 30), 0)
  const oldT = fade(f, 2 * BEAT, 2 * BEAT + 50)
  const newT = 0.45 * fade(f, 2 * BEAT + 40, 3 * BEAT - 10) + 0.55 * fade(f, 3 * BEAT, 3 * BEAT + 90)
  const coarse = { x: 100, y: 100, cols: 4, rows: 3, cell: 40 }
  const fine = { x: 440, y: 100, cols: 8, rows: 6, cell: 20 }
  const cubeBox = (g: { x: number; y: number; cols: number; rows: number; cell: number }) => ({ x: g.x + g.cols * g.cell * 0.62, y: g.y + g.rows * g.cell * 0.17, size: g.cols * g.cell * 0.18 })
  const bar = (x: number, y: number, w: number, color: string, label: string) => (
    <g>
      <text x={x - 10} y={y + 14} textAnchor="end" fill={ANIM.muted} fontSize={14}>
        {label}
      </text>
      <rect x={x} y={y} width={w * bars} height={20} rx={4} fill={color} />
    </g>
  )
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={grids}>
          {[coarse, fine].map((g, gi) => {
            const c = cubeBox(g)
            return (
              <g key={gi}>
                <rect x={g.x} y={g.y} width={g.cols * g.cell} height={g.rows * g.cell} rx={4} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
                <rect x={c.x} y={c.y} width={c.size} height={c.size} rx={2} fill={ANIM.object} />
                {Array.from({ length: g.rows }, (_, r) =>
                  Array.from({ length: g.cols }, (_, k) => (
                    <rect key={`${r}-${k}`} x={g.x + k * g.cell} y={g.y + r * g.cell} width={g.cell} height={g.cell} fill="none" stroke={ANIM.border} />
                  )),
                )}
                <text x={g.x + (g.cols * g.cell) / 2} y={g.y - 12} textAnchor="middle" fill={gi === 1 ? ANIM.accent : ANIM.muted} fontSize={14}>
                  {gi === 0 ? '굵게 자름' : '잘게 자름'}
                </text>
                <text x={g.x + (g.cols * g.cell) / 2} y={g.y + g.rows * g.cell + 24} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
                  {gi === 0 ? '큐브가 조각 한 칸 안에' : '큐브 모양이 여러 조각에'}
                </text>
              </g>
            )
          })}
        </g>
        <g opacity={bars}>
          <text x={230} y={92} fill={ANIM.muted} fontSize={14}>
            조각 수
          </text>
          {bar(230, 100, 20, ANIM.muted, '굵게')}
          {bar(230, 128, 80, ANIM.accent, '잘게')}
          <text x={230} y={186} fill={ANIM.muted} fontSize={14}>
            서로 묻는 쌍
          </text>
          {bar(230, 194, 20, ANIM.muted, '굵게')}
          {bar(230, 222, 320, ANIM.object, '잘게')}
        </g>
        <g opacity={chart}>
          <path d={`M ${CHART.x0} ${CHART.y0} L ${CHART.x1} ${CHART.y0} M ${CHART.x0} ${CHART.y0} L ${CHART.x0} ${CHART.y1}`} stroke={ANIM.border} strokeWidth={1.5} fill="none" />
          <text x={CHART.x0 + 6} y={CHART.y1 - 6} fill={ANIM.muted} fontSize={13}>
            잘 맞힘
          </text>
          <text x={CHART.x0} y={CHART.y0 + 20} fill={ANIM.muted} fontSize={13}>
            배운 사진 적음
          </text>
          <text x={CHART.x1} y={CHART.y0 + 20} textAnchor="end" fill={ANIM.muted} fontSize={13}>
            많음
          </text>
        </g>
        <Arrow d={OLD_CURVE} t={oldT} color={ANIM.muted} width={3} head={false} />
        <Arrow d={NEW_CURVE} t={newT} color={ANIM.accent} width={3} head={false} />
        <text x={470} y={92} fill={ANIM.muted} fontSize={14} opacity={oldT}>
          예전 방식
        </text>
        <text x={590} y={252} fill={ANIM.accent} fontSize={14} opacity={newT > 0.1 ? 1 : 0}>
          조각 방식
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '조각을 작게 자르면 사진을 더 자세히 볼 수 있습니다' },
          { from: 1 * BEAT, text: '대신 조각이 많아져서, 서로 비교하는 횟수는 훨씬 더 빨리 늘어납니다' },
          { from: 2 * BEAT, text: '예전 방식은 사진의 성질을 미리 알고 시작합니다' },
          { from: 2 * BEAT + 60, text: '이 구조는 모두 새로 배워야 해서 처음에는 더딥니다' },
          { from: 3 * BEAT, text: '하지만 사진을 아주 많이 보여 주면 이 구조가 앞서 갑니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 6: the robot ----------

const ROBOT_BEATS = 5
const PCOL = { x: 300, y: 64, w: 60, h: 30, step: 38 }
const BOX = { x: 560, y: 100, w: 190, h: 150 }
const pieceMid = (i: number) => PCOL.y + i * PCOL.step + PCOL.h / 2
const WORD_Y = (i: number) => 110 + i * 56

function Robot({ f }: { f: number }) {
  const inputs = beat(f, 0, 40)
  const blur = only(f, 1)
  const fan = beat(f, 2, 50)
  const pick = only(f, 3)
  const name = beat(f, 4, 40)
  const dim = 1 - 0.7 * blur
  const cubePiece = 2
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={inputs}>
          {WORD_LABELS.map((w, i) => (
            <Chip key={w} x={60} y={WORD_Y(i)} w={90} label={w} lit={i === 1 ? pick : 0} />
          ))}
          <text x={PCOL.x + PCOL.w / 2} y={PCOL.y - 8} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            사진 조각
          </text>
          <rect x={BOX.x} y={BOX.y} width={BOX.w} height={BOX.h} rx={12} fill={ANIM.card} stroke={name > 0.5 ? ANIM.accent : ANIM.border} strokeWidth={1.5} />
          <text x={BOX.x + BOX.w / 2} y={BOX.y + BOX.h / 2 + 6} textAnchor="middle" fill={ANIM.text} fontSize={18} fontWeight={500}>
            언어 모델
          </text>
        </g>
        {Array.from({ length: 6 }, (_, i) => (
          <Chip key={i} x={PCOL.x} y={PCOL.y + i * PCOL.step} w={PCOL.w} h={PCOL.h} label="조각" size={12} opacity={inputs * dim} lit={i === cubePiece ? pick : 0} />
        ))}
        {/* beat 1: squeezed into one summary, the place of the cup blurs */}
        <g opacity={blur}>
          {Array.from({ length: 6 }, (_, i) => (
            <Arrow key={i} d={line(PCOL.x + PCOL.w + 6, pieceMid(i), 440, 170)} t={blur} color={ANIM.muted} width={1.2} head={false} />
          ))}
          <Chip x={444} y={148} w={84} label="요약 하나" size={14} opacity={0.6} />
          <text x={486} y={200} textAnchor="middle" fill={ANIM.accent} fontSize={15}>
            컵이 어디?
          </text>
        </g>
        {/* beat 2: every piece goes in instead */}
        {Array.from({ length: 6 }, (_, i) => (
          <Arrow key={i} d={line(PCOL.x + PCOL.w + 6, pieceMid(i), BOX.x - 6, BOX.y + 20 + i * 22)} t={fan} color={ANIM.accent} width={1.5} />
        ))}
        {/* beat 3: the word finds its piece */}
        <Arrow d={arc(156, WORD_Y(1) + 15, PCOL.x - 6, pieceMid(cubePiece), -60)} t={pick} color={ANIM.accent} width={3} />
        <text x={228} y={WORD_Y(1) - 40} textAnchor="middle" fill={ANIM.accent} fontSize={13} opacity={pick}>
          컵이 찍힌 조각
        </text>
        {/* beat 4: the encoder in front */}
        <g opacity={name}>
          <Chip x={190} y={236} w={64} h={36} label="ViT" size={16} lit={1} />
          <Arrow d={arc(254, 254, PCOL.x - 4, pieceMid(5), 20)} t={name} color={ANIM.accent} width={1.5} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇 팔은 사진 조각과 "빨간 컵 집어" 라는 말을 함께 읽습니다' },
          { from: 1 * BEAT, text: '사진 전체를 요약 하나로 줄이면 컵이 어디 있는지가 흐려집니다' },
          { from: 2 * BEAT, text: '그래서 요약 하나 대신 조각을 전부 언어 모델에 넘깁니다' },
          { from: 3 * BEAT, text: '말 속의 "컵" 에 컵이 찍힌 조각의 정보가 반영됩니다' },
          { from: 4 * BEAT, text: 'OpenVLA 와 π0 같은 로봇 모델이 이 방식으로 사진을 읽습니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '사진', beats: PHOTO_BEATS, Scene: PhotoScene },
  { title: '조각', beats: PIECE_BEATS, Scene: Pieces },
  { title: '자리와 요약', beats: ORDER_BEATS, Scene: Order },
  { title: 'ViT', beats: VIT_BEATS, Scene: VitStack },
  { title: '크기와 데이터', beats: COST_BEATS, Scene: Cost },
  { title: '로봇', beats: ROBOT_BEATS, Scene: Robot },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function VitIntro() {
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
  component: VitIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
