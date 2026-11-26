import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole RT-2 → OpenVLA lesson told without a number or a formula, with one example: "바나나 집어" for a robot that
// never saw a banana in its demonstrations. Chapters: a banana the robot cannot name → a model that learned photos and
// words on the internet and writes its answer as words → writing a joint angle as a word (split the range into equal
// slots, one word per slot, one joint after another) → what the internet knowledge does and does not give (which object
// is the banana: yes; a hand motion nobody demonstrated: no) → fitting a new robot with a small add-on → what is still
// hard (a slot is not exact, writing word by word is slow, one moment's action at a time). One beat is one caption;
// nothing moves that the caption does not talk about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

// ---------- small shapes the scenes share ----------

function Banana({ cx, cy, s = 1, color = ANIM.accent }: { cx: number; cy: number; s?: number; color?: string }) {
  return (
    <path
      d={`M ${cx - 30 * s} ${cy - 8 * s} Q ${cx} ${cy + 34 * s} ${cx + 32 * s} ${cy - 16 * s}`}
      fill="none"
      stroke={color}
      strokeWidth={9 * s}
      strokeLinecap="round"
    />
  )
}

function Cube({ cx, cy }: { cx: number; cy: number }) {
  return <rect x={cx - 14} y={cy - 14} width={28} height={28} rx={3} fill={ANIM.object} />
}

function Cup({ cx, cy }: { cx: number; cy: number }) {
  return <path d={`M ${cx - 15} ${cy - 16} L ${cx - 11} ${cy + 16} L ${cx + 11} ${cy + 16} L ${cx + 15} ${cy - 16}`} fill="none" stroke={ANIM.text} strokeWidth={3} strokeLinejoin="round" />
}

function Gripper({ cx, cy }: { cx: number; cy: number }) {
  return (
    <g stroke={ANIM.text} strokeWidth={3} strokeLinecap="round">
      <line x1={cx - 9} y1={cy - 12} x2={cx - 9} y2={cy + 12} />
      <line x1={cx + 9} y1={cy - 12} x2={cx + 9} y2={cy + 12} />
      <line x1={cx - 9} y1={cy - 12} x2={cx + 9} y2={cy - 12} />
    </g>
  )
}

// a joint's range drawn as a half-dial split into equal slots; `span` is how much of the half circle the range covers
const SLOTS = 18
type DialGeom = { cx: number; cy: number; r: number; ri: number; span: number }
const polar = (g: DialGeom, p: number, rad: number) => {
  const a = Math.PI - (p * g.span) / SLOTS
  return { x: g.cx + rad * Math.cos(a), y: g.cy - rad * Math.sin(a) }
}
const sector = (g: DialGeom, i: number) => {
  const o0 = polar(g, i, g.r)
  const o1 = polar(g, i + 1, g.r)
  const i1 = polar(g, i + 1, g.ri)
  const i0 = polar(g, i, g.ri)
  return `M ${o0.x} ${o0.y} A ${g.r} ${g.r} 0 0 1 ${o1.x} ${o1.y} L ${i1.x} ${i1.y} A ${g.ri} ${g.ri} 0 0 0 ${i0.x} ${i0.y} Z`
}

function Dial({ g, ticks, slot, slotLit, needle, needleColor = ANIM.text }: { g: DialGeom; ticks: number; slot?: number; slotLit?: number; needle?: number; needleColor?: string }) {
  const base = polar(g, 0, g.r)
  const end = polar(g, SLOTS, g.r)
  const tip = (p: number) => polar(g, p, g.ri - 8)
  return (
    <g>
      <path d={`M ${base.x} ${base.y} A ${g.r} ${g.r} 0 0 1 ${end.x} ${end.y}`} fill="none" stroke={ANIM.border} strokeWidth={2} />
      <path d={`M ${polar(g, 0, g.ri).x} ${polar(g, 0, g.ri).y} A ${g.ri} ${g.ri} 0 0 1 ${polar(g, SLOTS, g.ri).x} ${polar(g, SLOTS, g.ri).y}`} fill="none" stroke={ANIM.border} strokeWidth={2} opacity={ticks} />
      {Array.from({ length: SLOTS + 1 }, (_, i) => {
        const a = polar(g, i, g.ri)
        const b = polar(g, i, g.r)
        return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={ANIM.border} strokeWidth={1.5} opacity={ticks} />
      })}
      {slot !== undefined && <path d={sector(g, slot)} fill={ANIM.accent} opacity={0.45 * (slotLit ?? 1)} />}
      {needle !== undefined && (
        <g>
          <line x1={g.cx} y1={g.cy} x2={tip(needle).x} y2={tip(needle).y} stroke={needleColor} strokeWidth={3} strokeLinecap="round" />
          <circle cx={g.cx} cy={g.cy} r={5} fill={needleColor} />
        </g>
      )}
    </g>
  )
}

