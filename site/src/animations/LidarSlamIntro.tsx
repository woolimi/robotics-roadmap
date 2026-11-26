import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole LiDAR SLAM lesson told without a number or formula, with one robot driving once around a ring-shaped
// corridor: a robot in an unknown building needs a map to find its place and its place to draw the map → counting wheel
// turns drifts a little more with every metre, so after one lap the start wall is drawn twice → the floor is a table of
// squares, a light ray marks the squares it passes as empty and the square it hits as occupied → two views of the same
// wall are slid and turned until they overlap, which also fixes the wheel count (and a long straight corridor gives
// nothing to slide against) → dots for places the robot stood, lines for how far it moved, recognising the start
// again and spreading the mismatch over every line (a wrong match bends the whole map) → the names SLAM, occupancy
// grid, scan matching, pose graph, loop closure and slam_toolbox, the saved map file and AMCL. One beat is one caption;
// nothing moves that the caption does not talk about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

// ---------- the ring corridor all chapters share ----------

const OUT = { x: 150, y: 60, w: 500, h: 230 } // outer wall
const CORE = { x: 260, y: 130, w: 280, h: 90 } // the block the corridor goes around
const LOOP: [number, number][] = [
  [205, 95],
  [595, 95],
  [595, 255],
  [205, 255],
  [205, 95],
]
const SEG = LOOP.slice(1).map(([x, y], i) => Math.hypot(x - LOOP[i][0], y - LOOP[i][1]))
const CUM = SEG.reduce<number[]>((acc, l) => [...acc, acc[acc.length - 1] + l / SEG.reduce((a, b) => a + b, 0)], [0])
const DRIFT = [30, 42] // how far the wheel-counted position ends up from the real one after a lap

/** the real position after a fraction `s` of the lap */
function loopAt(s: number): [number, number] {
  const c = Math.min(1, Math.max(0, s))
  const k = Math.min(SEG.length - 1, CUM.findIndex((v, i) => i > 0 && c <= v) - 1)
  const u = (c - CUM[k]) / (CUM[k + 1] - CUM[k])
  return [LOOP[k][0] + (LOOP[k + 1][0] - LOOP[k][0]) * u, LOOP[k][1] + (LOOP[k + 1][1] - LOOP[k][1]) * u]
}
/** which way the robot faces after a fraction `s` of the lap, in degrees (0 = up) */
const headingAt = (s: number) => [90, 180, 270, 0][Math.min(3, Math.max(0, CUM.findIndex((v, i) => i > 0 && s <= v) - 1))]
/** the position the wheel count believes after a fraction `s` of the lap */
const driftAt = (s: number): [number, number] => {
  const [x, y] = loopAt(s)
  return [x + DRIFT[0] * s, y + DRIFT[1] * s]
}
/** the lap up to `s` as a path, along either the real or the wheel-counted route */
function lapPath(s: number, at: (s: number) => [number, number]) {
  const stops = [0, ...CUM.slice(1, 4).filter((v) => v < s), Math.min(1, s)]
  return stops.map((v, i) => `${i ? 'L' : 'M'} ${at(v)[0]} ${at(v)[1]}`).join(' ')
}

