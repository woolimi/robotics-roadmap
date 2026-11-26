import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole Path Planning lesson told without a single number or formula: a robot that has made a map of an office and
// is told a goal → the map is a table of cells, a path is a chain of cells, and a robot has a body so the cells next to
// a wall get a "hard to pass" value (the costmap) → Dijkstra spreads ring by ring, A* leans toward the goal with a
// guess of the remaining distance and looks at far fewer cells for the same path → a car-like robot cannot turn on the
// spot, so the path becomes arcs that remember the heading (Hybrid-A*) → a slow plan on the whole map, a fast check
// around the robot for a person who steps in, recovery moves when stuck, and a behavior tree that orders all of it.
// The search chapters run the real searches on the drawn map, so the cells they look at are the cells a planner looks at.
// One beat is one caption; nothing moves that the caption does not talk about. The captions use the lessons' voice:
// polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

// ---------- the office map every chapter shares ----------

const COLS = 14
const ROWS = 7
const CELL = 34
const GX = 48
const GY = 54
const PANEL_X = 574
const WALL_COL = 6
const WALL_ROWS = [1, 2, 3, 4, 5]
const START = { c: 2, r: 3 }
const GOAL = { c: 10, r: 3 }

type Pos = { c: number; r: number }
const isWall = (c: number, r: number) => c === WALL_COL && WALL_ROWS.includes(r)
const cx = (c: number) => GX + c * CELL + CELL / 2
const cy = (r: number) => GY + r * CELL + CELL / 2
const poly = (cells: Pos[]) => cells.map((p, i) => `${i ? 'L' : 'M'} ${cx(p.c)} ${cy(p.r)}`).join(' ')

/** a grid search on the drawn map: Dijkstra (h = 0) or A* (Manhattan distance), the order cells are taken out, and the path */
function search(useHeuristic: boolean) {
  type Node = { c: number; r: number; g: number; seq: number; parent: number }
  const nodes: Node[] = [{ ...START, g: 0, seq: 0, parent: -1 }]
  const best = new Map<string, number>([[`${START.c},${START.r}`, 0]])
  const h = (c: number, r: number) => (useHeuristic ? Math.abs(c - GOAL.c) + Math.abs(r - GOAL.r) : 0)
  const open = [0]
  const closed = new Set<string>()
  const order: Pos[] = []
  while (open.length) {
    let pick = 0
    for (let k = 1; k < open.length; k++) {
      const a = nodes[open[k]]
      const b = nodes[open[pick]]
      const fa = a.g + h(a.c, a.r)
      const fb = b.g + h(b.c, b.r)
      if (fa < fb || (fa === fb && (useHeuristic ? a.g > b.g : a.seq < b.seq))) pick = k
    }
    const id = open.splice(pick, 1)[0]
    const n = nodes[id]
    const key = `${n.c},${n.r}`
    if (closed.has(key)) continue
    closed.add(key)
    order.push({ c: n.c, r: n.r })
    if (n.c === GOAL.c && n.r === GOAL.r) {
      const path: Pos[] = []
      for (let at = id; at >= 0; at = nodes[at].parent) path.unshift({ c: nodes[at].c, r: nodes[at].r })
      return { order, path }
    }
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = n.c + dc
      const r = n.r + dr
      if (c < 0 || r < 0 || c >= COLS || r >= ROWS || isWall(c, r)) continue
      const g = n.g + 1
      const k = `${c},${r}`
      if (best.has(k) && best.get(k)! <= g) continue
      best.set(k, g)
      nodes.push({ c, r, g, seq: nodes.length, parent: id })
      open.push(nodes.length - 1)
    }
  }
  return { order, path: [] as Pos[] }
}

const DIJKSTRA = search(false)
const ASTAR = search(true)
const PATH = ASTAR.path

/** how many of `total` things have appeared when they come one after another between frames `from` and `to` */
const countAt = (f: number, from: number, to: number, total: number) => Math.round(fade(f, from, to) * total)

