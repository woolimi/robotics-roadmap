import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole In-Context Imitation Learning lesson told without a single number or formula: teaching a robot one task at
// a time ("put the cup on the plate", then start over for "open the drawer") → feeding the demonstration in as input so
// the robot's weights stay fixed → how the network reads a demonstration (every moment written as dots and lines,
// chained in time, linked to the present scene) → how the next gripper positions are made (scatter, move step by step,
// keep the gripper's shape rigid) → practice tasks made at random in simulation, then a task the robot has never seen.
// One beat is one caption; nothing moves that the caption does not talk about. The captions use the lessons' voice:
// polite 합니다체. The lesson's own names (in-context imitation learning, Instant Policy) appear only in the last chapter.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)
/** 1 while the frame is inside beats [a, b), fading at both edges */
const win = (f: number, a: number, b: number) => within(f, a * BEAT, b * BEAT)

// ---------- drawing helpers local to this animation ----------

/** a cup standing with its bottom centre at (x, y), handle on the right */
function Cup({ x, y, w = 34, h = 38, color = ANIM.object, o = 1 }: { x: number; y: number; w?: number; h?: number; color?: string; o?: number }) {
  return (
    <g opacity={o}>
      <rect x={x - w / 2} y={y - h} width={w} height={h} rx={5} fill={color} />
      <path d={`M ${x + w / 2} ${y - h * 0.75} q 16 ${h * 0.2} 0 ${h * 0.45}`} fill="none" stroke={color} strokeWidth={4} strokeLinecap="round" />
    </g>
  )
}

/** a flat plate with its top at y */
function Plate({ x, y, w = 90, o = 1 }: { x: number; y: number; w?: number; o?: number }) {
  return <rect x={x - w / 2} y={y} width={w} height={8} rx={4} fill={ANIM.muted} opacity={o} />
}

function Panel({ x, y, w, h, label, o = 1, lit = 0 }: { x: number; y: number; w: number; h: number; label?: string; o?: number; lit?: number }) {
  return (
    <g opacity={o}>
      <rect x={x} y={y} width={w} height={h} rx={12} fill={ANIM.card} stroke={lit > 0 ? ANIM.accent : ANIM.border} strokeWidth={1.5 + lit} />
      {label && (
        <text x={x + 16} y={y + 26} fill={ANIM.muted} fontSize={14}>
          {label}
        </text>
      )}
    </g>
  )
}

/** a gripper drawn as two fingers and a bar, centred at (x, y) */
function Gripper({ x, y, o = 1, s = 1 }: { x: number; y: number; o?: number; s?: number }) {
  return (
    <g stroke={ANIM.text} strokeWidth={3} strokeLinecap="round" opacity={o} transform={`translate(${x} ${y}) scale(${s}) translate(${-x} ${-y})`}>
      <line x1={x - 7} y1={y - 10} x2={x - 7} y2={y + 10} />
      <line x1={x + 7} y1={y - 10} x2={x + 7} y2={y + 10} />
      <line x1={x - 7} y1={y - 10} x2={x + 7} y2={y - 10} />
    </g>
  )
}

/** a check mark with its corner at (x, y) */
function Check({ x, y, o = 1 }: { x: number; y: number; o?: number }) {
  return <path d={`M ${x - 14} ${y - 6} L ${x} ${y + 8} L ${x + 22} ${y - 18}`} fill="none" stroke={ANIM.accent} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" opacity={o} />
}

// ---------- chapter 1: one task at a time ----------

const PIPE_X = [60, 310, 560]
const PIPE_W = 180
const PIPE_STEPS = ['시연 모으기', '학습', '실행']
const POST_BEATS = 5

