import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole Rigid Transforms lesson told without a single number or formula, following one example to the end: a wrist
// camera finds a cup, and the arm needs the cup's place as seen from its own body. Chapter 1 shows that the same cup has
// two descriptions → chapter 2 turns one into the other (match the direction first, then add the offset, never the
// reverse) → chapter 3 chains several such steps into one and walks it backwards → chapter 4 shows how a direction is
// written down (tilt-nod-turn loses a freedom when the nose points straight up, one axis plus one turn does not) and why
// two directions are joined by an even sweep, not an average → chapter 5 puts the chain inside a robot (tf2, odom, map).
// One beat is one caption; nothing moves that the caption does not talk about. The captions use the lessons' voice:
// polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

type V = { x: number; y: number }
/** rotate a screen-space vector by `a` radians (positive turns clockwise on screen) */
const rot = (v: V, a: number): V => ({ x: v.x * Math.cos(a) - v.y * Math.sin(a), y: v.x * Math.sin(a) + v.y * Math.cos(a) })
const add = (a: V, b: V): V => ({ x: a.x + b.x, y: a.y + b.y })
const seg = (a: V, b: V) => line(a.x, a.y, b.x, b.y)

// ---------- chapter 1: one cup, two descriptions ----------

const BODY = { x: 60, y: 190 }
const CAM = { x: 350, y: 90 }
const CUP = { x: 620, y: 175 }
const SEEN_BEATS = 6

