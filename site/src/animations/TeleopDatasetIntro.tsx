import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole Teleop Dataset lesson told without a single number, so that someone meeting it for the first time can
// follow, using one example from start to finish (a robot arm picking a block into a box): a person shows the task with
// a small leader arm that the robot arm copies → every instant of that demonstration is written down as one bundle
// (photo, arm pose, command, time) → the bundles are stored as a table, a video and a description file → why hesitating,
// failed or inconsistent demonstrations spoil what the robot learns (it learns their average) → replaying the stored
// commands misses a block that was moved, so the robot is trained to choose its commands from what it sees. The
// arithmetic lives in the lesson. One beat is one caption; nothing moves that the caption does not talk about. The
// captions use the lessons' voice: polite 합니다체. Only the last chapter names the lesson's term.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

// ---------- a two-link arm that picks a block into a box ----------

type Pt = { x: number; y: number }
type Angles = { s: number; p: number }

const LINK = 80
const GROUND = 270
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const ease = (t: number) => t * t * (3 - 2 * t)

/** shoulder and forearm angles that put the tip at (dx, dy) from the shoulder, elbow up */
function solve(dx: number, dy: number): Angles {
  const d = Math.hypot(dx, dy)
  const th = Math.atan2(dy, dx)
  const al = Math.acos(Math.min(1, d / (2 * LINK)))
  const s = dx >= 0 ? th - al : th + al
  const p = Math.atan2(dy - Math.sin(s) * LINK, dx - Math.cos(s) * LINK)
  return { s, p }
}

const unwrap = (a: number, ref: number) => {
  let v = a
  while (v - ref > Math.PI) v -= 2 * Math.PI
  while (v - ref < -Math.PI) v += 2 * Math.PI
  return v
}

/** the tip positions of one pick-and-place, relative to the shoulder: rest, block, lift, over the box, drop, rise */
const keysFor = (blockDx: number) => [
  { dx: 60, dy: -50 },
  { dx: blockDx, dy: 25 },
  { dx: 70, dy: -60 },
  { dx: -110, dy: -55 },
  { dx: -110, dy: 24 },
  { dx: -100, dy: -40 },
]
const TIMES = [0, 0.2, 0.35, 0.65, 0.8, 1]
const anglesFor = (blockDx: number) =>
  keysFor(blockDx).reduce<Angles[]>((acc, k) => {
    const a = solve(k.dx, k.dy)
    const prev = acc[acc.length - 1]
    acc.push(prev ? { s: unwrap(a.s, prev.s), p: unwrap(a.p, prev.p) } : a)
    return acc
  }, [])

function poseAt(a: Angles[], u: number): Angles {
  let i = 0
  while (i < a.length - 2 && u > TIMES[i + 1]) i++
  const t = ease(clamp01((u - TIMES[i]) / (TIMES[i + 1] - TIMES[i])))
  return { s: a[i].s + (a[i + 1].s - a[i].s) * t, p: a[i].p + (a[i + 1].p - a[i].p) * t }
}

const fk = (base: Pt, s: number, p: number, l = LINK) => {
  const elbow = { x: base.x + Math.cos(s) * l, y: base.y + Math.sin(s) * l }
  return { elbow, tip: { x: elbow.x + Math.cos(p) * l, y: elbow.y + Math.sin(p) * l } }
}

/** where the block is: on the table until picked, in the gripper while carried, then in the box */
function blockAt(base: Pt, a: Angles[], u: number, start: Pt): Pt {
  if (u < TIMES[1]) return start
  const q = poseAt(a, Math.min(u, TIMES[4]))
  const tip = fk(base, q.s, q.p).tip
  return { x: tip.x, y: tip.y + 8 }
}

