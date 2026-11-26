import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole Inverse Kinematics lesson told without a single number or formula, using one story, "reach for the cup":
// the camera finds the cup but a joint only takes an angle → a two-joint arm and the triangle that gives two poses (or
// none) → arms with more joints, solved by measuring how far the hand is from the cup and turning each joint a little,
// again and again → the pose where one direction is blocked, where the same step asks for a huge turn and a penalty on
// turning tames it → joint ranges, restarting from another pose, spare joints, MoveIt 2's swappable solvers, and only
// then the name "inverse kinematics". Lengths of bars and arrows carry the amounts. One beat is one caption; nothing
// moves that the caption does not talk about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

// ---------- arm geometry: angles in degrees, counter-clockwise from the +x axis, y up ----------

type Pt = [number, number]
const D = Math.PI / 180
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const pose = (a: number[], b: number[], t: number) => a.map((v, i) => mix(v, b[i], t))

/** base, elbow, … hand, for joint angles that each turn relative to the link before */
const chain = (base: Pt, angles: number[], s: number): Pt[] => {
  const pts: Pt[] = [base]
  let a = 0
  for (const ang of angles) {
    a += ang
    const [x, y] = pts[pts.length - 1]
    pts.push([x + s * Math.cos(a * D), y - s * Math.sin(a * D)])
  }
  return pts
}

/** the shorter arc around `c` from direction `a1` to direction `a2` */
const arcPath = (c: Pt, r: number, a1: number, a2: number) => {
  const d = (((a2 - a1) % 360) + 360) % 360
  const sweep = d <= 180 ? 0 : 1
  return `M ${c[0] + r * Math.cos(a1 * D)} ${c[1] - r * Math.sin(a1 * D)} A ${r} ${r} 0 0 ${sweep} ${c[0] + r * Math.cos(a2 * D)} ${c[1] - r * Math.sin(a2 * D)}`
}
const dirAngle = (from: Pt, to: Pt) => Math.atan2(-(to[1] - from[1]), to[0] - from[0]) / D

function Arm({ pts, color = ANIM.text, opacity = 1, width = 7, dash }: { pts: Pt[]; color?: string; opacity?: number; width?: number; dash?: string }) {
  const tip = pts[pts.length - 1]
  return (
    <g opacity={opacity}>
      <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash} />
      {pts.slice(0, -1).map((p, i) => (
        <circle key={i} cx={p[0]} cy={p[1]} r={width * 0.8} fill={ANIM.card} stroke={color} strokeWidth={2} />
      ))}
      <circle cx={tip[0]} cy={tip[1]} r={5} fill={ANIM.accent} />
    </g>
  )
}

function Cup({ at, lit = 0, opacity = 1 }: { at: Pt; lit?: number; opacity?: number }) {
  return (
    <g opacity={opacity}>
      {lit > 0 && <circle cx={at[0]} cy={at[1]} r={19} fill="none" stroke={ANIM.accent} strokeWidth={1.5 + lit} opacity={lit} />}
      <rect x={at[0] - 9} y={at[1] - 11} width={18} height={22} rx={3} fill={ANIM.object} />
    </g>
  )
}

// ---------- chapter 1: the goal and the joints ----------

const B1: Pt = [400, 285]
const S1 = 90
const REST1 = [15, 100]
const POSE_DOWN = [30, 60] // elbow below the base-to-cup line
const POSE_UP = [90, -60] // elbow above it
const CUP1 = chain(B1, POSE_DOWN, S1)[2]
const GOAL_BEATS = 6

