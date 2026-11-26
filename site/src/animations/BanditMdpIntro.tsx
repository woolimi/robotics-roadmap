import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole Bandits & MDPs lesson told without a number or a formula, through one robot vacuum that must get back to its
// charger: nobody tells it the way and the score comes only after it moves → two slot machines, where trusting the first
// result and never testing the other machine is the trap → a room where each move changes where the vacuum stands, where
// a slippery floor makes moves uncertain and late points are counted for less → how "how good a spot is" is passed back
// one step at a time from the charger → learning the same thing from trips alone when the floor is unknown → a robot arm
// reaching a target, where only the last move earns a score. One beat is one caption; nothing moves that the caption does
// not talk about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

// ---------- the room: a 3x3 grid, cells 1..9 from the top left ----------

interface Grid {
  x: number
  y: number
  c: number
}
const cc = (g: Grid, n: number) => ({ cx: g.x + ((n - 1) % 3) * g.c + g.c / 2, cy: g.y + Math.floor((n - 1) / 3) * g.c + g.c / 2 })
const CHARGER = 3
const STAIRS = 5
const SHORT = [7, 4, 1, 2, 3]

/** a straight arrow from the middle of cell a to the middle of cell b, kept clear of both cell labels */
const seg = (g: Grid, a: number, b: number, pad = 16) => {
  const p = cc(g, a)
  const q = cc(g, b)
  const d = Math.hypot(q.cx - p.cx, q.cy - p.cy)
  const ux = (q.cx - p.cx) / d
  const uy = (q.cy - p.cy) / d
  // an arrow coming into a labelled cell from the side stops before the label
  const end = (b === CHARGER || b === STAIRS) && uy === 0 ? 32 : pad
  return line(p.cx + ux * pad, p.cy + uy * pad, q.cx - ux * end, q.cy - uy * end)
}

/** where the vacuum is after fraction p of a trip through the listed cells */
const along = (g: Grid, cells: number[], p: number) => {
  const n = cells.length - 1
  const s = Math.min(Math.max(p, 0), 1) * n
  const i = Math.min(Math.floor(s), n - 1)
  const t = s - i
  const a = cc(g, cells[i])
  const b = cc(g, cells[i + 1])
  return { x: a.cx + (b.cx - a.cx) * t, y: a.cy + (b.cy - a.cy) * t }
}

function Room({
  g,
  shade = () => 0,
  chargerOp = 1,
  stairsOp = 1,
  stairsHot = 0,
  small = false,
}: {
  g: Grid
  shade?: (n: number) => number
  chargerOp?: number
  stairsOp?: number
  stairsHot?: number
  small?: boolean
}) {
  return (
    <g>
      {Array.from({ length: 9 }, (_, k) => {
        const n = k + 1
        const { cx, cy } = cc(g, n)
        const s = shade(n)
        const x = cx - g.c / 2 + 1
        const y = cy - g.c / 2 + 1
        return (
          <g key={n}>
            <rect x={x} y={y} width={g.c - 2} height={g.c - 2} rx={5} fill={ANIM.card} stroke={ANIM.border} />
            {s > 0 && <rect x={x} y={y} width={g.c - 2} height={g.c - 2} rx={5} fill={ANIM.accent} opacity={s * 0.55} />}
            {n === CHARGER && (
              <g opacity={chargerOp}>
                <rect x={x} y={y} width={g.c - 2} height={g.c - 2} rx={5} fill="none" stroke={ANIM.accent} strokeWidth={2} />
                <text x={cx} y={cy + 5} textAnchor="middle" fill={ANIM.accent} fontSize={small ? 11 : 14} fontWeight={600}>
                  {small ? '충전' : '충전기'}
                </text>
              </g>
            )}
            {n === STAIRS && (
              <g opacity={stairsOp}>
                <rect x={x} y={y} width={g.c - 2} height={g.c - 2} rx={5} fill={ANIM.object} opacity={0.22 + stairsHot * 0.4} />
                <text x={cx} y={cy + 5} textAnchor="middle" fill={ANIM.object} fontSize={small ? 11 : 14} fontWeight={600}>
                  계단
                </text>
              </g>
            )}
          </g>
        )
      })}
    </g>
  )
}