function Arm({ base, s, p, l = LINK, color, width = 9, post = true, opacity = 1 }: { base: Pt; s: number; p: number; l?: number; color: string; width?: number; post?: boolean; opacity?: number }) {
  const { elbow, tip } = fk(base, s, p, l)
  return (
    <g opacity={opacity}>
      {post && <rect x={base.x - 9} y={base.y} width={18} height={GROUND - base.y} fill={ANIM.border} />}
      <path d={`M ${base.x} ${base.y} L ${elbow.x} ${elbow.y} L ${tip.x} ${tip.y}`} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={base.x} cy={base.y} r={width * 0.7} fill={ANIM.bg} stroke={color} strokeWidth={2} />
      <circle cx={elbow.x} cy={elbow.y} r={width * 0.55} fill={ANIM.bg} stroke={color} strokeWidth={2} />
      <circle cx={tip.x} cy={tip.y} r={width * 0.5} fill={color} />
    </g>
  )
}

const Block = ({ at, opacity = 1 }: { at: Pt; opacity?: number }) => <rect x={at.x - 7} y={at.y - 7} width={14} height={14} rx={2} fill={ANIM.object} opacity={opacity} />

const BoxShape = ({ cx, opacity = 1 }: { cx: number; opacity?: number }) => (
  <path d={`M ${cx - 28} ${GROUND - 26} L ${cx - 28} ${GROUND} L ${cx + 28} ${GROUND} L ${cx + 28} ${GROUND - 26}`} fill="none" stroke={ANIM.muted} strokeWidth={3} strokeLinejoin="round" opacity={opacity} />
)

const Ground = ({ opacity = 1 }: { opacity?: number }) => <line x1={30} y1={GROUND} x2={770} y2={GROUND} stroke={ANIM.border} strokeWidth={2} opacity={opacity} />

// ---------- chapter 1: showing the task ----------

const LEAD = { x: 170, y: 230 }
const FOLLOW = { x: 600, y: 230 }
const ANGLES_1 = anglesFor(110)
const DEMO_BEATS = 6

