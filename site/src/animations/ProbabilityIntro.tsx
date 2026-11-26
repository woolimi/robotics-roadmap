import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole Probability lesson told without a single number or formula, following one distance sensor that reads the same
// wall again and again: readings that never repeat → the middle (mean) and the width of the scatter (standard deviation) →
// the bell shape and how far from the middle almost every reading lands (Gaussian, safety margin) → averaging narrows the
// scatter but a one-sided error (bias) stays → two values that drift together make a tilted ellipse (covariance) → a door
// detector whose "door" signals raise the robot's belief step by step (Bayes rule), repeated while moving (Kalman filter).
// One beat is one caption; nothing moves that the caption does not talk about. Quantities are shown by bar length, curve
// width and dot position, never by digits. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

// ---------- shared pieces ----------

// ten readings of the same wall, as how far each lies from the middle; two pairs repeat, so those dots stack
const DEV = [1, -3, 3, 0, -1, -3, 1, 3, -1, 0]

/** where each reading sits: x from its deviation, y stacked above the baseline when two share a value */
function readings(cx: number, baseY: number, scale: number, r: number) {
  const seen: Record<number, number> = {}
  return DEV.map((d, i) => {
    const stack = seen[d] ?? 0
    seen[d] = stack + 1
    return { i, d, x: cx + d * scale, y: baseY - r - 1 - stack * (2 * r + 1) }
  })
}

/** a bell curve as an open path; `sigma` is its width in px, `height` its peak in px */
function bell(cx: number, baseY: number, sigma: number, height: number, reach = 4.5) {
  const pts: string[] = []
  for (let k = 0; k <= 72; k++) {
    const dx = ((k / 72) * 2 - 1) * reach * sigma
    pts.push(`${k === 0 ? 'M' : 'L'} ${(cx + dx).toFixed(1)} ${(baseY - height * Math.exp(-0.5 * (dx / sigma) ** 2)).toFixed(1)}`)
  }
  return pts.join(' ')
}

/** the area under the bell between -k and +k widths of the middle */
function bellArea(cx: number, baseY: number, sigma: number, height: number, k: number) {
  const pts: string[] = [`M ${cx - k * sigma} ${baseY}`]
  for (let j = 0; j <= 48; j++) {
    const dx = ((j / 48) * 2 - 1) * k * sigma
    pts.push(`L ${(cx + dx).toFixed(1)} ${(baseY - height * Math.exp(-0.5 * (dx / sigma) ** 2)).toFixed(1)}`)
  }
  pts.push(`L ${cx + k * sigma} ${baseY} Z`)
  return pts.join(' ')
}

// ---------- chapter 1: a sensor that never repeats ----------

const SENSE_BEATS = 5

