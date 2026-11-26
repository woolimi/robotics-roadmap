import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole CNN lesson told without a single number or formula, using one running example: a cup in a camera photo.
// A photo is only a grid of brightness → what goes wrong when it is flattened into one long row and every cell is
// learned separately (move the cup and everything changes) → one small cup-shaped plate slid over the photo, whose
// reaction map follows the cup when the cup moves → several plates, shrinking, and stacking layers (lines → corners →
// cup) learned from right/wrong answers → how a robot like ACT keeps the map's positions so the hand can go to the cup.
// One beat is one caption; nothing moves that the caption does not talk about. The captions use the lessons' voice:
// polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

/** a fixed, uneven brightness for the cell at (row, col): 0.1 .. 0.6 */
const bright = (r: number, c: number) => 0.1 + (((r * 5 + c * 3) % 7) / 7) * 0.5

/** a photo drawn as a grid of cells with one 2x2 cup; `gray` turns the cup into plain brightness */
function Photo({
  x,
  y,
  cols,
  rows,
  cell,
  cupRow,
  cupCol,
  cellIn = () => 1,
  cupIn = 1,
  shade = 0,
  gray = 0,
  lit = [],
}: {
  x: number
  y: number
  cols: number
  rows: number
  cell: number
  cupRow: number
  cupCol: number
  cellIn?: (r: number, c: number) => number
  cupIn?: number
  shade?: number
  gray?: number
  lit?: [number, number][]
}) {
  const cx = x + cupCol * cell + 1
  const cy = y + cupRow * cell + 1
  const cs = 2 * cell - 2
  return (
    <g>
      {Array.from({ length: rows }, (_, r) =>
        Array.from({ length: cols }, (_, c) => (
          <g key={`${r}-${c}`} opacity={cellIn(r, c)}>
            <rect x={x + c * cell + 1} y={y + r * cell + 1} width={cell - 2} height={cell - 2} rx={3} fill={ANIM.card} stroke={ANIM.border} />
            {shade > 0 && <rect x={x + c * cell + 1} y={y + r * cell + 1} width={cell - 2} height={cell - 2} rx={3} fill={ANIM.muted} opacity={shade * bright(r, c)} />}
          </g>
        )),
      )}
      <rect x={cx} y={cy} width={cs} height={cs} rx={4} fill={ANIM.object} opacity={(1 - gray) * cupIn} />
      <rect x={cx} y={cy} width={cs} height={cs} rx={4} fill={ANIM.muted} opacity={gray * 0.9 * cupIn} />
      {lit.map(([r, c]) => (
        <rect key={`${r}-${c}`} x={x + c * cell + 1} y={y + r * cell + 1} width={cell - 2} height={cell - 2} rx={3} fill="none" stroke={ANIM.accent} strokeWidth={2.5} />
      ))}
    </g>
  )
}

// ---------- chapter 1: a photo is a grid of brightness ----------

const P1 = { x: 208, y: 56, cols: 12, rows: 7, cell: 32 }
const CUP_ROW = 2
const CUP_COL_A = 3
const CUP_COL_B = 7
const PHOTO_BEATS = 6

