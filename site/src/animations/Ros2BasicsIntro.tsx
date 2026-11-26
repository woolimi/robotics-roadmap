import type { ReactElement } from 'react'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { arc, Arrow, Captions, ChapterHead, Chip, fade, line, within } from './lib'
import { ANIM } from './palette'
import type { AnimationSpec } from './types'

// The whole ROS 2 Basics lesson told without a single number: a small robot sees a red cup and drives to it →
// why the work is split into programs of different speeds (node, topic) → the three ways programs talk (topic, service,
// action) → the delivery promises that make a photo stream work (QoS) → why one worker per program breaks a fast control
// loop (executor, timer, ros2_control) → the same cup described from the camera, the body, the start point and the map
// (tf2). The arithmetic lives in the lesson. One beat is one caption; nothing moves that the caption does not talk about.
// The captions use the lessons' voice: polite 합니다체.

const W = 800
const H = 420
const BEAT = 120 // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) => fade(f, i * BEAT, i * BEAT + len)

/** a small photo travelling left to right, looping; `k` offsets the photos along the lane */
const photoX = (f: number, k: number, x0: number, x1: number, spacing = 80, speed = 3) => x0 + ((f * speed + k * spacing) % (x1 - x0))

function Photo({ x, y, color = ANIM.accent, opacity = 1 }: { x: number; y: number; color?: string; opacity?: number }) {
  return <rect x={x} y={y} width={28} height={20} rx={3} fill={ANIM.card} stroke={color} strokeWidth={1.5} opacity={opacity} />
}

// ---------- chapter 1: splitting the work ----------

const SPLIT = { y: 110, w: 160, h: 60 }
const SPLIT_X = [60, 320, 580]
const SPLIT_NAMES = ['카메라', '판단', '바퀴']
const TICK_GAP = [24, 40, 8] // denser ticks = a faster rhythm
const RATE_LABEL = ['꾸준히', '천천히', '아주 빠르게']
const SPLIT_BEATS = 7

