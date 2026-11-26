import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole π0 lesson told without a single number or formula: a robot must turn "fold the laundry" and a camera photo
// into arm motions many times a second → the old way (a big model says each motion as a word, one after another) is slow
// and coarse → π0 adds a small model beside the big one, which reads the big model's saved notes through attention →
// the small model starts from a blurry bundle of motions and polishes it a little at a time (flow matching) → the bundle
// is played out while the next one is being made → learning first broadly, then on one task. One beat is one caption;
// nothing moves that the caption does not talk about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

// ---------- chapter 1: input and goal ----------

const SPEECH = { x: 50, y: 70, w: 190, h: 46 }
const PHOTO = { x: 50, y: 150, w: 190, h: 140 }
const MODEL1 = { x: 330, y: 120, w: 150, h: 110 }
const PANEL = { x: 560, y: 110, w: 190, h: 130 }
const TICK_H = [22, 38, 30, 52, 44, 28, 40, 58, 34, 46, 26, 50]

function Photo({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={10} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
      <rect x={x + 30} y={y + 78} width={72} height={40} rx={4} fill={ANIM.object} />
      <g stroke={ANIM.text} strokeWidth={3} strokeLinecap="round" fill="none">
        <path d={`M ${x + 130} ${y + 40} L ${x + 130} ${y + 76} M ${x + 150} ${y + 40} L ${x + 150} ${y + 76} M ${x + 130} ${y + 40} L ${x + 150} ${y + 40}`} />
      </g>
    </g>
  )
}

const INPUT_BEATS = 6

