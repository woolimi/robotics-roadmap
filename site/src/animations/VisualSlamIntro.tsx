import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole Visual SLAM lesson told without a number or formula, with one robot driving past a desk in a room: two photos
// from two spots tell a desk corner's direction twice but not its distance → find the same corner in both photos (corners
// stand out, a white wall has none, a short code per corner matches them) → draw a line from each spot and the point is
// where they meet, but a far point's lines are nearly parallel → keep only photos that changed enough and nudge every
// point and robot spot together until they agree with the photos → a camera alone cannot tell a small room from a bigger
// one that looks the same, a motion sensor measures real length → white walls, blur and drift in practice, then the names
// IMU, VIO and Visual SLAM. One beat is one caption; nothing moves that the caption does not talk about.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)
/** 1 only while beat `i` lasts, for scenes that replace each other */
const only = (f: number, i: number) => within(f, i * BEAT, (i + 1) * BEAT, 14)

/** the robot seen from above: a box with its camera pointing up */
function Robot({ x, y, opacity = 1, lit = 0 }: { x: number; y: number; opacity?: number; lit?: number }) {
  return (
    <g opacity={opacity}>
      <path d={`M ${x - 6} ${y - 8} L ${x} ${y - 19} L ${x + 6} ${y - 8} Z`} fill={ANIM.accent} />
      <rect x={x - 13} y={y - 8} width={26} height={16} rx={4} fill={ANIM.card} stroke={lit > 0 ? ANIM.accent : ANIM.muted} strokeWidth={1.5 + lit} />
    </g>
  )
}

const dot = (x: number, y: number, r = 5, color: string = ANIM.accent, opacity = 1) => (
  <circle cx={x} cy={y} r={r} fill={color} opacity={opacity} />
)

// ---------- chapter 1: two photos ----------

const ROOM = { x: 40, y: 56, w: 340, h: 244 }
const SPOT_A = { x: 160, y: 262 }
const SPOT_B = { x: 240, y: 262 }
const CORNER = { x: 200, y: 130 }
const PHOTO_Y = 110
const PHOTO_W = 160
const PHOTO_H = 120
const PHOTO_X = [420, 600]
const DESK_IN_PHOTO = [96, 34] // where the desk's left corner sits in each photo
const TWO_BEATS = 5