/** the grid: wall cells shaded, every other cell empty; `lines` fades the cell borders in */
function Grid({ lines = 1, fills = 1 }: { lines?: number; fills?: number }) {
  return (
    <g>
      {Array.from({ length: ROWS }, (_, r) =>
        Array.from({ length: COLS }, (_, c) => {
          const wall = isWall(c, r)
          return (
            <rect
              key={`${r}-${c}`}
              x={GX + c * CELL + 1}
              y={GY + r * CELL + 1}
              width={CELL - 2}
              height={CELL - 2}
              rx={4}
              fill={wall ? ANIM.muted : ANIM.card}
              fillOpacity={wall ? 0.55 : fills}
              stroke={ANIM.border}
              strokeOpacity={wall ? 1 : lines}
            />
          )
        }),
      )}
    </g>
  )
}

/** the robot (a filled circle) and the goal (a square) at their cells */
function Ends({ opacity = 1, robot = START }: { opacity?: number; robot?: { x: number; y: number } | Pos }) {
  const rx = 'x' in robot ? robot.x : cx(robot.c)
  const ry = 'y' in robot ? robot.y : cy(robot.r)
  return (
    <g opacity={opacity}>
      <circle cx={rx} cy={ry} r={11} fill={ANIM.accent} />
      <text x={rx} y={ry + 4} textAnchor="middle" fill={ANIM.bg} fontSize={11} fontWeight={700}>
        로봇
      </text>
      <rect x={cx(GOAL.c) - 11} y={cy(GOAL.r) - 11} width={22} height={22} rx={3} fill={ANIM.object} />
      <text x={cx(GOAL.c)} y={cy(GOAL.r) + 4} textAnchor="middle" fill={ANIM.bg} fontSize={11} fontWeight={700}>
        목표
      </text>
    </g>
  )
}

function PanelText({ y, children, color = ANIM.muted, opacity = 1, size = 15 }: { y: number; children: string; color?: string; opacity?: number; size?: number }) {
  return (
    <text x={PANEL_X} y={y} fill={color} fontSize={size} opacity={opacity}>
      {children}
    </text>
  )
}

function Swatch({ y, kind, label, opacity = 1 }: { y: number; kind: 'free' | 'wall' | 'seen' | 'path'; label: string; opacity?: number }) {
  const fill = kind === 'wall' ? ANIM.muted : kind === 'seen' ? ANIM.accent : ANIM.card
  const fillOpacity = kind === 'wall' ? 0.55 : kind === 'seen' ? 0.35 : 1
  return (
    <g opacity={opacity}>
      <rect x={PANEL_X} y={y - 15} width={22} height={22} rx={4} fill={fill} fillOpacity={fillOpacity} stroke={kind === 'path' ? ANIM.accent : ANIM.border} strokeWidth={kind === 'path' ? 2 : 1} />
      <text x={PANEL_X + 34} y={y + 2} fill={ANIM.text} fontSize={15}>
        {label}
      </text>
    </g>
  )
}

// ---------- chapter 1: the map ----------

const MAP_BEATS = 6

// other ways to get from the robot to the goal, to show how many there are
const OTHER_ROUTES: Pos[][] = [
  [{ c: 2, r: 3 }, { c: 2, r: 6 }, { c: 10, r: 6 }, { c: 10, r: 3 }],
  [{ c: 2, r: 3 }, { c: 2, r: 1 }, { c: 4, r: 1 }, { c: 4, r: 0 }, { c: 8, r: 0 }, { c: 8, r: 2 }, { c: 10, r: 2 }, { c: 10, r: 3 }],
  [{ c: 2, r: 3 }, { c: 4, r: 3 }, { c: 4, r: 5 }, { c: 5, r: 5 }, { c: 5, r: 6 }, { c: 8, r: 6 }, { c: 8, r: 4 }, { c: 10, r: 4 }, { c: 10, r: 3 }],
]

// how close each cell is to a wall: the cells that will get a high "hard to pass" value
const nearWall = (c: number, r: number) => {
  let d = 99
  for (const wr of WALL_ROWS) d = Math.min(d, Math.abs(c - WALL_COL) + Math.abs(r - wr))
  return d
}

