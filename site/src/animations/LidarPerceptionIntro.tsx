import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole LiDAR Perception lesson told without a single number or formula: a pile of dots that say nothing about what
// they hit → delete the ground dots (RANSAC) → join nearby dots into groups and put a box on each (clustering) → a learned
// model that also says "person" or "car" (PointPillars, scored by how much the box overlaps the true one) → follow the same
// box from scene to scene (tracking) → paint the camera's colours onto the dots (fusion). One example runs through all of it:
// a person (later two) and a parked car in front of the car with the sensor. One beat is one caption; nothing moves that the
// caption does not talk about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

/** 1 while beats `a`..`b` last, fading in at the start of `a` and out at the end of `b` */
const seg = (f: number, a: number, b: number) => fade(f, a * BEAT, a * BEAT + 18) * (1 - fade(f, (b + 1) * BEAT - 14, (b + 1) * BEAT))

type Pt = [number, number]

const shift = (pts: Pt[], dx: number, dy: number): Pt[] => pts.map(([x, y]) => [x + dx, y + dy])

/** distance from a point to the infinite line through a and b */
const lineDist = (p: Pt, a: Pt, b: Pt) => Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / Math.hypot(b[0] - a[0], b[1] - a[1])

function SensorCar({ x, y, lift = 0 }: { x: number; y: number; lift?: number }) {
  return (
    <g>
      {lift > 0 && <line x1={x + 40} y1={y} x2={x + 40} y2={y - 5 - lift} stroke={ANIM.border} strokeWidth={2} />}
      <rect x={x} y={y + 14} width={80} height={22} rx={6} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
      <rect x={x + 16} y={y} width={46} height={14} rx={4} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
      <circle cx={x + 40} cy={y - 5 - lift} r={5} fill={ANIM.accent} />
    </g>
  )
}

// ---------- chapter 1: a pile of dots (side view) ----------

type Kind = 'ground' | 'person' | 'car'
interface Dot {
  x: number
  y: number
  kind: Kind
}

const GROUND_Y = 275
const SENSOR: Pt = [84, 204]
const GROUND_X = [112, 138, 166, 196, 228, 264, 304, 348, 396, 448, 504, 564, 628, 696, 764]
const PERSON_X = 293
const PERSON_Y = [126, 141, 157, 172, 188, 203, 219, 234, 250, 265]
const CAR_X = 640
const CAR_Y = [238, 264]
// ground dots thin out with distance, the near person gets many dots and the far car few
const CLOUD: Dot[] = [
  ...GROUND_X.map((x): Dot => ({ x, y: GROUND_Y, kind: 'ground' })),
  ...PERSON_Y.map((y): Dot => ({ x: PERSON_X, y, kind: 'person' })),
  ...CAR_Y.map((y): Dot => ({ x: CAR_X, y, kind: 'car' })),
].sort((a, b) => a.x - b.x)

const CLOUD_BEATS = 4

