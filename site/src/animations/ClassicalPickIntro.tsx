import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole Classical Pick & Place lesson told without a single number, so that someone meeting it for the first time
// can follow, using one red cube all the way: a hand that bumps the cube and fails with no hint why → splitting the job
// into stages whose results can be opened one by one → from the photo to a place on the desk (find the red patch, a ray
// leaves the camera, the desk height pins one point) → hand pose, arm angles, a straight way down → small errors that add
// up past the clearance, and counting failures per stage → the cube becomes a cup, and the other way: learning it all
// from a person's demonstrations. One beat is one caption; nothing moves that the caption does not talk about.
// The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds
const DESK = 270

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

const STAGES = ['찾기', '위치', '잡을 자세', '팔 각도', '길', '움직임']

// ---------- small drawings shared by the scenes ----------

function Cube({ cx, size = 40, rot = 0, opacity = 1, ghost = false }: { cx: number; size?: number; rot?: number; opacity?: number; ghost?: boolean }) {
  const cy = DESK - size / 2
  return (
    <rect
      x={cx - size / 2}
      y={cy - size / 2}
      width={size}
      height={size}
      rx={3}
      fill={ghost ? 'none' : ANIM.object}
      stroke={ghost ? ANIM.object : 'none'}
      strokeWidth={1.5}
      strokeDasharray={ghost ? '5 4' : undefined}
      opacity={opacity}
      transform={`rotate(${rot} ${cx} ${cy})`}
    />
  )
}

/** a two-finger hand seen from the side; `ty` is the fingertip height, `sp` the gap between the fingers */
function Gripper({ cx, ty, sp = 60, fl = 40, stem = 60, sw = 4, opacity = 1 }: { cx: number; ty: number; sp?: number; fl?: number; stem?: number; sw?: number; opacity?: number }) {
  const palm = ty - fl
  return (
    <g stroke={ANIM.text} strokeWidth={sw} strokeLinecap="round" opacity={opacity}>
      <line x1={cx - sp / 2} y1={palm} x2={cx - sp / 2} y2={ty} />
      <line x1={cx + sp / 2} y1={palm} x2={cx + sp / 2} y2={ty} />
      <line x1={cx - sp / 2} y1={palm} x2={cx + sp / 2} y2={palm} />
      {stem > 0 && <line x1={cx} y1={palm} x2={cx} y2={palm - stem} />}
    </g>
  )
}

const Desk = ({ x1 = 40, x2 = 760, opacity = 1 }: { x1?: number; x2?: number; opacity?: number }) => (
  <line x1={x1} y1={DESK} x2={x2} y2={DESK} stroke={ANIM.border} strokeWidth={2} opacity={opacity} />
)

const Check = ({ x, y, t }: { x: number; y: number; t: number }) => (
  <path d={`M ${x - 9} ${y} L ${x - 2} ${y + 8} L ${x + 10} ${y - 9}`} fill="none" stroke={ANIM.accent} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" opacity={t} />
)

// ---------- chapter 1: the hand bumps the cube ----------

const FAIL_BEATS = 5

