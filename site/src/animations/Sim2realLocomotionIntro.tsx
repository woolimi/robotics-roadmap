import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole Sim-to-Real Locomotion lesson told without a single number or formula, on a four-legged robot that learns
// to walk: it practises in a virtual world because a real robot could never walk that much → the walking model reads
// sensor values, outputs a target angle per joint, and is scored → put on a real floor it slips, sags, tilts and shakes
// because the virtual world differs from the real one → the gaps are closed one by one: a model of the real motor, a
// floor whose grip changes every try (not too narrow, not too wide), sensor noise, terrain from easy to hard → a teacher
// that sees hidden information is copied by a student that sees only recent sensor records, and only the student goes
// onto the real robot; only in the last beat the name "reality gap" appears. One beat is one caption; nothing moves that
// the caption does not talk about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)
/** 1 while beats `a` up to (not including) `b` play, with soft edges */
const show = (f: number, a: number, b: number = a + 1) => within(f, a * BEAT, b * BEAT, 14)

const noise = (n: number) => {
  const v = Math.sin(n * 12.9898) * 43758.5453
  return v - Math.floor(v) - 0.5
}

/** a four-legged robot seen from the side; `ground` is the y of its feet */
function Robot({
  x,
  ground,
  s = 1,
  f = 0,
  walk = 1,
  tilt = 0,
  lower = 0,
  slip = 0,
  color = ANIM.text,
  opacity = 1,
  phase0 = 0,
}: {
  x: number
  ground: number
  s?: number
  f?: number
  walk?: number
  tilt?: number
  lower?: number
  slip?: number
  color?: string
  opacity?: number
  phase0?: number
}) {
  const bw = 110 * s
  const bh = 40 * s
  const leg = 52 * s
  const by = ground - leg - bh + lower
  const hips = [16, 38, 72, 94].map((v) => v * s)
  const phases = [0, Math.PI, Math.PI, 0]
  return (
    <g opacity={opacity} transform={`rotate(${tilt} ${x + bw / 2} ${ground})`}>
      {hips.map((h, i) => {
        const t = f * 0.2 + phases[i] + phase0
        const near = i === 1 || i === 3
        const hx = x + h
        const hy = by + bh - 4 * s
        const fx = hx + Math.sin(t) * 10 * s * walk + (near ? slip : 0)
        const fy = ground - Math.max(0, Math.cos(t)) * 9 * s * walk
        const kx = (hx + fx) / 2 + 9 * s + lower * 0.8
        const ky = (hy + fy) / 2
        return (
          <g key={i} opacity={near ? 1 : 0.5}>
            <path d={`M ${hx} ${hy} L ${kx} ${ky} L ${fx} ${fy}`} fill="none" stroke={near ? color : ANIM.muted} strokeWidth={4 * s} strokeLinecap="round" strokeLinejoin="round" />
            <circle cx={fx} cy={fy} r={3 * s} fill={near ? color : ANIM.muted} />
          </g>
        )
      })}
      <rect x={x} y={by} width={bw} height={bh} rx={10 * s} fill={ANIM.card} stroke={color} strokeWidth={2} />
      <rect x={x + bw - 6 * s} y={by + 4 * s} width={20 * s} height={16 * s} rx={4 * s} fill={ANIM.card} stroke={color} strokeWidth={2} />
    </g>
  )
}

const Svg = ({ children }: { children: React.ReactNode }) => (
  <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
    {children}
  </svg>
)

// ---------- chapter 1: practise in a virtual world ----------

const VIRTUAL_BEATS = 4

