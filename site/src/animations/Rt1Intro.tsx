import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole RT-1 lesson told without a single number or formula: a robot Transformer takes the words "빨간 캔 집어" and
// camera photos and gives its action as bin numbers (tokens). Five chapters: what goes in and what comes out → why one
// number fails when demonstrations split left and right, and how bins keep both peaks → mixing the instruction into the
// photo summary (FiLM) → shrinking the photo pieces so the robot does not stall (TokenLearner) → what the demonstrations
// let it do and what they never will. One beat is one caption; nothing moves that the caption does not talk about. The
// captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

/** a small camera photo: a red can and a bag on a desk */
function Photo({ x, y, w, h, opacity = 1 }: { x: number; y: number; w: number; h: number; opacity?: number }) {
  return (
    <g opacity={opacity}>
      <rect x={x} y={y} width={w} height={h} rx={8} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
      <rect x={x + w * 0.2} y={y + h * 0.4} width={w * 0.14} height={h * 0.34} rx={3} fill={ANIM.object} />
      <rect x={x + w * 0.56} y={y + h * 0.5} width={w * 0.22} height={h * 0.24} rx={3} fill={ANIM.accent} />
    </g>
  )
}

// ---------- chapter 1: what goes in, what comes out ----------

const IO_BEATS = 6
const WORDS = ['빨간', '캔', '집어']
const WORD_X = [60, 160, 260]
const OUT_X = 610