function Cloud({ f }: { f: number }) {
  const shapes = fade(f, 0, 24) * (1 - fade(f, 2 * BEAT, 2 * BEAT + 40))
  const rays = fade(f, 20, 80) * (1 - fade(f, 2 * BEAT, 2 * BEAT + 30))
  const dotIn = (i: number) => fade(f, BEAT + i * 3, BEAT + i * 3 + 12)
  const ask = beat(f, 2, 30) * (1 - fade(f, 3 * BEAT, 3 * BEAT + 20))
  const lit = beat(f, 3, 30)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <line x1={30} y1={GROUND_Y} x2={775} y2={GROUND_Y} stroke={ANIM.border} strokeWidth={1.5} />
        <SensorCar x={44} y={239} lift={30} />
        <g opacity={shapes}>
          <circle cx={300} cy={108} r={11} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          <rect x={289} y={122} width={22} height={153} rx={9} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          <rect x={640} y={225} width={100} height={50} rx={9} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          <rect x={662} y={198} width={56} height={27} rx={7} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
        </g>
        {CLOUD.map((d, i) => (
          <line
            key={`r${i}`}
            x1={SENSOR[0]}
            y1={SENSOR[1]}
            x2={SENSOR[0] + (d.x - SENSOR[0]) * rays}
            y2={SENSOR[1] + (d.y - SENSOR[1]) * rays}
            stroke={ANIM.accent}
            strokeWidth={1}
            opacity={0.3}
          />
        ))}
        {CLOUD.map((d, i) => (
          <g key={`d${i}`} opacity={dotIn(i)}>
            <circle cx={d.x} cy={d.y} r={3.4} fill={ANIM.text} opacity={d.kind === 'ground' ? 1 - 0.6 * lit : 1} />
            {d.kind !== 'ground' && <circle cx={d.x} cy={d.y} r={3.8} fill={d.kind === 'person' ? ANIM.accent : ANIM.object} opacity={lit} />}
          </g>
        ))}
        <g opacity={ask} fill={ANIM.accent} fontSize={26} textAnchor="middle">
          <text x={330} y={150}>?</text>
          <text x={680} y={215}>?</text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '자동차 지붕의 LiDAR 가 레이저를 사방으로 쏩니다' },
          { from: 1 * BEAT, text: '레이저가 어딘가에 맞고 돌아온 자리마다 점이 하나씩 찍힙니다' },
          { from: 2 * BEAT, text: '점에는 위치만 적혀 있어서, 사람인지 차인지 알 수 없습니다' },
          { from: 3 * BEAT, text: '가까운 사람에게는 점이 촘촘히, 먼 차에게는 듬성듬성 찍힙니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: delete the ground ----------

const PICK_GROUND: Pt = [196, GROUND_Y]
const PICK_HEAD: Pt = [PERSON_X, PERSON_Y[0]]
const WRONG_Y = (x: number) => GROUND_Y + ((PICK_HEAD[1] - GROUND_Y) / (PICK_HEAD[0] - PICK_GROUND[0])) * (x - PICK_GROUND[0])
const WRONG_FROM = 182
const WRONG_TO = 316
const NEAR = 4
const nearWrong = CLOUD.map((d) => lineDist([d.x, d.y], PICK_GROUND, PICK_HEAD) < NEAR)
const nearGood = CLOUD.map((d) => Math.abs(d.y - GROUND_Y) < NEAR)
const FRAC_WRONG = nearWrong.filter(Boolean).length / CLOUD.length
const FRAC_GOOD = nearGood.filter(Boolean).length / CLOUD.length

const GROUND_BEATS = 6

function Ground({ f }: { f: number }) {
  const groundTint = fade(f, 0, 30) * (1 - fade(f, 2 * BEAT, 2 * BEAT + 20))
  const blob = seg(f, 1, 1)
  const picks = fade(f, 2 * BEAT + 10, 2 * BEAT + 30) * (1 - fade(f, 3 * BEAT, 3 * BEAT + 20))
  const wrongLine = fade(f, 2 * BEAT + 40, 2 * BEAT + 80)
  const wrongOut = 1 - fade(f, 3 * BEAT, 3 * BEAT + 20)
  const goodLine = fade(f, 3 * BEAT + 10, 3 * BEAT + 50)
  const goodTint = beat(f, 3, 30)
  const erase = fade(f, 4 * BEAT + 10, 4 * BEAT + 50)
  const classTint = fade(f, 4 * BEAT + 30, 4 * BEAT + 70)
  const meter = seg(f, 2, 3)
  const frac = FRAC_WRONG * fade(f, 2 * BEAT + 90, 2 * BEAT + 110) + (FRAC_GOOD - FRAC_WRONG) * fade(f, 3 * BEAT + 50, 3 * BEAT + 90)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={1 - erase}>
          <line x1={30} y1={GROUND_Y} x2={775} y2={GROUND_Y} stroke={ANIM.border} strokeWidth={1.5} />
        </g>
        <SensorCar x={44} y={239} lift={30} />
        <rect x={98} y={92} width={688} height={196} rx={24} fill="none" stroke={ANIM.object} strokeWidth={2} strokeDasharray="7 5" opacity={blob} />
        {CLOUD.map((d, i) => {
          const isGround = d.kind === 'ground'
          const vanish = isGround || nearGood[i] ? 1 - erase : 1
          const tint = isGround ? groundTint + (nearGood[i] ? goodTint : 0) : 0
          return (
            <g key={i} opacity={vanish}>
              <circle cx={d.x} cy={d.y} r={3.4} fill={ANIM.text} />
              {isGround && <circle cx={d.x} cy={d.y} r={3.8} fill={ANIM.accent} opacity={Math.min(1, tint)} />}
              {!isGround && <circle cx={d.x} cy={d.y} r={3.8} fill={d.kind === 'person' ? ANIM.accent : ANIM.object} opacity={classTint} />}
            </g>
          )
        })}
        <g opacity={picks}>
          <circle cx={PICK_GROUND[0]} cy={PICK_GROUND[1]} r={9} fill="none" stroke={ANIM.object} strokeWidth={2} />
          <circle cx={PICK_HEAD[0]} cy={PICK_HEAD[1]} r={9} fill="none" stroke={ANIM.object} strokeWidth={2} />
        </g>
        <g opacity={wrongOut}>
          <Arrow d={line(WRONG_FROM, WRONG_Y(WRONG_FROM), WRONG_TO, WRONG_Y(WRONG_TO))} t={wrongLine} color={ANIM.object} head={false} />
        </g>
        <g opacity={1 - erase}>
          <Arrow d={line(100, GROUND_Y, 780, GROUND_Y)} t={goodLine} color={ANIM.accent} head={false} />
        </g>
        <g opacity={meter}>
          <text x={560} y={70} fill={ANIM.muted} fontSize={13}>
            평면 가까이 있는 점
          </text>
          <rect x={560} y={80} width={200} height={10} rx={4} fill={ANIM.border} />
          <rect x={560} y={80} width={200 * frac} height={10} rx={4} fill={ANIM.accent} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '그런데 점의 상당수는 땅에 찍힌 점입니다' },
          { from: 1 * BEAT, text: '땅의 점은 사람과 차의 발밑까지 이어져 그대로 묶으면 한 덩어리가 됩니다' },
          { from: 2 * BEAT, text: '점 몇 개로 평면을 그어 보고 가까이 있는 점을 셉니다' },
          { from: 2 * BEAT + 60, text: '잘못 고르면 가까운 점이 적습니다' },
          { from: 3 * BEAT, text: '다시 골라 평면이 땅에 맞으면, 가까이 있는 점이 많이 모입니다' },
          { from: 4 * BEAT, text: '점이 가장 많이 모인 평면을 땅으로 보고 지웁니다' },
          { from: 5 * BEAT, text: '이 방법이 RANSAC 입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: join nearby dots, box each group (top view) ----------

const SCALE = 2.4
const place = (pts: Pt[], ox: number, oy: number): Pt[] => shift(pts.map(([x, y]): Pt => [x * SCALE, y * SCALE]), ox, oy)
const P1 = place([[0, 0], [5, 8], [1, 16], [9, 4], [7, 14]], 205, 140)
const P2 = place([[48, 0], [53, 8], [49, 16], [57, 4], [55, 14]], 205, 140)
const CAR_PTS = place([[0, 0], [0, 28], [28, 28], [56, 28], [84, 28], [112, 28]], 470, 213)
const PTS: Pt[] = [...P1, ...P2, ...CAR_PTS]
const R_MID = 80
const R_BIG = 110
const R_SMALL = 45
const REF = PTS[3]

/** single-linkage groups of the dots for reach `r`, with the links that joined them (a minimum spanning forest) */
function group(r: number) {
  const parent = PTS.map((_, i) => i)
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])))
  const edges: [number, number, number][] = []
  PTS.forEach((p, i) => PTS.forEach((q, j) => i < j && Math.hypot(p[0] - q[0], p[1] - q[1]) <= r && edges.push([i, j, Math.hypot(p[0] - q[0], p[1] - q[1])])))
  edges.sort((a, b) => a[2] - b[2])
  const links: [number, number][] = []
  edges.forEach(([i, j]) => {
    if (find(i) !== find(j)) {
      parent[find(i)] = find(j)
      links.push([i, j])
    }
  })
  const members = new Map<number, number[]>()
  PTS.forEach((_, i) => members.set(find(i), [...(members.get(find(i)) ?? []), i]))
  return { links, clusters: [...members.values()] }
}
const STATE = { mid: group(R_MID), big: group(R_BIG), small: group(R_SMALL) }