function Split({ f }: { f: number }) {
  const intro = 1 - beat(f, 1, 20)
  const three = beat(f, 1, 30)
  const rhythm = beat(f, 2, 40)
  const single = beat(f, 3, 30) * (1 - beat(f, 4, 20))
  const crash = beat(f, 4, 30) * (1 - beat(f, 5, 20))
  const names = beat(f, 5, 40)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {/* beat 0: the robot and the cup */}
        <g opacity={fade(f, 0, 20) * intro}>
          <Chip x={200} y={130} w={110} h={56} label="로봇" />
          <Arrow d={line(318, 158, 470, 158)} t={fade(f, 30, 80)} color={ANIM.accent} />
          <rect x={486} y={142} width={34} height={34} rx={4} fill={ANIM.object} />
          <text x={503} y={200} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            빨간 컵
          </text>
        </g>
        {/* beat 1: three programs */}
        <g opacity={three}>
          {SPLIT_NAMES.map((n, i) => (
            <Chip
              key={n}
              x={SPLIT_X[i]}
              y={SPLIT.y}
              w={SPLIT.w}
              h={SPLIT.h}
              label={n}
              size={20}
              opacity={i === 1 && crash > 0 ? 1 - crash * 0.65 : i === 2 ? 1 - single * 0.6 : 1}
              lit={i === 1 ? single * 0.6 : 0}
            />
          ))}
          <Arrow d={line(SPLIT_X[0] + SPLIT.w + 6, SPLIT.y + 30, SPLIT_X[1] - 6, SPLIT.y + 30)} t={three} color={ANIM.muted} width={2} />
          <Arrow d={line(SPLIT_X[1] + SPLIT.w + 6, SPLIT.y + 30, SPLIT_X[2] - 6, SPLIT.y + 30)} t={three} color={ANIM.muted} width={2} />
        </g>
        {/* beat 2: each runs at its own rhythm */}
        <g opacity={rhythm * three}>
          {SPLIT_X.map((x, i) => (
            <g key={x}>
              {Array.from({ length: Math.floor(SPLIT.w / TICK_GAP[i]) + 1 }, (_, k) => (
                <rect key={k} x={x + k * TICK_GAP[i]} y={196} width={2.5} height={14} rx={1} fill={i === 2 ? ANIM.accent : ANIM.muted} />
              ))}
              <text x={x + SPLIT.w / 2} y={236} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
                {RATE_LABEL[i]}
              </text>
            </g>
          ))}
        </g>
        {/* beat 3: one single program makes the wheels wait */}
        <g opacity={single}>
          <rect x={44} y={92} width={712} height={184} rx={14} fill="none" stroke={ANIM.muted} strokeWidth={1.5} strokeDasharray="6 6" />
          <text x={60} y={86} fill={ANIM.muted} fontSize={14}>
            프로그램 하나
          </text>
          <text x={SPLIT_X[2] + SPLIT.w / 2} y={262} textAnchor="middle" fill={ANIM.object} fontSize={14}>
            기다리는 중
          </text>
        </g>
        {/* beat 4: split programs: one crashes, the rest go on */}
        <g opacity={crash}>
          <Arrow d={line(SPLIT_X[1] + 20, SPLIT.y + 8, SPLIT_X[1] + SPLIT.w - 20, SPLIT.y + SPLIT.h - 8)} t={crash} color={ANIM.object} width={3} head={false} />
          <Arrow d={line(SPLIT_X[1] + SPLIT.w - 20, SPLIT.y + 8, SPLIT_X[1] + 20, SPLIT.y + SPLIT.h - 8)} t={crash} color={ANIM.object} width={3} head={false} />
          <text x={SPLIT_X[1] + SPLIT.w / 2} y={262} textAnchor="middle" fill={ANIM.object} fontSize={14}>
            꺼짐
          </text>
          <text x={SPLIT_X[0] + SPLIT.w / 2} y={262} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            계속 일함
          </text>
          <text x={SPLIT_X[2] + SPLIT.w / 2} y={262} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            계속 일함
          </text>
        </g>
        {/* beat 5: names */}
        <g opacity={names}>
          {SPLIT_X.map((x) => (
            <text key={x} x={x + SPLIT.w / 2} y={SPLIT.y - 14} textAnchor="middle" fill={ANIM.accent} fontSize={16} fontWeight={600}>
              node
            </text>
          ))}
          <text x={(SPLIT_X[0] + SPLIT.w + SPLIT_X[1]) / 2} y={SPLIT.y + 18} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            topic
          </text>
          <text x={(SPLIT_X[1] + SPLIT.w + SPLIT_X[2]) / 2} y={SPLIT.y + 18} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            topic
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '로봇이 빨간 컵을 보고 다가가려 합니다' },
          { from: 1 * BEAT, text: '이 일을 카메라, 판단, 바퀴 세 프로그램이 나눠 맡습니다' },
          { from: 2 * BEAT, text: '셋은 일하는 주기가 제각각이고, 바퀴가 가장 자주 일합니다' },
          { from: 3 * BEAT, text: '프로그램이 하나뿐이면 판단이 오래 걸릴 때 바퀴도 함께 멈춥니다' },
          { from: 4 * BEAT, text: '따로 나눠 두면 판단이 꺼져도 카메라와 바퀴는 계속 일합니다' },
          { from: 5 * BEAT, text: '이렇게 나눈 프로그램 하나를 node 라고 부릅니다' },
          { from: 6 * BEAT, text: '프로그램 사이의 통로는 topic 입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 2: three ways to talk ----------

const LEFT = { x: 60, y: 100, w: 150, h: 60 }
const RIGHT = { x: 590, y: 100, w: 150, h: 60 }
const LANE_Y = 130
const TALK_BEATS = 9

function Talk({ f }: { f: number }) {
  const streamOn = beat(f, 0, 20) * (1 - beat(f, 2, 20))
  const recorder = beat(f, 1, 40) * (1 - beat(f, 2, 20))
  const ask = beat(f, 2, 20) * (1 - beat(f, 3, 10))
  const reply = fade(f, 2 * BEAT + 60, 2 * BEAT + 100) * (1 - beat(f, 3, 10))
  const goal = beat(f, 3, 40) * (1 - beat(f, 6, 20))
  const progress = fade(f, 4 * BEAT, 4 * BEAT + 100)
  const feedback = beat(f, 4, 30) * (1 - beat(f, 6, 20))
  const cancel = fade(f, 5 * BEAT + 10, 5 * BEAT + 60) * (1 - beat(f, 6, 20))
  const names = beat(f, 6, 40)
  const pair = 1 - names
  const cols = [
    { x: 140, term: 'topic', body: '계속 흐르는 값' },
    { x: 400, term: 'service', body: '질문과 응답' },
    { x: 660, term: 'action', body: '오래 걸리는 일' },
  ]
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={pair * fade(f, 0, 14)}>
          <Chip x={LEFT.x} y={LEFT.y} w={LEFT.w} h={LEFT.h} label={f < 2 * BEAT ? '카메라' : '부탁하는 쪽'} size={f < 2 * BEAT ? 20 : 17} />
          <Chip x={RIGHT.x} y={RIGHT.y} w={RIGHT.w} h={RIGHT.h} label={f < 2 * BEAT ? '판단' : '해 주는 쪽'} size={f < 2 * BEAT ? 20 : 17} />
        </g>
        {/* beat 0-1: a photo stream, another receiver joins */}
        <g opacity={streamOn * pair}>
          <Arrow d={line(LEFT.x + LEFT.w + 6, LANE_Y, RIGHT.x - 6, LANE_Y)} t={1} color={ANIM.border} width={2} head={false} />
          {[0, 1, 2, 3, 4].map((k) => {
            const x = photoX(f, k, LEFT.x + LEFT.w + 14, RIGHT.x - 40)
            return <Photo key={k} x={x} y={LANE_Y - 10} />
          })}
          <text x={400} y={LANE_Y - 28} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            사진
          </text>
        </g>
        <g opacity={recorder * pair}>
          <Arrow d={arc(400, LANE_Y + 14, RIGHT.x + 40, 232, 40)} t={recorder} color={ANIM.accent} width={1.5} />
          <Chip x={RIGHT.x} y={232} w={RIGHT.w} h={48} label="녹화" size={18} />
        </g>
        {/* beat 2: ask once, answer once */}
        <g opacity={ask * pair}>
          <Arrow d={line(LEFT.x + LEFT.w + 6, LANE_Y - 10, RIGHT.x - 6, LANE_Y - 10)} t={ask} color={ANIM.accent} />
          <text x={400} y={LANE_Y - 26} textAnchor="middle" fill={ANIM.accent} fontSize={15} opacity={ask}>
            "지도를 저장해"
          </text>
          <Arrow d={line(RIGHT.x - 6, LANE_Y + 22, LEFT.x + LEFT.w + 6, LANE_Y + 22)} t={reply} color={ANIM.muted} />
          <text x={400} y={LANE_Y + 46} textAnchor="middle" fill={ANIM.muted} fontSize={15} opacity={reply}>
            "저장했어요"
          </text>
        </g>
        {/* beat 3-5: a long errand with progress and a cancel */}
        <g opacity={goal * pair}>
          <Arrow d={line(LEFT.x + LEFT.w + 6, LANE_Y - 10, RIGHT.x - 6, LANE_Y - 10)} t={goal} color={ANIM.accent} />
          <text x={400} y={LANE_Y - 26} textAnchor="middle" fill={ANIM.accent} fontSize={15}>
            "주방까지 가"
          </text>
          <rect x={RIGHT.x} y={RIGHT.y - 26} width={RIGHT.w} height={10} rx={5} fill={ANIM.border} />
          <rect x={RIGHT.x} y={RIGHT.y - 26} width={RIGHT.w * progress * (cancel > 0 ? 0.55 : 1)} height={10} rx={5} fill={ANIM.accent} />
          <text x={RIGHT.x + RIGHT.w / 2} y={RIGHT.y - 34} textAnchor="middle" fill={ANIM.muted} fontSize={13}>
            가는 중
          </text>
        </g>
        <g opacity={feedback * pair}>
          {[0, 1, 2].map((k) => (
            <Arrow key={k} d={line(RIGHT.x - 6, LANE_Y + 14 + k * 22, LEFT.x + LEFT.w + 6, LANE_Y + 14 + k * 22)} t={fade(f, 4 * BEAT + 10 + k * 28, 4 * BEAT + 50 + k * 28)} color={ANIM.muted} width={1.5} />
          ))}
          <text x={400} y={LANE_Y + 90} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            "지금 여기쯤이에요"
          </text>
        </g>
        <g opacity={cancel * pair}>
          <Arrow d={arc(LEFT.x + LEFT.w / 2, LEFT.y + LEFT.h + 6, RIGHT.x + RIGHT.w / 2, RIGHT.y + RIGHT.h + 6, 150)} t={cancel} color={ANIM.object} width={2.5} />
          <text x={400} y={262} textAnchor="middle" fill={ANIM.object} fontSize={16} opacity={cancel}>
            "멈춰"
          </text>
        </g>
        {/* beat 6: names */}
        <g opacity={names}>
          {cols.map((c) => (
            <g key={c.term}>
              <text x={c.x} y={120} textAnchor="middle" fill={ANIM.accent} fontSize={26} fontWeight={600}>
                {c.term}
              </text>
              <text x={c.x} y={156} textAnchor="middle" fill={ANIM.text} fontSize={18}>
                {c.body}
              </text>
            </g>
          ))}
          {/* a tiny picture of each: a stream, one question and answer, a goal with progress news */}
          {[0, 1, 2].map((k) => (
            <Photo key={k} x={104 + k * 34} y={212} />
          ))}
          <Arrow d={line(340, 210, 460, 210)} t={1} color={ANIM.accent} width={2} />
          <Arrow d={line(460, 240, 340, 240)} t={1} color={ANIM.muted} width={2} />
          <Arrow d={line(600, 200, 720, 200)} t={1} color={ANIM.accent} width={2} />
          {[0, 1, 2].map((k) => (
            <Arrow key={k} d={line(720, 222 + k * 18, 600, 222 + k * 18)} t={1} color={ANIM.muted} width={1.5} />
          ))}
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '카메라 사진은 쉬지 않고 계속 흘러갑니다' },
          { from: 1 * BEAT, text: '사진을 받는 쪽이 하나 더 늘어도 보내는 쪽은 달라지지 않습니다' },
          { from: 2 * BEAT, text: '"지도를 저장해" 는 한 번 부탁하면 한 번 답이 돌아옵니다' },
          { from: 3 * BEAT, text: '"주방까지 가" 는 오래 걸리는 일입니다' },
          { from: 4 * BEAT, text: '가는 동안 진행 소식이 계속 오고요' },
          { from: 5 * BEAT, text: '길이 막히면 도중에 멈추라고 할 수도 있습니다' },
          { from: 6 * BEAT, text: '계속 흘리는 통로는 topic 입니다' },
          { from: 7 * BEAT, text: '묻고 답하는 방식은 service 입니다' },
          { from: 8 * BEAT, text: '오래 걸리는 일은 action 입니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 3: delivery promises ----------

const PROMISE_BEATS = 7

function Delivery({ f }: { f: number }) {
  const drop = beat(f, 0, 20) * (1 - beat(f, 1, 16))
  const command = beat(f, 1, 16) * (1 - beat(f, 2, 16))
  const queue = beat(f, 4, 40)
  const badges = beat(f, 2, 40) * (1 - queue)
  const mismatch = beat(f, 3, 40) * (1 - queue)
  const short = beat(f, 5, 40)
  const lane = (opacity: number) => (
    <Arrow d={line(LEFT.x + LEFT.w + 6, LANE_Y, RIGHT.x - 6, LANE_Y)} t={opacity > 0 ? 1 : 0} color={ANIM.border} width={2} head={false} />
  )
  const cf = f - BEAT // frames into beat 1
  const first = fade(cf, 0, 55) // the first command: leaves, then is lost halfway
  const second = fade(cf, 62, 112) // the sent-again command arrives
  const lostX = LEFT.x + LEFT.w + 14 + first * 150
  const secondX = LEFT.x + LEFT.w + 14 + second * (RIGHT.x - 40 - (LEFT.x + LEFT.w + 14))
  const queueX = [240, 300, 360, 420, 480, 540] // newest at the left, oldest next to the receiver
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <g opacity={1 - queue}>
          <Chip x={LEFT.x} y={LEFT.y} w={LEFT.w} h={LEFT.h} label="카메라" size={20} opacity={fade(f, 0, 14)} />
          <Chip x={RIGHT.x} y={RIGHT.y} w={RIGHT.w} h={RIGHT.h} label={mismatch > 0.5 ? '...' : '판단'} size={20} opacity={fade(f, 0, 14)} />
        </g>
        {/* beat 0: one photo is lost, no harm */}
        <g opacity={drop * (1 - mismatch)}>
          {lane(1)}
          {[0, 1, 2, 3, 4].map((k) => {
            const x = photoX(f, k, LEFT.x + LEFT.w + 14, RIGHT.x - 40)
            const lost = k === 2 && x > 380
            return <Photo key={k} x={x} y={LANE_Y - 10} color={k === 2 ? ANIM.object : ANIM.accent} opacity={lost ? 0.15 : 1} />
          })}
          <text x={400} y={LANE_Y + 50} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            하나쯤 빠져도 곧 새 사진이 옵니다
          </text>
        </g>
        {/* beat 1: a command is sent again until it arrives */}
        <g opacity={command}>
          {lane(1)}
          <rect x={lostX} y={LANE_Y - 10} width={30} height={20} rx={3} fill={ANIM.card} stroke={ANIM.object} strokeWidth={2} opacity={cf < 62 ? 1 - fade(cf, 50, 62) : 0} />
          <text x={lostX + 15} y={LANE_Y + 5} textAnchor="middle" fill={ANIM.object} fontSize={12} opacity={cf < 62 ? 1 - fade(cf, 50, 62) : 0}>
            멈춰
          </text>
          <rect x={secondX} y={LANE_Y - 10} width={30} height={20} rx={3} fill={ANIM.card} stroke={ANIM.accent} strokeWidth={2} opacity={cf >= 62 ? 1 : 0} />
          <text x={secondX + 15} y={LANE_Y + 5} textAnchor="middle" fill={ANIM.accent} fontSize={12} opacity={cf >= 62 ? 1 : 0}>
            멈춰
          </text>
          <text x={400} y={LANE_Y + 50} textAnchor="middle" fill={ANIM.muted} fontSize={14} opacity={fade(cf, 56, 80)}>
            빠지면 도착할 때까지 다시 보냅니다
          </text>
        </g>
        {/* beat 2-3: each side states how it wants to send / receive */}
        <g opacity={badges}>
          <Chip x={LEFT.x - 10} y={200} w={170} h={40} label={mismatch > 0.5 ? '빠져도 괜찮게 보낼게' : '이렇게 보낼게'} size={15} fill={ANIM.card} lit={mismatch} />
          <Chip x={RIGHT.x - 10} y={200} w={170} h={40} label={mismatch > 0.5 ? '꼭 받아야 해' : '이렇게 받을래'} size={15} fill={ANIM.card} lit={mismatch} />
          <Arrow d={line(LEFT.x + 166, 220, RIGHT.x - 16, 220)} t={badges} color={mismatch > 0.5 ? ANIM.object : ANIM.accent} width={1.5} head={false} />
        </g>
        <g opacity={mismatch}>
          <Arrow d={line(LEFT.x + LEFT.w + 6, LANE_Y, RIGHT.x - 6, LANE_Y)} t={1} color={ANIM.border} width={2} head={false} />
          <Arrow d={line(386, LANE_Y - 14, 414, LANE_Y + 14)} t={mismatch} color={ANIM.object} width={3} head={false} />
          <Arrow d={line(414, LANE_Y - 14, 386, LANE_Y + 14)} t={mismatch} color={ANIM.object} width={3} head={false} />
          <text x={400} y={LANE_Y + 50} textAnchor="middle" fill={ANIM.object} fontSize={14}>
            조용히 끊김
          </text>
        </g>
        {/* beat 4-5: a slow receiver and its waiting line */}
        <g opacity={queue}>
          <Chip x={LEFT.x} y={LEFT.y} w={LEFT.w} h={LEFT.h} label="카메라" size={20} />
          <Chip x={RIGHT.x} y={RIGHT.y} w={RIGHT.w} h={RIGHT.h} label="판단" size={20} />
          <text x={400} y={LANE_Y - 40} textAnchor="middle" fill={ANIM.muted} fontSize={14}>
            기다리는 줄
          </text>
          {queueX.map((x, i) => {
            const age = i / (queueX.length - 1) // 0 newest .. 1 oldest
            const kept = i === 0 ? 1 : 1 - short
            return <Photo key={x} x={x} y={LANE_Y - 10} color={i === 0 ? ANIM.accent : ANIM.muted} opacity={(1 - age * 0.55) * kept} />
          })}
          <Arrow d={line(LEFT.x + LEFT.w + 6, LANE_Y, queueX[0] - 6, LANE_Y)} t={queue} color={ANIM.muted} width={1.5} />
          <Arrow d={arc(queueX[5] + 28, LANE_Y + 14, RIGHT.x + RIGHT.w / 2, RIGHT.y + RIGHT.h + 6, 30)} t={queue * (1 - short)} color={ANIM.accent} width={2} />
          <text x={queueX[5] + 14} y={LANE_Y + 66} textAnchor="middle" fill={ANIM.muted} fontSize={13} opacity={1 - short}>
            한참 전 사진
          </text>
          <text x={queueX[0] + 14} y={LANE_Y + 66} textAnchor="middle" fill={ANIM.accent} fontSize={13}>
            방금 사진
          </text>
          <text x={400} y={LANE_Y + 100} textAnchor="middle" fill={short > 0.5 ? ANIM.accent : ANIM.muted} fontSize={15} opacity={queue}>
            {short > 0.5 ? '줄이 짧으면 늘 방금 사진' : '가장 오래된 사진부터 꺼냄'}
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '카메라 사진은 하나쯤 빠져도 괜찮습니다. 곧 새 사진이 오니까요' },
          { from: 1 * BEAT, text: '반대로 "멈춰" 명령은 늦더라도 꼭 도착해야 합니다' },
          { from: 2 * BEAT, text: '그래서 보내는 쪽과 받는 쪽이 각자 주고받는 방식을 정합니다' },
          { from: 3 * BEAT, text: '두 약속이 어긋나면 연결이 안 되는데, 오류도 없이 사진만 오지 않습니다' },
          { from: 4 * BEAT, text: '받는 쪽이 느리면 사진이 줄에 쌓이고, 가장 오래된 것부터 꺼냅니다' },
          { from: 5 * BEAT, text: '줄을 짧게 두면 늘 가장 새 사진을 봅니다' },
          { from: 6 * BEAT, text: '이 약속을 QoS 라고 부릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 4: one worker at a time ----------

const TL = { x0: 100, gap: 64, ticks: 10 }
const tickX = (k: number) => TL.x0 + k * TL.gap
const Y_SCHED = 100
const Y_WORKER = 170
const Y_OWN = 240
const BAR = { from: 3, to: 7 }
const TURN_BEATS = 7

function Turn({ f }: { f: number }) {
  const sched = Array.from({ length: TL.ticks }, (_, k) => fade(f, 8 + k * 7, 20 + k * 7))
  const worker = beat(f, 1, 30)
  const bar = fade(f, 2 * BEAT, 2 * BEAT + 80)
  const skipped = beat(f, 3, 40)
  const gap = beat(f, 4, 40)
  const own = beat(f, 5, 40)
  const clean = 1 - own
  const barStart = tickX(BAR.from) - 11
  const barEnd = barStart + (tickX(BAR.to) - 10 - barStart) * bar
  const blockStart = tickX(BAR.to) - 10
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        <text x={TL.x0} y={Y_SCHED - 10} fill={ANIM.muted} fontSize={14} opacity={sched[0]}>
          제어 계산 차례
        </text>
        {sched.map((o, k) => (
          <rect key={k} x={tickX(k) - 3} y={Y_SCHED} width={6} height={16} rx={2} fill={ANIM.accent} opacity={o} />
        ))}
        <g opacity={worker}>
          <text x={TL.x0} y={Y_WORKER - 10} fill={ANIM.muted} fontSize={14}>
            일꾼 한 명이 실제로 하는 일
          </text>
          <line x1={TL.x0 - 10} y1={Y_WORKER + 11} x2={tickX(TL.ticks - 1) + 20} y2={Y_WORKER + 11} stroke={ANIM.border} strokeWidth={1.5} />
          {Array.from({ length: TL.ticks }, (_, k) => {
            const insideBar = k >= BAR.from && k < BAR.to
            const visible = insideBar ? 1 - fade(f, 2 * BEAT, 2 * BEAT + 20) : 1
            return <rect key={k} x={tickX(k) - 11} y={Y_WORKER} width={22} height={22} rx={3} fill={ANIM.accent} opacity={fade(f, BEAT + k * 6, BEAT + 14 + k * 6) * visible * clean} />
          })}
        </g>
        {/* beat 2: a long job holds the worker */}
        <g opacity={bar}>
          <rect x={barStart} y={Y_WORKER} width={Math.max(0, barEnd - barStart)} height={22} rx={3} fill={ANIM.object} />
          <text x={(barStart + tickX(BAR.to) - 10) / 2} y={Y_WORKER + 16} textAnchor="middle" fill={ANIM.bg} fontSize={14} fontWeight={600} opacity={fade(f, 2 * BEAT + 60, 2 * BEAT + 80)}>
            사진 처리
          </text>
        </g>
        {/* beat 3: the turns that passed meanwhile are dropped; the late one runs after */}
        <g opacity={skipped * clean}>
          {[4, 5, 6].map((k) => (
            <g key={k}>
              <line x1={tickX(k) - 9} y1={Y_SCHED - 4} x2={tickX(k) + 9} y2={Y_SCHED + 20} stroke={ANIM.object} strokeWidth={3} strokeLinecap="round" />
              <line x1={tickX(k) + 9} y1={Y_SCHED - 4} x2={tickX(k) - 9} y2={Y_SCHED + 20} stroke={ANIM.object} strokeWidth={3} strokeLinecap="round" />
            </g>
          ))}
          <rect x={blockStart + 2} y={Y_WORKER} width={22} height={22} rx={3} fill={ANIM.accent} />
          <Arrow d={arc(tickX(BAR.from), Y_SCHED + 20, blockStart + 14, Y_WORKER - 4, 30)} t={skipped} color={ANIM.muted} width={1.5} />
        </g>
        {/* beat 4: the gap between two runs grew */}
        <g opacity={gap * clean}>
          <Arrow d={arc(tickX(2) + 16, Y_WORKER + 48, blockStart + 12, Y_WORKER + 48, 24)} t={gap} color={ANIM.object} width={2} />
          <text x={(tickX(2) + blockStart) / 2 + 12} y={Y_WORKER + 90} textAnchor="middle" fill={ANIM.object} fontSize={14}>
            간격이 늘어남
          </text>
        </g>
        {/* beat 5: a dedicated place for the fast loop */}
        <g opacity={own}>
          <rect x={TL.x0 - 22} y={Y_OWN - 14} width={tickX(TL.ticks - 1) - TL.x0 + 62} height={52} rx={10} fill="none" stroke={ANIM.accent} strokeWidth={1.5} />
          <text x={TL.x0 - 12} y={Y_OWN - 24} fill={ANIM.accent} fontSize={14}>
            제어 전용 틀
          </text>
          {Array.from({ length: TL.ticks }, (_, k) => (
            <rect key={k} x={tickX(k) - 11} y={Y_OWN + 2} width={22} height={22} rx={3} fill={ANIM.accent} />
          ))}
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '바퀴 제어는 정해진 간격마다 한 번씩 계산해야 합니다' },
          { from: 1 * BEAT, text: '그런데 일꾼이 한 명이면 한 번에 한 가지 일만 합니다' },
          { from: 2 * BEAT, text: '사진 처리가 오래 걸리면 일꾼이 그 일에 붙잡힙니다' },
          { from: 3 * BEAT, text: '그동안 지나간 제어 차례는 건너뛰어 버립니다' },
          { from: 4 * BEAT, text: '그러면 제어 간격이 불규칙해집니다' },
          { from: 5 * BEAT, text: '아주 빠른 제어는 별도 구조에 따로 둡니다' },
          { from: 6 * BEAT, text: '이 구조를 ros2_control 이라고 부릅니다' },
        ]}
      />
    </>
  )
}