/** the robot seen from above, nose up before rotating */
function Robot({
  x,
  y,
  angle = 0,
  color = ANIM.accent,
  scale = 1,
  opacity = 1,
  dashed = false,
}: {
  x: number
  y: number
  angle?: number
  color?: string
  scale?: number
  opacity?: number
  dashed?: boolean
}) {
  return (
    <g opacity={opacity} transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`}>
      <path d="M -6 -8 L 0 -19 L 6 -8 Z" fill={color} />
      <rect x={-13} y={-8} width={26} height={16} rx={4} fill={ANIM.card} stroke={color} strokeWidth={2} strokeDasharray={dashed ? '4 3' : undefined} />
    </g>
  )
}

function Walls({
  dx = 0,
  dy = 0,
  color = ANIM.muted,
  opacity = 1,
  width = 2.5,
}: {
  dx?: number
  dy?: number
  color?: string
  opacity?: number
  width?: number
}) {
  return (
    <g opacity={opacity} fill="none" stroke={color} strokeWidth={width} strokeLinejoin="round">
      <rect x={OUT.x + dx} y={OUT.y + dy} width={OUT.w} height={OUT.h} rx={4} />
      <rect x={CORE.x + dx} y={CORE.y + dy} width={CORE.w} height={CORE.h} rx={4} />
    </g>
  )
}

// ---------- chapter 1: a building nobody has seen ----------

const START_BEATS = 5

function Start({ f }: { f: number }) {
  const known = beat(f, 1, 30)
  const toPlace = beat(f, 1, 40)
  const toMap = beat(f, 2, 40)
  const both = beat(f, 3, 30)
  const move = fade(f, 4 * BEAT + 10, 4 * BEAT + 110)
  const wallOpacity = 0.25 + 0.75 * known * (1 - both * 0.7)
  const s = 0.17 * move
  const [rx, ry] = loopAt(s)
  const paintTo = Math.max(OUT.x, rx)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Walls opacity={wallOpacity} />
        <g opacity={(1 - known) * beat(f, 0, 30)} fill={ANIM.muted} fontSize={30} textAnchor="middle">
          <text x={205} y={185}>
            ?
          </text>
          <text x={595} y={185}>
            ?
          </text>
          <text x={400} y={90}>
            ?
          </text>
          <text x={400} y={265}>
            ?
          </text>
        </g>
        {move > 0 && (
          <g stroke={ANIM.accent} strokeWidth={3.5} strokeLinecap="round">
            <line x1={OUT.x} y1={OUT.y} x2={paintTo} y2={OUT.y} />
            <line x1={CORE.x} y1={CORE.y} x2={Math.max(CORE.x, rx)} y2={CORE.y} />
          </g>
        )}
        <Chip x={290} y={152} label="지도" opacity={known} lit={toPlace * (1 - toMap)} />
        <Chip x={422} y={152} label="위치" opacity={known} lit={toMap * (1 - both)} />
        <Arrow d={arc(380, 160, 420, 160, -14)} t={toPlace} color={ANIM.accent} width={2} />
        <Arrow d={arc(420, 194, 380, 194, 14)} t={toMap} color={ANIM.accent} width={2} />
        <g opacity={both} fill={ANIM.object} fontSize={14} textAnchor="middle">
          <text x={334} y={216}>
            모름
          </text>
          <text x={466} y={216}>
            모름
          </text>
        </g>

        <Robot x={rx} y={ry} angle={90} />
      </svg>
      <Captions
        frame={f}
        items={[
          {
            from: 0 * BEAT,
            text: '처음 들어간 건물입니다. 지도도, 내 위치도 모릅니다',
          },
          {
            from: 1 * BEAT,
            text: '지도가 있다면 벽 모양과 비교해 내 위치를 찾을 수 있습니다',
          },
          {
            from: 2 * BEAT,
            text: '반대로 내 위치를 안다면 잰 벽을 그려 넣어 지도를 만들 수 있지요',
          },
          {
            from: 3 * BEAT,
            text: '그런데 지금은 둘 다 모르니 서로가 서로를 필요로 합니다',
          },
          {
            from: 4 * BEAT,
            text: '그래서 지도를 그리면서 위치도 함께 구해 나가야 합니다',
          },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: counting wheel turns ----------

const DRIFT_BEATS = 4

function Drift({ f }: { f: number }) {
  const s = fade(f, 10, 345)
  const [rx, ry] = loopAt(s)
  const [bx, by] = driftAt(s)
  const heading = headingAt(s)
  const counted = beat(f, 1, 30)
  const twice = beat(f, 3, 40)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Walls opacity={0.55} />
        {s > 0.01 && <Arrow d={lapPath(s, loopAt)} t={1} color={ANIM.muted} width={2} head={false} />}
        {s > 0.01 && <Arrow d={lapPath(s, driftAt)} t={1} color={ANIM.object} width={2.5} head={false} />}
        <g opacity={counted} strokeWidth={2.5} strokeLinecap="round">
          <line x1={40} y1={150} x2={64} y2={150} stroke={ANIM.muted} />
          <line x1={662} y1={150} x2={686} y2={150} stroke={ANIM.object} />
        </g>
        <g opacity={counted} fontSize={13}>
          <text x={70} y={155} fill={ANIM.muted}>
            실제 경로
          </text>
          <text x={692} y={155} fill={ANIM.object}>
            바퀴로 센 경로
          </text>
        </g>
        <g opacity={twice} fill="none" stroke={ANIM.object} strokeWidth={2.5} strokeLinecap="round">
          <line x1={OUT.x + DRIFT[0]} y1={OUT.y + DRIFT[1]} x2={OUT.x + OUT.w + DRIFT[0]} y2={OUT.y + DRIFT[1]} />
          <line x1={OUT.x + DRIFT[0]} y1={OUT.y + DRIFT[1]} x2={OUT.x + DRIFT[0]} y2={OUT.y + OUT.h} />
        </g>
        <text x={40} y={OUT.y + DRIFT[1] + 4} fill={ANIM.object} fontSize={14} opacity={twice}>
          같은 벽이 두 겹
        </text>
        <Robot x={bx} y={by} angle={heading} color={ANIM.object} opacity={counted} dashed />
        <Robot x={rx} y={ry} angle={heading} />
      </svg>
      <Captions
        frame={f}
        items={[
          {
            from: 0 * BEAT,
            text: '먼저 바퀴가 돈 만큼으로 움직인 거리를 셉니다',
          },
          {
            from: 1 * BEAT,
            text: '아주 조금씩 틀리는데, 달릴수록 틀린 만큼 쌓입니다',
          },
          {
            from: 2 * BEAT,
            text: '한 바퀴를 돌아 출발점에 왔지만 바퀴로 센 위치는 다른 곳입니다',
          },
          {
            from: 3 * BEAT,
            text: '그 위치에 따라 벽을 칠하니 지도에 같은 벽이 두 겹으로 그려집니다',
          },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: a map made of squares ----------

const GRID = { x: 128, y: 50, cols: 16, rows: 7, cell: 34 }
const ROBOT_CELL = { row: 3, col: 1 }
const WALL_COL = 13
const GRID_BEATS = 5
const FIRST_FREE = ROBOT_CELL.col + 1
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

function Squares({ f }: { f: number }) {
  const gridIn = (r: number, c: number) => fade(f, (r + c) * 2, (r + c) * 2 + 20)
  const robotIn = beat(f, 1, 30)
  const rayRows = [3, 1, 5, 2, 4]
  /** how far along its row the ray has travelled, 0..1 */
  const rayProgress = (row: number) => {
    if (row === 3) return fade(f, 2 * BEAT + 10, 2 * BEAT + 70)
    if (!rayRows.includes(row)) return 0
    const k = rayRows.indexOf(row) - 1
    return fade(f, 4 * BEAT + 10 + k * 14, 4 * BEAT + 60 + k * 14)
  }
  const hitRow3 = beat(f, 3, 30)
  const ramp = fade(f, 4 * BEAT + 30, 4 * BEAT + 110)
  const wallAmount = (row: number) => {
    if (row === 3) return 0.45 * hitRow3 + 0.55 * ramp
    return rayProgress(row) >= 1 ? 0.45 + 0.55 * ramp : 0
  }
  const cx = (c: number) => GRID.x + c * GRID.cell + GRID.cell / 2
  const cy = (r: number) => GRID.y + r * GRID.cell + GRID.cell / 2
  const legend = beat(f, 1, 30)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {Array.from({ length: GRID.rows }, (_, r) =>
          Array.from({ length: GRID.cols }, (_, c) => {
            const free = c >= FIRST_FREE && c < WALL_COL ? clamp01(rayProgress(r) * (WALL_COL - FIRST_FREE) - (c - FIRST_FREE)) : 0
            const occupied = c === WALL_COL ? wallAmount(r) : 0
            return (
              <g key={`${r}-${c}`} opacity={gridIn(r, c)}>
                <rect
                  x={GRID.x + c * GRID.cell + 1}
                  y={GRID.y + r * GRID.cell + 1}
                  width={GRID.cell - 2}
                  height={GRID.cell - 2}
                  rx={3}
                  fill={ANIM.card}
                  stroke={ANIM.border}
                />
                <rect
                  x={GRID.x + c * GRID.cell + 1}
                  y={GRID.y + r * GRID.cell + 1}
                  width={GRID.cell - 2}
                  height={GRID.cell - 2}
                  rx={3}
                  fill={ANIM.accent}
                  opacity={0.28 * free}
                />
                <rect
                  x={GRID.x + c * GRID.cell + 1}
                  y={GRID.y + r * GRID.cell + 1}
                  width={GRID.cell - 2}
                  height={GRID.cell - 2}
                  rx={3}
                  fill={ANIM.object}
                  opacity={0.95 * occupied}
                />
              </g>
            )
          }),
        )}
        {[3, 1, 5, 2, 4].map((row) => (
          <Arrow
            key={row}
            d={line(cx(ROBOT_CELL.col) + 14, cy(row), cx(WALL_COL) - 20, cy(row))}
            t={rayProgress(row)}
            color={ANIM.accent}
            width={row === 3 ? 2.5 : 1.5}
            head={false}
          />
        ))}
        <Robot x={cx(ROBOT_CELL.col)} y={cy(ROBOT_CELL.row)} angle={90} opacity={robotIn} />
        <g opacity={legend} fontSize={13} fill={ANIM.muted}>
          <rect x={470} y={24} width={12} height={12} rx={2} fill={ANIM.card} stroke={ANIM.border} />
          <text x={488} y={35}>
            모름
          </text>
          <rect x={540} y={24} width={12} height={12} rx={2} fill={ANIM.accent} opacity={0.4} />
          <text x={558} y={35}>
            비어 있음
          </text>
          <rect x={640} y={24} width={12} height={12} rx={2} fill={ANIM.object} />
          <text x={658} y={35}>
            무언가 있음
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          {
            from: 0 * BEAT,
            text: '바닥을 작은 네모 칸으로 나눈 표가 지도입니다',
          },
          {
            from: 1 * BEAT,
            text: '처음에는 어느 칸에 무엇이 있는지 모두 모릅니다',
          },
          {
            from: 2 * BEAT,
            text: 'LiDAR 는 빛을 쏘아 거리를 잽니다' }, { from: 2 * BEAT + 60, text: '빛이 지나간 칸은 비어 있다고 적습니다',
          },
          {
            from: 3 * BEAT,
            text: '빛이 맞고 돌아온 칸에는 무언가 있다고 적습니다',
          },
          {
            from: 4 * BEAT,
            text: '같은 칸을 여러 번 볼수록 적힌 내용을 더 믿습니다',
          },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: sliding two views until they overlap ----------

const CENTER = { x: 410, y: 185 }
const VIEW_A: [number, number][] = [
  ...Array.from({ length: 11 }, (_, i) => [220 + i * 38, 110] as [number, number]),
  ...Array.from({ length: 5 }, (_, i) => [600, 140 + i * 30] as [number, number]),
]
const SHIFT = { dx: 44, dy: 34, turn: 0.1 } // how far off the second view first sits
const ROBOT_A: [number, number] = [250, 236]
const ROBOT_B: [number, number] = [300, 252]

/** a point of the second view, `u` 0 = where the wheel count puts it, 1 = slid and turned onto the first view */
function slide(p: [number, number], u: number, extra = { dx: 0, dy: 0, turn: 0 }): [number, number] {
  const k = 1 - u
  const a = SHIFT.turn * k + extra.turn
  const x = p[0] - CENTER.x
  const y = p[1] - CENTER.y
  return [CENTER.x + x * Math.cos(a) - y * Math.sin(a) + SHIFT.dx * k + extra.dx, CENTER.y + x * Math.sin(a) + y * Math.cos(a) + SHIFT.dy * k + extra.dy]
}

const MATCH_BEATS = 5
const CANDIDATES = [
  { dx: -34, dy: 18, turn: 0.1 },
  { dx: 30, dy: -22, turn: -0.08 },
  { dx: 42, dy: 26, turn: 0.06 },
  { dx: -24, dy: -30, turn: -0.1 },
]

function Overlap({ f }: { f: number }) {
  const u = beat(f, 1, 90) // 0 → 1 across beat 1
  const slideDone = f < 2 * BEAT ? u : 1
  const first = 1 - beat(f, 4, 20)
  const straight = beat(f, 4, 20)
  const cand = (k: number) => beat(f, 3, 12) * fade(f, 3 * BEAT + 8 + k * 10, 3 * BEAT + 18 + k * 10) * (1 - fade(f, 3 * BEAT + 80, 3 * BEAT + 100))
  const bestLit = fade(f, 3 * BEAT + 80, 3 * BEAT + 100)
  const bOpacity = f < 3 * BEAT ? 1 : 0.35 + 0.65 * bestLit
  const pointsB = VIEW_A.map((p) => slide(p, slideDone))
  const [rbx, rby] = slide(ROBOT_B, slideDone)
  const [ghostX, ghostY] = slide(ROBOT_B, 0)
  const rowY = 190
  const line1 = Array.from({ length: 13 }, (_, i) => 170 + i * 40)
  const slideX = 60 * Math.sin(f * 0.045)
  const ghost = beat(f, 2, 30)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={first}>
          {VIEW_A.map(([x, y], i) => (
            <circle key={`a${i}`} cx={x} cy={y} r={5} fill={ANIM.muted} />
          ))}
          {CANDIDATES.map((c, k) => (
            <g key={k} opacity={cand(k) * 0.4}>
              {VIEW_A.map((p, i) => {
                const [x, y] = slide(p, 1, c)
                return <circle key={i} cx={x} cy={y} r={4} fill={ANIM.accent} />
              })}
            </g>
          ))}
          <g opacity={bOpacity}>
            {pointsB.map(([x, y], i) => (
              <circle key={`b${i}`} cx={x} cy={y} r={4} fill={ANIM.accent} />
            ))}
          </g>
          <Robot x={ROBOT_A[0]} y={ROBOT_A[1]} angle={90} color={ANIM.muted} scale={1.4} />
          <Robot x={ghostX} y={ghostY} angle={90} color={ANIM.object} scale={1.4} dashed opacity={ghost} />
          <Robot x={rbx} y={rby} angle={90} scale={1.4} />
          <Arrow d={line(ghostX + 4, ghostY - 20, rbx + 4, rby - 20)} t={ghost} color={ANIM.accent} width={2} />
          <text x={220} y={92} fill={ANIM.muted} fontSize={13} opacity={beat(f, 0, 30)}>
            앞서 잰 모양
          </text>
          <text x={220} y={176} fill={ANIM.accent} fontSize={13} opacity={beat(f, 0, 30) * (1 - beat(f, 1, 10))}>
            새로 잰 모양
          </text>
        </g>
        <g opacity={straight}>
          {line1.map((x) => (
            <circle key={x} cx={x} cy={rowY} r={5} fill={ANIM.muted} />
          ))}
          {line1.map((x) => (
            <circle key={`s${x}`} cx={x + slideX} cy={rowY} r={3.5} fill={ANIM.accent} />
          ))}
          <Arrow d={line(380, 232, 250, 232)} t={straight} color={ANIM.muted} width={2} />
          <Arrow d={line(420, 232, 550, 232)} t={straight} color={ANIM.muted} width={2} />
          <text x={400} y={130} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            곧고 긴 복도의 벽
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          {
            from: 0 * BEAT,
            text: '조금 움직여서 다시 재면 같은 벽이 조금 다른 자리에 보입니다',
          },
          {
            from: 1 * BEAT,
            text: '두 모양이 포개지도록 새로 잰 것을 밀고 돌려 봅니다',
          },
          {
            from: 2 * BEAT,
            text: '포개지는 만큼이 실제로 움직인 양이라 바퀴로 센 위치를 고칠 수 있습니다',
          },
          {
            from: 3 * BEAT,
            text: '여러 후보를 모두 겹쳐 보고 가장 잘 맞는 것을 고르는 방법도 있습니다',
          },
          {
            from: 4 * BEAT,
            text: '곧고 긴 복도에서는 어디로 밀어도 똑같이 겹쳐 앞뒤 움직임을 알 수 없습니다',
          },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: closing the loop ----------

const NODES = 20
const g = (s: number, center: number) => Math.exp(-(((s - center) / 0.1) ** 2))
const WRONG = { a: 4, b: 14 } // two look-alike places the robot wrongly takes for one
const LOOP_BEATS = 7

/** a dot's place: `fix` 0 = where the wheel count puts it, 1 = after the mismatch is spread; `bend` pulls two spots toward each other */
function nodeAt(i: number, fix: number, bend = 0): [number, number] {
  const s = i / NODES
  const [x, y] = loopAt(s)
  const k = (1 - fix) * s
  return [x + DRIFT[0] * k, y + DRIFT[1] * k + bend * 35 * (g(s, WRONG.a / NODES) - g(s, WRONG.b / NODES))]
}

function Closing({ f }: { f: number }) {
  const fix = fade(f, 4 * BEAT + 10, 4 * BEAT + 100)
  const bend = fade(f, 6 * BEAT + 40, 6 * BEAT + 100)
  const wrongEdge = beat(f, 6, 30)
  const pos = (i: number) => nodeAt(i, fix, bend)
  const same = beat(f, 2, 30)
  const gap = beat(f, 3, 30)
  const doubleWall = gap * (1 - fix)
  const [n0x, n0y] = nodeAt(0, 0)
  const [nNx, nNy] = nodeAt(NODES, 0)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Walls opacity={0.5} />
        <g opacity={doubleWall} stroke={ANIM.object} strokeWidth={2.5} strokeLinecap="round">
          <line x1={OUT.x + DRIFT[0]} y1={OUT.y + DRIFT[1]} x2={OUT.x + OUT.w + DRIFT[0]} y2={OUT.y + DRIFT[1]} />
          <line x1={OUT.x + DRIFT[0]} y1={OUT.y + DRIFT[1]} x2={OUT.x + DRIFT[0]} y2={OUT.y + OUT.h} />
        </g>
        {Array.from({ length: NODES }, (_, i) => {
          const [x1, y1] = pos(i)
          const [x2, y2] = pos(i + 1)
          return (
            <line key={`e${i}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={ANIM.accent} strokeWidth={1.8} opacity={fade(f, BEAT + i * 4, BEAT + i * 4 + 12)} />
          )
        })}
        {Array.from({ length: NODES + 1 }, (_, i) => {
          const [x, y] = pos(i)
          const ends = i === 0 || i === NODES
          return (
            <circle
              key={`n${i}`}
              cx={x}
              cy={y}
              r={ends && same > 0 ? 6.5 : 5}
              fill={ends && same > 0 ? ANIM.accent : ANIM.card}
              stroke={ANIM.accent}
              strokeWidth={2}
              opacity={fade(f, i * 5, i * 5 + 10)}
            />
          )
        })}
        <g opacity={same * (1 - gap)}>
          <circle cx={n0x} cy={n0y} r={13} fill="none" stroke={ANIM.accent} strokeWidth={2} />
          <circle cx={nNx} cy={nNy} r={13} fill="none" stroke={ANIM.accent} strokeWidth={2} />
          <text x={310} y={84} fill={ANIM.accent} fontSize={14}>
            같은 곳!
          </text>
          <Arrow d={line(306, 82, nNx + 6, nNy - 14)} t={same} color={ANIM.accent} width={1.5} />
        </g>
        <g opacity={gap * (1 - fix)}>
          <Arrow d={line(nNx - 2, nNy - 6, n0x + 4, n0y + 8)} t={gap} color={ANIM.object} width={3} />
          <text x={96} y={104} fill={ANIM.object} fontSize={14}>
            어긋남
          </text>
        </g>
        <g opacity={beat(f, 4, 20) * (1 - fade(f, 5 * BEAT, 5 * BEAT + 30)) * 0.8}>
          {Array.from({ length: NODES - 1 }, (_, k) => {
            const i = k + 1
            const [x1, y1] = nodeAt(i, 0)
            const [x2, y2] = nodeAt(i, 1)
            return <Arrow key={i} d={line(x1, y1, x2, y2)} t={1} color={ANIM.muted} width={1.5} />
          })}
        </g>
        <g opacity={wrongEdge}>
          <Arrow d={line(pos(WRONG.a)[0], pos(WRONG.a)[1] + 10, pos(WRONG.b)[0], pos(WRONG.b)[1] - 10)} t={wrongEdge} color={ANIM.object} width={2.5} />
          <text x={430} y={196} fill={ANIM.object} fontSize={14}>
            잘못 이은 선
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          {
            from: 0 * BEAT,
            text: '일정한 거리마다 로봇이 있던 자리를 점으로 찍어 둡니다',
          },
          {
            from: 1 * BEAT,
            text: '이웃한 점끼리는 얼마나 움직였는지 선으로 이어 둡니다',
          },
          {
            from: 2 * BEAT,
            text: '한 바퀴 돌아 출발점 가까이 오면 예전에 본 곳임을 알아봅니다',
          },
          {
            from: 3 * BEAT,
            text: '같은 자리인데 이어 둔 선으로는 떨어져 있으니 어딘가 어긋나 있습니다',
          },
          {
            from: 4 * BEAT,
            text: '어긋남을 한 군데에 몰지 않고, 모든 선에 조금씩 나누어 고칩니다',
          },
          {
            from: 5 * BEAT,
            text: '고리가 닫히고 같은 벽도 한 겹으로 그려집니다',
          },
          {
            from: 6 * BEAT,
            text: '다만 비슷한 다른 곳을 같은 곳으로 잘못 이으면 지도가 휘어 버립니다',
          },
        ]}
      />
    </>
  )
}

