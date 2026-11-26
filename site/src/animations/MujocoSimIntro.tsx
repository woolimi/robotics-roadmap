import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole MuJoCo Simulation lesson told without a single number or formula, so that someone meeting it for the first time
// can follow: a dropped box that the computer can only follow in small time slices (force → speed → position, and a slice
// that is too coarse lets the box fall through the floor) → a two-joint arm whose joints drag each other, which is why the
// arm's shape is written into a model file → a soft floor that gives a little, friction that holds up to a limit, and two
// fingers that hold a cube only if it is rough enough → a spring that blows up when the slices are too coarse → a motor
// that sags under gravity until the engine adds the gravity push, and that cannot push harder than its limit → why a cube
// held in simulation slips on the real robot, and the two ways to close that gap. One beat is one caption; nothing moves
// that the caption does not talk about. Lesson terms are named only in the last chapter. The captions use the lessons'
// voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds
const SVG_STYLE = { position: 'absolute', left: 0, top: 0 } as const

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

const rad = (d: number) => (d * Math.PI) / 180

// ---------- chapter 1: cutting time into slices ----------

const BOX = 30
const FLOOR1 = 262
const GX = (i: number) => 90 + i * 118
const GY = (i: number) => 56 + 8 * i * i
const SLICE_BEATS = 5

