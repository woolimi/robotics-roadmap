import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole Transformer lesson told without a single number or formula, so that someone meeting it for the first time
// can follow: pieces that mean nothing alone → how RNN read them and where it failed → attention as "ask every word how
// related it is, take more from the related ones" → stacking that into blocks → how ACT turns a photo and joint angles
// into the next 100 moves. The arithmetic lives in the section animations (TransformerAttentionSteps). One beat is one
// caption; nothing moves that the caption does not talk about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds
const WORDS = ['빨간', '컵', '집어']

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

const chipCenter = (x: number, y: number, w = 88, h = 46) => ({ cx: x + w / 2, cy: y + h / 2 })

// ---------- chapter 1: pieces ----------

const WORD_X = [70, 175, 280]
const WORD_Y = 150
const GRID = { x: 430, y: 70, cols: 8, rows: 6, cell: 38 }
const CUBE = { row: 1, col: 5 }
const GRIPPER = { row: 4, col: 2 }
const cell = (row: number, col: number) => ({ cx: GRID.x + col * GRID.cell + GRID.cell / 2, cy: GRID.y + row * GRID.cell + GRID.cell / 2 })

const PIECES_BEATS = 7

function Pieces({ f }: { f: number }) {
  const wordIn = WORDS.map((_, i) => fade(f, 10 + i * 14, 34 + i * 14))
  const gridIn = (row: number, col: number) => fade(f, BEAT + (row + col) * 4, BEAT + 24 + (row + col) * 4)
  const askWord = beat(f, 3)
  const wordArrow = fade(f, 4 * BEAT, 4 * BEAT + 40)
  const askCell = beat(f, 5)
  const cellArrow = fade(f, 5 * BEAT + 40, 5 * BEAT + 80)
  const cube = cell(CUBE.row, CUBE.col)
  const gripper = cell(GRIPPER.row, GRIPPER.col)
  const wc = (i: number) => chipCenter(WORD_X[i], WORD_Y)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <text x={70} y={110} fill={ANIM.muted} fontSize={14} opacity={fade(f, 0, 15)}>
          말 "빨간 컵 집어"
        </text>
        {WORDS.map((w, i) => (
          <Chip key={w} x={WORD_X[i]} y={WORD_Y} label={w} opacity={wordIn[i]} lit={i === 2 ? askWord : i === 1 ? wordArrow : 0} />
        ))}
        <text x={wc(2).cx} y={WORD_Y - 20} textAnchor="middle" fill={ANIM.accent} fontSize={15} opacity={askWord * (1 - wordArrow)}>
          무엇을?
        </text>
        <Arrow d={arc(wc(2).cx - 14, WORD_Y - 4, wc(1).cx + 14, WORD_Y - 4, -34)} t={wordArrow} color={ANIM.accent} />

        <text x={GRID.x} y={GRID.y - 14} fill={ANIM.muted} fontSize={14} opacity={beat(f, 1)}>
          카메라 사진
        </text>
        {Array.from({ length: GRID.rows }, (_, row) =>
          Array.from({ length: GRID.cols }, (_, col) => {
            const isCube = row === CUBE.row && col === CUBE.col
            const isGripper = row === GRIPPER.row && col === GRIPPER.col
            const lit = isGripper ? askCell : isCube ? cellArrow : 0
            return (
              <g key={`${row}-${col}`} opacity={gridIn(row, col)}>
                <rect
                  x={GRID.x + col * GRID.cell + 1}
                  y={GRID.y + row * GRID.cell + 1}
                  width={GRID.cell - 2}
                  height={GRID.cell - 2}
                  rx={4}
                  fill={ANIM.card}
                  stroke={lit > 0 ? ANIM.accent : ANIM.border}
                  strokeWidth={1 + lit}
                />
                {isCube && <rect x={cube.cx - 9} y={cube.cy - 9} width={18} height={18} rx={2} fill={ANIM.object} />}
                {isGripper && (
                  <g stroke={ANIM.text} strokeWidth={3} strokeLinecap="round">
                    <line x1={gripper.cx - 7} y1={gripper.cy - 10} x2={gripper.cx - 7} y2={gripper.cy + 10} />
                    <line x1={gripper.cx + 7} y1={gripper.cy - 10} x2={gripper.cx + 7} y2={gripper.cy + 10} />
                    <line x1={gripper.cx - 7} y1={gripper.cy - 10} x2={gripper.cx + 7} y2={gripper.cy - 10} />
                  </g>
                )}
              </g>
            )
          }),
        )}
        <text x={gripper.cx} y={gripper.cy + 34} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={askCell * (1 - cellArrow)}>
          집을 자리는?
        </text>
        <Arrow d={line(gripper.cx + 16, gripper.cy - 10, cube.cx - 14, cube.cy + 12)} t={cellArrow} color={ANIM.accent} />
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇에게 말을 걸어 봅시다. "빨간 컵 집어"' },
          { from: 1 * BEAT, text: '카메라 사진도 함께 들어옵니다' },
          { from: 2 * BEAT, text: '말은 단어 단위로, 사진은 작은 조각 단위로 나뉩니다' },
          { from: 3 * BEAT, text: '"집어" 만 보면 무엇을 집으라는 것인지 알 수 없지요' },
          { from: 4 * BEAT, text: '"컵" 을 함께 봐야 압니다' },
          { from: 5 * BEAT, text: '사진도 마찬가지입니다. 집게 조각은 큐브 조각을 봐야 집을 자리를 압니다' },
          { from: 6 * BEAT, text: '어느 조각을 봐야 하는지는 모델이 스스로 골라야 합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: RNN, then attention ----------

const RNN_WORDS = ['빨간', '컵', '집어', '그리고', '파란', '컵', '은', '두고']
const RNN_Y = 92
const MEM = { x: 356, y: 180, w: 88, h: 46 }
const RNN_BEATS = 5

function Rnn({ f }: { f: number }) {
  const step = 26 // frames per token read, over beats 0..2
  const read = (i: number) => fade(f, 20 + i * step, 20 + i * step + 12)
  const readCount = RNN_WORDS.reduce((n, _, i) => n + (read(i) > 0.5 ? 1 : 0), 0)
  const rnnOut = 1 - fade(f, 4 * BEAT - 20, 4 * BEAT)
  const attnIn = beat(f, 4)
  const pairs = fade(f, 4 * BEAT + 30, 4 * BEAT + 70)
  const x = (i: number) => 44 + i * 90
  const w = 80
  const ax = (i: number) => WORD_X[i] + 180
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={rnnOut}>
          {RNN_WORDS.map((word, i) => {
            // what the memory still holds of this token: it fades as later tokens are written over it
            const kept = read(i) * Math.max(0.2, 1 - Math.max(0, readCount - 1 - i) * 0.22)
            const reading = read(i) > 0 && read(i + 1) < 0.5
            return (
              <g key={i}>
                <Chip x={x(i)} y={RNN_Y} w={w} label={word} size={17} opacity={fade(f, i * 4, i * 4 + 10)} lit={reading ? 1 : 0} />
                <rect x={x(i)} y={RNN_Y - 10} width={w * kept} height={5} rx={2} fill={ANIM.accent} opacity={read(i)} />
                <Arrow d={line(x(i) + w / 2, RNN_Y + 50, MEM.x + MEM.w / 2 + (i - 3.5) * 10, MEM.y - 4)} t={reading ? read(i) : 0} color={ANIM.accent} width={1.5} />
              </g>
            )
          })}
          <Chip x={MEM.x} y={MEM.y} w={MEM.w} h={MEM.h} label={readCount > 0 ? `기억 ${readCount}` : '기억'} size={16} lit={readCount > 0 ? 0.5 : 0} />
          <text x={MEM.x + MEM.w / 2} y={MEM.y + MEM.h + 24} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            크기가 정해진 vector 하나
          </text>
          <text x={44} y={RNN_Y - 24} fill={ANIM.muted} fontSize={13} opacity={beat(f, 2)}>
            막대 = 기억에 남은 정도
          </text>
        </g>
        <g opacity={attnIn}>
          {WORDS.map((word, i) => (
            <Chip key={word} x={ax(i)} y={WORD_Y} label={word} lit={pairs} />
          ))}
          <g opacity={pairs * 0.7}>
            <Arrow d={arc(ax(0) + 58, WORD_Y - 4, ax(1) + 30, WORD_Y - 4, -24)} t={1} color={ANIM.accent} width={1.5} />
            <Arrow d={arc(ax(0) + 68, WORD_Y - 4, ax(2) + 20, WORD_Y - 4, -56)} t={1} color={ANIM.accent} width={1.5} />
            <Arrow d={arc(ax(1) + 68, WORD_Y - 4, ax(2) + 30, WORD_Y - 4, -24)} t={1} color={ANIM.accent} width={1.5} />
            <Arrow d={arc(ax(1) + 30, WORD_Y + 50, ax(0) + 58, WORD_Y + 50, 24)} t={1} color={ANIM.accent} width={1.5} />
            <Arrow d={arc(ax(2) + 20, WORD_Y + 50, ax(0) + 68, WORD_Y + 50, 56)} t={1} color={ANIM.accent} width={1.5} />
            <Arrow d={arc(ax(2) + 30, WORD_Y + 50, ax(1) + 68, WORD_Y + 50, 24)} t={1} color={ANIM.accent} width={1.5} />
          </g>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '예전 방법인 RNN 은 단어를 앞에서부터 하나씩 읽습니다' },
          { from: 1 * BEAT, text: '읽은 내용은 기억 하나에 계속 덮어쓰는데요' },
          { from: 2 * BEAT, text: '그래서 문장이 길어지면 앞 단어는 점점 잊힙니다' },
          { from: 3 * BEAT, text: '게다가 하나씩 차례로 읽으니 오래 걸리지요' },
          { from: 4 * BEAT, text: '새 방법은 모든 단어가 서로 얼마나 관련 있는지 한 번에 계산합니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: attention, told without numbers ----------

// how related each word is to "집어", as the lesson's query·key·value example ranks them: "컵" most, then "빨간", itself least
const RELATED = [0.5, 1, 0.25]
const ATTN_BEATS = 8

function Attention({ f }: { f: number }) {
  const colX = [60, 190, 320]
  const rowY = 92
  const ask = beat(f, 1, 40)
  const bars = beat(f, 2, 50)
  const take = beat(f, 3, 60)
  const mixed = beat(f, 4, 40)
  const everyone = beat(f, 6, 50)
  const cx = (i: number) => colX[i] + 44
  const NEW = { x: 110, y: 236, w: 250, h: 46 }
  const parts = [
    { i: 2, color: ANIM.text, label: '집어' },
    { i: 1, color: ANIM.accent, label: '컵' },
    { i: 0, color: ANIM.object, label: '빨간' },
  ]
  const total = RELATED.reduce((a, b) => a + b, 0)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {WORDS.map((w, i) => (
          <Chip key={w} x={colX[i]} y={rowY} label={w} lit={i === 2 ? 0.6 : everyone} />
        ))}
        {/* beat 1: "집어" asks the others */}
        <g opacity={ask * (1 - bars)}>
          <Arrow d={arc(cx(2) - 44, rowY + 10, cx(1) + 44, rowY + 10, -30)} t={ask} color={ANIM.accent} width={1.5} />
          <Arrow d={arc(cx(2) - 44, rowY + 36, cx(0) + 44, rowY + 36, 40)} t={ask} color={ANIM.accent} width={1.5} />
          <text x={cx(1)} y={rowY - 18} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            나와 관련 있어?
          </text>
        </g>
        {/* beat 2: a bar per word, how related it is */}
        <g opacity={bars}>
          {WORDS.map((w, i) => (
            <g key={w}>
              <rect x={colX[i]} y={rowY + 60} width={88} height={10} rx={4} fill={ANIM.border} />
              <rect x={colX[i]} y={rowY + 60} width={88 * RELATED[i] * bars} height={10} rx={4} fill={i === 1 ? ANIM.accent : ANIM.muted} />
            </g>
          ))}
          <text x={60} y={rowY + 92} fill={ANIM.muted} fontSize={13}>
            막대 = "집어" 와 얼마나 관련 있나
          </text>
        </g>
        {/* beat 3: take from each, thick where related */}
        <g opacity={take}>
          {WORDS.map((w, i) => (
            <Arrow key={w} d={line(cx(i), rowY + 78, NEW.x + 40 + i * 85, NEW.y - 4)} t={take} color={i === 1 ? ANIM.accent : ANIM.muted} width={1 + RELATED[i] * 5} />
          ))}
        </g>
        {/* beat 4: the new "집어", made of the three in those shares */}
        <g opacity={take}>
          <rect x={NEW.x} y={NEW.y} width={NEW.w} height={NEW.h} rx={10} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={1.5} />
          {(() => {
            let acc = 0
            return parts.map((p) => {
              const share = RELATED[p.i] / total
              const x = NEW.x + 8 + acc * (NEW.w - 16) * mixed
              acc += share
              const w = share * (NEW.w - 16) * mixed
              return (
                <g key={p.label}>
                  <rect x={x} y={NEW.y + 8} width={Math.max(0, w - 3)} height={NEW.h - 16} rx={5} fill={p.color} opacity={0.85} />
                  <text x={x + w / 2} y={NEW.y + NEW.h / 2 + 5} textAnchor="middle" fill={ANIM.bg} fontSize={14} fontWeight={600} opacity={w > 30 ? 1 : 0}>
                    {p.label}
                  </text>
                </g>
              )
            })
          })()}
          <text x={NEW.x + NEW.w / 2} y={NEW.y + NEW.h + 22} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            뜻이 또렷해진 "집어"
          </text>
        </g>
        {/* beat 6: every word does this at once */}
        <g opacity={everyone * 0.8}>
          <Arrow d={arc(cx(0) + 40, rowY - 6, cx(1) - 40, rowY - 6, -22)} t={everyone} color={ANIM.accent} width={1.5} />
          <Arrow d={arc(cx(1) + 40, rowY - 6, cx(2) - 40, rowY - 6, -22)} t={everyone} color={ANIM.accent} width={1.5} />
          <Arrow d={arc(cx(0) + 30, rowY - 12, cx(2) - 30, rowY - 12, -50)} t={everyone} color={ANIM.accent} width={1.5} />
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '"집어" 에 다른 단어의 정보를 반영하는 방법을 봅시다' },
          { from: 1 * BEAT, text: '"집어" 와 각 단어가 얼마나 관련 있는지 계산합니다' },
          { from: 2 * BEAT, text: '답은 관련도라는 숫자 하나입니다. 관련이 클수록 막대가 길지요' },
          { from: 3 * BEAT, text: '관련이 큰 단어에서는 많이, 작은 단어에서는 조금 가져옵니다' },
          { from: 4 * BEAT, text: '가져온 것을 자기 정보에 섞습니다' },
          { from: 4 * BEAT + 60, text: '이제 "집어" 는 "컵을 집어" 라는 뜻을 품습니다' },
          { from: 5 * BEAT, text: '이 계산을 attention 이라고 부릅니다' },
          { from: 6 * BEAT, text: '모든 단어가 같은 일을 동시에 합니다' },
          { from: 7 * BEAT, text: 'RNN 처럼 차례를 기다리지 않습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: stacking into blocks ----------

const STACK_BEATS = 6

function Stack({ f }: { f: number }) {
  const second = beat(f, 1, 50)
  const stack = beat(f, 2, 50)
  const parts = beat(f, 3, 40)
  const name = beat(f, 4)
  const x0 = 60
  const y0 = 92
  // after one round "집어" holds "컵"; "컵" holds "빨간"; after two, "집어" holds both
  const after = (round: number) => (round === 1 ? ['빨간', '컵 + 빨간', '집어 + 컵'] : ['빨간', '컵 + 빨간', '집어 + 컵 + 빨간'])
  const PART_NAMES = ['단어 순서 표시', '여러 관계 동시에', '앞 정보 보존', '크기 맞춤']
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={1 - stack}>
          <text x={x0} y={y0 - 14} fill={ANIM.muted} fontSize={13}>
            한 번 계산한 뒤
          </text>
          {after(1).map((w, i) => (
            <Chip key={i} x={x0 + i * 140} y={y0} w={130} label={w} size={16} lit={i === 2 ? 0.6 : 0} />
          ))}
          <g opacity={second}>
            <Arrow d={line(x0 + 215, y0 + 50, x0 + 215, y0 + 86)} t={second} color={ANIM.accent} width={1.5} />
            <text x={x0 + 230} y={y0 + 74} fill={ANIM.muted} fontSize={13}>
              한 번 더
            </text>
            {after(2).map((w, i) => (
              <Chip key={i} x={x0 + i * 140} y={y0 + 90} w={130} label={w} size={16} lit={i === 2 ? second : 0} />
            ))}
          </g>
        </g>
        <g opacity={stack}>
          {[0, 1, 2].map((k) => (
            <g key={k} opacity={fade(f, 2 * BEAT + k * 14, 2 * BEAT + 30 + k * 14)}>
              <rect x={300} y={230 - k * 62} width={200} height={50} rx={10} fill={ANIM.card} stroke={k === 0 ? ANIM.accent : ANIM.border} strokeWidth={1.5} />
              <text x={400} y={230 - k * 62 + 31} textAnchor="middle" fill={ANIM.text} fontSize={16} fontWeight={500}>
                {k === 0 ? 'attention 한 번' : '같은 계산'}
              </text>
              {k > 0 && <Arrow d={line(400, 230 - (k - 1) * 62 - 4, 400, 230 - k * 62 + 54)} t={1} color={ANIM.muted} width={1.5} head={false} />}
            </g>
          ))}
          <text x={400} y={300} textAnchor="middle" fill={ANIM.muted} fontSize={14} opacity={name}>
            block 을 쌓은 것 = Transformer
          </text>
          <g opacity={parts}>
            {PART_NAMES.map((p, i) => (
              <text key={p} x={530} y={120 + i * 26} fill={ANIM.muted} fontSize={13}>
                + {p}
              </text>
            ))}
            <text x={530} y={94} fill={ANIM.accent} fontSize={13}>
              block 안의 부품
            </text>
          </g>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '한 번으로는 "집어" 가 "컵" 까지만 압니다' },
          { from: 0 * BEAT + 60, text: '"빨간 컵" 인지는 아직 모르지요' },
          { from: 1 * BEAT, text: '"컵" 은 같은 시간에 "빨간" 을 가져왔습니다' },
          { from: 1 * BEAT + 60, text: '한 번 더 하면 "집어" 에 "빨간" 까지 들어옵니다' },
          { from: 2 * BEAT, text: '그래서 같은 계산을 여러 번 겹쳐 쌓습니다' },
          { from: 3 * BEAT, text: '한 번 계산하는 묶음이 Transformer block 입니다' },
          { from: 3 * BEAT + 60, text: '안에 작은 부품이 몇 개 더 있습니다' },
          { from: 4 * BEAT, text: 'block 을 쌓은 것이 Transformer 입니다' },
          { from: 5 * BEAT, text: 'ChatGPT 도 이 구조입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: ACT ----------

const ACT_BEATS = 6

function Act({ f }: { f: number }) {
  const tokensIn = beat(f, 0, 40)
  const encIn = beat(f, 1, 40)
  const queryIn = beat(f, 2, 40)
  const crossIn = beat(f, 3, 40)
  const outIn = beat(f, 4, 40)
  const smallGrid = { x: 60, y: 90, cols: 6, rows: 4, cell: 16 }
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={tokensIn}>
          {Array.from({ length: smallGrid.rows }, (_, r) =>
            Array.from({ length: smallGrid.cols }, (_, c) => (
              <rect key={`${r}${c}`} x={smallGrid.x + c * smallGrid.cell} y={smallGrid.y + r * smallGrid.cell} width={smallGrid.cell - 2} height={smallGrid.cell - 2} rx={2} fill={r === 1 && c === 4 ? ANIM.object : ANIM.card} stroke={ANIM.border} />
            )),
          )}
          <text x={60} y={78} fill={ANIM.muted} fontSize={13}>
            카메라 사진 조각
          </text>
          <Chip x={60} y={170} w={96} h={32} label="지금 관절 각도" size={12} />
        </g>
        <Arrow d={line(170, 150, 236, 150)} t={encIn} color={ANIM.muted} width={1.5} />
        <g opacity={encIn}>
          {[3, 2, 1, 0].map((k) => (
            <rect key={k} x={240 + k * 6} y={96 - k * 6} width={150} height={120} rx={10} fill={ANIM.card} stroke={ANIM.border} />
          ))}
          <text x={315} y={152} textAnchor="middle" fill={ANIM.text} fontSize={16} fontWeight={500}>
            block 여러 층
          </text>
          <text x={315} y={174} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            조각끼리 정보를 주고받음
          </text>
        </g>
        <g opacity={queryIn}>
          <rect x={470} y={96} width={150} height={120} rx={10} fill={ANIM.card} stroke={ANIM.border} />
          <text x={545} y={140} textAnchor="middle" fill={ANIM.text} fontSize={15} fontWeight={500}>
            질문 100 개
          </text>
          <text x={545} y={162} textAnchor="middle" fill={ANIM.muted} fontSize={12}>
            "첫 번째 동작은?"
          </text>
          <text x={545} y={180} textAnchor="middle" fill={ANIM.muted} fontSize={12}>
            "두 번째 동작은?" …
          </text>
        </g>
        <Arrow d={line(394, 150, 466, 150)} t={crossIn} color={ANIM.accent} />
        <text x={430} y={138} textAnchor="middle" fill={ANIM.accent} fontSize={12} opacity={crossIn}>
          답을 가져옴
        </text>
        <g opacity={outIn}>
          <Arrow d={line(624, 150, 660, 150)} t={outIn} color={ANIM.muted} width={1.5} />
          {Array.from({ length: 8 }, (_, i) => (
            <rect key={i} x={668} y={100 + i * 13} width={80} height={9} rx={3} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={1} />
          ))}
          <text x={708} y={226} textAnchor="middle" fill={ANIM.text} fontSize={13}>
            앞으로 100 걸음
          </text>
          <text x={708} y={244} textAnchor="middle" fill={ANIM.muted} fontSize={12}>
            관절 목표값
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇 ACT 도 같은 구조입니다' },
          { from: 0 * BEAT + 60, text: '입력은 카메라 사진 조각과 지금 관절 각도입니다' },
          { from: 1 * BEAT, text: 'block 을 지나며 조각마다 다른 조각의 정보를 반영합니다' },
          { from: 1 * BEAT + 60, text: '집게 조각은 큐브 조각의 정보를 반영합니다' },
          { from: 2 * BEAT, text: '그다음 "첫 번째 동작은?" 같은 질문 100 개를 넣습니다' },
          { from: 3 * BEAT, text: '질문마다 사진 조각에서 답을 가져옵니다. 방법은 attention 그대로입니다' },
          { from: 4 * BEAT, text: '답이 앞으로 100 걸음의 관절 목표값입니다' },
          { from: 5 * BEAT, text: '로봇은 이것을 따라 팔을 움직입니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '입력', beats: PIECES_BEATS, Scene: Pieces },
  { title: '예전 방법', beats: RNN_BEATS, Scene: Rnn },
  { title: 'attention', beats: ATTN_BEATS, Scene: Attention },
  { title: 'block 적층', beats: STACK_BEATS, Scene: Stack },
  { title: '로봇 ACT', beats: ACT_BEATS, Scene: Act },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function TransformerIntro() {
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
  component: TransformerIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