const boxOf = (members: number[], pad: number) => {
  const xs = members.map((i) => PTS[i][0])
  const ys = members.map((i) => PTS[i][1])
  const x = Math.min(...xs) - pad
  const y = Math.min(...ys) - pad
  return { x, y, w: Math.max(...xs) + pad - x, h: Math.max(...ys) + pad - y }
}

function Links({ s, op }: { s: ReturnType<typeof group>; op: number }) {
  return (
    <g opacity={op} stroke={ANIM.accent} strokeWidth={1.5}>
      {s.links.map(([i, j]) => (
        <line key={`${i}-${j}`} x1={PTS[i][0]} y1={PTS[i][1]} x2={PTS[j][0]} y2={PTS[j][1]} />
      ))}
    </g>
  )
}

function Boxes({ s, op, color = ANIM.accent, labels }: { s: ReturnType<typeof group>; op: number; color?: string | ((k: number) => string); labels?: (k: number) => string }) {
  return (
    <g opacity={op}>
      {s.clusters.map((m, k) => {
        const b = boxOf(m, m.length > 1 ? 16 : 10)
        const c = typeof color === 'function' ? color(k) : color
        return (
          <g key={k}>
            <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={6} fill="none" stroke={c} strokeWidth={2} />
            {labels && (
              <text x={b.x + b.w / 2} y={b.y - 7} textAnchor="middle" fill={c} fontSize={16} fontWeight={600}>
                {labels(k)}
              </text>
            )}
          </g>
        )
      })}
    </g>
  )
}