function Seen({ f }: { f: number }) {
  const arm = fade(f, 0, 40)
  const cupIn = beat(f, 1)
  const camArrow = fade(f, BEAT + 30, BEAT + 80)
  const camLabel = beat(f, 2)
  const bodyArrow = fade(f, 3 * BEAT, 3 * BEAT + 50)
  const both = beat(f, 4)
  const swap = fade(f, 5 * BEAT, 5 * BEAT + 40)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Arrow d={line(148, 206, 350, 124)} t={arm} color={ANIM.muted} width={6} head={false} />
        <Chip x={BODY.x} y={BODY.y} label="몸통" opacity={fade(f, 0, 14)} />
        <Chip x={CAM.x} y={CAM.y} label="카메라" opacity={fade(f, 10, 24)} />
        <Chip x={CUP.x} y={CUP.y} label="컵" color={ANIM.object} opacity={cupIn} lit={both} />
        <Arrow d={line(440, 124, 624, 184)} t={camArrow} color={ANIM.accent} width={2.5 + both * 2} />
        <text x={560} y={120} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={camLabel}>
          카메라가 잰 컵 자리
        </text>
        <Arrow d={line(148, 236, 620, 224)} t={bodyArrow} color={ANIM.object} width={2.5 + both * 2} />
        <text x={384} y={262} textAnchor="middle" fill={ANIM.object} fontSize={14} opacity={bodyArrow}>
          팔에게 필요한 컵 자리
        </text>
        <g opacity={swap}>
          <Arrow d={line(480, 146, 480, 218)} t={swap} color={ANIM.text} width={2} />
          <text x={468} y={186} textAnchor="end" fill={ANIM.text} fontSize={14}>
            옮기는 계산
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇 팔 손목에 카메라가 달려 있습니다' },
          { from: 1 * BEAT, text: '카메라가 컵을 찾았습니다' },
          { from: 2 * BEAT, text: '카메라로는 컵이 자기 앞 어디쯤인지 알 수 있습니다' },
          { from: 3 * BEAT, text: '그런데 팔이 손을 뻗으려면 몸통에서 본 컵 자리가 필요합니다' },
          { from: 4 * BEAT, text: '같은 컵인데 어디서 재느냐에 따라 위치 값이 달라집니다' },
          { from: 5 * BEAT, text: '카메라 기준의 위치를 몸통 기준의 위치로 바꾸는 계산이 필요합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: match the direction first, then add the offset ----------

const O_A: V = { x: 80, y: 190 }
const O_B: V = { x: 400, y: 250 }
const TILT = -0.7 // radians: the camera's frame is turned counter-clockwise relative to the body's
const LOCAL: V = { x: 160, y: -40 } // the cup as the camera measured it, along the camera's own axes
const CUP_TRUE = add(O_B, rot(LOCAL, TILT))
const CUP_NAIVE = add(O_B, LOCAL)
const ORDER_BEATS = 6

function Axes({ at, angle, label, opacity = 1 }: { at: V; angle: number; label: string; opacity?: number }) {
  return (
    <g opacity={opacity}>
      <g transform={`translate(${at.x} ${at.y}) rotate(${(angle * 180) / Math.PI})`}>
        <line x1={0} y1={0} x2={46} y2={0} stroke={ANIM.accent} strokeWidth={3} strokeLinecap="round" />
        <line x1={0} y1={0} x2={0} y2={-46} stroke={ANIM.muted} strokeWidth={3} strokeLinecap="round" />
        <circle cx={0} cy={0} r={4} fill={ANIM.text} />
      </g>
      <text x={at.x - 6} y={at.y + 24} textAnchor="end" fill={ANIM.text} fontSize={15} fontWeight={500}>
        {label}
      </text>
    </g>
  )
}

function Order({ f }: { f: number }) {
  const turn = fade(f, BEAT + 10, BEAT + 60)
  const cupSeen = beat(f, 2, 30)
  const wrong = beat(f, 3, 30)
  const wrongOut = 1 - beat(f, 4)
  const rotate = fade(f, 4 * BEAT + 10, 4 * BEAT + 70)
  const slide = fade(f, 5 * BEAT + 10, 5 * BEAT + 70)
  const offsetIn = fade(f, 0, 40)
  const start = { x: O_A.x + (O_B.x - O_A.x) * slide, y: O_A.y + (O_B.y - O_A.y) * slide }
  const vec = rot(LOCAL, TILT * rotate)
  const showMove = beat(f, 4)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Arrow d={seg(O_A, O_B)} t={offsetIn} color={ANIM.muted} width={1.5} />
        <text x={200} y={206} fill={ANIM.muted} fontSize={13} opacity={offsetIn} transform="rotate(11 200 206)">
          떨어진 만큼
        </text>
        <Axes at={O_A} angle={0} label="몸통" />
        <Axes at={O_B} angle={TILT * turn} label="카메라" />
        <g opacity={cupSeen * wrongOut}>
          <Arrow d={seg(O_B, CUP_TRUE)} t={cupSeen} color={ANIM.accent} width={2} />
          <text x={CUP_TRUE.x} y={CUP_TRUE.y - 30} textAnchor="middle" fill={ANIM.accent} fontSize={13}>
            카메라가 본 컵
          </text>
        </g>
        <Chip x={CUP_TRUE.x - 28} y={CUP_TRUE.y - 17} w={56} h={34} size={16} label="컵" color={ANIM.object} opacity={cupSeen} lit={slide} />
        <g opacity={wrong * wrongOut}>
          <Arrow d={seg(O_B, CUP_NAIVE)} t={wrong} color={ANIM.object} width={2} />
          <Chip x={CUP_NAIVE.x - 5} y={CUP_NAIVE.y - 14} w={104} h={28} size={13} label="엉뚱한 곳" color={ANIM.object} />
        </g>
        <g opacity={showMove}>
          <Arrow d={seg(start, add(start, vec))} t={1} color={ANIM.accent} width={3} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '카메라는 몸통에서 떨어진 곳에 달려 있습니다' },
          { from: 1 * BEAT, text: '게다가 카메라는 방향도 돌아 있습니다' },
          { from: 2 * BEAT, text: '카메라가 본 컵 위치는 카메라의 방향으로 적은 값입니다' },
          { from: 3 * BEAT, text: '그 값을 방향 그대로 붙이면 엉뚱한 곳을 가리킵니다' },
          { from: 4 * BEAT, text: '먼저 화살표를 몸통의 방향에 맞게 돌립니다' },
          { from: 5 * BEAT, text: '그다음 떨어진 만큼 옮기면 컵 자리에 닿습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: chaining the steps ----------

const LINK_Y = 110
const LINK_CHIPS = [
  { x: 50, label: '카메라' },
  { x: 345, label: '손목' },
  { x: 640, label: '몸통' },
]
const CHAIN_BEATS = 6

function Chain({ f }: { f: number }) {
  const w = 110
  const h = 50
  const arrow1 = fade(f, 10, 50)
  const arrow2 = fade(f, 40, 80)
  const two = beat(f, 1) * (1 - beat(f, 2))
  const card = beat(f, 2)
  const merged = beat(f, 3, 50)
  const tags = beat(f, 4)
  const reverse = beat(f, 5, 50)
  const cardsOut = 1 - merged
  const mid1 = { x: (LINK_CHIPS[0].x + w + LINK_CHIPS[1].x) / 2, y: LINK_Y + h / 2 }
  const mid2 = { x: (LINK_CHIPS[1].x + w + LINK_CHIPS[2].x) / 2, y: LINK_Y + h / 2 }
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {LINK_CHIPS.map((c, i) => (
          <Chip key={c.label} x={c.x} y={LINK_Y} w={w} h={h} label={c.label} opacity={fade(f, i * 12, i * 12 + 14)} />
        ))}
        <Arrow d={line(LINK_CHIPS[0].x + w + 6, mid1.y, LINK_CHIPS[1].x - 6, mid1.y)} t={arrow1} color={ANIM.accent} />
        <Arrow d={line(LINK_CHIPS[1].x + w + 6, mid2.y, LINK_CHIPS[2].x - 6, mid2.y)} t={arrow2} color={ANIM.accent} />
        <g opacity={two}>
          {[mid1, mid2].map((m, i) => (
            <text key={i} x={m.x} y={LINK_Y - 8} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
              돌리기 + 옮기기
            </text>
          ))}
        </g>
        <g opacity={card * cardsOut}>
          {[mid1, mid2].map((m, i) => (
            <Chip key={i} x={m.x - 32} y={mid1.y + 14} w={64} h={32} size={15} label="표" lit={0.5} />
          ))}
        </g>
        <g opacity={merged * (1 - tags * 0.6)}>
          <Arrow d={arc(LINK_CHIPS[0].x + w / 2, LINK_Y + h + 4, LINK_CHIPS[2].x + w / 2, LINK_Y + h + 4, 110)} t={merged} color={ANIM.accent} width={2} head={false} />
          <Chip x={335} y={LINK_Y + h + 28} w={130} h={34} size={15} label="합친 표 한 장" lit={1} />
        </g>
        <g opacity={tags}>
          <Chip x={60} y={238} w={170} h={34} size={15} label="카메라 → 손목" lit={0.5} />
          <Chip x={250} y={238} w={170} h={34} size={15} label="손목 → 몸통" lit={0.5} />
          <text x={445} y={261} textAnchor="middle" fill={ANIM.muted} fontSize={18}>
            =
          </text>
          <Chip x={470} y={238} w={190} h={34} size={15} label="카메라 → 몸통" lit={0.5} />
        </g>
        <g opacity={reverse}>
          <Arrow d={arc(LINK_CHIPS[2].x + w / 2, LINK_Y - 6, LINK_CHIPS[0].x + w / 2, LINK_Y - 6, -110)} t={reverse} color={ANIM.object} width={2} />
          <text x={400} y={LINK_Y - 62} textAnchor="middle" fill={ANIM.object} fontSize={14}>
            거꾸로 가는 표
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '카메라에서 몸통까지는 손목을 거치며 단계가 여럿입니다' },
          { from: 1 * BEAT, text: '한 단계는 돌리고 옮기는 두 동작입니다' },
          { from: 2 * BEAT, text: '두 동작을 표 한 장에 담아 두면 한 번에 계산됩니다' },
          { from: 3 * BEAT, text: '표를 이어 곱하면 여러 단계가 표 한 장으로 합쳐집니다' },
          { from: 4 * BEAT, text: '곱할 때는 앞 표의 끝과 뒤 표의 시작 이름이 맞닿아야 합니다' },
          { from: 5 * BEAT, text: '거꾸로 가는 표는 부호만 바꾸면 틀리고, 방향부터 되돌려야 합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: writing a direction down ----------

const PIVOT: V = { x: 400, y: 200 }
const STICK = 110
const dirOf = (deg: number, len = STICK): V => ({ x: PIVOT.x + len * Math.cos((deg * Math.PI) / 180), y: PIVOT.y - len * Math.sin((deg * Math.PI) / 180) })
const WAYS = [
  { x: 40, w: 160, label: '표로 적기' },
  { x: 215, w: 190, label: '기울기·숙임·틀기' },
  { x: 420, w: 170, label: '축 하나 + 돌린 양' },
  { x: 605, w: 150, label: '숫자 묶음' },
]
// the lesson's averaging example turns the hand through uneven angles and shrinks it; the even sweep keeps both equal
const AVERAGED = [
  { deg: 0, len: 1 },
  { deg: 18.4, len: 0.79 },
  { deg: 45, len: 0.71 },
  { deg: 71.6, len: 0.79 },
  { deg: 90, len: 1 },
]
const EVEN = [0, 22.5, 45, 67.5, 90]
const DIRECTION_BEATS = 9

function Direction({ f }: { f: number }) {
  const ways = WAYS.map((_, i) => fade(f, i * 8, i * 8 + 14))
  const three = beat(f, 1, 40)
  const clash = fade(f, 2 * BEAT + 10, 2 * BEAT + 60)
  const axis = beat(f, 3, 40)
  const keep = beat(f, 4, 40)
  const avg = beat(f, 5, 40)
  const even = beat(f, 6, 40)
  // the pointing stick starts at 20°, swings straight up in beat 2 and stays there until the sweeps replace it
  const deg = f < 2 * BEAT ? 20 : f < 3 * BEAT ? 20 + 70 * clash : 90
  const showStick = f < 5 * BEAT
  const tip = dirOf(deg)
  const lit = f < BEAT ? -1 : f < 3 * BEAT ? 1 : f < 4 * BEAT ? 2 : 3
  // the three turns shown as small arcs on the left: tilt, nod, turn
  const arcs = [
    { x: 80, c: ANIM.accent },
    { x: 180, c: ANIM.muted },
    { x: 280, c: ANIM.object },
  ]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {WAYS.map((w, i) => (
          <Chip key={w.label} x={w.x} y={252} w={w.w} h={40} size={15} label={w.label} opacity={ways[i]} lit={i === lit ? 1 : 0} />
        ))}
        {showStick && (
          <g>
            <circle cx={PIVOT.x} cy={PIVOT.y} r={5} fill={ANIM.text} />
            <Arrow d={seg(PIVOT, tip)} t={1} color={ANIM.text} width={5} />
          </g>
        )}
        <g opacity={three * (1 - axis)}>
          {arcs.map((a, i) => {
            const x = i === 2 ? a.x - (a.x - arcs[0].x) * clash : a.x
            const color = clash > 0.2 && i !== 1 ? ANIM.object : a.c
            return <Arrow key={i} d={arc(x - 28, 150, x + 28, 150, -44)} t={three} color={color} width={3} />
          })}
          {['기울이기', '숙이기', '틀기'].map((t, i) => (
            <text key={t} x={arcs[i].x} y={i === 1 ? 196 : 178} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
              {t}
            </text>
          ))}
          <text x={650} y={170} textAnchor="middle" fill={ANIM.object} fontSize={14} opacity={clash}>
            같은 일을 해서 하나를 잃음
          </text>
        </g>
        <g opacity={axis * (f < 5 * BEAT ? 1 : 0)}>
          <Arrow d={seg(PIVOT, dirOf(20))} t={axis} color={ANIM.muted} width={3} head={false} />
          <Arrow d={arc(dirOf(20).x + 4, dirOf(20).y - 6, dirOf(90).x - 8, dirOf(90).y + 10, -50)} t={axis} color={ANIM.accent} width={2} />
          <text x={650} y={170} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={f < 4 * BEAT ? 1 : 0}>
            축 하나, 돌린 양 하나
          </text>
        </g>
        {f >= 4 * BEAT && f < 5 * BEAT && (
          <text x={650} y={170} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={keep}>
            코를 들어도 잃는 것이 없음
          </text>
        )}
        {/* beat 5: plain averaging; beat 6: an even sweep */}
        <g opacity={avg * (1 - even)}>
          {AVERAGED.map((a, i) => (
            <Arrow key={i} d={seg(PIVOT, dirOf(a.deg, STICK * a.len))} t={avg} color={ANIM.object} width={3} head={false} />
          ))}
          <text x={650} y={170} textAnchor="middle" fill={ANIM.object} fontSize={14}>
            간격이 고르지 않고 줄어듦
          </text>
        </g>
        <g opacity={even}>
          {EVEN.map((d, i) => (
            <Arrow key={i} d={seg(PIVOT, dirOf(d))} t={even} color={ANIM.accent} width={3} head={false} />
          ))}
          <text x={650} y={170} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            간격도 크기도 고름
          </text>
        </g>
        {f >= 5 * BEAT && <circle cx={PIVOT.x} cy={PIVOT.y} r={5} fill={ANIM.text} />}
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇의 방향을 컴퓨터에 적는 방법은 여러 가지입니다' },
          { from: 1 * BEAT, text: '비행기처럼 기울이고 숙이고 틀어서 적으면 읽기 쉽습니다' },
          { from: 2 * BEAT, text: '그런데 코를 완전히 들면 두 회전축이 겹쳐 회전 한 가지를 쓸 수 없게 됩니다' },
          { from: 3 * BEAT, text: '어떤 방향이든 축 하나를 중심으로 한 번 돌린 것으로 적을 수 있습니다' },
          { from: 4 * BEAT, text: '이 축과 돌린 양을 짝지은 숫자 묶음은 잃는 것이 없습니다' },
          { from: 5 * BEAT, text: '두 방향 사이를 숫자 평균으로 이으면 간격이 고르지 않고 줄어듭니다' },
          { from: 6 * BEAT, text: '묶음 위에서 일정하게 움직이면 간격도 크기도 고릅니다' },
          { from: 7 * BEAT, text: '이 묶음이 quaternion 입니다' },
          { from: 8 * BEAT, text: '이 방법이 slerp 입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: inside a robot ----------

const FRAME_W = 100
const FRAME_H = 46
const FRAMES = {
  map: { x: 60, y: 90, label: '지도' },
  odom: { x: 300, y: 90, label: '출발점' },
  base: { x: 540, y: 90, label: '몸통' },
  hand: { x: 300, y: 215, label: '손목' },
  cam: { x: 60, y: 215, label: '카메라' },
}
type FrameKey = keyof typeof FRAMES
const center = (k: FrameKey): V => ({ x: FRAMES[k].x + FRAME_W / 2, y: FRAMES[k].y + FRAME_H / 2 })
const LINKS: { from: FrameKey; to: FrameKey }[] = [
  { from: 'map', to: 'odom' },
  { from: 'odom', to: 'base' },
  { from: 'base', to: 'hand' },
  { from: 'hand', to: 'cam' },
]
// an arrow between two chips, trimmed to leave each chip's border
const linkPath = (a: FrameKey, b: FrameKey) => {
  const p = center(a)
  const q = center(b)
  const dx = q.x - p.x
  const dy = q.y - p.y
  const s = Math.min(dx ? (FRAME_W / 2 + 6) / Math.abs(dx) : Infinity, dy ? (FRAME_H / 2 + 6) / Math.abs(dy) : Infinity)
  return seg({ x: p.x + dx * s, y: p.y + dy * s }, { x: q.x - dx * s, y: q.y - dy * s })
}
// the cup travels camera → hand → base → odom → map
const ROUTE: FrameKey[] = ['cam', 'hand', 'base', 'odom', 'map']
const FRAMES_BEATS = 5

function Frames({ f }: { f: number }) {
  const keys = Object.keys(FRAMES) as FrameKey[]
  const links = fade(f, BEAT, BEAT + 50)
  const travel = fade(f, 2 * BEAT + 10, 2 * BEAT + 100) * (ROUTE.length - 1)
  const leg = Math.min(ROUTE.length - 2, Math.floor(travel))
  const along = travel - leg
  const a = center(ROUTE[leg])
  const b = center(ROUTE[leg + 1])
  const cup = { x: a.x + (b.x - a.x) * along, y: a.y + (b.y - a.y) * along }
  const cupIn = beat(f, 2, 14)
  const wheel = beat(f, 3)
  const pulse = 3 + 2.5 * Math.sin(f / 6)
  const fixIn = beat(f, 4, 40)
  const isLit = (from: FrameKey, to: FrameKey) => ROUTE.indexOf(from) >= 0 && ROUTE.indexOf(to) >= 0 && Math.abs(ROUTE.indexOf(from) - ROUTE.indexOf(to)) === 1
  const reached = (k: FrameKey) => (f >= 2 * BEAT && f < 3 * BEAT && travel >= ROUTE.indexOf(k) - 0.01 ? 1 : 0)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {keys.map((k, i) => (
          <Chip key={k} x={FRAMES[k].x} y={FRAMES[k].y} w={FRAME_W} h={FRAME_H} label={FRAMES[k].label} opacity={fade(f, i * 14, i * 14 + 16)} lit={reached(k)} />
        ))}
        {LINKS.map((l) => {
          const odomLink = l.from === 'odom' && l.to === 'base'
          const mapLink = l.from === 'map' && l.to === 'odom'
          const hot = f >= 3 * BEAT && f < 4 * BEAT ? (odomLink ? 1 : 0) : f >= 4 * BEAT ? (mapLink ? 1 : 0) : f >= 2 * BEAT && isLit(l.from, l.to) ? 1 : 0
          return (
            <Arrow
              key={`${l.from}-${l.to}`}
              d={linkPath(l.from, l.to)}
              t={links}
              color={hot ? ANIM.accent : ANIM.muted}
              width={hot ? (odomLink && f < 4 * BEAT && f >= 3 * BEAT ? pulse : 3) : 1.5}
            />
          )
        })}
        <circle cx={cup.x} cy={cup.y - FRAME_H / 2 - 12} r={9} fill={ANIM.object} opacity={cupIn * (f < 3 * BEAT ? 1 : 0)} />
        <text x={center('odom').x + 70} y={center('odom').y + 38} textAnchor="middle" fill={ANIM.accent} fontSize={13} opacity={wheel * (1 - fixIn)}>
          바퀴가 돈 만큼
        </text>
        <g opacity={fixIn}>
          <Arrow d={arc(center('map').x, FRAMES.map.y - 4, center('base').x, FRAMES.base.y - 4, -60)} t={fixIn} color={ANIM.accent} width={1.5} />
          <text x={center('odom').x} y={FRAMES.odom.y - 52} textAnchor="middle" fill={ANIM.accent} fontSize={13}>
            지도와 맞춘 몸통 자리
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇 안에는 이런 자리가 여럿이고, 하나하나가 frame 입니다' },
          { from: 0 * BEAT + 60, text: '자리의 위치와 방향을 묶어 pose 라고 합니다' },
          { from: 1 * BEAT, text: '이웃한 frame 사이마다 표를 하나씩 저장해 둡니다' },
          { from: 1 * BEAT + 60, text: 'ROS 2 에서는 tf2 가 맡습니다' },
          { from: 2 * BEAT, text: '카메라가 본 컵을 몸통으로, 지도로 옮길 때 tf2 가 표를 이어 곱해 줍니다' },
          { from: 3 * BEAT, text: '바퀴 로봇은 바퀴가 돈 만큼 출발점에서 몸통까지의 표를 계속 고칩니다' },
          { from: 4 * BEAT, text: '지도와 맞춘 몸통 자리에서 거꾸로 계산해, 지도와 출발점 사이의 표를 고칩니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '카메라가 본 컵', beats: SEEN_BEATS, Scene: Seen },
  { title: '회전 후 이동', beats: ORDER_BEATS, Scene: Order },
  { title: '단계의 연결', beats: CHAIN_BEATS, Scene: Chain },
  { title: '방향을 적는 법', beats: DIRECTION_BEATS, Scene: Direction },
  { title: '로봇 안의 frame', beats: FRAMES_BEATS, Scene: Frames },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function TransformsIntro() {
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
  component: TransformsIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
