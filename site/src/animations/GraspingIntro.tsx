import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole Grasp Planning lesson told without a number or a formula, with one box and one round bottle on a desk:
// a grasp is where to hold, from which direction and how wide → friction holds only up to a tilt of the push →
// two fingers must press straight against each other (easy on a box, hard on a bottle off its centre) → how hard,
// and where relative to the weight centre → scoring the candidate spots by calculation, then learning the scores from
// a photo → checking reach and collisions before the hand moves, and where the photo itself fails. The terms get their
// names in the last chapter. One beat is one caption; nothing moves that the caption does not talk about.
// The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const rad = (deg: number) => (deg * Math.PI) / 180

/** two fingers hanging from a palm bar, `open` apart, centred at x = cx */
function Gripper({ cx, palmY, open, len = 100 }: { cx: number; palmY: number; open: number; len?: number }) {
  return (
    <g stroke={ANIM.text} strokeWidth={6} strokeLinecap="round">
      <line x1={cx - open / 2 - 3} y1={palmY} x2={cx + open / 2 + 3} y2={palmY} />
      <line x1={cx - open / 2} y1={palmY} x2={cx - open / 2} y2={palmY + len} />
      <line x1={cx + open / 2} y1={palmY} x2={cx + open / 2} y2={palmY + len} />
    </g>
  )
}

// ---------- chapter 1: where to hold ----------

const SPOT_BEATS = 5
const BOX = { cx: 270, w: 100, h: 90, floor: 290 }