const CLUSTER_BEATS = 6

function Cluster({ f }: { f: number }) {
  const dots = fade(f, 0, 40)
  const reach = fade(f, BEAT + 10, BEAT + 40) * (1 - fade(f, 5 * BEAT, 5 * BEAT + 20))
  const r = R_MID + (R_BIG - R_MID) * fade(f, 3 * BEAT, 3 * BEAT + 40) - (R_BIG - R_SMALL) * fade(f, 4 * BEAT, 4 * BEAT + 40)
  const boxMid = Math.max(seg(f, 2, 2), seg(f, 5, 5))
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <SensorCar x={36} y={190} />
        <Links s={STATE.mid} op={seg(f, 1, 2)} />
        <Links s={STATE.big} op={seg(f, 3, 3)} />
        <Links s={STATE.small} op={seg(f, 4, 4)} />
        <g opacity={dots}>
          {PTS.map((p, i) => (
            <circle key={i} cx={p[0]} cy={p[1]} r={5} fill={ANIM.text} />
          ))}
        </g>
        <g opacity={reach}>
          <circle cx={REF[0]} cy={REF[1]} r={r} fill="none" stroke={ANIM.muted} strokeWidth={1.5} strokeDasharray="5 5" />
          <text x={REF[0]} y={REF[1] + r + 18} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            가깝다고 보는 거리
          </text>
        </g>
        <Boxes s={STATE.mid} op={boxMid} />
        <Boxes s={STATE.big} op={seg(f, 3, 3)} />
        <Boxes s={STATE.small} op={seg(f, 4, 4)} />
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '땅을 지우고 위에서 내려다보면, 물체마다 점 무리가 떨어져 남습니다' },
          { from: 1 * BEAT, text: '가까운 점끼리 이어 붙이면, 이어진 점들이 무리 하나가 됩니다' },
          { from: 2 * BEAT, text: '무리마다 상자를 씌웁니다. 두 사람은 따로, 차는 하나로 묶였습니다' },
          { from: 3 * BEAT, text: '가깝다고 보는 거리를 넉넉히 잡으면, 따로 선 두 사람이 한 상자가 됩니다' },
          { from: 4 * BEAT, text: '너무 좁게 잡으면, 점이 듬성한 차가 여러 조각으로 쪼개집니다' },
          { from: 5 * BEAT, text: '이렇게 가까운 점끼리 묶는 방법이 clustering 입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: a learned model (grid → picture → boxes with names) ----------

const GRID = { x: 39, y: 62, cell: 38, cols: 19, rows: 6 }
const cellOf = (p: Pt): [number, number] => [Math.floor((p[0] - GRID.x) / GRID.cell), Math.floor((p[1] - GRID.y) / GRID.cell)]
const LIT = new Map<string, number>()
PTS.forEach((p) => {
  const [c, r] = cellOf(p)
  LIT.set(`${r},${c}`, (LIT.get(`${r},${c}`) ?? 0) + 1)
})
const hash = (r: number, c: number, k: number) => Math.abs(Math.sin(r * 12.9898 + c * 78.233 + k * 3.1) * 43758.5453) % 1

const THUMBS: { dots: Pt[]; boxes: [number, number, number, number][]; label: string; color: string }[] = [
  { dots: [[56, 38], [60, 48], [57, 58], [63, 68]], boxes: [[44, 26, 32, 54]], label: '사람', color: ANIM.accent },
  { dots: [[30, 48], [30, 68], [58, 68], [86, 68], [114, 68]], boxes: [[20, 36, 106, 44]], label: '차', color: ANIM.object },
  { dots: [[36, 44], [40, 54], [38, 64], [92, 44], [96, 54], [94, 64]], boxes: [[28, 32, 20, 42], [84, 32, 20, 42]], label: '사람', color: ANIM.accent },
]

const MODEL_BEATS = 6

function Model({ f }: { f: number }) {
  const world = Math.max(seg(f, 0, 0), seg(f, 4, 4))
  const unknown = seg(f, 0, 0)
  const named = seg(f, 4, 4)
  const thumbs = seg(f, 1, 1)
  const grid = seg(f, 2, 3)
  const s3 = fade(f, 3 * BEAT, 3 * BEAT + 50)
  const k = 1 - 0.38 * s3
  const bars = fade(f, 2 * BEAT + 70, 2 * BEAT + 100) * (1 - s3)
  const lit = fade(f, 2 * BEAT + 40, 2 * BEAT + 70)
  const iou = seg(f, 5, 5)
  const modelIn = fade(f, 3 * BEAT + 50, 3 * BEAT + 90)
  const className = (kk: number) => (STATE.mid.clusters[kk].length === PTS.length - P1.length - P2.length ? '차' : '사람')
  const classColor = (kk: number) => (className(kk) === '차' ? ANIM.object : ANIM.accent)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={world}>
          {PTS.map((p, i) => (
            <circle key={i} cx={p[0]} cy={p[1]} r={5} fill={ANIM.text} />
          ))}
        </g>
        <Boxes s={STATE.mid} op={unknown} color={ANIM.muted} labels={() => '?'} />
        <Boxes s={STATE.mid} op={named} color={classColor} labels={className} />

        <g opacity={thumbs}>
          <text x={60} y={118} fill={ANIM.muted} fontSize={13}>
            정답 상자가 붙은 장면들
          </text>
          {THUMBS.map((t, i) => {
            const x0 = 60 + i * 170
            const a = fade(f, BEAT + i * 18, BEAT + i * 18 + 20)
            return (
              <g key={i} opacity={a} transform={`translate(${x0} 130)`}>
                <rect width={140} height={110} rx={10} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
                {t.dots.map((d, j) => (
                  <circle key={j} cx={d[0]} cy={d[1]} r={3} fill={ANIM.text} />
                ))}
                {t.boxes.map((b, j) => (
                  <rect key={j} x={b[0]} y={b[1]} width={b[2]} height={b[3]} rx={4} fill="none" stroke={t.color} strokeWidth={2} />
                ))}
                <text x={70} y={100} textAnchor="middle" fill={t.color} fontSize={13} fontWeight={600}>
                  {t.label}
                </text>
              </g>
            )
          })}
          <Arrow d={line(548, 185, 600, 185)} t={fade(f, BEAT + 60, BEAT + 90)} color={ANIM.accent} />
          <g opacity={fade(f, BEAT + 80, BEAT + 100)}>
            <Chip x={610} y={158} w={140} h={54} label="모델" size={20} lit={1} />
          </g>
        </g>

        <g opacity={grid}>
          <g transform={`translate(0 ${s3 * 30}) translate(${GRID.x} ${GRID.y}) scale(${k}) translate(${-GRID.x} ${-GRID.y})`}>
            {Array.from({ length: GRID.rows }, (_, r) =>
              Array.from({ length: GRID.cols }, (_, c) => {
                const n = LIT.get(`${r},${c}`) ?? 0
                const cx = GRID.x + c * GRID.cell
                const cy = GRID.y + r * GRID.cell
                return (
                  <g key={`${r}-${c}`}>
                    <rect x={cx} y={cy} width={GRID.cell} height={GRID.cell} fill={ANIM.card} opacity={s3} />
                    {n > 0 && <rect x={cx} y={cy} width={GRID.cell} height={GRID.cell} fill={ANIM.accent} opacity={lit * (0.15 + s3 * (0.1 + 0.12 * n))} />}
                    <rect x={cx} y={cy} width={GRID.cell} height={GRID.cell} fill="none" stroke={ANIM.border} strokeWidth={1} />
                    {n > 0 &&
                      [0, 1, 2].map((b) => {
                        const h = 6 + 22 * hash(r, c, b)
                        return <rect key={b} x={cx + 7 + b * 10} y={cy + GRID.cell - 5 - h} width={6} height={h} rx={1.5} fill={ANIM.accent} opacity={bars} />
                      })}
                  </g>
                )
              }),
            )}
            <g opacity={1 - s3}>
              {PTS.map((p, i) => (
                <circle key={i} cx={p[0]} cy={p[1]} r={4.5} fill={ANIM.text} />
              ))}
            </g>
          </g>
          <Arrow d={line(506, 170, 566, 170)} t={modelIn} color={ANIM.accent} />
          <g opacity={modelIn}>
            <Chip x={576} y={142} w={184} h={56} label="사진을 읽는 모델" size={18} lit={1} />
          </g>
        </g>

        <g opacity={iou}>
          <text x={40} y={64} fill={ANIM.muted} fontSize={13}>
            점선 = 정답 상자, 실선 = 모델이 낸 상자
          </text>
          <rect x={130} y={134} width={200} height={76} fill={ANIM.accent} opacity={0.3} />
          <rect x={90} y={110} width={240} height={100} rx={4} fill="none" stroke={ANIM.text} strokeWidth={2} strokeDasharray="7 5" />
          <rect x={130} y={134} width={240} height={100} rx={4} fill="none" stroke={ANIM.accent} strokeWidth={2.5} />
          <text x={230} y={262} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            차
          </text>
          <rect x={560} y={154} width={30} height={46} fill={ANIM.accent} opacity={0.3} />
          <rect x={520} y={130} width={70} height={70} rx={4} fill="none" stroke={ANIM.text} strokeWidth={2} strokeDasharray="7 5" />
          <rect x={560} y={154} width={70} height={70} rx={4} fill="none" stroke={ANIM.accent} strokeWidth={2.5} />
          <text x={575} y={262} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            사람
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '묶은 상자가 사람인지 차인지는 아직 알 수 없습니다' },
          { from: 1 * BEAT, text: '그래서 정답 상자가 붙은 많은 장면으로 모델을 먼저 학습시킵니다' },
          { from: 2 * BEAT, text: '점들을 위에서 본 격자 칸으로 나누고, 칸마다 점들을 요약합니다' },
          { from: 3 * BEAT, text: '요약을 칸마다 늘어놓으면 사진처럼 되어 사진용 모델에 그대로 넣을 수 있습니다' },
          { from: 4 * BEAT, text: '모델이 상자와 함께 사람인지 차인지도 판별합니다' },
          { from: 4 * BEAT + 60, text: '이 방법이 PointPillars 입니다' },
          { from: 5 * BEAT, text: '맞혔는지는 정답 상자와 겹친 정도(IoU)로 채점합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: follow the same box from scene to scene ----------

const BOX = 44
const A = { prev: [120, 140] as Pt, pred: [330, 142] as Pt, now: [388, 145] as Pt }
const B = { prev: [470, 235] as Pt, pred: [525, 236] as Pt, now: [574, 238] as Pt }
const A_LOOK = { x: 620, from: 120, to: 300, hideFrom: 172, hideTo: 250 }

function Square({ c, stroke, fill = ANIM.card, dash, op = 1 }: { c: Pt; stroke: string; fill?: string; dash?: boolean; op?: number }) {
  return (
    <rect x={c[0] - BOX / 2} y={c[1] - BOX / 2} width={BOX} height={BOX} rx={6} fill={fill} stroke={stroke} strokeWidth={2} strokeDasharray={dash ? '5 4' : undefined} opacity={op} />
  )
}

const TRACK_BEATS = 6

function Track({ f }: { f: number }) {
  const first = 1 - fade(f, 4 * BEAT - 16, 4 * BEAT)
  const second = fade(f, 4 * BEAT, 4 * BEAT + 20)
  const prevIn = fade(f, 10, 40)
  const nowIn = fade(f, 40, 70)
  const ask = fade(f, 70, 100) * (1 - fade(f, BEAT, BEAT + 20))
  const predIn = beat(f, 1, 30)
  const linkT = fade(f, 2 * BEAT + 10, 2 * BEAT + 50)
  const tag = beat(f, 3, 40)
  const speedT = fade(f, 3 * BEAT + 40, 3 * BEAT + 90)
  const y = A_LOOK.from + (A_LOOK.to - A_LOOK.from) * fade(f, 4 * BEAT + 10, 4 * BEAT + 110)
  const hidden = y > A_LOOK.hideFrom && y < A_LOOK.hideTo
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={first}>
          <text x={40} y={64} fill={ANIM.muted} fontSize={13} opacity={fade(f, 0, 20)}>
            점선 = 방금 장면, 실선 = 지금 장면
          </text>
          <Square c={A.prev} stroke={ANIM.muted} dash op={prevIn} />
          <Square c={B.prev} stroke={ANIM.muted} dash op={prevIn} />
          <g opacity={predIn}>
            <circle cx={A.pred[0]} cy={A.pred[1]} r={9} fill="none" stroke={ANIM.accent} strokeWidth={2} strokeDasharray="4 3" />
            <circle cx={B.pred[0]} cy={B.pred[1]} r={9} fill="none" stroke={ANIM.accent} strokeWidth={2} strokeDasharray="4 3" />
            <Arrow d={line(A.prev[0] + BOX / 2 + 4, A.prev[1], A.pred[0] - 14, A.pred[1])} t={fade(f, BEAT + 20, BEAT + 70)} color={ANIM.accent} width={1.5} />
            <Arrow d={line(B.prev[0] + BOX / 2 + 4, B.prev[1], B.pred[0] - 14, B.pred[1])} t={fade(f, BEAT + 20, BEAT + 70)} color={ANIM.accent} width={1.5} />
          </g>
          <Arrow d={line(A.pred[0] + 11, A.pred[1] + 1, A.now[0] - BOX / 2 - 3, A.now[1] - 1)} t={linkT} color={ANIM.accent} width={2.5} />
          <Arrow d={line(B.pred[0] + 11, B.pred[1] + 1, B.now[0] - BOX / 2 - 3, B.now[1] - 1)} t={linkT} color={ANIM.accent} width={2.5} />
          <Square c={A.now} stroke={ANIM.muted} op={nowIn} />
          <Square c={B.now} stroke={ANIM.muted} op={nowIn} />
          <Square c={A.now} stroke={ANIM.accent} fill="none" op={tag} />
          <Square c={B.now} stroke={ANIM.text} fill="none" op={tag} />
          <g opacity={ask} fill={ANIM.accent} fontSize={24} textAnchor="middle">
            <text x={A.now[0]} y={A.now[1] - 28}>?</text>
            <text x={B.now[0]} y={B.now[1] - 28}>?</text>
          </g>
          <Arrow d={line(A.now[0] + BOX / 2 + 6, A.now[1], A.now[0] + BOX / 2 + 120, A.now[1])} t={speedT} color={ANIM.accent} width={4} />
          <Arrow d={line(B.now[0] + BOX / 2 + 6, B.now[1], B.now[0] + BOX / 2 + 50, B.now[1])} t={speedT} color={ANIM.text} width={4} />
        </g>

        <g opacity={second}>
          <SensorCar x={30} y={196} />
          <rect x={400} y={190} width={120} height={50} rx={10} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          <text x={460} y={220} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            주차된 차
          </text>
          <line x1={A_LOOK.x} y1={100} x2={A_LOOK.x} y2={320} stroke={ANIM.border} strokeWidth={1} strokeDasharray="3 5" />
          {hidden ? <Square c={[A_LOOK.x, y]} stroke={ANIM.accent} dash fill="none" /> : <Square c={[A_LOOK.x, y]} stroke={ANIM.accent} />}
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '상자는 장면마다 따로 나와서 방금 상자와 같은 물체인지 알 수 없습니다' },
          { from: 1 * BEAT, text: '물체마다 방금까지의 움직임으로, 다음에 있을 자리를 미리 짐작합니다' },
          { from: 2 * BEAT, text: '짐작한 자리와 가까운 새 상자끼리 짝을 짓습니다' },
          { from: 3 * BEAT, text: '같은 색으로 이어 붙이고 움직인 만큼으로 속도를 구합니다' },
          { from: 3 * BEAT + 60, text: '이 일이 tracking 입니다' },
          { from: 4 * BEAT, text: '차 뒤에 가려져 안 보이는 동안은 짐작으로 이어 갑니다' },
          { from: 5 * BEAT, text: '다시 나오면 같은 색을 잇습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 6: paint the camera's colours onto the dots ----------

const L_PERSON: Pt[] = [[150, 118], [150, 150], [150, 182], [150, 214], [150, 232]]
const L_CAR: Pt[] = [[248, 206], [290, 206], [332, 206], [268, 228], [312, 228]]
const PHOTO_DX = 400

const FUSE_BEATS = 5

function Fuse({ f }: { f: number }) {
  const lidar = beat(f, 0, 30)
  const photo = beat(f, 1, 30)
  const ghost = fade(f, 2 * BEAT + 40, 2 * BEAT + 70)
  const paint = beat(f, 3, 40)
  const slip = fade(f, 4 * BEAT + 10, 4 * BEAT + 70)
  const picks: Pt[] = [L_PERSON[0], L_PERSON[2], L_CAR[1]]
  const dx = PHOTO_DX + 18 * slip
  const dy = 6 * slip
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={lidar}>
          <text x={40} y={72} fill={ANIM.muted} fontSize={13}>
            LiDAR 점
          </text>
        </g>
        <rect x={40} y={82} width={320} height={214} rx={10} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} opacity={fade(f, 0, 30)} />
        <rect x={440} y={82} width={320} height={214} rx={10} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} opacity={fade(f, 0, 30)} />
        <g opacity={photo}>
          <text x={440} y={72} fill={ANIM.muted} fontSize={13}>
            카메라 사진
          </text>
          <rect x={441} y={236} width={318} height={59} rx={9} fill={ANIM.bg} opacity={0.6} />
          <circle cx={550} cy={116} r={11} fill={ANIM.accent} opacity={0.85} />
          <rect x={538} y={130} width={24} height={102} rx={9} fill={ANIM.accent} opacity={0.85} />
          <rect x={640} y={196} width={100} height={40} rx={9} fill={ANIM.object} opacity={0.85} />
          <rect x={658} y={178} width={62} height={20} rx={7} fill={ANIM.object} opacity={0.85} />
        </g>
        <g opacity={lidar}>
          {L_PERSON.map((p, i) => (
            <circle key={`p${i}`} cx={p[0]} cy={p[1]} r={4} fill={ANIM.text} />
          ))}
          {L_CAR.map((p, i) => (
            <circle key={`c${i}`} cx={p[0]} cy={p[1]} r={4} fill={ANIM.text} />
          ))}
          {L_PERSON.map((p, i) => (
            <circle key={`pp${i}`} cx={p[0]} cy={p[1]} r={4.4} fill={ANIM.accent} opacity={paint * (1 - slip)} />
          ))}
          {L_CAR.map((p, i) => (
            <circle key={`cp${i}`} cx={p[0]} cy={p[1]} r={4.4} fill={ANIM.object} opacity={paint} />
          ))}
        </g>
        {picks.map((p, i) => (
          <Arrow key={i} d={line(p[0] + 8, p[1], p[0] + PHOTO_DX - 8, p[1])} t={fade(f, 2 * BEAT + 10 + i * 8, 2 * BEAT + 60 + i * 8)} color={ANIM.muted} width={1.5} />
        ))}
        <g opacity={ghost}>
          {L_PERSON.map((p, i) => (
            <g key={`gp${i}`}>
              <circle cx={p[0] + dx} cy={p[1] + dy} r={4} fill={ANIM.text} stroke={ANIM.bg} strokeWidth={1} />
              <circle cx={p[0] + dx} cy={p[1] + dy} r={4.4} fill={ANIM.accent} opacity={paint * (1 - slip)} />
            </g>
          ))}
          {L_CAR.map((p, i) => (
            <g key={`gc${i}`}>
              <circle cx={p[0] + dx} cy={p[1] + dy} r={4} fill={ANIM.text} stroke={ANIM.bg} strokeWidth={1} />
              <circle cx={p[0] + dx} cy={p[1] + dy} r={4.4} fill={ANIM.object} opacity={paint} />
            </g>
          ))}
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: 'LiDAR 는 거리를 정확히 재지만, 먼 곳은 점이 듬성하고 색이 없습니다' },
          { from: 1 * BEAT, text: '카메라 사진은 먼 곳도 빽빽하고 색까지 담지만, 거리는 알 수 없습니다' },
          { from: 2 * BEAT, text: 'LiDAR 점이 사진의 어느 자리에 찍히는지 계산하면, 둘을 겹칠 수 있습니다' },
          { from: 3 * BEAT, text: '사진의 색을 점에 칠합니다' },
          { from: 3 * BEAT + 60, text: '이 방법이 camera-LiDAR fusion 입니다' },
          { from: 4 * BEAT, text: '두 센서의 위치 관계나 시각이 어긋나면 점에 엉뚱한 색이 입혀집니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '점 더미', beats: CLOUD_BEATS, Scene: Cloud },
  { title: '지면 제거', beats: GROUND_BEATS, Scene: Ground },
  { title: '군집과 상자', beats: CLUSTER_BEATS, Scene: Cluster },
  { title: '학습 기반 검출', beats: MODEL_BEATS, Scene: Model },
  { title: '연속 추적', beats: TRACK_BEATS, Scene: Track },
  { title: '카메라 융합', beats: FUSE_BEATS, Scene: Fuse },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function LidarPerceptionIntro() {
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
  component: LidarPerceptionIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