function Post({ f }: { f: number }) {
  const rowA = 82
  const rowB = 214
  const pile = beat(f, 1)
  const train = fade(f, 2 * BEAT + 10, 3 * BEAT - 10)
  const done = beat(f, 3)
  const again = beat(f, 4, 40)
  const trainB = fade(f, 4 * BEAT + 40, 5 * BEAT - 10)
  const row = (y: number, name: string, a: number, trainT: number, showAll: boolean) => (
    <g opacity={a}>
      <text x={PIPE_X[0]} y={y - 10} fill={ANIM.accent} fontSize={15}>
        {name}
      </text>
      {[2, 1, 0].map((k) => (
        <rect key={k} x={PIPE_X[0] + k * 5} y={y + k * 5} width={PIPE_W} height={56} rx={10} fill={ANIM.card} stroke={ANIM.border} opacity={showAll ? 1 : k === 0 ? 1 : pile} />
      ))}
      <text x={PIPE_X[0] + PIPE_W / 2} y={y + 34} textAnchor="middle" fill={ANIM.text} fontSize={19} fontWeight={500}>
        {PIPE_STEPS[0]}
      </text>
      <Chip x={PIPE_X[1]} y={y} w={PIPE_W} h={56} label={PIPE_STEPS[1]} lit={trainT > 0 ? 0.5 : 0} opacity={showAll ? 1 : fade(f, 2 * BEAT, 2 * BEAT + 20)} />
      <rect x={PIPE_X[1]} y={y + 64} width={PIPE_W} height={8} rx={4} fill={ANIM.border} opacity={showAll ? 1 : fade(f, 2 * BEAT, 2 * BEAT + 20)} />
      <rect x={PIPE_X[1]} y={y + 64} width={PIPE_W * trainT} height={8} rx={4} fill={ANIM.accent} />
      <Chip x={PIPE_X[2]} y={y} w={PIPE_W} h={56} label={PIPE_STEPS[2]} lit={trainT >= 1 ? 1 : 0} opacity={showAll ? trainT : done} />
      <Arrow d={line(PIPE_X[0] + PIPE_W + 8, y + 28, PIPE_X[1] - 6, y + 28)} t={showAll ? 1 : fade(f, 2 * BEAT, 2 * BEAT + 20)} color={ANIM.muted} width={1.5} />
      <Arrow d={line(PIPE_X[1] + PIPE_W + 6, y + 28, PIPE_X[2] - 6, y + 28)} t={showAll ? trainT : done} color={ANIM.muted} width={1.5} />
    </g>
  )
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {row(rowA, '컵을 접시에 놓기', 1, train, false)}
        {row(rowB, '서랍 열기', again, trainB, true)}
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇에게 "컵을 접시에 놓기" 를 가르친다고 해 봅시다' },
          { from: 1 * BEAT, text: '먼저 사람이 하는 모습을 여러 번 모읍니다. 이것이 시연입니다' },
          { from: 2 * BEAT, text: '그 시연으로 로봇을 오래 학습시킵니다' },
          { from: 3 * BEAT, text: '그러면 이제 컵을 접시에 놓을 수 있습니다' },
          { from: 4 * BEAT, text: '서랍 열기를 시키려면 처음부터 다시 모으고 다시 고쳐야 합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: the demonstration goes in as input ----------

const INPUT_BEATS = 5

function Input({ f }: { f: number }) {
  const seeIn = win(f, 0, 1)
  const redo = fade(f, 50, 100)
  const pipe = Math.max(win(f, 1, 3), win(f, 4, 5))
  const swap = fade(f, 2 * BEAT + 30, 2 * BEAT + 50)
  const locked = beat(f, 2)
  const ask = win(f, 3, 4)
  const sample = [beat(f, 3), fade(f, 3 * BEAT + 30, 3 * BEAT + 54), fade(f, 3 * BEAT + 60, 3 * BEAT + 84)]
  const answer = fade(f, 3 * BEAT + 90, 3 * BEAT + 114)
  const read = beat(f, 4)
  const demoLabel = swap > 0.5 ? '서랍 열기' : '컵을 접시에'
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={seeIn}>
          <Panel x={40} y={64} w={340} h={216} label="사람이 한 번 보여 줌" />
          <Plate x={290} y={240} w={100} />
          <Cup x={110} y={248} w={46} h={54} />
          <Arrow d={arc(134, 186, 280, 224, -70)} t={1} color={ANIM.muted} width={2.5} />
          <Arrow d={line(386, 172, 414, 172)} t={fade(f, 30, 50)} color={ANIM.accent} />
          <Panel x={420} y={64} w={340} h={216} label="이어서 로봇이 함" lit={redo} />
          <Plate x={680} y={240} w={100} />
          <Cup x={500} y={248} w={46} h={54} />
          <Arrow d={arc(524, 186, 670, 224, -70)} t={redo} color={ANIM.accent} width={2.5} />
        </g>
        <g opacity={pipe}>
          <Chip x={60} y={96} w={170} h={56} label={demoLabel} lit={0.5} />
          <text x={145} y={86} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            새 과제의 시연
          </text>
          <Chip x={60} y={196} w={170} h={56} label="지금 장면" />
          <Arrow d={line(236, 124, 308, 150)} t={1} color={ANIM.muted} width={1.5} />
          <Arrow d={line(236, 224, 308, 196)} t={1} color={ANIM.muted} width={1.5} />
          <rect x={312} y={92} width={196} height={164} rx={12} fill={ANIM.card} stroke={locked > 0 ? ANIM.accent : ANIM.border} strokeWidth={1.5} />
          <text x={410} y={160} textAnchor="middle" fill={ANIM.text} fontSize={18} fontWeight={500}>
            {read > 0.5 ? '시연 읽는 법' : '로봇의 머릿속'}
          </text>
          <text x={410} y={188} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={locked * (1 - read)}>
            고치지 않음
          </text>
          <Arrow d={line(514, 174, 590, 174)} t={1} color={ANIM.accent} />
          <Chip x={594} y={146} w={150} h={56} label="로봇의 동작" />
        </g>
        <g opacity={ask}>
          <Chip x={40} y={100} w={220} h={52} label="사과 → apple" size={18} opacity={sample[0]} />
          <Chip x={290} y={100} w={220} h={52} label="고양이 → cat" size={18} opacity={sample[1]} />
          <Chip x={540} y={100} w={220} h={52} label="책상 → ?" size={18} opacity={sample[2]} lit={sample[2]} />
          <Arrow d={line(650, 160, 650, 210)} t={answer} color={ANIM.accent} />
          <Chip x={560} y={214} w={180} h={52} label="desk" size={20} opacity={answer} lit={answer} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '사람은 남이 한 번 하는 것을 보면 바로 따라 합니다' },
          { from: 1 * BEAT, text: '로봇도 시연을 학습 데이터가 아니라 입력으로 넣으면 어떨까요?' },
          { from: 2 * BEAT, text: '새 과제가 생기면 모델은 그대로 두고 시연만 바꿔 끼웁니다' },
          { from: 3 * BEAT, text: '예시 몇 개만 붙여 주면 규칙을 따라 답하는 언어 모델도 같은 방식입니다' },
          { from: 4 * BEAT, text: '그러려면 모델에는 과제가 아니라 "시연 읽는 법" 이 들어 있어야 합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: how a demonstration is read ----------

type Vec = [number, number]

/** one moment drawn as a card: a cup, a gripper, and (with `detail`) the dots on each and the lines between them */
function Snap({
  x,
  y,
  w = 140,
  h = 92,
  cup,
  g,
  detail = 0,
  rel = 0,
  o = 1,
  s = 1,
}: {
  x: number
  y: number
  w?: number
  h?: number
  cup: Vec
  g: Vec
  detail?: number
  rel?: number
  o?: number
  s?: number
}) {
  const cx = x + w * cup[0]
  const cy = y + h * cup[1]
  const gx = cx + g[0] * s
  const gy = cy + g[1] * s
  const objDots: Vec[] = [
    [-9 * s, -10 * s],
    [9 * s, -10 * s],
    [0, 11 * s],
  ]
  const gripDots: Vec[] = [
    [-7 * s, 9 * s],
    [7 * s, 9 * s],
    [0, -10 * s],
  ]
  return (
    <g opacity={o}>
      <rect x={x} y={y} width={w} height={h} rx={10} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
      <Cup x={cx} y={cy + 16 * s} w={28 * s} h={32 * s} o={1 - detail * 0.55} />
      <Gripper x={gx} y={gy} o={1 - detail * 0.7} s={s} />
      {gripDots.map((d, i) => (
        <line key={`e${i}`} x1={gx + d[0]} y1={gy + d[1]} x2={cx + objDots[i][0]} y2={cy + objDots[i][1]} stroke={ANIM.muted} strokeWidth={1.2} opacity={detail * 0.8} />
      ))}
      {objDots.map((d, i) => (
        <circle key={`o${i}`} cx={cx + d[0]} cy={cy + d[1]} r={3.6 * Math.sqrt(s)} fill={ANIM.accent} opacity={detail} />
      ))}
      {gripDots.map((d, i) => (
        <circle key={`g${i}`} cx={gx + d[0]} cy={gy + d[1]} r={3.6 * Math.sqrt(s)} fill={ANIM.text} opacity={detail} />
      ))}
      <line x1={gx} y1={gy} x2={cx} y2={cy} stroke={ANIM.accent} strokeWidth={2} strokeDasharray="5 4" opacity={rel} />
    </g>
  )
}

const DEMO_X = [40, 226, 412, 598]
const DEMO_Y = 60
const DEMO_W = 156
const DEMO_H = 104
const PHASES: { cup: Vec; g: Vec }[] = [
  { cup: [0.5, 0.62], g: [-46, -34] },
  { cup: [0.5, 0.62], g: [-28, -22] },
  { cup: [0.5, 0.62], g: [0, -26] },
  { cup: [0.5, 0.4], g: [0, -26] },
]
const READ_BEATS = 6

function Read({ f }: { f: number }) {
  const top = win(f, 0, 5)
  const detail = beat(f, 1, 40)
  const legend = win(f, 1, 3)
  const chain = beat(f, 2, 50)
  const now = beat(f, 3, 40)
  const weigh = beat(f, 4, 40)
  const same = win(f, 5, 6)
  const share = [0.1, 0.7, 0.15, 0.05]
  const NOW = { x: 322, y: 204 }
  const ry = DEMO_Y + 52 * (1 - now) // the demonstration row sits lower until the present scene joins it
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={top}>
          {DEMO_X.map((x, i) => (
            <Snap key={i} x={x} y={ry} w={DEMO_W} h={DEMO_H} s={1.2} cup={PHASES[i].cup} g={PHASES[i].g} detail={detail} o={fade(f, i * 8, i * 8 + 16)} />
          ))}
          {DEMO_X.slice(0, 3).map((x, i) => (
            <Arrow key={i} d={line(x + DEMO_W + 4, ry + DEMO_H / 2, DEMO_X[i + 1] - 4, ry + DEMO_H / 2)} t={chain} color={ANIM.accent} width={2} />
          ))}
          <g opacity={legend}>
            <circle cx={110} cy={ry + DEMO_H + 34} r={5} fill={ANIM.accent} />
            <text x={122} y={ry + DEMO_H + 39} fill={ANIM.muted} fontSize={14}>
              물체의 점
            </text>
            <circle cx={300} cy={ry + DEMO_H + 34} r={5} fill={ANIM.text} />
            <text x={312} y={ry + DEMO_H + 39} fill={ANIM.muted} fontSize={14}>
              집게의 점
            </text>
            <line x1={470} y1={ry + DEMO_H + 34} x2={500} y2={ry + DEMO_H + 34} stroke={ANIM.muted} strokeWidth={1.5} />
            <text x={510} y={ry + DEMO_H + 39} fill={ANIM.muted} fontSize={14}>
              점 사이의 위치 관계
            </text>
          </g>
          <Snap x={NOW.x} y={NOW.y} w={DEMO_W} h={96} s={1.2} cup={PHASES[1].cup} g={PHASES[1].g} detail={1} o={now} />
          <text x={NOW.x + DEMO_W + 16} y={NOW.y + 54} fill={ANIM.accent} fontSize={15} opacity={now}>
            지금 장면
          </text>
          {DEMO_X.map((x, i) => (
            <Arrow
              key={i}
              d={`M ${x + DEMO_W / 2} ${ry + DEMO_H + 4} Q ${x + DEMO_W / 2} ${NOW.y - 14} ${NOW.x + 50 + i * 18} ${NOW.y - 4}`}
              t={now}
              color={i === 1 && weigh > 0 ? ANIM.accent : ANIM.muted}
              width={1.5 + share[i] * 7 * weigh}
            />
          ))}
        </g>
        <g opacity={same}>
          <text x={90} y={62} fill={ANIM.muted} fontSize={14}>
            시연
          </text>
          <text x={460} y={62} fill={ANIM.muted} fontSize={14}>
            컵이 다른 자리에 놓인 실행
          </text>
          <Snap x={90} y={72} w={250} h={176} s={1.9} cup={[0.42, 0.7]} g={[-30, -26]} detail={1} rel={1} />
          <Snap x={460} y={72} w={250} h={176} s={1.9} cup={[0.74, 0.7]} g={[-30, -26]} detail={1} rel={1} />
          <text x={400} y={278} textAnchor="middle" fill={ANIM.accent} fontSize={15}>
            집게와 컵의 위치 관계가 같습니다
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '시연은 순간 장면 여러 장이 이어진 것입니다' },
          { from: 1 * BEAT, text: '장면 하나하나를 점과 선으로 적습니다' },
          { from: 1 * BEAT + 60, text: '컵의 점, 집게의 점, 그 사이의 선입니다' },
          { from: 2 * BEAT, text: '장면들을 시간 순서대로 이으면 시연 전체가 한 장의 그림이 됩니다' },
          { from: 3 * BEAT, text: '지금 장면도 같은 방식으로 적어서 시연에 잇습니다' },
          { from: 4 * BEAT, text: '지금과 닮은 단계의 정보는 많이, 먼 단계의 정보는 조금 가져옵니다' },
          { from: 5 * BEAT, text: '선에는 상대 위치만 적어서 컵이 다른 자리에 있어도 같은 단계로 읽습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: making the next movements ----------

const TARGETS: Vec[] = [
  [215, 150],
  [320, 126],
  [430, 132],
  [530, 176],
]
const NOISE: Vec[] = [
  [60, 70],
  [-50, 96],
  [40, 112],
  [-70, 58],
]
const MOVE_BEATS = 6

function Move({ f }: { f: number }) {
  const sceneA = win(f, 0, 3)
  const sceneB = win(f, 3, 5)
  const sceneC = win(f, 5, 6)
  const ask = beat(f, 0)
  const scatter = beat(f, 1)
  const settle = fade(f, 2 * BEAT + 10, 3 * BEAT - 14)
  const pos = (i: number): Vec => [TARGETS[i][0] + NOISE[i][0] * (1 - settle), TARGETS[i][1] + NOISE[i][1] * (1 - settle)]
  const left = { A: [110, 250] as Vec, B: [290, 250] as Vec, C: [110, 160] as Vec }
  const leftMoved: Vec[] = [
    [215, 250],
    [320, 250],
    [177, 160],
  ]
  const rightMoved: Vec[] = [
    [547, 250],
    [727, 250],
    [547, 160],
  ]
  const rightOrig: Vec[] = [
    [480, 250],
    [660, 250],
    [480, 160],
  ]
  const leftOrig: Vec[] = [left.A, left.B, left.C]
  const tri = (p: Vec[], color: string, dash?: string, o = 1) => (
    <path d={`M ${p[0][0]} ${p[0][1]} L ${p[1][0]} ${p[1][1]} L ${p[2][0]} ${p[2][1]} Z`} fill="none" stroke={color} strokeWidth={2} strokeDasharray={dash} opacity={o} />
  )
  const dots = (p: Vec[], color: string, o = 1) =>
    p.map((d, i) => <circle key={i} cx={d[0]} cy={d[1]} r={6} fill={color} opacity={o} />)
  const loopT = beat(f, 5, 50)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={sceneA}>
          <line x1={60} y1={262} x2={740} y2={262} stroke={ANIM.border} strokeWidth={2} />
          <Cup x={130} y={262} w={46} h={56} />
          <Plate x={590} y={252} w={130} />
          <Gripper x={130} y={188} />
          {TARGETS.map((t, i) => (
            <g key={i}>
              <circle cx={t[0]} cy={t[1]} r={11} fill="none" stroke={ANIM.muted} strokeWidth={1.5} strokeDasharray="4 3" opacity={ask * (1 - scatter)} />
              <text x={t[0]} y={t[1] + 5} textAnchor="middle" fill={ANIM.muted} fontSize={14} opacity={ask * (1 - scatter)}>
                ?
              </text>
              <circle cx={pos(i)[0]} cy={pos(i)[1]} r={9} fill={settle >= 1 ? ANIM.accent : ANIM.muted} opacity={scatter} />
            </g>
          ))}
          <path d={`M 130 188 L ${TARGETS.map((t) => t.join(' ')).join(' L ')}`} fill="none" stroke={ANIM.accent} strokeWidth={1.5} strokeDasharray="5 4" opacity={settle * 0.8} />
        </g>
        <g opacity={sceneB}>
          {tri(leftOrig, ANIM.muted, '5 4')}
          {dots(leftOrig, ANIM.muted, 0.6)}
          {tri(leftMoved, ANIM.object)}
          {dots(leftMoved, ANIM.object)}
          {leftOrig.map((p, i) => (
            <Arrow key={i} d={line(p[0] + 8, p[1] - 1, leftMoved[i][0] - 9, leftMoved[i][1] - 1)} t={beat(f, 3, 40)} color={ANIM.muted} width={1.5} />
          ))}
          <text x={215} y={288} textAnchor="middle" fill={ANIM.object} fontSize={15}>
            점마다 따로 옮기면 모양이 찌그러짐
          </text>
          <g opacity={beat(f, 4, 40)}>
            {tri(rightOrig, ANIM.muted, '5 4')}
            {dots(rightOrig, ANIM.muted, 0.6)}
            {tri(rightMoved, ANIM.accent)}
            {dots(rightMoved, ANIM.accent)}
            {rightOrig.map((p, i) => (
              <Arrow key={i} d={line(p[0] + 8, p[1] - 1, rightMoved[i][0] - 9, rightMoved[i][1] - 1)} t={beat(f, 4, 40)} color={ANIM.muted} width={1.5} />
            ))}
            <text x={600} y={288} textAnchor="middle" fill={ANIM.accent} fontSize={15}>
              모양을 지키는 움직임 하나로 맞춤
            </text>
          </g>
        </g>
        <g opacity={sceneC}>
          <Chip x={60} y={110} w={190} h={56} label="장면 보기" />
          <Chip x={305} y={110} w={190} h={56} label="움직임 정하기" lit={loopT} />
          <Chip x={550} y={110} w={190} h={56} label="실행" />
          <Arrow d={line(256, 138, 299, 138)} t={loopT} color={ANIM.muted} width={1.5} />
          <Arrow d={line(501, 138, 544, 138)} t={loopT} color={ANIM.muted} width={1.5} />
          <Arrow d={arc(645, 176, 155, 176, 110)} t={fade(f, 5 * BEAT + 40, 5 * BEAT + 90)} color={ANIM.accent} />
          <text x={400} y={246} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={fade(f, 5 * BEAT + 70, 5 * BEAT + 100)}>
            새로 본 장면으로 다시
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '이제 집게가 앞으로 갈 자리를 정해야 합니다' },
          { from: 1 * BEAT, text: '처음에는 아무 자리에나 점을 흩뿌려 놓습니다' },
          { from: 2 * BEAT, text: '그 점들을 조금씩 알맞은 자리로 옮겨 갑니다' },
          { from: 3 * BEAT, text: '그런데 점마다 따로 옮기면 집게의 모양이 찌그러집니다' },
          { from: 4 * BEAT, text: '집게는 휘지 않으니 모양이 변하지 않게 집게 전체를 한 움직임으로 옮깁니다' },
          { from: 5 * BEAT, text: '몇 걸음을 실행하면 새로 본 장면으로 처음부터 다시 정합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: practice tasks, then a task never seen ----------

const CARD = { x: 55, y: 82, w: 150, h: 84, gapX: 180, gapY: 106, cols: 4, rows: 2 }
const KINDS = [0, 1, 2, 1, 2, 0, 0, 1]
const KINDS_B = [1, 0, 1, 2, 0, 2, 1, 0]
const PRACTICE_BEATS = 8

/** a small shape: circle, square, or triangle centred at (x, y) */
function Shape({ kind, x, y, color }: { kind: number; x: number; y: number; color: string }) {
  if (kind === 0) return <circle cx={x} cy={y} r={11} fill={color} />
  if (kind === 1) return <rect x={x - 10} y={y - 10} width={20} height={20} rx={2} fill={color} />
  return <path d={`M ${x} ${y - 12} L ${x + 12} ${y + 10} L ${x - 12} ${y + 10} Z`} fill={color} />
}

const THUMB_X = [60, 300, 540]
const THUMB_Y = 92
const THUMB: [Vec, Vec][] = [
  [
    [40, 108],
    [150, 62],
  ],
  [
    [60, 56],
    [160, 112],
  ],
  [
    [45, 96],
    [140, 128],
  ],
]

const MUGS = [
  { w: 22, h: 44 },
  { w: 40, h: 28 },
  { w: 30, h: 36 },
]

function Practice({ f }: { f: number }) {
  const cards = win(f, 0, 2)
  const random = beat(f, 1, 40)
  const thumbs = win(f, 2, 4)
  const roles = beat(f, 3, 40)
  const newTask = win(f, 4, 5)
  const redo = fade(f, 4 * BEAT + 50, 4 * BEAT + 100)
  const shapes = win(f, 5, 6)
  const names = win(f, 6, 7)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={cards}>
          <text x={CARD.x} y={64} fill={ANIM.muted} fontSize={14} opacity={1 - random}>
            서로 다른 과제
          </text>
          <text x={CARD.x} y={64} fill={ANIM.accent} fontSize={14} opacity={random}>
            컴퓨터 속에서 무작위 물체로 만든 연습 과제
          </text>
          {Array.from({ length: CARD.cols * CARD.rows }, (_, i) => {
            const col = i % CARD.cols
            const row = Math.floor(i / CARD.cols)
            const x = CARD.x + col * CARD.gapX
            const y = CARD.y + row * CARD.gapY
            const kind = random > 0.5 ? KINDS_B[i] : KINDS[i]
            return (
              <g key={i} opacity={fade(f, i * 6, i * 6 + 16)}>
                <Panel x={x} y={y} w={CARD.w} h={CARD.h} lit={random} />
                <Shape kind={kind} x={x + 36} y={y + CARD.h / 2} color={ANIM.object} />
                <Shape kind={(kind + 1) % 3} x={x + CARD.w - 36} y={y + CARD.h / 2} color={ANIM.accent} />
                <Arrow d={line(x + 58, y + CARD.h / 2, x + CARD.w - 58, y + CARD.h / 2)} t={1} color={ANIM.muted} width={1.5} />
              </g>
            )
          })}
        </g>
        <g opacity={thumbs}>
          {THUMB_X.map((x, i) => {
            const [a, b] = THUMB[i]
            const asInput = i < 2
            return (
              <g key={i} opacity={fade(f, 2 * BEAT + i * 14, 2 * BEAT + i * 14 + 20)}>
                <Panel x={x} y={THUMB_Y} w={200} h={150} lit={roles * (asInput ? 1 : 0.4)} />
                <Shape kind={0} x={x + a[0]} y={THUMB_Y + a[1]} color={ANIM.object} />
                <Shape kind={1} x={x + b[0]} y={THUMB_Y + b[1]} color={ANIM.accent} />
                <Arrow d={line(x + a[0] + 16, THUMB_Y + a[1] - 2, x + b[0] - 16, THUMB_Y + b[1] + 2)} t={1} color={ANIM.muted} width={1.5} />
                <text x={x + 100} y={THUMB_Y - 12} textAnchor="middle" fill={asInput ? ANIM.accent : ANIM.object} fontSize={15} opacity={roles}>
                  {asInput ? '넣는 시연' : '맞힐 동작'}
                </text>
              </g>
            )
          })}
          <text x={400} y={272} textAnchor="middle" fill={ANIM.muted} fontSize={14} opacity={1 - roles}>
            같은 과제를 푼 시연들
          </text>
        </g>
        <g opacity={newTask}>
          <Panel x={40} y={64} w={340} h={216} label="처음 보는 과제의 시연 하나" />
          <Plate x={290} y={240} w={80} />
          <Cup x={110} y={248} w={30} h={68} color={ANIM.object} />
          <Arrow d={arc(132, 176, 280, 224, -70)} t={1} color={ANIM.muted} width={2.5} />
          <Arrow d={line(386, 172, 414, 172)} t={fade(f, 30, 50)} color={ANIM.accent} />
          <Panel x={420} y={64} w={340} h={216} label="바로 이어서 로봇이 함" lit={redo} />
          <Plate x={680} y={240} w={80} />
          <Cup x={520} y={248} w={30} h={68} color={ANIM.object} />
          <Arrow d={arc(542, 176, 670, 224, -70)} t={redo} color={ANIM.accent} width={2.5} />
          <Check x={720} y={100} o={redo} />
        </g>
        <g opacity={shapes}>
          {MUGS.map((m, i) => (
            <g key={i} opacity={fade(f, 5 * BEAT + i * 16, 5 * BEAT + i * 16 + 20)}>
              <Panel x={40} y={62 + i * 78} w={220} h={66} />
              <Cup x={90} y={62 + i * 78 + 56} w={m.w} h={m.h} />
              <Plate x={200} y={62 + i * 78 + 48} w={60} />
            </g>
          ))}
          <Arrow d={line(268, 172, 322, 172)} t={fade(f, 5 * BEAT + 60, 5 * BEAT + 90)} color={ANIM.accent} />
          <Panel x={330} y={62} w={430} h={222} label="모양이 또 다른 컵" lit={fade(f, 5 * BEAT + 70, 5 * BEAT + 100)} />
          <Cup x={460} y={252} w={34} h={56} />
          <Plate x={640} y={246} w={100} />
          <Check x={720} y={96} o={fade(f, 5 * BEAT + 80, 5 * BEAT + 110)} />
        </g>
        <g opacity={names}>
          <Chip x={60} y={124} w={340} h={64} label="in-context imitation learning" size={22} lit={1} />
          <text x={230} y={220} textAnchor="middle" fill={ANIM.muted} fontSize={15}>
            시연을 입력으로 읽는 방식
          </text>
          <Chip x={460} y={124} w={280} h={64} label="Instant Policy" size={22} opacity={fade(f, 6 * BEAT + 40, 6 * BEAT + 70)} />
          <text x={600} y={220} textAnchor="middle" fill={ANIM.muted} fontSize={15} opacity={fade(f, 6 * BEAT + 50, 6 * BEAT + 80)}>
            이 방식으로 만든 모델 하나
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '시연을 읽는 법을 배우려면 서로 다른 과제가 아주 많이 필요합니다' },
          { from: 1 * BEAT, text: '실제 작업은 그만큼 모을 수 없어 컴퓨터에서 연습 과제를 무작위로 만듭니다' },
          { from: 2 * BEAT, text: '과제 하나마다 같은 일을 하는 시연을 여러 개씩 만듭니다' },
          { from: 3 * BEAT, text: '시연 몇 개를 넣고, 남은 시연 하나의 동작을 맞히게 합니다' },
          { from: 4 * BEAT, text: '이렇게 연습한 로봇은 처음 보는 과제도 시연 하나를 보면 따라 합니다' },
          { from: 5 * BEAT, text: '모양이 다른 컵이어도 따라 하고, 모양이 다른 시연을 보여 줄수록 잘합니다' },
          { from: 6 * BEAT, text: '이 방식을 in-context imitation learning 이라고 부릅니다' },
          { from: 7 * BEAT, text: '이 방식으로 만든 모델이 Instant Policy 입니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '과제마다 학습', beats: POST_BEATS, Scene: Post },
  { title: '시연을 입력으로', beats: INPUT_BEATS, Scene: Input },
  { title: '시연 읽는 법', beats: READ_BEATS, Scene: Read },
  { title: '움직임 생성', beats: MOVE_BEATS, Scene: Move },
  { title: '연습 과제와 새 과제', beats: PRACTICE_BEATS, Scene: Practice },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function InContextImitationIntro() {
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
  component: InContextImitationIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