function Goal({ f }: { f: number }) {
  const cup = beat(f, 0, 30)
  const dials = beat(f, 1)
  const fwd = beat(f, 2, 50) * (1 - beat(f, 3, 30))
  const back = fade(f, 3 * BEAT + 20, 3 * BEAT + 70)
  const answers = beat(f, 4, 30)
  const reach = beat(f, 5, 30)
  const toDown = fade(f, 2 * BEAT + 10, 2 * BEAT + 80)
  const toRest = fade(f, 3 * BEAT + 10, 3 * BEAT + 70)
  const first = 1 - answers
  const angles = pose(REST1, POSE_DOWN, toDown * (1 - toRest))
  const arm = chain(B1, angles, S1)
  const down = chain(B1, POSE_DOWN, S1)
  const up = chain(B1, POSE_UP, S1)
  const reachR = 2 * S1
  const edge = chain(B1, [40, 0], S1)[2]
  const far = chain(B1, [40], 2.6 * S1)[1]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {/* beats 0..3: the arm in its resting pose and the cup it should reach */}
        <g opacity={first}>
          <Arm pts={arm} opacity={cup} />
          <Cup at={CUP1} opacity={cup} lit={fwd * toDown} />
          <text x={CUP1[0] + 20} y={CUP1[1] - 8} fill={ANIM.muted} fontSize={14} opacity={cup}>
            컵
          </text>
        </g>
        {/* beat 1: the two joint angles */}
        <g opacity={dials * first}>
          <path d={arcPath(B1, 34, 0, angles[0])} fill="none" stroke={ANIM.accent} strokeWidth={2.5} />
          <line x1={B1[0]} y1={B1[1]} x2={B1[0] + 60} y2={B1[1]} stroke={ANIM.border} strokeDasharray="4 4" />
          <path d={arcPath(arm[1], 30, angles[0], angles[0] + angles[1])} fill="none" stroke={ANIM.accent} strokeWidth={2.5} />
          <text x={B1[0] + 40} y={B1[1] + 22} fill={ANIM.accent} fontSize={14}>
            관절 1 의 각도
          </text>
          <text x={arm[1][0] + 36} y={arm[1][1] + 30} fill={ANIM.accent} fontSize={14}>
            관절 2 의 각도
          </text>
        </g>
        {/* beats 2..3: angles to hand, then the question the other way */}
        <g opacity={dials * first}>
          <Chip x={70} y={72} w={110} label="각도" lit={back} />
          <Chip x={620} y={72} w={120} label="손끝 위치" opacity={beat(f, 2)} lit={fwd} />
        </g>
        <Arrow d={arc(184, 95, 616, 95, -34)} t={fwd * toDown * first} color={ANIM.accent} />
        <Arrow d={arc(616, 105, 184, 105, 40)} t={back * first} color={ANIM.accent} />
        <text x={400} y={150} textAnchor="middle" fill={ANIM.accent} fontSize={18} opacity={back * first}>
          ?
        </text>
        {/* beat 4: both poses reach the cup */}
        <g opacity={answers * (1 - reach)}>
          <Arm pts={down} color={ANIM.text} width={6} />
          <Arm pts={up} color={ANIM.accent} width={6} />
          <Cup at={CUP1} lit={answers} />
          <text x={down[1][0] + 16} y={down[1][1] + 24} fill={ANIM.text} fontSize={14}>
            답 1
          </text>
          <text x={up[1][0] - 52} y={up[1][1] - 8} fill={ANIM.accent} fontSize={14}>
            답 2
          </text>
        </g>
        {/* beat 5: the reach circle, one answer at its edge, none beyond it */}
        <g opacity={reach}>
          <path d={`M ${B1[0] - reachR} ${B1[1]} A ${reachR} ${reachR} 0 0 1 ${B1[0] + reachR} ${B1[1]}`} fill="none" stroke={ANIM.border} strokeWidth={2} strokeDasharray="6 6" />
          <Arm pts={chain(B1, [40, 0], S1)} width={6} />
          <Cup at={edge} lit={reach} />
          <Cup at={far} />
          <text x={edge[0] + 24} y={edge[1] + 24} fill={ANIM.text} fontSize={14}>
            답 하나
          </text>
          <text x={far[0] + 20} y={far[1] + 5} fill={ANIM.object} fontSize={14}>
            답 없음
          </text>
          <text x={B1[0] - reachR + 8} y={B1[1] - 12} fill={ANIM.muted} fontSize={13}>
            팔이 닿는 범위
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '카메라가 컵이 놓인 곳을 찾았습니다' },
          { from: 1 * BEAT, text: '그런데 팔의 관절에는 위치가 아니라 각도만 줄 수 있습니다' },
          { from: 2 * BEAT, text: '각도를 알면 손끝이 어디에 오는지는 계산할 수 있지요' },
          { from: 3 * BEAT, text: '이번에는 거꾸로입니다. 손끝이 컵에 닿으려면 각도가 몇이어야 할까요?' },
          { from: 4 * BEAT, text: '답은 하나가 아닙니다. 팔꿈치를 아래로 꺾어도, 위로 꺾어도 닿습니다' },
          { from: 5 * BEAT, text: '팔을 쭉 펴야 닿는 곳은 답이 하나이고, 너무 먼 곳은 답이 없습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: two joints and a triangle ----------

const B2: Pt = [330, 290]
const S2 = 90
const TRI_BEATS = 5

function Triangle({ f }: { f: number }) {
  const tri = beat(f, 0, 40)
  const sides = beat(f, 1, 40)
  const upIn = beat(f, 2, 40)
  const both = beat(f, 3, 30)
  const none = beat(f, 4, 30)
  const first = 1 - none
  const down = chain(B2, POSE_DOWN, S2)
  const up = chain(B2, POSE_UP, S2)
  const cup = down[2]
  const elbow = down[1]
  const reachR = 2 * S2
  const far: Pt = chain(B2, [35], 2.4 * S2)[1]
  const tip: Pt = chain(B2, [35, 0], S2)[2]
  const bars = [
    { label: '팔 1', len: S2, y: 96 },
    { label: '팔 2', len: S2, y: 138 },
    { label: '컵까지', len: Math.hypot(cup[0] - B2[0], cup[1] - B2[1]), y: 180 },
  ]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={first}>
          <polygon points={`${B2[0]},${B2[1]} ${elbow[0]},${elbow[1]} ${cup[0]},${cup[1]}`} fill={ANIM.accent} opacity={0.14 * tri} />
          <line x1={B2[0]} y1={B2[1]} x2={cup[0]} y2={cup[1]} stroke={ANIM.accent} strokeWidth={2} strokeDasharray="6 5" opacity={tri} />
          <Arm pts={down} width={6} opacity={tri} />
          <Cup at={cup} lit={both} opacity={tri} />
          <path d={arcPath(elbow, 24, dirAngle(elbow, B2), dirAngle(elbow, cup))} fill="none" stroke={ANIM.accent} strokeWidth={2.5} opacity={sides} />
          <text x={elbow[0] + 30} y={elbow[1] + 4} fill={ANIM.accent} fontSize={14} opacity={sides}>
            접힌 정도
          </text>
          <g opacity={sides}>
            {bars.map((b) => (
              <g key={b.label}>
                <text x={50} y={b.y - 8} fill={ANIM.muted} fontSize={13}>
                  {b.label}
                </text>
                <rect x={50} y={b.y} width={b.len * sides} height={10} rx={4} fill={b.label === '컵까지' ? ANIM.accent : ANIM.muted} />
              </g>
            ))}
          </g>
          <Arm pts={up} color={ANIM.accent} width={6} opacity={upIn} dash="2 9" />
          <g opacity={both}>
            <Arm pts={up} color={ANIM.accent} width={6} />
            <Chip x={580} y={110} w={170} h={40} size={15} label="팔꿈치를 아래로" />
            <Chip x={580} y={170} w={170} h={40} size={15} label="팔꿈치를 위로" lit={1} />
          </g>
        </g>
        {/* beat 4: a cup beyond the reach, no triangle */}
        <g opacity={none}>
          <path d={`M ${B2[0] - reachR} ${B2[1]} A ${reachR} ${reachR} 0 0 1 ${B2[0] + reachR} ${B2[1]}`} fill="none" stroke={ANIM.border} strokeWidth={2} strokeDasharray="6 6" />
          <Arm pts={chain(B2, [35, 0], S2)} width={6} />
          <line x1={tip[0]} y1={tip[1]} x2={far[0]} y2={far[1]} stroke={ANIM.object} strokeWidth={2} strokeDasharray="4 5" />
          <Cup at={far} />
          <text x={far[0] + 24} y={far[1] + 5} fill={ANIM.object} fontSize={14}>
            답 없음
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '관절이 둘인 팔부터 봅시다. 어깨, 팔꿈치, 컵을 이으면 삼각형이 생깁니다' },
          { from: 1 * BEAT, text: '두 변은 팔 길이이고 한 변은 컵까지의 거리라서 팔꿈치 각도가 정해집니다' },
          { from: 2 * BEAT, text: '팔꿈치를 위로 꺾어도 삼각형은 같은 모양입니다' },
          { from: 3 * BEAT, text: '그래서 닿는 자세가 둘 나오는데, 둘 다 맞는 답입니다' },
          { from: 4 * BEAT, text: '컵이 두 팔 길이의 합보다 멀면 삼각형이 만들어지지 않아 답이 없습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: fixing the pose a little at a time ----------

const B3: Pt = [320, 285]
const S3 = 95
const START = [0, 90]
const STEPS = [START, [28.65, 90], [33.04, 76.56], [33.8, 75.53]]
const ELBOW_UP_START = [90, -90]
const ELBOW_UP_END = [109.33, -75.52]
const CUP3: Pt = [B3[0] + 0.5 * S3, B3[1] - 1.5 * S3]
const LEFT_BY_STEP = [160, 40, 3, 0] // how far the hand still is, as bar lengths (0.707, 0.176, 0.013, 0.00009 scaled)
const FIX_BEATS = 7

function Fix({ f }: { f: number }) {
  const manyIn = 1 - beat(f, 1, 30)
  const arm2In = beat(f, 1, 30)
  const gap = arm2In * (1 - beat(f, 2, 20))
  const dirs = beat(f, 2, 40)
  const amounts = beat(f, 3, 40) * (1 - beat(f, 4, 20))
  const step1 = fade(f, 4 * BEAT + 10, 4 * BEAT + 70)
  const more = beat(f, 5, 40)
  const second = beat(f, 6, 30)
  const turnB = fade(f, 6 * BEAT + 20, 6 * BEAT + 100)
  const tipAt = (a: number[]) => chain(B3, a, S3)[2]
  const start = tipAt(START)
  const d1: Pt = [-0.707, -0.707]
  const d2: Pt = [-1, 0]
  const armA = f < 4 * BEAT ? START : f < 5 * BEAT ? pose(START, STEPS[1], step1) : STEPS[3]
  const armNow = chain(B3, armA, S3)
  const gap1 = tipAt(STEPS[1])
  const manyArm = chain([400, 285], [60, -30, 60], 70)
  const bars = [0, 1, 2, 3]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {/* beat 0: an arm with more joints */}
        <g opacity={manyIn * beat(f, 0, 30)}>
          <Arm pts={manyArm} width={6} />
          <text x={manyArm[0][0] + 100} y={manyArm[0][1] - 40} fill={ANIM.muted} fontSize={14}>
            관절이 여러 개
          </text>
          <text x={manyArm[3][0] + 24} y={manyArm[3][1] + 4} fill={ANIM.accent} fontSize={18}>
            ?
          </text>
        </g>
        {/* beats 1..: the two-joint arm that measures, turns, and repeats */}
        <g opacity={arm2In}>
          {f >= 5 * BEAT && f < 6 * BEAT && (
            <>
              <Arm pts={chain(B3, STEPS[0], S3)} width={5} opacity={0.22 * more} />
              <Arm pts={chain(B3, STEPS[1], S3)} width={5} opacity={0.22 * more} />
              <Arm pts={chain(B3, STEPS[2], S3)} width={5} opacity={0.22 * more} />
            </>
          )}
          {f < 6 * BEAT && <Arm pts={armNow} width={6} />}
          {f >= 6 * BEAT && (
            <>
              <Arm pts={chain(B3, STEPS[3], S3)} width={6} />
              <Arm pts={chain(B3, pose(ELBOW_UP_START, ELBOW_UP_END, turnB), S3)} color={ANIM.accent} width={6} opacity={second} />
            </>
          )}
          <Cup at={CUP3} lit={f >= 5 * BEAT ? more : 0} />
        </g>
        {/* beat 1: how far the hand is from the cup */}
        <Arrow d={line(start[0] - 6, start[1] - 6, CUP3[0] + 8, CUP3[1] + 10)} t={fade(f, BEAT + 30, BEAT + 80) * gap} color={ANIM.accent} />
        <text x={start[0] + 20} y={start[1] - 30} fill={ANIM.accent} fontSize={14} opacity={gap}>
          모자란 만큼
        </text>
        {/* beat 2: where each joint would send the hand */}
        <g opacity={dirs * (1 - beat(f, 4, 20))}>
          <Arrow d={line(start[0], start[1], start[0] + d1[0] * 60, start[1] + d1[1] * 60)} t={dirs} color={ANIM.accent} width={3} />
          <Arrow d={line(start[0], start[1] + 8, start[0] + d2[0] * 60, start[1] + 8)} t={dirs} color={ANIM.text} width={3} />
          <text x={start[0] + 14} y={start[1] - 36} fill={ANIM.accent} fontSize={13}>
            관절 1 을 돌리면
          </text>
          <text x={start[0] - 120} y={start[1] + 30} fill={ANIM.text} fontSize={13}>
            관절 2 를 돌리면
          </text>
        </g>
        {/* beat 3: how much to turn each joint */}
        <g opacity={amounts}>
          <text x={560} y={86} fill={ANIM.muted} fontSize={13}>
            돌릴 양
          </text>
          {[
            { label: '관절 1', len: 190, y: 100 },
            { label: '관절 2', len: 0, y: 150 },
          ].map((b) => (
            <g key={b.label}>
              <text x={560} y={b.y + 8} fill={ANIM.text} fontSize={14}>
                {b.label}
              </text>
              <rect x={630} y={b.y - 4} width={120} height={12} rx={5} fill={ANIM.border} />
              <rect x={630} y={b.y - 4} width={Math.min(120, b.len * 0.8) * amounts} height={12} rx={5} fill={ANIM.accent} />
            </g>
          ))}
        </g>
        {/* beat 4: the gap that is left after one step */}
        <Arrow d={line(gap1[0] - 4, gap1[1] - 4, CUP3[0] + 8, CUP3[1] + 10)} t={fade(f, 4 * BEAT + 60, 4 * BEAT + 100) * (1 - beat(f, 5, 20))} color={ANIM.accent} />
        {/* beats 4..5: the gap, step after step */}
        <g opacity={beat(f, 4, 30) * (1 - beat(f, 6, 20))}>
          <text x={540} y={92} fill={ANIM.muted} fontSize={13}>
            남은 거리
          </text>
          {bars.map((i) => {
            const shown = i < 2 ? beat(f, 4, 40) : more
            return (
              <g key={i} opacity={shown}>
                <rect x={540 + i * 55} y={270 - LEFT_BY_STEP[i] * shown} width={34} height={LEFT_BY_STEP[i] * shown} rx={3} fill={ANIM.accent} />
                <rect x={540 + i * 55} y={270} width={34} height={2} fill={ANIM.border} />
              </g>
            )
          })}
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '관절이 여러 개인 팔은 삼각형 하나로 풀 수 없습니다' },
          { from: 1 * BEAT, text: '대신 지금 자세에서 출발해, 손끝이 컵까지 얼마나 모자란지 잽니다' },
          { from: 2 * BEAT, text: '관절을 하나씩 조금 돌리면 손끝이 어느 쪽으로 가는지는 압니다' },
          { from: 3 * BEAT, text: '그 방향들을 섞어 모자란 만큼 가려면, 각 관절을 얼마나 돌릴지 정합니다' },
          { from: 4 * BEAT, text: '그대로 돌리면 모자란 거리가 크게 줄어듭니다. 아직 조금 남았지요' },
          { from: 5 * BEAT, text: '남은 거리로 같은 일을 되풀이하면 곧 컵에 닿습니다' },
          { from: 6 * BEAT, text: '시작 자세가 다르면 도착하는 답도 다릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: where this goes wrong, and the penalty ----------

const B4: Pt = [300, 285]
const S4 = 110
const NEAR_STRAIGHT = [0, 6]
const SAFE = [23.8, -47.7]
const SAFE_CUP = chain(B4, SAFE, S4)[2]
const BLOCK_BEATS = 7

function Block({ f }: { f: number }) {
  const straight = beat(f, 0, 30)
  const blocked = beat(f, 1, 40)
  const huge = beat(f, 2, 50)
  const wild = beat(f, 3, 40)
  const penalty = beat(f, 4, 40)
  const safe = beat(f, 5, 40)
  const beyond = beat(f, 6, 30)
  const turnSafe = fade(f, 5 * BEAT + 10, 5 * BEAT + 90)
  const tip0 = chain(B4, [0, 0], S4)[2]
  const near = chain(B4, NEAR_STRAIGHT, S4)
  const wildArm = chain(B4, [60, 170], S4)
  const safeArm = chain(B4, pose(NEAR_STRAIGHT, SAFE, turnSafe), S4)
  const reachR = 2 * S4
  const edge = chain(B4, [25, 0], S4)[2]
  const far = chain(B4, [25], 2.5 * S4)[1]
  const showArmB = f >= 5 * BEAT && f < 6 * BEAT
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {/* beats 0..1: the straight arm and the direction it cannot move in */}
        <g opacity={straight * (1 - beat(f, 2, 20))}>
          <Arm pts={chain(B4, [0, 0], S4)} width={7} />
          <Arrow d={line(tip0[0] + 8, tip0[1] - 6, tip0[0] + 8, tip0[1] - 80)} t={fade(f, 20, 60)} color={ANIM.accent} width={3} />
          <Arrow d={line(tip0[0] - 8, tip0[1] - 6, tip0[0] - 8, tip0[1] - 44)} t={fade(f, 36, 76)} color={ANIM.text} width={3} />
          <Arrow d={line(tip0[0] + 30, tip0[1] + 4, tip0[0] + 180, tip0[1] + 4)} t={blocked} color={ANIM.border} width={3} head={false} />
          <g opacity={blocked} stroke={ANIM.object} strokeWidth={4} strokeLinecap="round">
            <line x1={tip0[0] + 196} y1={tip0[1] - 12} x2={tip0[0] + 220} y2={tip0[1] + 12} />
            <line x1={tip0[0] + 196} y1={tip0[1] + 12} x2={tip0[0] + 220} y2={tip0[1] - 12} />
          </g>
        </g>
        {/* beats 2..3: a tiny pull on the hand asks for a huge turn */}
        <g opacity={huge * (1 - beat(f, 4, 20))}>
          <Arm pts={near} width={7} opacity={wild < 0.5 ? 1 : 0.3} />
          <Cup at={[B4[0] + 205, B4[1]]} />
          <text x={80} y={96} fill={ANIM.muted} fontSize={14}>
            손끝이 움직일 거리
          </text>
          <rect x={250} y={86} width={10 * huge} height={10} rx={4} fill={ANIM.accent} />
          <text x={80} y={140} fill={ANIM.muted} fontSize={14}>
            관절이 돌 양
          </text>
          <rect x={250} y={130} width={460 * huge} height={10} rx={4} fill={ANIM.object} />
          <path d={`M ${714} ${126} l 14 9 l -14 9`} fill="none" stroke={ANIM.object} strokeWidth={3} strokeLinecap="round" opacity={huge} />
          <g opacity={wild}>
            <Arm pts={wildArm} color={ANIM.object} width={6} dash="2 9" />
            <text x={wildArm[1][0] + 14} y={wildArm[1][1] - 6} fill={ANIM.object} fontSize={14}>
              엉뚱한 자세
            </text>
          </g>
        </g>
        {/* beat 4: the penalty on turning */}
        <g opacity={penalty * (1 - beat(f, 5, 20))}>
          <text x={150} y={86} fill={ANIM.accent} fontSize={14}>
            ■ 손끝의 오차
          </text>
          <text x={300} y={86} fill={ANIM.object} fontSize={14}>
            ■ 관절을 돌린 양(벌점)
          </text>
          {[
            { label: '크게 돌림', err: 4, turn: 440, y: 120, lit: 0 },
            { label: '알맞게 돌림', err: 60, turn: 80, y: 190, lit: 1 },
          ].map((r) => (
            <g key={r.label}>
              <text x={150} y={r.y - 8} fill={r.lit ? ANIM.text : ANIM.muted} fontSize={14}>
                {r.label}
              </text>
              <rect x={150} y={r.y} width={r.err * penalty} height={26} rx={4} fill={ANIM.accent} />
              <rect x={150 + r.err * penalty} y={r.y} width={r.turn * penalty} height={26} rx={4} fill={ANIM.object} />
              {r.lit > 0 && <rect x={146} y={r.y - 4} width={(r.err + r.turn) * penalty + 8} height={34} rx={7} fill="none" stroke={ANIM.accent} strokeWidth={2} />}
            </g>
          ))}
        </g>
        {/* beat 5: the penalised step lands safely */}
        <g opacity={safe * (showArmB ? 1 : 0)}>
          <Arm pts={safeArm} width={7} />
          <Cup at={SAFE_CUP} lit={turnSafe} />
        </g>
        {/* beat 6: the cup is out of reach, the arm straightens and stops */}
        <g opacity={beyond}>
          <path d={`M ${B4[0] - reachR} ${B4[1]} A ${reachR} ${reachR} 0 0 1 ${B4[0] + reachR} ${B4[1]}`} fill="none" stroke={ANIM.border} strokeWidth={2} strokeDasharray="6 6" />
          <Arm pts={chain(B4, [25, 0], S4)} width={7} />
          <line x1={edge[0]} y1={edge[1]} x2={far[0]} y2={far[1]} stroke={ANIM.object} strokeWidth={2} strokeDasharray="4 5" />
          <Cup at={far} />
          <text x={far[0] + 22} y={far[1] + 5} fill={ANIM.object} fontSize={14}>
            닿지 않는 컵
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '팔을 쭉 편 자세입니다. 어느 관절을 돌려도 손끝은 위나 아래로만 움직입니다' },
          { from: 1 * BEAT, text: '앞뒤로는 손끝을 움직일 수 없는 방향이 생겼습니다' },
          { from: 2 * BEAT, text: '이 자세 근처에서 손끝을 조금 당기려 합니다' },
          { from: 2 * BEAT + 60, text: '그러면 관절을 아주 크게 돌리라는 답이 나옵니다' },
          { from: 3 * BEAT, text: '그대로 따르면 팔이 크게 휘돌아 엉뚱한 자세가 됩니다' },
          { from: 4 * BEAT, text: '관절을 많이 돌리면 벌점을 매깁니다' },
          { from: 4 * BEAT + 60, text: '오차와 벌점의 합이 작은 쪽을 고릅니다' },
          { from: 5 * BEAT, text: '그러면 관절은 알맞게만 돌아서, 팔이 안전하게 컵에 닿습니다' },
          { from: 6 * BEAT, text: '닿지 않는 컵을 쫓아도 팔을 쭉 펴고 멈춥니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: on a real robot ----------

const B5: Pt = [330, 265]
const S5 = 95
const CUP5: Pt = [B5[0] + 0.5 * S5, B5[1] - 1.5 * S5]
const OUT_OF_RANGE = [109.33, -75.52]
const CLIPPED = [90, -75.52]
const REAL_BEATS = 6

function Real({ f }: { f: number }) {
  const range = beat(f, 0, 30)
  const wrong = fade(f, 50, 90)
  const clipped = beat(f, 1, 30)
  const restart = beat(f, 2, 30)
  const spare = beat(f, 3, 30)
  const moveit = beat(f, 4, 30)
  const naming = beat(f, 5, 30)
  const turn = fade(f, 2 * BEAT + 30, 2 * BEAT + 100)
  const first = (1 - beat(f, 3, 20)) * range
  const three = [
    { a: [30, 30, 30], color: ANIM.text },
    { a: [60, -30, 60], color: ANIM.accent },
    { a: [90, -60, 30], color: ANIM.muted },
  ]
  const B3C: Pt = [400, 285]
  const tipEnd = chain(B3C, [30, 30, 30], 75)[3]
  const plugins = ['KDL', 'TRAC-IK', 'pick_ik', 'IKFast']
  const pipeline = ['컵의 위치', 'IK', '관절 각도', '팔의 움직임']
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {/* beats 0..2: the joint range, the cut-off answer, the restart */}
        <g opacity={first * (1 - beat(f, 3, 20))}>
          <path d={`M ${B5[0]} ${B5[1]} L ${B5[0]} ${B5[1] - 46} A 46 46 0 0 1 ${B5[0]} ${B5[1] + 46} Z`} fill={ANIM.accent} opacity={0.2 * range} />
          <text x={B5[0] + 52} y={B5[1] + 24} fill={ANIM.accent} fontSize={14} opacity={range}>
            돌 수 있는 범위
          </text>
          <Cup at={CUP5} lit={restart * turn} />
          <g opacity={wrong * (1 - clipped)}>
            <Arm pts={chain(B5, OUT_OF_RANGE, S5)} color={ANIM.object} width={6} dash="2 9" />
            <text x={B5[0] - 160} y={B5[1] - 118} fill={ANIM.object} fontSize={14}>
              범위 밖의 답
            </text>
          </g>
          <g opacity={clipped * (1 - restart)}>
            <Arm pts={chain(B5, CLIPPED, S5)} width={6} />
            <text x={chain(B5, CLIPPED, S5)[2][0] + 18} y={chain(B5, CLIPPED, S5)[2][1] + 4} fill={ANIM.muted} fontSize={14}>
              목표 앞에서 멈춤
            </text>
          </g>
          <g opacity={restart}>
            <Arm pts={chain(B5, pose(START, [33.8, 75.53], turn), S5)} color={ANIM.accent} width={6} />
          </g>
        </g>
        {/* beat 3: spare joints */}
        <g opacity={spare * (1 - beat(f, 4, 20))}>
          {three.map((t) => (
            <Arm key={t.color} pts={chain(B3C, t.a, 75)} color={t.color} width={5} />
          ))}
          <Cup at={tipEnd} lit={spare} />
        </g>
        {/* beat 4: the solvers MoveIt 2 can swap in */}
        <g opacity={moveit * (1 - beat(f, 5, 20))}>
          <Chip x={330} y={72} w={140} label="MoveIt 2" lit={1} />
          {plugins.map((p, i) => (
            <g key={p}>
              <Chip x={70 + i * 170} y={200} w={140} label={p} size={17} />
              <Arrow d={line(400, 122, 140 + i * 170, 196)} t={moveit} color={ANIM.muted} width={1.5} />
            </g>
          ))}
        </g>
        {/* beat 5: the whole path from cup to motion, with its name */}
        <g opacity={naming}>
          {pipeline.map((p, i) => (
            <g key={p}>
              <Chip x={40 + i * 190} y={140} w={150} label={p} size={17} lit={i === 1 ? 1 : 0} />
              {i < 3 && <Arrow d={line(194 + i * 190, 163, 226 + i * 190, 163)} t={naming} color={ANIM.accent} width={2} />}
            </g>
          ))}
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '실제 관절은 돌 수 있는 범위가 있어서 범위 밖의 답은 쓸 수 없습니다' },
          { from: 1 * BEAT, text: '범위에 맞춰 잘라 쓰면 목표에 닿지 못한 채 멈추기도 합니다' },
          { from: 2 * BEAT, text: '그럴 때는 다른 시작 자세에서 다시 풀어 범위 안의 답을 찾습니다' },
          { from: 3 * BEAT, text: '관절이 많은 팔은 닿는 자세가 끝없이 많아서 장애물도 피할 수 있습니다' },
          { from: 4 * BEAT, text: 'ROS 2 의 MoveIt 2 에서는 이 계산을 하는 부품을 바꿔 끼울 수 있습니다' },
          { from: 5 * BEAT, text: '컵 위치에서 관절 각도를 구하는 계산이 inverse kinematics(IK)입니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '목표와 관절', beats: GOAL_BEATS, Scene: Goal },
  { title: '팔이 닿는 자세', beats: TRI_BEATS, Scene: Triangle },
  { title: '반복 보정', beats: FIX_BEATS, Scene: Fix },
  { title: '막히는 자리', beats: BLOCK_BEATS, Scene: Block },
  { title: '로봇 적용', beats: REAL_BEATS, Scene: Real },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function InverseKinematicsIntro() {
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
  component: InverseKinematicsIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
