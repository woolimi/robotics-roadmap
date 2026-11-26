import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole Diffusion Policy lesson told without a number or a formula, on one example: a hand pushing a T-shaped block,
// where the demonstrations go around it on the left half the time and on the right half the time. Demonstrations that
// split in two → the old ways fail (the average path runs straight into the block, step-by-step picking dithers between
// the two) → start from scattered noise and polish it into a path that goes around the block, a different path for a
// different starting noise → decide a whole stretch of path at once, run its first part, then decide again from a new
// photo → how the photo shapes the path, fewer polishing steps, and the names. One beat is one caption; nothing moves
// that the caption does not talk about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

// ---------- shared drawing: the stage every chapter reuses ----------

const START = { x: 400, y: 70 }
const END = { x: 400, y: 275 }
const BLOCK = { x: 400, y: 170 }

/** the two detours around the block are mirror cubic curves; side -1 is left, +1 right, 0 straight down */
const bez = (side: number, t: number) => {
  const cx = 400 + side * 290
  const u = 1 - t
  return {
    x: 400 * (u * u * u + t * t * t) + 3 * cx * t * u,
    y: 70 * u * u * u + 3 * 105 * u * u * t + 3 * 240 * u * t * t + 275 * t * t * t,
  }
}
const pathD = (side: number) => {
  const cx = 400 + side * 290
  return `M ${START.x} ${START.y} C ${cx} 105, ${cx} 240, ${END.x} ${END.y}`
}

function Block({ dx = 0, dy = 0, rot = 0, opacity = 1 }: { dx?: number; dy?: number; rot?: number; opacity?: number }) {
  return (
    <g transform={`translate(${BLOCK.x + dx} ${BLOCK.y + dy}) rotate(${rot})`} opacity={opacity}>
      <rect x={-80} y={-50} width={160} height={36} rx={4} fill={ANIM.object} opacity={0.85} />
      <rect x={-20} y={-14} width={40} height={70} rx={4} fill={ANIM.object} opacity={0.85} />
    </g>
  )
}

function Hand({ x, y, opacity = 1 }: { x: number; y: number; opacity?: number }) {
  return <circle cx={x} cy={y} r={11} fill={ANIM.accent} stroke={ANIM.text} strokeWidth={1.5} opacity={opacity} />
}

// a path is nine dots; the cloud is where each dot starts when the path is still pure noise
const N = 9
const rnd = (i: number, seed: number) => {
  const s = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453
  return s - Math.floor(s)
}
const cloud = (i: number, seed: number) => ({ x: 100 + rnd(i, seed) * 600, y: 62 + rnd(i + 50, seed) * 218 })

/** the dots of one path, `p` 0 = scattered noise, 1 = the finished path; `from`..`to` picks a stretch of the path */
function Dots({
  side,
  seed,
  p,
  opacity = 1,
  from = 0,
  to = N - 1,
  dx = 0,
  dy = 0,
}: {
  side: number
  seed: number
  p: number
  opacity?: number
  from?: number
  to?: number
  dx?: number
  dy?: number
}) {
  if (opacity <= 0) return null
  const pts = Array.from({ length: to - from + 1 }, (_, k) => {
    const i = from + k
    const target = bez(side, i / (N - 1))
    const c = cloud(i, seed)
    return { x: c.x + (target.x - c.x) * p + dx, y: c.y + (target.y - c.y) * p + dy }
  })
  const d = pts.map((q, k) => `${k ? 'L' : 'M'} ${q.x} ${q.y}`).join(' ')
  return (
    <g opacity={opacity}>
      <path d={d} fill="none" stroke={ANIM.accent} strokeWidth={2} strokeLinejoin="round" opacity={p * p * 0.7} />
      {pts.map((q, k) => (
        <circle key={k} cx={q.x} cy={q.y} r={5} fill={ANIM.accent} opacity={0.45 + 0.55 * p} />
      ))}
    </g>
  )
}

const svgBox = { position: 'absolute', left: 0, top: 0 } as const

// ---------- chapter 1: the demonstrations split ----------

const DEMO_BEATS = 6

