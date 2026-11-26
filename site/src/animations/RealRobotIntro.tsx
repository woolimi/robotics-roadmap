import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole Real Robot lesson told without a single number, around one task: put a cube into a box. Demonstrations are
// recorded and a model learns from them → the arm must be fed targets on the same beat the demonstrations were recorded
// at, in bundles that wait in a queue → a slow model leaves the arm standing unless it starts computing early, and two
// bundles that chose different routes must not be averaged → the angle reference, the camera and the light have to match
// the demonstrations → limits and a stop switch keep a wrong target harmless → success is counted over many trials,
// reported as a range, and the failures say where to collect more demonstrations. One beat is one caption; nothing moves
// that the caption does not talk about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

const Label = ({ x, y, text, opacity = 1, color = ANIM.muted, size = 14, anchor = 'middle' }: { x: number; y: number; text: string; opacity?: number; color?: string; size?: number; anchor?: 'start' | 'middle' | 'end' }) => (
  <text x={x} y={y} textAnchor={anchor} fill={color} fontSize={size} opacity={opacity}>
    {text}
  </text>
)

const Cube = ({ x, y, s = 24, opacity = 1 }: { x: number; y: number; s?: number; opacity?: number }) => (
  <rect x={x - s / 2} y={y - s / 2} width={s} height={s} rx={3} fill={ANIM.object} opacity={opacity} />
)

const BoxShape = ({ cx, y, w = 100, h = 56, opacity = 1 }: { cx: number; y: number; w?: number; h?: number; opacity?: number }) => (
  <path
    d={`M ${cx - w / 2} ${y} L ${cx - w / 2 + 10} ${y + h} L ${cx + w / 2 - 10} ${y + h} L ${cx + w / 2} ${y}`}
    fill="none"
    stroke={ANIM.muted}
    strokeWidth={3}
    strokeLinejoin="round"
    opacity={opacity}
  />
)

const Gripper = ({ x, y, opacity = 1 }: { x: number; y: number; opacity?: number }) => (
  <g stroke={ANIM.text} strokeWidth={3} strokeLinecap="round" opacity={opacity}>
    <line x1={x - 9} y1={y - 12} x2={x - 9} y2={y + 12} />
    <line x1={x + 9} y1={y - 12} x2={x + 9} y2={y + 12} />
    <line x1={x - 9} y1={y - 12} x2={x + 9} y2={y - 12} />
  </g>
)

// ---------- chapter 1: from demonstrations to the real arm ----------

const SETUP_BEATS = 5

