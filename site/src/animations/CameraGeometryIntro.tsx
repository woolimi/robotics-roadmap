import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole Camera Geometry lesson told without a single number or formula, following one cup on a table: the cup is
// found in the photo but the photo gives only two of the three distances the arm needs → light travels in a straight
// line through one point of the lens, so a photo spot is a direction → every cup on that line lands on the same spot, so
// distance is missing → three ways to fill it in (a camera that measures distance, two cameras, a marker of known size)
// → each camera's own numbers and lens bending are found from a checkerboard photographed from several angles → direction
// plus distance gives a position in the camera's frame, and the camera's own place turns it into the robot's frame. The
// terms (intrinsics, extrinsics, back-projection) get their names only in the last caption. One beat is one caption;
// nothing moves that the caption does not talk about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

const LENS = { x: 110, y: 170 }
const PLANE_X = 300

/** a cup seen from above: its width is the vertical extent */
function Cup({ x, y, h = 26, opacity = 1 }: { x: number; y: number; h?: number; opacity?: number }) {
  return <rect x={x - 5} y={y - h / 2} width={10} height={h} rx={3} fill={ANIM.object} opacity={opacity} />
}

/** the camera body with its lens point, seen from above */
function CameraBody({ opacity = 1 }: { opacity?: number }) {
  return (
    <g opacity={opacity}>
      <rect x={58} y={150} width={44} height={40} rx={6} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
      <circle cx={LENS.x} cy={LENS.y} r={6} fill={ANIM.text} />
    </g>
  )
}

// ---------- chapter 1: the cup in the photo ----------

const PHOTO = { x: 50, y: 80, w: 340, h: 190 }
const CUP_PX = { x: 290, y: 165 }
const ROWS = [
  { label: '앞으로', y: 110, amount: 0 },
  { label: '옆으로', y: 160, amount: 0.55 },
  { label: '위로', y: 210, amount: 0.35 },
]
const INPUT_BEATS = 5