function Demo({ f }: { f: number }) {
  const u = fade(f, 380, 660)
  const q = poseAt(ANGLES_1, u)
  const block = blockAt(FOLLOW, ANGLES_1, u, { x: FOLLOW.x + 110, y: GROUND - 7 })
  const robot = beat(f, 0, 30)
  const person = beat(f, 1)
  const leader = beat(f, 2)
  const copy = beat(f, 3, 40)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Ground opacity={robot} />
        <g opacity={robot}>
          <BoxShape cx={FOLLOW.x - 110} />
          <Block at={block} />
          <Arm base={FOLLOW} s={q.s} p={q.p} color={ANIM.accent} />
          <text x={FOLLOW.x} y={296} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            로봇 팔
          </text>
        </g>
        <Chip x={LEAD.x - 44} y={64} label="사람" opacity={person} />
        <g opacity={leader}>
          <Arm base={LEAD} s={q.s} p={q.p} color={ANIM.text} width={7} />
          <circle cx={fk(LEAD, q.s, q.p).tip.x} cy={fk(LEAD, q.s, q.p).tip.y} r={15} fill="none" stroke={ANIM.object} strokeWidth={2} />
          <text x={LEAD.x} y={296} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            사람이 움직이는 작은 팔
          </text>
        </g>
        <Arrow d={line(305, 175, 445, 175)} t={copy} color={ANIM.accent} />
        <text x={375} y={160} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={copy}>
          같은 각도로
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇 팔에게 블록을 집어 상자에 넣는 일을 가르치려 합니다' },
          { from: 1 * BEAT, text: '말로 설명하기는 어려우니 사람이 직접 해 보이기로 합니다' },
          { from: 2 * BEAT, text: '사람은 로봇과 똑같이 생긴 작은 팔을 손으로 움직입니다' },
          { from: 3 * BEAT, text: '로봇 팔은 이 작은 팔의 각도를 그대로 따라 합니다' },
          { from: 4 * BEAT, text: '사람이 팔을 움직이는 대로 로봇이 블록을 집어 상자에 옮깁니다' },
          { from: 5 * BEAT, text: '이렇게 사람이 해 보인 것을 시연이라고 합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: one instant of the demonstration ----------

const CARD = { w: 200, h: 214, y: 56, xs: [60, 300, 540] }
const POSES: Angles[] = [
  { s: -1.5, p: -0.6 },
  { s: -1.2, p: 0 },
  { s: -0.9, p: 0.6 },
  { s: -0.6, p: 1.2 },
]
const FRAME_BEATS = 7

function Moments({ f }: { f: number }) {
  const stagger = (i: number, b: number) => fade(f, b * BEAT + i * 14, b * BEAT + 28 + i * 14)
  const axis = fade(f, 4 * BEAT, 4 * BEAT + 50)
  const link = (i: number) => fade(f, 5 * BEAT + i * 36, 5 * BEAT + 36 + i * 36)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {CARD.xs.map((x, i) => (
          <g key={i}>
            <rect x={x} y={CARD.y} width={CARD.w} height={CARD.h} rx={12} fill={ANIM.card} stroke={i === 1 ? ANIM.accent : ANIM.border} strokeWidth={i === 1 ? 1 + beat(f, 4) : 1.5} opacity={stagger(i, 0)} />
            <g opacity={stagger(i, 1)}>
              <text x={x + 14} y={100} fill={ANIM.muted} fontSize={13}>
                사진
              </text>
              <rect x={x + 86} y={70} width={104} height={50} rx={6} fill={ANIM.bg} stroke={ANIM.border} />
              <rect x={x + 160} y={106} width={11} height={11} rx={2} fill={ANIM.object} />
              <line x1={x + 100 + i * 26} y1={74} x2={x + 100 + i * 26} y2={96} stroke={ANIM.text} strokeWidth={3} strokeLinecap="round" />
              <circle cx={x + 100 + i * 26} cy={98} r={4} fill={ANIM.text} />
            </g>
            <g opacity={stagger(i, 2)}>
              <text x={x + 14} y={156} fill={ANIM.muted} fontSize={13}>
                팔 자세
              </text>
              <Arm base={{ x: x + 118, y: 168 }} s={POSES[i].s} p={POSES[i].p} l={22} color={ANIM.text} width={6} post={false} />
            </g>
            <g opacity={stagger(i, 3)}>
              <text x={x + 14} y={206} fill={ANIM.muted} fontSize={13}>
                보낸 명령
              </text>
              <Arm base={{ x: x + 118, y: 220 }} s={POSES[i + 1].s} p={POSES[i + 1].p} l={22} color={ANIM.accent} width={6} post={false} />
            </g>
            <g opacity={axis}>
              <line x1={x + 100} y1={CARD.y + CARD.h} x2={x + 100} y2={290} stroke={ANIM.border} strokeWidth={1.5} />
              <circle cx={x + 100} cy={292} r={4} fill={i === 1 ? ANIM.accent : ANIM.muted} />
            </g>
          </g>
        ))}
        <Arrow d={line(60, 292, 752, 292)} t={axis} color={ANIM.muted} width={1.5} />
        <text x={60} y={284} fill={ANIM.muted} fontSize={13} opacity={axis}>
          시각
        </text>
        {[0, 1].map((i) => (
          <Arrow key={i} d={line(CARD.xs[i] + CARD.w - 2, 205, CARD.xs[i + 1] + 2, 152)} t={link(i)} color={ANIM.accent} width={2} />
        ))}
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '시연하는 동안 아주 짧은 간격으로 같은 일을 되풀이합니다' },
          { from: 1 * BEAT, text: '먼저 카메라로 사진을 한 장 찍습니다' },
          { from: 2 * BEAT, text: '팔이 지금 어떤 자세인지 읽습니다' },
          { from: 3 * BEAT, text: '사람이 팔에 보낸 명령도 함께 적습니다' },
          { from: 4 * BEAT, text: '여기에 찍은 시각까지 붙인 한 묶음이 한 장면입니다' },
          { from: 5 * BEAT, text: '명령을 받은 팔은 조금 뒤에야 그 자세가 됩니다' },
          { from: 6 * BEAT, text: '그래서 명령은 다음 장면의 팔 자세와 닮습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: how the bundles are stored ----------

const STORE_BEATS = 5

function Store({ f }: { f: number }) {
  const strip = beat(f, 0, 40)
  const table = beat(f, 1)
  const video = beat(f, 2)
  const find = fade(f, 3 * BEAT, 3 * BEAT + 40)
  const note = beat(f, 4)
  const playhead = 312 + 170 * find
  const rowY = 152 + 26.8 * 2.5
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {Array.from({ length: 14 }, (_, i) => (
          <g key={i} opacity={fade(f, i * 3, i * 3 + 24) * strip}>
            <rect x={50 + i * 50} y={56} width={42} height={46} rx={6} fill={ANIM.card} stroke={ANIM.border} />
            <line x1={50 + i * 50 + 8} y1={74} x2={50 + i * 50 + 34} y2={74} stroke={ANIM.muted} strokeWidth={2} strokeLinecap="round" />
            <line x1={50 + i * 50 + 8} y1={86} x2={50 + i * 50 + 24} y2={86} stroke={ANIM.muted} strokeWidth={2} strokeLinecap="round" />
          </g>
        ))}
        <g opacity={table}>
          <text x={155} y={140} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            숫자 표
          </text>
          <rect x={60} y={152} width={190} height={134} rx={8} fill={ANIM.card} stroke={ANIM.border} />
          {Array.from({ length: 5 }, (_, r) => (
            <g key={r}>
              {r > 0 && <line x1={60} y1={152 + r * 26.8} x2={250} y2={152 + r * 26.8} stroke={ANIM.border} />}
              <rect x={72} y={152 + r * 26.8 + 9} width={30 + (r % 3) * 8} height={8} rx={3} fill={r === 2 && find > 0 ? ANIM.accent : ANIM.muted} opacity={0.8} />
              <rect x={126} y={152 + r * 26.8 + 9} width={56 - (r % 2) * 14} height={8} rx={3} fill={ANIM.muted} opacity={0.5} />
              <rect x={204} y={152 + r * 26.8 + 9} width={32} height={8} rx={3} fill={ANIM.muted} opacity={0.5} />
            </g>
          ))}
        </g>
        <g opacity={video}>
          <text x={400} y={140} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            영상
          </text>
          <rect x={305} y={152} width={190} height={104} rx={8} fill={ANIM.card} stroke={find > 0 ? ANIM.accent : ANIM.border} strokeWidth={1.5 + find} />
          <rect x={440} y={218} width={12} height={12} rx={2} fill={ANIM.object} />
          <line x1={360} y1={166} x2={360} y2={206} stroke={ANIM.text} strokeWidth={4} strokeLinecap="round" />
          <circle cx={360} cy={210} r={5} fill={ANIM.text} />
          <rect x={312} y={270} width={176} height={8} rx={4} fill={ANIM.border} />
          <circle cx={playhead} cy={274} r={7} fill={find > 0 ? ANIM.accent : ANIM.muted} />
        </g>
        <Arrow d={line(254, rowY, 300, rowY)} t={find} color={ANIM.accent} />
        <g opacity={note}>
          <text x={645} y={140} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            설명 파일
          </text>
          <rect x={550} y={152} width={190} height={134} rx={8} fill={ANIM.card} stroke={ANIM.border} />
          <rect x={566} y={168} width={70} height={9} rx={3} fill={ANIM.accent} />
          {[104, 138, 92, 120, 76].map((w, i) => (
            <rect key={i} x={566} y={192 + i * 18} width={w} height={7} rx={3} fill={ANIM.muted} opacity={0.6} />
          ))}
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '시연 하나는 이런 장면을 처음부터 끝까지 이어 붙인 긴 줄입니다' },
          { from: 1 * BEAT, text: '숫자는 표 한 장에 쌓습니다. 한 줄이 한 장면입니다' },
          { from: 2 * BEAT, text: '사진은 용량이 너무 커서 영상으로 압축해 따로 둡니다' },
          { from: 3 * BEAT, text: '표에 적힌 시각으로 영상에서 그 순간의 사진을 찾습니다' },
          { from: 4 * BEAT, text: '표와 영상이 무엇인지 적은 설명 파일도 함께 둡니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: what spoils a demonstration set ----------

const PANEL = { w: 230, h: 236, y: 55, xs: [30, 285, 540] }
const GOOD_BEATS = 7

function Quality({ f }: { f: number }) {
  const [x1, x2, x3] = PANEL.xs
  const y = PANEL.y
  const p1 = beat(f, 1)
  const avg1 = beat(f, 2, 40)
  const p2 = beat(f, 3)
  const fix2 = fade(f, 4 * BEAT, 4 * BEAT + 50)
  const p3 = beat(f, 5)
  const avg3 = fade(f, 5 * BEAT + 50, 5 * BEAT + 90)
  const done = beat(f, 6, 40)
  const outline = beat(f, 0)
  const fadeBad = 1 - 0.7 * done
  const check = (x: number) => (
    <path d={`M ${x + 190} ${y + 20} l 8 9 l 16 -19`} fill="none" stroke={ANIM.accent} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" opacity={done} />
  )
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {PANEL.xs.map((x, i) => (
          <rect key={i} x={x} y={y} width={PANEL.w} height={PANEL.h} rx={12} fill={ANIM.card} stroke={done > 0 ? ANIM.accent : ANIM.border} strokeWidth={1.5} opacity={[p1, p2, p3][i] > 0 ? 1 : outline * 0.6} />
        ))}

        {/* panel 1: hesitation piles up frames of the same spot */}
        <g opacity={p1}>
          <text x={x1 + 14} y={y + 26} fill={ANIM.muted} fontSize={14}>
            집게가 내려가는 길
          </text>
          <line x1={x1 + 75} y1={y + 50} x2={x1 + 75} y2={y + 150} stroke={ANIM.border} strokeWidth={2} />
          <line x1={x1 + 155} y1={y + 50} x2={x1 + 155} y2={y + 150} stroke={ANIM.border} strokeWidth={2} />
          {[62, 100, 138].map((dy) => (
            <circle key={dy} cx={x1 + 75} cy={y + dy} r={5} fill={ANIM.accent} />
          ))}
          {Array.from({ length: 9 }, (_, i) => (
            <circle key={i} cx={x1 + 155} cy={y + 86 + i * 4.5} r={4.5} fill={ANIM.object} opacity={0.85} />
          ))}
          <Block at={{ x: x1 + 115, y: y + 205 }} />
        </g>
        <g opacity={avg1 * fadeBad}>
          <Arrow d={line(x1 + 115, y + 160, x1 + 115, y + 180)} t={avg1} color={ANIM.text} width={4} />
          <text x={x1 + 115} y={y + 226} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            평균은 거의 멈춤
          </text>
        </g>

        {/* panel 2: failed demonstrations pull the mean away */}
        <g opacity={p2}>
          <text x={x2 + 14} y={y + 26} fill={ANIM.muted} fontSize={14}>
            집게를 닫은 높이
          </text>
          {[70, 90, 110, 130, 150, 170].map((dx, i) => (
            <circle key={dx} cx={x2 + 14 + dx * 0.9} cy={y + 168 - (i % 2) * 6} r={6} fill={ANIM.accent} />
          ))}
          {[85, 145].map((dx) => (
            <circle key={dx} cx={x2 + dx} cy={y + 80} r={6} fill={ANIM.object} opacity={1 - fix2} />
          ))}
          <line x1={x2 + 24} y1={y + 150 + 15 * fix2} x2={x2 + 206} y2={y + 150 + 15 * fix2} stroke={ANIM.text} strokeWidth={2} strokeDasharray="6 5" />
          <text x={x2 + 206} y={y + 142 + 15 * fix2} textAnchor="end" fill={ANIM.text} fontSize={13}>
            평균
          </text>
          <Block at={{ x: x2 + 115, y: y + 205 }} />
        </g>

        {/* panel 3: two ways of grasping average into neither */}
        <g opacity={p3}>
          <text x={x3 + 14} y={y + 26} fill={ANIM.muted} fontSize={14}>
            블록을 집는 방향
          </text>
          <Block at={{ x: x3 + 115, y: y + 150 }} />
          <Arrow d={line(x3 + 115, y + 60, x3 + 115, y + 134)} t={fade(f, 5 * BEAT + 10, 5 * BEAT + 40)} color={ANIM.accent} />
          <Arrow d={line(x3 + 210, y + 150, x3 + 132, y + 150)} t={fade(f, 5 * BEAT + 20, 5 * BEAT + 50)} color={ANIM.accent} />
        </g>
        <g opacity={fadeBad}>
          <Arrow d={line(x3 + 190, y + 72, x3 + 138, y + 126)} t={avg3} color={ANIM.object} />
          <text x={x3 + 115} y={y + 226} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={avg3}>
            평균은 어중간한 동작
          </text>
        </g>
        {check(x1)}
        {check(x2)}
        {check(x3)}
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '시연이 모두 깔끔하지는 않습니다. 로봇은 시연을 평균 내어 배웁니다' },
          { from: 1 * BEAT, text: '중간에 머뭇거리며 멈춘 시연은 같은 장면의 기록이 훨씬 많이 쌓입니다' },
          { from: 2 * BEAT, text: '그래서 평균은 거의 멈추라는 쪽으로 쏠리고, 로봇은 블록 위에서 머뭅니다' },
          { from: 3 * BEAT, text: '실패한 시연도 그냥 두면 정답으로 섞여 들어갑니다' },
          { from: 4 * BEAT, text: '그래서 실패한 시연은 그 자리에서 지우고 다시 찍습니다' },
          { from: 5 * BEAT, text: '집는 방식이 시연마다 다르면 평균은 어느 쪽도 아닌 어중간한 동작이 됩니다' },
          { from: 6 * BEAT, text: '그래서 시연은 같은 방식으로 망설임 없이 모읍니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: replay versus learning ----------

const BASE5 = { x: 520, y: 230 }
const OLD_DX = 100
const NEW_DX = 140
const ANGLES_OLD = anglesFor(OLD_DX)
const ANGLES_NEW = anglesFor(NEW_DX)
const REST: Angles = ANGLES_OLD[0]
const ROBOT_BEATS = 6

const lerpAngles = (a: Angles, b: Angles, t: number): Angles => ({ s: a.s + (b.s - a.s) * t, p: a.p + (b.p - a.p) * t })

function Robot({ f }: { f: number }) {
  // the arm: replay at the recorded spot, back to rest, a miss at the recorded spot, then the learned pick at the new spot
  let q: Angles = REST
  let block1Done = false
  let u = 0
  let uNew = 0
  if (f < 240) {
    u = fade(f, 10, 230)
    q = poseAt(ANGLES_OLD, u)
  } else if (f < 330) {
    q = lerpAngles(ANGLES_OLD[5], REST, ease(fade(f, 250, 320)))
    block1Done = true
    u = 1
  } else if (f < 520) {
    const reach = 0.2 * ease(fade(f, 372, 440)) * (1 - ease(fade(f, 478, 515)))
    q = poseAt(ANGLES_OLD, reach)
    block1Done = true
    u = 1
  } else {
    uNew = fade(f, 525, 705)
    q = poseAt(ANGLES_NEW, uNew)
    block1Done = true
    u = 1
  }
  const oldStart = { x: BASE5.x + OLD_DX, y: GROUND - 7 }
  const newStart = { x: BASE5.x + NEW_DX, y: GROUND - 7 }
  const block1 = blockAt(BASE5, ANGLES_OLD, u, oldStart)
  const block2 = blockAt(BASE5, ANGLES_NEW, uNew, newStart)
  const block1Opacity = block1Done ? 1 - fade(f, 245, 265) : 1
  const moved = beat(f, 2, 30)
  const missMark = fade(f, 440, 452) * (1 - fade(f, 478, 492))
  const tip = fk(BASE5, q.s, q.p).tip
  const saved = beat(f, 0)
  const sendCmd = fade(f, BEAT, BEAT + 40)
  const camera = beat(f, 4)
  const seeing = fade(f, 4 * BEAT + 20, 4 * BEAT + 60)
  const dataset = beat(f, 5)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Ground />
        <BoxShape cx={BASE5.x - 100} />
        {/* the spot where the block was when the demonstration was recorded */}
        <rect x={oldStart.x - 9} y={oldStart.y - 9} width={18} height={18} rx={3} fill="none" stroke={ANIM.muted} strokeWidth={1.5} strokeDasharray="4 3" opacity={moved} />
        <Block at={block1} opacity={block1Opacity} />
        <Block at={block2} opacity={moved} />
        <Arm base={BASE5} s={q.s} p={q.p} color={ANIM.accent} />
        <g opacity={missMark}>
          <path d={`M ${tip.x - 8} ${tip.y - 20} l 16 16 M ${tip.x + 8} ${tip.y - 20} l -16 16`} stroke={ANIM.object} strokeWidth={3} strokeLinecap="round" />
        </g>
        <Chip x={50} y={70} w={150} label={dataset > 0.5 ? '시연 모음' : '저장된 명령'} size={17} lit={Math.max(sendCmd * (1 - camera), dataset)} opacity={saved * (1 - 0.55 * camera * (1 - dataset))} />
        <g opacity={1 - camera}>
          <Arrow d={line(204, 93, 396, 150)} t={sendCmd} color={ANIM.accent} />
        </g>
        <Chip x={50} y={180} w={150} label="카메라 사진" size={17} lit={seeing} opacity={camera} />
        <Arrow d={line(204, 203, 396, 175)} t={seeing} color={ANIM.accent} />
        <text x={125} y={146} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={beat(f, 1) * (1 - camera)}>
          순서대로 보내기만 합니다
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '모은 시연을 그대로 재생해 봅시다. 블록이 처음 자리에 있으면 잘 옮깁니다' },
          { from: 1 * BEAT, text: '재생은 저장된 명령을 순서대로 보내는 일이기 때문입니다' },
          { from: 2 * BEAT, text: '이번에는 블록을 조금 옆으로 옮겨 놓았습니다' },
          { from: 3 * BEAT, text: '재생하는 팔은 사진을 보지 않아서 옛 자리로 가 허공을 집습니다' },
          { from: 4 * BEAT, text: '그래서 지금 보이는 사진을 보고 그때그때 명령을 정하도록 로봇을 학습시킵니다' },
          { from: 5 * BEAT, text: '이렇게 시연을 모은 기록이 teleop dataset 이고, 학습의 재료입니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '시연', beats: DEMO_BEATS, Scene: Demo },
  { title: '한 순간의 기록', beats: FRAME_BEATS, Scene: Moments },
  { title: '저장', beats: STORE_BEATS, Scene: Store },
  { title: '좋은 시연', beats: GOOD_BEATS, Scene: Quality },
  { title: '로봇 적용', beats: ROBOT_BEATS, Scene: Robot },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function TeleopDatasetIntro() {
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
  component: TeleopDatasetIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
