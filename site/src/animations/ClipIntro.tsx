import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole CLIP lesson told without a single number or formula: a fixed list of names cannot pick "a blue mug" → photos
// on the internet come with sentences, so photo–sentence pairs are free → both are turned into points on one shared map,
// pairs pulled together and non-pairs pushed apart → asking with any sentence means finding the nearest point → what the
// map does not hold (count, order, near-identical kinds) → the robot looks up "blue mug" among the objects it saw. The
// loss, the temperature and the numbers live in the lesson text. One beat is one caption; nothing moves that the caption
// does not talk about. The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)
const mix = (a: number, b: number, t: number) => a + (b - a) * t

// a point on a map: a photo is a round blue dot, a sentence is a square red one
function Dot({ x, y, kind, label, below = false, opacity = 1, lit = 0, size = 12 }: { x: number; y: number; kind: 'photo' | 'text'; label: string; below?: boolean; opacity?: number; lit?: number; size?: number }) {
  const color = kind === 'photo' ? ANIM.accent : ANIM.object
  return (
    <g opacity={opacity}>
      {lit > 0 && <circle cx={x} cy={y} r={14 + lit * 4} fill="none" stroke={color} strokeWidth={1.5} opacity={0.6} />}
      {kind === 'photo' ? <circle cx={x} cy={y} r={8} fill={color} /> : <rect x={x - 7} y={y - 7} width={14} height={14} rx={2} fill={color} />}
      <text x={x} y={below ? y + 24 : y - 14} textAnchor="middle" fill={ANIM.text} fontSize={size}>
        {label}
      </text>
    </g>
  )
}

function Legend({ opacity }: { opacity: number }) {
  return (
    <g opacity={opacity}>
      <circle cx={620} cy={29} r={6} fill={ANIM.accent} />
      <text x={632} y={34} fill={ANIM.muted} fontSize={14}>
        사진
      </text>
      <rect x={686} y={23} width={12} height={12} rx={2} fill={ANIM.object} />
      <text x={704} y={34} fill={ANIM.muted} fontSize={14}>
        글
      </text>
    </g>
  )
}

function MapFrame({ x, y, w, h, opacity }: { x: number; y: number; w: number; h: number; opacity: number }) {
  return <rect x={x} y={y} width={w} height={h} rx={12} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} opacity={opacity} />
}

// ---------- chapter 1: a fixed list of names ----------

const LIST = ['컵', '접시', '의자', '책']
const LIST_X = 570
const LIST_Y = (i: number) => 70 + i * 48
const NEW_Y = 262
const PHOTO = { x: 70, y: 130, w: 150, h: 120 }
const SENT = { x: 70, y: 62, w: 150, h: 42 }
const SENT_END = { x: 560, y: 139 } // where the sentence sits when it is compared with the photo directly
const LIST_BEATS = 5

function Mug({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <rect x={x + 42} y={y + 34} width={58} height={56} rx={8} fill={ANIM.accent} />
      <path d={`M ${x + 100} ${y + 46} q 22 0 22 20 q 0 20 -22 20`} fill="none" stroke={ANIM.accent} strokeWidth={8} strokeLinecap="round" />
    </g>
  )
}

