import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { Captions, Chip, fade } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The three steps of attention with the lesson's numbers on screen: "집어" [1, -1] scores "빨간" [1, 0], "컵" [0, 1] and
// itself with dot products 1, -1, 2; softmax turns them into shares 25.9%, 3.5%, 70.5%; the weighted sum is [0.965, -0.67].
// One caption per beat, and only what the caption names moves.

const W = 800
const H = 420
const BEAT = 120
const WORDS = ['빨간', '컵', '집어']
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

// ---------- chapter 3: score → ratio → mix, with the arithmetic on screen ----------

const EMB = [
  [1, 0],
  [0, 1],
  [1, -1],
]
const SCORE = [1, -1, 2]
const WEIGHT = [0.259, 0.035, 0.705]
const MIXED = [0.965, -0.67]
const STEPS_BEATS = 8

const vec = (v: number[]) => `[${v.join(', ')}]`
const pct = (w: number) => `${(w * 100).toFixed(1)}%`

function Steps({ f }: { f: number }) {
  const colX = [60, 190, 320]
  const rowY = 84
  const score = (i: number) => beat(f, 1 + i, 40) // beats 1..3: one dot product each
  const ratio = beat(f, 4, 50)
  const mix = beat(f, 5, 50)
  const result = beat(f, 6)
  const problem = beat(f, 7)
  const mult = (a: number[], b: number[]) => `${a[0]} × ${b[0]} + ${a[1] < 0 ? `(${a[1]})` : a[1]} × ${b[1] < 0 ? `(${b[1]})` : b[1]}`
  const barX = 60
  const barW = 348
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <text x={60} y={66} fill={ANIM.muted} fontSize={13}>
          단어마다 vector (숫자 묶음) 하나
        </text>
        {WORDS.map((w, i) => (
          <g key={w}>
            <Chip x={colX[i]} y={rowY} label={w} lit={i === 2 ? 0.4 : score(i) > 0 && score(i) < 1 ? 1 : 0} />
            <text x={colX[i] + 44} y={rowY + 66} textAnchor="middle" fill={ANIM.text} fontSize={15}>
              {vec(EMB[i])}
            </text>
          </g>
        ))}
        {/* step 1: the three dot products, one per beat */}
        {WORDS.map((w, i) => (
          <g key={w} opacity={score(i)}>
            <text x={colX[i] + 44} y={rowY + 92} textAnchor="middle" fill={ANIM.muted} fontSize={12}>
              {mult(EMB[2], EMB[i])}
            </text>
            <text x={colX[i] + 44} y={rowY + 114} textAnchor="middle" fill={ANIM.text} fontSize={17}>
              점수 {SCORE[i]}
            </text>
          </g>
        ))}
        {/* step 2: one bar split into three shares */}
        <g opacity={ratio}>
          {(() => {
            let acc = 0
            return WEIGHT.map((wt, i) => {
              const x = barX + acc * barW * ratio
              acc += wt
              return (
                <g key={i}>
                  <rect x={x} y={rowY + 134} width={wt * barW * ratio} height={14} rx={3} fill={i === 2 ? ANIM.accent : i === 0 ? ANIM.muted : ANIM.border} />
                  <text x={x + (wt * barW * ratio) / 2} y={rowY + 168} textAnchor="middle" fill={i === 2 ? ANIM.accent : ANIM.text} fontSize={13}>
                    {wt > 0.1 ? `${WORDS[i]} ${pct(wt)}` : pct(wt)}
                  </text>
                </g>
              )
            })
          })()}
          <text x={barX + barW + 8} y={rowY + 146} fill={ANIM.muted} fontSize={12}>
            합 100%
          </text>
        </g>
        {/* step 3: the weighted sum */}
        <g opacity={mix}>
          <text x={60} y={rowY + 200} fill={ANIM.text} fontSize={14}>
            {WEIGHT[0]} × {vec(EMB[0])} + {WEIGHT[1]} × {vec(EMB[1])} + {WEIGHT[2]} × {vec(EMB[2])}
          </text>
          <text x={60} y={rowY + 224} fill={ANIM.accent} fontSize={16} opacity={result}>
            = {vec(MIXED)} ← 새 "집어"
          </text>
        </g>
        {/* the three steps as a list on the right */}
        {[
          { y: 96, label: '1 점수', t: beat(f, 1) },
          { y: 160, label: '2 비율', t: ratio },
          { y: 224, label: '3 섞기', t: mix },
        ].map((s) => (
          <g key={s.label} opacity={s.t}>
            <Chip x={540} y={s.y} w={120} h={40} label={s.label} size={16} lit={s.t} />
          </g>
        ))}
        {/* the problem: the tiny share "컵" got */}
        <rect x={barX + WEIGHT[0] * barW - 3} y={rowY + 131} width={WEIGHT[1] * barW + 6} height={20} rx={4} fill="none" stroke={ANIM.object} strokeWidth={2} opacity={problem} />
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '"집어" 가 다른 단어의 정보를 가져오는 계산은 세 단계입니다' },
          { from: 1 * BEAT, text: '1단계는 점수입니다. "집어" 와 "빨간" 의 vector 를 칸끼리 곱해서 더하면 1' },
          { from: 2 * BEAT, text: '"집어" 와 "컵" 도 같은 방법으로 하면 −1 입니다' },
          { from: 3 * BEAT, text: '"집어" 와 자기 자신은 2. 점수가 클수록 관련이 크다고 봅니다' },
          { from: 4 * BEAT, text: '2단계는 비율입니다. 점수를 합이 100% 인 비율로 바꾸면 큰 점수가 큰 몫을 가져가지요' },
          { from: 5 * BEAT, text: '3단계는 섞기입니다. 각 단어의 vector 를 그 비율만큼 가져와서 더합니다' },
          { from: 6 * BEAT, text: '이렇게 더한 것이 새 "집어" 입니다. 다른 단어의 정보가 섞여 들어갔습니다' },
          { from: 7 * BEAT, text: '그런데 "컵" 에서는 3.5% 만 가져왔습니다. 자기 자신을 70.5% 나 본 것이지요' },
        ]}
      />
    </>
  )
}


export function TransformerAttentionSteps() {
  const frame = useCurrentFrame()
  return (
    <AbsoluteFill style={{ background: ANIM.bg, fontFamily: 'inherit' }}>
      <Steps f={frame} />
    </AbsoluteFill>
  )
}

export const spec: AnimationSpec = {
  component: TransformerAttentionSteps,
  durationInFrames: STEPS_BEATS * BEAT,
  fps: 30,
  width: W,
  height: H,
}