const GLYPHS = ['가', '나', '다', '라', '마', '바', '사', '아', '자', '차', '카', '타', '파', '하', '거', '너', '더', '러']

// ---------- chapter 1: a banana nobody demonstrated ----------

const SEEN_BEATS = 5

function Banana1({ f }: { f: number }) {
  const left = fade(f, 0, 24)
  const right = beat(f, 1)
  const question = beat(f, 2)
  const cards = beat(f, 3, 40)
  const toRobot = beat(f, 4, 50)
  const CARD_X = (i: number) => 50 + i * 128
  const shift = 40 * (1 - fade(f, 3 * BEAT, 3 * BEAT + 30))
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={left} transform={`translate(${120 * (1 - beat(f, 1, 30))} ${shift})`}>
          <rect x={40} y={64} width={320} height={130} rx={12} fill="none" stroke={ANIM.border} strokeWidth={1.5} />
          <text x={56} y={88} fill={ANIM.muted} fontSize={14}>
            시연에서 본 물건
          </text>
          <Cube cx={110} cy={146} />
          <Cup cx={200} cy={146} />
          <Cube cx={290} cy={146} />
        </g>
        <g opacity={right} transform={`translate(0 ${shift})`}>
          <rect x={440} y={64} width={320} height={130} rx={12} fill="none" stroke={ANIM.border} strokeWidth={1.5} />
          <text x={456} y={88} fill={ANIM.muted} fontSize={14}>
            오늘 놓인 물건
          </text>
          <Chip x={456} y={104} w={130} h={36} size={16} label="바나나 집어" />
          <Banana cx={660} cy={152} s={1.3} />
        </g>
        <text x={400} y={150 + shift} textAnchor="middle" fill={ANIM.accent} fontSize={40} fontWeight={600} opacity={question}>
          ?
        </text>
        <g opacity={cards}>
          <text x={50} y={216} fill={ANIM.muted} fontSize={14}>
            인터넷의 사진과 글
          </text>
          {Array.from({ length: 5 }, (_, i) => (
            <g key={i} opacity={fade(f, 3 * BEAT + i * 6, 3 * BEAT + 24 + i * 6)}>
              <rect x={CARD_X(i)} y={226} width={110} height={68} rx={8} fill={ANIM.card} stroke={toRobot > 0 ? ANIM.accent : ANIM.border} strokeWidth={1.5} />
              <Banana cx={CARD_X(i) + 55} cy={254} s={0.9} />
              <text x={CARD_X(i) + 55} y={286} textAnchor="middle" fill={ANIM.text} fontSize={13}>
                바나나
              </text>
            </g>
          ))}
        </g>
        <g opacity={toRobot}>
          <Arrow d={line(666, 260, 692, 260)} t={toRobot} color={ANIM.accent} width={2} />
          <Gripper cx={724} cy={260} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇은 컵과 큐브를 집는 시연으로 배웠습니다' },
          { from: 1 * BEAT, text: '그런데 시연에 한 번도 없던 바나나를 놓고 "바나나 집어" 라고 합니다' },
          { from: 2 * BEAT, text: '로봇은 어느 물건이 바나나인지 알 방법이 없습니다' },
          { from: 3 * BEAT, text: '인터넷에는 바나나 사진과 "바나나" 라는 글이 아주 많습니다' },
          { from: 4 * BEAT, text: '이 사진과 글을 먼저 배운 모델이 로봇의 손까지 움직일 수는 없을까요?' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: a model that answers in words ----------

const WORDS_BEATS = 5

function Words({ f }: { f: number }) {
  const question = beat(f, 1)
  const seq = beat(f, 2, 10)
  const gone = beat(f, 3)
  const instr = beat(f, 4)
  const single = 1 - seq
  const three = ['이 사진은', '바나나', '입니다']
  const rowY = [104, 152, 200]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <rect x={70} y={110} width={180} height={140} rx={10} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
        <Banana cx={160} cy={180} s={1.6} />
        <g opacity={question * (1 - instr)}>
          <Chip x={70} y={62} w={180} h={34} size={15} label="이 사진에 뭐가 있어?" lit={0.4} />
        </g>
        <g opacity={instr}>
          <Chip x={70} y={62} w={180} h={34} size={15} label="바나나 집어" lit={0.4} />
        </g>
        <Arrow d={line(256, 180, 322, 180)} t={fade(f, 0, 30)} color={ANIM.muted} width={2} />
        <g opacity={fade(f, 0, 24)}>
          <rect x={326} y={110} width={150} height={140} rx={12} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={2} />
          <text x={401} y={186} textAnchor="middle" fill={ANIM.text} fontSize={18} fontWeight={500}>
            모델
          </text>
        </g>
        <Arrow d={line(482, 180, 548, 180)} t={fade(f, 20, 50)} color={ANIM.muted} width={2} />
        <g opacity={single * (1 - gone)}>
          <Chip x={560} y={158} w={170} h={44} label="바나나" opacity={fade(f, 40, 64)} />
        </g>
        <g opacity={1 - gone}>
          {three.map((w, i) => (
            <Chip key={w} x={560} y={rowY[i] - 20} w={170} h={40} size={17} label={w} opacity={seq * fade(f, 2 * BEAT + 10 + i * 24, 2 * BEAT + 34 + i * 24)} />
          ))}
        </g>
        <g opacity={gone * (1 - instr)}>
          <Gripper cx={645} cy={176} />
          <text x={690} y={190} fill={ANIM.accent} fontSize={34} fontWeight={600}>
            ?
          </text>
        </g>
        <g opacity={instr}>
          <text x={560} y={96} fill={ANIM.muted} fontSize={14}>
            로봇이 할 행동
          </text>
          {[0, 1, 2].map((i) => (
            <Chip key={i} x={560} y={104 + i * 48} w={170} h={40} size={17} label={['다', '마', '카'][i]} lit={0.6} opacity={fade(f, 4 * BEAT + 10 + i * 20, 4 * BEAT + 34 + i * 20)} />
          ))}
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '인터넷의 사진과 글로 배운 모델은 사진을 보고 글로 답합니다' },
          { from: 1 * BEAT, text: '"이 사진에 뭐가 있어?" 하고 물으면 "바나나" 라고 씁니다' },
          { from: 2 * BEAT, text: '글은 한 조각씩 이어 쓰면서 완성합니다' },
          { from: 3 * BEAT, text: '그렇다면 답으로 글 대신 로봇이 할 행동을 쓰게 하면 어떨까요?' },
          { from: 4 * BEAT, text: '사진과 지시를 읽고, 행동을 글 쓰듯 이어 쓰는 모델이 됩니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: an angle written as a word ----------

const DIAL_A: DialGeom = { cx: 210, cy: 252, r: 130, ri: 100, span: Math.PI }
const GRID = { x: 440, y: 112, cols: 6, cell: 46 }
const gridCell = (i: number) => ({ x: GRID.x + (i % GRID.cols) * GRID.cell, y: GRID.y + Math.floor(i / GRID.cols) * GRID.cell })
const PICK = 12
const NEEDLE = 12.3
const WRITE_BEATS = 7

function Angle({ f }: { f: number }) {
  const ticks = beat(f, 1, 50)
  const slotIn = beat(f, 2)
  const link = fade(f, 3 * BEAT, 3 * BEAT + 50)
  const back = fade(f, 4 * BEAT, 4 * BEAT + 50)
  const dialOut = 1 - beat(f, 5, 30)
  const rowIn = beat(f, 5, 30)
  const chain = fade(f, 6 * BEAT, 6 * BEAT + 60)
  const pick = gridCell(PICK)
  const slotMid = polar(DIAL_A, PICK + 0.5, 116)
  const mid = polar(DIAL_A, PICK + 0.5, 90)
  const CH = { x0: 98, w: 76, gap: 12, y: 140 }
  const chipX = (i: number) => CH.x0 + i * (CH.w + CH.gap)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={dialOut}>
          <Dial g={DIAL_A} ticks={ticks} slot={PICK} slotLit={slotIn} needle={NEEDLE} />
          {back > 0 && <Dial g={DIAL_A} ticks={0} needle={PICK + 0.5} needleColor={ANIM.object} />}
          <text x={DIAL_A.cx} y={DIAL_A.cy + 26} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            관절 각도
          </text>
          <text x={GRID.x} y={GRID.y - 14} fill={ANIM.muted} fontSize={14} opacity={fade(f, 0, 24)}>
            모델이 쓸 수 있는 글자
          </text>
          {GLYPHS.map((g, i) => {
            const c = gridCell(i)
            const lit = i === PICK ? Math.max(link, 0) : 0
            return (
              <Chip key={g} x={c.x + 2} y={c.y + 2} w={GRID.cell - 4} h={GRID.cell - 4} size={17} label={g} lit={lit} opacity={fade(f, i * 2, i * 2 + 20)} />
            )
          })}
          <Arrow d={line(slotMid.x + 4, slotMid.y, pick.x - 2, pick.y + GRID.cell / 2)} t={link} color={ANIM.accent} width={2} />
          <Arrow d={arc(pick.x + 6, pick.y + GRID.cell - 2, mid.x + 8, mid.y + 6, 70)} t={back} color={ANIM.object} width={2} />
        </g>
        <g opacity={rowIn}>
          <text x={CH.x0} y={CH.y - 18} fill={ANIM.muted} fontSize={14}>
            관절마다 글자 하나
          </text>
          {Array.from({ length: 7 }, (_, i) => (
            <g key={i}>
              <Chip x={chipX(i)} y={CH.y} w={CH.w} h={52} size={20} label={GLYPHS[[12, 4, 15, 7, 1, 9, 13][i]]} opacity={fade(f, 5 * BEAT + 20 + i * 14, 5 * BEAT + 44 + i * 14)} />
              {i < 6 && <Arrow d={line(chipX(i) + CH.w + 2, CH.y + 26, chipX(i + 1) - 2, CH.y + 26)} t={chain > 0 ? fade(f, 6 * BEAT + i * 8, 6 * BEAT + 20 + i * 8) : 0} color={ANIM.accent} width={2} />}
            </g>
          ))}
          <text x={chipX(0) + CH.w / 2} y={CH.y + 76} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            첫 관절
          </text>
          <text x={chipX(6) + CH.w / 2} y={CH.y + 76} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            집게
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '모델은 글자만 쓸 수 있어서, 각도 같은 연속된 값은 그대로 쓰지 못합니다' },
          { from: 1 * BEAT, text: '그래서 관절이 움직이는 범위를 같은 폭의 칸으로 나눕니다' },
          { from: 2 * BEAT, text: '지금 각도가 어느 칸에 놓였는지 찾습니다' },
          { from: 3 * BEAT, text: '칸마다 글자 하나를 짝지어 두었으니, 이 칸은 이 글자입니다' },
          { from: 4 * BEAT, text: '모델이 이 글자를 쓰면, 그 칸의 가운데 각도로 되돌립니다' },
          { from: 5 * BEAT, text: '관절이 여럿이라서 관절마다 글자 하나를 차례로 씁니다' },
          { from: 6 * BEAT, text: '앞에 쓴 글자를 보고 다음 글자를 고르는 것은 글 쓰는 방법 그대로입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: what the internet gives, what it does not ----------

const KNOW_BEATS = 5

function Know({ f }: { f: number }) {
  const reach = fade(f, 0, 70)
  const demo = beat(f, 1)
  const web = beat(f, 2)
  const sceneOut = 1 - beat(f, 3, 30)
  const cards = beat(f, 3, 30)
  const gap = beat(f, 4)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={sceneOut}>
          <line x1={40} y1={262} x2={760} y2={262} stroke={ANIM.border} strokeWidth={2} />
          <Gripper cx={130} cy={168} />
          <Banana cx={620} cy={236} s={1.5} />
          <Arrow d={arc(150, 168, 590, 214, -30)} t={reach} color={ANIM.accent} width={3} />
          <g opacity={demo * (1 - web)}>
            <Chip x={280} y={72} w={240} h={40} size={16} label="손 뻗어 집기 = 시연에서 배움" />
          </g>
          <g opacity={web}>
            <Chip x={280} y={72} w={240} h={40} size={16} label="바나나 = 인터넷에서 배움" lit={0.6} />
            <Arrow d={line(520, 96, 612, 196)} t={web} color={ANIM.accent} width={1.5} />
          </g>
        </g>
        <g opacity={cards}>
          <rect x={80} y={74} width={280} height={190} rx={12} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={1.5} />
          <text x={220} y={110} textAnchor="middle" fill={ANIM.text} fontSize={20} fontWeight={500}>
            컵 옮기기
          </text>
          <text x={220} y={150} textAnchor="middle" fill={ANIM.accent} fontSize={15}>
            손동작이 시연에 있음
          </text>
          <Gripper cx={220} cy={208} />
          <rect x={440} y={74} width={280} height={190} rx={12} fill={ANIM.card} stroke={ANIM.object} strokeWidth={1.5} />
          <text x={580} y={110} textAnchor="middle" fill={ANIM.text} fontSize={20} fontWeight={500}>
            셔츠 개기
          </text>
          <text x={580} y={150} textAnchor="middle" fill={ANIM.object} fontSize={15}>
            뜻은 알지만 손동작이 없음
          </text>
          <g stroke={ANIM.object} strokeWidth={4} strokeLinecap="round">
            <line x1={560} y1={190} x2={600} y2={230} />
            <line x1={600} y1={190} x2={560} y2={230} />
          </g>
          <g opacity={gap}>
            <text x={220} y={290} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
              말과 물체는 인터넷에서
            </text>
            <text x={580} y={290} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
              새 동작은 시연에서만
            </text>
          </g>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '이제 로봇은 "바나나 집어" 를 받고 바나나 쪽으로 손을 뻗습니다' },
          { from: 1 * BEAT, text: '손을 뻗어 집는 동작은 시연에서 배운 것입니다' },
          { from: 2 * BEAT, text: '어느 물건이 바나나인지는 인터넷에서 배운 것입니다' },
          { from: 3 * BEAT, text: '하지만 "셔츠를 개" 는 뜻을 알아도, 개는 손동작이 시연에 없으면 못 합니다' },
          { from: 4 * BEAT, text: '인터넷은 말과 물체를 알려 줄 뿐, 새 동작을 만들어 주지는 않습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: a new robot ----------

const DIAL_B1: DialGeom = { cx: 190, cy: 250, r: 100, ri: 76, span: Math.PI }
const DIAL_B2: DialGeom = { cx: 610, cy: 250, r: 100, ri: 76, span: Math.PI * 0.6 }
const NEW_BEATS = 3

function NewRobot({ f }: { f: number }) {
  const dials = 1 - beat(f, 1, 30)
  const flow = beat(f, 1, 30)
  const patch = beat(f, 2, 40)
  const a = polar(DIAL_B1, PICK + 0.5, 62)
  const b = polar(DIAL_B2, PICK + 0.5, 62)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={dials}>
          <Dial g={DIAL_B1} ticks={1} slot={PICK} needle={PICK + 0.5} needleColor={ANIM.object} />
          <Dial g={DIAL_B2} ticks={1} slot={PICK} needle={PICK + 0.5} needleColor={ANIM.object} />
          <text x={190} y={282} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            로봇 A
          </text>
          <text x={610} y={282} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            로봇 B
          </text>
          <Chip x={370} y={150} w={60} h={50} size={22} label={GLYPHS[PICK]} lit={0.6} />
          <Arrow d={line(366, 176, a.x + 22, a.y - 6)} t={fade(f, 20, 60)} color={ANIM.accent} width={2} />
          <Arrow d={line(434, 176, b.x - 22, b.y - 6)} t={fade(f, 20, 60)} color={ANIM.accent} width={2} />
        </g>
        <g opacity={flow} transform="translate(30 0)">
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <Chip x={60} y={92 + i * 62} w={160} h={44} size={15} label="새 로봇의 시연" />
              <Arrow d={line(224, 114 + i * 62, 322, 160 + i * 20)} t={fade(f, BEAT + 20 + i * 8, BEAT + 60 + i * 8)} color={ANIM.muted} width={1.5} />
            </g>
          ))}
          <rect x={326} y={92} width={200} height={170} rx={14} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          <text x={426} y={188} textAnchor="middle" fill={ANIM.text} fontSize={20} fontWeight={500}>
            큰 모델
          </text>
          <g opacity={patch}>
            <rect x={496} y={204} width={96} height={46} rx={10} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={2.5} />
            <text x={544} y={232} textAnchor="middle" fill={ANIM.accent} fontSize={15} fontWeight={500}>
              작은 덧붙임
            </text>
            <Arrow d={arc(222, 244, 494, 232, 30)} t={patch} color={ANIM.accent} width={2.5} />
            <Arrow d={line(596, 218, 618, 196)} t={fade(f, 2 * BEAT + 50, 2 * BEAT + 80)} color={ANIM.accent} width={2} />
            <Chip x={612} y={146} w={126} h={52} size={15} label="거의 같은 결과" lit={0.6} opacity={fade(f, 2 * BEAT + 60, 2 * BEAT + 90)} />
          </g>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '같은 글자도 로봇마다 다른 각도를 뜻할 수 있어서, 새 로봇에는 맞춰 줘야 합니다' },
          { from: 1 * BEAT, text: '그래서 새 로봇의 시연을 보여 주고 조금 더 학습시킵니다' },
          { from: 2 * BEAT, text: '큰 모델 전체를 고치지 않고 작은 덧붙임만 학습해도, 거의 같은 결과가 나옵니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 6: what is still hard ----------

const HARD_BEATS = 5

function Hard({ f }: { f: number }) {
  const slot = fade(f, 0, 40)
  const peg = beat(f, 1)
  const halvesOut = 1 - beat(f, 2, 24)
  const timeline = beat(f, 2, 24)
  const grow = fade(f, 2 * BEAT + 20, 3 * BEAT - 10)
  const waits = beat(f, 3, 40)
  const end = beat(f, 4, 30)
  const timelineOut = 1 - end
  const rowX = (i: number) => 98 + i * 88
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={halvesOut}>
          <g opacity={slot}>
            <text x={60} y={104} fill={ANIM.muted} fontSize={14}>
              칸 하나를 크게 본 모습
            </text>
            <rect x={60} y={140} width={320} height={50} rx={6} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
            <line x1={150} y1={132} x2={150} y2={198} stroke={ANIM.text} strokeWidth={3} />
            <text x={150} y={126} textAnchor="middle" fill={ANIM.text} fontSize={13}>
              진짜 각도
            </text>
            <line x1={220} y1={132} x2={220} y2={198} stroke={ANIM.object} strokeWidth={3} />
            <text x={220} y={126} textAnchor="middle" fill={ANIM.object} fontSize={13}>
              되돌린 각도
            </text>
            <path d="M 150 212 L 150 218 L 220 218 L 220 212" fill="none" stroke={ANIM.accent} strokeWidth={2} />
            <text x={185} y={240} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
              어긋남
            </text>
          </g>
          <g opacity={peg}>
            <text x={460} y={104} fill={ANIM.muted} fontSize={14}>
              구멍에 핀 꽂기
            </text>
            <rect x={450} y={190} width={110} height={60} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
            <rect x={640} y={190} width={110} height={60} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
            <rect x={622} y={130} width={30} height={72} rx={4} fill={ANIM.object} />
            <text x={600} y={276} textAnchor="middle" fill={ANIM.object} fontSize={14}>
              조금만 어긋나도 걸립니다
            </text>
          </g>
        </g>
        <g opacity={timeline * timelineOut} transform="translate(0 44)">
          {Array.from({ length: 7 }, (_, i) => (
            <Chip key={i} x={rowX(i)} y={78} w={74} h={44} size={19} label={GLYPHS[[12, 4, 15, 7, 1, 9, 13][i]]} opacity={fade(f, 2 * BEAT + 10 + i * 12, 2 * BEAT + 30 + i * 12)} />
          ))}
          <text x={98} y={152} fill={ANIM.muted} fontSize={13}>
            행동 하나를 쓰는 시간
          </text>
          <rect x={98} y={160} width={604} height={12} rx={5} fill={ANIM.border} />
          <rect x={98} y={160} width={604 * grow} height={12} rx={5} fill={ANIM.accent} />
          <g opacity={waits}>
            <text x={98} y={208} fill={ANIM.muted} fontSize={13}>
              로봇이 움직이는 시간
            </text>
            {[0, 1, 2].map((i) => (
              <rect key={i} x={98 + i * 204} y={216} width={60} height={12} rx={5} fill={ANIM.text} />
            ))}
            {[0, 1, 2].map((i) => (
              <text key={i} x={98 + i * 204 + 130} y={242} textAnchor="middle" fill={ANIM.object} fontSize={13}>
                기다림
              </text>
            ))}
          </g>
        </g>
        <g opacity={end}>
          <Chip x={60} y={110} w={190} h={52} size={16} label="사진 + 지시" />
          <Arrow d={line(254, 136, 306, 136)} t={end} color={ANIM.muted} width={2} />
          <Chip x={310} y={104} w={180} h={64} size={22} label="VLA" lit={1} />
          <Arrow d={line(494, 136, 546, 136)} t={end} color={ANIM.muted} width={2} />
          <Chip x={550} y={110} w={190} h={52} size={16} label="행동을 쓴 글자" />
          <Chip x={290} y={208} w={100} h={38} size={15} label="RT-2" />
          <Chip x={410} y={208} w={100} h={38} size={15} label="OpenVLA" />
          <Arrow d={line(400, 204, 400, 174)} t={fade(f, 4 * BEAT + 40, 4 * BEAT + 70)} color={ANIM.accent} width={1.5} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '칸 안에서는 정확한 위치를 모르고 가운데 값으로 돌려놓으니 조금 어긋납니다' },
          { from: 1 * BEAT, text: '핀을 구멍에 꽂는 정밀한 작업에는 이 어긋남이 큽니다' },
          { from: 2 * BEAT, text: '글자를 하나씩 쓰다 보니 행동 하나를 내는 데 시간이 걸립니다' },
          { from: 3 * BEAT, text: '게다가 한 번에 지금 순간의 행동 하나만 내서, 로봇은 그동안 기다립니다' },
          { from: 4 * BEAT, text: '이런 모델이 VLA 이고, RT-2 와 OpenVLA 가 그 예입니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '처음 보는 물건', beats: SEEN_BEATS, Scene: Banana1 },
  { title: '글로 답하는 모델', beats: WORDS_BEATS, Scene: Words },
  { title: '각도를 글자로', beats: WRITE_BEATS, Scene: Angle },
  { title: '알려 주는 것과 못 하는 것', beats: KNOW_BEATS, Scene: Know },
  { title: '새 로봇', beats: NEW_BEATS, Scene: NewRobot },
  { title: '남은 한계', beats: HARD_BEATS, Scene: Hard },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function VlaTokensIntro() {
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
  component: VlaTokensIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