function Shaky({ f }: { f: number }) {
  const robotIn = beat(f, 0, 30)
  const dotsFrom = BEAT + 10
  const stay = beat(f, 2)
  const ask = beat(f, 3)
  const named = beat(f, 4)
  const drive = fade(f, 3 * BEAT + 10, 3 * BEAT + 100)
  const robotX = 60 + 330 * drive
  const dots = readings(400, 215, 24, 8)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Chip x={robotX} y={110} label="로봇" opacity={robotIn} lit={stay * (1 - ask)} />
        <rect x={690} y={70} width={12} height={150} rx={3} fill={ANIM.muted} opacity={robotIn * (0.6 + 0.4 * stay)} />
        <text x={696} y={242} textAnchor="middle" fill={ANIM.muted} fontSize={14} opacity={robotIn}>
          벽
        </text>
        <Arrow d={line(robotX + 98, 133, 682, 133)} t={fade(f, 20, 60)} color={ANIM.accent} />
        <text x={400} y={108} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={fade(f, 50, 70) * (1 - ask)}>
          거리 센서
        </text>
        {/* beat 1: the readings, one by one */}
        {dots.map((p) => (
          <circle key={p.i} cx={p.x} cy={p.y} r={8} fill={named > 0 ? ANIM.accent : ANIM.muted} opacity={fade(f, dotsFrom + p.i * 8, dotsFrom + p.i * 8 + 12)} />
        ))}
        <line x1={250} y1={217} x2={550} y2={217} stroke={ANIM.border} strokeWidth={2} opacity={beat(f, 1)} />
        <text x={400} y={246} textAnchor="middle" fill={ANIM.muted} fontSize={14} opacity={beat(f, 1) * (1 - named)}>
          읽은 값
        </text>
        {/* beat 3: where should it stop? */}
        <g opacity={ask}>
          <line x1={560} y1={112} x2={560} y2={156} stroke={ANIM.accent} strokeWidth={1.5} strokeDasharray="4 4" />
          <text x={560} y={100} textAnchor="middle" fill={ANIM.accent} fontSize={15}>
            어디서 멈출까?
          </text>
        </g>
        {/* beat 4: the tool */}
        <Chip x={356} y={236} w={88} h={40} label="확률" size={18} lit={named} opacity={named} />
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇이 벽 앞에 서서 거리 센서로 벽까지의 거리를 잽니다' },
          { from: 1 * BEAT, text: '같은 자리에서 여러 번 재 보면 값이 조금씩 다릅니다' },
          { from: 2 * BEAT, text: '로봇도 벽도 그대로인데 읽은 값만 흔들립니다' },
          { from: 3 * BEAT, text: '이 값을 믿고 달리는 로봇은 어디서 멈춰야 할까요?' },
          { from: 4 * BEAT, text: '이렇게 흔들리는 값을 다루는 도구가 확률입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: the middle and the width ----------

const SPREAD_BEATS = 6

function MeanAndWidth({ f }: { f: number }) {
  const cx = 400
  const base = 232
  const scale = 36
  const dots = readings(cx, base, scale, 9)
  const meanIn = beat(f, 1, 30)
  const gaps = beat(f, 2, 40)
  const width = beat(f, 3, 40)
  const named = beat(f, 4)
  const away = [-3, -1, 1, 3]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <line x1={cx - 170} y1={base + 2} x2={cx + 170} y2={base + 2} stroke={ANIM.border} strokeWidth={2} opacity={fade(f, 0, 20)} />
        {dots.map((p) => (
          <circle key={p.i} cx={p.x} cy={p.y} r={9} fill={ANIM.muted} opacity={fade(f, 10 + p.i * 8, 22 + p.i * 8)} />
        ))}
        {/* beat 1: the middle */}
        <g opacity={meanIn}>
          <line x1={cx} y1={122} x2={cx} y2={base + 2} stroke={ANIM.accent} strokeWidth={2} />
          <text x={cx} y={112} textAnchor="middle" fill={ANIM.accent} fontSize={17} fontWeight={600}>
            평균
          </text>
        </g>
        {/* beat 2: each reading's distance from the middle */}
        <g opacity={gaps * (1 - width)}>
          {away.map((d, k) => (
            <Arrow key={d} d={line(cx + d * scale, base + 20 + k * 12, cx, base + 20 + k * 12)} t={gaps} color={ANIM.object} width={2} />
          ))}
          <text x={60} y={base + 40} fill={ANIM.muted} fontSize={13}>
            평균에서 떨어진 정도
          </text>
        </g>
        {/* beats 3 and 4: the width that stands for those distances */}
        <g opacity={width}>
          <line x1={cx - 2 * scale} y1={152} x2={cx + 2 * scale} y2={152} stroke={ANIM.accent} strokeWidth={3} strokeLinecap="round" />
          <line x1={cx - 2 * scale} y1={144} x2={cx - 2 * scale} y2={160} stroke={ANIM.accent} strokeWidth={2} />
          <line x1={cx + 2 * scale} y1={144} x2={cx + 2 * scale} y2={160} stroke={ANIM.accent} strokeWidth={2} />
          <text x={cx + 2 * scale + 14} y={157} fill={ANIM.accent} fontSize={16} opacity={1 - named}>
            흔들림의 폭
          </text>
          <text x={cx + 2 * scale + 14} y={157} fill={ANIM.accent} fontSize={16} fontWeight={600} opacity={named}>
            표준편차
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '읽은 값을 한 줄에 늘어놓으면 가운데에 몰려 있습니다' },
          { from: 1 * BEAT, text: '가운데 값이 평균입니다. 가장 그럴듯한 값이지요' },
          { from: 2 * BEAT, text: '이번에는 값마다 평균에서 얼마나 떨어졌는지 잽니다' },
          { from: 3 * BEAT, text: '떨어진 정도를 대표하는 값이 흔들림의 폭입니다' },
          { from: 4 * BEAT, text: '폭의 이름이 표준편차입니다' },
          { from: 5 * BEAT, text: '평균과 표준편차 두 값이면 흔들림을 적을 수 있습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: the bell and the margin ----------

const BELL_BEATS = 6

function Bell({ f }: { f: number }) {
  const cx = 400
  const base = 262
  const sigma = 60
  const top = 150
  const bars = Array.from({ length: 28 }, (_, j) => {
    const dx = (j - 13.5) * 12
    const wobble = 1 + 0.08 * Math.sin(j * 2.3)
    return { x: cx + dx - 5.5, h: top * Math.exp(-0.5 * (dx / sigma) ** 2) * wobble }
  })
  const curve = fade(f, 70, 115)
  const peak = beat(f, 1, 30)
  const one = beat(f, 2, 30)
  const two = fade(f, 3 * BEAT, 3 * BEAT + 40)
  const three = fade(f, 3 * BEAT + 50, 3 * BEAT + 90)
  const margin = beat(f, 4, 40)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <line x1={150} y1={base + 1} x2={650} y2={base + 1} stroke={ANIM.border} strokeWidth={2} />
        {bars.map((b, j) => (
          <rect key={j} x={b.x} y={base - b.h * fade(f, 4 + j * 2, 20 + j * 2)} width={11} height={b.h * fade(f, 4 + j * 2, 20 + j * 2)} rx={2} fill={ANIM.muted} opacity={0.45} />
        ))}
        <Arrow d={bell(cx, base, sigma, top)} t={curve} color={ANIM.text} width={2.5} head={false} />
        {/* beat 1: highest in the middle, equal on both sides */}
        <g opacity={peak * (1 - one)}>
          <text x={cx} y={base - top - 22} textAnchor="middle" fill={ANIM.accent} fontSize={15}>
            가장 자주 나오는 값
          </text>
          <Arrow d={line(cx - 14, 118, cx - 90, 118)} t={peak} color={ANIM.accent} width={1.5} />
          <Arrow d={line(cx + 14, 118, cx + 90, 118)} t={peak} color={ANIM.accent} width={1.5} />
        </g>
        {/* beats 2 and 3: how much falls inside one, two, three widths */}
        <path d={bellArea(cx, base, sigma, top, 3)} fill={ANIM.accent} opacity={0.14 * three} />
        <path d={bellArea(cx, base, sigma, top, 2)} fill={ANIM.accent} opacity={0.2 * two} />
        <path d={bellArea(cx, base, sigma, top, 1)} fill={ANIM.accent} opacity={0.32 * one} />
        <text x={cx} y={base + 24} textAnchor="middle" fill={ANIM.accent} fontSize={15} opacity={one * (1 - three)}>
          대부분
        </text>
        <text x={cx} y={base + 24} textAnchor="middle" fill={ANIM.accent} fontSize={15} opacity={three}>
          거의 모두
        </text>
        {/* beat 4: the margin and the name */}
        <g opacity={margin}>
          <Arrow d={line(cx, 108, cx + 3 * sigma, 108)} t={margin} color={ANIM.object} />
          <line x1={cx + 3 * sigma} y1={108} x2={cx + 3 * sigma} y2={base} stroke={ANIM.object} strokeWidth={1.5} strokeDasharray="4 4" />
          <text x={cx + 1.5 * sigma} y={96} textAnchor="middle" fill={ANIM.object} fontSize={15}>
            멈출 여유
          </text>
          <text x={150} y={96} fill={ANIM.accent} fontSize={22} fontWeight={600}>
            Gaussian
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '아주 많이 재서 값마다 몇 번 나왔는지 쌓으면 종 모양이 됩니다' },
          { from: 1 * BEAT, text: '가운데가 가장 높고, 양쪽이 똑같이 낮아집니다' },
          { from: 2 * BEAT, text: '평균에서 폭 한 배 안에 값의 대부분이 들어옵니다' },
          { from: 3 * BEAT, text: '폭의 두 배, 세 배로 넓히면 거의 모든 값이 들어옵니다' },
          { from: 4 * BEAT, text: '폭의 세 배를 여유로 두면 거의 부딪히지 않습니다' },
          { from: 5 * BEAT, text: '이 종 모양을 Gaussian 이라고 부릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: averaging and the error that stays ----------

const AVG_BEATS = 6

function Averaging({ f }: { f: number }) {
  const base = 262
  const left = 230
  const right = 590
  const realR = 540
  const sig = (s: number) => s // curve width in px
  const hOf = (s: number) => 1700 / s
  const second = beat(f, 1, 40)
  const third = beat(f, 2, 40)
  const rightIn = beat(f, 3, 30)
  const narrow = fade(f, 4 * BEAT, 4 * BEAT + 70)
  const rSigma = 44 - (44 - 11) * narrow
  const back = fade(f, 4 * BEAT + 80, 4 * BEAT + 110)
  const label = (text: string, show: number) => (
    <text x={left} y={base + 26} textAnchor="middle" fill={ANIM.accent} fontSize={15} opacity={show}>
      {text}
    </text>
  )
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <line x1={60} y1={base + 1} x2={400} y2={base + 1} stroke={ANIM.border} strokeWidth={2} />
        <line x1={left} y1={92} x2={left} y2={base} stroke={ANIM.muted} strokeWidth={1.5} strokeDasharray="4 4" />
        <text x={left} y={84} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
          실제 거리
        </text>
        <Arrow d={bell(left, base, sig(44), hOf(44), 3.2)} t={fade(f, 10, 50)} color={ANIM.muted} width={2} head={false} />
        <g opacity={second}>
          <Arrow d={bell(left, base, sig(22), hOf(22), 3.2)} t={second} color={ANIM.muted} width={2} head={false} />
        </g>
        <g opacity={third}>
          <Arrow d={bell(left, base, sig(11), hOf(11), 3.2)} t={third} color={ANIM.accent} width={2.5} head={false} />
        </g>
        {label('한 번 읽은 값', fade(f, 10, 30) * (1 - second))}
        {label('여러 번 평균한 값', second * (1 - third))}
        {label('아주 많이 평균한 값', third)}

        {/* beats 3 and 4: a sensor that always reads to one side */}
        <g opacity={rightIn}>
          <line x1={430} y1={base + 1} x2={760} y2={base + 1} stroke={ANIM.border} strokeWidth={2} />
          <line x1={realR} y1={92} x2={realR} y2={base} stroke={ANIM.muted} strokeWidth={1.5} strokeDasharray="4 4" />
          <text x={realR} y={84} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            실제 거리
          </text>
          <Arrow d={bell(right, base, rSigma, 1700 / rSigma, 3.2)} t={1} color={ANIM.object} width={2.5} head={false} />
          <Arrow d={line(realR + 6, 124, right - 4, 124)} t={rightIn} color={ANIM.object} width={2} />
          <text x={realR + 6} y={101} fill={ANIM.object} fontSize={14}>
            늘 한쪽으로
          </text>
          <text x={right + 40} y={base + 26} textAnchor="middle" fill={ANIM.object} fontSize={15} opacity={1 - narrow}>
            한쪽으로 틀리는 센서
          </text>
          <text x={right + 40} y={base + 26} textAnchor="middle" fill={ANIM.object} fontSize={15} fontWeight={600} opacity={narrow}>
            bias
          </text>
        </g>
        <g opacity={back}>
          <Arrow d={arc(right - 6, 150, realR + 4, 150, 24)} t={back} color={ANIM.accent} width={2} />
          <text x={(realR + right) / 2} y={186} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            따로 빼기
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '한 번만 읽은 값은 꽤 흔들립니다' },
          { from: 1 * BEAT, text: '여러 번 읽어 평균을 내면 폭이 줄어듭니다' },
          { from: 1 * BEAT + 60, text: '위로 틀린 값과 아래로 틀린 값이 서로 지워지기 때문입니다' },
          { from: 2 * BEAT, text: '많이 평균할수록 실제 거리 둘레로 좁게 모입니다' },
          { from: 3 * BEAT, text: '그런데 센서가 늘 한쪽으로 틀리게 읽는다면 어떨까요?' },
          { from: 4 * BEAT, text: '평균을 내도 치우침은 남습니다' },
          { from: 5 * BEAT, text: '이 오차가 bias 이고, 기준을 재서 따로 빼야 합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: two values that drift together ----------

const PAIR_BEATS = 4

// GPS errors as (east, north) in px from the middle; the first two pairs lean up-right and the next two down-left
const GPS = [
  { x: 68, y: -34 },
  { x: -68, y: 34 },
  { x: 34, y: -68 },
  { x: -34, y: 68 },
  { x: 0, y: 0 },
]

function Together({ f }: { f: number }) {
  const cx = 400
  const cy = 178
  const axes = beat(f, 0, 40)
  const guides = beat(f, 2, 40)
  const tilt = beat(f, 3, 40)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Arrow d={line(cx - 190, cy, cx + 190, cy)} t={axes} color={ANIM.muted} width={1.5} />
        <Arrow d={line(cx, cy + 112, cx, cy - 112)} t={axes} color={ANIM.muted} width={1.5} />
        <text x={cx + 200} y={cy + 5} fill={ANIM.muted} fontSize={15} opacity={axes}>
          동쪽
        </text>
        <text x={cx + 10} y={cy - 114} fill={ANIM.muted} fontSize={15} opacity={axes}>
          북쪽
        </text>
        {/* beat 3: the ellipse around the cloud */}
        <ellipse cx={cx} cy={cy} rx={112} ry={38} transform={`rotate(-45 ${cx} ${cy})`} fill={ANIM.accent} fillOpacity={0.14 * tilt} stroke={ANIM.accent} strokeWidth={2} opacity={tilt} />
        <text x={cx + 120} y={cy - 92} fill={ANIM.accent} fontSize={16} opacity={tilt}>
          오차 타원
        </text>
        {/* beat 2: east and north grow together */}
        <g opacity={guides}>
          {[GPS[0], GPS[1]].map((p, i) => (
            <g key={i} stroke={ANIM.accent} strokeWidth={1.5} strokeDasharray="4 4">
              <line x1={cx + p.x} y1={cy + p.y} x2={cx + p.x} y2={cy} />
              <line x1={cx + p.x} y1={cy + p.y} x2={cx} y2={cy + p.y} />
            </g>
          ))}
        </g>
        {GPS.map((p, i) => (
          <circle key={i} cx={cx + p.x} cy={cy + p.y} r={8} fill={i < 2 && guides > 0 ? ANIM.accent : ANIM.text} opacity={fade(f, BEAT + i * 14, BEAT + i * 14 + 14)} />
        ))}
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: 'GPS 위치는 동쪽 값과 북쪽 값, 두 값으로 나옵니다' },
          { from: 1 * BEAT, text: '여러 번 재면 점이 오른쪽 위로 기운 모양으로 모입니다' },
          { from: 2 * BEAT, text: '동쪽으로 크게 틀리면 북쪽도 같은 쪽으로 틀려 두 값이 함께 움직입니다' },
          { from: 3 * BEAT, text: '이 쏠림을 담은 것이 공분산 행렬이고, 그려 보면 기운 오차 타원입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 6: a belief that updates ----------

const BELIEF_BEATS = 7

function Belief({ f }: { f: number }) {
  const cellX = (i: number) => 80 + i * 64
  const rowIn = beat(f, 0, 40)
  const barIn = beat(f, 1, 30)
  const detector = beat(f, 2, 30)
  const falseAlarm = beat(f, 3, 30)
  const second = beat(f, 4, 30)
  const rule = beat(f, 5, 40)
  const kalman = beat(f, 6, 40)
  const belief = 0.1 + 0.57 * fade(f, 3 * BEAT + 10, 3 * BEAT + 60) + 0.3 * fade(f, 4 * BEAT + 10, 4 * BEAT + 60)
  const move = fade(f, 6 * BEAT + 10, 6 * BEAT + 100)
  const robotX = cellX(3) - 15 + move * 64
  const BAR = { x: 120, y: 232, w: 560, h: 22 }
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {Array.from({ length: 10 }, (_, i) => (
          <rect key={i} x={cellX(i)} y={78} width={58} height={40} rx={6} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} opacity={fade(f, i * 3, i * 3 + 14)} />
        ))}
        <text x={80} y={68} fill={ANIM.muted} fontSize={13} opacity={rowIn}>
          복도
        </text>
        <Chip x={robotX} y={150} w={88} h={40} label="로봇" size={17} lit={1} opacity={rowIn} />
        <text x={robotX + 44} y={140} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={rowIn * (1 - detector)}>
          문 앞일까?
        </text>
        {/* beat 1: how much it believes it is at a door */}
        <g opacity={barIn}>
          <text x={BAR.x} y={BAR.y - 10} fill={ANIM.muted} fontSize={14}>
            문 앞일 믿음
          </text>
          <rect x={BAR.x} y={BAR.y} width={BAR.w} height={BAR.h} rx={6} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          <rect x={BAR.x} y={BAR.y} width={BAR.w * belief} height={BAR.h} rx={6} fill={ANIM.accent} />
        </g>
        {/* beats 2 and 4: the detector says door */}
        <g opacity={detector}>
          <Chip x={440} y={150} w={110} h={40} label="문 감지기" size={16} />
          <Arrow d={line(436, 170, robotX + 96, 170)} t={detector} color={ANIM.accent} width={2} />
          <text x={495} y={140} textAnchor="middle" fill={ANIM.accent} fontSize={16} fontWeight={600}>
            "문!"
          </text>
        </g>
        <g opacity={second}>
          <text x={495} y={206} textAnchor="middle" fill={ANIM.accent} fontSize={16} fontWeight={600}>
            또 "문!"
          </text>
        </g>
        {/* beat 3: it also rings in front of plain wall */}
        <g opacity={falseAlarm}>
          <text x={cellX(8) + 29} y={68} textAnchor="middle" fill={ANIM.object} fontSize={14}>
            벽인데 울림
          </text>
          <rect x={cellX(8)} y={78} width={58} height={40} rx={6} fill="none" stroke={ANIM.object} strokeWidth={2} />
        </g>
        {/* beat 5: the rule that joins them */}
        <g opacity={rule}>
          <Arrow d={arc(550, 172, 600, BAR.y - 4, 24)} t={rule} color={ANIM.accent} width={2} />
          <text x={612} y={206} fill={ANIM.accent} fontSize={17} fontWeight={600}>
            Bayes rule
          </text>
        </g>
        {/* beat 6: repeated while moving */}
        <text x={BAR.x + BAR.w} y={BAR.y + BAR.h + 26} textAnchor="end" fill={ANIM.accent} fontSize={20} fontWeight={600} opacity={kalman}>
          Kalman filter
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '복도를 달리는 로봇이 지금 문 앞인지 알고 싶습니다' },
          { from: 1 * BEAT, text: '문은 복도에서 드물어서, 처음에는 문 앞이라는 믿음이 낮습니다' },
          { from: 2 * BEAT, text: '문 감지기가 "문" 이라는 신호를 보냅니다' },
          { from: 3 * BEAT, text: '벽 앞에서도 가끔 잘못 울려서, 믿음이 확신까지 오르지는 않습니다' },
          { from: 4 * BEAT, text: '같은 자리에서 "문" 신호가 한 번 더 오면 믿음이 확신에 가까워집니다' },
          { from: 5 * BEAT, text: '측정이 올 때마다 믿음을 고치는 이 규칙이 Bayes rule 입니다' },
          { from: 6 * BEAT, text: '로봇이 움직이는 동안 이 일을 되풀이하는 방법은 Kalman filter 입니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '흔들리는 센서', beats: SENSE_BEATS, Scene: Shaky },
  { title: '평균과 폭', beats: SPREAD_BEATS, Scene: MeanAndWidth },
  { title: '종 모양과 여유', beats: BELL_BEATS, Scene: Bell },
  { title: '평균과 치우침', beats: AVG_BEATS, Scene: Averaging },
  { title: '함께 움직이는 값', beats: PAIR_BEATS, Scene: Together },
  { title: '믿음의 갱신', beats: BELIEF_BEATS, Scene: Belief },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function ProbabilityIntro() {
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
  component: ProbabilityIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
