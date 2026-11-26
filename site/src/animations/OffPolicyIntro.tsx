import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole off-policy lesson told without a single number or formula, around one example: a robot practising to plug a
// part into a socket. Every try costs real time → keep the tries in a box and study random ones from it (replay buffer)
// → the answer key is computed from the robot's own guess, so it runs away as the guess is fixed; freeze a copy (target
// network) → picking the highest of noisy guesses is too generous; keep the lower of two judges (clipped double Q) → a
// continuous action cannot be searched, so an actor proposes and a critic scores (actor-critic) → keep several equally
// good ways open with a bonus (entropy bonus) → on a real robot, mix human demonstrations into the box (SERL). One beat
// is one caption; nothing moves that the caption does not talk about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const BASE = 290 // the floor of the bar charts

/** one record of a try: a check for a plug that went in, a cross for one that missed; `human` marks a demonstration */
function Card({ x, y, w = 80, h = 44, ok, human = false, lit = 0, opacity = 1 }: { x: number; y: number; w?: number; h?: number; ok: boolean; human?: boolean; lit?: number; opacity?: number }) {
  const cx = x + w / 2
  const cy = y + h / 2
  const s = h / 44
  return (
    <g opacity={opacity}>
      <rect x={x} y={y} width={w} height={h} rx={8} fill={ANIM.card} stroke={lit > 0 || human ? ANIM.accent : ANIM.border} strokeWidth={1.5 + lit * 1.5 + (human ? 0.5 : 0)} />
      {ok ? (
        <path d={`M ${cx - 10 * s} ${cy + 1 * s} L ${cx - 3 * s} ${cy + 8 * s} L ${cx + 11 * s} ${cy - 8 * s}`} fill="none" stroke={ANIM.accent} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d={`M ${cx - 8 * s} ${cy - 8 * s} L ${cx + 8 * s} ${cy + 8 * s} M ${cx + 8 * s} ${cy - 8 * s} L ${cx - 8 * s} ${cy + 8 * s}`} fill="none" stroke={ANIM.object} strokeWidth={3} strokeLinecap="round" />
      )}
    </g>
  )
}

/** the socket the plug goes into, with its slot on the left face */
function Socket({ x, y, w = 80, h = 70 }: { x: number; y: number; w?: number; h?: number }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={8} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
      <rect x={x} y={y + h / 2 - h / 10} width={w / 2} height={h / 5} fill={ANIM.bg} stroke={ANIM.muted} strokeWidth={1} />
    </g>
  )
}

// ---------- chapter 1: tries and the box ----------

const SOCKET = { x: 200, y: 140, w: 110, h: 96 }
const PLUG = { x: 114, y: 188 } // where the plug waits in front of the slot (its centre line)
const BOX = { x: 400, y: 70, w: 320, h: 150 }
const SLOT = (i: number) => ({ x: 420 + (i % 3) * 100, y: 90 + Math.floor(i / 3) * 64 })
const KINDS = [false, false, true, false, true, true]
const LEARNER = { x: 520, y: 250, w: 100, h: 40 }

const BOX_BEATS = 7