function PhotoScene({ f }: { f: number }) {
  const gridIn = (r: number, c: number) => fade(f, 6 + (r + c) * 3, 22 + (r + c) * 3)
  const shade = beat(f, 1, 40)
  const gray = beat(f, 2, 40)
  const reach = beat(f, 3, 50)
  const move = fade(f, 4 * BEAT + 10, 4 * BEAT + 60)
  const cupCol = CUP_COL_A + (CUP_COL_B - CUP_COL_A) * move
  const changed = beat(f, 5, 30)
  const lit: [number, number][] = changed > 0.5 ? [[2, 3], [2, 4], [3, 3], [3, 4], [2, 7], [2, 8], [3, 7], [3, 8]] : []
  const cupX = P1.x + CUP_COL_A * P1.cell
  const cupY = P1.y + CUP_ROW * P1.cell
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Photo {...P1} cupRow={CUP_ROW} cupCol={cupCol} cellIn={gridIn} cupIn={fade(f, 20, 50)} shade={shade} gray={gray} lit={lit} />
        <rect
          x={cupX + 1}
          y={cupY + 1}
          width={2 * P1.cell - 2}
          height={2 * P1.cell - 2}
          rx={4}
          fill="none"
          stroke={ANIM.muted}
          strokeDasharray="5 4"
          opacity={move * 0.9}
        />
        <Chip x={60} y={148} w={70} h={46} label="손" lit={reach} opacity={reach} />
        <Arrow d={line(136, 171, cupX - 6, cupY + 28)} t={reach * (1 - move)} color={ANIM.accent} />
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '카메라가 찍은 사진은 작은 칸이 가득 모인 격자입니다' },
          { from: 1 * BEAT, text: '칸마다 밝은 정도가 하나씩 정해져 있습니다' },
          { from: 2 * BEAT, text: '로봇이 아는 것은 이 칸들의 밝기뿐입니다' },
          { from: 3 * BEAT, text: '이 밝기만 보고 컵을 찾아 손을 뻗어야 합니다' },
          { from: 4 * BEAT, text: '그런데 컵이 조금만 움직이면 어떻게 될까요?' },
          { from: 5 * BEAT, text: '컵 모양은 그대로인데 밝기가 달라진 칸이 한꺼번에 생깁니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: flatten the photo, learn every cell on its own ----------

const MG = { x: 304, y: 58, cols: 8, rows: 4, cell: 24 }
const ST = { x: 48, y: 186, n: 32, cw: 22, h: 26 }
const ST2_Y = 258
const BAR_Y = 216
const RED1 = [10, 11, 18, 19]
const RED2 = [12, 13, 20, 21]
const FLAT_BEATS = 6
const stripX = (i: number) => ST.x + i * ST.cw
const stripC = (i: number) => stripX(i) + ST.cw / 2

function Strip({ y, red, opacity = 1, lit = false }: { y: number; red: number[]; opacity?: number; lit?: boolean }) {
  return (
    <g opacity={opacity}>
      {Array.from({ length: ST.n }, (_, i) => (
        <rect
          key={i}
          x={stripX(i) + 1}
          y={y}
          width={ST.cw - 2}
          height={ST.h}
          rx={3}
          fill={red.includes(i) ? ANIM.object : ANIM.card}
          stroke={lit && red.includes(i) ? ANIM.accent : ANIM.border}
          strokeWidth={lit && red.includes(i) ? 2.5 : 1}
        />
      ))}
    </g>
  )
}

function Flatten({ f }: { f: number }) {
  const flat = beat(f, 0, 40)
  const split = beat(f, 1, 30)
  const bars = beat(f, 2, 40)
  const second = beat(f, 3, 40)
  const sweep = fade(f, 4 * BEAT + 10, 4 * BEAT + 100) * ST.n
  const same = beat(f, 5, 40)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Photo {...MG} cupRow={1} cupCol={2} cellIn={() => fade(f, 0, 20)} cupIn={fade(f, 0, 20)} />
        <Arrow d={line(MG.x + 96, MG.y + 100, MG.x + 96, ST.y - 8)} t={flat} color={ANIM.muted} width={1.5} />
        <g opacity={flat}>
          <Strip y={ST.y} red={RED1} />
        </g>
        {/* beat 1: the cup falls apart into two pieces of the long row */}
        <g opacity={split}>
          {[10, 18].map((i) => (
            <rect key={i} x={stripX(i) - 1} y={ST.y - 3} width={2 * ST.cw} height={ST.h + 6} rx={5} fill="none" stroke={ANIM.accent} strokeWidth={2} />
          ))}
        </g>
        {/* beat 2 and 4: one learned value under every cell */}
        <g opacity={bars * (1 - same * 0.6)}>
          {Array.from({ length: ST.n }, (_, i) => {
            const isRed = RED1.includes(i)
            const grown = i < sweep
            return <rect key={i} x={stripX(i) + 2} y={BAR_Y} width={ST.cw - 4} height={8} rx={2} fill={isRed ? ANIM.accent : ANIM.muted} opacity={isRed ? 0.95 : grown ? 0.85 : 0.35} />
          })}
          <text x={ST.x} y={242} fill={ANIM.muted} fontSize={13}>
            칸마다 따로 배운 값
          </text>
        </g>
        {/* beat 3: the shifted cup lights other cells */}
        <g opacity={second}>
          <Strip y={ST2_Y} red={RED2} lit />
          <text x={stripC(12)} y={ST2_Y + ST.h + 22} fill={ANIM.accent} fontSize={13}>
            배운 적 없는 자리
          </text>
        </g>
        {/* beat 5: it is still the same cup */}
        <Arrow d={line(stripC(11), 230, stripC(13), ST2_Y - 6)} t={same} color={ANIM.accent} width={2} />
        <Arrow d={line(stripC(19), 230, stripC(21), ST2_Y - 6)} t={same} color={ANIM.accent} width={2} />
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '예전에는 사진을 한 줄로 길게 펴서 판단했습니다' },
          { from: 1 * BEAT, text: '그러면 컵은 서로 떨어진 두 토막으로 갈라집니다' },
          { from: 2 * BEAT, text: '모델은 칸마다 따로 "여기가 컵인가" 를 배웁니다' },
          { from: 3 * BEAT, text: '컵이 두 칸 옆으로 가면 켜지는 칸이 전부 달라집니다' },
          { from: 4 * BEAT, text: '사진이 커질수록 칸마다 배울 것도 그만큼 늘어납니다' },
          { from: 5 * BEAT, text: '같은 컵은 어디에 있든 같은 방법으로 찾을 수 있어야 합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: one small plate slid over the photo ----------

const P3 = { x: 40, y: 70, cols: 12, rows: 7, cell: 30 }
const MP = { x: 476, y: 130, cols: 11, rows: 6, cell: 24 }
const PLATE_BEATS = 9
const CUP_R3 = 2
const CUP_C3 = 3

/** how much a 2x2 plate whose top-left is at (r, c) overlaps a 2x2 cup whose top-left is at (CUP_R3, cupCol): 0..1 */
const overlap = (r: number, c: number, cupCol: number) => (Math.max(0, 2 - Math.abs(c - cupCol)) * Math.max(0, 2 - Math.abs(r - CUP_R3))) / 4

function Plate({ f }: { f: number }) {
  const cardIn = beat(f, 0, 40)
  const winIn = beat(f, 1, 20) * (1 - fade(f, 4 * BEAT, 4 * BEAT + 30))
  const sweepT = fade(f, 2 * BEAT + 10, 2 * BEAT + 110)
  const idx = Math.min(65, Math.floor(sweepT * 66))
  const cupCol = CUP_C3 + 5 * fade(f, 5 * BEAT + 10, 5 * BEAT + 70)
  const toCup = fade(f, 3 * BEAT, 3 * BEAT + 40)
  let wr: number
  let wc: number
  if (f < 2 * BEAT + 10) {
    wr = CUP_R3
    wc = 1 + 2 * fade(f, BEAT + 20, BEAT + 100)
  } else if (f < 3 * BEAT) {
    wr = Math.floor(idx / 11)
    wc = idx % 11
  } else {
    wr = 5 + (CUP_R3 - 5) * toCup
    wc = 10 + (CUP_C3 - 10) * toCup
  }
  const ov = overlap(wr, wc, CUP_C3)
  const filled = (r: number, c: number) => (f >= 3 * BEAT ? true : f >= 2 * BEAT + 10 && r * 11 + c < idx)
  const named = fade(f, 6 * BEAT, 6 * BEAT + 30)
  const pointer = beat(f, 3, 60) * (1 - beat(f, 5, 20))
  const mapCx = MP.x + CUP_C3 * MP.cell + MP.cell / 2
  const mapCy = MP.y + CUP_R3 * MP.cell + MP.cell / 2
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Photo {...P3} cupRow={CUP_R3} cupCol={cupCol} />
        <rect
          x={P3.x + CUP_C3 * P3.cell + 1}
          y={P3.y + CUP_R3 * P3.cell + 1}
          width={2 * P3.cell - 2}
          height={2 * P3.cell - 2}
          rx={4}
          fill="none"
          stroke={ANIM.muted}
          strokeDasharray="5 4"
          opacity={beat(f, 5, 30) * 0.9}
        />
        {/* the plate: a small cup-shaped card, and its copy that slides over the photo */}
        <g opacity={cardIn}>
          <rect x={MP.x} y={60} width={52} height={52} rx={8} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={1.5} />
          <rect x={MP.x + 8} y={68} width={36} height={36} rx={4} fill={ANIM.object} />
          <text x={MP.x + 66} y={92} fill={ANIM.accent} fontSize={15}>
            {f >= 6 * BEAT ? 'filter' : '판'}
          </text>
        </g>
        <rect
          x={P3.x + wc * P3.cell}
          y={P3.y + wr * P3.cell}
          width={2 * P3.cell}
          height={2 * P3.cell}
          rx={5}
          fill={ANIM.accent}
          fillOpacity={0.08 + 0.3 * ov}
          stroke={ANIM.accent}
          strokeWidth={1.5 + 2 * ov}
          opacity={winIn}
        />
        {/* the map of reactions */}
        {Array.from({ length: MP.rows }, (_, r) =>
          Array.from({ length: MP.cols }, (_, c) => {
            const v = f >= 5 * BEAT ? overlap(r, c, cupCol) : overlap(r, c, CUP_C3)
            return (
              <g key={`${r}-${c}`} opacity={cardIn}>
                <rect x={MP.x + c * MP.cell} y={MP.y + r * MP.cell} width={MP.cell - 2} height={MP.cell - 2} rx={3} fill={ANIM.card} stroke={ANIM.border} />
                {filled(r, c) && <rect x={MP.x + c * MP.cell} y={MP.y + r * MP.cell} width={MP.cell - 2} height={MP.cell - 2} rx={3} fill={ANIM.accent} opacity={v * 0.95} />}
              </g>
            )
          }),
        )}
        <Arrow d={line(P3.x + (CUP_C3 + 2) * P3.cell + 8, P3.y + 3 * P3.cell, mapCx - 16, mapCy)} t={pointer} color={ANIM.accent} width={2} />
        <text x={MP.x} y={MP.y - 8} fill={ANIM.accent} fontSize={14} opacity={named}>
          feature map
        </text>
        <text x={MP.x} y={MP.y + MP.rows * MP.cell + 20} fill={ANIM.muted} fontSize={13} opacity={beat(f, 4, 30) * (1 - named)}>
          밝을수록 판과 닮은 곳
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '컵 모양을 한 작은 판 하나를 만들어 봅시다' },
          { from: 1 * BEAT, text: '이 판을 사진 위에 올려 얼마나 닮았는지 봅니다' },
          { from: 2 * BEAT, text: '한 칸씩 옮겨 가며 사진 전체를 훑습니다' },
          { from: 3 * BEAT, text: '컵이 있는 자리에서 가장 크게 반응합니다' },
          { from: 4 * BEAT, text: '그 결과가 "이 모양이 어디 있나" 를 적은 지도입니다' },
          { from: 5 * BEAT, text: '컵이 움직여도 같은 판으로 찾으니 반응도 같이 움직입니다' },
          { from: 6 * BEAT, text: '이 계산을 convolution 이라고 부릅니다' },
          { from: 7 * BEAT, text: '판은 filter 라고 부릅니다' },
          { from: 8 * BEAT, text: '지도는 feature map 이라고 부릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: several plates, shrinking, stacking layers ----------

const STACK_BEATS = 8
const ROW_Y = [62, 140, 218]
const MAPA = { x: 460, cols: 9, rows: 3, cell: 22 }
// which cells of the three example maps are bright: a vertical streak, a horizontal streak, a diagonal
const STREAK: [number, number][][] = [
  [[0, 3], [1, 3], [2, 3], [0, 4], [1, 4], [2, 4]],
  [[1, 2], [1, 3], [1, 4], [1, 5], [1, 6]],
  [[0, 2], [1, 3], [2, 4], [0, 3], [1, 4], [2, 5]],
]
const POOL = { x: 210, y: 70, cell: 44 }
const POOL_OUT = { x: 490, y: 84, cell: 70 }
const GROUP_LEVEL = [[0.9, 0.6], [0.7, 1]]
const STATIC_BRIGHT: [number, number][][] = [[[0, 1], [0, 0]], [[1, 0], [1, 1]]]
const MOVING: [number, number][] = [[0, 0], [0, 1], [1, 1], [1, 0]]
const LAYERS = [
  { x: 40, w: 80, first: '사진', second: '사진' },
  { x: 170, w: 120, first: '층 1', second: '선' },
  { x: 340, w: 120, first: '층 2', second: '모서리' },
  { x: 510, w: 120, first: '층 3', second: '컵' },
]
const SEE = [0, 30, 70, 120]

function Stack({ f }: { f: number }) {
  const phaseB = beat(f, 2, 30) * (1 - beat(f, 4, 30))
  const phaseA = 1 - beat(f, 2, 30)
  const phaseC = beat(f, 4, 30)
  const filtersIn = (i: number) => fade(f, 10 + i * 14, 34 + i * 14)
  const mapsIn = beat(f, 1, 40)
  const poolIn = beat(f, 2, 40)
  const roundMoves = Math.floor(fade(f, 3 * BEAT, 4 * BEAT - 10) * 4) % 4
  const named = beat(f, 5, 30)
  const bars = beat(f, 5, 50) * (1 - beat(f, 6, 24))
  const learn = beat(f, 6, 50)
  const chipY = 124
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {/* beats 0-1: three plates, three maps */}
        <g opacity={phaseA}>
          <Photo x={70} y={125} cols={7} rows={4} cell={24} cupRow={1} cupCol={2} />
          {ROW_Y.map((y, i) => {
            const cx = 330
            return (
              <g key={i}>
                <g opacity={filtersIn(i)}>
                  <rect x={cx} y={y + 7} width={52} height={52} rx={8} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={1.5} />
                  {i === 0 && <rect x={cx + 23} y={y + 13} width={6} height={40} rx={2} fill={ANIM.text} />}
                  {i === 1 && <rect x={cx + 6} y={y + 30} width={40} height={6} rx={2} fill={ANIM.text} />}
                  {i === 2 && <line x1={cx + 10} y1={y + 52} x2={cx + 42} y2={y + 14} stroke={ANIM.text} strokeWidth={6} strokeLinecap="round" />}
                  <Arrow d={line(244, 173, cx - 6, y + 33)} t={filtersIn(i)} color={ANIM.muted} width={1.5} />
                </g>
                <g opacity={mapsIn}>
                  <Arrow d={line(cx + 58, y + 33, MAPA.x - 6, y + 33)} t={mapsIn} color={ANIM.muted} width={1.5} />
                  {Array.from({ length: MAPA.rows }, (_, r) =>
                    Array.from({ length: MAPA.cols }, (_, c) => {
                      const on = STREAK[i].some(([sr, sc]) => sr === r && sc === c)
                      return <rect key={`${r}-${c}`} x={MAPA.x + c * MAPA.cell} y={y + r * MAPA.cell} width={MAPA.cell - 2} height={MAPA.cell - 2} rx={3} fill={on ? ANIM.accent : ANIM.card} opacity={on ? 0.9 : 1} stroke={ANIM.border} />
                    }),
                  )}
                </g>
              </g>
            )
          })}
        </g>
        {/* beats 2-3: four cells become one */}
        <g opacity={phaseB}>
          {Array.from({ length: 4 }, (_, r) =>
            Array.from({ length: 4 }, (_, c) => {
              const gr = Math.floor(r / 2)
              const gc = Math.floor(c / 2)
              const [lr, lc] = [r % 2, c % 2]
              const isMovingGroup = gr === 0 && gc === 1
              const [br, bc] = isMovingGroup ? MOVING[roundMoves] : STATIC_BRIGHT[gr][gc]
              const on = lr === br && lc === bc
              return <rect key={`${r}-${c}`} x={POOL.x + c * POOL.cell} y={POOL.y + r * POOL.cell} width={POOL.cell - 3} height={POOL.cell - 3} rx={4} fill={on ? ANIM.accent : ANIM.card} opacity={on ? 0.35 + 0.65 * GROUP_LEVEL[gr][gc] : 1} stroke={ANIM.border} />
            }),
          )}
          <g opacity={poolIn}>
            {[0, 1].map((gr) =>
              [0, 1].map((gc) => (
                <rect key={`${gr}-${gc}`} x={POOL.x + gc * 2 * POOL.cell - 3} y={POOL.y + gr * 2 * POOL.cell - 3} width={2 * POOL.cell + 3} height={2 * POOL.cell + 3} rx={7} fill="none" stroke={ANIM.muted} strokeWidth={1.5} strokeDasharray="5 4" />
              )),
            )}
            <Arrow d={line(POOL.x + 4 * POOL.cell + 14, POOL.y + 2 * POOL.cell, POOL_OUT.x - 14, POOL.y + 2 * POOL.cell)} t={poolIn} color={ANIM.accent} />
            {[0, 1].map((gr) =>
              [0, 1].map((gc) => (
                <rect key={`o${gr}-${gc}`} x={POOL_OUT.x + gc * POOL_OUT.cell} y={POOL_OUT.y + gr * POOL_OUT.cell} width={POOL_OUT.cell - 4} height={POOL_OUT.cell - 4} rx={6} fill={ANIM.accent} opacity={0.35 + 0.65 * GROUP_LEVEL[gr][gc]} stroke={ANIM.border} />
              )),
            )}
          </g>
        </g>
        {/* beats 4-6: layers on top of layers */}
        <g opacity={phaseC}>
          {LAYERS.map((l, i) => (
            <g key={l.x}>
              <Chip x={l.x} y={chipY} w={l.w} h={46} label={named > 0.5 ? l.second : l.first} lit={i === 0 ? 0 : named * 0.4} />
              {i > 0 && <Arrow d={line(LAYERS[i - 1].x + LAYERS[i - 1].w + 6, chipY + 23, l.x - 6, chipY + 23)} t={phaseC} color={ANIM.muted} width={1.5} />}
              {i > 0 && (
                <g opacity={bars}>
                  <rect x={l.x} y={chipY + 66} width={l.w} height={10} rx={4} fill={ANIM.border} />
                  <rect x={l.x} y={chipY + 66} width={SEE[i] * bars} height={10} rx={4} fill={ANIM.accent} />
                </g>
              )}
            </g>
          ))}
          <text x={170} y={chipY + 104} fill={ANIM.muted} fontSize={13} opacity={bars}>
            막대 = 한 칸이 사진에서 보는 범위
          </text>
          <g opacity={learn}>
            <Chip x={680} y={chipY} w={80} h={46} label="컵인가?" size={16} />
            <Arrow d={line(LAYERS[3].x + LAYERS[3].w + 6, chipY + 23, 674, chipY + 23)} t={learn} color={ANIM.muted} width={1.5} />
            <Arrow d={arc(720, chipY + 50, 230, chipY + 50, 96)} t={learn} color={ANIM.accent} width={2} />
            <text x={475} y={chipY + 130} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
              틀린 만큼 판을 고칩니다
            </text>
          </g>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '판은 하나가 아니라 여러 개를 씁니다. 판마다 찾는 모양이 다릅니다' },
          { from: 1 * BEAT, text: '판마다 지도가 한 장씩 나옵니다' },
          { from: 2 * BEAT, text: '지도가 크면 이웃한 칸 넷을 하나로 합쳐 줄입니다' },
          { from: 3 * BEAT, text: '묶음 안의 정확한 자리는 잃지만 모양이 있다는 것은 남습니다' },
          { from: 4 * BEAT, text: '판으로 훑고 줄이는 일을 층마다 되풀이해 쌓습니다' },
          { from: 5 * BEAT, text: '깊은 층일수록 한 칸에 반영되는 범위가 넓습니다' },
          { from: 5 * BEAT + 60, text: '선이 모여 모서리, 모서리가 모여 컵이 됩니다' },
          { from: 6 * BEAT, text: '판의 모양은 정답을 맞히며 학습으로 정합니다' },
          { from: 7 * BEAT, text: '이렇게 층을 쌓은 모델이 CNN 입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: the robot keeps the positions ----------

const P5 = { x: 40, y: 96, cols: 12, rows: 7, cell: 20 }
const M5 = { x: 470, y: 104, cols: 6, rows: 4, cell: 26, hitRow: 1, hitCol: 1 }
const ROBOT_BEATS = 5

function Robot({ f }: { f: number }) {
  const photoIn = beat(f, 0, 40)
  const cnnIn = beat(f, 0, 60)
  const mapIn = beat(f, 1, 40)
  const lost = beat(f, 2, 40) * (1 - beat(f, 3, 30))
  const where = beat(f, 3, 50) * (1 - beat(f, 4, 20))
  const keep = beat(f, 4, 50)
  const hitX = M5.x + M5.hitCol * M5.cell + M5.cell / 2
  const cupX = P5.x + 4 * P5.cell
  const cupY = P5.y + 3 * P5.cell
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g transform="translate(0 20)">
        <g opacity={photoIn}>
          <Photo {...P5} cupRow={2} cupCol={3} />
        </g>
        <Arrow d={line(P5.x + P5.cols * P5.cell + 10, 166, 300, 150)} t={cnnIn} color={ANIM.muted} width={1.5} />
        <g opacity={cnnIn}>
          {[3, 2, 1, 0].map((k) => (
            <rect key={k} x={310 + k * 6} y={96 - k * 6 + 6} width={100} height={100} rx={10} fill={ANIM.card} stroke={ANIM.border} />
          ))}
          <text x={360} y={152} textAnchor="middle" fill={ANIM.text} fontSize={16} fontWeight={500}>
            CNN
          </text>
        </g>
        <Arrow d={line(432, 150, M5.x - 10, 156)} t={mapIn} color={ANIM.muted} width={1.5} />
        <g opacity={mapIn}>
          {Array.from({ length: M5.rows }, (_, r) =>
            Array.from({ length: M5.cols }, (_, c) => {
              const hit = r === M5.hitRow && c === M5.hitCol
              return <rect key={`${r}-${c}`} x={M5.x + c * M5.cell} y={M5.y + r * M5.cell} width={M5.cell - 2} height={M5.cell - 2} rx={3} fill={hit ? ANIM.accent : ANIM.card} opacity={hit ? 0.95 : 1} stroke={ANIM.border} />
            }),
          )}
        </g>
        {/* beat 2: if the map were squashed to one answer, the position is gone */}
        <g opacity={lost}>
          <Arrow d={line(M5.x + (M5.cols * M5.cell) / 2, M5.y + M5.rows * M5.cell + 4, M5.x + (M5.cols * M5.cell) / 2, 246)} t={lost} color={ANIM.muted} width={1.5} />
          <Chip x={M5.x + 10} y={244} w={136} h={38} label="컵이 있다" size={15} />
        </g>
        {/* beat 3: but the hand needs to know where */}
        <Arrow d={arc(hitX, M5.y + 4, cupX + 18, cupY - 4, -120)} t={where} color={ANIM.accent} width={2} />
        {/* beat 4: the map goes on with its positions, and the hand goes to the cup */}
        <Chip x={676} y={M5.y + 30} w={72} h={46} label="손" lit={keep} opacity={keep} />
        <Arrow d={line(M5.x + M5.cols * M5.cell + 10, M5.y + 53, 668, M5.y + 53)} t={keep} color={ANIM.muted} width={1.5} />
        <Arrow d={arc(712, M5.y + 24, cupX + 20, cupY - 6, -150)} t={keep * 0.99} color={ANIM.accent} width={2.5} />
      </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇 팔 ACT 의 눈도 CNN 입니다. 카메라 사진이 들어갑니다' },
          { from: 1 * BEAT, text: 'CNN 은 사진을 크기가 작아진 지도로 바꿉니다' },
          { from: 2 * BEAT, text: '사진을 분류만 한다면 자리는 버려도 됩니다' },
          { from: 3 * BEAT, text: '하지만 로봇은 컵이 어디 있는지 알아야 손을 뻗습니다' },
          { from: 4 * BEAT, text: '그래서 자리 정보가 남은 지도를 그대로 넘겨, 손이 컵까지 갑니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '사진', beats: PHOTO_BEATS, Scene: PhotoScene },
  { title: '예전 방법', beats: FLAT_BEATS, Scene: Flatten },
  { title: '작은 판', beats: PLATE_BEATS, Scene: Plate },
  { title: '층의 적층', beats: STACK_BEATS, Scene: Stack },
  { title: '로봇 ACT', beats: ROBOT_BEATS, Scene: Robot },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function CnnIntro() {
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
  component: CnnIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