function TwoPhotos({ f }: { f: number }) {
  const roomIn = fade(f, 0, 20)
  const photo1 = beat(f, 1)
  const rays = beat(f, 2, 40)
  const move = beat(f, 3, 50)
  const photo2 = fade(f, 3 * BEAT + 40, 3 * BEAT + 64)
  const shift = beat(f, 4, 50)
  const robotX = SPOT_A.x + (SPOT_B.x - SPOT_A.x) * move
  const ray = line(SPOT_A.x, SPOT_A.y - 24, 218, 70)
  const guesses = [
    { x: 178, y: 203 },
    { x: 200, y: 130 },
    { x: 216, y: 77 },
  ]
  const guessOut = 1 - move
  const photo = (k: number, opacity: number) => {
    const tx = DESK_IN_PHOTO[k]
    return (
      <g key={k} opacity={opacity} transform={`translate(${PHOTO_X[k]}, ${PHOTO_Y})`}>
        <rect width={PHOTO_W} height={PHOTO_H} rx={8} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
        <rect x={tx} y={44} width={44} height={30} rx={2} fill={ANIM.object} opacity={0.85} />
        {k === 1 && (
          <g opacity={shift}>
            <rect x={DESK_IN_PHOTO[0]} y={44} width={44} height={30} rx={2} fill="none" stroke={ANIM.muted} strokeDasharray="4 4" />
          </g>
        )}
        <text x={PHOTO_W / 2} y={PHOTO_H + 22} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
          {k === 0 ? '첫 사진' : '둘째 사진'}
        </text>
      </g>
    )
  }
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={roomIn}>
          <rect x={ROOM.x} y={ROOM.y} width={ROOM.w} height={ROOM.h} rx={10} fill="none" stroke={ANIM.border} strokeWidth={1.5} />
          <rect x={CORNER.x} y={100} width={50} height={30} rx={2} fill={ANIM.object} opacity={0.85} />
          <text x={CORNER.x + 60} y={119} fill={ANIM.muted} fontSize={13}>
            책상
          </text>
        </g>
        <g opacity={rays * guessOut}>
          <Arrow d={ray} t={rays} color={ANIM.muted} width={1.5} head={false} />
          {guesses.map((g, i) => (
            <g key={i}>
              <circle cx={g.x} cy={g.y} r={9} fill={ANIM.bg} stroke={ANIM.accent} strokeWidth={1.5} strokeDasharray="3 3" />
              <text x={g.x} y={g.y + 5} textAnchor="middle" fill={ANIM.accent} fontSize={13}>
                ?
              </text>
            </g>
          ))}
        </g>
        <Robot x={SPOT_A.x} y={SPOT_A.y} opacity={fade(f, 8, 30) * (1 - 0.65 * move)} />
        <Robot x={robotX} y={SPOT_A.y} opacity={move > 0 ? 1 : 0} lit={move > 0.95 ? 1 : 0} />
        <Arrow d={line(SPOT_A.x + 16, SPOT_A.y + 18, SPOT_B.x - 16, SPOT_B.y + 18)} t={move} color={ANIM.muted} width={1.5} />
        {photo(0, photo1)}
        {photo(1, photo2)}
        <g opacity={shift}>
          <Arrow d={line(PHOTO_X[1] + DESK_IN_PHOTO[0] + 22, PHOTO_Y + 90, PHOTO_X[1] + DESK_IN_PHOTO[1] + 22, PHOTO_Y + 90)} t={shift} color={ANIM.accent} />
          <text x={PHOTO_X[1] + 70} y={PHOTO_Y + 112} textAnchor="middle" fill={ANIM.accent} fontSize={13}>
            밀림
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '카메라를 단 로봇이 방을 지나갑니다. 방에는 책상이 하나 있습니다' },
          { from: 1 * BEAT, text: '로봇이 사진을 한 장 찍습니다. 사진에 책상이 보입니다' },
          { from: 2 * BEAT, text: '사진에는 책상이 어느 방향인지만 있고, 얼마나 먼지는 알 수 없습니다' },
          { from: 3 * BEAT, text: '그래서 로봇은 옆으로 조금 움직여 한 장 더 찍습니다' },
          { from: 4 * BEAT, text: '책상이 사진 속에서 옆으로 밀려 보입니다. 밀려 보이는 정도가 단서입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: the same point in both photos ----------

const PX = [60, 440]
const PY = 76
const PW = 300
const PH = 190
const TABLE = { x: 40, y: 110, w: 120, h: 40 }
const WINDOW = { x: 150, y: 18, w: 110, h: 60 }
const WALL = { x: 10, y: 10, w: 120, h: 80 }
const SHIFT = [
  { table: 0, window: 0, wall: 0 },
  { table: -30, window: -10, wall: -5 },
]
const CODE_BITS = [
  [1, 0, 1, 1, 0, 1, 0, 0],
  [1, 0, 1, 1, 0, 1, 1, 0],
]
const FIND_BEATS = 5

const rectCorners = (r: { x: number; y: number; w: number; h: number }, dx: number) => [
  [r.x + dx, r.y],
  [r.x + r.w + dx, r.y],
  [r.x + dx, r.y + r.h],
  [r.x + r.w + dx, r.y + r.h],
]

function PhotoScene({ k, dotIn, wallLit, code, mid }: { k: number; dotIn: number; wallLit: number; code: number; mid: number }) {
  const s = SHIFT[k]
  const bits = CODE_BITS[k]
  const boxX = 150 - (k === 0 ? 0 : 30) + 30
  return (
    <g transform={`translate(${PX[k]}, ${PY})`}>
      <rect width={PW} height={PH} rx={10} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
      <rect x={WALL.x + s.wall} y={WALL.y} width={WALL.w} height={WALL.h} rx={6} fill={ANIM.bg} stroke={wallLit > 0 ? ANIM.accent : ANIM.border} strokeDasharray={wallLit > 0 ? '5 4' : undefined} strokeWidth={1 + wallLit} />
      <text x={WALL.x + s.wall + WALL.w / 2} y={WALL.y + WALL.h / 2 + 5} textAnchor="middle" fill={wallLit > 0 ? ANIM.accent : ANIM.muted} fontSize={13}>
        {wallLit > 0 ? '찍을 점이 없음' : '하얀 벽'}
      </text>
      <rect x={WINDOW.x + s.window} y={WINDOW.y} width={WINDOW.w} height={WINDOW.h} rx={3} fill="none" stroke={ANIM.text} strokeWidth={2} opacity={0.7} />
      <line x1={WINDOW.x + s.window + WINDOW.w / 2} y1={WINDOW.y} x2={WINDOW.x + s.window + WINDOW.w / 2} y2={WINDOW.y + WINDOW.h} stroke={ANIM.text} strokeWidth={2} opacity={0.7} />
      <rect x={TABLE.x + s.table} y={TABLE.y} width={TABLE.w} height={TABLE.h} rx={2} fill={ANIM.object} opacity={0.75} />
      <g opacity={dotIn}>
        {[...rectCorners(TABLE, s.table), ...rectCorners(WINDOW, s.window)].map(([x, y], i) => (
          <g key={i}>{dot(x, y)}</g>
        ))}
      </g>
      <g opacity={mid}>{dot(WINDOW.x + s.window + WINDOW.w / 2, WINDOW.y, 5, ANIM.accent)}</g>
      <g opacity={code}>
        <line x1={TABLE.x + s.table + TABLE.w} y1={TABLE.y} x2={boxX + 4} y2={126} stroke={ANIM.accent} strokeWidth={1.5} />
        <rect x={boxX} y={126} width={96} height={44} rx={6} fill={ANIM.bg} stroke={ANIM.accent} strokeWidth={1.5} />
        {bits.map((b, i) => (
          <rect key={i} x={boxX + 10 + (i % 4) * 20} y={134 + Math.floor(i / 4) * 17} width={14} height={11} rx={2} fill={b ? ANIM.accent : 'none'} stroke={ANIM.accent} />
        ))}
        <text x={boxX + 48} y={120} textAnchor="middle" fill={ANIM.muted} fontSize={12}>
          점 주변 암호
        </text>
      </g>
      <text x={PW / 2} y={PH + 20} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
        {k === 0 ? '첫 사진' : '둘째 사진'}
      </text>
    </g>
  )
}

function FindPoints({ f }: { f: number }) {
  const dotIn = fade(f, 20, 70)
  const wallLit = beat(f, 1)
  const code = beat(f, 2) * (1 - beat(f, 3, 40))
  const match = beat(f, 3, 70)
  const amb = beat(f, 4, 60)
  const oldMatch = match * (1 - amb)
  const wallShown = wallLit * (1 - beat(f, 2))
  const top = (k: number, dx = 0) => ({ x: PX[k] + WINDOW.x + SHIFT[k].window + dx, y: PY + WINDOW.y })
  const tableBL = (k: number) => ({ x: PX[k] + TABLE.x + SHIFT[k].table, y: PY + TABLE.y + TABLE.h })
  const tlA = top(0)
  const tlB = top(1)
  const mid0 = top(0, WINDOW.w / 2)
  const mid1 = top(1, WINDOW.w / 2)
  const bl0 = tableBL(0)
  const bl1 = tableBL(1)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {[0, 1].map((k) => (
          <PhotoScene key={k} k={k} dotIn={dotIn} wallLit={wallShown} code={code} mid={amb} />
        ))}
        <g opacity={oldMatch}>
          <Arrow d={arc(tlA.x, tlA.y - 6, tlB.x, tlB.y - 6, -60)} t={match} color={ANIM.accent} width={2} />
          <Arrow d={arc(bl0.x, bl0.y + 6, bl1.x, bl1.y + 6, 60)} t={match} color={ANIM.accent} width={2} />
        </g>
        <g opacity={amb}>
          <circle cx={tlB.x} cy={tlB.y} r={10} fill="none" stroke={ANIM.object} strokeWidth={2} />
          <circle cx={mid1.x} cy={mid1.y} r={10} fill="none" stroke={ANIM.object} strokeWidth={2} />
          <Arrow d={arc(mid0.x, mid0.y - 8, tlB.x, tlB.y - 8, -50)} t={amb} color={ANIM.object} width={1.5} head={false} />
          <Arrow d={arc(mid0.x, mid0.y - 8, mid1.x, mid1.y - 8, -80)} t={amb} color={ANIM.object} width={1.5} head={false} />
          <text x={400} y={PY + PH + 38} textAnchor="middle" fill={ANIM.object} fontSize={13}>
            비슷한 후보가 둘이면 버립니다
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '두 사진에서 책상과 창문의 모서리를 찾습니다' },
          { from: 0 * BEAT + 60, text: '모서리는 주변과 달라서 다시 찾기 쉽습니다' },
          { from: 1 * BEAT, text: '하얀 벽은 어디를 봐도 똑같아서 찍어 둘 점이 없습니다' },
          { from: 2 * BEAT, text: '점마다 주변 모습을 짧은 암호로 적어 둡니다. 같은 점은 암호도 비슷합니다' },
          { from: 3 * BEAT, text: '암호가 가장 비슷한 점끼리 짝을 짓습니다' },
          { from: 4 * BEAT, text: '창틀처럼 무늬가 반복되면 비슷한 후보가 둘이라, 확실한 짝만 받습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: where the lines meet ----------

const PANEL = [
  { xc: 210, py: 170, name: '가까운 점' },
  { xc: 590, py: 100, name: '먼 점' },
]
const ROBOT_Y = 250
const HALF = 50
const LINES_BEATS = 6

function Meet({ f }: { f: number }) {
  const draw = beat(f, 0, 60)
  const point = beat(f, 1, 30)
  const base = beat(f, 2, 40)
  const angle = beat(f, 3, 40) * (1 - beat(f, 4, 30))
  const fuzzy = beat(f, 4, 50)
  const fuzz = [16, 40]
  const wedge = (cx: number, cy: number, r: number) => {
    const theta = Math.atan2(HALF, ROBOT_Y - 22 - cy)
    const dx = r * Math.sin(theta)
    const dy = r * Math.cos(theta)
    return `M ${cx - dx} ${cy + dy} A ${r} ${r} 0 0 0 ${cx + dx} ${cy + dy}`
  }
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {PANEL.map((p, k) => {
          const ax = p.xc - HALF
          const bx = p.xc + HALF
          return (
            <g key={p.name}>
              <rect x={p.xc - 170} y={56} width={340} height={244} rx={10} fill="none" stroke={ANIM.border} strokeWidth={1.5} />
              <text x={p.xc - 158} y={76} fill={ANIM.muted} fontSize={13}>
                {p.name}
              </text>
              <Arrow d={line(ax, ROBOT_Y - 22, p.xc, p.py + 6)} t={draw} color={ANIM.muted} width={1.5} head={false} />
              <Arrow d={line(bx, ROBOT_Y - 22, p.xc, p.py + 6)} t={draw} color={ANIM.muted} width={1.5} head={false} />
              <Robot x={ax} y={ROBOT_Y} opacity={fade(f, 0, 20)} />
              <Robot x={bx} y={ROBOT_Y} opacity={fade(f, 0, 20)} />
              <g opacity={point}>
                <circle cx={p.xc} cy={p.py} r={12} fill="none" stroke={ANIM.accent} strokeWidth={1.5} />
                {dot(p.xc, p.py, 6)}
              </g>
              <g opacity={base}>
                <line x1={ax} y1={ROBOT_Y + 20} x2={bx} y2={ROBOT_Y + 20} stroke={ANIM.accent} strokeWidth={1.5} />
                <line x1={ax} y1={ROBOT_Y + 15} x2={ax} y2={ROBOT_Y + 25} stroke={ANIM.accent} strokeWidth={1.5} />
                <line x1={bx} y1={ROBOT_Y + 15} x2={bx} y2={ROBOT_Y + 25} stroke={ANIM.accent} strokeWidth={1.5} />
                <text x={p.xc} y={ROBOT_Y + 38} textAnchor="middle" fill={ANIM.accent} fontSize={13}>
                  옮긴 거리
                </text>
              </g>
              <g opacity={angle}>
                <path d={wedge(p.xc, p.py, p.py < 150 ? 30 : 38)} fill="none" stroke={ANIM.accent} strokeWidth={2.5} />
                <text x={p.xc} y={p.py - 22} textAnchor="middle" fill={ANIM.accent} fontSize={13}>
                  {k === 0 ? '방향 차이 큼' : '방향 차이 작음'}
                </text>
              </g>
              <g opacity={fuzzy}>
                <line x1={p.xc} y1={p.py - fuzz[k]} x2={p.xc} y2={p.py + fuzz[k]} stroke={ANIM.object} strokeWidth={5} strokeLinecap="round" opacity={0.8} />
                <text x={p.xc + 20} y={p.py + 4} fill={ANIM.object} fontSize={13}>
                  {k === 0 ? '여기쯤' : '여기 어디쯤'}
                </text>
              </g>
            </g>
          )
        })}
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇이 있던 두 자리에서 같은 점을 향해 직선을 긋습니다' },
          { from: 1 * BEAT, text: '두 직선이 만나는 곳이 그 점의 위치입니다' },
          { from: 2 * BEAT, text: '옮긴 거리와 두 방향을 알면 점까지 얼마나 먼지 계산할 수 있습니다' },
          { from: 3 * BEAT, text: '그런데 먼 점은 두 방향이 거의 나란해서 만나는 자리가 흐려집니다' },
          { from: 4 * BEAT, text: '먼 점은 조금만 틀려도 위치가 크게 흔들립니다' },
          { from: 5 * BEAT, text: '그래서 가까운 점이 더 믿을 만합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: keeping a few photos and nudging everything together ----------

const TICKS = Array.from({ length: 30 }, (_, i) => 70 + i * 22)
const KEY_IDX = [1, 6, 12, 19, 28]
const KEY_JIT = [
  { x: 8, y: -5 },
  { x: -7, y: 4 },
  { x: 9, y: -4 },
  { x: -8, y: 5 },
  { x: 6, y: -5 },
]
const PTS = [
  { x: 130, y: 170, kf: [0, 1], jx: 12, jy: -8 },
  { x: 170, y: 110, kf: [0, 1], jx: -10, jy: 9 },
  { x: 270, y: 150, kf: [1, 2], jx: 9, jy: 10 },
  { x: 330, y: 90, kf: [1, 2], jx: -12, jy: -6 },
  { x: 410, y: 185, kf: [2, 3], jx: -8, jy: -10 },
  { x: 470, y: 120, kf: [2, 3], jx: 11, jy: 8 },
  { x: 580, y: 160, kf: [3, 4], jx: -11, jy: 7 },
  { x: 660, y: 100, kf: [3, 4], jx: 9, jy: -9 },
]
const TRACK_Y = 262
const REFINE_BEATS = 5

function Refine({ f }: { f: number }) {
  const keyOn = beat(f, 1, 40)
  const ptsIn = beat(f, 2, 40)
  const gap = beat(f, 3, 40)
  const fix = beat(f, 4, 90)
  const kfBase = KEY_IDX.map((i, j) => ({ x: TICKS[i], y: TRACK_Y - 6, jit: KEY_JIT[j] }))
  const kfPos = kfBase.map((k) => ({ x: k.x + k.jit.x * (1 - fix), y: k.y + k.jit.y * (1 - fix) }))
  const ptPos = PTS.map((p) => ({ x: p.x + p.jx * 1.5 * (1 - fix), y: p.y + p.jy * 1.5 * (1 - fix) }))
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <line x1={56} y1={TRACK_Y + 8} x2={744} y2={TRACK_Y + 8} stroke={ANIM.border} strokeWidth={1.5} />
        {TICKS.map((x, i) => {
          const isKey = KEY_IDX.includes(i)
          return <line key={i} x1={x} y1={TRACK_Y + 2} x2={x} y2={TRACK_Y + 14} stroke={isKey ? ANIM.accent : ANIM.muted} strokeWidth={isKey ? 2.5 : 1.5} opacity={fade(f, 6 + i * 3, 16 + i * 3) * (isKey ? 1 : 1 - 0.7 * keyOn)} />
        })}
        <g opacity={ptsIn}>
          {PTS.map((p, i) =>
            p.kf.map((j) => (
              <line key={`${i}-${j}`} x1={ptPos[i].x} y1={ptPos[i].y} x2={kfPos[j].x} y2={kfPos[j].y - 12} stroke={ANIM.accent} strokeWidth={1} opacity={0.3} />
            )),
          )}
          {ptPos.map((p, i) => (
            <g key={i}>{dot(p.x, p.y, 6, ANIM.object)}</g>
          ))}
        </g>
        {kfPos.map((k, j) => (
          <Robot key={j} x={k.x} y={k.y} opacity={keyOn} lit={1} />
        ))}
        <g opacity={gap * (1 - fix)}>
          {PTS.map((p, i) => (
            <g key={i}>
              <circle cx={p.x} cy={p.y} r={8} fill="none" stroke={ANIM.muted} strokeDasharray="3 3" />
              <line x1={ptPos[i].x} y1={ptPos[i].y} x2={p.x} y2={p.y} stroke={ANIM.object} strokeWidth={2} />
            </g>
          ))}
        </g>
        <text x={400} y={52} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={gap * (1 - fix)}>
          점선 = 사진에 찍힌 자리, 붉은 점 = 지도에 있는 자리
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇은 계속 움직이며 사진을 찍습니다. 이웃한 사진은 거의 같은 장면입니다' },
          { from: 1 * BEAT, text: '장면이 충분히 바뀐 사진만 골라 지도에 남깁니다' },
          { from: 2 * BEAT, text: '남긴 사진 여러 장에 공통으로 찍힌 점이 지도에 올라갑니다' },
          { from: 3 * BEAT, text: '점의 위치와 로봇의 자리에 오차가 있어 사진 속 자리와 조금씩 어긋납니다' },
          { from: 4 * BEAT, text: '어긋남이 가장 작아지도록 점과 로봇의 자리를 한꺼번에 조금씩 옮깁니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: the size of the room ----------

const SIZES = [
  { xc: 210, half: 40, py: 175, desk: 14, name: '작은 방' },
  { xc: 590, half: 80, py: 114, desk: 28, name: '똑같이 커진 방' },
]
const SCALE_ROBOT_Y = 238
const SCALE_BEATS = 5

function Size({ f }: { f: number }) {
  const thumbs = beat(f, 1, 40)
  const same = beat(f, 2, 40)
  const unknown = beat(f, 3, 40) * (1 - beat(f, 4, 30))
  const sensor = beat(f, 4, 40)
  const names = 1 - sensor
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {SIZES.map((s, k) => {
          const ax = s.xc - s.half
          const bx = s.xc + s.half
          const dim = k === 1 ? 1 - 0.7 * sensor : 1
          return (
            <g key={s.name} opacity={dim}>
              <rect x={s.xc - 170} y={56} width={340} height={244} rx={10} fill="none" stroke={ANIM.border} strokeWidth={1.5} />
              <rect x={s.xc - s.desk / 2} y={s.py - s.desk / 3} width={s.desk} height={(s.desk * 2) / 3} rx={2} fill={ANIM.object} opacity={0.85} />
              <Arrow d={line(ax, SCALE_ROBOT_Y - 22, s.xc, s.py + s.desk / 3)} t={fade(f, 10, 60)} color={ANIM.muted} width={1.5} head={false} />
              <Arrow d={line(bx, SCALE_ROBOT_Y - 22, s.xc, s.py + s.desk / 3)} t={fade(f, 10, 60)} color={ANIM.muted} width={1.5} head={false} />
              <Robot x={ax} y={SCALE_ROBOT_Y} opacity={fade(f, 0, 20)} />
              <Robot x={bx} y={SCALE_ROBOT_Y} opacity={fade(f, 0, 20)} />
              <text x={s.xc - 158} y={290} fill={ANIM.muted} fontSize={13} opacity={names}>
                {s.name}
              </text>
              <g opacity={thumbs}>
                {[0, 1].map((n) => (
                  <g key={n}>
                    <rect x={s.xc - 78 + n * 84} y={62} width={72} height={32} rx={5} fill={ANIM.card} stroke={ANIM.border} />
                    <rect x={s.xc - 78 + n * 84 + (n === 0 ? 40 : 14)} y={71} width={18} height={14} rx={1} fill={ANIM.object} opacity={0.85} />
                  </g>
                ))}
              </g>
              <g opacity={unknown}>
                <line x1={ax} y1={SCALE_ROBOT_Y + 20} x2={bx} y2={SCALE_ROBOT_Y + 20} stroke={ANIM.accent} strokeWidth={1.5} strokeDasharray="4 4" />
                <text x={s.xc} y={SCALE_ROBOT_Y + 38} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
                  실제 크기?
                </text>
              </g>
              {k === 0 && (
                <g opacity={sensor}>
                  <line x1={ax} y1={SCALE_ROBOT_Y + 20} x2={bx} y2={SCALE_ROBOT_Y + 20} stroke={ANIM.accent} strokeWidth={2} />
                  {Array.from({ length: 5 }, (_, t) => (
                    <line key={t} x1={ax + t * (s.half / 2)} y1={SCALE_ROBOT_Y + 14} x2={ax + t * (s.half / 2)} y2={SCALE_ROBOT_Y + 26} stroke={ANIM.accent} strokeWidth={1.5} />
                  ))}
                </g>
              )}
            </g>
          )
        })}
        <g opacity={same}>
          <text x={400} y={90} textAnchor="middle" fill={ANIM.accent} fontSize={30} fontWeight={600}>
            =
          </text>
        </g>
        <Chip x={150} y={270} w={120} h={26} label="움직임 센서" size={13} opacity={sensor} lit={sensor} />
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '똑같은 로봇이 두 방을 지나갑니다. 오른쪽 방은 모든 것이 똑같이 커졌습니다' },
          { from: 1 * BEAT, text: '두 방에서 찍은 사진을 나란히 놓아 봅시다' },
          { from: 2 * BEAT, text: '사진은 한 점도 다르지 않습니다' },
          { from: 3 * BEAT, text: '그래서 카메라 한 대로는 지도의 실제 크기를 알 수 없습니다' },
          { from: 4 * BEAT, text: '몸의 움직임을 재는 센서는 실제 길이를 재므로 어느 방인지 구별합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 6: on a robot ----------

const ROBOT_BEATS = 6
const GOOD_CORNERS = [
  [40, 110],
  [160, 110],
  [40, 150],
  [160, 150],
]

function OnRobot({ f }: { f: number }) {
  const photos = within(f, 0, 2 * BEAT, 14)
  const wallBeat = 1 - beat(f, 1, 30)
  const blurBeat = beat(f, 1, 30)
  const gapBeat = only(f, 2)
  const loopBeat = only(f, 3)
  const namesIn = fade(f, 4 * BEAT, 4 * BEAT + 24)
  const vio = beat(f, 4)
  const slam = beat(f, 5)
  const k = (frame: number, n: number) => fade(frame, n, n + 40)
  const gapX = (x: number) => x > 330 && x < 470
  const photoTicks = Array.from({ length: 17 }, (_, i) => 80 + i * 40).filter((x) => !gapX(x))
  // the loop: the estimate drifts and ends away from its start; recognising the start pulls it shut
  const loopPts = [
    [250, 240],
    [550, 236],
    [560, 104],
    [270, 90],
    [236, 160],
  ]
  const shut = [
    [250, 240],
    [550, 240],
    [550, 100],
    [250, 100],
    [250, 236],
  ]
  const fixT = fade(f, 3 * BEAT + 76, 3 * BEAT + 108)
  const pts = loopPts.map((p, i) => [p[0] + (shut[i][0] - p[0]) * fixT, p[1] + (shut[i][1] - p[1]) * fixT])
  const drawn = k(f, 3 * BEAT + 6)
  const path = pts.map((p, i) => `${i ? 'L' : 'M'} ${p[0]} ${p[1]}`).join(' ')
  const found = fade(f, 3 * BEAT + 44, 3 * BEAT + 66) * (1 - fixT)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={photos}>
          <g transform={`translate(${PX[0]}, ${PY})`}>
            <rect width={PW} height={PH} rx={10} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
            <rect x={TABLE.x} y={TABLE.y} width={TABLE.w} height={TABLE.h} rx={2} fill={ANIM.object} opacity={0.75} />
            <rect x={WINDOW.x} y={WINDOW.y} width={WINDOW.w} height={WINDOW.h} rx={3} fill="none" stroke={ANIM.text} strokeWidth={2} opacity={0.7} />
            {GOOD_CORNERS.map(([x, y], i) => (
              <g key={i}>{dot(x, y)}</g>
            ))}
            {rectCorners(WINDOW, 0).map(([x, y], i) => (
              <g key={`w${i}`}>{dot(x, y)}</g>
            ))}
            <text x={PW / 2} y={PH + 20} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
              점을 찾을 수 있는 사진
            </text>
          </g>
          <g transform={`translate(${PX[1]}, ${PY})`}>
            <rect width={PW} height={PH} rx={10} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
            <g opacity={wallBeat}>
              <rect x={30} y={30} width={240} height={130} rx={6} fill={ANIM.bg} stroke={ANIM.border} />
              <text x={PW / 2} y={100} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
                하얀 벽
              </text>
            </g>
            <g opacity={blurBeat}>
              {Array.from({ length: 7 }, (_, n) => (
                <rect key={n} x={TABLE.x + n * 8} y={TABLE.y} width={TABLE.w} height={TABLE.h} rx={2} fill={ANIM.object} opacity={0.18} />
              ))}
              {Array.from({ length: 7 }, (_, n) => (
                <rect key={`w${n}`} x={WINDOW.x + n * 5} y={WINDOW.y} width={WINDOW.w} height={WINDOW.h} rx={3} fill="none" stroke={ANIM.text} strokeWidth={2} opacity={0.14} />
              ))}
            </g>
            <text x={PW / 2} y={PH + 20} textAnchor="middle" fill={ANIM.object} fontSize={13}>
              {wallBeat > 0.5 ? '점이 없는 사진' : '번져서 뭉개진 사진'}
            </text>
          </g>
        </g>
        <g opacity={gapBeat}>
          <text x={80} y={124} fill={ANIM.muted} fontSize={14}>
            카메라 사진
          </text>
          {photoTicks.map((x, i) => (
            <rect key={x} x={x - 8} y={140} width={16} height={22} rx={3} fill={ANIM.accent} opacity={0.85 * fade(f, 2 * BEAT + i * 3, 2 * BEAT + 12 + i * 3)} />
          ))}
          <g opacity={beat(f, 2, 50)}>
            <rect x={330} y={134} width={140} height={34} rx={6} fill="none" stroke={ANIM.object} strokeDasharray="5 4" strokeWidth={1.5} />
            <text x={400} y={190} textAnchor="middle" fill={ANIM.object} fontSize={13}>
              사진이 끊긴 구간
            </text>
          </g>
          <text x={80} y={224} fill={ANIM.muted} fontSize={14}>
            움직임 센서
          </text>
          <Arrow d={line(80, 250, 720, 250)} t={fade(f, 2 * BEAT + 60, 2 * BEAT + 100)} color={ANIM.accent} width={4} head={false} />
        </g>
        <g opacity={loopBeat}>
          <path d={path} fill="none" stroke={ANIM.accent} strokeWidth={3} strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - drawn} />
          <g opacity={found}>
            <circle cx={250} cy={240} r={13} fill="none" stroke={ANIM.object} strokeWidth={2} />
            <circle cx={pts[4][0]} cy={pts[4][1]} r={13} fill="none" stroke={ANIM.object} strokeWidth={2} />
            <Arrow d={line(250, 226, pts[4][0], pts[4][1] + 14)} t={found} color={ANIM.object} width={1.5} head={false} />
            <text x={150} y={202} textAnchor="middle" fill={ANIM.object} fontSize={14}>
              여기 본 적 있다
            </text>
          </g>
          <text x={250} y={266} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            출발
          </text>
        </g>
        <g opacity={namesIn}>
          <g opacity={vio}>
            <Chip x={50} y={108} w={200} h={46} label="카메라 사진" />
            <text x={270} y={138} textAnchor="middle" fill={ANIM.muted} fontSize={22}>
              +
            </text>
            <Chip x={290} y={108} w={220} h={46} label="움직임 센서 (IMU)" />
            <Arrow d={line(520, 131, 580, 131)} t={vio} color={ANIM.accent} />
            <Chip x={590} y={108} w={150} h={46} label="VIO" lit={1} />
          </g>
          <g opacity={slam}>
            <Chip x={50} y={196} w={200} h={46} label="자기 위치" />
            <text x={270} y={226} textAnchor="middle" fill={ANIM.muted} fontSize={22}>
              +
            </text>
            <Chip x={290} y={196} w={220} h={46} label="주변 지도" />
            <Arrow d={line(520, 219, 580, 219)} t={slam} color={ANIM.accent} />
            <Chip x={590} y={196} w={150} h={46} label="Visual SLAM" lit={1} size={17} />
          </g>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '하얀 벽만 보이면 모서리가 없어서 짝지을 점이 사라집니다' },
          { from: 1 * BEAT, text: '빠르게 돌면 사진이 번져서 모서리가 뭉개집니다' },
          { from: 2 * BEAT, text: '그래도 움직임 센서는 사진이 끊긴 사이를 계속 이어 줍니다' },
          { from: 3 * BEAT, text: '길이 조금 어긋나도, 전에 왔던 곳을 알아보면 바로잡을 수 있습니다' },
          { from: 4 * BEAT, text: '이 센서가 IMU 입니다' },
          { from: 4 * BEAT + 60, text: '사진과 IMU 를 합쳐 위치를 구하는 방법이 VIO 입니다' },
          { from: 5 * BEAT, text: '카메라로 위치와 지도를 함께 만드는 이 방법이 Visual SLAM 입니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '사진 두 장', beats: TWO_BEATS, Scene: TwoPhotos },
  { title: '대응점 탐색', beats: FIND_BEATS, Scene: FindPoints },
  { title: '거리 계산', beats: LINES_BEATS, Scene: Meet },
  { title: '지도 보정', beats: REFINE_BEATS, Scene: Refine },
  { title: '크기 문제', beats: SCALE_BEATS, Scene: Size },
  { title: '로봇 적용', beats: ROBOT_BEATS, Scene: OnRobot },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function VisualSlamIntro() {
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
  component: VisualSlamIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
