import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole Kalman filter lesson told without a number or a formula. A delivery robot in a park has two untrustworthy
// ways to know where it is (counting wheel turns, GPS) → "where I think I am" drawn as a bell whose width is how unsure
// the robot is; moving widens the bell, a GPS reading adds a second bell, and merging them gives a narrower one (predict,
// then correct) → how much to trust each side follows how wide each bell is → a curved motion bends the bell, and
// cutting the curve into short straight pieces keeps the same calculation usable (EKF) → several sensors with different
// weaknesses merged, a tunnel where GPS drops out and the bell keeps widening, and finally the names. One beat is one
// caption; nothing moves that the caption does not talk about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)
const mix = (a: number, b: number, t: number) => a + (b - a) * t

// ---------- shared drawing: ground line, robot, bell ----------

const BASE = 250 // y of the ground line every bell stands on
const AREA = 2520 // bell height × width: a narrower bell is taller, so every bell encloses the same area
const peak = (sigma: number) => BASE - AREA / sigma

function bellPath(cx: number, sigma: number) {
  const h = AREA / sigma
  const span = 2.6 * sigma
  const pts: string[] = []
  for (let i = 0; i <= 40; i++) {
    const dx = -span + (2 * span * i) / 40
    pts.push(`${(cx + dx).toFixed(1)} ${(BASE - h * Math.exp(-(dx * dx) / (2 * sigma * sigma))).toFixed(1)}`)
  }
  return { open: `M ${pts.join(' L ')}`, closed: `M ${pts.join(' L ')} Z` }
}

function Bell({ cx, sigma, color, opacity = 1, dash, strong = false }: { cx: number; sigma: number; color: string; opacity?: number; dash?: string; strong?: boolean }) {
  if (opacity <= 0) return null
  const p = bellPath(cx, sigma)
  return (
    <g opacity={opacity}>
      <path d={p.closed} fill={color} fillOpacity={strong ? 0.28 : 0.14} stroke="none" />
      <path d={p.open} fill="none" stroke={color} strokeWidth={strong ? 3 : 2} strokeDasharray={dash} strokeLinecap="round" />
    </g>
  )
}

function Label({ x, y, text, color = ANIM.muted, opacity = 1, size = 14, anchor = 'middle' }: { x: number; y: number; text: string; color?: string; opacity?: number; size?: number; anchor?: 'start' | 'middle' | 'end' }) {
  if (opacity <= 0) return null
  return (
    <text x={x} y={y} textAnchor={anchor} fill={color} fontSize={size} opacity={opacity}>
      {text}
    </text>
  )
}

function Ground({ opacity = 1 }: { opacity?: number }) {
  return <line x1={40} y1={BASE} x2={760} y2={BASE} stroke={ANIM.border} strokeWidth={2} opacity={opacity} />
}

function Robot({ x, opacity = 1, ghost = false }: { x: number; opacity?: number; ghost?: boolean }) {
  return (
    <g opacity={opacity}>
      <rect x={x - 26} y={262} width={52} height={22} rx={7} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={1.5} strokeDasharray={ghost ? '4 3' : undefined} />
      <circle cx={x - 14} cy={290} r={6} fill={ANIM.card} stroke={ANIM.muted} strokeWidth={1.5} />
      <circle cx={x + 14} cy={290} r={6} fill={ANIM.card} stroke={ANIM.muted} strokeWidth={1.5} />
    </g>
  )
}

function Tree({ x, opacity = 1 }: { x: number; opacity?: number }) {
  return (
    <g opacity={opacity}>
      <rect x={x - 3} y={BASE - 16} width={6} height={16} fill={ANIM.border} />
      <circle cx={x} cy={BASE - 32} r={17} fill={ANIM.card} stroke={ANIM.muted} strokeWidth={1.5} />
    </g>
  )
}

const Svg = ({ children }: { children: React.ReactNode }) => (
  <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
    {children}
  </svg>
)

// ---------- chapter 1: two untrustworthy ways to know the position ----------

const TWO_BEATS = 6

