import type { ReactElement } from 'react'
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole ros2_control lesson told without a number or a formula: a planner hands over a few spread-out points → nobody
// fills in the commands between them or watches whether the arm follows → a controller joins the points into a smooth path
// and cuts it into many small commands → a translator part talks to each robot's own language while a manager calls both
// on a steady beat → the arm is compared with the plan every beat and stopped, with a report, when it strays → the beat
// itself must be kept (real-time) → the same setup runs on a pretend arm, a simulated arm or the real arm, and only now
// the parts get their names. One beat is one caption; nothing moves that the caption does not talk about. The captions use
// the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

type Pt = [number, number]

const toPath = (pts: Pt[]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')

/** a Catmull-Rom curve through `pts`, sampled `per` times between neighbours */
function smooth(pts: Pt[], per: number): Pt[] {
  const out: Pt[] = []
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[Math.min(pts.length - 1, i + 2)]
    for (let k = 0; k < per; k++) {
      const t = k / per
      const t2 = t * t
      const t3 = t2 * t
      const c = (a: number, b: number, c2: number, d: number) =>
        0.5 * (2 * b + (-a + c2) * t + (2 * a - 5 * b + 4 * c2 - d) * t2 + (-a + 3 * b - 3 * c2 + d) * t3)
      out.push([c(p0[0], p1[0], p2[0], p3[0]), c(p0[1], p1[1], p2[1], p3[1])])
    }
  }
  out.push(pts[pts.length - 1])
  return out
}

// the planned points shared by the first two chapters: uneven on purpose so the straight version visibly kinks
const DOTS: Pt[] = [
  [70, 232],
  [180, 168],
  [290, 204],
  [400, 148],
  [510, 214],
  [620, 164],
  [730, 200],
]
const PER = 12
const CURVE = smooth(DOTS, PER)

const dot = (i: number, opacity = 1, lit = 0, r = 8) => (
  <circle key={i} cx={DOTS[i][0]} cy={DOTS[i][1]} r={r} fill={lit > 0 ? ANIM.accent : ANIM.card} stroke={ANIM.accent} strokeWidth={2} opacity={opacity} />
)

// ---------- chapter 1: the planned points ----------

const PLAN_BEATS = 5