function Slice({ f }: { f: number }) {
  const t = fade(f, 0, 100)
  const dropY = 56 + 176 * t * t
  const dropOpacity = 1 - fade(f, BEAT - 14, BEAT)
  const ghostIn = (i: number) => fade(f, BEAT + i * 14, BEAT + i * 14 + 16)
  const forceT = fade(f, 2 * BEAT, 2 * BEAT + 36)
  const speedT = fade(f, 2 * BEAT + 44, 2 * BEAT + 84)
  const linkT = (i: number) => fade(f, 3 * BEAT + i * 14, 3 * BEAT + i * 14 + 34)
  const lastIn = beat(f, 4, 30)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={SVG_STYLE}>
        <line x1={40} y1={FLOOR1} x2={760} y2={FLOOR1} stroke={ANIM.border} strokeWidth={3} />
        <text x={40} y={FLOOR1 + 22} fill={ANIM.muted} fontSize={13}>
          바닥
        </text>
        <rect x={GX(0)} y={dropY} width={BOX} height={BOX} rx={4} fill={ANIM.object} opacity={dropOpacity} />
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <rect x={GX(i)} y={GY(i)} width={BOX} height={BOX} rx={4} fill={ANIM.object} opacity={ghostIn(i) * 0.9} />
            <Arrow d={line(GX(i) + 8, GY(i) + BOX + 4, GX(i) + 8, GY(i) + BOX + 26)} t={forceT} color={ANIM.accent} width={2.5} />
            {i > 0 && <Arrow d={line(GX(i) + 22, GY(i) + BOX + 4, GX(i) + 22, GY(i) + BOX + 4 + 9 * i)} t={speedT} color={ANIM.text} width={2.5} />}
            {i < 4 && (
              <Arrow d={line(GX(i) + BOX + 4, GY(i) + BOX / 2, GX(i + 1) - 4, GY(i + 1) + BOX / 2)} t={linkT(i)} color={ANIM.accent} width={2} />
            )}
          </g>
        ))}
        <text x={GX(1) - 8} y={GY(1) + BOX + 24} textAnchor="end" fill={ANIM.accent} fontSize={12} opacity={forceT}>
          힘
        </text>
        <text x={GX(1) + 30} y={GY(1) + BOX + 24} fill={ANIM.text} fontSize={12} opacity={speedT}>
          속도
        </text>
        <g opacity={lastIn}>
          <rect x={GX(5)} y={GY(5)} width={BOX} height={BOX} rx={4} fill={ANIM.object} />
          <Arrow d={line(GX(4) + BOX + 4, GY(4) + BOX / 2, GX(5) - 4, GY(5) + BOX / 2)} t={lastIn} color={ANIM.object} width={2} />
          <text x={GX(5) + BOX / 2} y={GY(5) + BOX + 22} textAnchor="middle" fill={ANIM.object} fontSize={14}>
            바닥 아래로
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '상자를 놓으면 아래로 떨어집니다' },
          { from: 1 * BEAT, text: '컴퓨터는 이 움직임을 짧은 시간 조각으로 잘라서 계산합니다' },
          { from: 2 * BEAT, text: '조각마다 먼저 당기는 힘을 보고 속도를 고칩니다. 아래로 갈수록 빨라집니다' },
          { from: 3 * BEAT, text: '그 속도로 상자의 위치를 옮깁니다. 이 한 조각을 계속 되풀이합니다' },
          { from: 4 * BEAT, text: '조각이 너무 길면 바닥에 닿았는지 보기도 전에 바닥을 지나쳐 버립니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: two joints that drag each other ----------

const L1 = 135
const L2 = 135
const ARM_BASE_Y = 262
const ELBOW_ANGLE = { before: 70, after: 88 } // elbow bend, measured from the upper arm
const SHOULDER_ANGLE = { before: -60, after: -78 } // upper arm direction, up is negative
const ARM_BEATS = 6

/** shoulder (bx, by), elbow and fingertip of the arm for a shoulder angle t1 and an elbow bend t2, in degrees */
function armPoints(bx: number, by: number, t1: number, t2: number) {
  const e = { x: bx + L1 * Math.cos(rad(t1)), y: by + L1 * Math.sin(rad(t1)) }
  const t = { x: e.x + L2 * Math.cos(rad(t1 + t2)), y: e.y + L2 * Math.sin(rad(t1 + t2)) }
  return { e, t }
}

function Arm({ bx, by, t1, t2, ghost = 0 }: { bx: number; by: number; t1: number; t2: number; ghost?: number }) {
  const { e, t } = armPoints(bx, by, t1, t2)
  const stroke = ghost > 0 ? ANIM.muted : ANIM.text
  const dash = ghost > 0 ? '6 6' : undefined
  const opacity = ghost > 0 ? ghost : 1
  return (
    <g opacity={opacity}>
      <line x1={bx} y1={by} x2={e.x} y2={e.y} stroke={stroke} strokeWidth={8} strokeLinecap="round" strokeDasharray={dash} />
      <line x1={e.x} y1={e.y} x2={t.x} y2={t.y} stroke={stroke} strokeWidth={8} strokeLinecap="round" strokeDasharray={dash} />
      <circle cx={e.x} cy={e.y} r={10} fill={ANIM.object} />
      <circle cx={t.x} cy={t.y} r={10} fill={ANIM.object} />
      <circle cx={bx} cy={by} r={7} fill={ANIM.bg} stroke={stroke} strokeWidth={2.5} />
    </g>
  )
}

const FILE_PARTS = ['부품', '관절', '모양', '무게', '모터']

function Joints({ f }: { f: number }) {
  const shift = fade(f, 4 * BEAT, 4 * BEAT + 30)
  const bx = 330 - 150 * shift
  const by = ARM_BASE_Y
  const push = fade(f, BEAT, BEAT + 40)
  const pushOp = 1 - fade(f, 3 * BEAT, 3 * BEAT + 20)
  const p = fade(f, 2 * BEAT, 2 * BEAT + 50)
  const note = p * (1 - fade(f, 3 * BEAT, 3 * BEAT + 20))
  const t1 = SHOULDER_ANGLE.before + (SHOULDER_ANGLE.after - SHOULDER_ANGLE.before) * p
  const t2 = ELBOW_ANGLE.before + (ELBOW_ANGLE.after - ELBOW_ANGLE.before) * p
  const { e, t } = armPoints(bx, by, t1, t2)
  const couple = 1 - fade(f, 4 * BEAT, 4 * BEAT + 20)
  // two arrows that run side by side along the upper arm, one each way
  const dx = e.x - bx
  const dy = e.y - by
  const len = Math.hypot(dx, dy)
  const nx = -dy / len
  const ny = dx / len
  const along = (k: number, side: number) => ({ x: bx + dx * k + nx * side, y: by + dy * k + ny * side })
  const bend = (from: number, to: number, side: number) => {
    const a = along(from, side)
    const b = along(to, side)
    const c = along((from + to) / 2, side * 2.4)
    return `M ${a.x} ${a.y} Q ${c.x} ${c.y} ${b.x} ${b.y}`
  }
  const mid = along(0.5, -64)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={SVG_STYLE}>
        <rect x={bx - 26} y={by + 8} width={52} height={12} rx={4} fill={ANIM.border} />
        <text x={bx} y={by + 38} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
          어깨
        </text>
        <Arm bx={bx} by={by} t1={SHOULDER_ANGLE.before} t2={ELBOW_ANGLE.before} ghost={p * 0.5} />
        <Arm bx={bx} by={by} t1={t1} t2={t2} />
        <text x={e.x} y={e.y - 20} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
          팔꿈치
        </text>
        <g opacity={pushOp}>
          <Arrow d={`M ${bx - 46} ${by - 4} Q ${bx - 78} ${by - 44} ${bx - 46} ${by - 82}`} t={push} color={ANIM.accent} width={3} />
          <text x={bx - 84} y={by - 40} textAnchor="end" fill={ANIM.accent} fontSize={14} opacity={push}>
            어깨만 밀기
          </text>
        </g>
        <text x={t.x + 18} y={t.y + 34} fill={ANIM.accent} fontSize={14} opacity={note}>
          손끝은 제자리 쪽
        </text>
        <g opacity={beat(f, 3, 40) * couple}>
          <Arrow d={bend(0.2, 0.8, 16)} t={beat(f, 3, 40)} color={ANIM.accent} width={2} />
          <Arrow d={bend(0.8, 0.2, -16)} t={beat(f, 3, 40)} color={ANIM.accent} width={2} />
          <text x={mid.x} y={mid.y} textAnchor="end" fill={ANIM.accent} fontSize={14}>
            서로 영향
          </text>
        </g>
        <g opacity={shift}>
          <text x={520} y={56} fill={ANIM.muted} fontSize={14}>
            모델 파일
          </text>
          {FILE_PARTS.map((label, i) => (
            <Chip key={label} x={520} y={68 + i * 46} w={200} h={36} label={label} size={17} opacity={fade(f, 4 * BEAT + 10 + i * 10, 4 * BEAT + 28 + i * 10)} />
          ))}
          <Arrow d={line(510, 190, 420, 190)} t={fade(f, 4 * BEAT + 70, 4 * BEAT + 100)} color={ANIM.accent} width={2.5} />
          <text x={465} y={176} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={fade(f, 4 * BEAT + 70, 4 * BEAT + 100)}>
            자세마다 계산
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '이번에는 관절이 두 개인 팔입니다. 끝마다 무거운 추가 하나씩 달려 있습니다' },
          { from: 1 * BEAT, text: '어깨 관절만 돌려 봅시다' },
          { from: 2 * BEAT, text: '그런데 팔꿈치가 어깨와 반대쪽으로 꺾입니다' },
          { from: 2 * BEAT + 60, text: '손끝이 제자리에 남으려 하기 때문입니다' },
          { from: 3 * BEAT, text: '관절은 서로 얽혀 있어서, 하나씩 따로 계산하면 틀린 답이 나옵니다' },
          { from: 4 * BEAT, text: '그래서 팔의 생김새를 파일에 적어 둡니다' },
          { from: 5 * BEAT, text: '자세가 바뀔 때마다 이 파일로 새로 계산합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: touching, friction, holding ----------

const BOX_X0 = 400
const BOX_FLOOR = 250
const BOX3 = 60
const HAND_Y = 84

function Grip({ cx, fall = 0, label, opacity = 1 }: { cx: number; fall?: number; label: string; opacity?: number }) {
  const cubeY = 112 + fall * 110
  return (
    <g opacity={opacity}>
      <rect x={cx - 40} y={HAND_Y} width={80} height={12} rx={4} fill={ANIM.border} />
      <rect x={cx - 32} y={HAND_Y + 12} width={10} height={58} rx={3} fill={ANIM.text} />
      <rect x={cx + 22} y={HAND_Y + 12} width={10} height={58} rx={3} fill={ANIM.text} />
      <rect x={cx - 18} y={cubeY} width={36} height={36} rx={4} fill={ANIM.object} />
      <Arrow d={line(cx - 68, HAND_Y + 40, cx - 38, HAND_Y + 40)} t={1} color={ANIM.accent} width={3} />
      <Arrow d={line(cx + 68, HAND_Y + 40, cx + 38, HAND_Y + 40)} t={1} color={ANIM.accent} width={3} />
      <text x={cx} y={282} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
        {label}
      </text>
    </g>
  )
}

const TOUCH_BEATS = 6

function Touch({ f }: { f: number }) {
  const shift = fade(f, 4 * BEAT, 4 * BEAT + 30)
  const x0 = BOX_X0 - 170 * shift
  const sink = beat(f, 1, 40) * 9
  const rest = 1 - fade(f, 3 * BEAT, 3 * BEAT + 20)
  const spring = beat(f, 2, 40)
  const pushT = beat(f, 3, 40)
  const strong = fade(f, 3 * BEAT + 60, 3 * BEAT + 110)
  const slide = 40 * strong
  const boxY = BOX_FLOOR - BOX3 + sink
  const boxX = x0 - BOX3 / 2 + slide
  // a zig-zag spring under the floor
  const zig = Array.from({ length: 7 }, (_, k) => `${k === 0 ? 'M' : 'L'} ${x0 + (k % 2 === 0 ? -14 : 14)} ${BOX_FLOOR + 14 + k * 8}`).join(' ')
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={SVG_STYLE}>
        <g>
          <rect x={boxX} y={boxY} width={BOX3} height={BOX3} rx={5} fill={ANIM.object} />
          <rect x={x0 - 150} y={BOX_FLOOR} width={300} height={12} fill={ANIM.border} />
          <g opacity={rest}>
            <Arrow d={line(x0, 112, x0, 182)} t={1} color={ANIM.muted} width={3} />
            <text x={x0 - 12} y={150} textAnchor="end" fill={ANIM.muted} fontSize={13}>
              중력
            </text>
            <Arrow d={line(x0 + 30, BOX_FLOOR + 56, x0 + 30, BOX_FLOOR + 14)} t={1} color={ANIM.accent} width={3} />
            <text x={x0 + 42} y={BOX_FLOOR + 40} fill={ANIM.accent} fontSize={13}>
              바닥이 받침
            </text>
          </g>
          <g opacity={beat(f, 1, 30) * rest}>
            <text x={x0 + 100} y={BOX_FLOOR - 2} fill={ANIM.muted} fontSize={13}>
              조금 파고듦
            </text>
            <line x1={x0 + 96} y1={BOX_FLOOR - 6} x2={x0 + 70} y2={BOX_FLOOR + 4} stroke={ANIM.muted} strokeWidth={1.5} />
          </g>
          <path d={zig} fill="none" stroke={ANIM.accent} strokeWidth={2.5} strokeLinejoin="round" opacity={spring * rest} />
          <Arrow d={line(x0 - 150, BOX_FLOOR - 30, x0 - 70 + slide, BOX_FLOOR - 30)} t={pushT} color={ANIM.accent} width={2.5 + 4 * strong} />
          <Arrow d={line(x0 + 50 + slide, BOX_FLOOR + 34, x0 - 10 + slide, BOX_FLOOR + 34)} t={pushT} color={ANIM.object} width={3} />
          <text x={x0 - 150} y={BOX_FLOOR - 42} fill={ANIM.accent} fontSize={13} opacity={pushT}>
            미는 힘
          </text>
          <text x={x0 + 60 + slide} y={BOX_FLOOR + 39} fill={ANIM.object} fontSize={13} opacity={pushT}>
            마찰
          </text>
        </g>
        <Grip cx={530} label="거친 큐브" opacity={beat(f, 4, 30)} />
        <Grip cx={670} fall={fade(f, 5 * BEAT + 30, 5 * BEAT + 90)} label="매끈한 큐브" opacity={beat(f, 5, 30)} />
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '상자가 바닥에 놓여 있으면, 바닥이 중력만큼 위로 받쳐 줍니다' },
          { from: 1 * BEAT, text: '컴퓨터는 상자가 바닥에 조금 파고들면 닿았다고 판정합니다' },
          { from: 2 * BEAT, text: '그래서 파고든 만큼 말랑한 용수철처럼 위로 밀어 냅니다' },
          { from: 3 * BEAT, text: '옆으로 밀면 마찰이 버팁니다' },
          { from: 3 * BEAT + 60, text: '버티는 힘에는 한계가 있어서 세게 밀면 미끄러집니다' },
          { from: 4 * BEAT, text: '손가락 두 개가 큐브를 양옆에서 누르면, 마찰이 큐브를 받쳐 듭니다' },
          { from: 5 * BEAT, text: '큐브 표면이 매끈하면 같은 힘으로 눌러도 빠져 버립니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: slices that are too long ----------

const COL = [{ x: 60 }, { x: 430 }]
const SPRING_FLOOR = 270
const BASE_Y = 218
// how far above the rest line the box is at each slice, in px: calm slices settle, long slices throw it further each time
const FINE = Array.from({ length: 14 }, (_, i) => 40 * Math.exp(-0.32 * i) * Math.cos(i * 0.95))
const COARSE = [4, -12, 36, -84, 150]

function Spring({ x, opacity }: { x: number; opacity: number }) {
  const zig = Array.from({ length: 7 }, (_, k) => `${k === 0 ? 'M' : 'L'} ${x + (k % 2 === 0 ? -12 : 12)} ${SPRING_FLOOR - k * 5}`).join(' ')
  return (
    <g opacity={opacity}>
      <line x1={x - 30} y1={SPRING_FLOOR} x2={x + 30} y2={SPRING_FLOOR} stroke={ANIM.border} strokeWidth={3} />
      <path d={zig} fill="none" stroke={ANIM.accent} strokeWidth={2.5} strokeLinejoin="round" />
      <rect x={x - 20} y={SPRING_FLOOR - 70} width={40} height={36} rx={4} fill={ANIM.object} />
    </g>
  )
}

function trace(x0: number, step: number, offsets: number[]) {
  return offsets.map((o, i) => `${i === 0 ? 'M' : 'L'} ${x0 + i * step} ${BASE_Y - o}`).join(' ')
}

function Blowup({ f }: { f: number }) {
  const springIn = beat(f, 0, 30)
  const fineT = fade(f, BEAT, BEAT + 90)
  const coarseT = fade(f, 2 * BEAT, 2 * BEAT + 90)
  const costT = beat(f, 3, 40)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={SVG_STYLE}>
        {COL.map((c, k) => (
          <g key={k}>
            <Spring x={c.x + 30} opacity={springIn} />
            <line x1={c.x + 80} y1={BASE_Y} x2={c.x + 330} y2={BASE_Y} stroke={ANIM.border} strokeWidth={1.5} strokeDasharray="5 6" opacity={springIn} />
          </g>
        ))}
        <text x={COL[0].x + 80} y={72} fill={ANIM.muted} fontSize={14} opacity={beat(f, 1)}>
          촘촘히 자르면
        </text>
        <text x={COL[1].x + 80} y={72} fill={ANIM.muted} fontSize={14} opacity={beat(f, 2)}>
          성기게 자르면
        </text>
        <Arrow d={trace(COL[0].x + 90, 17, FINE)} t={fineT} color={ANIM.accent} width={2.5} />
        <Arrow d={trace(COL[1].x + 90, 58, COARSE)} t={coarseT} color={ANIM.object} width={2.5} />
        <g opacity={costT}>
          <text x={COL[0].x + 20} y={297} fill={ANIM.muted} fontSize={13}>
            계산 시간
          </text>
          <rect x={COL[0].x + 100} y={288} width={210 * costT} height={8} rx={4} fill={ANIM.accent} />
          <text x={COL[1].x + 20} y={297} fill={ANIM.muted} fontSize={13}>
            계산 시간
          </text>
          <rect x={COL[1].x + 100} y={288} width={50 * costT} height={8} rx={4} fill={ANIM.object} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '용수철 위의 상자를 두 가지 간격으로 계산해 봅시다' },
          { from: 1 * BEAT, text: '시간을 촘촘히 자르면 흔들림이 점점 작아지며 가라앉습니다' },
          { from: 2 * BEAT, text: '성기게 자르면 계산할 때마다 점점 더 멀리 튀어 나갑니다' },
          { from: 3 * BEAT, text: '접촉이 단단하고 부품이 가벼울수록 더 촘촘히 잘라야 하고 계산이 오래 걸립니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: gravity and the motor ----------

const MOTOR = { x: 110, y: 196, len: 220 }
const BAR_BASE = 280
const GRAVITY_H = 110
const LIMIT_H = 150

function Motor({ f }: { f: number }) {
  const sag = beat(f, 1, 50) * (1 - beat(f, 2, 50)) * 14
  const reach = beat(f, 3, 50)
  // beat 3: the target is far above, the arm is still low and the motor pushes as hard as it can
  const target = -40 * reach
  const angle = sag * (1 - reach) + (-8 * reach)
  const tip = (a: number) => ({ x: MOTOR.x + MOTOR.len * Math.cos(rad(a)), y: MOTOR.y + MOTOR.len * Math.sin(rad(a)) })
  const arm = tip(angle)
  const goal = tip(target)
  const motorH = beat(f, 1, 50) * GRAVITY_H * (1 - beat(f, 2, 50)) * (1 - reach) + reach * 190
  const addH = beat(f, 2, 50) * GRAVITY_H * (1 - reach)
  const grav = beat(f, 0, 30)
  const barIn = beat(f, 0, 30)
  const bars = [
    { x: 520, h: GRAVITY_H, color: ANIM.muted, label: '중력', show: grav },
    { x: 590, h: Math.min(motorH, LIMIT_H), color: ANIM.object, label: '모터', show: beat(f, 1, 30) },
    { x: 660, h: addH, color: ANIM.accent, label: '보탠 힘', show: beat(f, 2, 30) },
  ]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={SVG_STYLE}>
        <rect x={MOTOR.x - 30} y={MOTOR.y + 12} width={60} height={56} rx={6} fill={ANIM.border} />
        <line x1={MOTOR.x} y1={MOTOR.y} x2={goal.x} y2={goal.y} stroke={ANIM.muted} strokeWidth={2} strokeDasharray="6 6" opacity={beat(f, 1, 30) * 0.8} />
        <text x={goal.x + 8} y={goal.y - 8} fill={ANIM.muted} fontSize={13} opacity={beat(f, 1, 30)}>
          목표
        </text>
        <line x1={MOTOR.x} y1={MOTOR.y} x2={arm.x} y2={arm.y} stroke={ANIM.text} strokeWidth={9} strokeLinecap="round" />
        <circle cx={arm.x} cy={arm.y} r={13} fill={ANIM.object} />
        <circle cx={MOTOR.x} cy={MOTOR.y} r={8} fill={ANIM.bg} stroke={ANIM.text} strokeWidth={2.5} />
        <Arrow d={line(arm.x + 26, arm.y - 6, arm.x + 26, arm.y + 40)} t={grav * (1 - reach)} color={ANIM.muted} width={3} />
        <Arrow d={line(arm.x - 26, arm.y + 40, arm.x - 26, arm.y - 6)} t={beat(f, 2, 40) * (1 - reach)} color={ANIM.accent} width={3} />
        <g opacity={barIn}>
          <line x1={500} y1={BAR_BASE} x2={730} y2={BAR_BASE} stroke={ANIM.border} strokeWidth={2} />
          {bars.map((b) => (
            <g key={b.label} opacity={b.show}>
              <rect x={b.x} y={BAR_BASE - b.h} width={44} height={b.h} rx={3} fill={b.color} />
              <text x={b.x + 22} y={BAR_BASE + 20} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
                {b.label}
              </text>
            </g>
          ))}
        </g>
        <g opacity={reach}>
          <line x1={570} y1={BAR_BASE - LIMIT_H} x2={680} y2={BAR_BASE - LIMIT_H} stroke={ANIM.text} strokeWidth={1.5} strokeDasharray="5 5" />
          <text x={688} y={BAR_BASE - LIMIT_H + 5} fill={ANIM.text} fontSize={13}>
            한계
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '팔을 수평으로 뻗으면 중력이 끝의 추를 아래로 당깁니다' },
          { from: 1 * BEAT, text: '모터는 목표와 어긋난 만큼만 밀어서 어긋나야 팔을 받칩니다' },
          { from: 1 * BEAT + 60, text: '그래서 팔이 처집니다' },
          { from: 2 * BEAT, text: '중력이 당기는 힘을 미리 계산해 모터에 더하면 처지지 않고 목표에 머뭅니다' },
          { from: 3 * BEAT, text: '모터가 낼 수 있는 힘에는 한계가 있어 목표가 멀어도 그 이상 밀지 못합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 6: from simulation to the real robot ----------

const SIM_X = 210
const REAL_X = 590
const BAR_W = 150
const TRACK_Y = 284
const KINDS = ['시뮬레이션', '실제 로봇']
const NAMES = ['시간 자르기', '얽힌 관절', '말랑한 접촉', '모터와 중력']
const GAP_BEATS = 6

function Gap({ f }: { f: number }) {
  const fallReal = fade(f, 60, 110) * (1 - beat(f, 4, 20))
  const barsIn = beat(f, 1, 40)
  const adjust = fade(f, 2 * BEAT, 2 * BEAT + 70)
  const band = beat(f, 3, 40)
  const heldAgain = beat(f, 4, 30)
  const finale = beat(f, 5, 40)
  const columns = 1 - fade(f, 5 * BEAT - 18, 5 * BEAT)
  // a marker that jumps around inside the range while the policy trains
  const wobble = 0.5 + 0.5 * Math.sin(f * 0.43) * Math.cos(f * 0.17)
  const simVal = 0.85 - 0.5 * adjust
  const bandLo = 0.2
  const bandHi = 0.95
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={SVG_STYLE}>
        <g opacity={columns}>
          {[SIM_X, REAL_X].map((x, k) => (
            <text key={x} x={x} y={66} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
              {KINDS[k]}
            </text>
          ))}
          <Grip cx={SIM_X} label="" />
          <g opacity={1 - heldAgain}>
            <Grip cx={REAL_X} fall={fallReal} label="" />
          </g>
          <g opacity={heldAgain}>
            <Grip cx={REAL_X} label="" />
          </g>
          <g opacity={barsIn}>
            {[SIM_X, REAL_X].map((x) => (
              <g key={x}>
                <text x={x} y={274} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
                  붙잡는 정도
                </text>
                <rect x={x - BAR_W / 2} y={TRACK_Y} width={BAR_W} height={9} rx={4} fill={ANIM.border} />
              </g>
            ))}
            <rect x={SIM_X - BAR_W / 2} y={TRACK_Y} width={BAR_W * simVal * (1 - band)} height={9} rx={4} fill={ANIM.accent} />
            <rect x={REAL_X - BAR_W / 2} y={TRACK_Y} width={BAR_W * 0.35} height={9} rx={4} fill={ANIM.object} />
          </g>
          <Arrow d={line(REAL_X - BAR_W / 2 - 14, TRACK_Y + 4, SIM_X + BAR_W / 2 + 18, TRACK_Y + 4)} t={fade(f, 2 * BEAT, 2 * BEAT + 40) * (1 - band)} color={ANIM.accent} width={2.5} />
          <text x={(SIM_X + REAL_X) / 2} y={TRACK_Y - 6} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={fade(f, 2 * BEAT, 2 * BEAT + 40) * (1 - band)}>
            재서 맞춤
          </text>
          <g opacity={band}>
            <rect
              x={SIM_X - BAR_W / 2 + BAR_W * bandLo}
              y={TRACK_Y - 2}
              width={BAR_W * (bandHi - bandLo)}
              height={13}
              rx={5}
              fill={ANIM.accent}
              opacity={0.35}
            />
            <circle cx={SIM_X - BAR_W / 2 + BAR_W * (bandLo + (bandHi - bandLo) * wobble)} cy={TRACK_Y + 4.5} r={6} fill={ANIM.accent} />
            <text x={(SIM_X + REAL_X) / 2} y={TRACK_Y - 6} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
              매번 조금씩 바꿈
            </text>
          </g>
        </g>
        <g opacity={finale}>
          {NAMES.map((label, i) => (
            <Chip key={label} x={70 + i * 170} y={100} w={150} h={44} label={label} size={17} />
          ))}
          {NAMES.map((label, i) => (
            <Arrow key={label} d={line(145 + i * 170, 150, 290 + i * 74, 204)} t={finale} color={ANIM.muted} width={1.5} />
          ))}
          <Chip x={250} y={208} w={300} h={50} label="physics engine" size={20} lit={1} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '시뮬레이션에서 잘 집던 팔이, 실제 큐브는 놓치고 맙니다' },
          { from: 1 * BEAT, text: '실제 큐브는 더 미끄러운데, 모델에는 덜 미끄럽게 적혀 있었기 때문입니다' },
          { from: 2 * BEAT, text: <>실제 큐브를 재서 모델의 숫자를 고칩니다.<br />이것을 system identification 이라고 합니다</> },
          { from: 3 * BEAT, text: <>아니면 숫자를 매번 조금씩 바꿔 가며 학습합니다.<br />이것은 domain randomization 입니다</> },
          { from: 4 * BEAT, text: <>실제 값이 그 범위 안에 있으면 실제 로봇도 집습니다.<br />이 차이를 sim-to-real gap 이라고 합니다</> },
          { from: 5 * BEAT, text: <>이렇게 시간을 잘라 계산하는 도구가 physics engine 이고,<br />MuJoCo 가 그중 하나입니다</> },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '시간 분할', beats: SLICE_BEATS, Scene: Slice },
  { title: '얽힌 관절', beats: ARM_BEATS, Scene: Joints },
  { title: '접촉과 마찰', beats: TOUCH_BEATS, Scene: Touch },
  { title: '너무 긴 조각', beats: 4, Scene: Blowup },
  { title: '중력과 모터', beats: 4, Scene: Motor },
  { title: '실제 로봇 적용', beats: GAP_BEATS, Scene: Gap },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function MujocoSimIntro() {
  const frame = useCurrentFrame()
  return (
    <AbsoluteFill style={{ background: ANIM.bg, fontFamily: 'inherit' }}>
      {CHAPTERS.map((ch, i) => {
        if (frame < ch.from || frame >= ch.to) return null
        const opacity = within(frame, ch.from, ch.to)
        return (
          <AbsoluteFill key={ch.title} style={{ opacity }}>
            <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={SVG_STYLE}>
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
  component: MujocoSimIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
