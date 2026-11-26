import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole Policy Gradient lesson told without a single number or formula, around the lesson's two slot machines:
// no answer sheet, only coins → why "always pick the best-looking machine" cannot be corrected (the choice flips all at
// once) and how a dial that sets the chance of each pick can → nudging the dial toward what paid, more for more coins →
// why paying less than average should push down, and the helper who knows the average → the same moves on a walking
// robot's knee angle, where the dial becomes the centre of a bell curve. One beat is one caption; nothing moves that the
// caption does not talk about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

function Coin({ x, y, opacity = 1, ghost = false }: { x: number; y: number; opacity?: number; ghost?: boolean }) {
  return (
    <circle
      cx={x}
      cy={y}
      r={11}
      fill={ghost ? 'none' : ANIM.object}
      stroke={ghost ? ANIM.muted : ANIM.bg}
      strokeWidth={ghost ? 1.5 : 2}
      strokeDasharray={ghost ? '3 3' : undefined}
      opacity={opacity}
    />
  )
}

/** a bar split into A's share (left) and B's share (right); `pB` is B's part from 0 to 1 */
function Strip({ x, y, w, h = 34, pB, opacity = 1 }: { x: number; y: number; w: number; h?: number; pB: number; opacity?: number }) {
  const wA = w * (1 - pB)
  return (
    <g opacity={opacity}>
      <rect x={x} y={y} width={w} height={h} rx={8} fill={ANIM.card} stroke={ANIM.border} />
      {wA > 1 && <rect x={x} y={y} width={wA} height={h} rx={8} fill={ANIM.border} />}
      {pB > 0.001 && <rect x={x + wA} y={y} width={w - wA} height={h} rx={8} fill={ANIM.accent} opacity={0.85} />}
      <text x={x + 14} y={y + h / 2 + 5} fill={ANIM.text} fontSize={14} fontWeight={600} opacity={wA > 40 ? 1 : 0}>
        A
      </text>
      <text x={x + w - 14} y={y + h / 2 + 5} textAnchor="end" fill={ANIM.bg} fontSize={14} fontWeight={600} opacity={w - wA > 40 ? 1 : 0}>
        B
      </text>
    </g>
  )
}

// ---------- chapter 1: no answer sheet ----------

const MACHINE_A = { x: 100, y: 70, w: 170, h: 84 }
const MACHINE_B = { x: 530, y: 70, w: 170, h: 84 }
const ME = { x: 350, y: 88, w: 100, h: 48 }
const B_COINS = [0, 1, 2, 3].map((i) => 560 + i * 32)

const GAP_BEATS = 5