function Two({ f }: { f: number }) {
  const drive = fade(f, BEAT + 5, BEAT + 85)
  const robotX = mix(110, 520, drive)
  const flagIn = fade(f, BEAT + 60, BEAT + 90)
  const slip = fade(f, 2 * BEAT + 10, 2 * BEAT + 60)
  const flagX = mix(robotX, 610, slip)
  const flagDim = 1 - 0.55 * beat(f, 3)
  const gap = beat(f, 2, 40) * (1 - beat(f, 3))
  const gpsIn = beat(f, 3)
  const gpsLine = fade(f, 3 * BEAT + 20, 3 * BEAT + 60)
  const dots = [535, 480, 560, 505].map((x, k) => ({ x, t: k === 0 ? gpsLine : fade(f, 4 * BEAT + k * 20, 4 * BEAT + 20 + k * 20) }))
  const ask = beat(f, 5)
  return (
    <>
      <Svg>
        <Ground opacity={fade(f, 0, 20)} />
        <Tree x={64} opacity={beat(f, 0, 30)} />
        <Tree x={716} opacity={beat(f, 0, 30)} />
        <Robot x={robotX} opacity={fade(f, 0, 20)} />
        <g opacity={flagIn * flagDim}>
          <line x1={flagX} y1={170} x2={flagX} y2={BASE} stroke={ANIM.accent} strokeWidth={2} strokeDasharray="5 4" />
          <Chip x={flagX - 70} y={128} w={140} h={36} label="바퀴로 센 자리" size={14} />
        </g>
        <g opacity={gap}>
          <Arrow d={line(520, 236, 610, 236)} t={gap} color={ANIM.object} width={2} />
          <Label x={565} y={224} text="어긋남" color={ANIM.object} size={13} />
        </g>
        <g opacity={gpsIn}>
          <Chip x={150} y={60} w={110} h={38} label="GPS" size={17} />
        </g>
        <Arrow d={line(205, 102, 525, 224)} t={gpsLine} color={ANIM.accent} width={1.5} />
        {dots.map((d, k) => (
          <circle key={k} cx={d.x} cy={236} r={7} fill={ANIM.accent} opacity={d.t} />
        ))}
        <g opacity={ask}>
          <Chip x={330} y={60} w={140} h={42} label="섞으면?" size={19} lit={ask} />
        </g>
      </Svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '공원 길을 달리는 배달 로봇이 있습니다' },
          { from: 1 * BEAT, text: '바퀴가 몇 바퀴 굴렀는지 세면 얼마나 왔는지 알 수 있습니다' },
          { from: 2 * BEAT, text: '그런데 바퀴가 미끄러지면 센 거리와 실제 거리가 어긋납니다' },
          { from: 3 * BEAT, text: '하늘의 위성으로 위치를 재는 GPS 도 있습니다' },
          { from: 4 * BEAT, text: '하지만 GPS 는 잴 때마다 조금씩 다른 위치가 나옵니다' },
          { from: 5 * BEAT, text: '둘 다 틀린 값인데, 섞으면 어느 쪽보다 정확해질 수 있을까요?' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: predict, then correct ----------

const LOOP_BEATS = 8
const A = 110 // where the robot starts
const PRED = 410 // where moving puts it
const GPS_X = 560 // where GPS says it is
const MERGED = 485 // the merge lands between the two
const S1 = 28 // the starting bell's width
const S2 = 39.6 // a wider bell: the move itself adds uncertainty
const S3 = 56

function Loop({ f }: { f: number }) {
  const slide = fade(f, 2 * BEAT, 2 * BEAT + 70)
  const widen = fade(f, 3 * BEAT, 3 * BEAT + 60)
  const merge = fade(f, 6 * BEAT, 6 * BEAT + 60)
  const cx = mix(A, PRED, slide)
  const sigma = mix(S1, S2, widen)
  const first = beat(f, 0, 30)
  const width = beat(f, 1) * (1 - slide)
  const ghost = beat(f, 4, 40) * (1 - beat(f, 5, 30))
  const gps = beat(f, 5, 40)
  const dim = 1 - 0.65 * merge
  const loop = beat(f, 7, 30)
  const robotX = mix(cx, MERGED, merge)
  return (
    <>
      <Svg>
        <Ground />
        <Robot x={robotX} />
        <Bell cx={cx} sigma={sigma} color={ANIM.accent} opacity={first * dim} />
        <Label x={cx} y={peak(sigma) - 10} text="지금 믿는 위치" color={ANIM.accent} opacity={first * (1 - slide)} />
        <Label x={cx} y={peak(sigma) - 10} text="예측" color={ANIM.accent} opacity={slide * dim} />
        <g opacity={width}>
          <path d={`M ${cx - 56} 236 L ${cx + 56} 236 M ${cx - 56} 229 L ${cx - 56} 243 M ${cx + 56} 229 L ${cx + 56} 243`} stroke={ANIM.text} strokeWidth={2} fill="none" />
          <Label x={cx + 70} y={200} text="좁을수록 확실" color={ANIM.text} anchor="start" />
        </g>
        <Bell cx={PRED} sigma={S3} color={ANIM.muted} opacity={ghost} dash="5 4" />
        <Label x={PRED + 96} y={214} text="더 움직이면" opacity={ghost} anchor="start" />
        <Bell cx={GPS_X} sigma={S2} color={ANIM.object} opacity={gps * dim} />
        <Label x={GPS_X} y={peak(S2) - 10} text="GPS" color={ANIM.object} opacity={gps * dim} />
        <Bell cx={MERGED} sigma={S1} color={ANIM.accent} opacity={merge} strong />
        <Label x={MERGED} y={peak(S1) - 10} text="합친 추정" color={ANIM.text} opacity={merge} />
        <g opacity={loop}>
          <Chip x={250} y={56} w={100} h={38} label="예측" size={17} />
          <Chip x={450} y={56} w={100} h={38} label="보정" size={17} />
          <Arrow d={arc(354, 66, 446, 66, -22)} t={loop} color={ANIM.accent} width={2} />
          <Arrow d={arc(446, 86, 354, 86, 22)} t={loop} color={ANIM.accent} width={2} />
        </g>
      </Svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇은 자기 위치를 "이쯤" 하고 알고 있습니다' },
          { from: 0 * BEAT + 60, text: '이것을 종 모양으로 그려 봅시다' },
          { from: 1 * BEAT, text: '종이 좁을수록 확신이 크고, 넓게 퍼질수록 확신이 작습니다' },
          { from: 2 * BEAT, text: '바퀴로 앞으로 가면 종이 그만큼 앞으로 옮겨 갑니다' },
          { from: 3 * BEAT, text: '바퀴가 미끄러졌을 수 있으니 종은 조금 넓어집니다' },
          { from: 4 * BEAT, text: '밖을 보지 않고 움직이기만 하면 종은 계속 넓어집니다' },
          { from: 5 * BEAT, text: '이때 GPS 도 자기 위치를 종 모양으로 나타냅니다' },
          { from: 6 * BEAT, text: '두 종을 합치면 사이에 더 좁은 종이 나옵니다' },
          { from: 6 * BEAT + 60, text: '둘 중 어느 쪽보다 확실합니다' },
          { from: 7 * BEAT, text: '예측과 보정을 번갈아 되풀이합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: whom to trust ----------

const GAIN_BEATS = 5
const PX = 250
const GX = 560
const SP = 39.6
const SG_TREES = 68.6
const SG_SHARP = 18

function Gain({ f }: { f: number }) {
  const sigmaG = f < 3 * BEAT ? mix(SP, SG_TREES, fade(f, BEAT, BEAT + 60)) : mix(SG_TREES, SG_SHARP, fade(f, 3 * BEAT, 3 * BEAT + 60))
  const markerX = f < 3 * BEAT ? mix(405, 327.5, fade(f, 2 * BEAT, 2 * BEAT + 60)) : mix(327.5, 529, fade(f, 3 * BEAT, 3 * BEAT + 70))
  const markerIn = fade(f, 50, 80)
  const trees = beat(f, 1, 40) * (1 - beat(f, 3, 30))
  const s4 = beat(f, 4, 30)
  const bells = 1 - 0.9 * s4
  const t = f - 4 * BEAT
  const k = 0.5 - 0.25 * fade(t, 30, 55) + 0.65 * fade(t, 70, 100)
  const knobX = 225 + k * 350
  return (
    <>
      <Svg>
        <Ground />
        {[650, 705, 755].map((x) => (
          <Tree key={x} x={x} opacity={trees} />
        ))}
        <Bell cx={PX} sigma={SP} color={ANIM.accent} opacity={fade(f, 0, 24) * bells} />
        <Label x={PX} y={peak(SP) - 10} text="예측" color={ANIM.accent} opacity={fade(f, 0, 24) * bells} />
        <Bell cx={GX} sigma={sigmaG} color={ANIM.object} opacity={fade(f, 20, 44) * bells} />
        <Label x={GX} y={peak(sigmaG) - 10} text="GPS" color={ANIM.object} opacity={fade(f, 20, 44) * bells} />
        <g opacity={markerIn * (1 - 0.5 * s4)}>
          <line x1={markerX} y1={140} x2={markerX} y2={BASE} stroke={ANIM.text} strokeWidth={2} strokeDasharray="5 4" />
          <polygon points={`${markerX},${BASE + 3} ${markerX - 8},${BASE + 17} ${markerX + 8},${BASE + 17}`} fill={ANIM.text} />
          <Label x={markerX} y={BASE + 38} text="합친 위치" color={ANIM.text} />
        </g>
        <g opacity={s4}>
          <Chip x={130} y={128} w={95} h={34} label="예측 쪽" size={14} />
          <Chip x={575} y={128} w={95} h={34} label="GPS 쪽" size={14} />
          <line x1={225} y1={145} x2={575} y2={145} stroke={ANIM.border} strokeWidth={3} strokeLinecap="round" />
          <circle cx={knobX} cy={145} r={11} fill={ANIM.accent} />
          <Label x={knobX} y={110} text="다가가는 정도" color={ANIM.accent} />
        </g>
      </Svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '두 정보가 똑같이 확실하면 합친 위치는 정확히 가운데입니다' },
          { from: 1 * BEAT, text: '나무가 많은 곳이면 GPS 는 더 크게 흔들려서 종이 넓어집니다' },
          { from: 2 * BEAT, text: '그러면 합친 위치는 더 확실한 예측 쪽에 가깝게 남습니다' },
          { from: 3 * BEAT, text: '반대로 GPS 가 아주 정확하면 측정을 거의 그대로 믿습니다' },
          { from: 4 * BEAT, text: '어느 쪽으로 얼마나 다가갈지는 비율 하나로 정해집니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: a bent motion ----------

const CURVE_BEATS = 5
const O = { x: 140, y: 190 }
const P0 = { x: 80, y: 270 }
const P1 = { x: 400, y: 40 }
const P2 = { x: 720, y: 270 }
const onCurve = (t: number) => ({
  x: (1 - t) ** 2 * P0.x + 2 * (1 - t) * t * P1.x + t * t * P2.x,
  y: (1 - t) ** 2 * P0.y + 2 * (1 - t) * t * P1.y + t * t * P2.y,
})
const tangentAt = (t: number) => {
  const dx = 2 * (1 - t) * (P1.x - P0.x) + 2 * t * (P2.x - P1.x)
  const dy = 2 * (1 - t) * (P1.y - P0.y) + 2 * t * (P2.y - P1.y)
  const len = Math.hypot(dx, dy)
  return { ux: dx / len, uy: dy / len }
}
const segment = (t: number, half = 36) => {
  const p = onCurve(t)
  const { ux, uy } = tangentAt(t)
  return line(p.x - ux * half, p.y - uy * half, p.x + ux * half, p.y + uy * half)
}

function Curve({ f }: { f: number }) {
  const first = fade(f, 10, 60)
  const fan = beat(f, 1, 50)
  const fanOut = 1 - beat(f, 2, 24)
  const bend = beat(f, 2, 40)
  const bendOut = 1 - beat(f, 3, 24)
  const curve = fade(f, 3 * BEAT + 10, 3 * BEAT + 70)
  const one = beat(f, 3, 40)
  const many = beat(f, 4, 24)
  const p = onCurve(0.3)
  const ends = [
    { x: 640, y: 190, t: first, color: ANIM.accent },
    { x: 480, y: 80, t: fan, color: ANIM.accent },
    { x: 480, y: 290, t: fan, color: ANIM.accent },
  ]
  return (
    <>
      <Svg>
        <g opacity={fanOut * (1 - 0)}>
          <circle cx={O.x} cy={O.y} r={15} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={2} opacity={fade(f, 0, 20)} />
          {ends.map((e, i) => (
            <g key={i}>
              <Arrow d={line(O.x + 18, O.y + (e.y - O.y) * 0.05, e.x, e.y)} t={e.t} color={e.color} width={2.5} />
              <circle cx={e.x + 12} cy={e.y} r={5} fill={ANIM.object} opacity={e.t > 0.97 ? 1 : 0} />
            </g>
          ))}
          <Label x={390} y={176} text="앞으로" color={ANIM.accent} opacity={first} />
        </g>
        <g opacity={bend * bendOut}>
          <ellipse cx={170} cy={190} rx={72} ry={38} fill={ANIM.accent} fillOpacity={0.14} stroke={ANIM.accent} strokeWidth={2} />
          <Label x={170} y={256} text="처음 종 모양" />
          <Arrow d={line(265, 190, 465, 190)} t={bend} color={ANIM.muted} width={2} />
          <Label x={365} y={176} text="휘어진 움직임" color={ANIM.muted} />
          <path d="M 540 240 Q 610 110 680 240 Q 610 178 540 240 Z" fill={ANIM.object} fillOpacity={0.18} stroke={ANIM.object} strokeWidth={2} strokeLinejoin="round" />
          <Label x={610} y={266} text="찌그러진 모양" color={ANIM.object} />
        </g>
        <Arrow d={`M ${P0.x} ${P0.y} Q ${P1.x} ${P1.y} ${P2.x} ${P2.y}`} t={curve} color={ANIM.muted} width={2.5} head={false} />
        <g opacity={one * (1 - many)}>
          <path d={segment(0.3)} stroke={ANIM.accent} strokeWidth={4} strokeLinecap="round" />
          <circle cx={p.x} cy={p.y} r={22} fill="none" stroke={ANIM.text} strokeWidth={1.5} strokeDasharray="4 3" />
          <Label x={p.x} y={p.y + 52} text="짧게 보면 직선" color={ANIM.text} />
        </g>
        <g opacity={many}>
          {[0.1, 0.3, 0.5, 0.7, 0.9].map((t, i) => (
            <path key={t} d={segment(t)} stroke={ANIM.accent} strokeWidth={4} strokeLinecap="round" opacity={fade(f, 4 * BEAT + i * 14, 4 * BEAT + 24 + i * 14)} />
          ))}
          <Label x={400} y={236} text="짧은 직선마다 같은 계산" color={ANIM.text} />
        </g>
      </Svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '지금까지는 곧게 앞으로만 가는 움직임이었습니다' },
          { from: 1 * BEAT, text: '그런데 같은 "앞으로" 도 바라보는 방향에 따라 가는 곳이 달라집니다' },
          { from: 2 * BEAT, text: '그러면 움직임이 휘어져서 종 모양이 찌그러지고, 앞의 계산이 맞지 않습니다' },
          { from: 3 * BEAT, text: '곡선도 아주 짧게 잘라 보면 직선처럼 보입니다' },
          { from: 4 * BEAT, text: '지금 자리 근처의 짧은 직선으로 바꿔 같은 계산을 되풀이합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: many sensors, a tunnel, and the names ----------

const FUSION_BEATS = 8
const CHIPS = [
  { x: 80, label: '바퀴' },
  { x: 335, label: '움직임 센서' },
  { x: 590, label: 'GPS' },
]
const TUNNEL = 'M 120 250 L 120 150 Q 120 110 160 110 L 640 110 Q 680 110 680 150 L 680 250'

function Fusion({ f }: { f: number }) {
  const sensors = 1 - beat(f, 4, 30)
  const drift = beat(f, 1, 40)
  const jitter = beat(f, 2, 40)
  const merge = beat(f, 3, 40)
  const tunnel = beat(f, 4, 30) * (1 - beat(f, 5, 30))
  const widen = fade(f, 4 * BEAT + 10, 4 * BEAT + 110)
  const tunnelX = mix(240, 460, widen)
  const tunnelSigma = mix(S1, 70, widen)
  const back = beat(f, 5, 40)
  const back2 = beat(f, 5, 40) * (1 - beat(f, 6, 30))
  const naming = beat(f, 6, 30)
  const bellDim = 1 - naming
  return (
    <>
      <Svg>
        <g opacity={sensors}>
          {CHIPS.map((c, i) => (
            <Chip key={c.label} x={c.x} y={62} w={130} h={40} label={c.label} size={17} opacity={fade(f, i * 14, i * 14 + 20)} lit={merge * 0.6} />
          ))}
          <g opacity={drift * (1 - 0.5 * merge)}>
            <Arrow d={line(105, 175, 185, 125)} t={drift} color={ANIM.object} width={2.5} head={false} />
            <Arrow d={line(360, 175, 440, 125)} t={drift} color={ANIM.object} width={2.5} head={false} />
            <Label x={145} y={198} text="오차가 쌓임" color={ANIM.object} />
            <Label x={400} y={198} text="오차가 쌓임" color={ANIM.object} />
          </g>
          <g opacity={jitter * (1 - 0.5 * merge)}>
            <Arrow d="M 610 150 L 625 132 L 640 168 L 655 136 L 670 164 L 685 140 L 700 150" t={jitter} color={ANIM.accent} width={2.5} head={false} />
            <Label x={655} y={198} text="순간순간 튐" color={ANIM.accent} />
          </g>
          <g opacity={merge}>
            {CHIPS.map((c) => (
              <Arrow key={c.label} d={line(c.x + 65, 106, 400 + (c.x - 335) * 0.2, 232)} t={merge} color={ANIM.muted} width={2} />
            ))}
            <Chip x={300} y={236} w={200} h={46} label="합친 추정" size={19} lit={merge} />
          </g>
        </g>
        <g opacity={tunnel}>
          <path d={TUNNEL} fill="none" stroke={ANIM.muted} strokeWidth={3} />
          <Label x={400} y={132} text="터널" />
        </g>
        <g opacity={beat(f, 4, 30) * (1 - naming)}>
          <Ground />
          <Chip x={310} y={50} w={180} h={34} label="GPS 신호 없음" size={14} color={ANIM.muted} />
          <Robot x={mix(tunnelX, 560, back)} />
        </g>
        <Bell cx={tunnelX} sigma={tunnelSigma} color={ANIM.accent} opacity={beat(f, 4, 30) * bellDim} />
        <Label x={tunnelX} y={peak(tunnelSigma) - 10} text="예측만" color={ANIM.accent} opacity={beat(f, 4, 30) * (1 - back)} />
        <g opacity={back2}>
          <Bell cx={620} sigma={20} color={ANIM.object} opacity={back} />
          <Bell cx={595} sigma={19} color={ANIM.accent} opacity={back} strong />
          <Arrow d={arc(440, 175, 575, 140, -36)} t={back} color={ANIM.text} width={2.5} />
          <Label x={480} y={116} text="크게 고침" color={ANIM.text} />
        </g>
        <g opacity={naming}>
          <Chip x={70} y={110} w={100} h={38} label="예측" size={17} />
          <Chip x={230} y={110} w={100} h={38} label="보정" size={17} />
          <Arrow d={arc(174, 120, 226, 120, -20)} t={naming} color={ANIM.accent} width={2} />
          <Arrow d={arc(226, 140, 174, 140, 20)} t={naming} color={ANIM.accent} width={2} />
          <Arrow d={line(340, 129, 460, 129)} t={naming} color={ANIM.muted} width={2} />
          <Chip x={470} y={102} w={230} h={54} label="Kalman filter" size={21} lit={naming} />
          <Arrow d={line(585, 160, 585, 200)} t={naming} color={ANIM.muted} width={2} />
          <Chip x={525} y={204} w={120} h={42} label="EKF" size={19} />
        </g>
      </Svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '실제 로봇에는 바퀴, 움직임 센서, GPS 같은 센서가 여러 개 있습니다' },
          { from: 1 * BEAT, text: '바퀴와 움직임 센서는 한동안은 매끄럽지만 오차가 점점 쌓입니다' },
          { from: 2 * BEAT, text: 'GPS 는 오차가 쌓이지는 않지만 순간순간 튑니다' },
          { from: 3 * BEAT, text: '약점이 서로 달라서 합치면 서로 보완합니다' },
          { from: 4 * BEAT, text: '터널에서 GPS 가 끊기면 예측만 되풀이하니 종이 계속 넓어집니다' },
          { from: 5 * BEAT, text: 'GPS 가 돌아오면 넓은 종은 측정값을 더 크게 반영해 위치를 크게 고칩니다' },
          { from: 6 * BEAT, text: '이 방법을 Kalman filter 라고 부릅니다' },
          { from: 7 * BEAT, text: '휘어진 움직임까지 다루는 방법은 EKF 입니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '믿을 수 없는 둘', beats: TWO_BEATS, Scene: Two },
  { title: '예측과 보정', beats: LOOP_BEATS, Scene: Loop },
  { title: '신뢰도의 비교', beats: GAIN_BEATS, Scene: Gain },
  { title: '휘어진 움직임', beats: CURVE_BEATS, Scene: Curve },
  { title: '센서 융합', beats: FUSION_BEATS, Scene: Fusion },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function KalmanFilterIntro() {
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
  component: KalmanFilterIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