// ---------- chapter 5: one cup, four viewpoints ----------

const COL_X = [70, 255, 440, 625]
const COL_W = 110
const SQ = { y: 126, h: 120 }
const FRAMES = ['카메라', '몸', '출발점', '지도']
// where each frame's origin and the cup sit inside its square (the same cup, described from four places)
const ORIGIN = [
  { x: 22, y: 60 },
  { x: 22, y: 60 },
  { x: 22, y: 100 },
  { x: 22, y: 100 },
]
const CUP = [
  { x: 62, y: 60 },
  { x: 92, y: 60 },
  { x: 58, y: 44 },
  { x: 84, y: 40 },
]
const FRAME_BEATS = 8

function Frames({ f }: { f: number }) {
  const show = [beat(f, 0, 30), beat(f, 1, 30), beat(f, 2, 30), beat(f, 3, 30)]
  const back = beat(f, 4, 40)
  const jump = beat(f, 5, 30)
  const names = beat(f, 6, 40)
  const wobble = Math.sin(f * 0.35) * 5 * jump
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {FRAMES.map((name, i) => {
          const o = ORIGIN[i]
          const c = CUP[i]
          const x = COL_X[i]
          return (
            <g key={name} opacity={show[i]}>
              <Chip x={x} y={56} w={COL_W} h={36} label={name} size={16} lit={i === 3 ? jump * 0.5 : 0} />
              <rect x={x} y={SQ.y} width={COL_W} height={SQ.h} rx={8} fill={ANIM.card} stroke={ANIM.border} strokeWidth={1.5} />
              <line x1={x + o.x} y1={SQ.y + o.y} x2={x + o.x + 22} y2={SQ.y + o.y} stroke={ANIM.accent} strokeWidth={2} strokeLinecap="round" />
              <line x1={x + o.x} y1={SQ.y + o.y} x2={x + o.x} y2={SQ.y + o.y - 22} stroke={ANIM.accent} strokeWidth={2} strokeLinecap="round" />
              <rect x={x + c.x - 8} y={SQ.y + c.y - 8} width={16} height={16} rx={3} fill={ANIM.object} />
            </g>
          )
        })}
        {[0, 1, 2].map((i) => (
          <Arrow key={i} d={line(COL_X[i] + COL_W + 6, 74, COL_X[i + 1] - 6, 74)} t={show[i + 1]} color={ANIM.muted} width={2} />
        ))}
        {/* beat 4: the links also run backwards */}
        <g opacity={back * (1 - names)}>
          {[0, 1, 2].map((i) => (
            <Arrow key={i} d={arc(COL_X[i + 1] + COL_W / 2, SQ.y + SQ.h + 8, COL_X[i] + COL_W / 2, SQ.y + SQ.h + 8, 34)} t={back} color={ANIM.accent} width={1.5} />
          ))}
        </g>
        {/* beat 5: map-odom jumps, odom-body stays smooth */}
        <g opacity={jump}>
          <Arrow d={line(COL_X[2] + COL_W + 6 + wobble, 74 + wobble * 0.6, COL_X[3] - 6 + wobble, 74 + wobble * 0.6)} t={1} color={ANIM.object} width={3} />
          <text x={(COL_X[2] + COL_W + COL_X[3]) / 2} y={44} textAnchor="middle" fill={ANIM.object} fontSize={14}>
            가끔 크게 바뀜
          </text>
          <text x={(COL_X[1] + COL_W + COL_X[2]) / 2} y={44} textAnchor="middle" fill={ANIM.accent} fontSize={14}>
            매끄럽게 이어짐
          </text>
        </g>
        {/* beat 6: names */}
        <g opacity={names}>
          {FRAMES.map((n, i) => (
            <text key={n} x={COL_X[i] + COL_W / 2} y={SQ.y + SQ.h + 26} textAnchor="middle" fill={ANIM.accent} fontSize={16} fontWeight={600}>
              frame
            </text>
          ))}
          <text x={400} y={298} textAnchor="middle" fill={ANIM.accent} fontSize={18} fontWeight={600}>
            이 관계를 시간과 함께 기록하는 도구 = tf2
          </text>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: '카메라가 빨간 컵을 봤습니다. 컵은 카메라 기준의 위치로 보입니다' },
          { from: 1 * BEAT, text: '같은 컵도 로봇 몸 기준으로 말하면 위치가 달라집니다' },
          { from: 2 * BEAT, text: '출발점 기준으로 말해도 달라지고요' },
          { from: 3 * BEAT, text: '지도 기준으로도 달라집니다' },
          { from: 4 * BEAT, text: '기준끼리 이어 두면 어느 기준으로든 컵의 위치를 말할 수 있습니다' },
          { from: 5 * BEAT, text: '지도와 출발점 사이는 가끔 크게 바뀌지만 출발점과 몸 사이는 매끄럽습니다' },
          { from: 6 * BEAT, text: '기준 하나를 frame 이라고 부릅니다' },
          { from: 7 * BEAT, text: '이 관계를 시간과 함께 기록하는 도구는 tf2 입니다' },
        ]}
      />
    </>
  )
}

const CHAPTERS = [
  { title: '프로그램 분리', beats: SPLIT_BEATS, Scene: Split },
  { title: '주고받는 방식', beats: TALK_BEATS, Scene: Talk },
  { title: '전달 약속', beats: PROMISE_BEATS, Scene: Delivery },
  { title: '일하는 차례', beats: TURN_BEATS, Scene: Turn },
  { title: '좌표 기준', beats: FRAME_BEATS, Scene: Frames },
].reduce<{ title: string; from: number; to: number; Scene: (p: { f: number }) => ReactElement }[]>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0
  acc.push({ title: ch.title, from, to: from + ch.beats * BEAT, Scene: ch.Scene })
  return acc
}, [])

export function Ros2BasicsIntro() {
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
  component: Ros2BasicsIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
}