function Vacuum({ x, y, opacity = 1, lit = 0 }: { x: number; y: number; opacity?: number; lit?: number }) {
  return (
    <g opacity={opacity}>
      <circle cx={x} cy={y} r={14} fill={ANIM.text} stroke={ANIM.accent} strokeWidth={lit * 3} />
      <circle cx={x} cy={y} r={5} fill={ANIM.bg} />
    </g>
  )
}

// ---------- chapter 1: learning from a score ----------

const G1: Grid = { x: 250, y: 56, c: 70 }
const REWARD_BEATS = 6
const TRIES = [1, 1, 1, 0, 1, 0, 0, 0] // 1 = fell on the stairs, 0 = reached the charger; the stairs get rarer

function Reward({ f }: { f: number }) {
  const room = fade(f, 0, 24)
  const stairs = beat(f, 1)
  const ask = beat(f, 2) * (1 - fade(f, 3 * BEAT, 3 * BEAT + 12))
  const t3 = 3 * BEAT
  const toCharger = fade(f, t3 + 8, t3 + 56)
  const toStairs = fade(f, t3 + 66, t3 + 100)
  const win = fade(f, t3 + 50, t3 + 62)
  const lose = fade(f, t3 + 96, t3 + 108)
  const level = win * (1 - lose) - lose
  const meterIn = beat(f, 3) * (1 - beat(f, 4))
  const back = fade(f, 4 * BEAT, 4 * BEAT + 20)
  const start = cc(G1, 7)
  const sp = { x: start.cx, y: start.cy }
  const v = f < t3 || f >= 4 * BEAT ? sp : toStairs > 0 ? along(G1, [7, 8, 5], toStairs) : along(G1, SHORT, toCharger)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={room}>
          <Room g={G1} stairsOp={stairs} stairsHot={0} />
        </g>
        <Vacuum x={v.x} y={v.y} opacity={room} lit={ask} />
        <g opacity={ask}>
          <Arrow d={seg(G1, 7, 4)} t={ask} color={ANIM.muted} width={2} />
          <Arrow d={seg(G1, 7, 8)} t={ask} color={ANIM.muted} width={2} />
          <text x={start.cx - 34} y={start.cy - 22} fill={ANIM.accent} fontSize={26} fontWeight={600}>
            ?
          </text>
        </g>
        <g opacity={meterIn}>
          <text x={140} y={62} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            받은 점수
          </text>
          <rect x={128} y={70} width={24} height={200} rx={6} fill={ANIM.card} stroke={ANIM.border} />
          <line x1={122} y1={170} x2={158} y2={170} stroke={ANIM.muted} strokeWidth={1} />
          {level > 0 && <rect x={129} y={170 - level * 98} width={22} height={level * 98} fill={ANIM.accent} />}
          {level < 0 && <rect x={129} y={170} width={22} height={-level * 98} fill={ANIM.object} />}
        </g>
        <g opacity={back}>
          <text x={620} y={88} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            시도한 결과
          </text>
          {TRIES.map((fell, i) => {
            const t = fade(f, 4 * BEAT + 20 + i * 8, 4 * BEAT + 34 + i * 8)
            return <circle key={i} cx={560 + (i % 4) * 36} cy={130 + Math.floor(i / 4) * 36} r={11} fill={fell ? ANIM.object : ANIM.accent} opacity={t * 0.9} />
          })}
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '청소기 로봇이 방에 있습니다. 충전기까지 돌아가야 하지요' },
          { from: 1 * BEAT, text: '방 한가운데에는 계단이 있어서, 떨어지면 큰일입니다' },
          { from: 2 * BEAT, text: '어느 쪽으로 가라고 알려 주는 사람은 없습니다' },
          { from: 3 * BEAT, text: '움직여 본 뒤에야 점수가 나옵니다' },
          { from: 3 * BEAT + 60, text: '충전기면 좋은 점수, 계단이면 나쁜 점수입니다' },
          { from: 4 * BEAT, text: '시도해 보며 점수가 높은 길을 찾는 방법이 있습니다' },
          { from: 5 * BEAT, text: '이 방법을 reinforcement learning 이라 부릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: two machines ----------

const MACHINES_BEATS = 7
const AX = 220
const BX = 580

function Machines({ f }: { f: number }) {
  const both = fade(f, 0, 24)
  const first = beat(f, 1, 30)
  const keep = beat(f, 2, 20)
  const reveal = beat(f, 3, 40)
  const test = beat(f, 4, 30)
  const bonus = beat(f, 5, 40)
  const coinsOut = 1 - reveal
  const bars34 = reveal * (1 - test)
  const base = 280
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Chip x={AX - 90} y={56} w={180} h={56} label="기계 A" size={20} opacity={both} lit={f >= 4 * BEAT ? test * 0.8 : 0} />
        <Chip x={BX - 90} y={56} w={180} h={56} label="기계 B" size={20} opacity={both} lit={bonus} />
        {/* beat 1: one pull each */}
        <g opacity={coinsOut}>
          <circle cx={AX + (f >= 2 * BEAT ? -2.5 * 28 : 0)} cy={146} r={10} fill={ANIM.accent} opacity={first} />
          <circle cx={BX} cy={146} r={10} fill="none" stroke={ANIM.muted} strokeWidth={2} strokeDasharray="3 3" opacity={first} />
          {/* beat 2: only A is pulled from now on */}
          {[1, 2, 3, 4, 5].map((i) => (
            <circle key={i} cx={AX + (i - 2.5) * 28} cy={146} r={10} fill={ANIM.accent} opacity={fade(f, 2 * BEAT + i * 14, 2 * BEAT + i * 14 + 10)} />
          ))}
          <text x={BX} y={196} textAnchor="middle" fill={ANIM.muted} fontSize={26} opacity={keep}>
            ?
          </text>
          <text x={AX} y={196} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={keep}>
            계속 A 만
          </text>
        </g>
        {/* beat 3: pulled for a long time, B gives more */}
        <g opacity={bars34}>
          <rect x={AX - 22} y={base - 60 * reveal} width={44} height={60 * reveal} rx={4} fill={ANIM.muted} />
          <rect x={BX - 22} y={base - 120 * reveal} width={44} height={120 * reveal} rx={4} fill={ANIM.accent} />
          <text x={AX} y={base + 18} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            오래 당긴 평균
          </text>
          <text x={BX} y={base + 18} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            오래 당긴 평균
          </text>
        </g>
        {/* beat 4: mostly A, sometimes B */}
        <g opacity={test * (1 - bonus)}>
          <Chip x={370} y={228} w={60} h={34} label="나" size={16} />
          <Arrow d={line(385, 226, AX + 50, 120)} t={test} color={ANIM.accent} width={5} />
          <Arrow d={line(415, 226, BX - 50, 120)} t={test} color={ANIM.muted} width={1.5} />
          <text x={266} y={186} textAnchor="end" fill={ANIM.accent} fontSize={14}>
            대부분
          </text>
          <text x={534} y={186} fill={ANIM.muted} fontSize={14}>
            가끔
          </text>
        </g>
        {/* beat 5: the less a machine was pulled, the more hope is added */}
        <g opacity={bonus}>
          {Array.from({ length: 8 }, (_, i) => (
            <circle key={`a${i}`} cx={AX + (i - 3.5) * 16} cy={134} r={4} fill={ANIM.muted} />
          ))}
          {Array.from({ length: 2 }, (_, i) => (
            <circle key={`b${i}`} cx={BX + (i - 0.5) * 16} cy={134} r={4} fill={ANIM.muted} />
          ))}
          <rect x={AX - 22} y={base - 70} width={44} height={70} rx={4} fill={ANIM.muted} />
          <rect x={AX - 22} y={base - 70 - 14 * bonus} width={44} height={14 * bonus} rx={4} fill="none" stroke={ANIM.accent} strokeWidth={2} strokeDasharray="4 3" />
          <rect x={BX - 22} y={base - 6} width={44} height={6} rx={2} fill={ANIM.muted} />
          <rect x={BX - 22} y={base - 6 - 110 * bonus} width={44} height={110 * bonus} rx={4} fill="none" stroke={ANIM.accent} strokeWidth={2} strokeDasharray="4 3" />
          <text x={AX + 70} y={base - 30} fill={ANIM.muted} fontSize={13}>
            당긴 횟수가 많음
          </text>
          <text x={BX + 40} y={base - 60} fill={ANIM.accent} fontSize={13}>
            덜 당겨서 기대가 큼
          </text>
          <text x={400} y={306} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            실선 = 지금까지의 평균, 점선 = 덜 당긴 만큼 더한 기대
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '이번에는 슬롯머신 두 대입니다. 어느 쪽이 동전을 더 주는지 모릅니다' },
          { from: 1 * BEAT, text: 'A 를 당기니 동전이 하나, B 를 당기니 한 개도 안 나왔습니다' },
          { from: 2 * BEAT, text: '그러면 A 가 낫다고 믿고, A 만 당기기 쉽습니다' },
          { from: 3 * BEAT, text: '하지만 B 는 첫 번에 운이 나빴을 뿐입니다' },
          { from: 3 * BEAT + 60, text: '오래 당기면 B 가 더 많이 줍니다' },
          { from: 4 * BEAT, text: '그래서 믿는 쪽을 주로 당기되, 가끔은 다른 쪽도 일부러 당겨 봅니다' },
          { from: 5 * BEAT, text: '덜 당겨 본 기계일수록 기대를 더 겁니다' },
          { from: 6 * BEAT, text: '이런 시험을 exploration 이라 부릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: moves that change the situation ----------

const G3: Grid = { x: 300, y: 56, c: 70 }
const MDP_BEATS = 6

function Mdp({ f }: { f: number }) {
  const g = G3
  const move = fade(f, 10, 70)
  const s1 = beat(f, 1)
  const slip = beat(f, 2, 30)
  const paths = beat(f, 3, 30)
  const detour = fade(f, 3 * BEAT + 50, 3 * BEAT + 90)
  const stars = beat(f, 4, 30)
  const look = (n: number) => {
    const dist = Math.abs(Math.floor((n - 1) / 3) - 2) + Math.abs(((n - 1) % 3) - 0)
    return f < 5 * BEAT ? 0 : fade(f, 5 * BEAT + 10 + dist * 22, 5 * BEAT + 28 + dist * 22) * 0.4
  }
  const c7 = cc(g, 7)
  const c4 = cc(g, 4)
  const c2 = cc(g, 2)
  const where = f < BEAT ? along(g, [7, 4], move) : f < 2 * BEAT ? { x: c4.cx, y: c4.cy } : f < 3 * BEAT ? { x: c2.cx, y: c2.cy } : { x: c7.cx, y: c7.cy }
  const vx = where.x
  const vy = where.y
  const old = cc(g, 7)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Room g={g} shade={look} />
        {/* beat 0: a move changes where the vacuum stands */}
        <circle cx={old.cx} cy={old.cy} r={14} fill="none" stroke={ANIM.muted} strokeWidth={1.5} strokeDasharray="3 3" opacity={f < 3 * BEAT ? 1 - fade(f, BEAT, BEAT + 10) : 0} />
        {/* beat 1: from the new spot there are new ways */}
        <g opacity={s1 * (1 - fade(f, 2 * BEAT, 2 * BEAT + 10))}>
          <Arrow d={seg(g, 4, 1)} t={s1} color={ANIM.accent} width={2} />
          <Arrow d={seg(g, 4, 7)} t={s1} color={ANIM.accent} width={2} />
          <Arrow d={seg(g, 4, 5)} t={s1} color={ANIM.object} width={2} />
        </g>
        {/* beat 2: a slippery floor */}
        <g opacity={slip * (1 - fade(f, 3 * BEAT, 3 * BEAT + 10))}>
          <Arrow d={seg(g, 2, 3, 14)} t={slip} color={ANIM.accent} width={5} />
          <Arrow d={seg(g, 2, 5, 14)} t={slip} color={ANIM.object} width={1.5} />
          <Arrow d={arc(cc(g, 2).cx - 8, cc(g, 2).cy - 20, cc(g, 2).cx + 8, cc(g, 2).cy - 20, -18)} t={slip} color={ANIM.muted} width={1.5} />
        </g>
        {/* beat 3: a short way and a way around */}
        <g opacity={paths * (1 - beat(f, 5, 20))}>
          {SHORT.slice(0, -1).map((n, i) => (
            <Arrow key={n} d={seg(g, n, SHORT[i + 1])} t={paths} color={ANIM.accent} width={3} />
          ))}
          <g opacity={detour}>
            <Arrow d={`M ${cc(g, 1).cx - 20} ${cc(g, 1).cy + 14} Q ${g.x - 56} ${cc(g, 4).cy - 8} ${cc(g, 4).cx - 20} ${cc(g, 4).cy - 14}`} t={detour} color={ANIM.muted} width={2} />
            <Arrow d={`M ${cc(g, 4).cx - 22} ${cc(g, 4).cy - 6} Q ${g.x - 22} ${cc(g, 4).cy - 40} ${cc(g, 1).cx - 22} ${cc(g, 1).cy + 6}`} t={detour} color={ANIM.muted} width={2} />
            <text x={g.x - 64} y={cc(g, 4).cy + 30} textAnchor="end" fill={ANIM.muted} fontSize={13}>
              돌아가는 길
            </text>
          </g>
        </g>
        {/* beat 4: late points count for less */}
        <g opacity={stars * (1 - beat(f, 5, 20))}>
          <circle cx={580} cy={110} r={16} fill={ANIM.accent} />
          <text x={612} y={116} fill={ANIM.text} fontSize={15}>
            빨리 닿으면
          </text>
          <circle cx={580} cy={186} r={9} fill={ANIM.accent} opacity={0.55} />
          <text x={612} y={192} fill={ANIM.text} fontSize={15}>
            늦게 닿으면
          </text>
          <text x={580} y={244} fill={ANIM.muted} fontSize={13}>
            원 크기 = 받는 점수
          </text>
        </g>
        <g opacity={beat(f, 5)}>
          <text x={580} y={150} fill={ANIM.accent} fontSize={14}>
            내다보는 범위
          </text>
        </g>
        <Vacuum x={vx} y={vy} />
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '청소기는 한 칸 움직이면 서 있는 자리가 바뀝니다' },
          { from: 1 * BEAT, text: '자리가 바뀌면 갈 수 있는 길도, 얻을 점수도 달라집니다' },
          { from: 2 * BEAT, text: '바닥이 미끄러우면 가려던 쪽으로 못 갈 때도 있습니다' },
          { from: 3 * BEAT, text: '충전기까지 가는 길은 짧은 길도 있고 돌아가는 길도 있습니다' },
          { from: 4 * BEAT, text: '같은 점수라도 늦게 받을수록 조금씩 깎아서 셉니다' },
          { from: 5 * BEAT, text: '깎는 정도가 작을수록 더 먼 미래까지 내다보고 길을 고릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: passing "how good a spot is" back ----------

const G4: Grid = { x: 340, y: 56, c: 70 }
const SPREAD_BEATS = 6
// how good each spot is when the vacuum takes the short way: the nearer the charger, the better
const GOODNESS: Record<number, number> = { 2: 1, 6: 1, 1: 0.9, 9: 0.9, 4: 0.81, 8: 0.81, 7: 0.73 }
const LEVEL_OF: Record<number, number> = { 2: 0, 6: 0, 1: 1, 9: 1, 4: 2, 8: 2, 7: 3 }
const LADDER = ['충전기 옆', '한 걸음 더', '두 걸음 더', '출발 칸']
const POLICY: [number, number][] = [
  [7, 4],
  [4, 1],
  [1, 2],
  [2, 3],
  [8, 9],
  [9, 6],
  [6, 3],
]

function Spread({ f }: { f: number }) {
  const g = G4
  const lit = (level: number) => beat(f, level, 30)
  const shade = (n: number) => {
    const lv = LEVEL_OF[n]
    return lv === undefined ? 0 : lit(lv) * GOODNESS[n]
  }
  const back = beat(f, 2, 30)
  const stairs = beat(f, 4, 30)
  const policy = beat(f, 5, 40)
  const start = cc(g, 7)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {/* the colour scale */}
        <g>
          <text x={160} y={62} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            좋은 정도
          </text>
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x={146} y={72 + i * 38} width={28} height={34} rx={4} fill={ANIM.accent} opacity={0.12 + (1 - i / 4) * 0.55} />
          ))}
          <text x={186} y={94} fill={ANIM.muted} fontSize={13}>
            더 좋음
          </text>
          <text x={186} y={250} fill={ANIM.muted} fontSize={13}>
            덜 좋음
          </text>
        </g>
        <Room g={g} shade={shade} stairsHot={stairs} />
        {/* beat 2: it flows backwards, from the better spot to the one before it */}
        <g opacity={back * (1 - policy)}>
          <Arrow d={seg(g, 1, 4, 14)} t={back} color={ANIM.accent} width={2} />
          <Arrow d={seg(g, 9, 8, 14)} t={back} color={ANIM.accent} width={2} />
          <Arrow d={seg(g, 2, 1, 14)} t={back} color={ANIM.accent} width={2} />
          <Arrow d={seg(g, 6, 9, 14)} t={back} color={ANIM.accent} width={2} />
        </g>
        {/* beat 3: from the start, compare the two neighbours */}
        <g opacity={beat(f, 3, 30) * (1 - policy)}>
          <Arrow d={seg(g, 7, 4)} t={1} color={ANIM.text} width={3} />
          <Arrow d={seg(g, 7, 8)} t={1} color={ANIM.text} width={3} />
        </g>
        {/* beat 5: the chosen way from every spot */}
        <g opacity={policy}>
          {POLICY.map(([a, b]) => (
            <Arrow key={`${a}${b}`} d={seg(g, a, b)} t={policy} color={ANIM.text} width={2.5} />
          ))}
        </g>
        <Vacuum x={start.cx} y={start.cy} opacity={beat(f, 3)} />
        {/* the ladder on the right, in step with the grid */}
        {LADDER.map((label, i) => (
          <g key={label}>
            <Chip x={620} y={64 + i * 62} w={130} h={40} label={label} size={15} opacity={lit(i)} lit={f >= (i + 1) * BEAT || i === 3 ? 0 : 0.8} />
            {i < 3 && <Arrow d={line(685, 106 + i * 62, 685, 124 + i * 62)} t={lit(i + 1)} color={ANIM.muted} width={1.5} />}
          </g>
        ))}
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '충전기 바로 옆 자리는 한 걸음이면 점수를 얻으니 좋은 자리입니다' },
          { from: 1 * BEAT, text: '그 옆 자리는 한 걸음 더 멀어서 조금 덜 좋습니다' },
          { from: 2 * BEAT, text: '이렇게 좋은 정도가 한 걸음씩 거꾸로 전해집니다' },
          { from: 3 * BEAT, text: '출발 칸까지 전해지면, 이웃 자리를 비교해 길을 고를 수 있습니다' },
          { from: 4 * BEAT, text: '계단 자리는 좋지 않아서, 고른 길이 그쪽을 비켜 갑니다' },
          { from: 5 * BEAT, text: '이 정도를 value 라고 합니다' },
          { from: 5 * BEAT + 60, text: '구하는 방법은 value iteration 입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: learning from trips alone ----------

const G5: Grid = { x: 170, y: 56, c: 70 }
const GT: Grid = { x: 560, y: 90, c: 44 }
const LEARN_BEATS = 4

function Learn({ f }: { f: number }) {
  const unknown = fade(f, 0, 24) * (1 - beat(f, 1, 20))
  const tableIn = beat(f, 1, 30)
  const t1 = fade(f, BEAT + 10, BEAT + 100)
  const t2 = fade(f, 2 * BEAT + 10, 2 * BEAT + 100)
  const cyc = f >= 3 * BEAT ? ((f - 3 * BEAT) % 60) / 60 : 0
  const start = cc(G5, 7)
  const pos = f < 2 * BEAT ? (t1 > 0 && t1 < 1 ? along(G5, SHORT, t1) : { x: start.cx, y: start.cy }) : f < 3 * BEAT ? along(G5, SHORT, t2) : along(G5, SHORT, cyc)
  const learned: Record<number, number> = {
    2: fade(f, 2 * BEAT + 80, 2 * BEAT + 105) * 1,
    1: fade(f, 3 * BEAT + 0, 3 * BEAT + 20) * 0.9,
    4: fade(f, 3 * BEAT + 40, 3 * BEAT + 60) * 0.81,
    7: fade(f, 3 * BEAT + 80, 3 * BEAT + 100) * 0.73,
  }
  const gt = cc(GT, 2)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Room g={G5} />
        {/* beat 0: nobody knows how slippery the floor is */}
        <g opacity={unknown}>
          {[1, 2, 4, 6, 7, 8, 9].map((n) => (
            <text key={n} x={cc(G5, n).cx} y={cc(G5, n).cy + 30} textAnchor="middle" fill={ANIM.muted} fontSize={20}>
              ~
            </text>
          ))}
          <text x={start.cx + 30} y={start.cy - 20} fill={ANIM.accent} fontSize={26} fontWeight={600}>
            ?
          </text>
        </g>
        <Vacuum x={pos.x} y={pos.y} />
        {/* the memory table */}
        <g opacity={tableIn}>
          <text x={GT.x + 66} y={GT.y - 14} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            기억 표
          </text>
          <Room g={GT} small shade={(n) => learned[n] ?? 0} />
          <text x={GT.x + 66} y={GT.y + 152} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={beat(f, 3)}>
            밝을수록 좋은 자리로 적음
          </text>
        </g>
        <g opacity={fade(f, 2 * BEAT + 78, 2 * BEAT + 100) * (1 - beat(f, 3, 10))}>
          <Arrow d={arc(cc(G5, 2).cx + 20, cc(G5, 2).cy - 30, gt.cx - 24, gt.cy - 10, -60)} t={1} color={ANIM.accent} width={2} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '그런데 바닥이 얼마나 미끄러운지 로봇은 미리 모릅니다' },
          { from: 1 * BEAT, text: '그래서 직접 움직여 보고, 겪은 일만으로 기억 표를 고칩니다' },
          { from: 2 * BEAT, text: '로봇은 충전기에 닿은 경험으로 바로 앞 칸의 표를 고칩니다' },
          { from: 3 * BEAT, text: '되풀이할수록 기억이 출발 칸까지 올라옵니다' },
          { from: 3 * BEAT + 60, text: '이 방법을 Q-learning 이라 부릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 6: a robot arm ----------

const ARM_BEATS = 5
const BASE = { x: 130, y: 236 }
const TARGET = { x: 640, y: 112 }
const TRAIL = Array.from({ length: 7 }, (_, i) => {
  const t = i / 6
  return { x: 200 + (TARGET.x - 30 - 200) * t, y: BASE.y - 6 - (BASE.y - TARGET.y - 6) * t - 46 * Math.sin(Math.PI * t) }
})

function Arm({ f }: { f: number }) {
  const move = fade(f, 10, 100)
  const s = move * 6
  const i = Math.min(Math.floor(s), 5)
  const hand = { x: TRAIL[i].x + (TRAIL[i + 1].x - TRAIL[i].x) * (s - i), y: TRAIL[i].y + (TRAIL[i + 1].y - TRAIL[i].y) * (s - i) }
  const end = beat(f, 1, 30)
  const spread = (k: number) => (f < 2 * BEAT ? 0 : fade(f, 2 * BEAT + (6 - k) * 14, 2 * BEAT + (6 - k) * 14 + 16))
  const rings = beat(f, 3, 40)
  const lit = (k: number) => (f >= 3 * BEAT ? Math.max(spread(k), (k / 6) * rings) : spread(k))
  const h = f < BEAT ? hand : TRAIL[6]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={fade(f, 0, 20)}>
          <circle cx={TARGET.x} cy={TARGET.y} r={22} fill="none" stroke={ANIM.accent} strokeWidth={2} />
          <text x={TARGET.x} y={TARGET.y + 5} textAnchor="middle" fill={ANIM.accent} fontSize={13}>
            목표
          </text>
          <circle cx={BASE.x} cy={BASE.y} r={18} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          <text x={BASE.x} y={BASE.y + 5} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            팔
          </text>
        </g>
        <g opacity={rings}>
          {[36, 70, 104].map((r, k) => (
            <circle key={r} cx={TARGET.x} cy={TARGET.y} r={r} fill={ANIM.accent} opacity={0.14 - k * 0.04} />
          ))}
        </g>
        <line x1={BASE.x + 18} y1={BASE.y} x2={h.x} y2={h.y} stroke={ANIM.muted} strokeWidth={4} strokeLinecap="round" opacity={fade(f, 0, 20) * (1 - fade(f, BEAT, BEAT + 20))} />
        {TRAIL.map((p, k) => (
          <circle
            key={k}
            cx={p.x}
            cy={p.y}
            r={k === 6 ? 12 : 7}
            fill={ANIM.accent}
            opacity={f < BEAT ? 0 : k === 6 ? end : Math.max(0.2 * end, lit(k) * 0.9)}
          />
        ))}
        <circle cx={h.x} cy={h.y} r={9} fill={ANIM.text} opacity={1 - fade(f, BEAT - 10, BEAT)} />
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇 팔이 손끝을 목표점에 가져가는 과제도 같은 구조입니다' },
          { from: 1 * BEAT, text: '점수는 목표에 닿은 마지막에야 나옵니다' },
          { from: 2 * BEAT, text: '끝의 점수가 앞의 움직임으로 거꾸로 전해져 좋은 움직임을 가려냅니다' },
          { from: 3 * BEAT, text: '점수를 어떻게 주느냐가 배울 행동을 정합니다' },
          { from: 4 * BEAT, text: '가까워질수록 점수를 더 주면 빨리 배웁니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '점수 기반 학습', beats: REWARD_BEATS, Scene: Reward },
  { title: '두 기계의 선택', beats: MACHINES_BEATS, Scene: Machines },
  { title: '이어진 길', beats: MDP_BEATS, Scene: Mdp },
  { title: '가치 전파', beats: SPREAD_BEATS, Scene: Spread },
  { title: '경험 기반 학습', beats: LEARN_BEATS, Scene: Learn },
  { title: '로봇 팔', beats: ARM_BEATS, Scene: Arm },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function BanditMdpIntro() {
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
  component: BanditMdpIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