function InOut({ f }: { f: number }) {
  const wordIn = WORDS.map((_, i) => fade(f, 10 + i * 14, 34 + i * 14))
  const photoIn = beat(f, 1, 40)
  const toModel = beat(f, 2, 40)
  const out = beat(f, 3, 40)
  const parts = beat(f, 4, 30)
  const again = beat(f, 5, 60)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <text x={60} y={74} fill={ANIM.muted} fontSize={14} opacity={fade(f, 0, 15)}>
          말
        </text>
        {WORDS.map((w, i) => (
          <Chip key={w} x={WORD_X[i]} y={84} w={90} label={w} opacity={wordIn[i]} />
        ))}

        <g opacity={photoIn}>
          <text x={40} y={150} fill={ANIM.muted} fontSize={14}>
            카메라 사진
          </text>
          <rect x={64} y={165} width={150} height={92} rx={8} fill={ANIM.card} stroke={ANIM.border} />
          <rect x={52} y={175} width={150} height={92} rx={8} fill={ANIM.card} stroke={ANIM.border} />
          <Photo x={40} y={185} w={150} h={92} />
        </g>

        <g opacity={toModel}>
          <Chip x={390} y={95} w={140} h={150} label="Transformer" size={19} lit={toModel} />
          <Arrow d={line(358, 108, 386, 150)} t={toModel} color={ANIM.accent} width={2} />
          <Arrow d={line(236, 220, 386, 190)} t={toModel} color={ANIM.accent} width={2} />
        </g>

        <Arrow d={line(536, 170, OUT_X - 6, 170)} t={out} color={ANIM.accent} />
        <Chip x={OUT_X} y={147} w={140} h={46} label="동작" opacity={out * (1 - parts)} />
        <g opacity={parts}>
          <Chip x={OUT_X} y={95} w={140} h={42} label="손끝 이동" size={17} />
          <Chip x={OUT_X} y={150} w={140} h={42} label="집게 열기" size={17} />
          <Chip x={OUT_X} y={205} w={140} h={42} label="바퀴 굴리기" size={17} />
        </g>

        <g opacity={again}>
          <Arrow d="M 680 262 Q 400 322 130 290" t={again} color={ANIM.muted} width={1.5} />
          <text x={400} y={296} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            새 사진으로 다시
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇에게 말을 걸어 봅시다. "빨간 캔 집어"' },
          { from: 1 * BEAT, text: '카메라는 최근 사진 여러 장을 함께 보냅니다' },
          { from: 2 * BEAT, text: '말과 사진이 함께 모델 하나로 들어갑니다' },
          { from: 3 * BEAT, text: '모델은 로봇이 이번에 할 동작을 내놓습니다' },
          { from: 4 * BEAT, text: '동작은 손끝, 집게, 바퀴별 값으로 나뉘어 있습니다' },
          { from: 5 * BEAT, text: '새 사진이 올 때마다 이 계산을 되풀이하며 로봇이 움직입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: bins instead of one number ----------

const BIN_BEATS = 9
const AX = { x: 450, y: 170, cells: 7, w: 44, h: 36 }
const cellX = (i: number) => AX.x + i * AX.w
const AX_MID = AX.x + (AX.cells * AX.w) / 2
const BAR_BASE = 296
const BAR_H = [46, 30, 4, 3, 4, 30, 46]
const DOTS = [
  [462, 150],
  [472, 144],
  [482, 151],
  [500, 148],
  [704, 148],
  [722, 150],
  [734, 144],
  [744, 151],
]
const PATH_L = ['M 205 248 Q 108 170 198 96', 'M 200 248 Q 126 176 194 102']
const PATH_R = ['M 215 248 Q 312 170 222 96', 'M 220 248 Q 294 176 226 102']

function Bins({ f }: { f: number }) {
  const paths = beat(f, 0, 50)
  const axisIn = beat(f, 1, 40)
  const mean = beat(f, 2, 30)
  const crash = beat(f, 3, 40)
  const cells = beat(f, 4, 40)
  const bars = beat(f, 5, 50)
  const pick = beat(f, 6, 40)
  const named = beat(f, 7, 30)
  const oneNumber = 1 - cells
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {/* the scene: robot at the bottom, a box in the way, the can beyond it */}
        <g opacity={fade(f, 0, 20)}>
          <rect x={175} y={130} width={70} height={52} rx={6} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
          <text x={210} y={162} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            상자
          </text>
          <rect x={198} y={64} width={24} height={30} rx={4} fill={ANIM.object} />
          <text x={236} y={84} fill={ANIM.muted} fontSize={14}>
            캔
          </text>
          <Chip x={178} y={252} w={64} h={34} label="로봇" size={15} />
        </g>
        <g opacity={1 - pick * 0.6}>
          {[...PATH_L, ...PATH_R].map((d, i) => (
            <Arrow key={i} d={d} t={paths} color={ANIM.muted} width={1.5} head={false} />
          ))}
        </g>
        <Arrow d="M 210 250 L 210 188" t={crash * (1 - cells)} color={ANIM.object} width={3.5} />
        <text x={274} y={212} fill={ANIM.object} fontSize={14} opacity={crash * (1 - cells)}>
          부딪힘
        </text>
        <Arrow d={PATH_L[0]} t={pick} color={ANIM.accent} width={3.5} />

        {/* the right side: the steering angle as one line, then as bins */}
        <g opacity={axisIn}>
          <text x={AX.x} y={118} fill={ANIM.muted} fontSize={14}>
            왼쪽
          </text>
          <text x={AX.x + AX.cells * AX.w} y={118} textAnchor="end" fill={ANIM.muted} fontSize={14}>
            오른쪽
          </text>
          <text x={AX_MID} y={118} textAnchor="middle" fill={ANIM.muted} fontSize={14} opacity={1 - named}>
            핸들 각도
          </text>
          <line x1={AX.x} y1={AX.y + AX.h / 2} x2={AX.x + AX.cells * AX.w} y2={AX.y + AX.h / 2} stroke={ANIM.border} strokeWidth={2} opacity={oneNumber} />
          {DOTS.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={5} fill={ANIM.muted} />
          ))}
        </g>
        <g opacity={mean * oneNumber}>
          <circle cx={AX_MID} cy={AX.y + AX.h / 2} r={9} fill={ANIM.object} />
          <text x={AX_MID} y={AX.y + AX.h / 2 + 30} textAnchor="middle" fill={ANIM.object} fontSize={14}>
            평균
          </text>
        </g>
        <g opacity={cells}>
          {Array.from({ length: AX.cells }, (_, i) => (
            <rect
              key={i}
              x={cellX(i) + 1}
              y={AX.y}
              width={AX.w - 2}
              height={AX.h}
              rx={4}
              fill={ANIM.card}
              stroke={i === 0 && pick > 0 ? ANIM.accent : ANIM.border}
              strokeWidth={1.5 + (i === 0 ? pick : 0)}
            />
          ))}
        </g>
        <g opacity={bars}>
          {BAR_H.map((h, i) => (
            <rect key={i} x={cellX(i) + 7} y={BAR_BASE - h * bars} width={30} height={h * bars} rx={3} fill={h > 20 ? ANIM.accent : ANIM.muted} opacity={i === 0 || i === 6 ? 1 : 0.8} />
          ))}
          <text x={AX.x} y={BAR_BASE - 56} fill={ANIM.muted} fontSize={13}>
            막대 = 그 칸이 정답일 가능성
          </text>
        </g>
        <rect x={cellX(0) + 3} y={BAR_BASE - 50} width={38} height={54} rx={5} fill="none" stroke={ANIM.accent} strokeWidth={2.5} opacity={pick} />
        <text x={AX_MID} y={118} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={named}>
          칸 번호 = action token
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '상자 앞에서 사람은 왼쪽으로도, 오른쪽으로도 돌았습니다' },
          { from: 1 * BEAT, text: '핸들 각도를 숫자 하나로 낸다면 시연은 양쪽 끝에 모입니다' },
          { from: 2 * BEAT, text: '반반으로 갈린 정답의 평균은 한가운데입니다' },
          { from: 3 * BEAT, text: '그 각도로 가면 상자로 곧장 가서 부딪힙니다' },
          { from: 4 * BEAT, text: '그래서 각도의 범위를 칸으로 나눕니다' },
          { from: 5 * BEAT, text: '모델은 칸마다 정답일 가능성을 냅니다. 양쪽 칸에 막대가 남습니다' },
          { from: 6 * BEAT, text: '실행할 때는 높은 칸 하나를 골라 한쪽으로 돌아갑니다' },
          { from: 7 * BEAT, text: '동작을 칸 번호로 냅니다' },
          { from: 8 * BEAT, text: '이 번호를 action token 이라고 부릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: mixing the instruction into the photo summary ----------

const MIX_BEATS = 7
const STAGE_X = [270, 400, 530]

function Mix({ f }: { f: number }) {
  const photo = fade(f, 0, 30)
  const summary = beat(f, 1, 40)
  const words = beat(f, 2, 30)
  const inject = beat(f, 3, 40)
  const emphasize = beat(f, 4, 40)
  const swap = beat(f, 5, 40)
  const redH = 50 + 44 * emphasize - 74 * swap
  const blueH = 50 - 30 * emphasize + 74 * swap
  const base = 215
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={photo}>
          <Photo x={40} y={100} w={170} h={120} />
          <text x={125} y={244} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            책상 사진
          </text>
          <text x={74} y={212} fill={ANIM.muted} fontSize={12}>
            캔
          </text>
          <text x={146} y={212} fill={ANIM.muted} fontSize={12}>
            봉지
          </text>
        </g>
        <g opacity={summary}>
          <Arrow d={line(216, 160, 264, 160)} t={summary} color={ANIM.muted} width={1.5} />
          {STAGE_X.map((x, i) => (
            <g key={x}>
              <Chip x={x} y={125} w={100} h={70} label="요약" size={16} lit={i === 1 ? inject : 0} />
              {i < 2 && <Arrow d={line(x + 104, 160, x + 126, 160)} t={summary} color={ANIM.muted} width={1.5} />}
            </g>
          ))}
          <Arrow d={line(634, 160, 664, 160)} t={summary} color={ANIM.muted} width={1.5} />
          <text x={710} y={104} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            사진 요약
          </text>
          <rect x={676} y={base - redH} width={30} height={redH} rx={4} fill={ANIM.object} />
          <rect x={716} y={base - blueH} width={30} height={blueH} rx={4} fill={ANIM.accent} />
          <text x={691} y={base + 20} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            캔
          </text>
          <text x={731} y={base + 20} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            봉지
          </text>
        </g>
        <g opacity={words}>
          <Chip x={360} y={246} w={180} h={44} label={swap > 0.5 ? '초록 봉지 집어' : '빨간 캔 집어'} size={17} lit={inject} />
          <Arrow d={line(450, 242, 450, 200)} t={inject} color={ANIM.accent} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '책상 위에 빨간 캔과 초록 봉지가 함께 있습니다' },
          { from: 1 * BEAT, text: '사진 요약은 크기가 정해져 있어서 두 물건을 나눠 담습니다' },
          { from: 2 * BEAT, text: '말은 따로 있어서, 어떤 말이 와도 사진 요약은 같습니다' },
          { from: 3 * BEAT, text: '그래서 사진을 요약하는 도중에 말을 섞어 넣습니다' },
          { from: 4 * BEAT, text: '"빨간 캔 집어" 면 캔 쪽은 키우고 봉지 쪽은 줄입니다' },
          { from: 5 * BEAT, text: '"초록 봉지 집어" 면 반대로 바뀝니다' },
          { from: 6 * BEAT, text: '이 섞기를 FiLM 이라고 부릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: fewer pieces ----------

const SHRINK_BEATS = 7
const GRIDS = [40, 190, 340]
const PG = { y: 80, cols: 6, rows: 3, cell: 20 }
const SQ = { cx: 650, cy: 150, size: 160, cells: 8 }

function Shrink({ f }: { f: number }) {
  const gridIn = (k: number) => fade(f, 10 + k * 30, 40 + k * 30)
  const square = beat(f, 1, 40)
  const slow = beat(f, 2, 30)
  const merge = beat(f, 3, 50)
  const canCell = beat(f, 4, 40)
  const all = beat(f, 5, 50)
  const size = SQ.size - 110 * all
  const sx = SQ.cx - size / 2
  const sy = SQ.cy - size / 2
  const cell = size / SQ.cells
  const chipsX = (gx: number, j: number) => gx + 2 + j * 40
  const fan = (k: number, t: number, widthOf: (j: number) => number) =>
    [0, 1, 2].map((j) => (
      <Arrow key={`${k}-${j}`} d={line(GRIDS[k] + 60, PG.y + PG.rows * PG.cell + 4, chipsX(GRIDS[k], j) + 18, 208)} t={t} color={ANIM.muted} width={widthOf(j)} />
    ))
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <text x={40} y={66} fill={ANIM.muted} fontSize={14} opacity={gridIn(0)}>
          최근 사진 여러 장의 조각
        </text>
        {GRIDS.map((gx, k) => (
          <g key={gx} opacity={gridIn(k)}>
            {Array.from({ length: PG.rows }, (_, r) =>
              Array.from({ length: PG.cols }, (_, c) => {
                const isCan = k === 0 && r === 2 && c === 1
                return (
                  <rect
                    key={`${r}-${c}`}
                    x={gx + c * PG.cell + 1}
                    y={PG.y + r * PG.cell + 1}
                    width={PG.cell - 2}
                    height={PG.cell - 2}
                    rx={3}
                    fill={isCan && canCell > 0 ? ANIM.object : ANIM.card}
                    stroke={ANIM.border}
                  />
                )
              }),
            )}
          </g>
        ))}

        <g opacity={square}>
          {Array.from({ length: SQ.cells }, (_, r) =>
            Array.from({ length: SQ.cells }, (_, c) => (
              <rect key={`${r}-${c}`} x={sx + c * cell + 0.5} y={sy + r * cell + 0.5} width={Math.max(0, cell - 1)} height={Math.max(0, cell - 1)} fill={ANIM.accent} opacity={0.3} />
            ))
          )}
          <text x={SQ.cx} y={252} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            조각끼리 계산할 쌍
          </text>
        </g>
        <text x={SQ.cx} y={278} textAnchor="middle" fill={ANIM.object} fontSize={14} opacity={slow * (1 - all)}>
          계산이 오래 걸림
        </text>
        <text x={SQ.cx} y={278} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={all}>
          짝이 크게 줄어 계산이 짧아짐
        </text>

        {fan(0, merge, (j) => (canCell > 0 && j === 0 ? 1 + 4 * canCell : 1.5))}
        {fan(1, all, () => 1.5)}
        {fan(2, all, () => 1.5)}
        {GRIDS.map((gx, k) => (
          <g key={gx} opacity={k === 0 ? merge : all}>
            {[0, 1, 2].map((j) => (
              <rect key={j} x={chipsX(gx, j)} y={212} width={36} height={30} rx={6} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={1.5} />
            ))}
          </g>
        ))}
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '사진 한 장은 작은 조각 여러 개가 되고, 사진도 여러 장입니다' },
          { from: 1 * BEAT, text: '조각마다 다른 모든 조각과의 관련도를 계산합니다' },
          { from: 1 * BEAT + 60, text: '조각이 늘면 계산할 쌍이 훨씬 더 늘어납니다' },
          { from: 2 * BEAT, text: '계산이 오래 걸리면 로봇의 동작이 끊깁니다' },
          { from: 3 * BEAT, text: '그래서 조각을 몇 개로 줄입니다. 버리면 정보가 사라지니 섞어서 줄입니다' },
          { from: 4 * BEAT, text: '얼마나 섞을지는 학습으로 정합니다. 캔이 있는 구역은 크게 담깁니다' },
          { from: 5 * BEAT, text: '이 방법을 TokenLearner 라고 부릅니다' },
          { from: 6 * BEAT, text: '계산할 쌍이 크게 줄어 계산 시간이 짧아집니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: what the demonstrations allow ----------

const LIMIT_BEATS = 5
const ACTIONS = ['집기', '옮기기', '붓기']
const OBJECTS = ['캔', '봉지', '컵']
const T = { x0: 270, y0: 110, w: 120, h: 52, labelX: 250 }

function Limits({ f }: { f: number }) {
  const table = beat(f, 0, 40)
  const filled = (r: number, c: number) => fade(f, BEAT + (r * 3 + c) * 8, BEAT + 24 + (r * 3 + c) * 8)
  const unseen = beat(f, 2, 40)
  const pour = beat(f, 3, 40)
  const next = beat(f, 4, 40)
  const dim = 1 - next
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={table * dim}>
          {OBJECTS.map((o, c) => (
            <text key={o} x={T.x0 + c * T.w + T.w / 2} y={T.y0 - 14} textAnchor="middle" fill={ANIM.muted} fontSize={15}>
              {o}
            </text>
          ))}
          {ACTIONS.map((a, r) => (
            <text key={a} x={T.labelX} y={T.y0 + r * (T.h + 6) + T.h / 2 + 6} textAnchor="end" fill={ANIM.text} fontSize={16} opacity={r < 2 ? 1 : pour}>
              {a}
            </text>
          ))}
          {ACTIONS.map((_, r) =>
            OBJECTS.map((_, c) => {
              const x = T.x0 + c * T.w + 4
              const y = T.y0 + r * (T.h + 6)
              const seen = r < 2 && !(r === 1 && c === 2)
              const isUnseen = r === 1 && c === 2
              const isPour = r === 2
              return (
                <g key={`${r}-${c}`}>
                  <rect x={x} y={y} width={T.w - 8} height={T.h} rx={8} fill={ANIM.card} stroke={ANIM.border} strokeDasharray={isUnseen || isPour ? '5 4' : undefined} opacity={isPour ? pour : 1} />
                  {seen && <rect x={x} y={y} width={T.w - 8} height={T.h} rx={8} fill={ANIM.accent} opacity={0.3 * filled(r, c)} />}
                  {isUnseen && (
                    <g opacity={unseen}>
                      <rect x={x} y={y} width={T.w - 8} height={T.h} rx={8} fill="none" stroke={ANIM.accent} strokeWidth={2.5} />
                      <text x={x + (T.w - 8) / 2} y={y + T.h / 2 + 6} textAnchor="middle" fill={ANIM.accent} fontSize={16}>
                        해냄
                      </text>
                    </g>
                  )}
                  {isPour && (
                    <text x={x + (T.w - 8) / 2} y={y + T.h / 2 + 6} textAnchor="middle" fill={ANIM.object} fontSize={16} opacity={pour}>
                      못 함
                    </text>
                  )}
                </g>
              )
            }),
          )}
          <text x={T.x0} y={T.y0 + 3 * (T.h + 6) + 14} fill={ANIM.muted} fontSize={13} opacity={beat(f, 1, 30)}>
            파란 칸 = 시연이 있음
          </text>
        </g>
        <g opacity={next}>
          <Chip x={110} y={150} w={230} h={60} label="인터넷의 사진과 글로 배운 모델" size={15} />
          <Chip x={470} y={150} w={220} h={60} label="동작의 칸 번호" size={17} lit={next} />
          <Arrow d={line(466, 180, 346, 180)} t={next} color={ANIM.accent} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '이 로봇은 사람이 원격으로 조종해 보인 시연으로 배웠습니다' },
          { from: 1 * BEAT, text: '시연에 있는 동작과 물체의 짝이 파랗게 채워집니다' },
          { from: 2 * BEAT, text: '시연에 없던 짝도, 동작과 물체를 각각 본 적이 있으면 해냅니다' },
          { from: 3 * BEAT, text: '한 번도 시연에 없던 동작은 어떤 물체로도 하지 못합니다' },
          { from: 4 * BEAT, text: '인터넷의 사진과 글로 배운 모델에 이 칸 번호를 이어 붙이는 방법도 있습니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '입력과 출력', beats: IO_BEATS, Scene: InOut },
  { title: '칸으로 내는 동작', beats: BIN_BEATS, Scene: Bins },
  { title: '지시와 사진의 결합', beats: MIX_BEATS, Scene: Mix },
  { title: '조각 수 축소', beats: SHRINK_BEATS, Scene: Shrink },
  { title: '시연과 한계', beats: LIMIT_BEATS, Scene: Limits },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function Rt1Intro() {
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
  component: Rt1Intro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