function Setup({ f }: { f: number }) {
  const scene = beat(f, 0, 30)
  const hop = fade(f, 50, 100)
  const demos = beat(f, 1)
  const learn = beat(f, 2, 40)
  const loop = beat(f, 3, 40)
  const warn = beat(f, 4)
  const learning = demos * (1 - loop)
  const DEMO_X = 225
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={scene}>
          <line x1={40} y1={270} x2={760} y2={270} stroke={ANIM.border} strokeWidth={2} />
          <Cube x={120} y={257} />
          <BoxShape cx={650} y={214} />
        </g>
        <g opacity={1 - beat(f, 1, 30)}>
          <Arrow d={arc(130, 236, 640, 206, -80)} t={hop} color={ANIM.muted} width={1.5} />
        </g>

        <g opacity={learning}>
          <Label x={400} y={96} text="사람이 직접 조종한 시연" />
          {[0, 1, 2, 3, 4].map((i) => (
            <Chip key={i} x={DEMO_X + i * 72} y={110} w={62} h={34} label="시연" size={14} opacity={fade(f, BEAT + 8 + i * 12, BEAT + 24 + i * 12)} lit={learn * 0.6} />
          ))}
          <Arrow d={line(400, 150, 400, 184)} t={learn} color={ANIM.accent} />
          <Chip x={356} y={190} label="모델" opacity={learn} lit={learn} />
        </g>

        <g opacity={loop}>
          <Chip x={200} y={100} label="사진" lit={warn * 0.5} />
          <Chip x={356} y={100} label="모델" lit={warn * 0.5} />
          <Chip x={512} y={100} label="팔" lit={warn * 0.5} />
          <Arrow d={line(292, 123, 352, 123)} t={loop} color={ANIM.muted} width={1.5} />
          <Arrow d={line(448, 123, 508, 123)} t={loop} color={ANIM.muted} width={1.5} />
          <Arrow d={arc(556, 150, 244, 150, 56)} t={loop} color={ANIM.muted} width={1.5} />
        </g>
        <g opacity={warn}>
          <Label x={244} y={210} text="카메라 위치" color={ANIM.object} />
          <Label x={400} y={210} text="시간 간격" color={ANIM.object} />
          <Label x={556} y={210} text="각도 기준" color={ANIM.object} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '책상 위의 큐브를 집어 상자에 넣는 일을 로봇에게 가르쳐 봅시다' },
          { from: 1 * BEAT, text: '먼저 사람이 팔을 조종하며 같은 일을 여러 번 보여 줍니다' },
          { from: 2 * BEAT, text: '모델은 그 기록을 보고 움직임을 배웁니다' },
          { from: 3 * BEAT, text: '실행할 때는 사진을 보고, 모델이 정하고, 팔이 움직이는 일을 되풀이합니다' },
          { from: 4 * BEAT, text: '그런데 시간 간격, 각도 기준, 카메라 위치가 조금만 달라도 실패합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: the same beat, and bundles waiting in a queue ----------

const BEAT_BEATS = 6
const QCELLS = 10
const QX = 190

function Rhythm({ f }: { f: number }) {
  const rows = 1 - beat(f, 2, 30)
  const second = beat(f, 1, 30)
  const queueIn = beat(f, 2, 30)
  const arm = beat(f, 3, 30)
  const camera = beat(f, 4, 40)
  const dotAt = (row: number, i: number) => {
    const speed = row === 0 ? 10 : 15
    return fade(f, 20 + i * speed, 32 + i * speed)
  }
  const filled = (i: number) => {
    const fill = fade(f, 2 * BEAT + 30 + i * 6, 2 * BEAT + 42 + i * 6)
    const sent = fade(f, 3 * BEAT + 10 + i * 10, 3 * BEAT + 20 + i * 10)
    return fill * (1 - sent)
  }
  const empty = fade(f, 4 * BEAT - 20, 4 * BEAT)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={rows}>
          <Label x={60} y={104} text="시연 때" anchor="start" />
          {Array.from({ length: 12 }, (_, i) => (
            <circle key={i} cx={100 + i * 55} cy={134} r={8} fill={ANIM.accent} opacity={0.25 + 0.75 * dotAt(0, i)} />
          ))}
          <g opacity={second}>
            <Label x={60} y={198} text="박자가 느려진 때" anchor="start" />
            {Array.from({ length: 8 }, (_, i) => (
              <circle key={i} cx={100 + i * 82} cy={228} r={8} fill={ANIM.object} opacity={0.25 + 0.75 * dotAt(1, i)} />
            ))}
          </g>
        </g>

        <g opacity={queueIn}>
          <Chip x={50} y={120} label="모델" lit={empty} />
          <Arrow d={line(142, 143, 186, 143)} t={queueIn} color={ANIM.muted} width={1.5} />
          <Label x={QX + (QCELLS * 44) / 2 - 3} y={104} text="목표 묶음" />
          {Array.from({ length: QCELLS }, (_, i) => (
            <g key={i}>
              <rect x={QX + i * 44} y={122} width={38} height={40} rx={5} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
              <rect x={QX + i * 44} y={122} width={38} height={40} rx={5} fill={ANIM.accent} opacity={0.6 * filled(i)} />
            </g>
          ))}
          <Arrow d={line(630, 143, 668, 143)} t={arm} color={ANIM.muted} width={1.5} />
          <Chip x={672} y={120} w={80} label="팔" opacity={arm} />
          <Label x={QX + (QCELLS * 44) / 2 - 3} y={190} text="비었습니다" opacity={empty} color={ANIM.accent} />
        </g>
        <g opacity={camera}>
          <Chip x={50} y={236} label="사진" />
          <Arrow d={line(94, 232, 94, 168)} t={camera} color={ANIM.accent} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '팔은 시연 때와 같은 박자로 목표를 하나씩 전달받아야 합니다' },
          { from: 1 * BEAT, text: '박자가 느려지면 같은 동작이 느린 화면처럼 재생됩니다' },
          { from: 2 * BEAT, text: '그래서 모델은 앞으로 갈 목표를 한 번에 묶음으로 내놓습니다' },
          { from: 3 * BEAT, text: '묶음은 줄에 서 있다가 박자마다 하나씩 팔로 나갑니다' },
          { from: 4 * BEAT, text: '줄이 비면 사진을 보고 다시 계산합니다' },
          { from: 5 * BEAT, text: '줄이 있는 동안은 새 사진을 보지 않습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: a slow model ----------

const SLOW_BEATS = 5

function Slow({ f }: { f: number }) {
  const bars = 1 - beat(f, 1, 30)
  const longBar = fade(f, 20, 100)
  const sync = beat(f, 1, 40)
  const early = beat(f, 2, 40)
  const timelines = 1 - beat(f, 3, 30)
  const queueIn = beat(f, 3, 40) * (1 - beat(f, 4, 30))
  const routes = beat(f, 4, 40)
  const mix = fade(f, 4 * BEAT + 60, 4 * BEAT + 100)
  const X0 = 120
  const lane = (y: number, from: number, to: number, fill: string, opacity: number, stroke?: string) => (
    <rect x={from} y={y} width={to - from} height={26} rx={5} fill={fill} opacity={opacity} stroke={stroke} strokeDasharray={stroke ? '5 4' : undefined} strokeWidth={stroke ? 1.5 : 0} />
  )
  const QC = 50
  const qx = (k: number) => 100 + k * QC
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={bars}>
          {lane(110, X0, X0 + 50, ANIM.accent, 0.8)}
          <Label x={X0 + 62} y={129} text="한 박자" anchor="start" />
          {lane(170, X0, X0 + 330 * longBar, ANIM.muted, 0.7)}
          <Label x={X0 + 330 * longBar + 12} y={189} text="큰 모델의 계산" anchor="start" opacity={longBar} />
        </g>

        <g opacity={timelines}>
          <g opacity={sync}>
            <Label x={X0} y={92} text="계산이 끝난 뒤에 이어 가는 방식" anchor="start" />
            <Label x={40} y={121} text="팔" anchor="start" />
            <Label x={40} y={153} text="모델" anchor="start" />
            {lane(104, X0, 360, ANIM.accent, 0.6)}
            {lane(104, 360, 450, 'none', 1, ANIM.object)}
            {lane(104, 450, 740, ANIM.accent, 0.6)}
            <Label x={405} y={121} text="멈춤" color={ANIM.object} size={13} />
            {lane(136, 360, 450, ANIM.muted, 0.7)}
          </g>
          <g opacity={early}>
            <Label x={X0} y={206} text="줄이 비기 전에 미리 계산하는 방식" anchor="start" />
            <Label x={40} y={235} text="팔" anchor="start" />
            <Label x={40} y={267} text="모델" anchor="start" />
            {lane(218, X0, 740, ANIM.accent, 0.6)}
            {lane(250, 290, 380, ANIM.muted, 0.7)}
            {lane(250, 560, 650, ANIM.muted, 0.7)}
          </g>
        </g>

        <g opacity={queueIn}>
          <Label x={40} y={96} text="남은 줄" anchor="start" />
          {Array.from({ length: 6 }, (_, k) => (
            <rect key={k} x={qx(k + 3)} y={104} width={44} height={40} rx={5} fill={ANIM.accent} opacity={0.6} stroke={ANIM.border} />
          ))}
          <Label x={40} y={196} text="새 묶음" anchor="start" />
          {Array.from({ length: 10 }, (_, k) => (
            <rect key={k} x={qx(k)} y={204} width={44} height={40} rx={5} fill={ANIM.accent} opacity={k < 3 ? 0.15 : 0.6} stroke={k < 3 ? ANIM.object : ANIM.border} strokeDasharray={k < 3 ? '4 3' : undefined} />
          ))}
          <Arrow d={line(qx(3) + 22, 150, qx(3) + 22, 198)} t={queueIn} color={ANIM.accent} />
          <Label x={qx(1) + 22} y={266} text="이미 지난 부분" color={ANIM.object} size={13} />
        </g>

        <g opacity={routes}>
          <BoxShape cx={400} y={90} w={120} h={70} />
          <circle cx={400} cy={282} r={8} fill={ANIM.text} />
          <Arrow d={arc(392, 276, 240, 100, 30)} t={routes} color={ANIM.accent} />
          <Arrow d={arc(408, 276, 560, 100, -30)} t={routes} color={ANIM.accent} />
          <Label x={236} y={86} text="왼쪽 길" color={ANIM.accent} size={13} />
          <Label x={564} y={86} text="오른쪽 길" color={ANIM.accent} size={13} />
          <Arrow d={line(400, 270, 400, 168)} t={mix} color={ANIM.object} />
          <Label x={470} y={230} text="섞은 길" color={ANIM.object} size={13} opacity={mix} anchor="start" />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '큰 모델은 계산하는 데 한 박자보다 오래 걸립니다' },
          { from: 1 * BEAT, text: '줄이 빈 뒤에야 계산을 시작하면, 그동안 팔이 멈춰 섭니다' },
          { from: 2 * BEAT, text: '줄이 다 비기 전에 미리 계산을 시작하면 팔이 멈추지 않습니다' },
          { from: 3 * BEAT, text: '늦게 도착한 묶음은 이미 지나간 앞부분을 버리고 이어 붙입니다' },
          { from: 4 * BEAT, text: '다만 서로 다른 길을 고른 두 묶음을 섞으면 한가운데, 즉 상자 쪽으로 향합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: the same conditions as the demonstrations ----------

const SAME_BEATS = 7

const pt = (cx: number, cy: number, r: number, deg: number) => ({ x: cx + r * Math.sin((deg * Math.PI) / 180), y: cy - r * Math.cos((deg * Math.PI) / 180) })

function Dial({ cx, cy, base, pose, label, opacity }: { cx: number; cy: number; base: number; pose: number; label: string; opacity: number }) {
  const r = 70
  const b = pt(cx, cy, r, base)
  const p = pt(cx, cy, r, pose)
  const a = pt(cx, cy, 34, base)
  const c = pt(cx, cy, 34, pose)
  return (
    <g opacity={opacity}>
      <circle cx={cx} cy={cy} r={r} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
      <line x1={cx} y1={cy} x2={b.x} y2={b.y} stroke={ANIM.muted} strokeWidth={2} strokeDasharray="6 5" />
      <line x1={cx} y1={cy} x2={p.x} y2={p.y} stroke={ANIM.accent} strokeWidth={4} strokeLinecap="round" />
      <path d={`M ${a.x} ${a.y} A 34 34 0 0 1 ${c.x} ${c.y}`} fill="none" stroke={ANIM.text} strokeWidth={2} />
      <circle cx={cx} cy={cy} r={5} fill={ANIM.text} />
      <Label x={cx} y={cy + r + 24} text={label} />
    </g>
  )
}

function Frame({ x, y, cubeAt, dim, label, opacity }: { x: number; y: number; cubeAt: number; dim: number; label: string; opacity: number }) {
  return (
    <g opacity={opacity}>
      <rect x={x} y={y} width={220} height={140} rx={8} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
      <rect x={x} y={y} width={220} height={140} rx={8} fill={ANIM.bg} opacity={0.6 * dim} />
      <Cube x={x + cubeAt} y={y + 85} opacity={1 - 0.55 * dim} />
      <Label x={x + 110} y={y + 168} text={label} />
    </g>
  )
}

function Same({ f }: { f: number }) {
  const dial1 = beat(f, 0, 30) * (1 - beat(f, 2, 30))
  const dial2 = beat(f, 1, 30) * (1 - beat(f, 2, 30))
  const tip = beat(f, 2, 40) * (1 - beat(f, 3, 30))
  const frames = beat(f, 3, 30) * (1 - beat(f, 4, 30)) + beat(f, 5, 30)
  const shifted = beat(f, 3, 60)
  const miss = beat(f, 4, 40) * (1 - beat(f, 5, 30))
  const dim = beat(f, 5, 50)
  const spread = pt(100, 250, 600, 90 - 6)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Dial cx={400 - 180 * beat(f, 1, 40)} cy={150} base={0} pose={50} label="시연 때의 기준선" opacity={dial1} />
        <Dial cx={580} cy={150} base={-15} pose={50} label="기준선이 달라진 때" opacity={dial2} />
        <Label x={400} y={156} text="같은 자세" opacity={dial2} color={ANIM.accent} />

        <g opacity={tip}>
          <circle cx={100} cy={250} r={8} fill={ANIM.text} />
          <Arrow d={line(100, 250, 700, 250)} t={tip} color={ANIM.accent} width={4} head={false} />
          <Arrow d={line(100, 250, spread.x, spread.y)} t={tip} color={ANIM.object} width={4} head={false} />
          <Gripper x={706} y={250} opacity={tip} />
          <Label x={400} y={290} text="팔 끝으로 갈수록 오차가 크게 벌어집니다" opacity={tip} />
        </g>

        <g opacity={frames}>
          <Frame x={120} y={80} cubeAt={90} dim={0} label="시연 때의 사진" opacity={1} />
          <Frame x={460} y={80} cubeAt={90 + 40 * shifted} dim={dim} label={dim > 0.5 ? '조명이 바뀐 사진' : '카메라가 밀린 뒤의 사진'} opacity={1} />
          <Arrow d={line(346, 150, 454, 150)} t={shifted} color={ANIM.muted} width={1.5} />
          <line x1={460 + 90} y1={90} x2={460 + 90} y2={210} stroke={ANIM.muted} strokeWidth={1} strokeDasharray="4 4" opacity={shifted * (1 - dim)} />
        </g>

        <g opacity={miss}>
          <line x1={140} y1={262} x2={660} y2={262} stroke={ANIM.border} strokeWidth={2} />
          <Cube x={330} y={249} />
          <Gripper x={420} y={196} opacity={1} />
          <Arrow d={line(420, 214, 420, 236)} t={miss} color={ANIM.accent} width={2} />
          <line x1={344} y1={190} x2={406} y2={190} stroke={ANIM.object} strokeWidth={1.5} strokeDasharray="4 4" />
          <Label x={375} y={176} text="빗나감" color={ANIM.object} size={13} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '팔은 정해 둔 기준선에서부터 관절 각도를 잽니다' },
          { from: 1 * BEAT, text: '기준선이 조금 달라지면 같은 자세도 각도가 다르게 나옵니다' },
          { from: 2 * BEAT, text: '그 작은 차이가 팔 끝에서는 훨씬 크게 벌어집니다' },
          { from: 3 * BEAT, text: '카메라가 옆으로 조금 밀리면 사진 속 큐브의 자리가 달라집니다' },
          { from: 4 * BEAT, text: '모델은 사진 속 자리를 보고 움직여서 큐브가 그대로여도 옆을 집습니다' },
          { from: 5 * BEAT, text: '조명이 바뀌어도 사진이 통째로 달라집니다' },
          { from: 6 * BEAT, text: '카메라와 조명은 시연 때처럼 고정합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: safety ----------

const SAFE_BEATS = 4

function Safety({ f }: { f: number }) {
  const region = beat(f, 0, 40)
  const unknown = fade(f, 60, 100)
  const limit = beat(f, 1, 30) * (1 - beat(f, 2, 30))
  const stop = beat(f, 2, 30) * (1 - beat(f, 3, 30))
  const press = fade(f, 2 * BEAT + 50, 2 * BEAT + 80)
  const droop = beat(f, 3, 30)
  const fall = fade(f, 3 * BEAT + 30, 3 * BEAT + 90)
  const A = { elbow: { x: 300, y: 150 }, tip: { x: 450, y: 110 } }
  const B = { elbow: { x: 400, y: 235 }, tip: { x: 560, y: 250 } }
  const mix = (a: number, b: number) => a + (b - a) * fall
  const elbow = { x: mix(A.elbow.x, B.elbow.x), y: mix(A.elbow.y, B.elbow.y) }
  const tipP = { x: mix(A.tip.x, B.tip.x), y: mix(A.tip.y, B.tip.y) }
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={region * (1 - beat(f, 1, 30))}>
          <ellipse cx={300} cy={170} rx={200} ry={90} fill="none" stroke={ANIM.accent} strokeWidth={2} strokeDasharray="7 6" />
          {[
            [230, 150],
            [290, 190],
            [330, 140],
            [380, 180],
            [260, 205],
          ].map(([x, y], i) => (
            <Cube key={i} x={x} y={y} s={16} />
          ))}
          <Label x={300} y={66} text="시연한 범위" color={ANIM.accent} />
          <g opacity={unknown}>
            <Cube x={650} y={200} s={16} />
            <Label x={650} y={172} text="?" color={ANIM.accent} size={30} />
            <Label x={650} y={236} text="배운 적 없는 자리" />
          </g>
        </g>

        <g opacity={limit}>
          <circle cx={100} cy={170} r={9} fill={ANIM.text} />
          <circle cx={700} cy={170} r={11} fill="none" stroke={ANIM.object} strokeWidth={2} strokeDasharray="5 4" />
          <Label x={700} y={140} text="엉뚱한 목표" color={ANIM.object} />
          <Label x={100} y={140} text="지금" />
          {[0, 1, 2, 3, 4].map((i) => (
            <Arrow key={i} d={line(112 + i * 56, 170, 160 + i * 56, 170)} t={fade(f, BEAT + 30 + i * 14, BEAT + 50 + i * 14)} color={ANIM.accent} />
          ))}
          <Label x={260} y={216} text="한 번에 갈 수 있는 거리에 한도" color={ANIM.accent} />
        </g>

        <g opacity={stop}>
          <Chip x={100} y={130} label="전원" />
          <Chip x={356} y={130} label="스위치" fill={ANIM.object} color={ANIM.bg} lit={press} />
          <Chip x={612} y={130} label="팔" opacity={1 - 0.65 * press} />
          <Arrow d={line(192, 153, 352, 153)} t={1} color={ANIM.muted} width={1.5} />
          <g opacity={1 - press}>
            <Arrow d={line(448, 153, 608, 153)} t={1} color={ANIM.muted} width={1.5} />
          </g>
          <Label x={528} y={160} text="끊김" color={ANIM.object} size={16} opacity={press} />
          <Label x={400} y={216} text="손 닿는 곳에" color={ANIM.accent} />
        </g>

        <g opacity={droop}>
          <line x1={40} y1={262} x2={760} y2={262} stroke={ANIM.border} strokeWidth={2} />
          <rect x={330} y={170} width={240} height={86} rx={8} fill="none" stroke={ANIM.accent} strokeWidth={1.5} strokeDasharray="6 5" />
          <Label x={450} y={160} text="비워 둔 자리" color={ANIM.accent} size={13} />
          <line x1={300} y1={255} x2={elbow.x} y2={elbow.y} stroke={ANIM.text} strokeWidth={8} strokeLinecap="round" />
          <line x1={elbow.x} y1={elbow.y} x2={tipP.x} y2={tipP.y} stroke={ANIM.text} strokeWidth={8} strokeLinecap="round" />
          <circle cx={300} cy={255} r={9} fill={ANIM.muted} />
          <circle cx={elbow.x} cy={elbow.y} r={7} fill={ANIM.muted} />
          <Label x={140} y={140} text="전원이 끊기면" color={ANIM.object} opacity={fall} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '모델은 시연한 범위 밖에서 무엇을 낼지 알 수 없습니다' },
          { from: 1 * BEAT, text: '그래서 한 번에 움직일 수 있는 양에 한도를 둡니다' },
          { from: 1 * BEAT + 60, text: '엉뚱한 목표도 조금씩만 따라갑니다' },
          { from: 2 * BEAT, text: '손 닿는 곳에는 팔의 전원을 끊는 스위치를 둡니다' },
          { from: 3 * BEAT, text: '전원이 끊기면 팔이 처지니, 아래를 비워 두고 낮은 자세에서 시작합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 6: counting success ----------

const COUNT_BEATS = 11
const TRIALS = [1, 1, 0, 1, 1, 1, 0, 1, 1, 1]

function Count({ f }: { f: number }) {
  const first = 1 - beat(f, 1, 30)
  const spread = beat(f, 1, 30) * (1 - beat(f, 2, 30))
  const range = beat(f, 2, 30) * (1 - beat(f, 3, 30))
  const pair = beat(f, 3, 30) * (1 - beat(f, 4, 30))
  const desk = beat(f, 4, 30) * (1 - beat(f, 5, 30))
  const ring = beat(f, 5, 30) * (1 - beat(f, 6, 30))
  const names = beat(f, 6, 30)
  const BAR = { x: 100, w: 600 }
  const GROUPS = [0.7, 0.9, 0.6, 0.8]
  const RANGES = [
    { label: '시도가 적을 때', w: 0.5 },
    { label: '조금 더 많을 때', w: 0.3 },
    { label: '아주 많을 때', w: 0.14 },
  ]
  const TX = 220
  const TW = 500
  const fails = [
    [560, 130],
    [575, 175],
    [550, 215],
  ]
  const spots = [
    [280, 125],
    [380, 175],
    [300, 220],
    [450, 140],
    [470, 220],
  ]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={first}>
          {TRIALS.map((ok, i) => (
            <rect key={i} x={100 + i * 62} y={96} width={52} height={52} rx={8} fill={ok ? ANIM.accent : ANIM.object} opacity={0.85 * fade(f, 10 + i * 10, 22 + i * 10)} />
          ))}
          <Label x={BAR.x} y={190} text="성공한 비율" anchor="start" opacity={fade(f, 110, 130)} />
          <rect x={BAR.x} y={202} width={BAR.w} height={14} rx={7} fill={ANIM.border} opacity={fade(f, 110, 130)} />
          <rect x={BAR.x} y={202} width={BAR.w * 0.8 * fade(f, 120, 220)} height={14} rx={7} fill={ANIM.accent} />
        </g>

        <g opacity={spread}>
          <Label x={BAR.x} y={86} text="같은 모델, 다른 묶음" anchor="start" />
          {GROUPS.map((g, i) => (
            <g key={i}>
              <rect x={BAR.x} y={104 + i * 44} width={BAR.w} height={14} rx={7} fill={ANIM.border} />
              <rect x={BAR.x} y={104 + i * 44} width={BAR.w * g * fade(f, BEAT + 10 + i * 14, BEAT + 40 + i * 14)} height={14} rx={7} fill={ANIM.accent} opacity={0.8} />
            </g>
          ))}
        </g>

        <g opacity={range}>
          {RANGES.map((r, i) => (
            <g key={r.label}>
              <Label x={40} y={128 + i * 56} text={r.label} anchor="start" />
              <rect x={TX} y={114 + i * 56} width={TW} height={14} rx={7} fill={ANIM.border} />
              <rect x={TX + TW * 0.7 - (TW * r.w) / 2} y={110 + i * 56} width={TW * r.w * fade(f, 2 * BEAT + 10 + i * 20, 2 * BEAT + 40 + i * 20)} height={22} rx={6} fill={ANIM.accent} opacity={0.4} />
              <circle cx={TX + TW * 0.7} cy={121 + i * 56} r={6} fill={ANIM.accent} />
            </g>
          ))}
        </g>

        <g opacity={pair}>
          {[0, 1, 2, 3].map((i) => {
            const first = i % 2 === 0 ? 'A' : 'B'
            const second = i % 2 === 0 ? 'B' : 'A'
            const t = fade(f, 3 * BEAT + 10 + i * 16, 3 * BEAT + 34 + i * 16)
            return (
              <g key={i} opacity={t}>
                <Chip x={250} y={88 + i * 52} w={80} h={34} label="배치" size={15} />
                <Arrow d={line(334, 105 + i * 52, 376, 105 + i * 52)} t={1} color={ANIM.muted} width={1.5} />
                <Chip x={380} y={88 + i * 52} w={56} h={34} label={first} size={16} lit={0.5} />
                <Arrow d={line(440, 105 + i * 52, 472, 105 + i * 52)} t={1} color={ANIM.muted} width={1.5} />
                <Chip x={476} y={88 + i * 52} w={56} h={34} label={second} size={16} />
              </g>
            )
          })}
        </g>

        <g opacity={desk}>
          <rect x={200} y={84} width={400} height={190} rx={10} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          {spots.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={11} fill={ANIM.accent} opacity={0.75} />
          ))}
          {fails.map(([x, y], i) => (
            <g key={i} stroke={ANIM.object} strokeWidth={4} strokeLinecap="round" opacity={fade(f, 4 * BEAT + 40 + i * 16, 4 * BEAT + 60 + i * 16)}>
              <line x1={x - 9} y1={y - 9} x2={x + 9} y2={y + 9} />
              <line x1={x - 9} y1={y + 9} x2={x + 9} y2={y - 9} />
            </g>
          ))}
          <Label x={400} y={296} text="실패가 한쪽에 몰려 있습니다" color={ANIM.object} opacity={fade(f, 4 * BEAT + 90, 4 * BEAT + 110)} size={13} />
        </g>

        <g opacity={ring}>
          <Chip x={350} y={80} w={100} label="시연 모으기" size={16} lit={fade(f, 5 * BEAT + 20, 5 * BEAT + 50)} />
          <Chip x={540} y={140} w={100} label="학습" />
          <Chip x={350} y={200} w={100} label="실행" />
          <Chip x={160} y={140} w={100} label="평가" />
          <Arrow d={line(454, 98, 560, 138)} t={fade(f, 5 * BEAT + 50, 5 * BEAT + 70)} color={ANIM.accent} width={1.5} />
          <Arrow d={line(560, 188, 454, 214)} t={fade(f, 5 * BEAT + 62, 5 * BEAT + 82)} color={ANIM.accent} width={1.5} />
          <Arrow d={line(346, 224, 240, 190)} t={fade(f, 5 * BEAT + 74, 5 * BEAT + 94)} color={ANIM.accent} width={1.5} />
          <Arrow d={line(240, 138, 346, 98)} t={fade(f, 5 * BEAT + 86, 5 * BEAT + 106)} color={ANIM.accent} width={1.5} />
        </g>

        <g opacity={names}>
          {[
            { x: 100, y: 84, n: 'tick', m: '박자' },
            { x: 325, y: 84, n: 'queue', m: '목표를 세워 두는 줄' },
            { x: 550, y: 84, n: '비동기 추론', m: '미리 계산' },
            { x: 212, y: 186, n: 'calibration', m: '각도의 기준' },
            { x: 438, y: 186, n: '신뢰 구간', m: '성공률의 범위' },
          ].map((c) => (
            <g key={c.n}>
              <Chip x={c.x} y={c.y} w={150} label={c.n} size={18} lit={0.4} />
              <Label x={c.x + 75} y={c.y + 70} text={c.m} />
            </g>
          ))}
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '같은 일을 여러 번 시켜 보고, 성공한 비율을 셉니다' },
          { from: 1 * BEAT, text: '시도가 적으면 우연이 크게 섞여서, 같은 모델도 묶음마다 결과가 다릅니다' },
          { from: 2 * BEAT, text: '그래서 성공률은 범위로 적고, 시도가 많을수록 범위가 좁아집니다' },
          { from: 3 * BEAT, text: '두 모델을 비교할 때는 같은 배치에서 순서를 번갈아 시도합니다' },
          { from: 4 * BEAT, text: '실패를 자리별로 모아 보면 한쪽에 몰려 있기도 합니다' },
          { from: 5 * BEAT, text: '그 자리의 시연을 더 모아 다시 학습하고, 다시 실행하고 평가합니다' },
          { from: 6 * BEAT, text: '박자는 tick 이라고 부릅니다' },
          { from: 7 * BEAT, text: '줄은 queue 입니다' },
          { from: 8 * BEAT, text: '미리 계산은 비동기 추론입니다' },
          { from: 9 * BEAT, text: '각도의 기준은 calibration 입니다' },
          { from: 10 * BEAT, text: '성공률의 범위는 신뢰 구간입니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '시연에서 실행까지', beats: SETUP_BEATS, Scene: Setup },
  { title: '일정한 박자', beats: BEAT_BEATS, Scene: Rhythm },
  { title: '늦은 모델', beats: SLOW_BEATS, Scene: Slow },
  { title: '시연 때와 같은 조건', beats: SAME_BEATS, Scene: Same },
  { title: '안전 장치', beats: SAFE_BEATS, Scene: Safety },
  { title: '성공률 평가', beats: COUNT_BEATS, Scene: Count },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function RealRobotIntro() {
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
  component: RealRobotIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