function Input({ f }: { f: number }) {
  const speech = beat(f, 0, 30)
  const photo = beat(f, 1, 30)
  const ask = beat(f, 2, 50)
  const ticks = beat(f, 3, 20)
  const model = beat(f, 4, 40)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Chip x={SPEECH.x} y={SPEECH.y} w={SPEECH.w} h={SPEECH.h} label={'"빨래 개 줘"'} opacity={speech} />
        <g opacity={photo}>
          <text x={PHOTO.x} y={PHOTO.y - 8} fill={ANIM.muted} fontSize={13}>
            카메라 사진
          </text>
          <Photo {...PHOTO} />
        </g>
        <g opacity={ask}>
          <text x={PANEL.x} y={PANEL.y - 10} fill={ANIM.muted} fontSize={13}>
            팔이 움직일 다음 동작
          </text>
          <rect x={PANEL.x} y={PANEL.y} width={PANEL.w} height={PANEL.h} rx={10} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          <text x={PANEL.x + PANEL.w / 2} y={PANEL.y + 82} textAnchor="middle" fill={ANIM.accent} fontSize={44} opacity={1 - ticks}>
            ?
          </text>
        </g>
        <g opacity={(1 - model) * ask}>
          <Arrow d={line(SPEECH.x + SPEECH.w + 6, SPEECH.y + 23, PANEL.x - 6, PANEL.y + 40)} t={ask} color={ANIM.muted} width={1.5} />
          <Arrow d={line(PHOTO.x + PHOTO.w + 6, PHOTO.y + 70, PANEL.x - 6, PANEL.y + 90)} t={ask} color={ANIM.muted} width={1.5} />
        </g>
        {TICK_H.map((h, i) => {
          const t = fade(f, 3 * BEAT + i * 7, 3 * BEAT + i * 7 + 12)
          return <rect key={i} x={PANEL.x + 14 + i * 14} y={PANEL.y + PANEL.h - 16 - h * t} width={8} height={h * t} rx={2} fill={ANIM.accent} />
        })}
        <g opacity={model}>
          <rect x={MODEL1.x} y={MODEL1.y} width={MODEL1.w} height={MODEL1.h} rx={12} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={2.5} />
          <text x={MODEL1.x + MODEL1.w / 2} y={MODEL1.y + 52} textAnchor="middle" fill={ANIM.text} fontSize={20} fontWeight={500}>
            큰 모델
          </text>
          <text x={MODEL1.x + MODEL1.w / 2} y={MODEL1.y + 78} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            말과 사진을 함께 이해
          </text>
          <Arrow d={line(SPEECH.x + SPEECH.w + 6, SPEECH.y + 23, MODEL1.x - 6, MODEL1.y + 30)} t={model} color={ANIM.accent} width={1.5} />
          <Arrow d={line(PHOTO.x + PHOTO.w + 6, PHOTO.y + 70, MODEL1.x - 6, MODEL1.y + 85)} t={model} color={ANIM.accent} width={1.5} />
          <Arrow d={line(MODEL1.x + MODEL1.w + 6, MODEL1.y + 58, PANEL.x - 6, PANEL.y + 65)} t={model} color={ANIM.accent} width={1.5} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇에게 말을 걸어 봅시다. "빨래 개 줘"' },
          { from: 1 * BEAT, text: '카메라 사진도 함께 들어옵니다' },
          { from: 2 * BEAT, text: '로봇은 이 둘을 보고 팔이 움직일 동작을 정해야 합니다' },
          { from: 3 * BEAT, text: '동작은 한 번이 아니라 아주 자주, 끊김 없이 필요합니다' },
          { from: 4 * BEAT, text: '말과 사진을 함께 이해하는 큰 모델이 있습니다' },
          { from: 5 * BEAT, text: '이 모델에 동작도 맡길 수 있을까요?' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: saying motions as words ----------

const WORD_COUNT = 5
const WX = (i: number) => 262 + i * 96

// a smooth motion and the same motion snapped to coarse steps
const CURVE_X0 = 262
const CURVE_X1 = 740
const smooth = (u: number) => 250 - 30 * Math.sin(u * Math.PI * 2.2)
const stepped = (u: number) => Math.round(smooth(u) / 14) * 14
const curvePath = (fn: (u: number) => number, stairs = false) => {
  const n = 48
  let d = ''
  for (let i = 0; i <= n; i++) {
    const u = i / n
    const x = CURVE_X0 + u * (CURVE_X1 - CURVE_X0)
    d += i === 0 ? `M ${x} ${fn(u)} ` : stairs ? `H ${x} V ${fn(u)} ` : `L ${x} ${fn(u)} `
  }
  return d
}

const WORDS_BEATS = 5

function SayWords({ f }: { f: number }) {
  const pulse = 0.5 + 0.5 * Math.sin(f / 7)
  const slow = beat(f, 2, 30)
  const wait = beat(f, 3, 30)
  const coarse = beat(f, 4, 30)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <rect x={40} y={80} width={160} height={120} rx={12} fill={ANIM.card} stroke={slow > 0 ? ANIM.accent : ANIM.border} strokeWidth={1.5 + slow * pulse * 2} />
        <text x={120} y={132} textAnchor="middle" fill={ANIM.text} fontSize={20} fontWeight={500}>
          큰 모델
        </text>
        <text x={120} y={158} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={slow}>
          매번 전체를 계산
        </text>
        {Array.from({ length: WORD_COUNT }, (_, i) => (
          <Chip key={i} x={WX(i)} y={96} w={80} h={40} size={15} label="동작" opacity={fade(f, 14 + i * 22, 32 + i * 22)} />
        ))}
        <Arrow d={arc(206, 120, WX(0) - 6, 116, -10)} t={fade(f, 8, 30)} color={ANIM.accent} width={1.5} />
        {Array.from({ length: WORD_COUNT - 1 }, (_, i) => (
          <Arrow key={i} d={arc(WX(i) + 40, 92, WX(i + 1) + 40, 92, -26)} t={fade(f, BEAT + i * 18, BEAT + i * 18 + 24)} color={ANIM.accent} width={1.5} />
        ))}
        <g opacity={wait * (1 - coarse)}>
          <text x={CURVE_X0} y={186} fill={ANIM.muted} fontSize={13}>
            팔이 새 동작을 필요로 하는 때
          </text>
          {Array.from({ length: 24 }, (_, i) => (
            <line key={i} x1={CURVE_X0 + 6 + i * 20} y1={196} x2={CURVE_X0 + 6 + i * 20} y2={214} stroke={ANIM.muted} strokeWidth={3} strokeLinecap="round" />
          ))}
          <text x={CURVE_X0} y={246} fill={ANIM.muted} fontSize={13}>
            큰 모델이 동작을 내놓는 때
          </text>
          {Array.from({ length: 4 }, (_, i) => (
            <line key={i} x1={CURVE_X0 + 6 + i * 130} y1={256} x2={CURVE_X0 + 6 + i * 130} y2={274} stroke={ANIM.object} strokeWidth={3} strokeLinecap="round" />
          ))}
        </g>
        <g opacity={coarse}>
          <path d={curvePath(smooth)} fill="none" stroke={ANIM.accent} strokeWidth={2.5} />
          <path d={curvePath(stepped, true)} fill="none" stroke={ANIM.object} strokeWidth={2.5} />
          <text x={CURVE_X0} y={186} fill={ANIM.accent} fontSize={13}>
            원래 동작
          </text>
          <text x={CURVE_X0 + 90} y={186} fill={ANIM.object} fontSize={13}>
            거친 칸으로 반올림한 동작
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '예전에는 큰 모델이 동작을 단어처럼 하나씩 말하게 했습니다' },
          { from: 1 * BEAT, text: '다음 동작은 앞의 동작을 입력으로 받아 골라야 해서 차례로 기다려야 합니다' },
          { from: 2 * BEAT, text: '동작 하나를 낼 때마다 큰 모델 전체를 계산하니 느립니다' },
          { from: 3 * BEAT, text: '팔은 필요한 만큼 새 동작을 받지 못하고 기다립니다' },
          { from: 4 * BEAT, text: '게다가 동작을 거친 구간으로 반올림하니 섬세한 움직임이 거칠어집니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: a small model beside the big one ----------

const BIG = { x: 170, y: 70, w: 200, h: 150 }
const SAVE = { x: 190, y: 246, w: 160, h: 40 }
const SMALL = { x: 560, y: 110, w: 190, h: 100 }
const STATE = { x: 580, y: 52, w: 150, h: 34 }

const SIDE_BEATS = 6

function SideModel({ f }: { f: number }) {
  const small = beat(f, 0, 40)
  const inputs = beat(f, 1, 30)
  const save = beat(f, 2, 40)
  const look = beat(f, 3, 50)
  const state = beat(f, 4, 40)
  const origin = beat(f, 5, 30)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <rect x={BIG.x} y={BIG.y} width={BIG.w} height={BIG.h} rx={12} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
        <text x={BIG.x + BIG.w / 2} y={BIG.y + 70} textAnchor="middle" fill={ANIM.text} fontSize={20} fontWeight={500}>
          큰 모델
        </text>
        <text x={BIG.x + BIG.w / 2} y={BIG.y + 98} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={1 - origin}>
          읽기 담당
        </text>
        <text x={BIG.x + BIG.w / 2} y={BIG.y + 98} textAnchor="middle" fill={ANIM.accent} fontSize={13} opacity={origin}>
          인터넷의 사진과 글로 미리 배움
        </text>
        <g opacity={small}>
          <rect x={SMALL.x} y={SMALL.y} width={SMALL.w} height={SMALL.h} rx={12} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={2} />
          <text x={SMALL.x + SMALL.w / 2} y={SMALL.y + 42} textAnchor="middle" fill={ANIM.text} fontSize={18} fontWeight={500}>
            작은 모델
          </text>
          <text x={SMALL.x + SMALL.w / 2} y={SMALL.y + 68} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={1 - origin}>
            동작 담당
          </text>
          <text x={SMALL.x + SMALL.w / 2} y={SMALL.y + 68} textAnchor="middle" fill={ANIM.accent} fontSize={13} opacity={origin}>
            로봇 시연으로 새로 배움
          </text>
        </g>
        <g opacity={inputs}>
          <Chip x={40} y={92} w={100} h={40} size={15} label="말" />
          <Chip x={40} y={150} w={100} h={40} size={15} label="사진" />
          <Arrow d={line(146, 112, BIG.x - 6, 125)} t={inputs} color={ANIM.muted} width={1.5} />
          <Arrow d={line(146, 170, BIG.x - 6, 165)} t={inputs} color={ANIM.muted} width={1.5} />
        </g>
        <g opacity={save}>
          <Arrow d={line(BIG.x + BIG.w / 2, BIG.y + BIG.h + 4, SAVE.x + SAVE.w / 2, SAVE.y - 4)} t={save} color={ANIM.accent} width={1.5} />
          <Chip x={SAVE.x} y={SAVE.y} w={SAVE.w} h={SAVE.h} size={15} label="읽은 내용 저장" lit={save} />
        </g>
        <g opacity={look}>
          <Arrow d={arc(SAVE.x + SAVE.w + 6, SAVE.y + 20, SMALL.x + 40, SMALL.y + SMALL.h + 6, 10)} t={look} color={ANIM.accent} width={3} />
          <text x={500} y={252} fill={ANIM.accent} fontSize={14} opacity={fade(f, 3 * BEAT + 60, 3 * BEAT + 90)}>
            attention
          </text>
        </g>
        <g opacity={state}>
          <Chip x={STATE.x} y={STATE.y} w={STATE.w} h={STATE.h} size={14} label="관절 각도" />
          <Arrow d={line(STATE.x + STATE.w / 2, STATE.y + STATE.h + 4, SMALL.x + SMALL.w / 2 + 20, SMALL.y - 4)} t={state} color={ANIM.muted} width={1.5} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: 'π0 는 큰 모델 옆에 동작만 만드는 작은 모델을 붙입니다' },
          { from: 1 * BEAT, text: '말과 사진은 큰 모델이 읽습니다' },
          { from: 2 * BEAT, text: '읽은 내용은 저장해 둡니다' },
          { from: 3 * BEAT, text: '작은 모델은 저장된 내용에서 필요한 것만 꺼내 봅니다' },
          { from: 3 * BEAT + 60, text: '이 계산이 attention 입니다' },
          { from: 4 * BEAT, text: '로봇 몸의 상태인 관절 각도는 작은 모델이 직접 봅니다' },
          { from: 5 * BEAT, text: '큰 모델은 미리 배운 것을 쓰고, 작은 모델은 로봇 시연으로 새로 배웁니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: polishing a blurry bundle of motions ----------

const POLISH = { x: 70, y: 78, w: 410, h: 190 }
const POINTS = 16
const NOISE = [48, -36, 52, -44, 30, -52, 40, -28, 46, -50, 34, -42, 50, -30, 38, -46]
const target = (i: number) => POLISH.y + 100 + 44 * Math.sin(i * 0.46) - 10 * Math.cos(i * 0.9)
const px = (i: number) => POLISH.x + 20 + (i * (POLISH.w - 40)) / (POINTS - 1)
const SMALL4 = { x: 560, y: 120, w: 180, h: 90 }

const POLISH_BEATS = 8

function Polish({ f }: { f: number }) {
  const p = fade(f, 2 * BEAT + 20, 2 * BEAT + 80) * 0.2 + fade(f, 3 * BEAT, 3 * BEAT + 100) * 0.8
  const pts = Array.from({ length: POINTS }, (_, i) => ({ x: px(i), y: target(i) + (1 - p) * NOISE[i] }))
  const d = pts.map((q, i) => `${i === 0 ? 'M' : 'L'} ${q.x} ${q.y}`).join(' ')
  const nudge = beat(f, 1, 40)
  const done = fade(f, 4 * BEAT, 4 * BEAT + 30)
  const reuse = beat(f, 5, 40)
  const named = beat(f, 6, 40)
  const lit = Math.floor(p * 8 + 0.001)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <rect x={POLISH.x} y={POLISH.y} width={POLISH.w} height={POLISH.h} rx={12} fill={ANIM.card} stroke={done > 0 ? ANIM.accent : ANIM.border} strokeWidth={1.5} />
        <text x={POLISH.x} y={POLISH.y - 10} fill={done > 0 ? ANIM.accent : ANIM.muted} fontSize={13}>
          {done > 0.5 ? '다듬은 동작 한 묶음' : '앞으로 이어질 동작 한 묶음'}
        </text>
        <path d={d} fill="none" stroke={done > 0 ? ANIM.accent : ANIM.muted} strokeWidth={2.5} strokeLinejoin="round" opacity={fade(f, 0, 30)} />
        {[2, 6, 10, 13].map((i) => (
          <Arrow
            key={i}
            d={line(px(i), target(i) + NOISE[i], px(i), target(i) + NOISE[i] * 0.55)}
            t={nudge * (1 - fade(f, 2 * BEAT, 2 * BEAT + 20))}
            color={ANIM.accent}
            width={2}
          />
        ))}
        <g opacity={fade(f, 20, 50)}>
          <rect x={SMALL4.x} y={SMALL4.y} width={SMALL4.w} height={SMALL4.h} rx={12} fill={ANIM.card} stroke={nudge > 0 ? ANIM.accent : ANIM.border} strokeWidth={2} />
          <text x={SMALL4.x + SMALL4.w / 2} y={SMALL4.y + 54} textAnchor="middle" fill={ANIM.text} fontSize={18} fontWeight={500}>
            작은 모델
          </text>
        </g>
        <Arrow d={arc(SMALL4.x - 6, SMALL4.y + 45, POLISH.x + POLISH.w + 8, POLISH.y + 100, 0)} t={nudge} color={ANIM.accent} width={1.5} />
        <g opacity={fade(f, 2 * BEAT + 20, 2 * BEAT + 50)}>
          <text x={SMALL4.x} y={238} fill={ANIM.muted} fontSize={13}>
            다듬은 횟수
          </text>
          {Array.from({ length: 8 }, (_, i) => (
            <circle key={i} cx={SMALL4.x + 8 + i * 22} cy={256} r={7} fill={i < lit ? ANIM.accent : ANIM.card} stroke={i < lit ? ANIM.accent : ANIM.border} strokeWidth={1.5} />
          ))}
        </g>
        <g opacity={reuse}>
          <Chip x={SMALL4.x} y={56} w={SMALL4.w} h={34} size={14} label="저장해 둔 읽은 내용" lit={reuse} />
          <Arrow d={line(SMALL4.x + SMALL4.w / 2, 94, SMALL4.x + SMALL4.w / 2, SMALL4.y - 4)} t={reuse} color={ANIM.accent} width={1.5} />
        </g>
        <text x={POLISH.x + POLISH.w / 2} y={POLISH.y + POLISH.h + 28} textAnchor="middle" fill={ANIM.accent} fontSize={17} fontWeight={500} opacity={named}>
          flow matching
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '작은 모델이 만들 동작 묶음은 처음에는 뜻 없이 흐릿한 값입니다' },
          { from: 1 * BEAT, text: '작은 모델은 읽은 내용을 보고 어느 쪽으로 고칠지 정합니다' },
          { from: 2 * BEAT, text: '한 번에는 조금만 고칩니다' },
          { from: 3 * BEAT, text: '이 과정을 여러 번 되풀이하면 흐릿함이 걷힙니다' },
          { from: 4 * BEAT, text: '남는 것은 앞으로 이어질 동작 한 묶음입니다' },
          { from: 4 * BEAT + 60, text: '낱개가 아니라 한꺼번에 나옵니다' },
          { from: 5 * BEAT, text: '읽은 내용은 저장해 둔 것을 꺼내 쓰니 큰 모델을 다시 계산하지 않습니다' },
          { from: 6 * BEAT, text: '흐릿한 값을 여러 번 다듬어 동작을 만듭니다' },
          { from: 7 * BEAT, text: '이 방법을 flow matching 이라고 부릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: running it on the robot ----------

const LANE_X = 150
const CELL_X = 220
const cellX = (i: number) => CELL_X + i * 50
const LANE_Y = [76, 150, 226]
const RUN_BEATS = 4

function Run({ f }: { f: number }) {
  const cellsIn = beat(f, 0, 40)
  const cursor = Math.floor(f / 36) % 10
  const nextIn = beat(f, 1, 40)
  const noStop = beat(f, 2, 40)
  const motor = beat(f, 3, 40)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={cellsIn}>
          <text x={30} y={LANE_Y[1] + 22} fill={ANIM.muted} fontSize={13}>
            동작 꺼내 보내기
          </text>
          {Array.from({ length: 10 }, (_, i) => (
            <rect key={i} x={cellX(i)} y={LANE_Y[1]} width={46} height={34} rx={6} fill={ANIM.card} stroke={i === cursor ? ANIM.accent : ANIM.border} strokeWidth={i === cursor ? 3 : 1.5} />
          ))}
          <text x={cellX(0)} y={LANE_Y[1] - 8} fill={ANIM.muted} fontSize={12}>
            묶음 하나
          </text>
          <text x={cellX(5)} y={LANE_Y[1] - 8} fill={ANIM.muted} fontSize={12}>
            다음 묶음
          </text>
        </g>
        <g opacity={nextIn}>
          <text x={30} y={LANE_Y[0] + 22} fill={ANIM.muted} fontSize={13}>
            새 묶음 만들기
          </text>
          <Chip x={LANE_X} y={LANE_Y[0]} w={64} h={34} size={12} label="만드는 중" />
          <Chip x={cellX(3) + 4} y={LANE_Y[0]} w={64} h={34} size={12} label="만드는 중" lit={nextIn} />
          <Arrow d={line(cellX(3) + 70, LANE_Y[0] + 17, cellX(5) + 20, LANE_Y[1] - 22)} t={nextIn} color={ANIM.accent} width={1.5} />
        </g>
        <g opacity={noStop}>
          <text x={cellX(0)} y={LANE_Y[1] + 58} fill={ANIM.accent} fontSize={14}>
            멈춤 없음
          </text>
        </g>
        <g opacity={motor}>
          <text x={30} y={LANE_Y[2] + 22} fill={ANIM.muted} fontSize={13}>
            모터 제어
          </text>
          <line x1={CELL_X} y1={LANE_Y[2] + 17} x2={cellX(10) - 4} y2={LANE_Y[2] + 17} stroke={ANIM.object} strokeWidth={22} strokeDasharray="2 7" />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '만든 묶음에서 동작을 하나씩 꺼내 팔에 보냅니다' },
          { from: 1 * BEAT, text: '묶음을 다 쓰기 전에 다음 묶음을 만들기 시작합니다' },
          { from: 2 * BEAT, text: '그래서 팔은 새 동작을 기다리며 멈추지 않습니다' },
          { from: 3 * BEAT, text: '동작 사이는 모터 안의 제어가 아주 잘게 이어서 채웁니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 6: learning and the name ----------

const TASKS = ['빨래', '식탁', '상자']
const LEARN_BEATS = 3

function Learn({ f }: { f: number }) {
  const first = beat(f, 0, 40)
  const second = beat(f, 1, 40)
  const name = beat(f, 2, 40)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={1 - name}>
          <g opacity={first}>
            <rect x={60} y={90} width={300} height={170} rx={12} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={second > 0 ? 1.5 : 3} />
            <text x={210} y={124} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
              여러 로봇의 여러 작업 시연
            </text>
            {TASKS.map((t, i) => (
              <Chip key={t} x={84 + i * 90} y={160} w={78} h={40} size={15} label={t} opacity={fade(f, 20 + i * 14, 40 + i * 14)} />
            ))}
            <text x={210} y={240} textAnchor="middle" fill={ANIM.accent} fontSize={15}>
              폭넓게 먼저 배운다
            </text>
          </g>
          <g opacity={second}>
            <Arrow d={line(372, 175, 438, 175)} t={second} color={ANIM.accent} />
            <rect x={450} y={90} width={290} height={170} rx={12} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={3} />
            <text x={595} y={124} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
              한 작업의 질 좋은 시연
            </text>
            <Chip x={540} y={160} w={110} h={40} size={15} label="빨래 개기" lit={second} />
            <text x={595} y={240} textAnchor="middle" fill={ANIM.accent} fontSize={15}>
              그 작업을 매끄럽게
            </text>
          </g>
        </g>
        <g opacity={name}>
          <Chip x={330} y={64} w={140} h={44} size={22} label="π0" lit={1} />
          <Chip x={70} y={150} w={160} h={60} size={18} label="큰 모델" />
          <Chip x={320} y={150} w={160} h={60} size={18} label="작은 모델" />
          <Chip x={570} y={150} w={160} h={60} size={18} label="동작 한 묶음" />
          <Arrow d={line(236, 180, 314, 180)} t={name} color={ANIM.accent} />
          <Arrow d={line(486, 180, 564, 180)} t={name} color={ANIM.accent} />
          <text x={275} y={234} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            읽은 내용
          </text>
          <text x={525} y={234} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            여러 번 다듬음
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '학습은 두 단계입니다. 먼저 여러 로봇의 많은 시연으로 폭넓게 배웁니다' },
          { from: 1 * BEAT, text: '그다음 한 작업의 질 좋은 시연으로 더 배워 그 작업을 매끄럽게 합니다' },
          { from: 2 * BEAT, text: '큰 모델이 읽고 작은 모델이 동작을 다듬어 내는 이 모델이 π0 입니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '입력과 목표', beats: INPUT_BEATS, Scene: Input },
  { title: '단어로 말하는 방식', beats: WORDS_BEATS, Scene: SayWords },
  { title: '큰 모델 옆의 작은 모델', beats: SIDE_BEATS, Scene: SideModel },
  { title: '흐릿한 동작의 정제', beats: POLISH_BEATS, Scene: Polish },
  { title: '로봇에서의 실행', beats: RUN_BEATS, Scene: Run },
  { title: '학습과 이름', beats: LEARN_BEATS, Scene: Learn },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function Pi0Intro() {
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
  component: Pi0Intro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