function Virtual({ f }: { f: number }) {
  const minis = [0, 1, 2, 3, 4, 5].map((i) => ({ cx: 200 + (i % 3) * 200, ground: i < 3 ? 190 : 272, fallen: i === 1 || i === 4 }))
  const realBar = 0.05 * fade(f, 2 * BEAT + 20, 3 * BEAT)
  return (
    <>
      <Svg>
        <g opacity={show(f, 0, 3)}>
          <rect x={60} y={64} width={680} height={232} rx={14} fill="none" stroke={ANIM.border} strokeWidth={1.5} />
          <text x={78} y={90} fill={ANIM.muted} fontSize={14}>
            컴퓨터 속 가상 세계
          </text>
        </g>
        <g opacity={show(f, 0)}>
          <line x1={80} y1={262} x2={720} y2={262} stroke={ANIM.border} strokeWidth={2} />
          <Robot x={328} ground={262} s={1.3} f={f} />
        </g>
        <g opacity={show(f, 1)}>
          <line x1={80} y1={190} x2={720} y2={190} stroke={ANIM.border} strokeWidth={1.5} />
          <line x1={80} y1={272} x2={720} y2={272} stroke={ANIM.border} strokeWidth={1.5} />
          {minis.map((m, i) => (
            <Robot key={i} x={m.cx - 33} ground={m.ground} s={0.6} f={f} phase0={i * 1.3} walk={m.fallen ? 0 : 1} tilt={m.fallen ? 75 : 0} lower={m.fallen ? 8 : 0} color={m.fallen ? ANIM.object : ANIM.text} />
          ))}
        </g>
        <g opacity={show(f, 2)}>
          <text x={240} y={128} fill={ANIM.muted} fontSize={14}>
            연습한 양
          </text>
          <text x={80} y={166} fill={ANIM.text} fontSize={16}>
            가상 세계
          </text>
          <rect x={240} y={150} width={460} height={20} rx={8} fill={ANIM.card} stroke={ANIM.border} />
          <rect x={240} y={150} width={460 * fade(f, 2 * BEAT + 10, 2 * BEAT + 50)} height={20} rx={8} fill={ANIM.accent} />
          <text x={80} y={236} fill={ANIM.text} fontSize={16}>
            진짜 로봇 한 대
          </text>
          <rect x={240} y={220} width={460} height={20} rx={8} fill={ANIM.card} stroke={ANIM.border} />
          <rect x={240} y={220} width={Math.max(2, 460 * realBar)} height={20} rx={8} fill={ANIM.object} />
          <text x={240} y={268} fill={ANIM.muted} fontSize={13} opacity={beat(f, 2) * fade(f, 2 * BEAT + 60, 2 * BEAT + 90)}>
            아직 한참 남았습니다
          </text>
        </g>
        <g opacity={show(f, 3, 4)}>
          <rect x={40} y={64} width={300} height={232} rx={14} fill="none" stroke={ANIM.border} strokeWidth={1.5} />
          <text x={58} y={90} fill={ANIM.muted} fontSize={14}>
            가상 세계
          </text>
          <line x1={60} y1={262} x2={320} y2={262} stroke={ANIM.border} strokeWidth={2} />
          <Robot x={135} ground={262} s={1} f={f} />
          <rect x={460} y={64} width={300} height={232} rx={14} fill="none" stroke={ANIM.border} strokeWidth={1.5} />
          <text x={478} y={90} fill={ANIM.muted} fontSize={14}>
            진짜 세계
          </text>
          <line x1={480} y1={262} x2={740} y2={262} stroke={ANIM.border} strokeWidth={2} />
          <Robot x={555} ground={262} s={1} f={f} walk={0} color={ANIM.accent} />
          <Arrow d={line(352, 180, 448, 180)} t={fade(f, 3 * BEAT + 30, 3 * BEAT + 70)} color={ANIM.accent} />
          <text x={400} y={166} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={fade(f, 3 * BEAT + 40, 3 * BEAT + 70)}>
            배운 걸음
          </text>
        </g>
      </Svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '4족 로봇이 걷는 법을 배우게 하려 합니다' },
          { from: 0 * BEAT + 60, text: '먼저 컴퓨터 속 가상 세계에서 연습합니다' },
          { from: 1 * BEAT, text: '가상 세계에서는 아주 많은 로봇이 동시에 걷고 넘어지며 배울 수 있습니다' },
          { from: 2 * BEAT, text: '진짜 로봇 한 대로 같은 양을 연습하려면 끝도 없이 걷고 넘어져야 합니다' },
          { from: 3 * BEAT, text: '그래서 걸음은 가상 세계에서 배우고, 배운 결과만 진짜 로봇에 옮깁니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: how a walk is made ----------

const PIPE_BEATS = 5
const PIPE = [
  { x: 40, name: '센서 값', sub: '기울기·관절 각도' },
  { x: 230, name: '모델', sub: '다음 동작 결정' },
  { x: 420, name: '목표 각도', sub: '관절이 갈 자리' },
  { x: 610, name: '모터', sub: '관절을 돌림' },
]

function Pipeline({ f }: { f: number }) {
  const chipIn = (i: number) => beat(f, i, 30)
  const arrowT = (i: number) => fade(f, i * BEAT + 20, i * BEAT + 60)
  const score = beat(f, 4, 40)
  return (
    <>
      <Svg>
        {PIPE.map((p, i) => (
          <g key={p.name}>
            <Chip x={p.x} y={90} w={140} h={60} label={p.name} size={19} opacity={chipIn(i)} lit={Math.min(chipIn(i), 1 - (i < 3 ? beat(f, i + 1, 30) : 0))} />
            <text x={p.x + 70} y={172} textAnchor="middle" fill={ANIM.muted} fontSize={12} opacity={chipIn(i)}>
              {p.sub}
            </text>
            {i > 0 && <Arrow d={line(PIPE[i - 1].x + 144, 120, p.x - 6, 120)} t={arrowT(i)} color={ANIM.accent} width={2} />}
          </g>
        ))}
        <g opacity={score}>
          <Arrow d={line(680, 180, 680, 214)} t={score} color={ANIM.muted} width={1.5} />
          <text x={40} y={236} fill={ANIM.text} fontSize={16}>
            걸음의 점수
          </text>
          <rect x={170} y={222} width={560} height={18} rx={8} fill={ANIM.card} stroke={ANIM.border} />
          <rect x={170} y={222} width={560 * 0.8 * score} height={18} rx={8} fill={ANIM.accent} />
          <rect x={170 + 560 * 0.62} y={222} width={560 * 0.18 * score} height={18} rx={0} fill={ANIM.object} />
          <text x={170 + 560 * 0.3} y={264} textAnchor="middle" fill={ANIM.accent} fontSize={13}>
            잘 걸어서 받은 점수
          </text>
          <text x={170 + 560 * 0.71} y={264} textAnchor="middle" fill={ANIM.object} fontSize={13}>
            깎인 점수
          </text>
        </g>
      </Svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇이 아는 것은 센서가 읽은 몸의 기울기와 관절의 각도입니다' },
          { from: 1 * BEAT, text: '이 값을 보고 모델이 다음 동작을 정합니다' },
          { from: 2 * BEAT, text: '모델이 내는 것은 관절마다 "여기까지 돌려라" 는 목표 각도입니다' },
          { from: 3 * BEAT, text: '모터가 관절을 그 목표 쪽으로 돌려 로봇이 움직입니다' },
          { from: 4 * BEAT, text: '잘 걸으면 점수를 얻고, 몸이 흔들리거나 힘을 낭비하면 점수가 깎입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: on a real floor ----------

const FAIL_BEATS = 5

function Fail({ f }: { f: number }) {
  const drop = fade(f, 0, 40)
  const bars = show(f, 1, 2)
  const slipAmt = fade(f, BEAT + 10, BEAT + 50)
  const sag = fade(f, 2 * BEAT + 10, 2 * BEAT + 50) * show(f, 2, 3)
  const inB3 = f >= 3 * BEAT && f < 4 * BEAT
  const sway = inB3 ? 14 * Math.sin((f - 3 * BEAT) * 0.12) * fade(f, 3 * BEAT, 3 * BEAT + 60) : 0
  const inB4 = f >= 4 * BEAT
  const shake = inB4 ? 3 * Math.sin(f * 1.3) : 0
  const rightTilt = f < 2 * BEAT ? -9 * slipAmt : sway + shake
  const rightLower = f >= 2 * BEAT && f < 3 * BEAT ? 12 * sag : 0
  const rightSlip = f < 2 * BEAT ? -14 * slipAmt * Math.max(0, Math.sin(f * 0.2) + 0.5) : 0
  const rightWalk = f < BEAT ? 0 : 1
  const gx = 465
  const gripLeft = 250 * 0.85
  const gripRight = 250 * 0.4
  const push = 250 * 0.6
  const bar = (x0: number, grip: number, slips: boolean) => (
    <g>
      <text x={x0 - 73} y={262} fill={ANIM.muted} fontSize={12}>
        잡는 힘
      </text>
      <rect x={x0} y={252} width={250} height={12} rx={5} fill={ANIM.card} stroke={ANIM.border} />
      <rect x={x0} y={252} width={grip * bars} height={12} rx={5} fill={ANIM.muted} />
      <line x1={x0 + push} y1={244} x2={x0 + push} y2={272} stroke={slips ? ANIM.object : ANIM.accent} strokeWidth={3} />
      <text x={x0 + push} y={286} textAnchor="middle" fill={slips ? ANIM.object : ANIM.accent} fontSize={12}>
        미는 힘
      </text>
    </g>
  )
  return (
    <>
      <Svg>
        <rect x={40} y={64} width={350} height={232} rx={14} fill="none" stroke={ANIM.border} strokeWidth={1.5} />
        <rect x={410} y={64} width={350} height={232} rx={14} fill="none" stroke={ANIM.border} strokeWidth={1.5} />
        <text x={58} y={90} fill={ANIM.muted} fontSize={14}>
          가상 세계
        </text>
        <text x={428} y={90} fill={ANIM.muted} fontSize={14}>
          진짜 바닥
        </text>
        <line x1={60} y1={215} x2={370} y2={215} stroke={ANIM.border} strokeWidth={2} />
        <line x1={430} y1={215} x2={740} y2={215} stroke={ANIM.border} strokeWidth={2} />
        <Robot x={165} ground={215} s={0.9} f={f} />
        {/* the height the robot was taught, shown while it sags */}
        <rect x={gx + 40} y={215 - 47 - 36} width={99} height={36} rx={9} fill="none" stroke={ANIM.muted} strokeDasharray="5 5" opacity={show(f, 2, 3)} />
        <Robot x={gx + 40} ground={215} s={0.9} f={f} walk={rightWalk} tilt={rightTilt} lower={rightLower} slip={rightSlip} color={ANIM.accent} opacity={drop} />
        <g opacity={bars}>
          {bar(60 + 85, gripLeft, false)}
          {bar(gx - 30 + 85 - 10, gripRight, true)}
        </g>
        <g opacity={beat(f, 4, 30)}>
          <text x={640} y={130 + 4 * Math.sin(f * 1.7)} textAnchor="middle" fill={ANIM.text} fontSize={13}>
            센서 값 흔들림
          </text>
          <text x={640} y={252 + 4 * Math.sin(f * 1.9 + 1)} textAnchor="middle" fill={ANIM.object} fontSize={13}>
            모터 반응이 다름
          </text>
        </g>
        <g opacity={show(f, 3, 4) * 0.9}>
          <text x={590} y={100} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            바로잡는 명령이 늦게 닿음
          </text>
        </g>
      </Svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '가상 세계에서 잘 걷던 로봇을 진짜 바닥에 내려놓아 봅시다' },
          { from: 1 * BEAT, text: '진짜 바닥은 더 미끄러워서, 발이 미는 힘을 바닥이 다 잡아 주지 못합니다' },
          { from: 2 * BEAT, text: '몸이 계산보다 무거우면 다리가 더 접혀서 자세가 낮아집니다' },
          { from: 3 * BEAT, text: '명령이 모터에 늦게 닿으니, 기울어진 몸을 바로잡는 때도 늦습니다' },
          { from: 4 * BEAT, text: '센서 값은 흔들리고, 모터도 가상 세계의 계산과 다르게 힘을 냅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: closing the gaps ----------

const FILL_BEATS = 7
const STRIPS = [
  { x: 70, grip: 0.35, name: '아주 미끄러움' },
  { x: 300, grip: 0.55, name: '보통' },
  { x: 530, grip: 0.95, name: '잘 잡힘' },
]

function Fill({ f }: { f: number }) {
  const dotsX = 280 * fade(f, BEAT + 10, BEAT + 60)
  const slips = beat(f, 5, 30)
  const rows = [
    { y: 100, name: '너무 좁게', x1: 360, x2: 480, verdict: '미끄러짐', color: ANIM.object },
    { y: 165, name: '알맞게', x1: 250, x2: 470, verdict: '버팀', color: ANIM.accent },
    { y: 230, name: '너무 넓게', x1: 215, x2: 690, verdict: '느림', color: ANIM.muted },
  ]
  return (
    <>
      <Svg>
        {/* beats 0-2: the motor */}
        <g opacity={show(f, 0, 3)}>
          <Chip x={40} y={100} w={170} h={70} label="진짜 모터" lit={beat(f, 0) * (1 - beat(f, 1))} opacity={beat(f, 0, 30)} />
          <Chip x={315} y={100} w={170} h={70} label="모터 흉내 모델" lit={beat(f, 1) * (1 - beat(f, 2))} opacity={beat(f, 1, 30)} size={17} />
          <Chip x={590} y={100} w={170} h={70} label="가상 세계의 모터" lit={beat(f, 2)} opacity={beat(f, 2, 30)} size={16} />
          <Arrow d={line(214, 135, 311, 135)} t={fade(f, BEAT + 10, BEAT + 50)} color={ANIM.accent} />
          <Arrow d={line(489, 135, 586, 135)} t={fade(f, 2 * BEAT + 10, 2 * BEAT + 50)} color={ANIM.accent} />
          <g opacity={show(f, 0, 2)}>
            {[0, 1, 2, 3, 4].map((i) => (
              <circle key={i} cx={60 + i * 32 + dotsX} cy={210 + 8 * Math.sin(i * 1.7)} r={5} fill={ANIM.accent} />
            ))}
            <text x={60 + dotsX} y={244} fill={ANIM.muted} fontSize={13}>
              재서 기록한 반응
            </text>
          </g>
        </g>
        {/* beats 3-5: floors */}
        <g opacity={show(f, 3)}>
          <text x={200} y={108} fill={ANIM.muted} fontSize={13}>
            막대 = 바닥이 잡아 주는 힘, 선 = 발이 미는 힘
          </text>
          <rect x={200} y={150} width={400} height={16} rx={6} fill={ANIM.card} stroke={ANIM.border} />
          <rect x={200} y={150} width={400 * 0.75} height={16} rx={6} fill={ANIM.muted} />
          <line x1={200 + 400 * 0.62} y1={136} x2={200 + 400 * 0.62} y2={180} stroke={ANIM.text} strokeWidth={3} />
          <line x1={200} y1={206} x2={600} y2={206} stroke={ANIM.border} strokeWidth={2} />
          <text x={400} y={230} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            한 가지 바닥
          </text>
        </g>
        <g opacity={show(f, 4, 6)}>
          <text x={70} y={108} fill={ANIM.muted} fontSize={13}>
            막대 = 바닥이 잡아 주는 힘, 선 = 발이 미는 힘
          </text>
          {STRIPS.map((s) => (
            <g key={s.name}>
              <rect x={s.x} y={150} width={200} height={12} rx={5} fill={ANIM.card} stroke={ANIM.border} />
              <rect x={s.x} y={150} width={200 * s.grip} height={12} rx={5} fill={ANIM.muted} />
              <line x1={s.x} y1={196} x2={s.x + 200} y2={196} stroke={ANIM.border} strokeWidth={2} />
              <text x={s.x + 100} y={218} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
                {s.name}
              </text>
              <line x1={s.x + 200 * 0.62} y1={138} x2={s.x + 200 * 0.62} y2={174} stroke={slips * (s.grip < 0.62 ? 1 : 0) > 0.5 ? ANIM.object : ANIM.text} strokeWidth={3} />
              <line x1={s.x + 200 * 0.3} y1={138} x2={s.x + 200 * 0.3} y2={174} stroke={ANIM.accent} strokeWidth={3} opacity={slips} />
            </g>
          ))}
          <g opacity={slips}>
            <text x={70} y={262} fill={ANIM.text} fontSize={13}>
              | 빠른 걸음의 힘
            </text>
            <text x={230} y={262} fill={ANIM.accent} fontSize={13}>
              | 조심스러운 걸음의 힘
            </text>
          </g>
        </g>
        {/* beat 6: the range */}
        <g opacity={show(f, 6, 7)}>
          <line x1={300} y1={84} x2={300} y2={262} stroke={ANIM.muted} strokeDasharray="5 5" />
          <text x={300} y={78} textAnchor="middle" fill={ANIM.text} fontSize={13}>
            진짜 바닥
          </text>
          {rows.map((r, i) => {
            const t = fade(f, 6 * BEAT + 15 + i * 25, 6 * BEAT + 45 + i * 25)
            return (
              <g key={r.name} opacity={t}>
                <text x={60} y={r.y + 14} fill={ANIM.text} fontSize={15}>
                  {r.name}
                </text>
                <rect x={r.x1} y={r.y} width={(r.x2 - r.x1) * t} height={18} rx={6} fill="none" stroke={r.color} strokeWidth={2} />
                <text x={706} y={r.y + 14} fill={r.color} fontSize={13}>
                  {r.verdict}
                </text>
              </g>
            )
          })}
        </g>
      </Svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '먼저 모터입니다. 진짜 모터에 여러 목표를 주고 낸 힘을 재서 기록합니다' },
          { from: 1 * BEAT, text: '이 기록으로 진짜 모터가 어떻게 반응하는지 배우는 모델을 만듭니다' },
          { from: 2 * BEAT, text: '그 모델을 가상 모터로 쓰면, 가상 모터도 진짜처럼 반응합니다' },
          { from: 3 * BEAT, text: '한 가지 바닥에서만 연습하면, 그 바닥에서 가장 빠른 걸음을 고릅니다' },
          { from: 4 * BEAT, text: '그래서 연습할 때마다 바닥의 미끄러운 정도를 바꿔 뽑습니다' },
          { from: 5 * BEAT, text: '그러면 빠른 걸음은 미끄러운 바닥에서 넘어집니다' },
          { from: 5 * BEAT + 60, text: '조심스러운 걸음의 점수가 높아집니다' },
          { from: 6 * BEAT, text: '진짜 바닥이 범위 안에 들어오되, 지나치게 넓지 않게 잡습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: noise and terrain ----------

const NT_BEATS = 4

function NoiseTerrain({ f }: { f: number }) {
  const xs = Array.from({ length: 56 }, (_, i) => 70 + i * 12)
  const clean = (x: number) => 170 + 30 * Math.sin(x / 60)
  const pathOf = (fn: (x: number, i: number) => number) => xs.map((x, i) => `${i ? 'L' : 'M'} ${x} ${fn(x, i)}`).join(' ')
  const cleanPath = pathOf((x) => clean(x))
  const noisyPath = pathOf((x, i) => clean(x) + noise(i + 1) * 36)
  const sensitive = pathOf((_x, i) => 132 + (i % 2 ? 22 : -22) * (0.6 + noise(i + 5) + 0.5))
  const calm = pathOf((_x, i) => 232 + noise(i + 9) * 10)
  const profiles = [4, 12, 24, 38]
  const profile = (x0: number, h: number) => {
    let d = `M ${x0} 262`
    for (let k = 0; k < 3; k++) d += ` L ${x0 + k * 50} ${262 - k * h} L ${x0 + k * 50 + 50} ${262 - k * h}`
    return d
  }
  return (
    <>
      <Svg>
        <g opacity={show(f, 0)}>
          <path d={cleanPath} fill="none" stroke={ANIM.muted} strokeWidth={2.5} />
          <path d={noisyPath} fill="none" stroke={ANIM.accent} strokeWidth={2} opacity={fade(f, 40, 90)} />
          <text x={70} y={96} fill={ANIM.muted} fontSize={14}>
            가상 센서 값
          </text>
          <text x={70} y={264} fill={ANIM.accent} fontSize={14} opacity={fade(f, 50, 90)}>
            잡음을 섞은 값
          </text>
        </g>
        <g opacity={show(f, 1)}>
          <text x={70} y={64} fill={ANIM.muted} fontSize={14}>
            같은 잡음에 대한 반응
          </text>
          <path d={sensitive} fill="none" stroke={ANIM.object} strokeWidth={2} />
          <path d={calm} fill="none" stroke={ANIM.accent} strokeWidth={2} />
          <text x={70} y={196} fill={ANIM.object} fontSize={14}>
            크게 반응 → 점수가 깎임
          </text>
          <text x={70} y={268} fill={ANIM.accent} fontSize={14}>
            차분하게 반응 → 점수 유지
          </text>
        </g>
        <g opacity={show(f, 2)}>
          <path d="M 80 262 L 360 262 L 360 212 L 480 212 L 480 162 L 600 162 L 600 112 L 740 112" fill="none" stroke={ANIM.muted} strokeWidth={2.5} />
          <Robot x={190} ground={262} s={0.9} walk={0} tilt={70} lower={8} color={ANIM.object} />
          <text x={400} y={88} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            처음부터 어려운 지형
          </text>
        </g>
        <g opacity={show(f, 3, 4)}>
          {profiles.map((h, k) => (
            <g key={k}>
              <path d={profile(60 + k * 180, h)} fill="none" stroke={ANIM.muted} strokeWidth={2.5} />
              <Robot x={60 + k * 180 + 10} ground={262} s={0.45} walk={1} f={f} opacity={fade(f, 3 * BEAT + 10 + k * 24, 3 * BEAT + 34 + k * 24)} color={ANIM.accent} />
            </g>
          ))}
          <text x={60} y={296} fill={ANIM.muted} fontSize={13}>
            쉬움
          </text>
          <text x={700} y={296} fill={ANIM.muted} fontSize={13}>
            어려움
          </text>
        </g>
      </Svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '센서 값은 진짜로는 늘 흔들립니다' },
          { from: 0 * BEAT + 60, text: '그래서 연습 때부터 일부러 잡음을 섞습니다' },
          { from: 1 * BEAT, text: '작은 흔들림에 크게 반응하는 모델은 점수를 잃고, 차분한 걸음을 배웁니다' },
          { from: 2 * BEAT, text: '지형도 처음부터 어렵게 두면, 걷는 법을 찾기도 전에 넘어집니다' },
          { from: 3 * BEAT, text: '쉬운 땅에서 시작해, 잘 걷는 로봇만 한 단계씩 어려운 땅으로 옮깁니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 6: teacher and student ----------

const TS_BEATS = 6

function TeacherStudent({ f }: { f: number }) {
  const dim = 1 - 0.65 * beat(f, 4, 30)
  const cells = 8
  const cell = (i: number) => fade(f, 2 * BEAT + 20 + i * 8, 2 * BEAT + 34 + i * 8)
  const hot = beat(f, 3, 30)
  return (
    <>
      <Svg>
        <g opacity={show(f, 0, 5)}>
          <g opacity={dim * beat(f, 0, 30)}>
            <Chip x={40} y={100} w={150} h={56} label="숨은 정보" />
            <text x={115} y={178} textAnchor="middle" fill={ANIM.muted} fontSize={12}>
              바닥 미끄러움, 지형 높이
            </text>
          </g>
          <Chip x={610} y={100} w={150} h={56} label="진짜 로봇" lit={beat(f, 4, 30)} />
          <g opacity={show(f, 0)}>
            <line x1={200} y1={128} x2={600} y2={128} stroke={ANIM.border} strokeWidth={2} strokeDasharray="6 6" />
            <text x={400} y={120} textAnchor="middle" fill={ANIM.object} fontSize={26}>
              ✕
            </text>
            <text x={400} y={160} textAnchor="middle" fill={ANIM.object} fontSize={14}>
              재는 센서가 없음
            </text>
          </g>
          <g opacity={dim * beat(f, 1, 30)}>
            <Chip x={250} y={100} w={130} h={56} label="선생" lit={0.6 * (1 - beat(f, 2))} />
            <Arrow d={line(194, 128, 246, 128)} t={fade(f, BEAT + 20, BEAT + 55)} color={ANIM.accent} />
          </g>
          <g opacity={beat(f, 2, 30)}>
            <Chip x={440} y={100} w={130} h={56} label="학생" lit={0.6} />
            <Arrow d={line(384, 128, 436, 128)} t={fade(f, 2 * BEAT + 10, 2 * BEAT + 45)} color={ANIM.accent} />
            <text x={410} y={92} textAnchor="middle" fill={ANIM.accent} fontSize={13}>
              정답 동작
            </text>
            <text x={505} y={196} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
              센서의 최근 기록
            </text>
            {Array.from({ length: cells }, (_, i) => {
              const marked = i === 4 || i === 5
              return (
                <rect key={i} x={425 + i * 20} y={204} width={18} height={26} rx={4} fill={marked && hot > 0 ? ANIM.object : ANIM.card} stroke={ANIM.border} opacity={cell(i)} />
              )
            })}
          </g>
          <g opacity={hot}>
            <text x={525} y={262} textAnchor="middle" fill={ANIM.object} fontSize={13}>
              발이 평소보다 많이 밀림
            </text>
            <Chip x={440} y={272} w={130} h={30} label="미끄러운 바닥?" size={13} color={ANIM.object} />
          </g>
          <Arrow d={line(574, 128, 606, 128)} t={fade(f, 4 * BEAT + 10, 4 * BEAT + 45)} color={ANIM.accent} width={3} />
        </g>
        <g opacity={show(f, 5, 6)}>
          <Chip x={60} y={140} w={190} h={80} label="가상 세계" size={22} />
          <Chip x={550} y={140} w={190} h={80} label="진짜 세계" size={22} lit={beat(f, 5, 60)} />
          <line x1={262} y1={180} x2={538} y2={180} stroke={ANIM.object} strokeWidth={2} strokeDasharray="6 6" opacity={fade(f, 5 * BEAT, 5 * BEAT + 30)} />
          <text x={400} y={206} textAnchor="middle" fill={ANIM.object} fontSize={17} opacity={fade(f, 5 * BEAT + 20, 5 * BEAT + 50)}>
            reality gap
          </text>
          <Arrow d={arc(250, 140, 550, 140, -80)} t={fade(f, 5 * BEAT + 60, 5 * BEAT + 100)} color={ANIM.accent} width={3} />
          <text x={400} y={88} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={fade(f, 5 * BEAT + 80, 5 * BEAT + 110)}>
            차이를 메워 옮긴 걸음
          </text>
        </g>
      </Svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '바닥이 얼마나 미끄러운지 알면 좋지만 진짜 로봇에는 재는 센서가 없습니다' },
          { from: 1 * BEAT, text: '그래서 가상 세계에서는 숨은 정보까지 다 보는 선생을 먼저 키웁니다' },
          { from: 2 * BEAT, text: '다음은 학생입니다' },
          { from: 2 * BEAT + 60, text: '센서의 최근 기록만 보고 선생과 같은 동작을 내도록 따라 배웁니다' },
          { from: 3 * BEAT, text: '발이 평소보다 많이 밀린 기록으로 학생은 바닥을 짐작합니다' },
          { from: 4 * BEAT, text: '진짜 로봇에 올라가는 것은 학생입니다' },
          { from: 4 * BEAT + 60, text: '이 방식을 teacher-student 학습이라 부릅니다' },
          { from: 5 * BEAT, text: '가상과 진짜의 이 차이를 reality gap 이라 부릅니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '가상 세계', beats: VIRTUAL_BEATS, Scene: Virtual },
  { title: '걸음의 구성', beats: PIPE_BEATS, Scene: Pipeline },
  { title: '진짜 바닥에서의 실패', beats: FAIL_BEATS, Scene: Fail },
  { title: '차이 보정', beats: FILL_BEATS, Scene: Fill },
  { title: '잡음과 지형', beats: NT_BEATS, Scene: NoiseTerrain },
  { title: '선생과 학생', beats: TS_BEATS, Scene: TeacherStudent },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function Sim2realLocomotionIntro() {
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
  component: Sim2realLocomotionIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