function Input({ f }: { f: number }) {
  const photo = beat(f, 0)
  const found = beat(f, 1)
  const arrows = fade(f, 2 * BEAT, 2 * BEAT + 50)
  const rows = beat(f, 3)
  const filled = fade(f, 4 * BEAT, 4 * BEAT + 50)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={photo}>
          <text x={PHOTO.x} y={PHOTO.y - 12} fill={ANIM.muted} fontSize={14}>
            카메라 사진
          </text>
          <rect x={PHOTO.x} y={PHOTO.y} width={PHOTO.w} height={PHOTO.h} rx={8} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          <rect x={CUP_PX.x - 14} y={CUP_PX.y - 25} width={28} height={50} rx={5} fill={ANIM.object} />
        </g>
        <g opacity={found}>
          <rect x={CUP_PX.x - 26} y={CUP_PX.y - 33} width={52} height={66} rx={6} fill="none" stroke={ANIM.accent} strokeWidth={2} />
          <circle cx={CUP_PX.x} cy={CUP_PX.y} r={4} fill={ANIM.accent} />
        </g>
        <Arrow d={line(PHOTO.x + 10, CUP_PX.y, CUP_PX.x - 32, CUP_PX.y)} t={arrows} color={ANIM.accent} width={2} />
        <text x={(PHOTO.x + CUP_PX.x) / 2 - 20} y={CUP_PX.y - 10} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={arrows}>
          오른쪽으로 얼마
        </text>
        <Arrow d={line(CUP_PX.x, PHOTO.y + 8, CUP_PX.x, CUP_PX.y - 40)} t={arrows} color={ANIM.accent} width={2} />
        <text x={CUP_PX.x + 10} y={PHOTO.y + 40} fill={ANIM.accent} fontSize={14} opacity={arrows}>
          아래로 얼마
        </text>

        <text x={450} y={86} fill={ANIM.muted} fontSize={14} opacity={rows}>
          팔을 뻗으려면
        </text>
        {ROWS.map((r) => (
          <g key={r.label} opacity={rows}>
            <Chip x={450} y={r.y} w={110} h={38} label={r.label} size={17} />
            <rect x={585} y={r.y + 13} width={170} height={12} rx={6} fill={ANIM.card} stroke={ANIM.border} />
            <rect x={585} y={r.y + 13} width={170 * r.amount * filled} height={12} rx={6} fill={ANIM.accent} />
            {r.amount === 0 && (
              <text x={670} y={r.y + 31} textAnchor="middle" fill={ANIM.object} fontSize={26} fontWeight={600} opacity={filled}>
                ?
              </text>
            )}
          </g>
        ))}
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '카메라가 책상 위의 컵을 찍었습니다' },
          { from: 1 * BEAT, text: '사진에서 컵을 찾는 프로그램이 컵의 자리를 알려 줍니다' },
          { from: 2 * BEAT, text: '사진에서 아는 것은 오른쪽으로 얼마, 아래로 얼마, 두 가지입니다' },
          { from: 3 * BEAT, text: '그런데 팔을 뻗으려면 앞으로, 옆으로, 위로 얼마인지 세 가지가 필요합니다' },
          { from: 4 * BEAT, text: '사진에서 옆과 위는 알지만 앞으로 얼마인지는 없습니다. 어디서 채울까요?' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: how the photo is made ----------

const PINHOLE_BEATS = 5
const spotY = (c: { x: number; y: number }) => LENS.y + ((c.y - LENS.y) * (PLANE_X - LENS.x)) / (c.x - LENS.x)

function Pinhole({ f }: { f: number }) {
  const cupA = { x: 620, y: 120 }
  const cupB = { x: 620, y: 225 }
  const base = beat(f, 0)
  const rayA = fade(f, BEAT, BEAT + 60)
  const plane = beat(f, 2, 30)
  const spotA = fade(f, 2 * BEAT + 20, 2 * BEAT + 44)
  const cupBIn = beat(f, 3, 30)
  const rayB = fade(f, 3 * BEAT + 20, 3 * BEAT + 70)
  const spotB = fade(f, 3 * BEAT + 70, 3 * BEAT + 94)
  const lit = beat(f, 4, 30)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <CameraBody opacity={base} />
        <text x={LENS.x} y={214} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={base}>
          렌즈 가운데 한 점
        </text>
        <Cup x={cupA.x} y={cupA.y} opacity={base} />
        <text x={cupA.x} y={cupA.y - 26} textAnchor="middle" fill={ANIM.muted} fontSize={14} opacity={base}>
          컵
        </text>

        <g opacity={plane}>
          <line x1={PLANE_X} y1={72} x2={PLANE_X} y2={280} stroke={ANIM.muted} strokeWidth={3} strokeLinecap="round" />
          <text x={PLANE_X} y={62} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            사진이 맺히는 판
          </text>
        </g>

        <Arrow d={line(cupA.x - 8, cupA.y, LENS.x + 6, LENS.y)} t={rayA} color={ANIM.accent} width={1.5 + 2 * lit} />
        <circle cx={PLANE_X} cy={spotY(cupA)} r={6 + 2 * lit} fill={ANIM.accent} stroke={ANIM.text} strokeWidth={lit * 1.5} opacity={spotA} />

        <Cup x={cupB.x} y={cupB.y} opacity={cupBIn} />
        <g opacity={1 - 0.65 * lit}>
          <Arrow d={line(cupB.x - 8, cupB.y, LENS.x + 6, LENS.y)} t={rayB} color={ANIM.accent} width={1.5} />
          <circle cx={PLANE_X} cy={spotY(cupB)} r={6} fill={ANIM.accent} opacity={spotB} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '위에서 내려다본 모습입니다. 카메라 앞에 컵이 하나 있습니다' },
          { from: 1 * BEAT, text: '컵에서 나온 빛은 렌즈 가운데의 한 점을 지나 곧게 들어옵니다' },
          { from: 2 * BEAT, text: '그 빛이 지나는 자리에 판을 세우면 점이 하나 찍힙니다' },
          { from: 3 * BEAT, text: '컵이 옆으로 옮겨 가면 점도 같은 쪽으로 옮겨 갑니다' },
          { from: 4 * BEAT, text: '그러니 사진 속 점 하나는 렌즈에서 뻗은 방향 하나와 짝입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: the distance is not in the photo ----------

const SLOPE = -60 / 590
const onRay = (x: number) => ({ x, y: LENS.y + SLOPE * (x - LENS.x) })
const NEAR = onRay(450)
const FAR = onRay(640)
const SPOT = onRay(PLANE_X)
const AMBIGUITY_BEATS = 6

function Ambiguity({ f }: { f: number }) {
  const base = beat(f, 0)
  const plane = beat(f, 1, 30)
  const spot = fade(f, BEAT + 20, BEAT + 44)
  const ask = beat(f, 2, 30)
  const sizes = beat(f, 3, 40)
  const spans = fade(f, 3 * BEAT + 20, 3 * BEAT + 70)
  const only = fade(f, 4 * BEAT, 4 * BEAT + 60)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <CameraBody opacity={base} />
        <Arrow d={line(FAR.x - 8, FAR.y, LENS.x + 6, LENS.y)} t={base} color={ANIM.muted} width={1.5} />

        <g opacity={plane}>
          <line x1={PLANE_X} y1={72} x2={PLANE_X} y2={280} stroke={ANIM.muted} strokeWidth={3} strokeLinecap="round" />
        </g>
        <circle cx={PLANE_X} cy={SPOT.y} r={6 + 2 * only} fill={ANIM.accent} opacity={spot} />

        <g opacity={base * (1 - sizes)}>
          <Cup x={NEAR.x} y={NEAR.y} />
          <Cup x={FAR.x} y={FAR.y} />
          <text x={NEAR.x} y={NEAR.y + 44} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            가까이
          </text>
          <text x={FAR.x} y={FAR.y + 44} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            멀리
          </text>
        </g>
        <g opacity={ask * (1 - sizes)}>
          <text x={NEAR.x} y={NEAR.y - 30} textAnchor="middle" fill={ANIM.object} fontSize={24} fontWeight={600}>
            ?
          </text>
          <text x={FAR.x} y={FAR.y - 30} textAnchor="middle" fill={ANIM.object} fontSize={24} fontWeight={600}>
            ?
          </text>
        </g>

        <g opacity={sizes}>
          <Cup x={NEAR.x} y={NEAR.y} h={36} />
          <Cup x={FAR.x} y={FAR.y} h={56} />
          <text x={NEAR.x} y={NEAR.y + 44} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            작은 컵
          </text>
          <text x={FAR.x} y={FAR.y + 52} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            큰 컵
          </text>
        </g>
        <g opacity={1 - 0.75 * only}>
          <Arrow d={line(LENS.x + 6, LENS.y, FAR.x - 8, FAR.y - 28)} t={spans} color={ANIM.accent} width={1.5} head={false} />
          <Arrow d={line(LENS.x + 6, LENS.y, FAR.x - 8, FAR.y + 28)} t={spans} color={ANIM.accent} width={1.5} head={false} />
          <Arrow d={line(PLANE_X, SPOT.y - 10, PLANE_X, SPOT.y + 10)} t={spans} color={ANIM.accent} width={6} head={false} />
        </g>
        <Arrow d={line(FAR.x - 8, FAR.y, LENS.x + 6, LENS.y)} t={only} color={ANIM.accent} width={3.5} />

        <g opacity={only}>
          <text x={200} y={SPOT.y - 14} textAnchor="middle" fill={ANIM.accent} fontSize={15} fontWeight={600}>
            방향
          </text>
          <text x={545} y={72} textAnchor="middle" fill={ANIM.object} fontSize={15} fontWeight={600}>
            거리는?
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '컵을 렌즈에서 뻗은 같은 직선 위, 가까운 곳과 먼 곳에 놓아 봅니다' },
          { from: 1 * BEAT, text: '두 컵은 사진에서 같은 자리에 찍힙니다' },
          { from: 2 * BEAT, text: '사진만 봐서는 가까운 컵인지 먼 컵인지 가릴 수 없습니다' },
          { from: 3 * BEAT, text: '작은 컵이 가까이 있어도 큰 컵이 멀리 있어도 사진에서는 같은 크기입니다' },
          { from: 4 * BEAT, text: '사진으로 알 수 있는 것은 방향뿐입니다' },
          { from: 5 * BEAT, text: '거리는 사진 밖에서 채워야 합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: ways to fill in the distance ----------

const DEPTH = [
  [0.15, 0.2, 0.3, 0.3],
  [0.2, 0.25, 0.7, 0.3],
  [0.15, 0.2, 0.25, 0.3],
]
const DGRID = { x: 60, y: 105, cell: 46 }
const FILL_BEATS = 5

function FillDistance({ f }: { f: number }) {
  const depthIn = beat(f, 0, 30)
  const depthBar = fade(f, BEAT, BEAT + 60)
  const stereoIn = beat(f, 2, 30)
  const farDots = beat(f, 3, 30)
  const markerIn = beat(f, 4, 30)
  const cupCell = { r: 1, c: 2 }
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={depthIn}>
          <text x={DGRID.x} y={88} fill={ANIM.muted} fontSize={14}>
            거리를 재는 카메라
          </text>
          {DEPTH.map((row, r) =>
            row.map((d, c) => {
              const isCup = r === cupCell.r && c === cupCell.c
              return (
                <g key={`${r}-${c}`}>
                  <rect
                    x={DGRID.x + c * DGRID.cell + 1}
                    y={DGRID.y + r * DGRID.cell + 1}
                    width={DGRID.cell - 2}
                    height={DGRID.cell - 2}
                    rx={4}
                    fill={ANIM.card}
                    stroke={isCup && depthBar > 0 ? ANIM.accent : ANIM.border}
                    strokeWidth={isCup && depthBar > 0 ? 2.5 : 1}
                  />
                  <rect
                    x={DGRID.x + c * DGRID.cell + 4}
                    y={DGRID.y + r * DGRID.cell + 4}
                    width={DGRID.cell - 8}
                    height={DGRID.cell - 8}
                    rx={3}
                    fill={ANIM.accent}
                    opacity={d * 0.6}
                  />
                  {isCup && <rect x={DGRID.x + c * DGRID.cell + 15} y={DGRID.y + r * DGRID.cell + 10} width={16} height={26} rx={3} fill={ANIM.object} />}
                </g>
              )
            }),
          )}
        </g>
        <g opacity={depthBar}>
          <rect x={DGRID.x} y={262} width={184} height={12} rx={6} fill={ANIM.card} stroke={ANIM.border} />
          <rect x={DGRID.x} y={262} width={184 * 0.4 * depthBar} height={12} rx={6} fill={ANIM.accent} />
          <text x={DGRID.x} y={292} fill={ANIM.muted} fontSize={13}>
            컵이 찍힌 칸의 거리
          </text>
        </g>

        <g opacity={stereoIn}>
          <text x={300} y={88} fill={ANIM.muted} fontSize={14}>
            카메라 두 대
          </text>
          <text x={300} y={112} fill={ANIM.muted} fontSize={12}>
            왼쪽 카메라 사진
          </text>
          <rect x={300} y={118} width={200} height={46} rx={6} fill={ANIM.card} stroke={ANIM.border} />
          <text x={300} y={196} fill={ANIM.muted} fontSize={12}>
            오른쪽 카메라 사진
          </text>
          <rect x={300} y={202} width={200} height={46} rx={6} fill={ANIM.card} stroke={ANIM.border} />
          <circle cx={440} cy={141} r={6} fill={ANIM.object} />
          <circle cx={385} cy={225} r={6} fill={ANIM.object} />
          <Arrow d={line(438, 148, 387, 218)} t={stereoIn} color={ANIM.object} width={1.5} head={false} />
        </g>
        <g opacity={farDots}>
          <circle cx={472} cy={141} r={6} fill={ANIM.muted} />
          <circle cx={464} cy={225} r={6} fill={ANIM.muted} />
          <Arrow d={line(472, 148, 464, 218)} t={farDots} color={ANIM.muted} width={1.5} head={false} />
          <text x={300} y={272} fill={ANIM.muted} fontSize={13}>
            가까운 컵은 많이, 먼 컵은 조금 어긋남
          </text>
        </g>

        <g opacity={markerIn}>
          <text x={545} y={88} fill={ANIM.muted} fontSize={14}>
            크기를 아는 표식
          </text>
          {[0, 1].map((k) => {
            const x = 545 + k * 115
            const size = k === 0 ? 60 : 26
            return (
              <g key={k}>
                <rect x={x} y={118} width={100} height={100} rx={8} fill={ANIM.card} stroke={ANIM.border} />
                <rect x={x + 50 - size / 2} y={168 - size / 2} width={size} height={size} fill={ANIM.card} stroke={ANIM.text} strokeWidth={2} />
                <rect x={x + 50 - size / 4} y={168 - size / 4} width={size / 2} height={size / 2} fill={ANIM.text} opacity={0.85} />
                <text x={x + 50} y={240} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
                  {k === 0 ? '가까움' : '멂'}
                </text>
              </g>
            )
          })}
          <text x={652} y={272} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            실제 크기는 같음
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '첫째, 칸마다 거리를 함께 재는 카메라가 있습니다' },
          { from: 1 * BEAT, text: '컵이 찍힌 칸에는 컵까지의 거리가 함께 나옵니다' },
          { from: 2 * BEAT, text: '둘째, 카메라 두 대를 나란히 놓고 같은 컵을 찍습니다' },
          { from: 3 * BEAT, text: '가까운 컵일수록 두 사진에서 점이 많이 어긋나므로 거리를 알 수 있습니다' },
          { from: 4 * BEAT, text: '셋째, 실제 크기를 아는 표식을 붙이면 사진 속 크기로 거리를 압니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: the camera's own numbers ----------

const CAL_BEATS = 5
const FRAME_L = { x: 60, y: 75, w: 270, h: 180 }
const FRAME_R = { x: 470, y: 75, w: 270, h: 180 }
const VERTS = [0.15, 0.38, 0.62, 0.85]
const HORIZS = [0.25, 0.5, 0.75]
const DOT_COLS = [140, 270, 400, 530]
const DOT_ROWS = [100, 165, 230]
const offset = (r: number, c: number) => [((r * 7 + c * 5) % 9 - 4) * 2.2, ((r * 3 + c * 11) % 9 - 4) * 2.2]

function Calibration({ f }: { f: number }) {
  const rulerOut = 1 - beat(f, 1, 20)
  const spots = fade(f, 0, 40)
  const cells = fade(f, 40, 80)
  const bend = beat(f, 1, 30)
  const boardsIn = beat(f, 2, 30)
  const boardsOut = 1 - beat(f, 3, 20)
  const dotsIn = beat(f, 3, 30)
  const shrink = 1 - 0.85 * fade(f, 4 * BEAT + 10, 4 * BEAT + 90)
  const tick = (step: number, y: number) => {
    let d = ''
    for (let x = 130; x <= 730; x += step) d += `M ${x} ${y} L ${x} ${y + 18} `
    return d
  }
  const boards = [
    { x: 96, y: 120, tf: 'skewY(14)' },
    { x: 346, y: 115, tf: 'rotate(-16 54 54)' },
    { x: 596, y: 120, tf: 'skewX(-24)' },
  ]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={rulerOut}>
          {[
            { y: 110, step: 24, label: '카메라 A', note: '칸이 작아 촘촘함', cell: { x: 418, w: 24 } },
            { y: 200, step: 36, label: '카메라 B', note: '칸이 커서 성김', cell: { x: 418, w: 36 } },
          ].map((r) => (
            <g key={r.label}>
              <text x={40} y={r.y + 14} fill={ANIM.muted} fontSize={14}>
                {r.label}
              </text>
              <rect x={130} y={r.y} width={600} height={18} rx={3} fill={ANIM.card} stroke={ANIM.border} />
              <rect x={r.cell.x} y={r.y} width={r.cell.w} height={18} fill={ANIM.accent} opacity={0.8 * cells} />
              <path d={tick(r.step, r.y)} stroke={ANIM.border} strokeWidth={1} />
              <circle cx={430} cy={r.y - 18} r={6} fill={ANIM.accent} opacity={spots} />
              <text x={130} y={r.y + 40} fill={ANIM.muted} fontSize={13}>
                {r.note}
              </text>
            </g>
          ))}
        </g>

        <g opacity={bend * (1 - beat(f, 2, 20))}>
          {[FRAME_L, FRAME_R].map((fr, k) => (
            <g key={k}>
              <rect x={fr.x} y={fr.y} width={fr.w} height={fr.h} rx={8} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
              {VERTS.map((v) => {
                const x = fr.x + v * fr.w
                const off = k === 0 ? 0 : (v - 0.5) * fr.w * 0.28
                return <path key={v} d={`M ${x} ${fr.y} Q ${x + off} ${fr.y + fr.h / 2} ${x} ${fr.y + fr.h}`} fill="none" stroke={k === 0 ? ANIM.muted : ANIM.accent} strokeWidth={2} />
              })}
              {HORIZS.map((v) => {
                const y = fr.y + v * fr.h
                const off = k === 0 ? 0 : (v - 0.5) * fr.h * 0.28
                return <path key={v} d={`M ${fr.x} ${y} Q ${fr.x + fr.w / 2} ${y + off} ${fr.x + fr.w} ${y}`} fill="none" stroke={k === 0 ? ANIM.muted : ANIM.accent} strokeWidth={2} />
              })}
            </g>
          ))}
          <text x={FRAME_L.x + FRAME_L.w / 2} y={280} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            실제로는 곧은 선
          </text>
          <text x={FRAME_R.x + FRAME_R.w / 2} y={280} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            사진에서는 휘어 찍힘
          </text>
        </g>

        <g opacity={boardsIn * boardsOut}>
          {boards.map((b, k) => (
            <g key={k} transform={`translate(${b.x} ${b.y}) ${b.tf}`}>
              {Array.from({ length: 3 }, (_, r) =>
                Array.from({ length: 3 }, (_, c) => (
                  <rect key={`${r}${c}`} x={c * 36} y={r * 36} width={36} height={36} fill={(r + c) % 2 === 0 ? ANIM.text : ANIM.card} opacity={0.9} stroke={ANIM.border} />
                )),
              )}
            </g>
          ))}
        </g>

        <g opacity={dotsIn}>
          {DOT_ROWS.map((y, r) =>
            DOT_COLS.map((x, c) => {
              const [dx, dy] = offset(r, c)
              return (
                <g key={`${r}-${c}`}>
                  <circle cx={x} cy={y} r={7} fill="none" stroke={ANIM.accent} strokeWidth={2} />
                  <circle cx={x + dx * shrink} cy={y + dy * shrink} r={5} fill={ANIM.object} />
                </g>
              )
            }),
          )}
          <circle cx={190} cy={282} r={6} fill="none" stroke={ANIM.accent} strokeWidth={2} />
          <text x={204} y={287} fill={ANIM.muted} fontSize={13}>
            있어야 할 자리
          </text>
          <circle cx={400} cy={282} r={5} fill={ANIM.object} />
          <text x={414} y={287} fill={ANIM.muted} fontSize={13}>
            사진에서 찾은 자리
          </text>
          <rect x={656} y={90} width={10} height={140} rx={5} fill={ANIM.card} stroke={ANIM.border} />
          <rect x={656} y={230 - 140 * shrink} width={10} height={140 * shrink} rx={5} fill={ANIM.object} />
          <text x={661} y={250} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            어긋남
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '카메라마다 판 위의 자리를 사진 칸으로 바꾸는 방법이 조금씩 다릅니다' },
          { from: 1 * BEAT, text: '렌즈 때문에 곧은 선이 휘어 찍히기도 합니다' },
          { from: 2 * BEAT, text: '그래서 모양을 정확히 아는 바둑판을 여러 각도로 찍어 봅니다' },
          { from: 3 * BEAT, text: '있어야 할 자리와 사진에서 찾은 자리를 견주면 어긋남이 보입니다' },
          { from: 4 * BEAT, text: '어긋남이 가장 작아지게 숫자를 고쳐 가면 그 카메라의 숫자가 나옵니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 6: the robot's frame ----------

const CAM_CHIP = { x: 50, y: 70, w: 90, h: 46 }
const CUP_3D = { x: 640, y: 100 }
const BASE_CHIP = { x: 300, y: 230, w: 110, h: 46 }
const ROBOT_BEATS = 7

function RobotFrame({ f }: { f: number }) {
  const cam = beat(f, 0, 30)
  const toCup = fade(f, 0, 70)
  const base = beat(f, 1, 30)
  const need = fade(f, BEAT + 30, BEAT + 80)
  const camPlace = fade(f, 2 * BEAT, 2 * BEAT + 60)
  const names = beat(f, 4, 30)
  const solved = f >= 3 * BEAT + 60
  const camC = { x: CAM_CHIP.x + CAM_CHIP.w / 2, y: CAM_CHIP.y + CAM_CHIP.h / 2 }
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={cam}>
          <Chip x={CAM_CHIP.x} y={CAM_CHIP.y} w={CAM_CHIP.w} h={CAM_CHIP.h} label="카메라" size={17} />
          <circle cx={CUP_3D.x} cy={CUP_3D.y} r={11} fill={ANIM.object} />
          <text x={CUP_3D.x} y={CUP_3D.y - 22} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            컵
          </text>
        </g>
        <Arrow d={line(CAM_CHIP.x + CAM_CHIP.w + 6, camC.y + 6, CUP_3D.x - 18, CUP_3D.y)} t={toCup} color={solved ? ANIM.muted : ANIM.accent} width={2.5} />
        <text x={400} y={72} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={toCup}>
          사진의 방향 + 거리
        </text>

        <Chip x={BASE_CHIP.x} y={BASE_CHIP.y} w={BASE_CHIP.w} h={BASE_CHIP.h} label="로봇 몸체" size={17} opacity={base} />
        <Arrow d={line(BASE_CHIP.x + BASE_CHIP.w + 6, BASE_CHIP.y + 4, CUP_3D.x - 14, CUP_3D.y + 14)} t={need} color={solved ? ANIM.accent : ANIM.object} width={2.5} />
        <text x={560} y={208} fill={solved ? ANIM.accent : ANIM.object} fontSize={14} opacity={need}>
          {solved ? '몸체에서 본 컵 위치' : '팔에 필요한 위치'}
        </text>

        <Arrow d={line(BASE_CHIP.x - 6, BASE_CHIP.y + 6, camC.x + 20, CAM_CHIP.y + CAM_CHIP.h + 8)} t={camPlace} color={ANIM.accent} width={2.5} />
        <text x={50} y={200} fill={ANIM.accent} fontSize={14} opacity={camPlace}>
          카메라가 놓인 자리
        </text>

        <g opacity={names}>
          <text x={camC.x} y={58} textAnchor="middle" fill={ANIM.accent} fontSize={14} fontWeight={600}>
            intrinsics
          </text>
          <text x={140} y={176} textAnchor="middle" fill={ANIM.accent} fontSize={14} fontWeight={600}>
            extrinsics
          </text>
          <text x={400} y={56} textAnchor="middle" fill={ANIM.accent} fontSize={14} fontWeight={600}>
            back-projection
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '사진 속 점의 방향에 거리를 더하면 카메라 기준의 컵 위치가 나옵니다' },
          { from: 1 * BEAT, text: '그런데 팔에 필요한 것은 로봇 몸체에서 본 컵의 위치입니다' },
          { from: 2 * BEAT, text: '그러려면 카메라가 몸체의 어디에 놓였는지도 알아야 합니다' },
          { from: 3 * BEAT, text: '카메라의 자리와 컵의 위치를 이으면 몸체에서 본 컵의 위치가 나옵니다' },
          { from: 4 * BEAT, text: '카메라 자체의 숫자는 intrinsics 라고 부릅니다' },
          { from: 5 * BEAT, text: '카메라가 놓인 자리는 extrinsics 입니다' },
          { from: 6 * BEAT, text: '방향과 거리에서 3D 위치를 구하는 계산은 back-projection 입니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '사진 속 컵', beats: INPUT_BEATS, Scene: Input },
  { title: '사진이 찍히는 길', beats: PINHOLE_BEATS, Scene: Pinhole },
  { title: '사진에 없는 거리', beats: AMBIGUITY_BEATS, Scene: Ambiguity },
  { title: '거리 보충 방법', beats: FILL_BEATS, Scene: FillDistance },
  { title: '카메라의 숫자', beats: CAL_BEATS, Scene: Calibration },
  { title: '로봇의 좌표', beats: ROBOT_BEATS, Scene: RobotFrame },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function CameraGeometryIntro() {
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
  component: CameraGeometryIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