function Names({ f }: { f: number }) {
  const said = beat(f, 0, 30)
  const list = beat(f, 1, 40)
  const photo = beat(f, 2, 30)
  const tryIt = fade(f, 2 * BEAT + 30, 2 * BEAT + 80)
  const added = beat(f, 3, 40)
  const again = fade(f, 3 * BEAT + 50, 3 * BEAT + 100)
  const direct = fade(f, 4 * BEAT, 4 * BEAT + 60)
  const listOut = 1 - direct
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Chip x={mix(SENT.x, SENT_END.x, direct)} y={mix(SENT.y, SENT_END.y, direct)} w={SENT.w} h={SENT.h} label="파란 머그컵을 집어" size={15} opacity={said} lit={direct} />
        <g opacity={list * listOut}>
          {LIST.map((name, i) => (
            <Chip key={name} x={LIST_X} y={LIST_Y(i)} w={130} h={38} label={name} size={17} lit={i === 0 ? tryIt : 0} />
          ))}
          <text x={LIST_X + 65} y={56} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            정해진 이름표
          </text>
        </g>
        <g opacity={photo}>
          <rect x={PHOTO.x} y={PHOTO.y} width={PHOTO.w} height={PHOTO.h} rx={10} fill={ANIM.card} stroke={direct > 0 ? ANIM.accent : ANIM.border} strokeWidth={1.5} />
          <Mug x={PHOTO.x + 4} y={PHOTO.y + 4} />
          <text x={PHOTO.x + PHOTO.w / 2} y={PHOTO.y + PHOTO.h + 24} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            카메라 사진
          </text>
        </g>
        <g opacity={listOut}>
          <Arrow d={line(PHOTO.x + PHOTO.w + 6, PHOTO.y + 50, LIST_X - 8, LIST_Y(0) + 19)} t={tryIt} color={ANIM.accent} />
          <text x={400} y={PHOTO.y + 108} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={tryIt * (1 - added)}>
            그냥 "컵" 까지만 압니다
          </text>
          {/* beat 3: a new name needs its own photos and its own round of teaching */}
          <g opacity={added}>
            <rect x={LIST_X} y={NEW_Y} width={130} height={38} rx={10} fill="none" stroke={ANIM.object} strokeWidth={1.5} strokeDasharray="5 4" />
            <text x={LIST_X + 65} y={NEW_Y + 24} textAnchor="middle" fill={ANIM.object} fontSize={15} fontWeight={500}>
              파란 머그컵
            </text>
          </g>
          <Arrow d={arc(LIST_X - 8, NEW_Y + 19, PHOTO.x + PHOTO.w - 20, PHOTO.y + PHOTO.h + 6, 36)} t={again} color={ANIM.object} width={1.5} />
          <text x={380} y={246} textAnchor="middle" fill={ANIM.object} fontSize={13} opacity={again}>
            사진을 모아 다시 가르침
          </text>
        </g>
        <g opacity={fade(f, 4 * BEAT + 60, 4 * BEAT + 100)}>
          <Arrow d={line(PHOTO.x + PHOTO.w + 8, 152, SENT_END.x - 8, 152)} t={1} color={ANIM.accent} />
          <Arrow d={line(SENT_END.x - 8, 172, PHOTO.x + PHOTO.w + 8, 172)} t={1} color={ANIM.accent} />
          <text x={390} y={140} textAnchor="middle" fill={ANIM.accent} fontSize={15}>
            이름표 없이 직접 비교
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇에게 "파란 머그컵을 집어" 라고 말합니다' },
          { from: 1 * BEAT, text: '예전 방법은 정해진 이름표 목록에서 물체를 고릅니다' },
          { from: 2 * BEAT, text: '그런데 목록에는 "컵" 뿐이라 "파란 머그컵" 을 고를 수 없습니다' },
          { from: 3 * BEAT, text: '이름이 하나 늘 때마다 사진을 모아 다시 가르쳐야 합니다' },
          { from: 4 * BEAT, text: '사진과 글을 직접 비교할 수 있다면 목록이 필요 없습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: photos come with sentences ----------

const PAIR_PHOTOS = ['고양이 사진', '강아지 사진', '자동차 사진']
const PAIR_TEXTS = ['소파 위의 고양이', '공원을 달리는 개', '길가의 빨간 자동차']
const PAIR_Y = (row: number) => 66 + row * 70
const PHOTO_COL = { x: 120, w: 160 }
const TEXT_COL = { x: 510, w: 210 }
const SHUFFLE = [1, 2, 0] // while shuffled, sentence i sits on row SHUFFLE[i]
const PAIRS_BEATS = 5

function Pairs({ f }: { f: number }) {
  const intro = beat(f, 0, 30)
  const first = beat(f, 1)
  const many = beat(f, 2, 40)
  const shuffle = fade(f, 3 * BEAT + 10, 3 * BEAT + 60)
  const back = fade(f, 4 * BEAT + 10, 4 * BEAT + 60)
  const moved = shuffle * (1 - back)
  const linked = (1 - moved) * (0.45 + 0.55 * back)
  const rowOf = (i: number) => mix(i, SHUFFLE[i], moved)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {/* beat 2: many more pairs behind these */}
        <g opacity={many * (1 - shuffle)}>
          {[1, 2, 3].map((k) => (
            <g key={k}>
              <rect x={PHOTO_COL.x + k * 7} y={PAIR_Y(0) - k * 7} width={PHOTO_COL.w} height={PAIR_Y(2) - PAIR_Y(0) + 46} rx={10} fill="none" stroke={ANIM.border} />
              <rect x={TEXT_COL.x + k * 7} y={PAIR_Y(0) - k * 7} width={TEXT_COL.w} height={PAIR_Y(2) - PAIR_Y(0) + 46} rx={10} fill="none" stroke={ANIM.border} />
            </g>
          ))}
        </g>
        {PAIR_PHOTOS.map((p, i) => (
          <Chip key={p} x={PHOTO_COL.x} y={PAIR_Y(i)} w={PHOTO_COL.w} label={p} size={17} opacity={intro} lit={i === 0 ? first : 0} />
        ))}
        {PAIR_TEXTS.map((t, i) => (
          <Chip key={t} x={TEXT_COL.x} y={PAIR_Y(rowOf(i))} w={TEXT_COL.w} label={t} size={16} opacity={intro} lit={i === 0 ? first : 0} />
        ))}
        {PAIR_TEXTS.map((_, i) => (
          <g key={i} opacity={linked * intro}>
            <Arrow
              d={line(PHOTO_COL.x + PHOTO_COL.w + 8, PAIR_Y(i) + 23, TEXT_COL.x - 8, PAIR_Y(i) + 23)}
              t={1}
              color={i === 0 && first > 0 && back === 0 ? ANIM.accent : ANIM.muted}
              width={i === 0 && first > 0 && back === 0 ? 3 : 1.5}
              head={false}
            />
          </g>
        ))}
        <g opacity={moved}>
          {PAIR_PHOTOS.map((_, i) => (
            <text key={i} x={TEXT_COL.x - 36} y={PAIR_Y(i) + 31} textAnchor="middle" fill={ANIM.accent} fontSize={26}>
              ?
            </text>
          ))}
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '인터넷의 사진에는 대개 설명 글이 붙어 있습니다' },
          { from: 1 * BEAT, text: '고양이 사진에는 "소파 위의 고양이" 가 붙어 있지요' },
          { from: 2 * BEAT, text: '이런 사진과 글의 쌍이 아주 많이 모입니다' },
          { from: 3 * BEAT, text: '설명을 섞어 놓고, 어느 사진의 설명인지 짝을 고르게 합니다' },
          { from: 4 * BEAT, text: '사람이 이름표를 달지 않아도 사진과 글만 있으면 배울 수 있습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: one shared map ----------

const MAP = { x: 160, y: 56, w: 460, h: 236 }
// each point: where it starts (scattered) and where learning puts it (pairs together, the car far from the animals)
const PTS = [
  { id: 'catI', kind: 'photo', label: '고양이', a: [205, 225], b: [215, 108] },
  { id: 'catT', kind: 'text', label: '소파 위의 고양이', a: [520, 100], b: [245, 134] },
  { id: 'dogI', kind: 'photo', label: '강아지', a: [440, 215], b: [340, 98] },
  { id: 'dogT', kind: 'text', label: '공원을 달리는 개', a: [560, 245], b: [370, 126] },
  { id: 'carI', kind: 'photo', label: '자동차', a: [330, 100], b: [560, 222] },
  { id: 'carT', kind: 'text', label: '길가의 빨간 자동차', a: [290, 255], b: [530, 256] },
] as const
const SHARED_BEATS = 7

function SharedMap({ f }: { f: number }) {
  const chips = beat(f, 0, 30)
  const question = chips * (1 - beat(f, 1, 20))
  const map = beat(f, 1, 40)
  const arrows = fade(f, BEAT + 40, BEAT + 80)
  const chipsOut = 1 - beat(f, 2, 30)
  const scatter = beat(f, 2, 40)
  const converge = fade(f, 3 * BEAT + 10, 3 * BEAT + 90)
  const pairLinks = fade(f, 3 * BEAT + 90, 3 * BEAT + 115)
  const apart = beat(f, 4, 40)
  const near = beat(f, 5, 40)
  const score = beat(f, 6, 40)
  // from the third beat on the map widens so that it uses the whole screen
  const tx = (x: number) => mix(x, 100 + ((x - 160) * 600) / 460, scatter)
  const pos = (i: number) => {
    const p = PTS[i]
    return { x: tx(mix(p.a[0], p.b[0], converge)), y: mix(p.a[1], p.b[1], converge) }
  }
  const only = (i: number) => (i < 2 ? map : scatter)
  const c = (i: number) => pos(i)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Legend opacity={map} />
        <MapFrame x={tx(MAP.x)} y={MAP.y} w={tx(MAP.x + MAP.w) - tx(MAP.x)} h={MAP.h} opacity={map} />
        <g opacity={chipsOut}>
          <Chip x={20} y={130} w={124} h={46} label="고양이 사진" size={15} opacity={chips} />
          <Chip x={640} y={130} w={140} h={46} label="소파 위의 고양이" size={14} opacity={chips} />
          <text x={390} y={178} textAnchor="middle" fill={ANIM.accent} fontSize={44} opacity={question}>
            ?
          </text>
          <Arrow d={line(84, 180, 194, 226)} t={arrows} color={ANIM.accent} width={1.5} />
          <Arrow d={arc(634, 130, 530, 94, -34)} t={arrows} color={ANIM.accent} width={1.5} />
        </g>
        {/* beat 2: the pairs are far apart at first */}
        <g opacity={scatter * (1 - converge)}>
          {[0, 2, 4].map((i) => (
            <line key={i} x1={tx(PTS[i].a[0])} y1={PTS[i].a[1]} x2={tx(PTS[i + 1].a[0])} y2={PTS[i + 1].a[1]} stroke={ANIM.muted} strokeWidth={1} strokeDasharray="4 5" />
          ))}
        </g>
        {PTS.map((p, i) => (
          <Dot key={p.id} x={c(i).x} y={c(i).y} kind={p.kind} label={p.label} below={p.kind === 'text'} opacity={only(i)} lit={i === 0 ? score : 0} />
        ))}
        {/* beat 3: each pair pulled together */}
        <g opacity={pairLinks}>
          {[0, 2, 4].map((i) => (
            <Arrow key={i} d={line(c(i).x + 10, c(i).y + 8, c(i + 1).x - 10, c(i + 1).y - 8)} t={1} color={ANIM.accent} width={i === 0 ? 1 + score * 3 : 2} head={false} />
          ))}
        </g>
        {/* beat 4: sentences that are not the pair stay far */}
        <g opacity={apart * (1 - near)}>
          <line x1={c(0).x + 8} y1={c(0).y + 6} x2={c(5).x - 8} y2={c(5).y - 6} stroke={ANIM.muted} strokeWidth={1.2} strokeDasharray="5 5" />
          <text x={tx(300)} y={246} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            짝이 아니면 멀리
          </text>
        </g>
        {/* beat 5: similar meaning, close by */}
        <g opacity={near * (1 - score)}>
          <Arrow d={arc(c(1).x, c(1).y + 40, c(3).x, c(3).y + 40, 22)} t={near} color={ANIM.accent} width={1.5} />
          <text x={(c(1).x + c(3).x) / 2} y={(c(1).y + c(3).y) / 2 + 80} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            뜻이 비슷하면 가까이
          </text>
        </g>
        <text x={c(1).x} y={c(1).y + 62} textAnchor="middle" fill={ANIM.accent} fontSize={14} opacity={score}>
          가까울수록 잘 맞는 짝
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '그런데 사진과 글은 서로 다른 것이라 그대로는 비교할 수 없습니다' },
          { from: 1 * BEAT, text: '그래서 둘 다 같은 지도 위의 점으로 바꿉니다' },
          { from: 2 * BEAT, text: '처음에는 점이 아무 데나 찍힙니다. 짝끼리도 멀리 떨어져 있습니다' },
          { from: 3 * BEAT, text: '배우면서 짝인 사진과 글의 점을 가깝게 끌어당깁니다' },
          { from: 4 * BEAT, text: '짝이 아닌 것은 멀리 밀어냅니다. 고양이 사진과 자동차 설명처럼요' },
          { from: 5 * BEAT, text: '고양이와 개는 뜻이 비슷하니 자연스럽게 서로 가까이 놓입니다' },
          { from: 6 * BEAT, text: '두 점이 가까울수록 사진과 글이 잘 맞습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: ask with any sentence ----------

const ASK = { x: 120, y: 56, w: 560, h: 236 }
const ASK_PHOTO = { x: 190, y: 190 }
// nearest first; the line gets thinner with distance
const ASK_TEXTS = [
  { label: '고양이 사진', x: 330, y: 150, width: 5 },
  { label: '개 사진', x: 420, y: 92, width: 3 },
  { label: '새 사진', x: 500, y: 240, width: 2.2 },
  { label: '자동차 사진', x: 650, y: 190, width: 1.2 },
]
const ASK_BEATS = 5

function Ask({ f }: { f: number }) {
  const photo = beat(f, 0, 40)
  const texts = beat(f, 1, 40)
  const lines = beat(f, 2, 50)
  const pick = beat(f, 3, 40)
  const extra = beat(f, 4, 40)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Legend opacity={1} />
        <MapFrame {...ASK} opacity={1} />
        {ASK_TEXTS.map((t, i) => (
          <g key={t.label}>
            <g opacity={lines * (i === 0 ? 1 : 1 - 0.65 * pick)}>
              <line x1={ASK_PHOTO.x + 8} y1={ASK_PHOTO.y} x2={t.x - 8} y2={t.y} stroke={i === 0 && pick > 0 ? ANIM.accent : ANIM.muted} strokeWidth={t.width} strokeLinecap="round" />
            </g>
            <Dot x={t.x} y={t.y} kind="text" label={t.label} below opacity={texts} size={13} lit={i === 0 ? pick : 0} />
          </g>
        ))}
        <Dot x={ASK_PHOTO.x} y={ASK_PHOTO.y} kind="photo" label="처음 보는 사진" below opacity={photo} size={13} />
        <g opacity={extra}>
          <Dot x={570} y={96} kind="text" label="머그컵 사진" below size={13} />
        </g>
        <text x={300} y={272} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={lines * (1 - pick)}>
          선이 굵을수록 가까움
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '배우고 나서, 처음 보는 고양이 사진을 지도에 놓아 봅시다' },
          { from: 1 * BEAT, text: '물어볼 말은 아무 문장이나 됩니다. 문장도 지도 위의 점이 됩니다' },
          { from: 2 * BEAT, text: '사진 점에서 문장 점까지의 거리를 봅니다' },
          { from: 3 * BEAT, text: '가장 가까운 문장은 "고양이 사진" 입니다. 답은 고양이입니다' },
          { from: 4 * BEAT, text: '찾는 말이 늘어도 문장 점 하나만 더 놓으면 됩니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: what the map does not hold ----------

const CELL_W = 232
const CELL_X = (i: number) => 28 + i * (CELL_W + 20)
const WEAK = [
  { head: '개수', photo: '고양이 두 마리', texts: ['두 마리', '세 마리'] },
  { head: '순서', photo: '말이 풀을 먹는 사진', texts: ['말이 풀을 먹는다', '풀이 말을 먹는다'] },
  { head: '세밀한 구분', photo: '참새 사진', texts: ['참새', '박새'] },
]
const WEAK_BEATS = 4

function Weak({ f }: { f: number }) {
  const intro = beat(f, 0, 30)
  const show = (i: number) => beat(f, i + 1, 40)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {WEAK.map((cell, i) => {
          const x = CELL_X(i)
          const o = show(i)
          return (
            <g key={cell.head}>
              <rect x={x} y={58} width={CELL_W} height={236} rx={12} fill="none" stroke={ANIM.border} strokeWidth={1.5} opacity={intro} />
              <g opacity={o}>
              <text x={x + CELL_W / 2} y={84} textAnchor="middle" fill={ANIM.accent} fontSize={15} fontWeight={600}>
                {cell.head}
              </text>
              <Chip x={x + 16} y={98} w={CELL_W - 32} h={40} label={cell.photo} size={14} />
              <Arrow d={line(x + CELL_W / 2, 142, x + CELL_W / 2, 160)} t={o} color={ANIM.muted} width={1.5} />
              {cell.texts.map((t, k) => (
                <g key={t}>
                  <Chip x={x + 16} y={164 + k * 62} w={CELL_W - 32} h={34} label={t} size={14} />
                  <rect x={x + 24} y={206 + k * 62 - 4} width={CELL_W - 48} height={7} rx={3} fill={ANIM.border} />
                  <rect x={x + 24} y={206 + k * 62 - 4} width={(CELL_W - 48) * 0.8 * o} height={7} rx={3} fill={ANIM.object} />
                </g>
              ))}
              </g>
            </g>
          )
        })}
        <text x={400} y={46} textAnchor="middle" fill={ANIM.muted} fontSize={14} opacity={intro}>
          막대 = 사진과 얼마나 잘 맞나
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '약한 점도 있습니다' },
          { from: 0 * BEAT + 60, text: '글에 잘 적히지 않는 것은 지도에 잘 담기지 않습니다' },
          { from: 1 * BEAT, text: '고양이 두 마리와 세 마리는 거의 같은 점수가 나옵니다' },
          { from: 2 * BEAT, text: '순서만 다른 두 문장도 같은 점수가 나옵니다' },
          { from: 3 * BEAT, text: '참새와 박새처럼 겉모습이 닮은 새는 구별이 어렵습니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 6: the robot looks up "blue mug" ----------

const ROOM = { x: 120, y: 56, w: 560, h: 236 }
const OBJECTS = [
  { label: '파란 머그컵', x: 260, y: 185 },
  { label: '빨간 컵', x: 175, y: 125 },
  { label: '접시', x: 480, y: 230 },
  { label: '책', x: 620, y: 100 },
]
const QUERY = { x: 330, y: 120 }
const ROBOT = { x: 140, y: 172, w: 84, h: 40 }
const ROBOT_BEATS = 6

function RobotPick({ f }: { f: number }) {
  const objs = beat(f, 0, 50)
  const query = beat(f, 1, 40)
  const lines = beat(f, 2, 50)
  const go = fade(f, 3 * BEAT + 10, 3 * BEAT + 50)
  const swap = beat(f, 4, 40)
  const name = beat(f, 5, 40)
  const NEW = { x: 225, y: 92 }
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Legend opacity={1} />
        <MapFrame {...ROOM} opacity={1} />
        {OBJECTS.map((o, i) => (
          <g key={o.label}>
            <line x1={QUERY.x} y1={QUERY.y + 6} x2={o.x} y2={o.y - 8} stroke={i === 0 ? ANIM.accent : ANIM.muted} strokeWidth={i === 0 ? 4 : 1} opacity={lines * (i === 0 ? 1 : 0.5) * (1 - swap)} />
            <Dot x={o.x} y={o.y} kind="photo" label={o.label} below={i !== 3} opacity={objs} size={13} lit={i === 0 ? go * (1 - swap) : 0} />
          </g>
        ))}
        <Dot x={QUERY.x} y={QUERY.y} kind="text" label="파란 머그컵을 집어" opacity={query * (1 - swap)} size={13} />
        {/* beat 4: another request is just another sentence point */}
        <g opacity={swap}>
          <line x1={NEW.x} y1={NEW.y + 6} x2={OBJECTS[1].x + 6} y2={OBJECTS[1].y - 8} stroke={ANIM.accent} strokeWidth={4} />
          <Dot x={NEW.x} y={NEW.y} kind="text" label="빨간 컵을 집어" size={13} />
        </g>
        <g opacity={go * (1 - swap)}>
          <Chip x={ROBOT.x} y={ROBOT.y} w={ROBOT.w} h={ROBOT.h} label="로봇 팔" size={14} lit={go} />
          <Arrow d={line(ROBOT.x + ROBOT.w + 4, ROBOT.y + 21, OBJECTS[0].x - 14, OBJECTS[0].y)} t={go} color={ANIM.accent} />
        </g>
        <text x={620} y={268} textAnchor="middle" fill={ANIM.accent} fontSize={34} fontWeight={600} opacity={name}>
          CLIP
        </text>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '다시 책상 정리 로봇입니다. 방에서 본 물체를 지도에 점으로 놓아 둡니다' },
          { from: 1 * BEAT, text: '"파란 머그컵을 집어" 라는 말도 지도 위의 점이 됩니다' },
          { from: 2 * BEAT, text: '가장 가까운 물체가 로봇이 찾던 물체입니다' },
          { from: 3 * BEAT, text: '로봇은 그 자리로 가서 컵을 집습니다' },
          { from: 4 * BEAT, text: '찾을 물체가 바뀌어도 새 문장 점 하나만 놓으면 됩니다' },
          { from: 5 * BEAT, text: '사진과 글을 같은 지도에 놓도록 배운 모델을 CLIP 이라고 부릅니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '이름표의 한계', beats: LIST_BEATS, Scene: Names },
  { title: '사진과 글의 짝', beats: PAIRS_BEATS, Scene: Pairs },
  { title: '공통 지도', beats: SHARED_BEATS, Scene: SharedMap },
  { title: '문장 질의', beats: ASK_BEATS, Scene: Ask },
  { title: '약한 점', beats: WEAK_BEATS, Scene: Weak },
  { title: '로봇 적용', beats: ROBOT_BEATS, Scene: RobotPick },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function ClipIntro() {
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
  component: ClipIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