function Plan({ f }: { f: number }) {
  const chip = beat(f, 0, 30)
  const tickIn = beat(f, 2, 40)
  const asks = beat(f, 3, 40)
  const ticks = Array.from({ length: 41 }, (_, i) => 70 + i * 16.5)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Chip x={40} y={56} w={130} h={40} label="계획 담당" size={16} opacity={chip} lit={fade(f, 0, 30) * (1 - beat(f, 1))} />
        {DOTS.map((_, i) => dot(i, fade(f, BEAT + i * 10, BEAT + i * 10 + 16)))}
        <g opacity={tickIn}>
          <text x={70} y={262} fill={ANIM.muted} fontSize={13}>
            팔이 기다리는 명령
          </text>
          {ticks.map((x, i) => (
            <line key={i} x1={x} y1={272} x2={x} y2={290} stroke={ANIM.muted} strokeWidth={2} />
          ))}
        </g>
        <g opacity={asks}>
          {DOTS.slice(0, -1).map((d, i) => (
            <text key={i} x={(d[0] + DOTS[i + 1][0]) / 2} y={(d[1] + DOTS[i + 1][1]) / 2 - 22} textAnchor="middle" fill={ANIM.object} fontSize={20} fontWeight={600}>
              ?
            </text>
          ))}
          <Chip x={640} y={56} w={120} h={40} label="팔" size={16} />
          <text x={700} y={118} textAnchor="middle" fill={ANIM.accent} fontSize={13}>
            계획대로 가나?
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇 팔이 움직일 길을 계획하는 담당이 있습니다' },
          { from: 1 * BEAT, text: '계획의 결과는 듬성듬성 찍은 점 목록입니다' },
          { from: 2 * BEAT, text: '그런데 팔은 점과 점 사이에서도 계속 새 명령을 기다립니다' },
          { from: 3 * BEAT, text: '점 사이를 채우는 일은 아직 맡은 곳이 없습니다' },
          { from: 4 * BEAT, text: '팔이 계획대로 가는지 지켜보는 일도 맡은 곳이 없습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: joining the points ----------

const JOIN_BEATS = 5

function Join({ f }: { f: number }) {
  const chip = beat(f, 0, 30)
  const straight = beat(f, 1, 50)
  const kink = beat(f, 1, 70)
  const curve = beat(f, 2, 60)
  const tick = (i: number) => fade(f, 3 * BEAT + i * 2, 3 * BEAT + i * 2 + 10)
  const focus = beat(f, 4)
  const tickIdx = CURVE.map((_, i) => i).filter((i) => i % 2 === 0)
  const between = (i: number) => i >= 2 * PER && i <= 3 * PER
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Chip x={300} y={52} w={200} h={40} label="점 사이를 잇는 담당" size={16} opacity={chip} lit={chip} />
        <g opacity={1 - curve * 0.75}>
          <Arrow d={toPath(DOTS)} t={straight} color={ANIM.object} width={2} head={false} />
        </g>
        <text x={DOTS[3][0]} y={DOTS[3][1] - 20} textAnchor="middle" fill={ANIM.object} fontSize={15} fontWeight={600} opacity={kink * (1 - curve)}>
          갑자기 꺾임
        </text>
        <Arrow d={toPath(CURVE)} t={curve} color={ANIM.accent} width={2.5} head={false} />
        {curve > 0.3 &&
          DOTS.map((d, i) => {
            const prev = DOTS[Math.max(0, i - 1)]
            const next = DOTS[Math.min(DOTS.length - 1, i + 1)]
            const dx = next[0] - prev[0]
            const dy = next[1] - prev[1]
            const len = Math.hypot(dx, dy)
            const ux = (dx / len) * 26
            const uy = (dy / len) * 26
            return <Arrow key={i} d={line(d[0] - ux, d[1] - uy, d[0] + ux, d[1] + uy)} t={curve} color={ANIM.muted} width={1.5} head={false} />
          })}
        {DOTS.map((_, i) => dot(i))}
        {tickIdx.map((i) => (
          <circle
            key={i}
            cx={CURVE[i][0]}
            cy={CURVE[i][1]}
            r={between(i) ? 3 + 0.8 * focus : 2.6}
            fill={between(i) && focus > 0.5 ? ANIM.accent : ANIM.muted}
            opacity={tick(i) * (between(i) ? 1 : 1 - focus * 0.55)}
          />
        ))}
        <g opacity={focus}>
          <path d={`M ${DOTS[2][0]} 268 L ${DOTS[2][0]} 276 L ${DOTS[3][0]} 276 L ${DOTS[3][0]} 268`} fill="none" stroke={ANIM.accent} strokeWidth={1.5} />
          <text x={(DOTS[2][0] + DOTS[3][0]) / 2} y={296} textAnchor="middle" fill={ANIM.accent} fontSize={13}>
            점 하나 사이의 명령
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '점 사이를 이어 주는 담당을 두면 됩니다' },
          { from: 1 * BEAT, text: '점만 직선으로 이으면 꺾이는 자리에서 팔이 갑자기 꺾입니다' },
          { from: 2 * BEAT, text: '점마다 움직이는 방향과 속도까지 정해 주면 매끄럽게 이을 수 있습니다' },
          { from: 3 * BEAT, text: '매끄러운 길 위에서 아주 잘게 나눈 명령을 하나씩 꺼냅니다' },
          { from: 4 * BEAT, text: '점 하나 사이에도 명령이 아주 많이 들어갑니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: talking to the robot ----------

const LINK_BEATS = 5

function Link({ f }: { f: number }) {
  const split = beat(f, 1, 40)
  const mid = beat(f, 2, 40)
  const swapA = fade(f, 3 * BEAT, 3 * BEAT + 20) * (1 - fade(f, 3 * BEAT + 60, 3 * BEAT + 80))
  const swapB = fade(f, 3 * BEAT + 60, 3 * BEAT + 80)
  const manager = beat(f, 4, 30)
  const order = fade(f, 4 * BEAT + 40, 4 * BEAT + 80)
  const one = 1 - split
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Chip x={60} y={138} w={140} h={50} label="명령 계산" size={17} opacity={fade(f, 0, 24)} lit={swapA + swapB > 0 ? 1 : 0} />
        {/* beat 0: one robot, one arrow */}
        <g opacity={one * (1 - mid)}>
          <Chip x={610} y={138} w={130} h={50} label="로봇" size={17} opacity={fade(f, 20, 44)} />
          <Arrow d={line(204, 163, 604, 163)} t={fade(f, 30, 90)} color={ANIM.accent} />
        </g>
        {/* beat 1: two robots, two languages */}
        <g opacity={split}>
          <Chip x={610} y={118} w={130} h={44} label="A 회사 팔" size={16} opacity={1} lit={swapA} />
          <Chip x={610} y={208} w={130} h={44} label="B 회사 팔" size={16} opacity={1} lit={swapB} />
          <g opacity={1 - mid}>
            <Arrow d={arc(204, 150, 604, 140, -20)} t={split} color={ANIM.accent} width={1.5} />
            <Arrow d={arc(204, 176, 604, 230, 20)} t={split} color={ANIM.object} width={1.5} />
            <text x={405} y={112} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
              A 의 말
            </text>
            <text x={405} y={268} textAnchor="middle" fill={ANIM.object} fontSize={14}>
              B 의 말
            </text>
          </g>
        </g>
        {/* beat 2..3: a translator for each */}
        <g opacity={mid}>
          <Chip x={335} y={118} w={130} h={44} label="A 통역" size={16} lit={swapA} />
          <Chip x={335} y={208} w={130} h={44} label="B 통역" size={16} lit={swapB} />
          <Arrow d={line(204, 160, 331, 142)} t={mid} color={swapA > 0.5 ? ANIM.accent : ANIM.muted} width={1.5} />
          <Arrow d={line(204, 178, 331, 228)} t={mid} color={swapB > 0.5 ? ANIM.accent : ANIM.muted} width={1.5} />
          <Arrow d={line(469, 140, 606, 140)} t={mid} color={swapA > 0.5 ? ANIM.accent : ANIM.muted} width={1.5} />
          <Arrow d={line(469, 230, 606, 230)} t={mid} color={swapB > 0.5 ? ANIM.accent : ANIM.muted} width={1.5} />
        </g>
        {/* beat 4: the manager */}
        <g opacity={manager}>
          <Chip x={300} y={58} w={200} h={34} label="순서를 부르는 관리자" size={14} lit={manager} />
          <Arrow d={arc(300, 76, 150, 134, -10)} t={manager} color={ANIM.accent} width={1.5} />
          <Arrow d={line(400, 96, 400, 114)} t={manager} color={ANIM.accent} width={1.5} />
          <text x={516} y={80} fill={ANIM.muted} fontSize={13} opacity={order}>
            읽고 → 계산하고 → 쓰기
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '계산한 명령은 로봇에게 보내야 비로소 팔이 움직입니다' },
          { from: 1 * BEAT, text: '그런데 로봇마다 알아듣는 방식이 다릅니다' },
          { from: 2 * BEAT, text: '그래서 로봇의 말로 바꿔 주는 통역 부분을 따로 둡니다' },
          { from: 3 * BEAT, text: '로봇이 바뀌어도 명령을 계산하는 쪽은 그대로 쓰고 통역만 바꿉니다' },
          { from: 4 * BEAT, text: '정해 둔 박자마다 두 쪽을 차례로 불러 주는 관리자가 있습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: noticing a stray ----------

const WATCH_BEATS = 6
const PLAN_X0 = 70
const PLAN_X1 = 730
const BAND = 20
const planY = (x: number) => 190 + 38 * Math.sin(((x - PLAN_X0) / (PLAN_X1 - PLAN_X0)) * Math.PI * 2)
const dev = (x: number) => 6 * Math.sin(x / 37) + (x > 420 ? (x - 420) * 0.26 : 0)
const ACTUAL: Pt[] = Array.from({ length: 133 }, (_, i) => {
  const x = PLAN_X0 + (i / 132) * (PLAN_X1 - PLAN_X0)
  return [x, planY(x) + dev(x)]
})
const PLAN_PTS: Pt[] = ACTUAL.map(([x]) => [x, planY(x)])
const STOP_IDX = ACTUAL.findIndex(([x], i) => i > 0 && Math.abs(dev(x)) > BAND)
const STOP_FRAC = STOP_IDX / 132

function Watch({ f }: { f: number }) {
  const prog = interpolate(f, [0, 2 * BEAT, 3 * BEAT, 3.6 * BEAT, 5 * BEAT, 6 * BEAT], [0, 0.3, 0.5, STOP_FRAC, STOP_FRAC, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
  const corridor = beat(f, 2, 50) * (1 - fade(f, 5 * BEAT, 5 * BEAT + 40))
  const stop = fade(f, 3.6 * BEAT, 3.6 * BEAT + 20) * (1 - fade(f, 5 * BEAT, 5 * BEAT + 30))
  const alert = beat(f, 4, 50)
  const none = fade(f, 5 * BEAT + 20, 5 * BEAT + 60)
  const upTo = (a: number, b: number) => ACTUAL.slice(Math.floor(a * 132), Math.ceil(b * 132) + 1)
  const pA = Math.min(prog / STOP_FRAC, 1)
  const pB = Math.max(0, (prog - STOP_FRAC) / (1 - STOP_FRAC))
  const top: Pt[] = PLAN_PTS.map(([x, y]) => [x, y - BAND])
  const bottom: Pt[] = PLAN_PTS.map(([x, y]) => [x, y + BAND]).reverse() as Pt[]
  const sx = ACTUAL[STOP_IDX][0]
  const sy = ACTUAL[STOP_IDX][1]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <path d={`${toPath(top)} ${toPath(bottom).replace('M', 'L')} Z`} fill={ANIM.accent} opacity={0.12 * corridor} />
        <Arrow d={toPath(PLAN_PTS)} t={fade(f, 0, 40)} color={ANIM.muted} width={1.5} head={false} />
        <Arrow d={toPath(upTo(0, STOP_FRAC))} t={pA} color={ANIM.accent} width={3} head={false} />
        {pB > 0 && <Arrow d={toPath(upTo(STOP_FRAC, 1))} t={pB} color={ANIM.object} width={3} head={false} />}
        <text x={PLAN_X0} y={300} textAnchor="start" fill={ANIM.muted} fontSize={13} opacity={fade(f, 20, 50)}>
          회색 = 계획, 파랑 = 실제 팔
        </text>
        <text x={PLAN_X0 + 160} y={268} fill={ANIM.accent} fontSize={14} opacity={corridor}>
          허용하는 폭
        </text>
        <g opacity={stop}>
          <circle cx={sx} cy={sy} r={10} fill="none" stroke={ANIM.object} strokeWidth={3} />
          <text x={sx} y={sy - 20} textAnchor="middle" fill={ANIM.object} fontSize={15} fontWeight={600}>
            멈춤
          </text>
        </g>
        <g opacity={alert * (1 - fade(f, 5 * BEAT, 5 * BEAT + 30))}>
          <Chip x={40} y={56} w={130} h={40} label="계획 담당" size={16} lit={alert} />
          <Arrow d={arc(sx - 14, sy - 10, 172, 90, -60)} t={alert} color={ANIM.object} width={2} />
          <text x={250} y={70} fill={ANIM.object} fontSize={14}>
            실패 알림
          </text>
        </g>
        <text x={400} y={290} textAnchor="middle" fill={ANIM.object} fontSize={14} opacity={none}>
          검사 없음
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '팔이 계획대로 가는지 박자마다 확인합니다' },
          { from: 1 * BEAT, text: '실제 팔은 계획에서 조금씩 벌어지기 마련입니다' },
          { from: 2 * BEAT, text: '허용하는 폭을 정해 두고, 그 안이면 괜찮다고 봅니다' },
          { from: 3 * BEAT, text: '폭을 벗어나면 그 자리에서 팔을 세웁니다' },
          { from: 4 * BEAT, text: '그리고 계획한 쪽에 실패했다고 알립니다' },
          { from: 5 * BEAT, text: '폭을 정해 두지 않으면 얼마나 벗어나도 검사하지 않습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: keeping the beat ----------

const BEAT_BEATS = 6
const TICK_X = Array.from({ length: 17 }, (_, i) => 60 + i * 42)
const JITTER = [0, 7, -9, 11, -6, 13, -10, 8, -12, 9, -7, 12, -9, 6, -11, 10, -5]
const GAP = [8, 9, 10, 11]

function Rhythm({ f }: { f: number }) {
  const cursor = fade(f, 0, BEAT)
  const shake = beat(f, 1, 40) * (1 - beat(f, 2, 30))
  const gap = beat(f, 2, 40) * (1 - beat(f, 4, 40))
  const lost = beat(f, 3, 40)
  const fixed = beat(f, 4, 40)
  const showTicks = (i: number) => fade(f, i * 4, i * 4 + 10)
  const gapIn = (i: number) => GAP.includes(i)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <text x={60} y={104} fill={ANIM.muted} fontSize={13}>
          박자
        </text>
        {TICK_X.map((x, i) => {
          const missing = gapIn(i) ? Math.max(gap, 0) * (1 - fixed) : 0
          const dx = JITTER[i] * shake
          const color = shake > 0.3 ? ANIM.object : gapIn(i) && fixed > 0.3 ? ANIM.accent : ANIM.text
          return <rect key={i} x={x + dx - 3} y={120} width={6} height={40} rx={2} fill={color} opacity={showTicks(i) * (1 - missing * 0.92)} />
        })}
        <circle cx={60 + cursor * 672} cy={112} r={5} fill={ANIM.accent} opacity={1 - fade(f, BEAT, BEAT + 10)} />
        {/* beat 2: something else holds the CPU */}
        <g opacity={gap * (1 - fixed)}>
          <Chip x={TICK_X[8] - 14} y={118} w={TICK_X[11] - TICK_X[8] + 28} h={44} label="다른 일" size={16} lit={0} fill={ANIM.card} />
        </g>
        {/* beat 3: nothing is sent where the beat was lost */}
        <g>
          {TICK_X.map((x, i) =>
            gapIn(i) ? (
              <text key={i} x={x} y={199} textAnchor="middle" fill={ANIM.object} fontSize={20} fontWeight={600} opacity={lost * (1 - fixed)}>
                ×
              </text>
            ) : (
              <Arrow key={i} d={line(x, 170, x, 206)} t={lost} color={ANIM.muted} width={1.5} />
            ),
          )}
          {GAP.map((i) => (
            <Arrow key={`g${i}`} d={line(TICK_X[i], 170, TICK_X[i], 206)} t={fixed} color={ANIM.accent} width={1.5} />
          ))}
          <rect x={52} y={212} width={680} height={30} rx={8} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} opacity={lost} />
          <text x={392} y={233} textAnchor="middle" fill={ANIM.text} fontSize={15} opacity={lost}>
            팔
          </text>
        </g>
        {/* beat 4: priority for the control loop */}
        <g opacity={fixed}>
          <Chip x={300} y={50} w={200} h={36} label="제어 담당 먼저" size={15} lit={1} />
          <Chip x={560} y={50} w={120} h={36} label="다른 일 나중" size={13} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '이 모든 일은 일정한 박자에 맞춰 되풀이됩니다' },
          { from: 1 * BEAT, text: '박자가 불규칙하면 팔의 움직임도 거칠어집니다' },
          { from: 2 * BEAT, text: '보통 컴퓨터는 다른 일에 밀려 제시간에 깨어나지 못할 때가 있습니다' },
          { from: 3 * BEAT, text: '밀려서 놓친 박자에는 팔에 새 명령이 가지 않습니다' },
          { from: 4 * BEAT, text: '그래서 제어 담당에게 먼저 일할 권리를 줍니다' },
          { from: 5 * BEAT, text: '제어 안에는 대기하는 계산을 넣지 않습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 6: practice arms, then the names ----------

const SWAP_BEATS = 8

function Swap({ f }: { f: number }) {
  const lefts = fade(f, 0, 30)
  const others = beat(f, 1, 40)
  const echo = beat(f, 2, 40)
  const nothing = beat(f, 3, 30)
  const recheck = beat(f, 4, 40)
  const names = beat(f, 5, 40)
  const real = ANIM.accent
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Chip x={50} y={140} w={190} h={50} label={names > 0.5 ? 'controller' : '점 잇는 담당'} size={names > 0.5 ? 16 : 17} opacity={lefts} />
        <Chip x={310} y={140} w={190} h={50} label={names > 0.5 ? 'hardware interface' : '통역'} size={names > 0.5 ? 15 : 17} opacity={lefts} lit={others} />
        <Arrow d={line(244, 165, 306, 165)} t={lefts} color={ANIM.muted} width={1.5} />
        {/* the three arms */}
        <Chip x={600} y={62} w={160} h={44} label="진짜 팔" size={16} opacity={fade(f, 20, 44)} lit={recheck} />
        <Arrow d={line(504, 160, 596, 92)} t={fade(f, 30, 80)} color={ANIM.muted} width={1.5} />
        <Chip x={600} y={142} w={160} h={44} label="시뮬레이터 속 팔" size={15} opacity={others} lit={recheck} />
        <Arrow d={line(504, 165, 596, 164)} t={others} color={ANIM.muted} width={1.5} />
        <Chip x={600} y={222} w={160} h={44} label="가짜 팔" size={16} opacity={others} lit={echo * (1 - recheck)} />
        <Arrow d={line(504, 172, 596, 240)} t={others} color={ANIM.muted} width={1.5} />
        {/* the pretend arm echoes the command back */}
        <g opacity={echo}>
          <Arrow d={arc(690, 270, 420, 196, 70)} t={echo} color={real} width={2} />
          <text x={560} y={296} textAnchor="middle" fill={real} fontSize={13}>
            명령을 그대로 돌려줌
          </text>
        </g>
        <text x={680} y={210} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={nothing * (1 - recheck)}>
          어긋남 없음
        </text>
        <text x={680} y={290} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={recheck}>
          연결만 확인
        </text>
        <g opacity={names}>
          <Chip x={290} y={58} w={230} h={36} label="controller_manager" size={15} lit={1} />
          <Arrow d={arc(290, 76, 160, 136, -20)} t={names} color={ANIM.accent} width={1.5} />
          <Arrow d={line(405, 98, 405, 136)} t={names} color={ANIM.accent} width={1.5} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '진짜 팔이 없어도 같은 설정을 미리 시험해 볼 수 있습니다' },
          { from: 1 * BEAT, text: '통역 부분만 바꿔 끼우면 시뮬레이터 속 팔도 가짜 팔도 움직일 수 있습니다' },
          { from: 2 * BEAT, text: '가짜 팔은 받은 명령을 그대로 자기 위치로 돌려줍니다' },
          { from: 3 * BEAT, text: '그래서 어긋나는 일이 전혀 없고, 연결이 맞는지만 확인됩니다' },
          { from: 4 * BEAT, text: '벗어남과 밀림은 시뮬레이터나 진짜 팔에서 다시 확인해야 합니다' },
          { from: 5 * BEAT, text: '점 잇는 담당은 controller 라고 부릅니다' },
          { from: 6 * BEAT, text: '통역은 hardware interface 입니다' },
          { from: 7 * BEAT, text: '관리자는 controller_manager 입니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '계획한 점', beats: PLAN_BEATS, Scene: Plan },
  { title: '점 사이 연결', beats: JOIN_BEATS, Scene: Join },
  { title: '로봇과 연결', beats: LINK_BEATS, Scene: Link },
  { title: '이탈 확인', beats: WATCH_BEATS, Scene: Watch },
  { title: '주기 유지', beats: BEAT_BEATS, Scene: Rhythm },
  { title: '바꿔 끼우기와 이름', beats: SWAP_BEATS, Scene: Swap },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function Ros2ControlIntro() {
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
  component: Ros2ControlIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