function Fail({ f }: { f: number }) {
  const CX = 470
  const GX = 510
  const come = beat(f, 0, 30)
  const down = fade(f, BEAT + 10, BEAT + 80)
  const push = fade(f, 2 * BEAT, 2 * BEAT + 40)
  const ty = 120 + (228 - 120) * down + (262 - 228) * push
  const asks = [
    { label: '카메라가 본 위치?', from: 3 * BEAT },
    { label: '계산한 팔의 각도?', from: 3 * BEAT + 40 },
    { label: '지나간 길?', from: 3 * BEAT + 80 },
  ]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Desk x1={290} x2={700} />
        <Cube cx={CX + 34 * push} rot={16 * push} opacity={come} />
        <Gripper cx={GX} ty={ty} opacity={come} />
        <text x={GX} y={96} textAnchor="middle" fill={ANIM.object} fontSize={18} fontWeight={600} opacity={beat(f, 2, 30)}>
          못 집었다
        </text>
        {asks.map((a, i) => (
          <Chip key={a.label} x={50} y={80 + i * 66} w={210} h={46} size={16} label={a.label} opacity={fade(f, a.from, a.from + 24)} lit={beat(f, 4, 30)} />
        ))}
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇 팔이 책상 위의 상자를 집으러 갑니다' },
          { from: 1 * BEAT, text: '내려가던 손가락이 상자 모서리에 걸립니다' },
          { from: 2 * BEAT, text: '상자는 밀려 나가고, 결과는 "못 집었다" 하나뿐입니다' },
          { from: 3 * BEAT, text: '카메라가 위치를 틀리게 봤을 수도 있고, 각도나 경로가 틀렸을 수도 있습니다' },
          { from: 4 * BEAT, text: '겉으로는 똑같은 실패인데, 어느 계산이 틀렸는지 어떻게 가려낼까요?' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: split the job into stages ----------

const SPLIT_BEATS = 5
const ST = { x0: 40, step: 122, w: 108, y: 120, h: 54 }
const stageX = (i: number) => ST.x0 + i * ST.step
const STAGE_OUT = ['상자 자리', '실제 위치', '손 자세', '팔 각도', '시각별 각도', '움직임']

function Split({ f }: { f: number }) {
  const travel = fade(f, 3 * BEAT + 10, 3 * BEAT + 100)
  const dotX = stageX(0) + ST.w / 2 + travel * (stageX(5) - stageX(0))
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {STAGES.slice(0, 5).map((_, i) => (
          <Arrow key={i} d={line(stageX(i) + ST.w, ST.y + ST.h / 2, stageX(i + 1), ST.y + ST.h / 2)} t={fade(f, 30 + i * 8, 60 + i * 8)} color={ANIM.muted} width={1.5} />
        ))}
        {STAGES.map((s, i) => {
          const b = i < 3 ? 1 : 2
          const lit = beat(f, b, 20) * (1 - beat(f, b + 1, 20))
          return <Chip key={s} x={stageX(i)} y={ST.y} w={ST.w} h={ST.h} size={17} label={s} opacity={fade(f, i * 8, i * 8 + 20)} lit={lit} />
        })}
        {travel > 0 && travel < 1 && <circle cx={dotX} cy={ST.y + ST.h / 2} r={8} fill={ANIM.accent} />}
        {STAGE_OUT.map((o, i) => (
          <text key={o} x={stageX(i) + ST.w / 2} y={ST.y + ST.h + 40} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={fade(f, 3 * BEAT + 10 + i * 15, 3 * BEAT + 34 + i * 15)}>
            {o}
          </text>
        ))}
        {STAGES.map((s, i) => (
          <Check key={s} x={stageX(i) + ST.w / 2} y={ST.y + ST.h + 96} t={fade(f, 4 * BEAT + 12 + i * 12, 4 * BEAT + 28 + i * 12)} />
        ))}
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '그래서 일을 여러 단계로 나눕니다' },
          { from: 1 * BEAT, text: '사진에서 상자를 찾고, 어디 있는지 재고, 잡을 자세를 정합니다' },
          { from: 2 * BEAT, text: '그 자세에 닿는 팔의 각도를 구하고, 길을 만들어, 팔을 움직입니다' },
          { from: 3 * BEAT, text: '앞 단계의 결과가 다음 단계로 넘어갑니다' },
          { from: 4 * BEAT, text: '그래서 단계마다 중간 결과를 열어 확인할 수 있습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: from the photo to a place on the desk ----------

const LOOK_BEATS = 6
const PHOTO = { x: 90, y: 70, cols: 8, rows: 6, cell: 34 }
const CUBE_CELLS = { r0: 2, c0: 3 } // a 3 x 3 patch
const CAM = { x: 604, y: 101 }
const TOP = { x: 520, y: DESK - 30 } // top of the 30 px cube in the side view
const rayAt = (t: number) => ({ x: CAM.x + (TOP.x - CAM.x) * t, y: CAM.y + (TOP.y - CAM.y) * t })

function Look({ f }: { f: number }) {
  const red = beat(f, 1, 40)
  const mid = beat(f, 2, 30)
  const rayT = fade(f, 3 * BEAT, 3 * BEAT + 50)
  const dots = beat(f, 3, 60)
  const plane = beat(f, 4, 40)
  const place = beat(f, 5, 40)
  const centre = { x: PHOTO.x + 4.5 * PHOTO.cell, y: PHOTO.y + 3.5 * PHOTO.cell }
  const ray = rayAt(1.216)
  const dotT = [0.35, 0.65, 1]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={beat(f, 0, 30)}>
          {Array.from({ length: PHOTO.rows }, (_, r) =>
            Array.from({ length: PHOTO.cols }, (_, c) => {
              const inCube = r >= CUBE_CELLS.r0 && r < CUBE_CELLS.r0 + 3 && c >= CUBE_CELLS.c0 && c < CUBE_CELLS.c0 + 3
              return (
                <rect
                  key={`${r}-${c}`}
                  x={PHOTO.x + c * PHOTO.cell + 1}
                  y={PHOTO.y + r * PHOTO.cell + 1}
                  width={PHOTO.cell - 2}
                  height={PHOTO.cell - 2}
                  rx={3}
                  fill={inCube ? ANIM.object : ANIM.card}
                  fillOpacity={inCube ? 0.55 + 0.45 * red : 1}
                  stroke={inCube && red > 0 ? ANIM.accent : ANIM.border}
                  strokeWidth={inCube ? 1 + red : 1}
                />
              )
            }),
          )}
        </g>
        <g opacity={mid}>
          <line x1={centre.x - 11} y1={centre.y} x2={centre.x + 11} y2={centre.y} stroke={ANIM.text} strokeWidth={3} strokeLinecap="round" />
          <line x1={centre.x} y1={centre.y - 11} x2={centre.x} y2={centre.y + 11} stroke={ANIM.text} strokeWidth={3} strokeLinecap="round" />
        </g>
        <g opacity={rayT > 0 ? 1 : 0}>
          <Desk x1={400} />
          <Cube cx={TOP.x} size={30} />
          <Chip x={CAM.x - 44} y={CAM.y - 46} w={88} h={46} size={16} label="카메라" />
          <Arrow d={line(CAM.x, CAM.y, ray.x, ray.y)} t={rayT} color={ANIM.accent} width={1.5} head={false} />
          {dotT.map((t, i) => {
            const p = rayAt(t)
            const right = i === 2
            return <circle key={t} cx={p.x} cy={p.y} r={right ? 6 : 5} fill={right ? ANIM.accent : ANIM.muted} opacity={dots * (right ? 1 : 1 - plane * 0.75)} />
          })}
        </g>
        <g opacity={plane * (1 - place)}>
          <line x1={420} y1={TOP.y} x2={760} y2={TOP.y} stroke={ANIM.accent} strokeWidth={1.5} strokeDasharray="6 5" />
        </g>
        <g opacity={place}>
          <Chip x={690} y={DESK - 46} w={60} h={40} size={14} label="로봇" />
          <Arrow d={line(686, DESK - 26, TOP.x + 22, TOP.y + 8)} t={place} color={ANIM.accent} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇이 가진 것은 사진 한 장뿐입니다' },
          { from: 1 * BEAT, text: '빨간 칸만 골라 모으면 상자가 찍힌 곳이 나옵니다' },
          { from: 2 * BEAT, text: '그 가운데 칸이 상자의 자리입니다. 사진 속 칸 번호일 뿐이지요' },
          { from: 3 * BEAT, text: '카메라에서 뻗은 직선 위라면 어느 거리에 있어도 같은 칸에 찍힙니다' },
          { from: 4 * BEAT, text: '책상 높이를 알면 직선이 상자 윗면과 만나는 한 점으로 정해집니다' },
          { from: 5 * BEAT, text: '그 점이 로봇을 기준으로 잰 상자의 위치입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: hand pose, arm angles, a straight way down ----------

const REACH_BEATS = 5
const CUBE_X = 330
const PLACE_X = 570
const PRE_Y = 150
const GRASP_Y = DESK - 20
const SHOULDER = { x: 130, y: 215 }
const LINK = 120

function Reach({ f }: { f: number }) {
  const descend = fade(f, 20, 100)
  const gripAt = beat(f, 0, 20) * (1 - beat(f, 1, 16))
  const wp = beat(f, 1, 24) * (1 - beat(f, 3, 24))
  const across = fade(f, 2 * BEAT + 10, 2 * BEAT + 60)
  const downPlace = fade(f, 2 * BEAT + 60, 2 * BEAT + 100)
  const ghost = beat(f, 2, 30) * (1 - beat(f, 3, 24) * 0.0)
  const arm = beat(f, 3, 30) * (1 - beat(f, 4, 24))
  const ring = fade(f, 3 * BEAT + 50, 3 * BEAT + 90)
  const last = beat(f, 4, 30)
  // two links reaching a wrist point above the cube, elbow up
  const W0 = { x: CUBE_X - 14, y: 170 }
  const vx = W0.x - SHOULDER.x
  const vy = W0.y - SHOULDER.y
  const d = Math.hypot(vx, vy)
  const a = Math.atan2(vy, vx) - Math.acos(d / (2 * LINK))
  const reachArc = [-40, 13].map((deg) => `${SHOULDER.x + 2 * LINK * Math.cos((deg * Math.PI) / 180)} ${SHOULDER.y + 2 * LINK * Math.sin((deg * Math.PI) / 180)}`)
  const reachPath = `M ${reachArc[0]} A ${2 * LINK} ${2 * LINK} 0 0 1 ${reachArc[1]}`
  const elbow = { x: SHOULDER.x + LINK * Math.cos(a), y: SHOULDER.y + LINK * Math.sin(a) }
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Desk />
        <Cube cx={CUBE_X} />
        {/* beat 0: straight down over the cube */}
        <Gripper cx={CUBE_X} ty={120 + (262 - 120) * descend} opacity={gripAt} />
        {/* beat 1-2: stop above, go down, carry across */}
        <g opacity={wp}>
          <Arrow d={line(CUBE_X - 190, 120, CUBE_X - 24, 232)} t={beat(f, 1, 50)} color={ANIM.object} width={1.5} />
          <text x={CUBE_X - 190} y={110} fill={ANIM.object} fontSize={13} opacity={beat(f, 1, 50)}>
            비스듬히
          </text>
          <Arrow d={line(CUBE_X, PRE_Y, CUBE_X, GRASP_Y - 6)} t={fade(f, BEAT + 40, BEAT + 90)} color={ANIM.accent} />
          <circle cx={CUBE_X} cy={PRE_Y} r={6} fill={ANIM.accent} />
          <circle cx={CUBE_X} cy={GRASP_Y} r={6} fill={ANIM.accent} opacity={fade(f, BEAT + 40, BEAT + 90)} />
          <Arrow d={arc(CUBE_X, PRE_Y, PLACE_X, PRE_Y, -30)} t={across} color={ANIM.accent} />
          <Arrow d={line(PLACE_X, PRE_Y, PLACE_X, GRASP_Y - 6)} t={downPlace} color={ANIM.accent} />
          <circle cx={PLACE_X} cy={PRE_Y} r={6} fill={ANIM.accent} opacity={across} />
          <circle cx={PLACE_X} cy={GRASP_Y} r={6} fill={ANIM.accent} opacity={downPlace} />
        </g>
        <g opacity={ghost * (1 - last)}>
          <Cube cx={PLACE_X} ghost />
        </g>
        {/* beat 3: the arm and how far it reaches */}
        <g opacity={arm}>
          <path d={reachPath} fill="none" stroke={ANIM.muted} strokeWidth={1.5} strokeDasharray="5 5" opacity={ring} />
          <line x1={SHOULDER.x} y1={SHOULDER.y} x2={elbow.x} y2={elbow.y} stroke={ANIM.accent} strokeWidth={6} strokeLinecap="round" />
          <line x1={elbow.x} y1={elbow.y} x2={W0.x} y2={W0.y} stroke={ANIM.accent} strokeWidth={6} strokeLinecap="round" />
          <circle cx={SHOULDER.x} cy={SHOULDER.y} r={9} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={2} />
          <circle cx={elbow.x} cy={elbow.y} r={6} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={2} />
          <Gripper cx={W0.x} ty={W0.y + 36} stem={0} />
          <text x={PLACE_X} y={DESK - 52} textAnchor="middle" fill={ANIM.object} fontSize={14} opacity={ring}>
            닿지 않는 자리
          </text>
        </g>
        {/* beat 4: a bent way against a straight one */}
        <g opacity={last}>
          <path d={`M ${CUBE_X} ${PRE_Y} Q ${CUBE_X + 70} 200 ${CUBE_X} ${GRASP_Y - 6}`} fill="none" stroke={ANIM.object} strokeWidth={2} strokeDasharray="6 5" />
          <text x={CUBE_X + 82} y={196} fill={ANIM.object} fontSize={14}>
            휜 길
          </text>
          <text x={CUBE_X - 30} y={PRE_Y + 40} textAnchor="end" fill={ANIM.accent} fontSize={14}>
            곧은 길
          </text>
          <Arrow d={line(CUBE_X - 20, PRE_Y, CUBE_X - 20, GRASP_Y - 22)} t={last} color={ANIM.accent} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '손은 아래를 향한 채 상자 바로 위에서 내려가 쥡니다' },
          { from: 1 * BEAT, text: '비스듬히 다가가면 상자를 밀 수 있어서, 먼저 위에서 멈춘 뒤 내려갑니다' },
          { from: 2 * BEAT, text: '쥔 뒤에는 들어 올려 놓을 자리 위로 옮기고, 내려놓습니다' },
          { from: 3 * BEAT, text: '자세마다 팔의 각도를 거꾸로 구합니다' },
          { from: 3 * BEAT + 60, text: '너무 먼 자리는 닿지 않으므로 이 단계에서 실패로 판정합니다' },
          { from: 4 * BEAT, text: '각도만 이으면 손끝이 휘므로 곧은 선을 잘게 나눠 따라가며 내려갑니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: errors add up ----------

const ERR_BEATS = 5
const BAR = { x: 100, y: 150, w: 600, h: 44 }
const SEGS = [
  { label: '찾기', w: 90, from: BEAT + 10 },
  { label: '카메라 자리', w: 130, from: BEAT + 45 },
  { label: '움직임', w: 130, from: BEAT + 80 },
]
const TILT = { w: 300, from: 3 * BEAT + 10 }
const FAILS = [
  { label: '찾기', w: 300 },
  { label: '팔 각도', w: 150 },
  { label: '쥐기', w: 150 },
  { label: '부딪힘', w: 80 },
]

function Errors({ f }: { f: number }) {
  const gap = beat(f, 0, 30) * (1 - beat(f, 1, 20))
  const bars = beat(f, 1, 20) * (1 - beat(f, 4, 20))
  const fits = beat(f, 2, 30)
  const tilt = fade(f, TILT.from, TILT.from + 50)
  const fails = beat(f, 4, 24)
  let acc = 0
  const segs = SEGS.map((s) => {
    const w = s.w * fade(f, s.from, s.from + 30)
    const x = BAR.x + acc
    acc += s.w
    return { ...s, x, w }
  })
  const tiltX = BAR.x + acc
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {/* beat 0: the room on each side of the cube */}
        <g opacity={gap}>
          <Desk x1={250} x2={550} />
          <rect x={346} y={190} width={14} height={72} fill={ANIM.accent} opacity={0.35} />
          <rect x={440} y={190} width={14} height={72} fill={ANIM.accent} opacity={0.35} />
          <Cube cx={400} size={80} />
          <Gripper cx={400} ty={262} sp={112} fl={110} stem={50} sw={5} />
          <text x={336} y={232} textAnchor="end" fill={ANIM.accent} fontSize={15}>
            여유
          </text>
          <text x={464} y={232} fill={ANIM.accent} fontSize={15}>
            여유
          </text>
        </g>
        {/* beat 1-3: small errors stacked against that room */}
        <g opacity={bars}>
          <text x={BAR.x} y={BAR.y - 12} fill={ANIM.muted} fontSize={14}>
            남는 여유
          </text>
          <rect x={BAR.x} y={BAR.y} width={BAR.w} height={BAR.h} rx={8} fill="none" stroke={fits > 0 ? ANIM.accent : ANIM.border} strokeWidth={1.5 + fits} />
          {segs.map((s) => (
            <g key={s.label}>
              <rect x={s.x + 2} y={BAR.y + 6} width={Math.max(0, s.w - 4)} height={BAR.h - 12} rx={4} fill={ANIM.accent} opacity={0.75} />
              <text x={s.x + s.w / 2} y={BAR.y + BAR.h + 28} textAnchor="middle" fill={ANIM.muted} fontSize={14} opacity={s.w > 0 ? 1 : 0}>
                {s.label}
              </text>
            </g>
          ))}
          <rect x={tiltX + 2} y={BAR.y + 6} width={Math.max(0, TILT.w * tilt - 4)} height={BAR.h - 12} rx={4} fill={ANIM.object} />
          <text x={tiltX + (TILT.w * tilt) / 2} y={BAR.y + BAR.h + 28} textAnchor="middle" fill={ANIM.object} fontSize={14} opacity={tilt}>
            카메라가 기울면
          </text>
        </g>
        {/* beat 4: counting the failures per stage */}
        <g opacity={fails}>
          <text x={200} y={74} fill={ANIM.muted} fontSize={14}>
            실패한 횟수
          </text>
          {FAILS.map((r, i) => {
            const t = fade(f, 4 * BEAT + 10 + i * 12, 4 * BEAT + 50 + i * 12)
            return (
              <g key={r.label}>
                <text x={188} y={118 + i * 46} textAnchor="end" fill={i === 0 ? ANIM.text : ANIM.muted} fontSize={15}>
                  {r.label}
                </text>
                <rect x={200} y={98 + i * 46} width={r.w * 1.6 * t} height={30} rx={5} fill={i === 0 ? ANIM.accent : ANIM.border} />
              </g>
            )
          })}
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '손가락을 벌려도 상자 양옆에 남는 여유는 아주 작습니다' },
          { from: 1 * BEAT, text: '물체 찾기도, 카메라 자리 값도, 모터도 목표에서 조금씩 어긋납니다' },
          { from: 2 * BEAT, text: '하나하나는 작아도 오차는 더해지며, 합이 여유 안이면 쥘 수 있습니다' },
          { from: 3 * BEAT, text: '그런데 카메라가 살짝 기울면 오차가 한꺼번에 커져 여유를 넘습니다' },
          { from: 4 * BEAT, text: '실패를 단계별로 세어 보면, 가장 많이 틀리는 단계부터 고치면 됩니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 6: a cup, and the other way ----------

const OTHER_BEATS = 5
const TOP_ROW = { y: 80, h: 46 }

function Other({ f }: { f: number }) {
  const rules = beat(f, 0, 30)
  const swap = beat(f, 1, 40)
  const learn = beat(f, 2, 40) * (1 - beat(f, 3, 24))
  const mix = beat(f, 3, 30)
  const bottomY = 230
  const chipLit = (i: number) => (i < 3 ? swap * (1 - beat(f, 2, 20)) : 0)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={1 - learn * 0.55}>
          {STAGES.slice(0, 5).map((_, i) => (
            <Arrow key={i} d={line(stageX(i) + ST.w, TOP_ROW.y + TOP_ROW.h / 2, stageX(i + 1), TOP_ROW.y + TOP_ROW.h / 2)} t={rules} color={ANIM.muted} width={1.5} />
          ))}
          {STAGES.map((s, i) => (
            <Chip key={s} x={stageX(i)} y={TOP_ROW.y} w={ST.w} h={TOP_ROW.h} size={16} label={i === 5 && mix > 0.5 ? '배운 모델' : s} opacity={rules} lit={Math.max(chipLit(i), i === 5 ? mix : 0)} />
          ))}
          <path d={`M ${stageX(0)} ${TOP_ROW.y + TOP_ROW.h + 14} L ${stageX(0)} ${TOP_ROW.y + TOP_ROW.h + 22} L ${stageX(4) + ST.w} ${TOP_ROW.y + TOP_ROW.h + 22} L ${stageX(4) + ST.w} ${TOP_ROW.y + TOP_ROW.h + 14}`} fill="none" stroke={ANIM.muted} strokeWidth={1.2} opacity={rules} />
          <text x={(stageX(0) + stageX(4) + ST.w) / 2} y={TOP_ROW.y + TOP_ROW.h + 44} textAnchor="middle" fill={ANIM.muted} fontSize={14} opacity={rules}>
            사람이 정한 규칙
          </text>
        </g>
        {/* beat 1: the cube becomes a cup */}
        <g opacity={swap * (1 - beat(f, 2, 20))}>
          <rect x={210} y={bottomY - 20} width={40} height={40} rx={3} fill={ANIM.object} />
          <Arrow d={line(274, bottomY, 346, bottomY)} t={swap} color={ANIM.accent} />
          <rect x={382} y={bottomY - 28} width={34} height={56} rx={5} fill={ANIM.object} />
          <ellipse cx={399} cy={bottomY - 28} rx={17} ry={5} fill={ANIM.object} stroke={ANIM.bg} strokeWidth={1.5} />
        </g>
        {/* beat 2: learning straight from what a person showed */}
        <g opacity={learn}>
          <Chip x={90} y={bottomY - 27} w={120} h={54} size={17} label="사진" />
          <Arrow d={line(214, bottomY, 276, bottomY)} t={learn} color={ANIM.muted} width={1.5} />
          <Chip x={280} y={bottomY - 27} w={240} h={54} size={17} label="사람이 보여 준 동작에서 배움" lit={learn} />
          <Arrow d={line(524, bottomY, 586, bottomY)} t={learn} color={ANIM.muted} width={1.5} />
          <Chip x={590} y={bottomY - 27} w={120} h={54} size={17} label="움직임" />
        </g>
        {/* beat 3: both together */}
        <g opacity={mix}>
          <path d={`M ${stageX(5)} ${TOP_ROW.y + TOP_ROW.h + 14} L ${stageX(5)} ${TOP_ROW.y + TOP_ROW.h + 22} L ${stageX(5) + ST.w} ${TOP_ROW.y + TOP_ROW.h + 22} L ${stageX(5) + ST.w} ${TOP_ROW.y + TOP_ROW.h + 14}`} fill="none" stroke={ANIM.accent} strokeWidth={1.5} />
          <text x={stageX(5) + ST.w / 2} y={TOP_ROW.y + TOP_ROW.h + 44} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            쥐는 동작
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '사람이 짠 규칙으로 단계를 이은 방식이 있습니다' },
          { from: 0 * BEAT + 60, text: '이 방식을 classical pick-and-place 라고 부릅니다' },
          { from: 1 * BEAT, text: '상자가 컵으로 바뀌면 찾는 기준, 높이, 쥐는 법을 다시 짜야 합니다' },
          { from: 2 * BEAT, text: '사진과 움직임의 짝을 시연에서 배우는 방법은 end-to-end 입니다' },
          { from: 3 * BEAT, text: '둘을 섞기도 합니다' },
          { from: 4 * BEAT, text: '앞쪽은 규칙으로 하고, 쥐는 동작만 배운 모델에 맡깁니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '못 집은 이유', beats: FAIL_BEATS, Scene: Fail },
  { title: '단계 분할', beats: SPLIT_BEATS, Scene: Split },
  { title: '사진에서 위치로', beats: LOOK_BEATS, Scene: Look },
  { title: '자세·각도·경로', beats: REACH_BEATS, Scene: Reach },
  { title: '오차 누적', beats: ERR_BEATS, Scene: Errors },
  { title: '다른 방법', beats: OTHER_BEATS, Scene: Other },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function ClassicalPickIntro() {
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
  component: ClassicalPickIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