function Demo({ f }: { f: number }) {
  const hint = beat(f, 1)
  const leftT = fade(f, 2 * BEAT + 10, 2 * BEAT + 90)
  const rightT = fade(f, 3 * BEAT + 10, 3 * BEAT + 90)
  const hand = f < 2 * BEAT ? START : f < 3 * BEAT ? bez(-1, leftT) : f < 4 * BEAT ? bez(1, rightT) : START
  const names = beat(f, 4)
  const ask = beat(f, 5)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={svgBox}>
        <Block opacity={fade(f, 0, 30)} />
        <Arrow d={pathD(-1)} t={leftT} color={ANIM.accent} />
        <Arrow d={pathD(1)} t={rightT} color={ANIM.accent} />
        <Hand x={hand.x} y={hand.y} opacity={fade(f, 10, 40)} />
        <text x={END.x} y={END.y + 24} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={hint}>
          여기를 밀어야 합니다
        </text>
        <text x={70} y={175} textAnchor="middle" fill={ANIM.muted} fontSize={15} opacity={names}>
          왼쪽 시범
        </text>
        <text x={730} y={175} textAnchor="middle" fill={ANIM.muted} fontSize={15} opacity={names}>
          오른쪽 시범
        </text>
        <text x={450} y={80} fill={ANIM.accent} fontSize={22} fontWeight={600} opacity={ask}>
          어느 길?
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇에게 블록 밀기를 가르쳐 봅시다. 사람이 먼저 시범을 보입니다' },
          { from: 1 * BEAT, text: '손끝(파란 원)으로 T 자 블록의 아래쪽을 밀어야 합니다' },
          { from: 2 * BEAT, text: '어떤 시범은 블록의 왼쪽으로 돌아갑니다' },
          { from: 3 * BEAT, text: '어떤 시범은 오른쪽으로 돌아가지요' },
          { from: 4 * BEAT, text: '시범이 절반씩 둘로 갈립니다. 어느 쪽도 좋은 길입니다' },
          { from: 5 * BEAT, text: '이 시범으로 배운 로봇은 어느 길로 가야 할까요?' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: the old ways ----------

const OLD_BEATS = 8
const ZIGZAG = `M ${START.x} ${START.y} L 320 79 L 480 88 L 320 97 L 480 106`

function OldWays({ f }: { f: number }) {
  const pull = beat(f, 1, 40)
  const middle = fade(f, 2 * BEAT + 10, 2 * BEAT + 70)
  const walk = fade(f, 3 * BEAT + 10, 3 * BEAT + 80)
  const reset = fade(f, 5 * BEAT, 5 * BEAT + 20)
  const crash = fade(f, 4 * BEAT + 10, 4 * BEAT + 70) * (1 - reset)
  const pick = beat(f, 5)
  const zig = fade(f, 5 * BEAT + 40, 5 * BEAT + 110)
  const dither = beat(f, 6)
  const pullOut = 1 - fade(f, 2 * BEAT + 40, 2 * BEAT + 70)
  // the hand: down the middle until it meets the block and pushes it; later it follows the zigzag, then shakes
  const shake = f - 6 * BEAT
  const h =
    f < 3 * BEAT
      ? START
      : f < 5 * BEAT
        ? { x: 400, y: 70 + 38 * walk + 20 * crash }
        : f < 6 * BEAT
          ? { x: START.x + (480 - START.x) * zig, y: START.y + (106 - START.y) * zig }
          : { x: 400 + 70 * Math.sin(shake * 0.35), y: 90 + 8 * Math.sin(shake * 0.7) }
  const sideArrow = (t: number, side: number) => {
    const p = bez(side, t)
    return <Arrow d={line(p.x - side * 8, p.y, 400 - side * 30, p.y)} t={pull} color={ANIM.muted} width={2} />
  }
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={svgBox}>
        <g opacity={f < 5 * BEAT ? 0.55 : 0.35 * (1 - dither * 0.3)}>
          <Arrow d={pathD(-1)} t={1} color={ANIM.muted} head={false} />
          <Arrow d={pathD(1)} t={1} color={ANIM.muted} head={false} />
        </g>
        <Block dx={18 * crash} dy={20 * crash} rot={20 * crash} />
        <g opacity={pullOut}>
          {sideArrow(0.2, -1)}
          {sideArrow(0.8, -1)}
          {sideArrow(0.2, 1)}
          {sideArrow(0.8, 1)}
        </g>
        <g opacity={1 - reset}>
          <Arrow d={line(START.x, START.y, END.x, END.y)} t={middle} color={ANIM.object} />
        </g>
        <text x={400} y={END.y + 28} textAnchor="middle" fill={ANIM.object} fontSize={14} opacity={crash}>
          시범에 없던 길
        </text>
        <text x={490} y={64} fill={ANIM.accent} fontSize={16} opacity={pick * (1 - zig)}>
          왼쪽? 오른쪽?
        </text>
        <Arrow d={ZIGZAG} t={zig} color={ANIM.object} width={2} head={false} />
        <text x={540} y={96} fill={ANIM.object} fontSize={16} opacity={dither}>
          떨림
        </text>
        <Hand x={h.x} y={h.y} />
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '가장 쉬운 방법은 시범을 따라 하도록 배우는 것입니다' },
          { from: 1 * BEAT, text: '그런데 시범마다 길이 다르면 오차를 줄이려고 두 길의 가운데를 고릅니다' },
          { from: 2 * BEAT, text: '가운데는 왼쪽도 오른쪽도 아닌, 블록이 있는 자리입니다' },
          { from: 3 * BEAT, text: '그래서 손끝이 블록 한가운데로 곧장 들어갑니다' },
          { from: 4 * BEAT, text: '시범에 없던 길이라 블록이 엉뚱하게 밀려 나갑니다' },
          { from: 5 * BEAT, text: '다른 방법은 걸음마다 왼쪽과 오른쪽 중 하나를 뽑는 것입니다' },
          { from: 5 * BEAT + 60, text: '이번 걸음은 왼쪽, 다음 걸음은 오른쪽이 나옵니다' },
          { from: 6 * BEAT, text: '걸음마다 따로 뽑으니 두 길 사이를 오가며 떨립니다' },
          { from: 7 * BEAT, text: '결국 어느 쪽으로도 가지 못합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: from noise to a path ----------

const POLISH_BEATS = 8

function Polish({ f }: { f: number }) {
  const noiseLabel = beat(f, 1)
  const scatter = 1 - fade(f, 1 * BEAT + 20, 1 * BEAT + 100)
  const back = beat(f, 2, 50)
  const pile = beat(f, 3)
  // three rounds of polishing in beat 4, each a quarter of the way
  const rounds = [0, 1, 2].reduce((acc, k) => acc + 0.25 * fade(f, 4 * BEAT + 20 + k * 30, 4 * BEAT + 34 + k * 30), 0)
  const finish = fade(f, 5 * BEAT + 10, 5 * BEAT + 60)
  const camera = beat(f, 5)
  const rightP = fade(f, 6 * BEAT + 20, 6 * BEAT + 100)
  const leftOut = 1 - fade(f, 6 * BEAT, 6 * BEAT + 20)
  const both = beat(f, 7)
  // left dots: clean → scattered (beat 1) → noise (2, 3) → polished (4, 5)
  const leftP = f < 2 * BEAT ? scatter : f < 4 * BEAT ? 0 : rounds + 0.25 * finish
  const leftOpacity = f < 6 * BEAT ? beat(f, 0, 30) : f < 7 * BEAT ? leftOut : both
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={svgBox}>
        <Block />
        <Arrow d={pathD(-1)} t={back * (f < 3 * BEAT ? 1 : 0)} color={ANIM.muted} width={1.5} head={false} />
        <text x={150} y={150} fill={ANIM.accent} fontSize={15} opacity={back * (f < 3 * BEAT ? 1 : 0)}>
          거꾸로 가면?
        </text>
        <Dots side={-1} seed={1} p={f >= 7 * BEAT ? 1 : leftP} opacity={leftOpacity} />
        <Dots side={1} seed={2} p={f >= 7 * BEAT ? 1 : rightP} opacity={f < 6 * BEAT ? 0 : f < 7 * BEAT ? beat(f, 6, 20) : 1} />
        <text x={620} y={80} fill={ANIM.accent} fontSize={15} opacity={f < 2 * BEAT ? noiseLabel * (1 - scatter) : f < 4 * BEAT ? (f < 3 * BEAT ? 1 : pile) : 0}>
          {f < 3 * BEAT ? '잡음이 섞여 흩어진 점' : '잡음 한 줌'}
        </text>
        <Chip x={40} y={250} w={116} h={38} label="카메라 사진" size={15} opacity={camera} lit={f < 6 * BEAT ? 0.4 : 0} />
        <g opacity={both}>
          <text x={422} y={104} fill={ANIM.object} fontSize={14}>
            한가운데
          </text>
          <line x1={392} y1={92} x2={408} y2={108} stroke={ANIM.object} strokeWidth={3} strokeLinecap="round" />
          <line x1={408} y1={92} x2={392} y2={108} stroke={ANIM.object} strokeWidth={3} strokeLinecap="round" />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '다른 방법을 봅시다. 앞으로 갈 길을 점 여러 개로 나타냅니다' },
          { from: 1 * BEAT, text: '이 점들에 잡음을 계속 섞으면 길이 흩어져 알아볼 수 없게 됩니다' },
          { from: 2 * BEAT, text: '이 과정을 거꾸로 하면 흩어진 점에서 길을 되찾을 수 있습니다' },
          { from: 3 * BEAT, text: '이제 이 되돌리는 과정으로 새 길을 만듭니다. 시작은 잡음 한 줌입니다' },
          { from: 4 * BEAT, text: '한 번 다듬을 때마다 점들이 조금씩 길 모양으로 모입니다' },
          { from: 5 * BEAT, text: '사진을 보며 다듬으니, 블록을 비켜 가는 길이 됩니다' },
          { from: 6 * BEAT, text: '출발한 잡음이 달라지면 도착하는 길도 달라집니다. 이번에는 오른쪽입니다' },
          { from: 7 * BEAT, text: '한가운데 길은 나오지 않고, 시범에 있던 길 하나가 나옵니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: a whole stretch of path at once ----------

const CHUNK_BEATS = 5

function Chunk({ f }: { f: number }) {
  const bad = fade(f, 0, 30) * (1 - beat(f, 1, 30))
  const whole = beat(f, 1, 40)
  const walk = fade(f, 2 * BEAT + 10, 2 * BEAT + 100)
  const again = beat(f, 4, 40)
  const handT = f < 2 * BEAT ? 0 : f < 3 * BEAT ? walk : 0.5
  const hand = bez(-1, handT)
  const hx = f < 2 * BEAT ? START : hand
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={svgBox}>
        <Block />
        <Arrow d={ZIGZAG} t={bad} color={ANIM.object} width={2} head={false} />
        <text x={500} y={64} fill={ANIM.object} fontSize={15} opacity={bad}>
          걸음마다 따로
        </text>
        <g opacity={whole}>
          <path d={pathD(-1)} fill="none" stroke={ANIM.accent} strokeWidth={22} strokeLinecap="round" opacity={0.14} />
          <text x={70} y={175} textAnchor="middle" fill={ANIM.accent} fontSize={15}>
            한 덩어리
          </text>
        </g>
        <Dots side={1} seed={1} p={1} opacity={0.2 * beat(f, 2, 40)} />
        <Dots side={-1} seed={1} p={1} opacity={whole * (f < 3 * BEAT ? 1 : 0)} />
        {f >= 3 * BEAT && (
          <>
            <Dots side={-1} seed={1} p={1} from={0} to={4} opacity={1} />
            <Dots side={-1} seed={1} p={1} from={4} to={N - 1} opacity={f < 4 * BEAT ? 0.3 : 0.15} />
            <Dots side={-1} seed={1} p={1} from={4} to={N - 1} dx={-10} dy={-6} opacity={again} />
          </>
        )}
        <Chip x={560} y={230} w={116} h={38} label="새 사진" size={15} opacity={again} lit={0.4} />
        <Hand x={hx.x} y={hx.y} />
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '걸음마다 따로 뽑은 것이 문제였습니다' },
          { from: 1 * BEAT, text: '그래서 앞으로 갈 길 전체를 한 덩어리로 정합니다' },
          { from: 2 * BEAT, text: '한꺼번에 정하니 처음이 왼쪽이면 끝까지 왼쪽입니다' },
          { from: 3 * BEAT, text: '다만 끝까지 실행하지는 않고 앞부분만 실행합니다' },
          { from: 4 * BEAT, text: '그다음 새 사진을 보고, 남은 길을 다시 정합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: the robot ----------

const ROBOT_BEATS = 7

function Robot({ f }: { f: number }) {
  const flow = beat(f, 0, 40)
  const around = fade(f, 1 * BEAT + 10, 1 * BEAT + 90)
  const straight = fade(f, 2 * BEAT + 10, 2 * BEAT + 90)
  const lanes = f >= 3 * BEAT && f < 4 * BEAT ? within(f, 3 * BEAT, 4 * BEAT, 20) : 0
  const flowOpacity = f < 3 * BEAT ? flow : f < 4 * BEAT ? 0 : fade(f, 4 * BEAT, 4 * BEAT + 24) * (1 - beat(f, 5, 24))
  const title = beat(f, 4)
  const names = beat(f, 5)
  const panelBlock = f < 2 * BEAT ? 1 : 1 - fade(f, 2 * BEAT, 2 * BEAT + 30)
  // the panel: noise first, then the path around the block, then (no block in the photo) the straight path
  const aroundP = f < 2 * BEAT ? around : f < 4 * BEAT ? 1 - fade(f, 2 * BEAT + 10, 2 * BEAT + 40) : 1
  const straightP = f < 2 * BEAT ? 0 : f < 4 * BEAT ? straight : 0
  const showBlock = f < 4 * BEAT ? panelBlock : 1
  const lane = (y: number, xs: number[], big: boolean) => (
    <g>
      {xs.map((x, i) => (
        <circle key={x} cx={x} cy={y} r={7} fill={i === 0 ? ANIM.muted : i === xs.length - 1 ? ANIM.accent : ANIM.card} stroke={ANIM.accent} strokeWidth={1.5} />
      ))}
      {xs.slice(0, -1).map((x, i) =>
        big ? <Arrow key={x} d={arc(x + 10, y - 6, xs[i + 1] - 10, y - 6, -46)} t={lanes} color={ANIM.accent} width={2} /> : <Arrow key={x} d={line(x + 10, y, xs[i + 1] - 10, y)} t={lanes} color={ANIM.muted} width={1.5} />,
      )}
    </g>
  )
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={svgBox}>
        <g opacity={flowOpacity}>
          <Chip x={40} y={90} w={120} h={42} label="카메라 사진" size={15} />
          <Chip x={40} y={150} w={120} h={42} label="손끝 위치" size={15} />
          <Arrow d={line(166, 111, 214, 130)} t={1} color={ANIM.muted} width={1.5} />
          <Arrow d={line(166, 171, 214, 152)} t={1} color={ANIM.muted} width={1.5} />
          <Chip x={220} y={100} w={150} h={90} label="다듬는 계산" size={17} lit={0.5} />
          <Arrow d={line(376, 145, 424, 145)} t={1} color={ANIM.accent} width={2} />
          <g transform="translate(386 55) scale(0.56)">
            <Block opacity={showBlock} />
            <Dots side={-1} seed={3} p={aroundP} />
            <Dots side={0} seed={4} p={straightP} opacity={straightP > 0 ? 1 : 0} />
          </g>
          <text x={610} y={238} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            잡음에서 출발
          </text>
          <text x={100} y={225} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={f >= 2 * BEAT ? 1 : 0}>
            블록 없는 사진
          </text>
        </g>
        <g opacity={lanes}>
          {lane(105, [120, 207, 294, 381, 468, 555, 642], false)}
          {lane(215, [120, 381, 642], true)}
          <text x={120} y={134} fill={ANIM.muted} fontSize={14}>
            잡음
          </text>
          <text x={642} y={134} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            길
          </text>
          <text x={120} y={252} fill={ANIM.muted} fontSize={14}>
            잡음
          </text>
          <text x={642} y={252} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            길
          </text>
        </g>
        <text x={400} y={72} textAnchor="middle" fill={ANIM.accent} fontSize={22} fontWeight={600} opacity={title * (1 - names)}>
          diffusion policy
        </text>
        <g opacity={names}>
          <Chip x={100} y={100} w={600} h={56} label="길 한 덩어리  =  action chunk" size={20} lit={0.4} />
          <Chip x={100} y={190} w={600} h={56} label="앞부분만 실행하고 다시 정하기  =  receding horizon" size={20} lit={0.4} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇은 카메라 사진과 손끝 위치를 보며 잡음에서 길을 다듬습니다' },
          { from: 1 * BEAT, text: '블록이 있는 사진을 보고 다듬으면 블록을 비켜 가는 길이 나옵니다' },
          { from: 2 * BEAT, text: '블록이 없는 사진이면 곧장 가는 길이 나옵니다' },
          { from: 3 * BEAT, text: '다듬는 횟수가 많으면 느리지만, 단계를 건너뛰는 방법으로 줄입니다' },
          { from: 4 * BEAT, text: 'noise 에서 길을 다듬는 방법이 diffusion policy 입니다' },
          { from: 5 * BEAT, text: '길 덩어리는 action chunk 입니다' },
          { from: 6 * BEAT, text: '앞부분만 실행하는 방식은 receding horizon 입니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '시범', beats: DEMO_BEATS, Scene: Demo },
  { title: '평균과 한 걸음씩', beats: OLD_BEATS, Scene: OldWays },
  { title: '잡음의 정제', beats: POLISH_BEATS, Scene: Polish },
  { title: '길 덩어리', beats: CHUNK_BEATS, Scene: Chunk },
  { title: '로봇에서의 사용', beats: ROBOT_BEATS, Scene: Robot },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function DiffusionPolicyIntro() {
  const frame = useCurrentFrame()
  return (
    <AbsoluteFill style={{ background: ANIM.bg, fontFamily: 'inherit' }}>
      {CHAPTERS.map((ch, i) => {
        if (frame < ch.from || frame >= ch.to) return null
        const opacity = within(frame, ch.from, ch.to)
        return (
          <AbsoluteFill key={ch.title} style={{ opacity }}>
            <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={svgBox}>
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
  component: DiffusionPolicyIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
