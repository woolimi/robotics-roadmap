import type { ReactElement } from 'react'
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole DDPM lesson told without a number or a formula, on one example: a robot driving past a box that sits in
// its lane, where the demonstrations went around the box on the left half the time and on the right half the time.
// Demonstrations that split in two → a model that answers in one go can only give the average, a path straight into
// the box → build the answer in small steps instead: shake a clean path a little at a time until it is a scribble,
// which gives every step a question and an answer → start from a fresh scribble and take the shaking out a little at
// a time, so the path decides its side on the way and a different scribble ends on the other side → why the steps must
// be small (a big shake leaves two far-apart candidates whose average is empty space, a small shake leaves one place)
// → the robot version, the names (noise, DDPM, DDIM) and Diffusion Policy. One beat is one caption; nothing moves that
// the caption does not talk about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

/** piecewise-linear value over frames: pairs of [frame, value] */
const ramp = (f: number, keys: [number, number][]) =>
  interpolate(
    f,
    keys.map((k) => k[0]),
    keys.map((k) => k[1]),
    clamp,
  )

// ---------- shared drawing: the stage every early chapter reuses ----------

const X0 = 116
const X1 = 684
const YC = 190
const STEPS = 40
const SEED_A = 1
const SEED_B = 7

const hash = (i: number) => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453
  return (s - Math.floor(s)) * 2 - 1
}

/**
 * the points of one route from start to end. `side` +1 goes around the box on the left (up on screen), -1 on the right;
 * `shake` 0 is the clean path and 1 is a scribble that no longer remembers the side; `seed` picks which scribble.
 */
const routePoints = (side: number, shake: number, seed: number, x0 = X0, x1 = X1, yc = YC, amp = 90, noise = 58) =>
  Array.from({ length: STEPS + 1 }, (_, i) => {
    const s = i / STEPS
    const around = Math.sin(Math.PI * s)
    const taper = Math.pow(around, 0.6)
    const y = yc - side * amp * around * (1 - shake) + shake * noise * hash(i + seed * 57) * taper
    return { x: x0 + (x1 - x0) * s, y }
  })

function Route({
  side,
  shake = 0,
  seed = SEED_A,
  color = ANIM.accent,
  width = 3,
  opacity = 1,
  dash,
  draw = 1,
  x0,
  x1,
  yc,
  amp,
  noise,
}: {
  side: number
  shake?: number
  seed?: number
  color?: string
  width?: number
  opacity?: number
  dash?: string
  draw?: number
  x0?: number
  x1?: number
  yc?: number
  amp?: number
  noise?: number
}) {
  if (draw <= 0 || opacity <= 0) return null
  const all = routePoints(side, shake, seed, x0, x1, yc, amp, noise)
  const count = Math.max(2, Math.round(draw * all.length))
  const points = all
    .slice(0, count)
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ')
  return (
    <polyline
      points={points}
      fill="none"
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={dash}
      opacity={opacity}
    />
  )
}

/** the robot's start, its goal and the box in the lane */
function Stage({ opacity = 1, label = 0 }: { opacity?: number; label?: number }) {
  return (
    <g opacity={opacity}>
      <Chip x={X0 - 80} y={YC - 23} w={80} label="출발" size={17} />
      <Chip x={X1} y={YC - 23} w={80} label="도착" size={17} />
      <rect x={378} y={YC - 22} width={44} height={44} rx={6} fill={ANIM.object} />
      <text x={400} y={YC + 42} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={label}>
        상자
      </text>
    </g>
  )
}

const UP = 1
const DOWN = -1

// ---------- chapter 1: demonstrations that split in two ----------

const SPLIT_BEATS = 5