function Box({ f }: { f: number }) {
  const approach = fade(f, 8, 100)
  const miss1 = fade(f, BEAT, BEAT + 30) - fade(f, BEAT + 45, BEAT + 70)
  const miss2 = fade(f, BEAT + 70, BEAT + 90) - fade(f, BEAT + 100, BEAT + 118)
  const plugX = mix(30, PLUG.x, approach)
  const plugY = PLUG.y + 30 * miss1 - 30 * miss2
  const clock = beat(f, 2)
  const hand = ((f - 2 * BEAT) / 30) * Math.PI * 2
  const first = beat(f, 3)
  const boxIn = beat(f, 4, 30)
  const toSlot = fade(f, 4 * BEAT + 20, 4 * BEAT + 60)
  const slotIn = (i: number) => fade(f, 4 * BEAT + 50 + i * 12, 4 * BEAT + 74 + i * 12)
  const picks = f < 5 * BEAT + 60 ? [1, 3, 5] : [1, 2, 5]
  const pickIn = beat(f, 5)
  const name = beat(f, 6)
  const firstPos = { x: mix(316, SLOT(0).x, toSlot), y: mix(96, SLOT(0).y, toSlot) }
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Socket x={SOCKET.x} y={SOCKET.y} w={SOCKET.w} h={SOCKET.h} />
        <g opacity={fade(f, 0, 14)}>
          <rect x={plugX} y={plugY - 9} width={80} height={18} rx={4} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={2} />
        </g>
        <path d={`M ${SOCKET.x + 22} ${PLUG.y + 26} l 16 16 M ${SOCKET.x + 38} ${PLUG.y + 26} l -16 16`} stroke={ANIM.object} strokeWidth={3} strokeLinecap="round" opacity={Math.min(1, Math.max(0, miss1) * 2)} />
        <path d={`M ${SOCKET.x + 22} ${PLUG.y - 42} l 16 16 M ${SOCKET.x + 38} ${PLUG.y - 42} l -16 16`} stroke={ANIM.object} strokeWidth={3} strokeLinecap="round" opacity={Math.min(1, Math.max(0, miss2) * 2)} />

        <g opacity={clock}>
          <circle cx={250} cy={85} r={28} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          <line x1={250} y1={85} x2={250 + Math.sin(hand) * 19} y2={85 - Math.cos(hand) * 19} stroke={ANIM.accent} strokeWidth={3} strokeLinecap="round" />
          <circle cx={250} cy={85} r={2.5} fill={ANIM.text} />
        </g>

        <Card x={firstPos.x} y={firstPos.y} ok={KINDS[0]} opacity={first} />
        <g opacity={boxIn}>
          <rect x={BOX.x} y={BOX.y} width={BOX.w} height={BOX.h} rx={12} fill="none" stroke={ANIM.border} strokeWidth={1.5} strokeDasharray="6 5" />
        </g>
        {KINDS.slice(1).map((ok, k) => {
          const i = k + 1
          return <Card key={i} x={SLOT(i).x} y={SLOT(i).y} ok={ok} opacity={slotIn(k + 1)} lit={pickIn * (picks.includes(i) ? 1 : 0)} />
        })}
        <g opacity={pickIn}>
          <Chip x={LEARNER.x} y={LEARNER.y} w={LEARNER.w} h={LEARNER.h} label="학습" size={17} lit={1} />
          <Arrow d={line(BOX.x + BOX.w / 2, BOX.y + BOX.h + 4, LEARNER.x + LEARNER.w / 2, LEARNER.y - 4)} t={pickIn} color={ANIM.accent} width={2} />
        </g>
        <text x={BOX.x} y={BOX.y - 12} fill={ANIM.accent} fontSize={16} fontWeight={600} opacity={name}>
          replay buffer
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇이 부품을 소켓에 꽂는 연습을 합니다' },
          { from: 1 * BEAT, text: '처음에는 빗나가서 몇 번이고 다시 해야 합니다' },
          { from: 2 * BEAT, text: '시도 하나하나에 진짜 시간이 듭니다' },
          { from: 3 * BEAT, text: '시도가 끝날 때마다 기록이 한 장 남습니다' },
          { from: 4 * BEAT, text: '한 번 쓰고 버리기는 아까우니 상자에 계속 모아 둡니다' },
          { from: 5 * BEAT, text: '공부할 때는 상자에서 아무 기록이나 섞어 꺼냅니다' },
          { from: 5 * BEAT + 60, text: '같은 기록을 몇 번이고 써도 됩니다' },
          { from: 6 * BEAT, text: '이 상자를 replay buffer 라고 부릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: the answer key that runs away ----------

const GUESS = { x: 90, y: 100, w: 140, h: 44 }
const COPY = { x: 90, y: 210, w: 140, h: 44 }
const TARGET_X = 340
const MINE_X = 470
const BAR_W = 70

const TARGET_BEATS = 6

function Target({ f }: { f: number }) {
  const intro = beat(f, 0, 40)
  const e = (i: number) => fade(f, i * BEAT + 20, i * BEAT + 80)
  const mineH = 70 + 15 * e(1) + 15 * e(2) + 60 * e(4)
  const tgtH = 110 + 20 * e(1) + 30 * e(2)
  const copy = beat(f, 3, 30)
  const frozen = copy
  const gap = beat(f, 1, 30)
  const tgtTop = BASE - tgtH
  const mineTop = BASE - mineH
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={intro}>
          <Chip x={GUESS.x} y={GUESS.y} w={GUESS.w} h={GUESS.h} label="로봇의 짐작" size={16} />
          <rect x={TARGET_X} y={tgtTop} width={BAR_W} height={tgtH} rx={5} fill={frozen > 0.5 ? ANIM.accent : ANIM.object} opacity={0.85} />
          <rect x={MINE_X} y={mineTop} width={BAR_W} height={mineH} rx={5} fill={ANIM.muted} opacity={0.85} />
          <text x={TARGET_X + BAR_W / 2} y={BASE + 18} textAnchor="middle" fill={ANIM.text} fontSize={14}>
            정답
          </text>
          <text x={MINE_X + BAR_W / 2} y={BASE + 18} textAnchor="middle" fill={ANIM.text} fontSize={14}>
            내 점수
          </text>
          <line x1={300} y1={BASE} x2={560} y2={BASE} stroke={ANIM.border} strokeWidth={1.5} />
        </g>
        <g opacity={1 - copy}>
          <Arrow d={line(GUESS.x + GUESS.w, GUESS.y + GUESS.h - 4, TARGET_X - 4, BASE - 50)} t={beat(f, 0, 60)} color={ANIM.object} width={2} />
        </g>
        <g opacity={gap * (1 - e(4))}>
          <line x1={TARGET_X + BAR_W} y1={tgtTop} x2={640} y2={tgtTop} stroke={ANIM.object} strokeWidth={1} strokeDasharray="4 4" />
          <line x1={MINE_X + BAR_W} y1={mineTop} x2={640} y2={mineTop} stroke={ANIM.object} strokeWidth={1} strokeDasharray="4 4" />
          <line x1={630} y1={tgtTop} x2={630} y2={mineTop} stroke={ANIM.object} strokeWidth={2.5} />
          <text x={642} y={(tgtTop + mineTop) / 2 + 5} fill={ANIM.object} fontSize={14}>
            차이
          </text>
        </g>
        <g opacity={copy}>
          <Chip x={COPY.x} y={COPY.y} w={COPY.w} h={COPY.h} label="복사본" size={17} lit={1} />
          <Arrow d={line(COPY.x + COPY.w, COPY.y + 8, TARGET_X - 4, BASE - 30)} t={copy} color={ANIM.accent} width={2} />
          <text x={COPY.x + COPY.w / 2} y={COPY.y + COPY.h + 20} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            잠시 고정
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '정답은 사실 로봇 자신의 짐작으로 계산한 값입니다' },
          { from: 1 * BEAT, text: '짐작을 고치면 정답도 같이 바뀝니다' },
          { from: 2 * BEAT, text: '쫓아갈수록 정답이 더 멀리 달아납니다' },
          { from: 3 * BEAT, text: '그래서 정답을 계산하는 쪽을 복사해 잠시 고정해 둡니다' },
          { from: 4 * BEAT, text: '고정한 정답에는 다가가 멈출 수 있습니다' },
          { from: 5 * BEAT, text: '이 복사본을 target network 라고 부릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: guesses that are too generous ----------

const ACTIONS = [
  { x: 110, h: 90 },
  { x: 220, h: 135 },
  { x: 330, h: 80 },
]
const TRUE_H = 100
const JUDGES = [
  { x: 520, h: 135, label: '심사 1' },
  { x: 610, h: 105, label: '심사 2' },
]

const GENEROUS_BEATS = 5

function Generous({ f }: { f: number }) {
  const bars = beat(f, 0, 40)
  const pick = beat(f, 1)
  const gap = beat(f, 2, 40)
  const judges = beat(f, 3, 40)
  const name = beat(f, 4)
  const trueY = BASE - TRUE_H
  const dim = 1 - 0.55 * judges
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={bars * dim}>
          {ACTIONS.map((a, i) => (
            <g key={i}>
              <rect x={a.x} y={BASE - a.h * bars} width={64} height={a.h * bars} rx={5} fill={i === 1 && pick > 0 ? ANIM.accent : ANIM.muted} opacity={0.85} />
              <text x={a.x + 32} y={BASE + 18} textAnchor="middle" fill={ANIM.text} fontSize={14}>
                동작 {['ㄱ', 'ㄴ', 'ㄷ'][i]}
              </text>
            </g>
          ))}
        </g>
        <g opacity={bars}>
          <line x1={90} y1={trueY} x2={720} y2={trueY} stroke={ANIM.text} strokeWidth={1.5} strokeDasharray="6 5" />
          <text x={720} y={trueY - 8} textAnchor="end" fill={ANIM.text} fontSize={13}>
            진짜 점수
          </text>
          <line x1={90} y1={BASE} x2={440} y2={BASE} stroke={ANIM.border} strokeWidth={1.5} />
        </g>
        <g opacity={pick * dim}>
          <text x={ACTIONS[1].x + 32} y={BASE - ACTIONS[1].h - 12} textAnchor="middle" fill={ANIM.accent} fontSize={15}>
            고름
          </text>
        </g>
        <g opacity={gap * dim}>
          <line x1={ACTIONS[1].x + 78} y1={trueY} x2={ACTIONS[1].x + 78} y2={BASE - ACTIONS[1].h} stroke={ANIM.object} strokeWidth={3} />
          <text x={ACTIONS[1].x + 88} y={(trueY + BASE - ACTIONS[1].h) / 2 + 5} fill={ANIM.object} fontSize={14}>
            부풀려진 만큼
          </text>
        </g>
        <g opacity={judges}>
          {JUDGES.map((j, i) => {
            const lower = i === 1
            return (
              <g key={j.label}>
                <rect x={j.x} y={BASE - j.h} width={64} height={j.h} rx={5} fill={lower ? ANIM.accent : ANIM.muted} opacity={lower ? 0.9 : 0.5} />
                <text x={j.x + 32} y={BASE + 18} textAnchor="middle" fill={ANIM.text} fontSize={14}>
                  {j.label}
                </text>
              </g>
            )
          })}
          <text x={642} y={BASE - JUDGES[0].h - 14} textAnchor="middle" fill={ANIM.accent} fontSize={15}>
            낮은 쪽을 씀
          </text>
        </g>
        <text x={565} y={64} textAnchor="middle" fill={ANIM.accent} fontSize={17} fontWeight={600} opacity={name}>
          clipped double Q
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '점수는 짐작이라 동작마다 조금씩 틀립니다' },
          { from: 1 * BEAT, text: '가장 높게 짐작한 동작을 고릅니다' },
          { from: 2 * BEAT, text: '높게 튄 쪽만 고르니 점수가 실제보다 후해집니다' },
          { from: 3 * BEAT, text: '심사를 둘이 하고 낮게 매긴 쪽을 쓰면 덜 후해집니다' },
          { from: 4 * BEAT, text: '작은 쪽을 쓰는 이 방법을 clipped double Q 라고 부릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: the actor and the critic ----------

const HILL = { x0: 110, x1: 490, peak: 300, top: 170 }
const hillH = (x: number) => Math.max(0, HILL.top - 0.0047 * (x - HILL.peak) ** 2)
const hillY = (x: number) => BASE - hillH(x)
const HILL_PATH = Array.from({ length: 39 }, (_, i) => {
  const x = HILL.x0 + (i * (HILL.x1 - HILL.x0)) / 38
  return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${hillY(x).toFixed(1)}`
}).join(' ')
const DOTS = [130, 160, 190, 220, 250, 280, 310, 340, 370, 400, 430, 460]
const ACTOR = { x: 590, y: 90, w: 120, h: 46 }
const CRITIC = { x: 590, y: 200, w: 120, h: 46 }

const ACTOR_BEATS = 6

function ActorCritic({ f }: { f: number }) {
  const hill = beat(f, 0, 40)
  const dots = beat(f, 1, 60)
  const actor = beat(f, 2, 30)
  const critic = beat(f, 3, 30)
  const move = fade(f, 4 * BEAT + 20, 4 * BEAT + 90)
  const names = beat(f, 4, 40)
  const markX = mix(190, 290, move)
  const markY = hillY(markX)
  const showDots = dots * (1 - actor)
  const dotCount = Math.ceil(DOTS.length * fade(f, BEAT, BEAT + 80))
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={hill}>
          <line x1={90} y1={BASE} x2={510} y2={BASE} stroke={ANIM.border} strokeWidth={1.5} />
          <path d={HILL_PATH} fill="none" stroke={ANIM.accent} strokeWidth={3} strokeLinecap="round" />
          <text x={300} y={BASE + 18} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            손목 각도 →
          </text>
          <text x={100} y={80} fill={ANIM.muted} fontSize={13}>
            점수
          </text>
        </g>
        <g opacity={showDots}>
          {DOTS.slice(0, dotCount).map((x) => (
            <circle key={x} cx={x} cy={hillY(x)} r={5} fill={ANIM.card} stroke={ANIM.text} strokeWidth={1.5} />
          ))}
        </g>
        <g opacity={actor}>
          <Chip x={ACTOR.x} y={ACTOR.y} w={ACTOR.w} h={ACTOR.h} label="배우" size={18} />
          <circle cx={markX} cy={markY} r={8} fill={ANIM.object} />
          <Arrow d={arc(ACTOR.x, ACTOR.y + 14, markX + 8, markY - 8, -50)} t={actor} color={ANIM.object} width={1.5} />
        </g>
        <g opacity={critic}>
          <Chip x={CRITIC.x} y={CRITIC.y} w={CRITIC.w} h={CRITIC.h} label="평론가" size={18} />
          <Arrow d={arc(CRITIC.x, CRITIC.y + 22, markX + 8, markY + 6, 50)} t={critic} color={ANIM.accent} width={1.5} />
        </g>
        <g opacity={names}>
          <text x={ACTOR.x + ACTOR.w / 2} y={ACTOR.y + ACTOR.h + 20} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            actor
          </text>
          <text x={CRITIC.x + CRITIC.w / 2} y={CRITIC.y + CRITIC.h + 20} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            critic
          </text>
        </g>
        {move > 0 && <path d={line(190, hillY(190) - 20, markX, markY - 20)} stroke={ANIM.object} strokeWidth={1.5} opacity={0.6} />}
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '손목 각도처럼 동작은 숫자가 끊임없이 이어지고, 각도마다 점수가 있습니다' },
          { from: 1 * BEAT, text: '가장 높은 점수를 찾으려면 각도를 일일이 재 봐야 합니다' },
          { from: 2 * BEAT, text: '그래서 점수가 높은 동작을 바로 내놓는 배우를 따로 키웁니다' },
          { from: 3 * BEAT, text: '점수를 매기는 일은 평론가가 맡습니다' },
          { from: 4 * BEAT, text: '배우 역할은 평론가의 점수가 오르는 쪽으로 동작을 옮깁니다' },
          { from: 5 * BEAT, text: '이 짝을 actor 와 critic 이라고 부릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: several good ways ----------

const WAY_FROM = { x: 130, y: 185 }
const WAY_TO = { x: 600, y: 185 }
const SOCKET2 = { x: 600, y: 150 }
const UP = -120
const DOWN = 120
const BAD = 190
const WAY_ARC = (bulge: number) => arc(WAY_FROM.x, WAY_FROM.y, WAY_TO.x - 6, WAY_TO.y, bulge)
/** the point `t` of the way along a quadratic path from WAY_FROM to WAY_TO with the given bulge */
const wayPoint = (bulge: number, t: number) => ({
  x: mix(WAY_FROM.x, WAY_TO.x - 6, t),
  y: (1 - t) ** 2 * WAY_FROM.y + 2 * (1 - t) * t * ((WAY_FROM.y + WAY_TO.y) / 2 + bulge) + t ** 2 * WAY_TO.y,
})

const WAYS_BEATS = 5

function Ways({ f }: { f: number }) {
  const two = beat(f, 0, 50)
  const block = fade(f, BEAT + 10, BEAT + 40) * (1 - fade(f, 2 * BEAT, 2 * BEAT + 20))
  const travel = fade(f, BEAT + 30, BEAT + 100)
  const bonus = beat(f, 2, 30)
  const bad = beat(f, 3, 50)
  const name = beat(f, 4)
  const dot = wayPoint(DOWN, travel)
  const upper = wayPoint(UP, 0.5)
  const lower = wayPoint(DOWN, 0.5)
  const worst = wayPoint(BAD, 0.5)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <rect x={WAY_FROM.x - 70} y={WAY_FROM.y - 7} width={56} height={14} rx={3} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={2} />
        <Socket x={SOCKET2.x} y={SOCKET2.y} />
        <Arrow d={WAY_ARC(UP)} t={two} color={ANIM.accent} width={3.5} head={false} />
        <Arrow d={WAY_ARC(DOWN)} t={two} color={ANIM.accent} width={3.5} head={false} />
        <Arrow d={WAY_ARC(BAD)} t={bad} color={ANIM.object} width={1.5} head={false} />
        <g opacity={block}>
          <rect x={upper.x - 14} y={upper.y - 14} width={28} height={28} rx={5} fill={ANIM.card} stroke={ANIM.object} strokeWidth={2.5} />
          <path d={`M ${upper.x - 7} ${upper.y - 7} l 14 14 M ${upper.x + 7} ${upper.y - 7} l -14 14`} stroke={ANIM.object} strokeWidth={3} strokeLinecap="round" />
        </g>
        {travel > 0 && travel < 1 && <circle cx={dot.x} cy={dot.y} r={7} fill={ANIM.text} />}
        <g opacity={bonus}>
          <text x={upper.x} y={upper.y + 26} textAnchor="middle" fill={ANIM.accent} fontSize={15}>
            + 보너스
          </text>
          <text x={upper.x} y={lower.y - 14} textAnchor="middle" fill={ANIM.accent} fontSize={15}>
            + 보너스
          </text>
        </g>
        <text x={worst.x} y={worst.y + 20} textAnchor="middle" fill={ANIM.object} fontSize={13} opacity={bad}>
          나쁜 길
        </text>
        <text x={400} y={64} textAnchor="middle" fill={ANIM.accent} fontSize={17} fontWeight={600} opacity={name}>
          entropy bonus
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '꽂는 길이 두 가지인데 둘 다 똑같이 좋다고 해 봅시다' },
          { from: 1 * BEAT, text: '한 길만 고집하면 그 길이 막혔을 때 낭패입니다' },
          { from: 1 * BEAT + 60, text: '다른 길이 있어야 합니다' },
          { from: 2 * BEAT, text: '그래서 길을 골고루 시도하면 보너스 점수를 얹어 줍니다' },
          { from: 3 * BEAT, text: '확실히 나쁜 길은 거의 가지 않고, 비슷하게 좋은 길은 자주 갑니다' },
          { from: 4 * BEAT, text: '이 보너스를 entropy bonus 라고 부릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 6: the real robot ----------

const ROBOT = { x: 60, y: 150, w: 110, h: 46 }
const REAL_BOX = { x: 270, y: 70, w: 270, h: 160 }
const REAL_SLOT = (i: number) => ({ x: 290 + (i % 3) * 80, y: 96 + Math.floor(i / 3) * 62 })
const REAL_LEARNER = { x: 630, y: 150, w: 110, h: 46 }
// the top row holds the human demonstrations, the bottom row the robot's own tries
const REAL_CARDS = [true, true, true, false, true, false]

const REAL_BEATS = 5

function Real({ f }: { f: number }) {
  const intro = beat(f, 0, 40)
  const cardIn = (i: number) => fade(f, 10 + i * 10, 34 + i * 10)
  const pickIn = beat(f, 1, 40)
  const picks = [0, 2, 4, 5]
  const live = beat(f, 2, 40)
  const done = beat(f, 3, 40)
  const name = beat(f, 4)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Chip x={ROBOT.x} y={ROBOT.y} w={ROBOT.w} h={ROBOT.h} label="로봇" size={18} opacity={fade(f, 0, 14)} />
        <g opacity={intro}>
          <rect x={REAL_BOX.x} y={REAL_BOX.y} width={REAL_BOX.w} height={REAL_BOX.h} rx={12} fill="none" stroke={ANIM.border} strokeWidth={1.5} strokeDasharray="6 5" />
          <text x={REAL_BOX.x} y={REAL_BOX.y - 12} fill={ANIM.muted} fontSize={13}>
            윗줄은 사람 시연, 아랫줄은 로봇이 해 본 기록
          </text>
        </g>
        {REAL_CARDS.map((ok, i) => (
          <Card key={i} x={REAL_SLOT(i).x} y={REAL_SLOT(i).y} w={64} h={40} ok={ok} human={i < 3} opacity={cardIn(i)} lit={pickIn * (picks.includes(i) ? 1 : 0)} />
        ))}
        <Chip x={REAL_LEARNER.x} y={REAL_LEARNER.y} w={REAL_LEARNER.w} h={REAL_LEARNER.h} label="학습" size={18} opacity={pickIn} lit={1} />
        <g opacity={pickIn * (1 - live * 0.6)}>
          <Arrow d={line(REAL_BOX.x + REAL_BOX.w + 4, REAL_BOX.y + REAL_BOX.h / 2, REAL_LEARNER.x - 4, REAL_LEARNER.y + 23)} t={pickIn} color={ANIM.accent} width={2} />
        </g>
        <g opacity={live}>
          <Arrow d={line(ROBOT.x + ROBOT.w, ROBOT.y + 23, REAL_BOX.x - 6, ROBOT.y + 23)} t={live} color={ANIM.muted} width={2} />
          <Arrow d={arc(REAL_LEARNER.x + 55, REAL_LEARNER.y + REAL_LEARNER.h + 4, ROBOT.x + 55, ROBOT.y + ROBOT.h + 4, 130)} t={live} color={ANIM.accent} width={2} />
          <text x={400} y={290} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            새로 배운 것을 로봇에게 보냄
          </text>
        </g>
        <g opacity={done}>
          <Card x={ROBOT.x + 15} y={ROBOT.y - 66} w={80} h={44} ok />
          <text x={ROBOT.x + 55} y={ROBOT.y - 76} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            꽂기 성공
          </text>
        </g>
        <text x={REAL_LEARNER.x + REAL_LEARNER.w / 2} y={REAL_LEARNER.y - 22} textAnchor="middle" fill={ANIM.accent} fontSize={20} fontWeight={600} opacity={name}>
          SERL
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '상자에는 로봇이 해 본 기록과 사람의 시연을 함께 넣을 수 있습니다' },
          { from: 1 * BEAT, text: '공부할 때는 두 종류를 반반씩 섞어 꺼냅니다' },
          { from: 2 * BEAT, text: '로봇은 계속 움직이고, 학습은 따로 진행되며 새로 배운 것을 보냅니다' },
          { from: 3 * BEAT, text: '이렇게 하면 실물 로봇도 짧은 시간에 꽂는 법을 익힙니다' },
          { from: 4 * BEAT, text: '시연을 섞어 이렇게 배우는 방법을 SERL 이라고 부릅니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '경험 상자', beats: BOX_BEATS, Scene: Box },
  { title: '움직이는 정답', beats: TARGET_BEATS, Scene: Target },
  { title: '후한 점수', beats: GENEROUS_BEATS, Scene: Generous },
  { title: '배우와 평론가', beats: ACTOR_BEATS, Scene: ActorCritic },
  { title: '여러 길', beats: WAYS_BEATS, Scene: Ways },
  { title: '실물 로봇', beats: REAL_BEATS, Scene: Real },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function OffPolicyIntro() {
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
  component: OffPolicyIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
