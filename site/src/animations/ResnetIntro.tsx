import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole ResNet lesson told without a single number or formula: a robot photo of a cup passes through layers → a much
// deeper stack should see the cup better, yet it gets it wrong more often, even on the photos it studied → give the input
// a shortcut around the layers and add it back, so "do nothing" is the starting point and the layers learn only the
// difference → keep the values in every layer on one scale (batch normalization) and why a tiny group of photos makes that
// scale jump → how a robot reuses a ResNet that was already trained on many photos and hands its summary to a robot model.
// One beat is one caption; nothing moves that the caption does not talk about. The captions use the lessons' voice: polite
// 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

// ---------- small drawings shared by the scenes ----------

function Cup({ cx, cy, s = 1, o = 1, color = ANIM.object }: { cx: number; cy: number; s?: number; o?: number; color?: string }) {
  return (
    <g opacity={o} transform={`translate(${cx} ${cy}) scale(${s})`}>
      <rect x={-12} y={-14} width={24} height={26} rx={4} fill={color} />
      <path d="M 12 -8 Q 25 -8 25 2 Q 25 10 12 8" fill="none" stroke={color} strokeWidth={4} strokeLinecap="round" />
    </g>
  )
}

/** a small camera photo with a cup in it */
function Photo({ x, y, w = 80, h = 60, o = 1, lit = 0, cup = 1 }: { x: number; y: number; w?: number; h?: number; o?: number; lit?: number; cup?: number }) {
  return (
    <g opacity={o}>
      <rect x={x} y={y} width={w} height={h} rx={6} fill={ANIM.card} stroke={lit > 0 ? ANIM.accent : ANIM.border} strokeWidth={1.5 + lit} />
      <line x1={x + 6} y1={y + h * 0.78} x2={x + w - 6} y2={y + h * 0.78} stroke={ANIM.border} strokeWidth={2} />
      <Cup cx={x + w / 2 - 4} cy={y + h * 0.5} s={(h / 60) * 0.95} o={cup} />
    </g>
  )
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t

// ---------- chapter 1: stacking layers ----------

const DEEP_BEATS = 5

function Deep({ f }: { f: number }) {
  const photoIn = fade(f, 0, 30)
  const gone = beat(f, 3, 30)
  const chain1 = beat(f, 1, 40) * (1 - gone)
  const range = beat(f, 2, 40) * (1 - gone)
  const chain2 = beat(f, 3, 40)
  const expect = beat(f, 4, 40)
  const L1 = [200, 300, 400, 500]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Photo x={50} y={110} o={photoIn} />
        <text x={90} y={100} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={photoIn}>
          카메라 사진
        </text>
        {/* a few layers */}
        <g opacity={chain1}>
          <Arrow d={line(134, 140, 198, 140)} t={chain1} color={ANIM.muted} width={1.5} />
          {L1.map((x, i) => (
            <g key={x}>
              <Chip x={x} y={118} w={70} h={44} label="층" size={16} />
              {i < L1.length - 1 && <Arrow d={line(x + 72, 140, x + 98, 140)} t={chain1} color={ANIM.muted} width={1.5} />}
            </g>
          ))}
          <Arrow d={line(572, 140, 616, 140)} t={chain1} color={ANIM.muted} width={1.5} />
          <Chip x={620} y={118} w={100} h={44} label="컵" size={16} />
        </g>
        {/* what each layer looks at */}
        <g opacity={range}>
          <text x={200} y={192} fill={ANIM.muted} fontSize={13}>
            층마다 보는 범위
          </text>
          {L1.map((x, i) => (
            <g key={x}>
              <rect x={x} y={202} width={70} height={56} rx={6} fill={ANIM.card} stroke={ANIM.border} />
              <Cup cx={x + 31} cy={230} s={0.85} />
              <rect x={x + 35 - (14 + i * 8)} y={230 - (10 + i * 6)} width={(14 + i * 8) * 2} height={(10 + i * 6) * 2} rx={3} fill="none" stroke={ANIM.accent} strokeWidth={2} />
            </g>
          ))}
        </g>
        {/* many layers */}
        <g opacity={chain2}>
          <path d={line(134, 140, 694, 140)} stroke={ANIM.muted} strokeWidth={1.5} fill="none" />
          {Array.from({ length: 9 }, (_, i) => (
            <Chip key={i} x={196 + i * 54} y={122} w={42} h={36} label="층" size={13} opacity={fade(f, 3 * BEAT + i * 4, 3 * BEAT + 20 + i * 4)} />
          ))}
          <Chip x={696} y={118} w={84} h={44} label="컵" size={16} />
        </g>
        {/* what we expect */}
        <g opacity={expect}>
          <text x={200} y={206} fill={ANIM.muted} fontSize={13}>
            맞히는 정도(기대)
          </text>
          <text x={200} y={238} fill={ANIM.text} fontSize={14}>
            짧은 망
          </text>
          <rect x={290} y={226} width={200 * expect} height={14} rx={5} fill={ANIM.muted} />
          <text x={200} y={268} fill={ANIM.text} fontSize={14}>
            긴 망
          </text>
          <rect x={290} y={256} width={320 * expect} height={14} rx={5} fill={ANIM.accent} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇 카메라 사진에서 컵을 찾아야 합니다' },
          { from: 1 * BEAT, text: '사진은 층을 하나씩 지나며 점점 뜻 있는 정보로 바뀝니다' },
          { from: 2 * BEAT, text: '층을 지날수록 더 넓은 범위가 반영됩니다' },
          { from: 2 * BEAT + 60, text: '컵 전체를 알아보려면 층이 많이 필요합니다' },
          { from: 3 * BEAT, text: '그래서 층을 훨씬 더 많이 쌓아 봅니다' },
          { from: 4 * BEAT, text: '층이 많을수록 더 잘 맞힐 것 같지요?' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: deeper gets worse ----------

const WORSE_BEATS = 6

function Bar({ x, y, label, v, color, o = 1 }: { x: number; y: number; label: string; v: number; color: string; o?: number }) {
  return (
    <g opacity={o}>
      <text x={x} y={y + 13} fill={ANIM.text} fontSize={14}>
        {label}
      </text>
      <rect x={x + 90} y={y} width={500} height={16} rx={5} fill={ANIM.card} stroke={ANIM.border} />
      <rect x={x + 90} y={y} width={500 * v} height={16} rx={5} fill={color} />
    </g>
  )
}

function Worse({ f }: { f: number }) {
  const barsOut = 1 - beat(f, 3, 30)
  const p0 = beat(f, 0, 40)
  const p1 = beat(f, 1, 30)
  const mark = beat(f, 2, 30)
  const chain = beat(f, 3, 40)
  const keep = beat(f, 4, 30)
  const blur = beat(f, 5, 60)
  const shift = 34 * (1 - p1)
  const X = 70
  const extra = [396, 478, 560]
  const cupO = [0.8, 0.55, 0.3]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={barsOut}>
          <g opacity={p0}>
            <text x={X} y={92 + shift} fill={ANIM.muted} fontSize={13}>
              처음 보는 사진에서 맞힌 정도
            </text>
          </g>
          <Bar x={X} y={106 + shift} label="짧은 망" v={0.8 * p0} color={ANIM.muted} o={p0} />
          <Bar x={X} y={138 + shift} label="긴 망" v={0.62 * p0} color={ANIM.object} o={p0} />
          <g opacity={p1}>
            <text x={X} y={198} fill={ANIM.muted} fontSize={13}>
              학습에 쓴 사진에서 맞힌 정도
            </text>
          </g>
          <Bar x={X} y={212} label="짧은 망" v={0.92 * p1} color={ANIM.muted} o={p1} />
          <Bar x={X} y={244} label="긴 망" v={0.74 * p1} color={ANIM.object} o={p1} />
          <rect x={X - 12} y={184} width={640} height={92} rx={10} fill="none" stroke={ANIM.accent} strokeWidth={1.5} strokeDasharray="6 5" opacity={mark} />
          <text x={X + 308} y={296} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={mark}>
            여기서 낮다는 것은 외운 것이 아니라 덜 배웠다는 뜻
          </text>
        </g>
        <g opacity={chain} transform="translate(0 34)">
          <Photo x={36} y={120} w={70} h={54} />
          <path d={line(108, 147, 676, 147)} stroke={ANIM.muted} strokeWidth={1.5} fill="none" />
          {[140, 222, 304].map((x) => (
            <Chip key={x} x={x} y={125} w={68} h={44} label="층" size={16} />
          ))}
          {extra.map((x, i) => (
            <g key={x}>
              <rect x={x} y={125} width={68} height={44} rx={10} fill={ANIM.bg} stroke={ANIM.muted} strokeWidth={1.5} strokeDasharray="5 4" />
              <text x={x + 34} y={152} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
                그대로
              </text>
              <Cup cx={x + 30} cy={100} s={0.6} o={blur * cupO[i]} />
            </g>
          ))}
          <rect x={676} y={120} width={90} height={54} rx={6} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          <Cup cx={717} cy={147} s={0.95} o={1 - 0.7 * blur} />
          <text x={512} y={78} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={blur}>
            컵이 점점 흐려진다
          </text>
          <g opacity={keep}>
            <rect x={130} y={108} width={252} height={78} rx={10} fill="none" stroke={ANIM.accent} strokeWidth={1.5} />
            <text x={256} y={208} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
              여기까지는 짧은 망과 같습니다
            </text>
          </g>
          <text x={600} y={208} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            덧붙인 층
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '실제로 해 보면 결과가 반대입니다. 층이 많은 쪽이 더 많이 틀립니다' },
          { from: 1 * BEAT, text: '처음 보는 사진만이 아니라, 학습에 쓴 사진에서도 더 많이 틀립니다' },
          { from: 2 * BEAT, text: '학습한 사진을 틀린다면 외운 것이 아니라 덜 배운 것입니다' },
          { from: 3 * BEAT, text: '긴 망은 짧은 망 뒤에 "그대로 내보내는 층" 을 붙여서도 만들 수 있습니다' },
          { from: 4 * BEAT, text: '그렇다면 적어도 짧은 망만큼은 맞혀야 하지요' },
          { from: 5 * BEAT, text: '그런데 학습으로는 "그대로 내보내는 층" 조차 잘 만들 수 없습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: adding the input back ----------

const ADD_BEATS = 6

function Add({ f }: { f: number }) {
  const blockIn = beat(f, 0, 40)
  const shortcut = fade(f, 1 * BEAT, 1 * BEAT + 60)
  const plus = beat(f, 2, 30)
  const idle = beat(f, 3, 30)
  const diff = beat(f, 4, 30)
  const back = fade(f, 5 * BEAT, 5 * BEAT + 70)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Photo x={50} y={140} o={blockIn} />
        <text x={90} y={130} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={blockIn}>
          입력
        </text>
        <g opacity={blockIn}>
          <Arrow d={line(134, 170, 248, 170)} t={blockIn} color={ANIM.muted} width={1.5} />
          <rect x={250} y={140} width={180} height={60} rx={10} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          <text x={340} y={177} textAnchor="middle" fill={ANIM.text} fontSize={17} fontWeight={500} opacity={1 - idle * 0.6}>
            층 몇 개
          </text>
          <text x={340} y={222} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={idle}>
            배운 것 없음
          </text>
        </g>
        {/* the shortcut around the block */}
        <Arrow d="M 160 170 L 160 92 L 520 92 L 520 150" t={shortcut} color={ANIM.accent} />
        <text x={340} y={80} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={shortcut}>
          지름길
        </text>
        {/* the sum */}
        <g opacity={plus}>
          <Arrow d={line(432, 170, 500, 170)} t={plus} color={ANIM.muted} width={1.5} />
          <circle cx={520} cy={170} r={18} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={2} />
          <text x={520} y={178} textAnchor="middle" fill={ANIM.accent} fontSize={24} fontWeight={600}>
            +
          </text>
          <Arrow d={line(540, 170, 616, 170)} t={plus} color={ANIM.muted} width={1.5} />
          <Photo x={620} y={140} cup={1} lit={idle * 0.5} />
          <text x={660} y={130} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            출력
          </text>
        </g>
        <text x={660} y={222} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={idle * (1 - diff)}>
          입력 그대로
        </text>
        {/* only the difference is learned */}
        <g opacity={diff * (1 - back)}>
          <Chip x={296} y={236} w={88} h={34} label="달라질 부분" size={13} lit={1} />
          <Arrow d={arc(384, 253, 504, 190, 40)} t={diff} color={ANIM.accent} width={1.5} />
        </g>
        <text x={660} y={222} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={diff}>
          입력 + 작은 차이
        </text>
        {/* the way back */}
        <g opacity={back > 0 ? 1 : 0}>
          <Arrow d={line(520, 114, 168, 114)} t={back} color={ANIM.accent} width={5} />
          <text x={340} y={131} textAnchor="middle" fill={ANIM.accent} fontSize={12} opacity={back}>
            되돌아오는 신호가 그대로
          </text>
          <Arrow d={line(500, 252, 150, 252)} t={back} color={ANIM.muted} width={1.5} />
          <text x={340} y={274} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={back}>
            층을 지나면 줄어들 수 있음
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '이번에는 층 몇 개를 한 덩어리로 묶어 봅시다' },
          { from: 1 * BEAT, text: '그 옆에, 입력이 층을 건너뛰는 지름길을 하나 놓습니다' },
          { from: 2 * BEAT, text: '지름길로 온 입력과 층을 지난 결과를 더해서 내보냅니다' },
          { from: 3 * BEAT, text: '층이 아무것도 배우지 않았어도 입력이 그대로 나옵니다' },
          { from: 4 * BEAT, text: '그래서 층은 입력에서 달라질 부분만 배우면 됩니다' },
          { from: 5 * BEAT, text: '되돌아오는 신호도 지름길로는 줄지 않고 그대로 흘러갑니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: keeping the values on one scale ----------

const NORM_BEATS = 6

function Norm({ f }: { f: number }) {
  const bars = beat(f, 0, 40)
  const wobble = beat(f, 1, 40)
  const fixed = beat(f, 2, 60)
  const toGroup = beat(f, 3, 30)
  const small = beat(f, 4, 40)
  const lock = beat(f, 5, 40)
  const barsVisible = bars * (1 - toGroup)
  const colX = [100, 240, 380, 520, 660]
  const heights = [50, 125, 30, 160, 80]
  const base = 270
  const groupVisible = toGroup * (1 - lock)
  const shiftX = 179 * (1 - small)
  const vals = [40, 70, 20, 50]
  const photoX = (i: number) => 60 + i * 84 + shiftX
  const meanY = 238 - 45 // mean of vals, drawn from the baseline at y 238
  const jitterY = 238 - 45 + 20 * Math.sin(f * 0.16)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {/* columns of different heights */}
        <g opacity={barsVisible}>
          <line x1={60} y1={base} x2={740} y2={base} stroke={ANIM.border} strokeWidth={1.5} />
          {colX.map((x, i) => {
            const h = mix(heights[i], 110, fixed)
            return (
              <g key={x}>
                <rect x={x - 25} y={base - h} width={50} height={h} rx={5} fill={fixed > 0.5 ? ANIM.accent : ANIM.muted} opacity={fade(f, i * 6, i * 6 + 20)} />
                <text x={x} y={base + 22} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
                  층
                </text>
              </g>
            )
          })}
          {colX.slice(0, 4).map((x, i) => (
            <Arrow key={x} d={arc(x + 30, 130 - i * 6, colX[i + 1] - 30, 130 - i * 6, -28)} t={wobble * (1 - fixed)} color={ANIM.object} width={2} />
          ))}
          <text x={400} y={70} textAnchor="middle" fill={ANIM.object} fontSize={14} opacity={wobble * (1 - fixed)}>
            다음 층이 크기에 맞춰 다시 적응해야 함
          </text>
          <line x1={60} y1={base - 110} x2={740} y2={base - 110} stroke={ANIM.accent} strokeWidth={1.5} strokeDasharray="6 5" opacity={fixed} />
          <text x={740} y={base - 118} textAnchor="end" fill={ANIM.accent} fontSize={13} opacity={fixed}>
            맞춘 크기
          </text>
        </g>
        {/* a group of photos and its average */}
        <g opacity={groupVisible}>
          <text x={photoX(0)} y={86} fill={ANIM.muted} fontSize={13}>
            사진 한 묶음
          </text>
          {vals.map((v, i) => (
            <g key={i}>
              <Photo x={photoX(i)} y={96} w={70} h={52} />
              <rect x={photoX(i) + 20} y={238 - v} width={30} height={v} rx={4} fill={ANIM.muted} />
            </g>
          ))}
          <line x1={photoX(0) - 6} y1={238} x2={photoX(3) + 76} y2={238} stroke={ANIM.border} strokeWidth={1.5} />
          <line x1={photoX(0) - 6} y1={meanY} x2={photoX(3) + 76} y2={meanY} stroke={ANIM.accent} strokeWidth={2} strokeDasharray="6 5" />
          <text x={photoX(0) - 6} y={meanY - 8} fill={ANIM.accent} fontSize={13}>
            묶음의 평균
          </text>
          <g opacity={small}>
            <text x={470} y={86} fill={ANIM.muted} fontSize={13}>
              묶음이 작을 때
            </text>
            {[0, 1].map((i) => (
              <g key={i}>
                <Photo x={470 + i * 84} y={96} w={70} h={52} />
                <rect x={470 + i * 84 + 20} y={238 - (i === 0 ? 20 : 70)} width={30} height={i === 0 ? 20 : 70} rx={4} fill={ANIM.muted} />
              </g>
            ))}
            <line x1={464} y1={238} x2={640} y2={238} stroke={ANIM.border} strokeWidth={1.5} />
            <line x1={464} y1={jitterY} x2={640} y2={jitterY} stroke={ANIM.object} strokeWidth={2} strokeDasharray="6 5" />
            <text x={650} y={jitterY + 5} fill={ANIM.object} fontSize={13}>
              기준이 흔들림
            </text>
          </g>
        </g>
        {/* fixed reference for the robot */}
        <g opacity={lock}>
          <Photo x={110} y={128} />
          <Arrow d={line(194, 158, 296, 158)} t={lock} color={ANIM.muted} width={1.5} />
          <rect x={300} y={118} width={200} height={80} rx={12} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={2} />
          <text x={400} y={152} textAnchor="middle" fill={ANIM.text} fontSize={17} fontWeight={500}>
            미리 정해 둔 기준
          </text>
          <text x={400} y={178} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            다른 사진과 상관없이 고정
          </text>
          <Arrow d={line(504, 158, 606, 158)} t={lock} color={ANIM.muted} width={1.5} />
          <Photo x={610} y={128} lit={0.5} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '층을 지날수록 값의 크기가 제각각이 되기 쉽습니다' },
          { from: 1 * BEAT, text: '크기가 제각각이면 다음 층이 매번 새로 적응해야 합니다' },
          { from: 2 * BEAT, text: '그래서 층마다 값의 크기를 일정하게 맞춰 줍니다' },
          { from: 3 * BEAT, text: '사진 여러 장을 한 묶음으로 계산하고, 그 묶음의 평균으로 기준을 잡습니다' },
          { from: 4 * BEAT, text: '묶음이 너무 작으면 기준이 묶음마다 크게 흔들립니다' },
          { from: 5 * BEAT, text: '로봇은 묶음을 작게 쓰는 일이 많아 기준을 미리 정해 고정하기도 합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: a ResNet on a robot ----------

const ROBOT_BEATS = 5

function Robot({ f }: { f: number }) {
  const blocks = beat(f, 0, 40) * (1 - beat(f, 1, 30))
  const single = beat(f, 1, 40)
  const pile = beat(f, 2, 40)
  const tweak = beat(f, 3, 40)
  const toModel = beat(f, 4, 40)
  const stage = (1 - toModel)
  const cells = Array.from({ length: 12 }, (_, i) => ({ r: Math.floor(i / 4), c: i % 4 }))
  const feat = [26, 44, 18, 40, 30, 48, 22, 36]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {/* three blocks with shortcuts */}
        <g opacity={blocks}>
          <Photo x={36} y={150} w={70} h={54} />
          <Arrow d={line(108, 177, 148, 177)} t={1} color={ANIM.muted} width={1.5} />
          {[150, 340, 530].map((x, i) => (
            <g key={x}>
              <rect x={x} y={152} width={140} height={50} rx={10} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
              <text x={x + 70} y={183} textAnchor="middle" fill={ANIM.text} fontSize={16} fontWeight={500}>
                층 몇 개
              </text>
              <Arrow d={arc(x - 14, 160, x + 154, 160, -80)} t={1} color={ANIM.accent} width={2} head={false} />
              {i < 2 && <Arrow d={line(x + 142, 177, x + 188, 177)} t={1} color={ANIM.muted} width={1.5} />}
            </g>
          ))}
          <Arrow d={line(672, 177, 740, 177)} t={1} color={ANIM.muted} width={1.5} />
          <text x={400} y={250} textAnchor="middle" fill={ANIM.accent} fontSize={15}>
            지름길이 있는 덩어리를 쌓은 망
          </text>
        </g>
        {/* one ResNet turning a photo into a summary */}
        <g opacity={single * stage}>
          <Photo x={60} y={140} o={1 - pile * (1 - tweak)} />
          {/* old photos it learned from */}
          <g opacity={pile * (1 - tweak)}>
            <Photo x={40} y={116} w={80} h={60} o={0.55} />
            <Photo x={58} y={136} w={80} h={60} o={0.75} />
            <Photo x={76} y={156} w={80} h={60} />
          </g>
          <text x={100} y={250} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={pile * (1 - tweak)}>
            미리 배운 많은 사진
          </text>
          <Arrow d={line(158, 172, 276, 172)} t={single} color={ANIM.muted} width={1.5} />
          <rect x={280} y={132} width={200} height={80} rx={12} fill={ANIM.card} stroke={tweak > 0 || pile > 0 ? ANIM.accent : ANIM.border} strokeWidth={1.5 + pile} />
          <text x={380} y={178} textAnchor="middle" fill={ANIM.text} fontSize={18} fontWeight={500}>
            ResNet
          </text>
          <text x={380} y={118} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={pile * (1 - tweak)}>
            미리 배워 둔 것을 가져옴
          </text>
          {/* small nudges while adapting */}
          <g opacity={tweak}>
            {[316, 380, 444].map((x, i) => (
              <Arrow key={x} d={line(x, 232 - i, x, 214)} t={tweak} color={ANIM.accent} width={2} />
            ))}
            <text x={380} y={252} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
              로봇이 보는 사진에 맞게 조금씩 고침
            </text>
          </g>
          <Arrow d={line(484, 172, 586, 172)} t={single} color={ANIM.muted} width={1.5} />
          {/* the summary */}
          <g opacity={single}>
            {feat.map((h, i) => (
              <rect key={i} x={592 + i * 16} y={206 - h * 1.4} width={11} height={h * 1.4} rx={3} fill={ANIM.accent} />
            ))}
            <line x1={588} y1={206} x2={722} y2={206} stroke={ANIM.border} strokeWidth={1.5} />
            <text x={655} y={232} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
              사진의 요약
            </text>
          </g>
        </g>
        {/* handing the summary to a robot model */}
        <g opacity={toModel}>
          {cells.map(({ r, c }) => (
            <rect key={`${r}${c}`} x={70 + c * 34} y={110 + r * 34} width={28} height={28} rx={4} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={1.5} />
          ))}
          <text x={138} y={236} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            ResNet 이 만든 사진 조각 요약
          </text>
          <Arrow d={line(214, 160, 316, 160)} t={toModel} color={ANIM.muted} width={1.5} />
          <rect x={320} y={118} width={170} height={84} rx={12} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          <text x={405} y={166} textAnchor="middle" fill={ANIM.text} fontSize={17} fontWeight={500}>
            로봇 모델
          </text>
          <Arrow d={line(494, 160, 594, 160)} t={toModel} color={ANIM.muted} width={1.5} />
          {Array.from({ length: 5 }, (_, i) => (
            <rect key={i} x={600 + i * 28} y={140 + i * 6 - 12} width={22} height={40} rx={4} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={1.5} />
          ))}
          <text x={670} y={236} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            앞으로 할 동작
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '지름길을 넣은 덩어리를 쌓은 망이 ResNet 입니다' },
          { from: 0 * BEAT + 60, text: '이 연결을 residual connection 이라고 부릅니다' },
          { from: 1 * BEAT, text: 'ResNet 은 사진 한 장을 숫자 묶음 하나로 요약해 줍니다' },
          { from: 2 * BEAT, text: '로봇은 이미 많은 사진으로 먼저 배운 ResNet 을 가져다 씁니다' },
          { from: 3 * BEAT, text: '그리고 로봇이 보는 사진에 맞게 조금만 고쳐서 씁니다' },
          { from: 4 * BEAT, text: 'ACT 같은 로봇 모델은 이 요약을 가져다 앞으로 할 동작을 만듭니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '깊은 층의 적층', beats: DEEP_BEATS, Scene: Deep },
  { title: '깊이와 성능 저하', beats: WORSE_BEATS, Scene: Worse },
  { title: '입력의 합산', beats: ADD_BEATS, Scene: Add },
  { title: '값 크기의 정규화', beats: NORM_BEATS, Scene: Norm },
  { title: '로봇 적용', beats: ROBOT_BEATS, Scene: Robot },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function ResnetIntro() {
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
  component: ResnetIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