function MapScene({ f }: { f: number }) {
  const lines = beat(f, 1, 40)
  const legend = beat(f, 2, 30)
  const chain = countAt(f, 3 * BEAT + 10, 3 * BEAT + 90, PATH.length)
  const others = beat(f, 4, 40)
  const hard = beat(f, 5, 50)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {/* beat 0: a plain floor plan: the outer wall, the inner wall, the robot and the goal */}
        <rect x={GX} y={GY} width={COLS * CELL} height={ROWS * CELL} rx={6} fill={ANIM.card} stroke={ANIM.border} strokeWidth={2} opacity={1 - lines} />
        <rect x={GX + WALL_COL * CELL + 1} y={GY + CELL + 1} width={CELL - 2} height={5 * CELL - 2} rx={4} fill={ANIM.muted} fillOpacity={0.55} opacity={1 - lines} />
        <g opacity={lines}>
          <Grid lines={lines} />
        </g>
        {/* beat 5: the cells near a wall are the hard ones */}
        {Array.from({ length: ROWS }, (_, r) =>
          Array.from({ length: COLS }, (_, c) => {
            const d = nearWall(c, r)
            if (isWall(c, r) || d > 2) return null
            return <rect key={`h${r}-${c}`} x={GX + c * CELL + 1} y={GY + r * CELL + 1} width={CELL - 2} height={CELL - 2} rx={4} fill={ANIM.object} fillOpacity={(d === 1 ? 0.5 : 0.25) * hard} />
          }),
        )}
        {PATH.map((p, i) =>
          i < chain ? <rect key={i} x={GX + p.c * CELL + 2} y={GY + p.r * CELL + 2} width={CELL - 4} height={CELL - 4} rx={4} fill={ANIM.accent} fillOpacity={0.35} stroke={ANIM.accent} strokeWidth={1.5} /> : null,
        )}
        {OTHER_ROUTES.map((route, i) => (
          <g key={i} opacity={0.55 * others}>
            <Arrow d={poly(route)} t={fade(f, 4 * BEAT + i * 14, 4 * BEAT + 60 + i * 14)} color={ANIM.muted} width={2} head={false} />
          </g>
        ))}
        <Ends />
        <Swatch y={96} kind="free" label="빈 칸" opacity={legend} />
        <Swatch y={134} kind="wall" label="막힌 칸" opacity={legend} />
        <g opacity={beat(f, 3, 20) * (1 - others)}>
          <Swatch y={172} kind="path" label="길 = 칸의 줄" />
        </g>
        <PanelText y={172} opacity={others} color={ANIM.text}>
          이어 가는 길이 아주 많다
        </PanelText>
        <g opacity={hard}>
          <rect x={PANEL_X} y={210} width={22} height={22} rx={4} fill={ANIM.object} fillOpacity={0.5} />
          <text x={PANEL_X + 34} y={227} fill={ANIM.text} fontSize={15}>
            벽 가까운 칸 = 어려움
          </text>
        </g>
        <text x={cx(START.c)} y={GY + ROWS * CELL + 16} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={beat(f, 0, 30)}>
          출발
        </text>
        <text x={cx(GOAL.c)} y={GY + ROWS * CELL + 16} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={beat(f, 0, 30)}>
          도착
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '사무실 지도를 만든 로봇에게 목표를 찍어 줍니다' },
          { from: 0 * BEAT + 60, text: '이제 길을 찾아야 합니다' },
          { from: 1 * BEAT, text: '지도는 바닥을 같은 크기의 칸으로 나눈 표입니다' },
          { from: 2 * BEAT, text: '칸마다 비었는지, 막혔는지가 적혀 있습니다' },
          { from: 3 * BEAT, text: '길이란 출발 칸에서 목표 칸까지 이어진 칸의 줄입니다' },
          { from: 4 * BEAT, text: '그런데 이런 길이 아주 많아서 전부 비교해 볼 수는 없습니다' },
          { from: 5 * BEAT, text: '그러면 칸마다 지나가기 어려운 정도를 비용으로 정하고 가장 싼 길을 고릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: keep away from the wall ----------

const WALL_BEATS = 6
const COR = { x: 60, w: 680, top: 62, bottom: 296, wallH: 24 } // the corridor, seen from above
const BODY = 26 // the robot's radius on screen

function WallScene({ f }: { f: number }) {
  const touch = beat(f, 1, 50)
  const band = beat(f, 2, 40)
  const graded = beat(f, 3, 50)
  const route = beat(f, 4, 60)
  const inner = COR.top + COR.wallH // the free corridor starts here
  const innerBottom = COR.bottom - COR.wallH
  const mid = (inner + innerBottom) / 2
  const robotY = mid - touch * (mid - inner - BODY) * (1 - graded)
  const robotX = 150
  const bands = [0.5, 0.38, 0.28, 0.2, 0.13, 0.07]
  const bandH = 12
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <rect x={COR.x} y={COR.top} width={COR.w} height={COR.wallH} rx={4} fill={ANIM.muted} fillOpacity={0.55} />
        <rect x={COR.x} y={innerBottom} width={COR.w} height={COR.wallH} rx={4} fill={ANIM.muted} fillOpacity={0.55} />
        {/* beat 2: the cells a body cannot be centred on */}
        {[inner, innerBottom - BODY].map((y, i) => (
          <rect key={i} x={COR.x} y={y} width={COR.w} height={BODY} fill={ANIM.object} fillOpacity={0.4 * band} />
        ))}
        {/* beat 3: beyond that the value falls off with the distance from the wall */}
        {bands.map((o, i) => (
          <g key={i} opacity={graded}>
            <rect x={COR.x} y={inner + BODY + i * bandH} width={COR.w} height={bandH} fill={ANIM.object} fillOpacity={o * 0.7} />
            <rect x={COR.x} y={innerBottom - BODY - (i + 1) * bandH} width={COR.w} height={bandH} fill={ANIM.object} fillOpacity={o * 0.7} />
          </g>
        ))}
        <g opacity={band * (1 - graded)}>
          <text x={COR.x + COR.w - 10} y={inner + BODY - 8} textAnchor="end" fill={ANIM.object} fontSize={14}>
            지나갈 수 없는 칸
          </text>
        </g>
        <g opacity={graded * (1 - route)}>
          <text x={COR.x + COR.w - 10} y={inner + BODY + 22} textAnchor="end" fill={ANIM.object} fontSize={14}>
            벽에 가까울수록 어려움
          </text>
          <text x={COR.x + COR.w - 10} y={mid + 5} textAnchor="end" fill={ANIM.muted} fontSize={14}>
            어려움 작음
          </text>
        </g>
        {/* the robot */}
        <g opacity={1 - route}>
          <circle cx={robotX} cy={robotY} r={BODY} fill={ANIM.card} stroke={touch > 0.9 && band < 0.5 ? ANIM.object : ANIM.accent} strokeWidth={2.5} />
          <circle cx={robotX} cy={robotY} r={3} fill={ANIM.accent} />
          <text x={robotX + BODY + 10} y={robotY + 5} fill={ANIM.muted} fontSize={14} opacity={beat(f, 0, 30) * (1 - graded)}>
            {touch > 0.9 ? (band > 0.5 ? '중심은 여기까지만' : '몸이 벽에 닿음') : '로봇의 몸'}
          </text>
        </g>
        {/* beat 4: the cheap path is the middle of the corridor, the one along the wall is not */}
        <Arrow d={line(90, mid, 710, mid)} t={route} color={ANIM.accent} />
        <Arrow d={line(90, inner + BODY + 6, 710, inner + BODY + 6)} t={route} color={ANIM.muted} width={2} head={false} />
        <text x={400} y={mid - 12} textAnchor="middle" fill={ANIM.accent} fontSize={15} opacity={route}>
          싼 길
        </text>
        <text x={400} y={inner + BODY + 30} textAnchor="middle" fill={ANIM.muted} fontSize={14} opacity={route}>
          벽 쪽 길
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇은 점이 아니라 몸이 있습니다' },
          { from: 1 * BEAT, text: '중심이 벽에 바짝 붙으면 몸이 벽에 닿습니다' },
          { from: 2 * BEAT, text: '그래서 벽 둘레를 몸 크기만큼 지나갈 수 없는 칸으로 둡니다' },
          { from: 3 * BEAT, text: '그 바깥도 벽에 가까울수록 어려운 정도를 크게 적습니다' },
          { from: 4 * BEAT, text: '그러면 싼 길이 복도 가운데로 납니다' },
          { from: 5 * BEAT, text: '이런 지도를 costmap 이라고 부릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: Dijkstra, then A* ----------

const SEARCH_BEATS = 7
const D_FROM = 10
const D_TO = 2 * BEAT - 10
const A_FROM = 5 * BEAT + 10
const A_TO = 5 * BEAT + 100

function SearchGrid({ order, count, tint = 0.3 }: { order: Pos[]; count: number; tint?: number }) {
  return (
    <g>
      {order.slice(0, count).map((p, i) => (
        <rect key={i} x={GX + p.c * CELL + 1} y={GY + p.r * CELL + 1} width={CELL - 2} height={CELL - 2} rx={4} fill={ANIM.accent} fillOpacity={tint + 0.2 * (1 - i / order.length)} />
      ))}
    </g>
  )
}

function SearchScene({ f }: { f: number }) {
  const dCount = countAt(f, D_FROM, D_TO, DIJKSTRA.order.length)
  const dPath = fade(f, 2 * BEAT + 10, 2 * BEAT + 70)
  const dShown = 1 - beat(f, 4, 24)
  const farSide = beat(f, 3, 30) * dShown
  const guess = beat(f, 4, 40) * (1 - beat(f, 5, 24))
  const aCount = countAt(f, A_FROM, A_TO, ASTAR.order.length)
  const aPath = fade(f, 5 * BEAT + 70, 5 * BEAT + 110)
  const aShown = beat(f, 5, 12)
  const bars = beat(f, 6, 40)
  // cells Dijkstra looked at on the side of the robot away from the goal
  const behind = DIJKSTRA.order.filter((p) => p.c < START.c)
  const guessFrom: Pos[] = [START, { c: 4, r: 1 }, { c: 5, r: 5 }]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Grid />
        <g opacity={dShown}>
          <SearchGrid order={DIJKSTRA.order} count={dCount} />
        </g>
        <g opacity={aShown}>
          <SearchGrid order={ASTAR.order} count={aCount} tint={0.35} />
        </g>
        {behind.map((p, i) => (
          <rect key={i} x={GX + p.c * CELL + 1} y={GY + p.r * CELL + 1} width={CELL - 2} height={CELL - 2} rx={4} fill="none" stroke={ANIM.object} strokeWidth={2} opacity={farSide} />
        ))}
        <g opacity={dShown}>
          <Arrow d={poly(DIJKSTRA.path)} t={dPath} color={ANIM.accent} width={3} />
        </g>
        <g opacity={aShown}>
          <Arrow d={poly(ASTAR.path)} t={aPath} color={ANIM.accent} width={3} />
        </g>
        {/* beat 4: the guess of the remaining distance is the straight line, walls ignored */}
        {guessFrom.map((p, i) => (
          <g key={i} opacity={guess * 0.9}>
            <Arrow d={line(cx(p.c) + 8, cy(p.r), cx(GOAL.c) - 14, cy(GOAL.r))} t={guess} color={ANIM.muted} width={1.5} head={false} />
          </g>
        ))}
        <Ends />
        {/* the right-hand panel */}
        <g opacity={dShown}>
          <Swatch y={96} kind="seen" label="살펴본 칸" opacity={beat(f, 0, 30)} />
        </g>
        <PanelText y={134} color={ANIM.object} opacity={farSide}>
          목표 반대쪽 칸도 살핌
        </PanelText>
        <PanelText y={96} color={ANIM.text} opacity={Math.max(guess, aShown)}>
          {aShown > 0.5 ? '살펴본 칸' : '남은 거리 어림'}
        </PanelText>
        <g opacity={bars}>
          <text x={PANEL_X} y={160} fill={ANIM.muted} fontSize={14}>
            어림한 거리
          </text>
          <rect x={PANEL_X} y={168} width={100} height={12} rx={5} fill={ANIM.accent} />
          <text x={PANEL_X} y={206} fill={ANIM.muted} fontSize={14}>
            실제 거리
          </text>
          <rect x={PANEL_X} y={214} width={176} height={12} rx={5} fill={ANIM.object} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '출발 칸에서 가까운 칸부터 한 겹씩 넓혀 갑니다' },
          { from: 1 * BEAT, text: '목표가 어디인지는 보지 않아서 사방으로 똑같이 퍼집니다' },
          { from: 2 * BEAT, text: '목표에 닿으면 온 길을 거꾸로 따라갑니다' },
          { from: 2 * BEAT + 60, text: '이 방법이 Dijkstra 입니다' },
          { from: 3 * BEAT, text: '가장 짧은 길은 찾지만 목표 반대쪽 칸까지 살펴봅니다' },
          { from: 4 * BEAT, text: 'A* 는 칸마다 목표까지 남은 거리를 어림해서 함께 봅니다' },
          { from: 5 * BEAT, text: '목표 쪽 칸을 먼저 살펴서 같은 길을 훨씬 적은 칸으로 찾습니다' },
          { from: 6 * BEAT, text: '어림이 실제 거리보다 크면 안 됩니다. 그래야 가장 짧은 길이 보장됩니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: a car cannot turn on the spot ----------

const CAR_BEATS = 6
const CORNER_PATH = 'M 70 262 L 340 262 L 340 112 L 730 112'
const SMOOTH_PATH = 'M 70 262 L 250 262 C 330 262 340 250 340 190 C 340 122 350 112 430 112 L 730 112'

function Car({ x, y, angle, opacity = 1 }: { x: number; y: number; angle: number; opacity?: number }) {
  return (
    <g opacity={opacity} transform={`translate(${x} ${y}) rotate(${angle})`}>
      <rect x={-26} y={-14} width={52} height={28} rx={8} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={2.5} />
      <path d="M 26 0 L 14 -8 L 14 8 Z" fill={ANIM.accent} />
    </g>
  )
}

function CarScene({ f }: { f: number }) {
  const corner = beat(f, 0, 50)
  const spin = beat(f, 1, 30)
  const cannot = beat(f, 2, 40)
  const smooth = beat(f, 3, 80)
  const named = beat(f, 4, 30)
  const headings = [
    { x: 130, y: 262, a: 0 },
    { x: 262, y: 262, a: -8 },
    { x: 334, y: 222, a: -75 },
    { x: 338, y: 150, a: -90 },
    { x: 400, y: 113, a: -5 },
    { x: 560, y: 112, a: 0 },
  ]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={1 - smooth * 0.65}>
          <Arrow d={CORNER_PATH} t={corner} color={ANIM.muted} width={4} head={false} />
        </g>
        {[
          { x: 340, y: 262 },
          { x: 340, y: 112 },
        ].map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={9} fill="none" stroke={ANIM.object} strokeWidth={2.5} opacity={corner * (1 - smooth)} />
        ))}
        <text x={356} y={140} fill={ANIM.object} fontSize={14} opacity={corner * (1 - cannot) * (1 - smooth)}>
          직각 모서리
        </text>
        {/* beat 1: a robot that spins in place just stops and turns */}
        <g opacity={spin * (1 - cannot)}>
          <circle cx={340} cy={262} r={18} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={2.5} />
          <circle cx={340} cy={262} r={3} fill={ANIM.accent} />
          <Arrow d={arc(318, 240, 362, 240, -30)} t={spin} color={ANIM.accent} width={2} />
          <text x={340} y={300} textAnchor="middle" fill={ANIM.accent} fontSize={15}>
            멈춰서 제자리에서 돎
          </text>
        </g>
        {/* beat 2: a car-like robot sweeps a wide circle and misses the corner */}
        <Car x={250} y={262} angle={0} opacity={cannot * (1 - smooth)} />
        <g opacity={cannot * (1 - smooth)}>
          <Arrow d="M 278 262 C 350 262 420 250 420 170" t={cannot} color={ANIM.object} width={2.5} />
          <text x={560} y={190} textAnchor="middle" fill={ANIM.object} fontSize={15}>
            이렇게 크게 돌아서 모서리를 벗어남
          </text>
        </g>
        {/* beat 3: arcs that keep the heading */}
        <Arrow d={SMOOTH_PATH} t={smooth} color={ANIM.accent} width={3.5} />
        {headings.map((h, i) => (
          <g key={i} opacity={fade(f, 3 * BEAT + 20 + i * 8, 3 * BEAT + 40 + i * 8)} transform={`translate(${h.x} ${h.y}) rotate(${h.a})`}>
            <path d="M -9 0 L 9 0 M 3 -6 L 9 0 L 3 6" fill="none" stroke={ANIM.text} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          </g>
        ))}
        <text x={200} y={296} fill={ANIM.muted} fontSize={14} opacity={smooth * (1 - named)}>
          화살표 = 로봇이 바라보는 방향
        </text>
        <Car x={560} y={112} angle={0} opacity={named} />
        <text x={560} y={78} textAnchor="middle" fill={ANIM.accent} fontSize={17} fontWeight={600} opacity={named}>
          Hybrid-A*
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '칸 중심을 이은 길은 모서리에서 직각으로 꺾입니다' },
          { from: 1 * BEAT, text: '제자리에서 도는 로봇은 모서리에서 멈춰 돌면 되지요' },
          { from: 2 * BEAT, text: '앞바퀴를 꺾는 자동차형 로봇은 이렇게 급하게 꺾을 수 없습니다' },
          { from: 3 * BEAT, text: '그래서 로봇이 바라보는 방향까지 함께 기억하며 완만한 호를 이어 갑니다' },
          { from: 4 * BEAT, text: '이 방법이 Hybrid-A* 입니다' },
          { from: 5 * BEAT, text: '자동차가 실제로 달릴 수 있는 곡선이 나옵니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: plan, drive, recover ----------

const DRIVE_BEATS = 6

function DriveScene({ f }: { f: number }) {
  const mapOut = 1 - beat(f, 4, 24)
  const person = beat(f, 1, 30)
  const window = beat(f, 2, 40)
  const drive = fade(f, 3 * BEAT, 3 * BEAT + 100)
  const recover = beat(f, 4, 24) * (1 - beat(f, 5, 24))
  const tree = beat(f, 5, 40)
  // the robot creeps along the path; in beat 3 it gets close to the person
  const along = f < 3 * BEAT ? 2.2 * fade(f, 0, 3 * BEAT) : 2.2 + drive * 0.8
  const i0 = Math.floor(along)
  const frac = along - i0
  const a = PATH[i0]
  const b = PATH[Math.min(PATH.length - 1, i0 + 1)]
  const robot = { x: cx(a.c) + (cx(b.c) - cx(a.c)) * frac, y: cy(a.r) + (cy(b.r) - cy(a.r)) * frac }
  const pCell = PATH[5]
  const pPos = { x: cx(pCell.c), y: cy(pCell.r) }
  const chips = ['지도 지우기', '제자리 돌기', '기다리기', '뒤로 가기']
  const chipX = (i: number) => 60 + i * 180
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={mapOut}>
          <Grid />
          <Arrow d={poly(PATH)} t={fade(f, 8, 70)} color={ANIM.accent} width={3} />
          {/* beat 2: the small window that follows the robot */}
          <rect x={robot.x - 2.5 * CELL} y={robot.y - 2.5 * CELL} width={5 * CELL} height={5 * CELL} rx={8} fill="none" stroke={ANIM.text} strokeWidth={2} strokeDasharray="7 6" opacity={window} />
          <Ends robot={robot} />
          <g opacity={person}>
            <circle cx={pPos.x} cy={pPos.y} r={11} fill={ANIM.object} />
            <text x={pPos.x - 18} y={pPos.y + 5} textAnchor="end" fill={ANIM.object} fontSize={13}>
              사람
            </text>
          </g>
          {/* beat 3: the path bends around the person */}
          <Arrow d={`M ${pPos.x} ${pPos.y - 38} Q ${pPos.x - 40} ${pPos.y} ${pPos.x} ${pPos.y + 38}`} t={fade(f, 3 * BEAT + 10, 3 * BEAT + 60)} color={ANIM.text} width={2.5} />
          <PanelText y={96} color={ANIM.text} opacity={beat(f, 0, 30) * (1 - window)}>
            지도 전체 · 가끔 계산
          </PanelText>
          <PanelText y={96} color={ANIM.text} opacity={window}>
            로봇 둘레 · 자주 계산
          </PanelText>
          <PanelText y={126} color={ANIM.object} opacity={person * (1 - window)} size={14}>
            길 앞에 사람이 나타남
          </PanelText>
        </g>
        {/* beat 4: when it is stuck */}
        <g opacity={recover}>
          <text x={60} y={96} fill={ANIM.muted} fontSize={15}>
            막혔을 때 차례로 해 봅니다
          </text>
          {chips.map((c, i) => (
            <g key={c}>
              <Chip x={chipX(i)} y={130} w={140} h={56} label={c} size={17} opacity={fade(f, 4 * BEAT + 14 + i * 22, 4 * BEAT + 34 + i * 22)} />
              {i < chips.length - 1 && <Arrow d={line(chipX(i) + 144, 158, chipX(i + 1) - 4, 158)} t={fade(f, 4 * BEAT + 30 + i * 22, 4 * BEAT + 50 + i * 22)} color={ANIM.accent} width={1.5} />}
            </g>
          ))}
        </g>
        {/* beat 5: the tree that orders all of it */}
        <g opacity={tree}>
          <Chip x={330} y={64} w={140} h={50} label="길 찾기" size={17} lit={0.5} />
          {[
            { x: 90, label: '경로 계산' },
            { x: 330, label: '경로 따라가기' },
            { x: 570, label: '복구' },
          ].map((n) => (
            <g key={n.label}>
              <Arrow d={line(400, 118, n.x + 70, 176)} t={tree} color={ANIM.muted} width={1.5} head={false} />
              <Chip x={n.x} y={180} w={140} h={50} label={n.label} size={17} />
            </g>
          ))}
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '경로는 지도 전체를 보고 가끔 다시 계산합니다' },
          { from: 1 * BEAT, text: '그런데 그사이에 사람이 길 앞으로 나올 수 있습니다' },
          { from: 2 * BEAT, text: '그래서 로봇 둘레만 보는 작은 지도를 따로 두고 자주 고칩니다' },
          { from: 3 * BEAT, text: '로봇은 경로를 따라가다가 사람을 보면 비켜 갑니다' },
          { from: 4 * BEAT, text: '길이 아예 막히면 복구 동작을 차례로 해 봅니다' },
          { from: 5 * BEAT, text: 'Nav2 는 이 순서를 behavior tree 로 정합니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '지도', beats: MAP_BEATS, Scene: MapScene },
  { title: '벽과의 거리 확보', beats: WALL_BEATS, Scene: WallScene },
  { title: '최소 비용 경로', beats: SEARCH_BEATS, Scene: SearchScene },
  { title: '자동차형 로봇', beats: CAR_BEATS, Scene: CarScene },
  { title: '계획과 주행', beats: DRIVE_BEATS, Scene: DriveScene },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function PathPlanningIntro() {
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
  component: PathPlanningIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