function NoAnswer({ f }: { f: number }) {
  const mach = beat(f, 0, 30)
  const pullA = fade(f, BEAT + 10, BEAT + 40)
  const coinA = fade(f, BEAT + 40, BEAT + 60)
  const pullB = fade(f, 2 * BEAT + 6, 2 * BEAT + 30)
  const coinsB = fade(f, 2 * BEAT + 30, 2 * BEAT + 44) * (1 - fade(f, 2 * BEAT + 80, 2 * BEAT + 94))
  const emptyB = fade(f, 2 * BEAT + 84, 2 * BEAT + 100)
  const sheet = beat(f, 3, 30)
  const rule = beat(f, 4, 30)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Chip {...MACHINE_A} label="기계 A" size={22} opacity={mach} />
        <Chip {...MACHINE_B} label="기계 B" size={22} opacity={mach} />
        <Chip {...ME} label="나" size={22} opacity={mach} />
        <text x={MACHINE_A.x + MACHINE_A.w / 2} y={MACHINE_A.y - 12} textAnchor="middle" fill={ANIM.accent} fontSize={22} opacity={mach * (1 - pullA)}>
          ?
        </text>
        <text x={MACHINE_B.x + MACHINE_B.w / 2} y={MACHINE_B.y - 12} textAnchor="middle" fill={ANIM.accent} fontSize={22} opacity={mach * (1 - pullB)}>
          ?
        </text>
        {/* beat 1: pull A, one coin */}
        <Arrow d={line(346, 112, 276, 112)} t={pullA} color={ANIM.muted} width={2} />
        <Coin x={185} y={190} opacity={coinA} />
        {/* beat 2: pull B, several coins, then none */}
        <Arrow d={line(454, 112, 524, 112)} t={pullB} color={ANIM.muted} width={2} />
        {B_COINS.map((x) => (
          <Coin key={x} x={x} y={190} opacity={coinsB} />
        ))}
        {B_COINS.map((x) => (
          <Coin key={`g${x}`} x={x} y={190} opacity={emptyB} ghost />
        ))}
        {/* beat 3: no answer sheet */}
        <g opacity={sheet * (1 - 0.6 * rule)}>
          <Chip x={350} y={190} w={100} h={40} label="정답" size={18} color={ANIM.muted} />
          <path d={line(344, 238, 456, 182)} stroke={ANIM.object} strokeWidth={3} strokeLinecap="round" fill="none" />
        </g>
        {/* beat 4: coins steer the rule */}
        <Chip x={320} y={252} w={160} h={40} label="고르는 규칙" size={18} lit={rule} opacity={rule} />
        <Arrow d={line(190, 210, 316, 268)} t={rule} color={ANIM.accent} width={2} />
        <Arrow d={line(610, 210, 484, 268)} t={rule} color={ANIM.accent} width={2} />
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '기계 두 대가 있습니다. 어느 쪽이 더 나은지는 모릅니다' },
          { from: 1 * BEAT, text: '당겨 보면 동전이 나옵니다. A 는 동전 하나를 줍니다' },
          { from: 2 * BEAT, text: 'B 는 어떤 때는 동전이 여럿 나오고, 어떤 때는 하나도 나오지 않습니다' },
          { from: 3 * BEAT, text: '"이쪽이 정답" 이라는 표시는 없습니다. 나온 동전만 압니다' },
          { from: 4 * BEAT, text: '그래도 동전을 더 받는 쪽으로 고르는 규칙을 고치고 싶습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: a dial that sets the chance ----------

const BAR_BASE = 262
const H_A = 100
const STRIP = { x: 400, y: 120, w: 320 }
const DIAL = { cx: 170, cy: 190, r: 46 }

const DIAL_BEATS = 6

function ChanceDial({ f }: { f: number }) {
  const bars = beat(f, 0, 30) * (1 - fade(f, 3 * BEAT, 3 * BEAT + 30))
  const hB = 130 - 40 * fade(f, BEAT + 24, BEAT + 84)
  const p012 = hB > H_A ? 1 : 0
  const pB = f < 3 * BEAT ? p012 : 0.5 * fade(f, 3 * BEAT, 3 * BEAT + 30) + 0.23 * fade(f, 4 * BEAT + 20, 4 * BEAT + 80)
  const stripIn = beat(f, 0, 30)
  const stuck = beat(f, 2, 30) * (1 - beat(f, 3, 20))
  const dialIn = beat(f, 3, 30)
  const deg = -90 + 50 * fade(f, 4 * BEAT + 20, 4 * BEAT + 80)
  const rad = (deg * Math.PI) / 180
  const picks = ['B', 'B', 'A', 'B', 'B']
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {/* beats 0-2: pick whichever average is larger */}
        <g opacity={bars}>
          <rect x={90} y={BAR_BASE - H_A} width={70} height={H_A} rx={6} fill={ANIM.border} />
          <rect x={190} y={BAR_BASE - hB} width={70} height={hB} rx={6} fill={ANIM.accent} opacity={0.85} />
          <line x1={80} y1={BAR_BASE - H_A} x2={272} y2={BAR_BASE - H_A} stroke={ANIM.muted} strokeWidth={1.5} strokeDasharray="4 4" opacity={beat(f, 1, 20)} />
          <text x={125} y={BAR_BASE + 22} textAnchor="middle" fill={ANIM.text} fontSize={14}>
            기계 A
          </text>
          <text x={225} y={BAR_BASE + 22} textAnchor="middle" fill={ANIM.text} fontSize={14}>
            기계 B
          </text>
          <text x={90} y={BAR_BASE - 148} fill={ANIM.muted} fontSize={13}>
            막대 = 받은 동전의 평균
          </text>
        </g>
        <g opacity={stripIn}>
          <text x={STRIP.x} y={STRIP.y - 12} fill={ANIM.muted} fontSize={14}>
            고를 확률
          </text>
        </g>
        <Strip x={STRIP.x} y={STRIP.y} w={STRIP.w} pB={pB} opacity={stripIn} />
        <text x={STRIP.x + STRIP.w / 2} y={STRIP.y + 100} textAnchor="middle" fill={ANIM.accent} fontSize={34} opacity={stuck}>
          ?
        </text>
        {/* beats 3-5: a dial turns the chance gradually */}
        <g opacity={dialIn}>
          <circle cx={DIAL.cx} cy={DIAL.cy} r={DIAL.r} fill={ANIM.card} stroke={ANIM.border} strokeWidth={2} />
          <circle cx={DIAL.cx} cy={DIAL.cy} r={5} fill={ANIM.accent} />
          <line
            x1={DIAL.cx}
            y1={DIAL.cy}
            x2={DIAL.cx + (DIAL.r - 10) * Math.cos(rad)}
            y2={DIAL.cy + (DIAL.r - 10) * Math.sin(rad)}
            stroke={ANIM.accent}
            strokeWidth={4}
            strokeLinecap="round"
          />
          <text x={DIAL.cx} y={DIAL.cy + DIAL.r + 26} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            다이얼
          </text>
          <Arrow d={line(DIAL.cx + 56, DIAL.cy - 30, STRIP.x - 14, STRIP.y + 20)} t={dialIn} color={ANIM.muted} width={1.5} />
        </g>
        {/* beat 5: drawn by chance, now and then the other one */}
        <text x={STRIP.x} y={STRIP.y + 80} fill={ANIM.muted} fontSize={14} opacity={beat(f, 5, 20)}>
          뽑힌 순서
        </text>
        {picks.map((p, i) => (
          <Chip key={i} x={STRIP.x + i * 62} y={STRIP.y + 92} w={50} h={38} label={p} size={18} lit={p === 'A' ? 1 : 0} opacity={fade(f, 5 * BEAT + 10 + i * 14, 5 * BEAT + 28 + i * 14)} />
        ))}
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '예전에는 받은 동전의 평균이 큰 쪽 하나만 골랐습니다' },
          { from: 1 * BEAT, text: '두 평균이 거의 같을 때는 조금만 바뀌어도 고르는 쪽이 통째로 뒤집힙니다' },
          { from: 2 * BEAT, text: '이래서는 어느 쪽으로 고쳐야 하는지 알 수 없습니다' },
          { from: 3 * BEAT, text: '그래서 다이얼 하나를 두고, 다이얼이 각 기계를 고를 확률을 정하게 합니다' },
          { from: 4 * BEAT, text: '다이얼을 조금 돌리면 확률도 조금 바뀝니다' },
          { from: 4 * BEAT + 60, text: '어느 쪽으로 돌릴지 따질 수 있습니다' },
          { from: 5 * BEAT, text: '확률로 고르니 가끔은 덜 믿는 쪽도 골라 봅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: nudge toward what paid ----------

// how likely B is to be picked after each of the lesson's eight pulls (B: many coins, A: one coin, B: none, ...)
const PROBS = [0.5, 0.5498, 0.5362, 0.5362, 0.5819, 0.5677, 0.6095, 0.6095, 0.646]
const PICKS = ['', 'B', 'A', 'B', 'B', 'A', 'B', 'B', 'B']
const COL_X = (i: number) => 120 + i * 62
const COL_BASE = 288
const colH = (p: number) => 40 + (p - 0.45) * 500

const NUDGE_BEATS = 6

function Nudge({ f }: { f: number }) {
  const pullB = beat(f, 0, 30)
  const coins = fade(f, 36, 56)
  const strip = beat(f, 1, 24) * (1 - beat(f, 2, 20))
  const grow = fade(f, BEAT + 30, BEAT + 80)
  const pB = 0.5 + 0.12 * grow
  const two = beat(f, 2, 30) * (1 - beat(f, 3, 20))
  const box = beat(f, 3, 30) * (1 - beat(f, 4, 20))
  const barsIn = beat(f, 4, 20)
  const hot = beat(f, 5, 30)
  const first = fade(f, BEAT, BEAT + 1)
  const oldX = 110 + 580 * 0.5
  const newX = 110 + 580 * (1 - pB)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {/* beat 0: B pulled, several coins */}
        <g opacity={(1 - beat(f, 2, 20)) * pullB}>
          <Chip x={110} y={110} w={88} h={46} label="기계 B" size={17} lit={1} />
          <Arrow d={line(202, 133, 316, 133)} t={fade(f, 14, 40)} color={ANIM.muted} width={2} />
          {[0, 1, 2, 3].map((i) => (
            <Coin key={i} x={350 + i * 34} y={133} opacity={coins} />
          ))}
        </g>
        {/* beat 1: the chance of B goes up */}
        <g opacity={strip}>
          <text x={110} y={212} fill={ANIM.muted} fontSize={14}>
            고를 확률
          </text>
          <Strip x={110} y={222} w={580} pB={pB} />
          <line x1={oldX} y1={216} x2={oldX} y2={264} stroke={ANIM.muted} strokeWidth={1.5} strokeDasharray="4 4" opacity={first} />
          <Arrow d={line(oldX, 282, newX, 282)} t={grow} color={ANIM.accent} width={3} />
        </g>
        {/* beat 2: more coins, bigger nudge */}
        <g opacity={two}>
          {[0, 1, 2, 3].map((i) => (
            <Coin key={i} x={170 + i * 34} y={190} />
          ))}
          <Arrow d={line(221, 160, 221, 70)} t={fade(f, 2 * BEAT + 10, 2 * BEAT + 50)} color={ANIM.accent} width={9} />
          <Coin x={570} y={190} />
          <Arrow d={line(570, 160, 570, 118)} t={fade(f, 2 * BEAT + 40, 2 * BEAT + 70)} color={ANIM.accent} width={2.5} />
          <text x={221} y={236} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            동전 여럿
          </text>
          <text x={570} y={236} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            동전 하나
          </text>
        </g>
        {/* beat 3: the inside of the machine stays unknown */}
        <g opacity={box}>
          <Chip x={80} y={120} w={88} h={46} label="나" size={19} />
          <Arrow d={line(172, 143, 296, 143)} t={box} color={ANIM.muted} width={2} />
          <rect x={300} y={80} width={200} height={126} rx={12} fill={ANIM.card} stroke={ANIM.muted} strokeWidth={1.5} strokeDasharray="6 5" />
          <text x={400} y={158} textAnchor="middle" fill={ANIM.muted} fontSize={48}>
            ?
          </text>
          <Arrow d={line(504, 143, 620, 143)} t={box} color={ANIM.muted} width={2} />
          <Coin x={650} y={143} opacity={box} />
          <Coin x={680} y={143} opacity={box} />
        </g>
        {/* beats 4-5: many pulls in a row */}
        <g opacity={barsIn}>
          <text x={110} y={74} fill={ANIM.muted} fontSize={14}>
            막대 = B 를 고를 확률 (당길 때마다)
          </text>
          <line x1={104} y1={COL_BASE - colH(0.5)} x2={COL_X(8) + 46} y2={COL_BASE - colH(0.5)} stroke={ANIM.muted} strokeWidth={1.5} strokeDasharray="4 4" />
          {PROBS.map((p, i) => {
            const t = fade(f, 4 * BEAT + 10 + i * 12, 4 * BEAT + 28 + i * 12)
            const wasA = PICKS[i] === 'A'
            const h = colH(p)
            return (
              <g key={i} opacity={t}>
                <rect x={COL_X(i)} y={COL_BASE - h} width={40} height={h} rx={5} fill={wasA && hot > 0 ? ANIM.object : ANIM.accent} opacity={wasA && hot > 0 ? 0.5 + 0.4 * hot : 0.85} />
                {PICKS[i] && (
                  <text x={COL_X(i) + 20} y={COL_BASE - h - 8} textAnchor="middle" fill={wasA ? ANIM.object : ANIM.muted} fontSize={13} fontWeight={wasA ? 700 : 400}>
                    {PICKS[i]}
                  </text>
                )}
              </g>
            )
          })}
        </g>
        <text x={COL_X(8) + 40} y={COL_BASE - 170} textAnchor="end" fill={ANIM.object} fontSize={13} opacity={hot}>
          A 를 고른 차례
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '한 번 골라서 당겨 봅니다. B 에서 동전이 여럿 나왔습니다' },
          { from: 1 * BEAT, text: '동전을 받았으니, B 를 고를 확률을 조금 올립니다' },
          { from: 2 * BEAT, text: '동전이 많을수록 더 많이 올리고, 적을수록 조금만 올립니다' },
          { from: 3 * BEAT, text: '기계 속이 어떻게 생겼는지는 몰라도 됩니다. 해 본 결과만 씁니다' },
          { from: 4 * BEAT, text: '이것을 되풀이하면 B 를 고를 확률이 오르내리면서도 점점 오릅니다' },
          { from: 5 * BEAT, text: 'A 를 골라 동전 하나를 받은 차례에는 A 의 확률도 오릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: compare with the average ----------

const COLS = [170, 400, 630]
const BASE = 250
const UNIT = 30 // pixels per coin
const OUTCOMES = [
  { label: 'A · 동전 하나', coins: 1, vsAvg: -0.5 },
  { label: 'B · 동전 여럿', coins: 4, vsAvg: 2.5 },
  { label: 'B · 동전 없음', coins: 0, vsAvg: -1.5 },
]
const AVG_Y = BASE - 1.5 * UNIT
const ARROW_Y0 = 125

// B's chance over many pulls, from eight illustrative runs without a baseline: some drift to one, some to zero
const RUNS = [
  [0.5, 0.55, 0.62, 0.7, 0.78, 0.84, 0.89, 0.93, 0.96, 0.97],
  [0.5, 0.44, 0.38, 0.3, 0.22, 0.16, 0.1, 0.06, 0.03, 0.02],
  [0.5, 0.56, 0.5, 0.45, 0.5, 0.58, 0.66, 0.7, 0.74, 0.79],
  [0.5, 0.46, 0.4, 0.43, 0.37, 0.3, 0.25, 0.2, 0.12, 0.07],
  [0.5, 0.6, 0.68, 0.62, 0.7, 0.77, 0.8, 0.9, 0.93, 0.95],
  [0.5, 0.42, 0.46, 0.4, 0.33, 0.28, 0.2, 0.15, 0.1, 0.05],
  [0.5, 0.52, 0.58, 0.55, 0.6, 0.57, 0.52, 0.46, 0.42, 0.4],
  [0.5, 0.55, 0.5, 0.54, 0.62, 0.7, 0.66, 0.74, 0.82, 0.9],
]
const PLOT = { x0: 130, x1: 670, top: 80, bottom: 280 }

// the estimates one pull gives for "move the dial", without and with the average taken off (the lesson's six values)
const SPREAD_X = (v: number) => 400 + v * 100
const NO_BASELINE = [
  { v: -0.5, p: 0.5 },
  { v: 0, p: 0.25 },
  { v: 2, p: 0.25 },
]
const WITH_BASELINE = [
  { v: -0.75, p: 0.5 },
  { v: 0.25, p: 0.25 },
  { v: 1.25, p: 0.25 },
]

const BASE_BEATS = 6

function Average({ f }: { f: number }) {
  const colsOpacity = f < BEAT ? beat(f, 0, 30) : f < 2 * BEAT ? 0 : f < 4 * BEAT ? beat(f, 2, 20) : 1 - beat(f, 4, 20)
  const upAll = fade(f, 20, 60) * (f < 2 * BEAT ? 1 : 0)
  const avg = beat(f, 2, 30)
  const signed = beat(f, 3, 50)
  const runs = beat(f, 1, 20) * (1 - beat(f, 2, 20))
  const grow = fade(f, BEAT + 10, BEAT + 100)
  const spread = beat(f, 4, 24) * (1 - beat(f, 5, 20))
  const helper = beat(f, 5, 30)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {/* beats 0, 2, 3: three things that can happen */}
        <g opacity={colsOpacity}>
          {OUTCOMES.map((o, i) => {
            const h = o.coins * UNIT
            return (
              <g key={o.label}>
                {h > 0 ? (
                  <rect x={COLS[i] - 35} y={BASE - h} width={70} height={h} rx={6} fill={ANIM.border} />
                ) : (
                  <rect x={COLS[i] - 35} y={BASE - 4} width={70} height={4} rx={2} fill="none" stroke={ANIM.muted} strokeDasharray="3 3" />
                )}
                <text x={COLS[i]} y={BASE + 24} textAnchor="middle" fill={ANIM.text} fontSize={14}>
                  {o.label}
                </text>
              </g>
            )
          })}
          <line x1={90} y1={AVG_Y} x2={710} y2={AVG_Y} stroke={ANIM.accent} strokeWidth={1.5} strokeDasharray="6 5" opacity={avg} />
          <text x={716} y={AVG_Y + 5} fill={ANIM.accent} fontSize={13} opacity={avg}>
            평균
          </text>
        </g>
        {/* beat 0: everything that paid goes up */}
        <g opacity={f < 2 * BEAT ? colsOpacity : 0}>
          <Arrow d={line(COLS[0], ARROW_Y0, COLS[0], ARROW_Y0 - 20)} t={upAll} color={ANIM.accent} width={2.5} />
          <Arrow d={line(COLS[1], ARROW_Y0, COLS[1], ARROW_Y0 - 60)} t={upAll} color={ANIM.accent} width={7} />
        </g>
        {/* beat 3: compared with the average, up or down */}
        <g opacity={f >= 3 * BEAT ? colsOpacity : 0}>
          <Arrow d={line(COLS[0], ARROW_Y0, COLS[0], ARROW_Y0 + 15)} t={signed} color={ANIM.object} width={2} />
          <Arrow d={line(COLS[1], ARROW_Y0, COLS[1], ARROW_Y0 - 75)} t={signed} color={ANIM.accent} width={8} />
          <Arrow d={line(COLS[2], ARROW_Y0, COLS[2], ARROW_Y0 + 45)} t={signed} color={ANIM.object} width={5} />
        </g>
        {/* beat 1: without a baseline the runs drift apart */}
        <g opacity={runs}>
          <text x={PLOT.x0} y={PLOT.top - 12} fill={ANIM.muted} fontSize={14}>
            B 를 고를 확률 — 같은 방법으로 여러 번 학습한 결과
          </text>
          <line x1={PLOT.x0} y1={PLOT.bottom} x2={PLOT.x1} y2={PLOT.bottom} stroke={ANIM.border} />
          <line x1={PLOT.x0} y1={PLOT.top} x2={PLOT.x1} y2={PLOT.top} stroke={ANIM.border} strokeDasharray="3 4" />
          {RUNS.map((r, k) => {
            const d = r
              .map((p, i) => `${i ? 'L' : 'M'} ${PLOT.x0 + (i * (PLOT.x1 - PLOT.x0)) / (r.length - 1)} ${PLOT.bottom - p * (PLOT.bottom - PLOT.top)}`)
              .join(' ')
            const end = r[r.length - 1]
            return (
              <path
                key={k}
                d={d}
                fill="none"
                stroke={end < 0.5 ? ANIM.object : ANIM.accent}
                strokeWidth={2}
                strokeLinecap="round"
                opacity={0.85}
                pathLength={1}
                strokeDasharray={1}
                strokeDashoffset={1 - grow}
              />
            )
          })}
          <text x={PLOT.x1 + 8} y={PLOT.bottom + 4} fill={ANIM.object} fontSize={13} opacity={grow}>
            A 쪽으로 굳음
          </text>
        </g>
        {/* beat 4: same direction, less scatter */}
        <g opacity={spread}>
          {[
            { y: 110, pts: NO_BASELINE, label: '평균을 빼지 않았을 때' },
            { y: 215, pts: WITH_BASELINE, label: '평균을 뺐을 때' },
          ].map((row) => (
            <g key={row.label}>
              <text x={90} y={row.y - 34} fill={ANIM.muted} fontSize={14}>
                {row.label}
              </text>
              <line x1={90} y1={row.y} x2={710} y2={row.y} stroke={ANIM.border} />
              {row.pts.map((pt) => (
                <circle key={pt.v} cx={SPREAD_X(pt.v)} cy={row.y} r={8 + pt.p * 14} fill={ANIM.accent} opacity={0.8} />
              ))}
              <line x1={SPREAD_X(0.25)} y1={row.y - 28} x2={SPREAD_X(0.25)} y2={row.y + 28} stroke={ANIM.text} strokeWidth={1.5} strokeDasharray="4 3" />
            </g>
          ))}
          <text x={SPREAD_X(0.25)} y={284} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            점선 = 평균적으로 가는 쪽
          </text>
        </g>
        {/* beat 5: a helper that knows the average for each situation */}
        <g opacity={helper}>
          <text x={300} y={64} fill={ANIM.muted} fontSize={13}>
            막대 = 조수가 짐작한 평균 점수
          </text>
          <Chip x={70} y={80} w={200} h={44} label="똑바로 서 있을 때" size={16} />
          <rect x={300} y={91} width={300} height={22} rx={6} fill={ANIM.border} />
          <rect x={300} y={91} width={300 * helper} height={22} rx={6} fill={ANIM.accent} opacity={0.85} />
          <Chip x={70} y={170} w={200} h={44} label="넘어지는 중일 때" size={16} />
          <rect x={300} y={181} width={300} height={22} rx={6} fill={ANIM.border} />
          <rect x={300} y={181} width={70 * helper} height={22} rx={6} fill={ANIM.accent} opacity={0.85} />
          <Chip x={655} y={110} w={100} h={46} label="조수" size={19} lit={1} />
          <Arrow d={line(652, 122, 606, 98)} t={helper} color={ANIM.accent} width={1.5} />
          <Arrow d={line(652, 146, 376, 186)} t={helper} color={ANIM.accent} width={1.5} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '동전이 하나라도 나오면, 고른 쪽의 확률은 언제나 올라갑니다' },
          { from: 1 * BEAT, text: '그러면 운이 나쁠 때 덜 좋은 쪽으로 굳어 버리는 일이 생깁니다' },
          { from: 2 * BEAT, text: '그래서 받은 동전의 평균을 기준선으로 삼습니다' },
          { from: 3 * BEAT, text: '기준선보다 많이 받았으면 올리고, 적게 받았으면 내립니다' },
          { from: 4 * BEAT, text: '평균적으로 가는 쪽은 그대로이고, 흔들리는 정도만 줄어듭니다' },
          { from: 5 * BEAT, text: '상황마다 평균이 다르다면, 상황을 보고 평균을 짐작해 주는 조수를 둡니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: the walking robot ----------

const CURVE = { x0: 440, x1: 770, base: 260, peak: 110, sigma: 38 }
const MU0 = 600
const gauss = (x: number, mu: number) => CURVE.peak * Math.exp(-0.5 * ((x - mu) / CURVE.sigma) ** 2)
const curvePath = (mu: number) => {
  const pts: string[] = []
  for (let x = CURVE.x0; x <= CURVE.x1; x += 5) pts.push(`${pts.length ? 'L' : 'M'} ${x} ${CURVE.base - gauss(x, mu)}`)
  return pts.join(' ')
}
const HIP = { x: 120, y: 92 }
const KNEE = { x: 150, y: 160 }
const foot = (deg: number) => {
  const r = (deg * Math.PI) / 180
  return { x: KNEE.x + 66 * Math.sin(r), y: KNEE.y + 66 * Math.cos(r) }
}

const ROBOT_BEATS = 8

function Robot({ f }: { f: number }) {
  const leg = beat(f, 0, 30) * (1 - beat(f, 5, 20))
  const score0 = beat(f, 0, 30) * (1 - beat(f, 5, 20))
  const net = beat(f, 1, 30) * (1 - beat(f, 5, 20))
  const sample = beat(f, 2, 30) * (1 - beat(f, 5, 20))
  const second = f >= 4 * BEAT
  const mu = second ? MU0 + 40 * fade(f, 4 * BEAT + 40, 4 * BEAT + 90) : MU0 + 30 * fade(f, 3 * BEAT + 40, 3 * BEAT + 90)
  const sampleX = second ? 560 : 650
  const sampleY = CURVE.base - gauss(sampleX, MU0)
  const shin = second ? -25 - 25 * fade(f, 4 * BEAT, 4 * BEAT + 40) : -25 + 30 * fade(f, 2 * BEAT + 20, 2 * BEAT + 70)
  const shinNow = f < 2 * BEAT ? -25 : f < 3 * BEAT ? shin : f < 4 * BEAT ? 5 : shin
  const ft = foot(shinNow)
  const ft0 = foot(-25)
  const scoreOpacity = f < BEAT ? 0 : f < 3 * BEAT ? score0 * beat(f, 1, 20) : f < 4 * BEAT ? beat(f, 3, 20) : f < 5 * BEAT ? beat(f, 4, 20) : 0
  const scoreLabel = f < 3 * BEAT ? '걸음 점수' : f < 4 * BEAT ? '점수 좋음' : '점수 나쁨'
  const loop = beat(f, 5, 30)
  const critic = beat(f, 6, 30)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {/* beat 0: a leg whose knee angle is chosen */}
        <g opacity={leg}>
          <rect x={60} y={64} width={110} height={28} rx={8} fill={ANIM.card} stroke={ANIM.border} />
          <text x={115} y={83} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            몸통
          </text>
          <path d={`M ${KNEE.x} ${KNEE.y} L ${ft0.x} ${ft0.y}`} stroke={ANIM.muted} strokeWidth={5} strokeLinecap="round" strokeDasharray="2 8" opacity={sample} />
          <path d={`M ${HIP.x} ${HIP.y} L ${KNEE.x} ${KNEE.y} L ${ft.x} ${ft.y}`} stroke={ANIM.text} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx={KNEE.x} cy={KNEE.y} r={7} fill={ANIM.accent} />
          <text x={KNEE.x + 16} y={KNEE.y + 5} fill={ANIM.accent} fontSize={14}>
            무릎 각도?
          </text>
        </g>
        {/* beat 0: the angles it could choose */}
        <g opacity={beat(f, 0, 30) * (1 - beat(f, 1, 20))}>
          {[1, 2].map((k) => {
            const ox = k * 230
            const fp = foot(k === 1 ? 20 : 45)
            return (
              <g key={k}>
                <path d={`M ${HIP.x + ox} ${HIP.y} L ${KNEE.x + ox} ${KNEE.y} L ${fp.x + ox} ${fp.y}`} stroke={ANIM.muted} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={0.55} />
                <circle cx={KNEE.x + ox} cy={KNEE.y} r={7} fill={ANIM.accent} opacity={0.55} />
              </g>
            )
          })}
        </g>
        <g opacity={scoreOpacity}>
          <Chip x={590} y={60} w={130} h={36} label={scoreLabel} size={16} lit={f >= 3 * BEAT && f < 4 * BEAT ? 1 : 0} color={f >= 4 * BEAT ? ANIM.object : ANIM.text} />
        </g>
        {/* beat 1: a network gives the centre of the angle */}
        <g opacity={net}>
          <Arrow d={line(208, 126, 246, 126)} t={net} color={ANIM.muted} width={2} />
          <Chip x={250} y={103} w={100} h={46} label="신경망" size={18} />
          <Arrow d={line(354, 126, 560, 156)} t={net} color={ANIM.accent} width={2} />
          <path d={curvePath(mu)} fill="none" stroke={ANIM.accent} strokeWidth={3} strokeLinecap="round" />
          <line x1={CURVE.x0 - 10} y1={CURVE.base} x2={CURVE.x1 + 10} y2={CURVE.base} stroke={ANIM.border} />
          <line x1={mu} y1={CURVE.base} x2={mu} y2={CURVE.base - CURVE.peak - 6} stroke={ANIM.accent} strokeWidth={1.5} strokeDasharray="4 4" />
          <text x={mu} y={CURVE.base + 22} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            평균 각도
          </text>
        </g>
        {/* beat 2: an angle drawn near the centre */}
        <g opacity={sample}>
          <circle cx={sampleX} cy={sampleY} r={7} fill={ANIM.object} />
          <line x1={sampleX} y1={sampleY} x2={sampleX} y2={CURVE.base} stroke={ANIM.object} strokeWidth={1.5} strokeDasharray="3 3" />
          <text x={second ? sampleX - 12 : sampleX + 12} y={sampleY - 10} textAnchor={second ? 'end' : 'start'} fill={ANIM.object} fontSize={13}>
            뽑은 각도
          </text>
        </g>
        {/* beats 3-4: pull the centre toward a good draw, push it away from a bad one */}
        <Arrow
          d={line(MU0, CURVE.base - 14, mu, CURVE.base - 14)}
          t={f >= 5 * BEAT ? 0 : f >= 3 * BEAT && f < 4 * BEAT ? fade(f, 3 * BEAT + 40, 3 * BEAT + 90) : f >= 4 * BEAT ? fade(f, 4 * BEAT + 40, 4 * BEAT + 90) : 0}
          color={ANIM.accent}
          width={3}
        />
        {/* beats 5-6: the same loop, named */}
        <g opacity={loop}>
          <Chip x={70} y={80} w={130} h={46} label="policy" size={20} lit={1} />
          <Chip x={335} y={80} w={130} h={46} label="행동" size={20} />
          <Chip x={600} y={80} w={130} h={46} label="점수" size={20} />
          <text x={135} y={68} textAnchor="middle" fill={ANIM.muted} fontSize={12}>
            확률로 고르는 규칙
          </text>
          <text x={400} y={68} textAnchor="middle" fill={ANIM.muted} fontSize={12}>
            뽑은 무릎 각도
          </text>
          <text x={665} y={68} textAnchor="middle" fill={ANIM.muted} fontSize={12}>
            걸음 점수
          </text>
          <Arrow d={line(204, 103, 330, 103)} t={loop} color={ANIM.muted} width={2} />
          <Arrow d={line(469, 103, 595, 103)} t={loop} color={ANIM.muted} width={2} />
          <Arrow d={arc(665, 132, 135, 132, 70)} t={fade(f, 5 * BEAT + 40, 5 * BEAT + 90)} color={ANIM.accent} width={2.5} />
          <text x={400} y={190} textAnchor="middle" fill={ANIM.accent} fontSize={16} fontWeight={600} opacity={fade(f, 5 * BEAT + 80, 5 * BEAT + 110)}>
            policy gradient
          </text>
        </g>
        <g opacity={critic}>
          <Chip x={600} y={225} w={130} h={44} label="critic" size={19} />
          <Arrow d={line(665, 222, 665, 140)} t={critic} color={ANIM.accent} width={1.5} />
          <text x={650} y={190} textAnchor="end" fill={ANIM.muted} fontSize={13}>
            baseline 알려 주기
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '걷는 로봇도 같은 일입니다. 레버를 고르는 대신 무릎 각도를 고릅니다' },
          { from: 1 * BEAT, text: '신경망이 지금 자세를 보고 각도의 가운데 값을 냅니다' },
          { from: 2 * BEAT, text: '그 가운데 값 근처에서 확률로 각도를 뽑아 다리를 움직입니다' },
          { from: 3 * BEAT, text: '잘 걸었다면 가운데 값을 뽑은 각도 쪽으로 끌어당깁니다' },
          { from: 4 * BEAT, text: '넘어졌다면 반대쪽으로 밀어냅니다' },
          { from: 5 * BEAT, text: '이 규칙이 policy 입니다' },
          { from: 5 * BEAT + 60, text: '점수로 고치는 방법이 policy gradient 입니다' },
          { from: 6 * BEAT, text: '기준선을 baseline 이라고 부릅니다' },
          { from: 7 * BEAT, text: '기준선을 짐작하는 조수는 critic 입니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '정답 없는 문제', beats: GAP_BEATS, Scene: NoAnswer },
  { title: '확률적 선택', beats: DIAL_BEATS, Scene: ChanceDial },
  { title: '점수 기반 수정', beats: NUDGE_BEATS, Scene: Nudge },
  { title: '평균과 비교', beats: BASE_BEATS, Scene: Average },
  { title: '로봇 보행', beats: ROBOT_BEATS, Scene: Robot },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function PolicyGradientIntro() {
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
  component: PolicyGradientIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