function Split({ f }: { f: number }) {
  const stage = beat(f, 0, 30)
  const left = beat(f, 1, 50)
  const right = beat(f, 2, 50)
  const both = beat(f, 3)
  const mean = beat(f, 4, 50)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Stage opacity={stage} label={stage} />
        <Route side={UP} amp={82} draw={left} opacity={0.7} width={2.5} />
        <Route side={UP} amp={96} draw={left} />
        <Route side={DOWN} amp={82} draw={right} opacity={0.7} width={2.5} />
        <Route side={DOWN} amp={96} draw={right} />
        <text x={400} y={78} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={both}>
          왼쪽도 정답
        </text>
        <text x={400} y={302} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={both}>
          오른쪽도 정답
        </text>
        <Route side={0} draw={mean} color={ANIM.object} width={3.5} dash="9 7" x0={X0} x1={X1} />
        <Arrow d={line(520, 150, 440, 183)} t={mean} color={ANIM.object} width={2} />
        <text x={540} y={146} fill={ANIM.object} fontSize={14} opacity={mean}>
          상자로 곧장
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '차선 한가운데에 상자가 놓여 있습니다. 로봇은 이것을 피해 가야 합니다' },
          { from: 1 * BEAT, text: '사람이 시범을 보였더니, 절반은 왼쪽으로 비켜 갔습니다' },
          { from: 2 * BEAT, text: '나머지 절반은 오른쪽으로 비켜 갔습니다' },
          { from: 3 * BEAT, text: '두 길 모두 맞는 길입니다' },
          { from: 4 * BEAT, text: '그런데 두 길의 평균을 내면 한가운데, 상자로 곧장 가는 길이 됩니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: answering in one go ----------

const ONE_BEATS = 4

function OneShot({ f }: { f: number }) {
  const row = beat(f, 0, 40)
  const demos = beat(f, 1, 50)
  const mean = beat(f, 2, 50)
  const bigger = beat(f, 3)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Stage />
        <g opacity={row}>
          <Chip x={236} y={48} w={130} h={36} label="같은 장면" size={16} />
          <Arrow d={line(372, 66, 428, 66)} t={row} color={ANIM.muted} width={1.5} />
          <Chip x={434} y={48} w={130} h={36} label="길 하나" size={16} />
        </g>
        <Route side={UP} amp={90} draw={demos} opacity={0.45} />
        <Route side={DOWN} amp={90} draw={demos} opacity={0.45} />
        <Route side={0} draw={mean} color={ANIM.object} width={3.5} dash="9 7" />
        <g opacity={bigger}>
          <Chip x={315} y={228} w={170} h={34} label="더 큰 모델, 더 오래" size={15} lit={bigger} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '한 번에 길을 만드는 모델은 같은 장면이면 늘 같은 길을 냅니다' },
          { from: 1 * BEAT, text: '그런데 이 장면의 정답은 왼쪽 길과 오른쪽 길, 둘입니다' },
          { from: 2 * BEAT, text: '둘을 한꺼번에 맞힐 수는 없어서, 한가운데로 가는 길이 가장 덜 틀립니다' },
          { from: 3 * BEAT, text: '더 큰 모델로 더 오래 가르쳐도 결과는 같습니다. 평균이 가장 좋은 답이니까요' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: shaking a clean path into a scribble ----------

const SHAKE_BEATS = 7

function Shake({ f }: { f: number }) {
  const idx = Math.floor(f / BEAT)
  const early = 1 - fade(f, 5 * BEAT, 5 * BEAT + 20)
  const pair = beat(f, 5, 20)
  const nUp = ramp(f, [
    [0, 0],
    [BEAT, 0],
    [BEAT + 80, 0.18],
    [2 * BEAT, 0.18],
    [2 * BEAT + 90, 0.55],
    [3 * BEAT, 0.55],
    [3 * BEAT + 90, 1],
  ])
  const nDown = ramp(f, [
    [4 * BEAT, 0],
    [4 * BEAT + 90, 1],
  ])
  const unknown = beat(f, 0, 30) * (1 - beat(f, 1, 20))
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Stage />
        <g opacity={early}>
          <Route side={UP} shake={0.5} draw={unknown} opacity={0.6} color={ANIM.muted} dash="5 6" width={2.5} />
          <text x={400} y={76} textAnchor="middle" fill={ANIM.accent} fontSize={28} opacity={unknown}>
            ?
          </text>
          <Route side={UP} shake={nUp} color={idx >= 4 ? ANIM.muted : ANIM.accent} opacity={idx >= 4 ? 0.7 : 1} />
          <Route side={DOWN} shake={nDown} draw={beat(f, 4, 4)} />
        </g>
        <g opacity={pair}>
          <Route side={UP} shake={0.6} color={ANIM.muted} dash="5 6" width={2.5} />
          <Route side={UP} shake={0.5} />
          <line x1={248} y1={62} x2={278} y2={62} stroke={ANIM.muted} strokeWidth={2.5} strokeDasharray="5 6" />
          <text x={286} y={67} fill={ANIM.muted} fontSize={14}>
            흔든 뒤
          </text>
          <Arrow d={line(366, 62, 424, 62)} t={pair} color={ANIM.accent} width={1.5} />
          <line x1={432} y1={62} x2={462} y2={62} stroke={ANIM.accent} strokeWidth={2.5} />
          <text x={470} y={67} fill={ANIM.accent} fontSize={14}>
            흔들기 전
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '여러 걸음으로 나눠 만들려면 걸음마다 정답이 있어야 합니다' },
          { from: 0 * BEAT + 60, text: '그런데 중간 모습의 정답은 없습니다' },
          { from: 1 * BEAT, text: '되돌리는 법을 배우려면 먼저 깨끗한 길을 조금 흔들어 봅니다' },
          { from: 2 * BEAT, text: '흔들수록 길은 원래 모양을 잃어 갑니다' },
          { from: 3 * BEAT, text: '끝에는 어느 쪽으로 갔는지 알 수 없는 뒤죽박죽이 됩니다' },
          { from: 4 * BEAT, text: '어느 길에서 시작해도 끝은 똑같은 뒤죽박죽입니다' },
          { from: 5 * BEAT, text: '걸음마다 흔든 뒤와 흔들기 전의 쌍이 남습니다' },
          { from: 6 * BEAT, text: '이 쌍이 되돌리는 연습 문제가 됩니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: taking the shaking out a little at a time ----------

const BACK_BEATS = 6

function Back({ f }: { f: number }) {
  const scribbleA = beat(f, 0, 30)
  const ghost = beat(f, 1, 20) * (1 - beat(f, 2, 30))
  const maybe = beat(f, 3, 40) * (1 - beat(f, 4, 30))
  const nA = ramp(f, [
    [BEAT, 1],
    [BEAT + 90, 0.88],
    [2 * BEAT, 0.88],
    [2 * BEAT + 100, 0.45],
    [3 * BEAT, 0.45],
    [3 * BEAT + 100, 0],
  ])
  const nB = ramp(f, [
    [4 * BEAT + 30, 1],
    [5 * BEAT, 0],
  ])
  const scribbleB = beat(f, 4, 30)
  const noRoute = beat(f, 5, 20) * (1 - fade(f, 5 * BEAT + 60, 5 * BEAT + 100))
  const aDone = f >= 4 * BEAT
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Stage />
        <Route side={UP} shake={1} opacity={ghost} color={ANIM.muted} dash="5 6" width={2.5} />
        <Route side={DOWN} amp={90} opacity={0.35 * maybe} color={ANIM.accent} dash="6 7" width={2.5} />
        <Route side={UP} shake={nA} opacity={scribbleA} width={aDone ? 2.5 : 3} />
        <Route side={DOWN} shake={nB} seed={SEED_B} opacity={scribbleB} />
        <Route side={0} color={ANIM.object} dash="9 7" opacity={0.6 * noRoute} width={3} />
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '이제 뒤죽박죽에서 출발합니다. 흔들림을 한 걸음씩 걷어 내 봅시다' },
          { from: 1 * BEAT, text: '한 걸음에 걷어 내는 양은 아주 조금입니다' },
          { from: 2 * BEAT, text: '걸음이 쌓이면 길의 모양이 서서히 드러납니다' },
          { from: 3 * BEAT, text: '왼쪽으로 갈지 오른쪽으로 갈지는 이 걸음들을 지나며 조금씩 정해집니다' },
          { from: 4 * BEAT, text: '출발하는 뒤죽박죽을 새로 뽑으면 다른 쪽 길이 나올 수 있습니다' },
          { from: 5 * BEAT, text: '상자로 곧장 가는 길은 나오지 않고, 시범에 있던 길 하나가 나옵니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: why the steps must be small ----------

const SMALL_BEATS = 4

function Small({ f }: { f: number }) {
  const first = beat(f, 0, 30)
  const cands = beat(f, 1, 40)
  const mean = beat(f, 2, 40)
  const small = beat(f, 3, 40)
  const L = { x: 300, y: 190 }
  const cluster = [
    { x: 566, y: 176 },
    { x: 580, y: 194 },
    { x: 560, y: 198 },
    { x: 576, y: 180 },
  ]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <line x1={410} y1={80} x2={410} y2={290} stroke={ANIM.border} strokeWidth={1.5} opacity={small} />
        <text x={200} y={72} textAnchor="middle" fill={ANIM.muted} fontSize={14} opacity={cands}>
          크게 흔들었을 때
        </text>
        <text x={610} y={72} textAnchor="middle" fill={ANIM.muted} fontSize={14} opacity={small}>
          조금 흔들었을 때
        </text>
        <g opacity={first}>
          <circle cx={L.x} cy={L.y} r={11} fill={ANIM.muted} />
          <text x={L.x} y={L.y + 32} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            흔든 모습
          </text>
        </g>
        <g opacity={cands}>
          <circle cx={110} cy={108} r={10} fill={ANIM.accent} />
          <circle cx={110} cy={272} r={10} fill={ANIM.accent} />
          <text x={128} y={113} fill={ANIM.accent} fontSize={14}>
            후보
          </text>
          <text x={128} y={277} fill={ANIM.accent} fontSize={14}>
            후보
          </text>
          <Arrow d={line(L.x - 14, L.y - 8, 126, 114)} t={cands} color={ANIM.accent} width={1.5} />
          <Arrow d={line(L.x - 14, L.y + 8, 126, 266)} t={cands} color={ANIM.accent} width={1.5} />
        </g>
        <g opacity={mean}>
          <line x1={110} y1={120} x2={110} y2={260} stroke={ANIM.object} strokeWidth={1.5} strokeDasharray="5 6" />
          <circle cx={110} cy={190} r={10} fill={ANIM.object} />
          <text x={128} y={195} fill={ANIM.object} fontSize={14}>
            평균
          </text>
        </g>
        <g opacity={small}>
          <circle cx={690} cy={190} r={11} fill={ANIM.muted} />
          <text x={690} y={222} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            흔든 모습
          </text>
          {cluster.map((c, i) => (
            <circle key={i} cx={c.x} cy={c.y} r={6} fill={ANIM.accent} />
          ))}
          <text x={573} y={232} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            후보
          </text>
          <Arrow d={line(676, 190, 596, 188)} t={small} color={ANIM.accent} width={1.5} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '흔든 모습만 보고 바로 전 모습을 짐작해 봅시다' },
          { from: 1 * BEAT, text: '크게 흔들어 놓으면 바로 전 모습의 후보가 위와 아래로 멀리 갈라집니다' },
          { from: 2 * BEAT, text: '둘의 평균을 답하면, 후보 사이의 아무것도 없는 곳을 가리킵니다' },
          { from: 3 * BEAT, text: '조금만 흔들었다면 후보가 한 군데에 모여서, 평균을 답해도 틀리지 않습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 6: the robot, the names ----------

const ROBOT_BEATS = 6

function Robot({ f }: { f: number }) {
  const photoIn = beat(f, 0, 40)
  const stepIn = beat(f, 1, 40)
  const names = beat(f, 2)
  const skip = beat(f, 3)
  const loop = beat(f, 4, 40)
  const nChunk = ramp(f, [
    [0, 1],
    [BEAT, 1],
    [BEAT + 100, 0],
  ])
  const photo = { x: 50, y: 112, cols: 5, rows: 4, cell: 28 }
  const dotsX = (i: number) => 230 + i * 20
  const picked = [0, 5, 10, 15, 19]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={photoIn}>
          <text x={photo.x} y={photo.y - 14} fill={ANIM.muted} fontSize={14}>
            카메라 사진
          </text>
          {Array.from({ length: photo.rows }, (_, r) =>
            Array.from({ length: photo.cols }, (_, c) => (
              <rect
                key={`${r}${c}`}
                x={photo.x + c * photo.cell}
                y={photo.y + r * photo.cell}
                width={photo.cell - 2}
                height={photo.cell - 2}
                rx={3}
                fill={r === 1 && c === 3 ? ANIM.object : ANIM.card}
                stroke={ANIM.border}
              />
            )),
          )}
        </g>
        <g opacity={stepIn}>
          <Chip x={280} y={134} w={200} h={52} label="흔들림 걷어 내기" size={17} lit={stepIn} />
          <Arrow d={line(196, 160, 274, 160)} t={stepIn} color={ANIM.muted} width={1.5} />
          <Arrow d={line(486, 160, 558, 160)} t={stepIn} color={ANIM.accent} width={2} />
          <text x={655} y={96} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            앞으로 할 움직임
          </text>
          <Route side={UP} shake={nChunk} seed={SEED_B} x0={566} x1={744} yc={170} amp={34} noise={34} width={2.5} />
        </g>
        <g opacity={names * (1 - skip)}>
          <Route side={UP} shake={0.6} seed={SEED_B} x0={566} x1={744} yc={170} amp={34} noise={34} width={2} color={ANIM.object} dash="4 5" />
        </g>
        <g opacity={names}>
          <text x={655} y={232} textAnchor="middle" fill={ANIM.object} fontSize={15} opacity={1 - skip}>
            흔들림 = noise
          </text>
          <text x={380} y={116} textAnchor="middle" fill={ANIM.accent} fontSize={17} fontWeight={600}>
            DDPM
          </text>
        </g>
        <g opacity={skip}>
          {Array.from({ length: 20 }, (_, i) => (
            <circle key={i} cx={dotsX(i)} cy={268} r={picked.includes(i) ? 6 : 4} fill={picked.includes(i) ? ANIM.accent : ANIM.border} />
          ))}
          {picked.slice(0, -1).map((p, k) => (
            <Arrow key={p} d={arc(dotsX(p), 258, dotsX(picked[k + 1]), 258, -26)} t={skip} color={ANIM.accent} width={1.5} />
          ))}
          <text x={380} y={296} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            DDIM
          </text>
        </g>
        <g opacity={loop}>
          <rect x={566} y={132} width={(744 - 566) * 0.45} height={76} fill={ANIM.accent} opacity={0.08} rx={6} />
          <Arrow d={arc(655, 214, 110, 254, 70)} t={loop} color={ANIM.muted} width={1.5} />
          <text x={400} y={300} textAnchor="middle" fill={ANIM.accent} fontSize={15} fontWeight={600}>
            Diffusion Policy
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇도 같습니다. 카메라 사진을 보고 앞으로 할 움직임을 한 묶음 만듭니다' },
          { from: 1 * BEAT, text: '뒤죽박죽 움직임에서 출발해 사진을 참고하며 흔들림을 걷어 냅니다' },
          { from: 2 * BEAT, text: '이 흔들림을 noise 라고 부릅니다' },
          { from: 2 * BEAT + 60, text: '이 방법을 DDPM 이라고 부릅니다' },
          { from: 3 * BEAT, text: '걷어 내는 걸음이 많아 오래 걸립니다' },
          { from: 3 * BEAT + 60, text: '걸음을 건너뛰는 DDIM 이 이를 줄입니다' },
          { from: 4 * BEAT, text: '앞부분만 실행하고 새 사진으로 다시 만듭니다' },
          { from: 5 * BEAT, text: '이 정책이 Diffusion Policy 입니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '갈라진 시범', beats: SPLIT_BEATS, Scene: Split },
  { title: '단일 단계 생성', beats: ONE_BEATS, Scene: OneShot },
  { title: 'noise 추가', beats: SHAKE_BEATS, Scene: Shake },
  { title: '단계별 복원', beats: BACK_BEATS, Scene: Back },
  { title: '걸음이 작아야 하는 이유', beats: SMALL_BEATS, Scene: Small },
  { title: '로봇 적용', beats: ROBOT_BEATS, Scene: Robot },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function DdpmIntro() {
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
  component: DdpmIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