function Spot({ f }: { f: number }) {
  const dot = beat(f, 1)
  const dir = beat(f, 2, 40)
  const width = beat(f, 3, 40)
  const marksOut = 1 - fade(f, 4 * BEAT, 4 * BEAT + 20)
  const descend = fade(f, 4 * BEAT, 4 * BEAT + 40)
  const close = fade(f, 4 * BEAT + 40, 4 * BEAT + 70)
  const lift = fade(f, 4 * BEAT + 80, 4 * BEAT + 110)
  const palmY = 90 + 80 * descend - 60 * lift
  const open = 130 - 30 * close
  const boxTop = BOX.floor - BOX.h - 60 * lift
  const midY = boxTop + BOX.h / 2
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <line x1={60} y1={BOX.floor} x2={480} y2={BOX.floor} stroke={ANIM.border} strokeWidth={3} />
        <rect x={BOX.cx - BOX.w / 2} y={boxTop} width={BOX.w} height={BOX.h} rx={6} fill={ANIM.object} opacity={0.9} />
        <Gripper cx={BOX.cx} palmY={palmY} open={open} />
        <g opacity={marksOut}>
          <circle cx={BOX.cx} cy={midY} r={7} fill={ANIM.accent} opacity={dot} />
          <text x={BOX.cx} y={72} textAnchor="middle" fill={ANIM.accent} fontSize={15} opacity={dot * (1 - dir)}>
            어디를 쥘까요?
          </text>
          <Arrow d={line(BOX.cx, 100, BOX.cx, 195)} t={dir} color={ANIM.accent} />
          <text x={BOX.cx + 12} y={150} fill={ANIM.accent} fontSize={13} opacity={dir}>
            이 방향
          </text>
          <Arrow d={line(BOX.cx - 8, 175, BOX.cx - 62, 175)} t={width} color={ANIM.accent} width={1.5} />
          <Arrow d={line(BOX.cx + 8, 175, BOX.cx + 62, 175)} t={width} color={ANIM.accent} width={1.5} />
        </g>
        <Chip x={540} y={80} w={180} label="어디를" size={17} opacity={dot} lit={dot} />
        <Chip x={540} y={150} w={180} label="어느 방향으로" size={17} opacity={dir} lit={dir} />
        <Chip x={540} y={220} w={180} label="얼마나 벌려서" size={17} opacity={width} lit={width} />
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇 손으로 책상 위의 상자를 집어 봅시다' },
          { from: 1 * BEAT, text: '먼저 상자의 어디를 쥘지 정해야 합니다' },
          { from: 2 * BEAT, text: '그다음 어느 방향으로 다가갈지 정합니다' },
          { from: 3 * BEAT, text: '손가락을 얼마나 벌릴지도 정해야 합니다' },
          { from: 4 * BEAT, text: '이 셋이 정해지면 손이 갈 곳이 하나로 정해져 집을 수 있습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: friction holds up to a tilt ----------

const FRICTION_BEATS = 5
const TILT = 22
const WEDGE_ROUGH = 32
const WEDGE_WET = 12
const PUSH_Y = 155

/** one contact: an object face at x = sx, a finger on its left, the push arrow tilted by `tilt`, the safe wedge of half angle `wedge` */
function Contact({ sx, tilt, wedge, wedgeT, held, slideT }: { sx: number; tilt: number; wedge: number; wedgeT: number; held: boolean; slideT: number }) {
  const L = 95
  const a = rad(tilt)
  const w = rad(wedge)
  const color = held ? ANIM.accent : ANIM.object
  return (
    <g>
      <rect x={sx} y={80} width={80} height={150} rx={6} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
      <g opacity={wedgeT}>
        <path
          d={`M ${sx} ${PUSH_Y} L ${sx - 110 * Math.cos(w)} ${PUSH_Y - 110 * Math.sin(w)} L ${sx - 110 * Math.cos(w)} ${PUSH_Y + 110 * Math.sin(w)} Z`}
          fill={ANIM.accent}
          opacity={0.2}
        />
      </g>
      <rect x={sx - 34} y={PUSH_Y - 24} width={34} height={48} rx={6} fill={ANIM.border} />
      <Arrow d={line(sx - L * Math.cos(a), PUSH_Y - L * Math.sin(a), sx - 3, PUSH_Y - 3 * Math.sin(a))} t={1} color={color} width={4} />
      <Arrow d={line(sx + 24, PUSH_Y - 20, sx + 24, PUSH_Y + 50)} t={slideT} color={ANIM.object} width={3} />
    </g>
  )
}

function Friction({ f }: { f: number }) {
  const tilted = beat(f, 1, 50)
  const slide = beat(f, 1, 50)
  const wedgeA = beat(f, 2)
  const bIn = beat(f, 3)
  const verdict = beat(f, 4)
  const tilt = TILT * tilted
  const A = lerp(290, 160, bIn)
  const B = 520
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <text x={A + 40} y={68} textAnchor="middle" fill={ANIM.muted} fontSize={15}>
          거친 면
        </text>
        <Contact sx={A} tilt={tilt} wedge={WEDGE_ROUGH} wedgeT={wedgeA} held slideT={slide} />
        <text x={A + 40} y={262} textAnchor="middle" fill={ANIM.accent} fontSize={16} opacity={verdict}>
          버팁니다
        </text>
        <g opacity={bIn}>
          <text x={B + 40} y={68} textAnchor="middle" fill={ANIM.muted} fontSize={15}>
            젖은 면
          </text>
          <Contact sx={B} tilt={TILT} wedge={WEDGE_WET} wedgeT={bIn} held={false} slideT={bIn} />
          <text x={B + 40} y={262} textAnchor="middle" fill={ANIM.object} fontSize={16} opacity={verdict}>
            미끄러집니다
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '손가락은 상자의 면을 눌러서 붙잡습니다' },
          { from: 1 * BEAT, text: '눌러도 비스듬하면 면을 따라 미끄러지려는 힘이 생깁니다' },
          { from: 2 * BEAT, text: '거친 면은 꽤 기울어도 마찰이 버텨 줍니다' },
          { from: 3 * BEAT, text: '젖은 면은 버티는 각도가 좁아서 같은 기울기에서도 미끄러집니다' },
          { from: 4 * BEAT, text: '그래서 면에 수직에 가깝게, 마찰이 큰 곳을 눌러야 합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: pressing against each other ----------

const FACING_BEATS = 5

function Facing({ f }: { f: number }) {
  const push = beat(f, 0, 40)
  const centred = beat(f, 1)
  const offs = 30 * fade(f, 2 * BEAT, 2 * BEAT + 40)
  const slipLabel = beat(f, 2, 40)
  const bottleIn = beat(f, 3)
  const slide = fade(f, 4 * BEAT + 20, 4 * BEAT + 90)
  const yL = 160 - offs
  const yR = 160 + offs
  const bx = 570
  const by = 160 + 40 * slide
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g transform={`translate(${190 * (1 - bottleIn)} 0)`}>
        <rect x={160} y={100} width={100} height={120} rx={6} fill={ANIM.object} opacity={0.9} />
        <rect x={90} y={yL - 20} width={32} height={40} rx={6} fill={ANIM.border} />
        <rect x={298} y={yR - 20} width={32} height={40} rx={6} fill={ANIM.border} />
        <Arrow d={line(124, yL, 156, yL)} t={push} color={ANIM.accent} width={4} />
        <Arrow d={line(296, yR, 264, yR)} t={push} color={ANIM.accent} width={4} />
        <line x1={160} y1={yL} x2={260} y2={yR} stroke={offs > 1 ? ANIM.object : ANIM.accent} strokeWidth={2} strokeDasharray="5 5" opacity={centred} />
        <text x={210} y={262} textAnchor="middle" fill={ANIM.accent} fontSize={16} opacity={centred * (1 - slipLabel)}>
          버팁니다
        </text>
        <text x={210} y={262} textAnchor="middle" fill={ANIM.object} fontSize={16} opacity={slipLabel}>
          미끄러질 수 있습니다
        </text>
        </g>
        <g opacity={bottleIn}>
          <circle cx={bx} cy={by} r={60} fill={ANIM.object} opacity={0.9} />
          <rect x={440} y={112} width={32} height={36} rx={6} fill={ANIM.border} />
          <rect x={668} y={112} width={32} height={36} rx={6} fill={ANIM.border} />
          <Arrow d={line(476, 130, 512, 130)} t={bottleIn} color={ANIM.accent} width={4} />
          <Arrow d={line(664, 130, 628, 130)} t={bottleIn} color={ANIM.accent} width={4} />
          <line x1={bx - 52} y1={130} x2={bx} y2={by} stroke={ANIM.text} strokeWidth={1.5} strokeDasharray="4 4" opacity={1 - slide} />
          <line x1={bx + 52} y1={130} x2={bx} y2={by} stroke={ANIM.text} strokeWidth={1.5} strokeDasharray="4 4" opacity={1 - slide} />
          <text x={bx} y={292} textAnchor="middle" fill={ANIM.object} fontSize={16} opacity={beat(f, 4, 40)}>
            밀려 빠져나갑니다
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '손가락 두 개는 서로 마주 보고 눌러야 합니다' },
          { from: 1 * BEAT, text: '상자 가운데를 마주 쥐면 힘이 면에 수직이라 버팁니다' },
          { from: 2 * BEAT, text: '위아래로 엇갈려 쥐면 힘이 비스듬해져 미끄러질 수 있습니다' },
          { from: 3 * BEAT, text: '둥근 병은 면이 중심을 향해 있어서, 중심을 벗어나 쥐면 힘이 비스듬해집니다' },
          { from: 4 * BEAT, text: '그래서 손가락을 닫을수록 병이 밀려 빠져나갑니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: how hard, and where ----------

const HOLD_BEATS = 5

function Hold({ f }: { f: number }) {
  const light = beat(f, 0, 40)
  const heavy = beat(f, 1, 40)
  const rise = fade(f, 2 * BEAT, 2 * BEAT + 60)
  const barIn = beat(f, 3)
  const far = fade(f, 3 * BEAT, 3 * BEAT + 40)
  const toCentre = fade(f, 4 * BEAT, 4 * BEAT + 40)
  const leftDim = 1 - 0.55 * barIn
  const heavyW = 6 + 4 * rise
  const heavyY = 180 - 50 * rise
  const gx = lerp(690, 600, toCentre)
  const angle = 20 * far * (1 - toCentre)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={leftDim} transform={`translate(${190 * (1 - barIn)} 0)`}>
          <line x1={50} y1={270} x2={390} y2={270} stroke={ANIM.border} strokeWidth={3} />
          <g opacity={light}>
            <rect x={90} y={220} width={50} height={50} rx={5} fill={ANIM.object} opacity={0.9} />
            <Arrow d={line(48, 245, 84, 245)} t={light} color={ANIM.accent} width={2.5} />
            <Arrow d={line(182, 245, 146, 245)} t={light} color={ANIM.accent} width={2.5} />
            <text x={115} y={292} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
              가벼움
            </text>
          </g>
          <g opacity={heavy}>
            <rect x={230} y={heavyY} width={90} height={90} rx={5} fill={ANIM.object} opacity={0.9} />
            <Arrow d={line(180, heavyY + 45, 224, heavyY + 45)} t={heavy} color={ANIM.accent} width={heavyW} />
            <Arrow d={line(370, heavyY + 45, 326, heavyY + 45)} t={heavy} color={ANIM.accent} width={heavyW} />
            <text x={275} y={292} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
              무거움
            </text>
            <Arrow d={line(300, heavyY - 8, 300, heavyY - 40)} t={rise} color={ANIM.text} width={3} />
          </g>
        </g>
        <g opacity={barIn}>
          <g transform={`rotate(${angle} ${gx} 170)`}>
            <rect x={480} y={150} width={240} height={40} rx={6} fill={ANIM.object} opacity={0.9} />
            <circle cx={600} cy={170} r={6} fill={ANIM.accent} />
          </g>
          <rect x={gx - 16} y={90} width={32} height={30} rx={6} fill={ANIM.border} />
          <rect x={gx - 16} y={220} width={32} height={30} rx={6} fill={ANIM.border} />
          <Arrow d={line(gx, 124, gx, 148)} t={barIn} color={ANIM.accent} width={4} />
          <Arrow d={line(gx, 216, gx, 192)} t={barIn} color={ANIM.accent} width={4} />
          <text x={600} y={284} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            무게 중심
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '가벼운 물체는 살짝만 쥐어도 됩니다' },
          { from: 1 * BEAT, text: '무거운 물체는 그만큼 더 세게 쥐어야 합니다' },
          { from: 2 * BEAT, text: '빠르게 들어 올릴 때는 더 무거운 것처럼 힘이 듭니다' },
          { from: 3 * BEAT, text: '무게 중심에서 먼 곳을 쥐면 물체가 손가락 사이에서 돌아 버립니다' },
          { from: 4 * BEAT, text: '그래서 무게 중심 가까이를 쥡니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: scoring the spots ----------

const SCORE_BEATS = 5
const OBJ = { x: 90, y: 100, w: 160, h: 110 }
const SPOTS = [
  { x: 90, y: 155, q: 0.9 },
  { x: 250, y: 155, q: 0.8 },
  { x: 170, y: 100, q: 0.55 },
  { x: 170, y: 210, q: 0.35 },
  { x: 118, y: 106, q: 0.2 },
  { x: 224, y: 204, q: 0.1 },
]

function Score({ f }: { f: number }) {
  const scored = beat(f, 1, 40)
  const barsOut = 1 - beat(f, 2, 20)
  const gridIn = beat(f, 2, 40)
  const gridOut = 1 - beat(f, 3, 20)
  const photo = beat(f, 3, 30)
  const spotChip = beat(f, 4, 30)
  const best = beat(f, 4, 30)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <rect x={OBJ.x} y={OBJ.y} width={OBJ.w} height={OBJ.h} rx={30} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
        <text x={OBJ.x + OBJ.w / 2} y={OBJ.y + OBJ.h / 2 + 5} textAnchor="middle" fill={ANIM.muted} fontSize={15}>
          물체
        </text>
        {SPOTS.map((s, i) => {
          const good = s.q > 0.5
          const col = scored > 0.5 ? (good ? ANIM.accent : ANIM.object) : ANIM.muted
          return (
            <g key={i} opacity={fade(f, i * 6, i * 6 + 14)}>
              <circle cx={s.x} cy={s.y} r={11} fill={ANIM.bg} stroke={col} strokeWidth={2.5} />
              <text x={s.x} y={s.y + 4} textAnchor="middle" fill={col} fontSize={12} fontWeight={600}>
                {i + 1}
              </text>
            </g>
          )
        })}
        <circle cx={SPOTS[0].x} cy={SPOTS[0].y} r={18} fill="none" stroke={ANIM.accent} strokeWidth={2} opacity={best} />
        <g opacity={scored * barsOut}>
          {SPOTS.map((s, i) => (
            <g key={i}>
              <text x={440} y={118 + i * 30} fill={ANIM.muted} fontSize={13}>
                {i + 1}
              </text>
              <rect x={460} y={106 + i * 30} width={260} height={14} rx={5} fill={ANIM.card} />
              <rect x={460} y={106 + i * 30} width={260 * s.q * scored} height={14} rx={5} fill={s.q > 0.5 ? ANIM.accent : ANIM.object} />
            </g>
          ))}
        </g>
        <g opacity={gridIn * gridOut}>
          {Array.from({ length: 6 }, (_, r) =>
            Array.from({ length: 12 }, (_, c) => (
              <rect
                key={`${r}-${c}`}
                x={450 + c * 24}
                y={100 + r * 24}
                width={18}
                height={18}
                rx={4}
                fill={(r * 7 + c * 13) % 5 < 2 ? ANIM.object : ANIM.accent}
                opacity={0.8 * fade(f, 2 * BEAT + (r + c) * 3, 2 * BEAT + 20 + (r + c) * 3)}
              />
            )),
          )}
        </g>
        <g opacity={photo}>
          <Chip x={500} y={80} w={200} label="깊이 사진 한 장" size={16} />
          <Arrow d={line(600, 130, 600, 158)} t={photo} color={ANIM.muted} width={2} />
          <Chip x={500} y={162} w={200} label="점수를 배운 모델" size={16} lit={photo} />
        </g>
        <g opacity={spotChip}>
          <Arrow d={line(600, 212, 600, 240)} t={spotChip} color={ANIM.muted} width={2} />
          <Chip x={500} y={244} w={200} label="쥘 만한 자리" size={16} lit={spotChip} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '상자든 병이든, 쥘 자리 후보는 수없이 많습니다' },
          { from: 1 * BEAT, text: '후보마다 마찰과 흔들림을 따져 점수를 매길 수 있습니다' },
          { from: 2 * BEAT, text: '이 계산을 수많은 물체에 되풀이하면 점수표가 쌓입니다' },
          { from: 3 * BEAT, text: '쌓인 점수표로 모델을 학습시키면 사진만 보고 점수를 짐작합니다' },
          { from: 4 * BEAT, text: '그래서 처음 보는 물체도 사진 한 장에서 쥘 자리를 고릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 6: running it ----------

const RUN_BEATS = 6
const ROW_Y = [80, 140, 200]
const GATE = { reach: 230, clear: 410, grab: 610 }

function Run({ f }: { f: number }) {
  const g1 = [beat(f, 1, 30), beat(f, 2, 30), beat(f, 3, 30)]
  const g2 = [0, beat(f, 2, 50), beat(f, 3, 30)]
  const g3 = beat(f, 3, 50)
  const rowsOut = 1 - fade(f, 4 * BEAT - 14, 4 * BEAT)
  const glass = beat(f, 4, 40) * (1 - fade(f, 5 * BEAT - 14, 5 * BEAT))
  const names = beat(f, 5, 40)
  const wall = { x: 620, top: 90, bottom: 230 }
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={rowsOut}>
          {ROW_Y.map((y, i) => {
            const fail1 = i === 0
            const fail2 = i === 1
            return (
              <g key={i}>
                <Chip x={50} y={y} w={110} h={40} label={`후보 ${i + 1}`} size={16} opacity={fade(f, i * 10, i * 10 + 24)} lit={i === 0 ? beat(f, 0) : 0} />
                <Arrow d={line(162, y + 20, 226, y + 20)} t={g1[i]} color={ANIM.muted} width={1.5} />
                <Chip x={GATE.reach} y={y} w={130} h={40} label="팔이 닿나요?" size={15} opacity={g1[i]} color={fail1 ? ANIM.object : ANIM.text} lit={fail1 ? 0 : g1[i]} />
                {fail1 && <text x={372} y={y + 25} fill={ANIM.object} fontSize={14} opacity={g1[i]}>버림</text>}
                {!fail1 && (
                  <>
                    <Arrow d={line(362, y + 20, 406, y + 20)} t={g2[i]} color={ANIM.muted} width={1.5} />
                    <Chip x={GATE.clear} y={y} w={150} h={40} label="부딪히지 않나요?" size={15} opacity={g2[i]} color={fail2 ? ANIM.object : ANIM.text} lit={fail2 ? 0 : g2[i]} />
                    {fail2 && <text x={572} y={y + 25} fill={ANIM.object} fontSize={14} opacity={g2[i]}>버림</text>}
                  </>
                )}
                {i === 2 && (
                  <>
                    <Arrow d={line(562, y + 20, 606, y + 20)} t={g3} color={ANIM.muted} width={1.5} />
                    <Chip x={GATE.grab} y={y} w={130} h={40} label="쥐어서 들기" size={15} opacity={g3} lit={g3} />
                  </>
                )}
              </g>
            )
          })}
        </g>
        <g opacity={glass}>
          <Chip x={80} y={140} w={110} h={40} label="카메라" size={16} />
          <rect x={380} y={105} width={90} height={110} rx={10} fill="none" stroke={ANIM.muted} strokeWidth={2} strokeDasharray="6 6" />
          <text x={425} y={96} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            투명한 컵
          </text>
          <Arrow d={line(194, 160, wall.x - 8, 160)} t={fade(f, 4 * BEAT, 4 * BEAT + 60)} color={ANIM.accent} width={2} />
          <line x1={wall.x} y1={wall.top} x2={wall.x} y2={wall.bottom} stroke={ANIM.border} strokeWidth={6} />
          <text x={wall.x} y={252} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            뒤의 벽
          </text>
          <circle cx={wall.x - 8} cy={160} r={6} fill={ANIM.object} opacity={fade(f, 4 * BEAT + 50, 4 * BEAT + 70)} />
          <text x={wall.x - 8} y={188} textAnchor="middle" fill={ANIM.object} fontSize={13} opacity={fade(f, 4 * BEAT + 60, 4 * BEAT + 80)}>
            여기까지 잼
          </text>
        </g>
        <g opacity={names}>
          <Chip x={140} y={80} w={240} h={50} label="grasp 표현" size={17} />
          <Chip x={420} y={80} w={240} h={50} label="friction cone" size={17} />
          <Chip x={140} y={150} w={240} h={50} label="antipodal grasp" size={17} />
          <Chip x={420} y={150} w={240} h={50} label="grasp 점수 학습" size={17} />
          <Chip x={250} y={226} w={300} h={50} label="grasp planning" size={20} lit={names} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '점수가 높은 후보부터 차례로 살펴봅니다' },
          { from: 1 * BEAT, text: '팔이 닿지 않는 자리면 버리고 다음 후보로 넘어갑니다' },
          { from: 2 * BEAT, text: '닿아도 가는 길에 다른 물체와 부딪히면 또 버립니다' },
          { from: 3 * BEAT, text: '모두 통과한 후보로 손을 보내 쥐고 들어 올립니다' },
          { from: 4 * BEAT, text: '투명한 컵은 카메라가 뒤의 벽까지의 거리를 재서 틀어집니다' },
          { from: 5 * BEAT, text: '쥘 자리를 계산으로 정하는 이 일을 grasp planning 이라고 부릅니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '쥘 자리', beats: SPOT_BEATS, Scene: Spot },
  { title: '마찰', beats: FRICTION_BEATS, Scene: Friction },
  { title: '마주 보기', beats: FACING_BEATS, Scene: Facing },
  { title: '세기와 무게 중심', beats: HOLD_BEATS, Scene: Hold },
  { title: '점수로 고르기', beats: SCORE_BEATS, Scene: Score },
  { title: '실행', beats: RUN_BEATS, Scene: Run },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function GraspingIntro() {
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
  component: GraspingIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