// ---------- chapter 6: the names, and ROS 2 ----------

const NAMES_BEATS = 7
const THUMB = { x: 560, y: 96, scale: 0.36 }
const onThumb = (x: number, y: number): [number, number] => [THUMB.x + (x - OUT.x) * THUMB.scale, THUMB.y + (y - OUT.y) * THUMB.scale]

function Names({ f }: { f: number }) {
  const slam = beat(f, 0, 30)
  const gridMatch = beat(f, 1, 30)
  const graph = beat(f, 2, 30)
  const toolbox = beat(f, 3, 30)
  const file = beat(f, 4, 30)
  const robot = beat(f, 5, 30)
  const drive = fade(f, 5 * BEAT + 20, 5 * BEAT + 100) * 0.55
  const [rx, ry] = onThumb(...loopAt(drive))
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g transform="translate(0 24)">
          <Chip x={300} y={120} w={160} h={80} label="SLAM" size={28} opacity={slam} lit={slam} />
          <g opacity={gridMatch}>
            <Chip x={40} y={90} w={200} h={40} label="occupancy grid" size={16} />
            <Chip x={40} y={150} w={200} h={40} label="scan matching" size={16} />
            <Arrow d={line(244, 110, 296, 148)} t={gridMatch} color={ANIM.muted} width={1.5} />
            <Arrow d={line(244, 170, 296, 165)} t={gridMatch} color={ANIM.muted} width={1.5} />
          </g>
          <g opacity={graph}>
            <Chip x={40} y={210} w={200} h={40} label="pose graph · loop closure" size={14} />
            <Arrow d={line(244, 230, 296, 186)} t={graph} color={ANIM.muted} width={1.5} />
          </g>
          <g opacity={toolbox}>
            <text x={380} y={232} textAnchor="middle" fill={ANIM.accent} fontSize={16}>
              ROS 2 의 slam_toolbox
            </text>
            <Arrow d={line(464, 160, 552, 140)} t={toolbox} color={ANIM.accent} width={2.5} />
            <g transform={`translate(${THUMB.x} ${THUMB.y}) scale(${THUMB.scale}) translate(${-OUT.x} ${-OUT.y})`}>
              <Walls color={ANIM.accent} width={4} />
            </g>
            <text x={650} y={THUMB.y - 12} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
              그려진 지도
            </text>
          </g>
          <g opacity={file}>
            <Arrow d={line(650, 186, 650, 214)} t={file} color={ANIM.muted} width={2} />
            <Chip x={590} y={216} w={120} h={38} label="지도 파일" size={16} />
          </g>
          <g opacity={robot}>
            {drive > 0.01 && <Arrow d={lapPath(drive, (s) => onThumb(...loopAt(s)))} t={1} color={ANIM.accent} width={2} head={false} />}
            <Robot x={rx} y={ry} angle={headingAt(drive)} scale={0.5} />
            <text x={650} y={282} textAnchor="middle" fill={ANIM.accent} fontSize={15}>
              AMCL 로 위치 찾기
            </text>
          </g>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          {
            from: 0 * BEAT,
            text: '지도를 그리며 위치를 함께 구하는 이 방법을 SLAM 이라고 부릅니다',
          },
          {
            from: 1 * BEAT,
            text: '칸으로 그린 지도는 occupancy grid 입니다' }, { from: 1 * BEAT + 60, text: '모양 겹치기는 scan matching 입니다',
          },
          {
            from: 2 * BEAT,
            text: '점과 선의 그물은 pose graph 입니다' }, { from: 2 * BEAT + 60, text: '고리를 닫는 일은 loop closure 입니다',
          },
          {
            from: 3 * BEAT,
            text: 'ROS 2 에서는 slam_toolbox 가 이 일을 맡아 지도를 그립니다',
          },
          { from: 4 * BEAT, text: '다 그린 지도는 파일로 저장해 둡니다' },
          {
            from: 5 * BEAT,
            text: '저장한 지도 위에서 AMCL 이 로봇의 위치를 찾습니다' }, { from: 6 * BEAT, text: '그 지도로 길도 계획합니다',
          },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '처음 가는 건물', beats: START_BEATS, Scene: Start },
  { title: '바퀴로 센 위치', beats: DRIFT_BEATS, Scene: Drift },
  { title: '칸으로 그리는 지도', beats: GRID_BEATS, Scene: Squares },
  { title: '벽 모양의 정합', beats: MATCH_BEATS, Scene: Overlap },
  { title: '출발점 복귀와 보정', beats: LOOP_BEATS, Scene: Closing },
  { title: '용어와 ROS 2 도구', beats: NAMES_BEATS, Scene: Names },
].reduce<
  {
    title: string
    from: number
    to: number
    Scene: (p: { f: number }) => ReactElement
  }[]
>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({
    title: ch.title,
    from,
    to: from + ch.beats * BEAT,
    Scene: ch.Scene,
  })
  return acc
}, [])

export function LidarSlamIntro() {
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
  component: LidarSlamIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
