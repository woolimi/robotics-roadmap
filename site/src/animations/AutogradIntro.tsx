import type { ReactElement } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import {
  arc,
  Arrow,
  Captions,
  ChapterHead,
  Chip,
  fade,
  line,
  within,
} from "./lib";
import { ANIM } from "./palette";
import type { AnimationSpec } from "./types";

// The whole backpropagation lesson told without a single number or formula: a robot arm has tens of millions of knobs and
// the only right answer sits at its output → one small machine of four knobs and three boxes, values flowing left to right
// → walking back from the result, multiplying each box's ratio, so every knob learns how much the result depends on it in
// one sweep → a knob used on two paths adds the two shares, knobs deep inside get a share although they have no answer,
// and shares thin out with every box → one learning step of the arm, and only then the names (computational graph,
// backpropagation, loss.backward()). One beat is one caption; nothing moves that the caption does not talk about. The
// captions use the lessons' voice: polite 합니다체.

const W = 800;
const H = 420;
const BEAT = 120; // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) =>
  fade(f, i * BEAT, i * BEAT + len);

// ---------- the small machine used in chapters 2 and 3 ----------
// four knobs (가 나 다 라) and three boxes: (가, 나) → 곱하기 → (+ 다) 더하기 → (× 라) 곱하기 → 결과

const MACHINE = {
  a: { x: 48, y: 70, w: 64, h: 40, label: "가" },
  b: { x: 48, y: 150, w: 64, h: 40, label: "나" },
  c: { x: 318, y: 200, w: 64, h: 40, label: "다" },
  d: { x: 458, y: 200, w: 64, h: 40, label: "라" },
  op1: { x: 170, y: 110, w: 80, h: 40, label: "곱하기" },
  op2: { x: 310, y: 110, w: 80, h: 40, label: "더하기" },
  op3: { x: 450, y: 110, w: 80, h: 40, label: "곱하기" },
  r: { x: 610, y: 110, w: 90, h: 40, label: "결과" },
} as const;

type Pt = [number, number, number, number];

const FORWARD: Pt[] = [
  [112, 90, 170, 122], // 가 → 곱하기
  [112, 170, 170, 138], // 나 → 곱하기
  [250, 130, 310, 130], // 곱하기 → 더하기
  [350, 200, 350, 150], // 다 → 더하기
  [390, 130, 450, 130], // 더하기 → 곱하기
  [490, 200, 490, 150], // 라 → 곱하기
  [530, 130, 610, 130], // 곱하기 → 결과
];

// the same edges walked backwards, drawn a few pixels off the forward ones; width = how much the result depends on it
const BACKWARD: { pts: Pt; width: number }[] = [
  { pts: [610, 140, 530, 140], width: 2 }, // 결과 → 곱하기
  { pts: [450, 140, 390, 140], width: 2.4 }, // → 더하기
  { pts: [500, 150, 500, 200], width: 3.8 }, // → 라
  { pts: [310, 140, 250, 140], width: 2.4 }, // → 곱하기
  { pts: [360, 150, 360, 200], width: 2.4 }, // → 다
  { pts: [170, 134, 114, 104], width: 5.2 }, // → 가
  { pts: [168, 150, 114, 184], width: 3.8 }, // → 나
];

const seg = ([x1, y1, x2, y2]: Pt) => line(x1, y1, x2, y2);

function MachineChip({
  id,
  lit = 0,
  opacity = 1,
}: {
  id: keyof typeof MACHINE;
  lit?: number;
  opacity?: number;
}) {
  const m = MACHINE[id];
  const isOp = id.startsWith("op");
  return (
    <Chip
      x={m.x}
      y={m.y}
      w={m.w}
      h={m.h}
      label={m.label}
      size={isOp ? 15 : 17}
      lit={lit}
      opacity={opacity}
    />
  );
}

// ---------- chapter 1: the problem ----------

const KNOB = { x: 50, y: 78, cols: 8, rows: 5, cell: 26 };
const knobAt = (i: number) => ({
  cx: KNOB.x + (i % KNOB.cols) * KNOB.cell + KNOB.cell / 2,
  cy: KNOB.y + Math.floor(i / KNOB.cols) * KNOB.cell + KNOB.cell / 2,
});
const TRY_ORDER = [5, 18, 2, 33, 26, 11, 37, 20, 8, 29];
const ARM = { x: 330, y: 105, w: 110, h: 46 };
const PROBLEM_BEATS = 7;

function Problem({ f }: { f: number }) {
  const goalIn = beat(f, 0, 30);
  const knobsIn = beat(f, 1, 40);
  const noAnswer = beat(f, 2);
  const outIn = beat(f, 3, 30);
  const ask = beat(f, 4);
  const trying = fade(f, 5 * BEAT, 5 * BEAT + 10);
  const tryIdx = Math.floor(Math.max(0, f - 5 * BEAT) / 22) % TRY_ORDER.length;
  const tried = knobAt(TRY_ORDER[tryIdx]);
  const armLit = trying > 0 ? 0.6 : 0;
  return (
    <>
      <svg
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        style={{ position: "absolute", left: 0, top: 0 }}
      >
        <g transform="translate(0, 22)">
          <Chip
            x={ARM.x}
            y={ARM.y}
            w={ARM.w}
            h={ARM.h}
            label="팔의 계산"
            size={17}
            opacity={goalIn}
            lit={armLit}
          />
          <Chip
            x={510}
            y={150}
            w={100}
            h={40}
            label="정답 각도"
            size={16}
            opacity={goalIn}
          />
          <g opacity={knobsIn}>
            <text x={KNOB.x} y={KNOB.y - 12} fill={ANIM.muted} fontSize={14}>
              돌려서 맞추는 손잡이
            </text>
            {Array.from({ length: KNOB.cols * KNOB.rows }, (_, i) => {
              const k = knobAt(i);
              const isTried = trying > 0 && i === TRY_ORDER[tryIdx];
              return (
                <circle
                  key={i}
                  cx={k.cx}
                  cy={k.cy}
                  r={8}
                  fill={isTried ? ANIM.accent : ANIM.card}
                  stroke={isTried ? ANIM.accent : ANIM.border}
                  strokeWidth={1.5}
                />
              );
            })}
            <Arrow
              d={line(266, 140, 326, 128)}
              t={knobsIn}
              color={ANIM.muted}
              width={1.5}
            />
          </g>
          <text
            x={KNOB.x + (KNOB.cols * KNOB.cell) / 2}
            y={KNOB.y + KNOB.rows * KNOB.cell + 22}
            textAnchor="middle"
            fill={ANIM.object}
            fontSize={14}
            opacity={noAnswer}
          >
            손잡이에는 정답이 없음
          </text>
          <g opacity={outIn}>
            <Chip
              x={510}
              y={80}
              w={100}
              h={40}
              label="팔 각도"
              size={16}
              lit={ask > 0 ? 0.5 : 0}
            />
            <Arrow
              d={line(444, 122, 506, 100)}
              t={outIn}
              color={ANIM.muted}
              width={1.5}
            />
            <Arrow
              d={line(626, 104, 626, 166)}
              t={outIn}
              color={ANIM.object}
              width={2}
              head={false}
            />
            <text x={638} y={140} fill={ANIM.object} fontSize={14}>
              어긋남
            </text>
          </g>
          <text
            x={ARM.x + ARM.w / 2}
            y={ARM.y + ARM.h + 56}
            textAnchor="middle"
            fill={ANIM.accent}
            fontSize={20}
            opacity={ask * (1 - trying)}
          >
            어느 손잡이를 얼마나?
          </text>
          {trying > 0 && (
            <g>
              <Arrow
                d={line(tried.cx + 8, tried.cy, ARM.x - 4, ARM.y + ARM.h / 2)}
                t={1}
                color={ANIM.accent}
                width={1.5}
              />
              <Arrow
                d={line(444, 122, 506, 100)}
                t={1}
                color={ANIM.accent}
                width={1.5}
              />
              <text
                x={ARM.x + ARM.w / 2}
                y={ARM.y + ARM.h + 56}
                textAnchor="middle"
                fill={ANIM.muted}
                fontSize={14}
              >
                한 개 돌리고 처음부터 다시 계산
              </text>
            </g>
          )}
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          {
            from: 0 * BEAT,
            text: "로봇 팔이 시연을 보고 배우고 있습니다. 정답은 팔이 가야 할 각도뿐입니다",
          },
          {
            from: 1 * BEAT,
            text: "그런데 팔 안에는 돌려서 맞추는 손잡이가 수천만 개 있습니다",
          },
          {
            from: 2 * BEAT,
            text: "손잡이 하나하나에는 정답이 적혀 있지 않습니다",
          },
          { from: 3 * BEAT, text: "팔이 낸 각도가 정답과 어긋났습니다" },
          {
            from: 4 * BEAT,
            text: "그러면 어느 손잡이를 얼마나 돌려야 할까요?",
          },
          {
            from: 5 * BEAT,
            text: "손잡이를 하나씩 돌려 보고 결과를 다시 재는 방법이 있습니다",
          },
          {
            from: 6 * BEAT,
            text: "하지만 손잡이 수만큼 계산을 되풀이해야 해서 너무 오래 걸립니다",
          },
        ]}
      />
    </>
  );
}

// ---------- chapter 2: a small machine ----------

const MACHINE_BEATS = 5;

function Machine({ f }: { f: number }) {
  const parts = beat(f, 0, 40);
  const flowStart = BEAT;
  const flow = fade(f, flowStart + 8, flowStart + 100); // 0..1 sweeps the arrows left to right
  const result = beat(f, 2);
  const ask = beat(f, 3);
  const ratios = beat(f, 4, 40);
  const edgeT = (i: number) =>
    fade(flow, i / FORWARD.length, (i + 1.4) / FORWARD.length);
  const ratio = [0.5, 0.75, 0.3];
  const opIds = ["op1", "op2", "op3"] as const;
  return (
    <>
      <svg
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        style={{ position: "absolute", left: 0, top: 0 }}
      >
        <g transform="translate(0, 22)">
          {(["a", "b", "c", "d", "op1", "op2", "op3", "r"] as const).map(
            (id) => (
              <MachineChip
                key={id}
                id={id}
                opacity={parts}
                lit={id === "r" ? result : id === "op2" ? ask : 0}
              />
            ),
          )}
          {FORWARD.map((p, i) => (
            <Arrow
              key={i}
              d={seg(p)}
              t={edgeT(i)}
              color={ANIM.muted}
              width={2}
            />
          ))}
          <g opacity={ask * (1 - ratios)}>
            <text
              x={350}
              y={92}
              textAnchor="middle"
              fill={ANIM.accent}
              fontSize={14}
            >
              입력이 조금 바뀌면?
            </text>
          </g>
          <g opacity={ratios}>
            <text x={175} y={80} fill={ANIM.muted} fontSize={13}>
              상자마다 비율
            </text>
            {opIds.map((id, i) => {
              const m = MACHINE[id];
              return (
                <g key={id}>
                  <rect
                    x={m.x + 5}
                    y={92}
                    width={m.w - 10}
                    height={8}
                    rx={4}
                    fill={ANIM.border}
                  />
                  <rect
                    x={m.x + 5}
                    y={92}
                    width={(m.w - 10) * ratio[i] * ratios}
                    height={8}
                    rx={4}
                    fill={ANIM.accent}
                  />
                </g>
              );
            })}
          </g>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          {
            from: 0 * BEAT,
            text: "아주 작은 기계로 살펴봅시다. 손잡이 네 개와 상자 세 개입니다",
          },
          {
            from: 1 * BEAT,
            text: "손잡이 값은 상자를 거치며 왼쪽에서 오른쪽으로 흘러갑니다",
          },
          { from: 2 * BEAT, text: "그렇게 해서 맨 오른쪽에 결과가 나옵니다" },
          {
            from: 3 * BEAT,
            text: "상자 하나만 보면 입력이 바뀔 때 출력이 얼마나 변하는지 구할 수 있습니다",
          },
          {
            from: 4 * BEAT,
            text: "이 비율은 그 상자 안만 보면 바로 나옵니다. 다른 상자는 몰라도 됩니다",
          },
        ]}
      />
    </>
  );
}

// ---------- chapter 3: walking back ----------

const BACK_BEATS = 6;

function Back({ f }: { f: number }) {
  const t = (at: number) => fade(f, at, at + 50);
  const head = [
    t(30),
    t(BEAT + 10),
    t(BEAT + 10),
    t(2 * BEAT + 10),
    t(2 * BEAT + 10),
    t(3 * BEAT + 10),
    t(3 * BEAT + 10),
  ];
  const inputsLit = beat(f, 4, 30);
  const many = beat(f, 5, 40);
  const litOp = (n: number) => (f >= n * BEAT && f < (n + 1) * BEAT ? 1 : 0);
  return (
    <>
      <svg
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        style={{ position: "absolute", left: 0, top: 0 }}
      >
        <g transform="translate(0, 22)">
          {FORWARD.map((p, i) => (
            <Arrow
              key={i}
              d={seg(p)}
              t={1}
              color={ANIM.muted}
              width={1.5}
              head={false}
            />
          ))}
          <MachineChip id="r" lit={f < BEAT ? beat(f, 0) : 0} />
          <MachineChip id="op3" lit={litOp(1)} />
          <MachineChip id="op2" lit={litOp(2)} />
          <MachineChip id="op1" lit={litOp(3)} />
          {(["a", "b", "c", "d"] as const).map((id) => (
            <MachineChip key={id} id={id} lit={inputsLit} />
          ))}
          {BACKWARD.map((b, i) => (
            <Arrow
              key={i}
              d={seg(b.pts)}
              t={head[i]}
              color={ANIM.accent}
              width={b.width}
            />
          ))}
          <g opacity={many}>
            {Array.from({ length: 12 }, (_, i) => (
              <circle
                key={i}
                cx={58 + (i % 6) * 16}
                cy={226 + Math.floor(i / 6) * 16}
                r={5}
                fill={ANIM.card}
                stroke={ANIM.accent}
                strokeWidth={1.2}
              />
            ))}
            <text x={48} y={272} fill={ANIM.muted} fontSize={13}>
              손잡이 수천만 개여도
            </text>
          </g>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          { from: 0 * BEAT, text: "이제 결과에서 출발해 거꾸로 거슬러 갑니다" },
          {
            from: 1 * BEAT,
            text: "상자 하나를 거슬러 갈 때마다 그 상자의 비율을 곱해서 넘깁니다",
          },
          {
            from: 2 * BEAT,
            text: "다음 상자도 같습니다. 앞에서 넘어온 값에 이 상자의 비율만 곱합니다",
          },
          {
            from: 3 * BEAT,
            text: "입력 쪽 끝까지 가면 끝납니다" }, { from: 3 * BEAT + 60, text: "화살표가 굵을수록 결과가 그 손잡이에 민감합니다",
          },
          {
            from: 4 * BEAT,
            text: "손잡이마다 결과가 얼마나 민감한지가 한꺼번에 나왔습니다",
          },
          {
            from: 5 * BEAT,
            text: "손잡이가 네 개든 수천만 개든 거꾸로 한 번이면 충분합니다",
          },
        ]}
      />
    </>
  );
}

// ---------- chapter 4: two paths, hidden layers, thinning ----------

const WIDER_BEATS = 5;

function Wider({ f }: { f: number }) {
  const twoPaths = fade(f, 0, 20) * (1 - fade(f, 2 * BEAT - 10, 2 * BEAT + 10));
  const pathsBack = beat(f, 0, 50);
  const summed = beat(f, 1, 40);
  const net =
    fade(f, 2 * BEAT - 10, 2 * BEAT + 10) *
    (1 - fade(f, 4 * BEAT - 10, 4 * BEAT + 10));
  const netBack = beat(f, 3, 50);
  const row = fade(f, 4 * BEAT - 10, 4 * BEAT + 10);
  const rowArrow = (i: number) =>
    fade(f, 4 * BEAT + 20 + i * 22, 4 * BEAT + 60 + i * 22);
  const rowW = [4, 3, 2.2, 1.5, 1];
  const rowX = (i: number) => 40 + i * 120;
  return (
    <>
      <svg
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        style={{ position: "absolute", left: 0, top: 0 }}
      >
        <g transform="translate(0, 22)">
          <g opacity={twoPaths}>
            <Chip
              x={50}
              y={100}
              w={64}
              h={40}
              label="가"
              size={17}
              lit={summed}
            />
            <Chip x={250} y={70} w={80} h={40} label="곱하기" size={15} />
            <Chip x={450} y={100} w={80} h={40} label="더하기" size={15} />
            <Chip x={630} y={100} w={90} h={40} label="결과" size={17} />
            <Arrow
              d={line(114, 112, 250, 92)}
              t={1}
              color={ANIM.muted}
              width={1.5}
              head={false}
            />
            <Arrow
              d={line(330, 92, 450, 112)}
              t={1}
              color={ANIM.muted}
              width={1.5}
              head={false}
            />
            <Arrow
              d={arc(114, 128, 450, 130, 70)}
              t={1}
              color={ANIM.muted}
              width={1.5}
              head={false}
            />
            <Arrow
              d={line(530, 120, 630, 120)}
              t={1}
              color={ANIM.muted}
              width={1.5}
              head={false}
            />
            <Arrow
              d={line(450, 122, 330, 100)}
              t={pathsBack}
              color={ANIM.accent}
              width={4}
            />
            <Arrow
              d={line(250, 100, 114, 118)}
              t={pathsBack}
              color={ANIM.accent}
              width={4}
            />
            <Arrow
              d={arc(450, 138, 114, 138, 70)}
              t={pathsBack}
              color={ANIM.object}
              width={2}
            />
            <g opacity={summed}>
              <rect
                x={50}
                y={226}
                width={80}
                height={12}
                rx={4}
                fill={ANIM.accent}
              />
              <rect
                x={134}
                y={226}
                width={40}
                height={12}
                rx={4}
                fill={ANIM.object}
              />
              <text x={50} y={258} fill={ANIM.muted} fontSize={13}>
                두 길의 몫을 더한 것
              </text>
            </g>
          </g>
          <g opacity={net}>
            <Chip x={60} y={80} w={90} h={40} label="입력 가" size={15} />
            <Chip x={60} y={160} w={90} h={40} label="입력 나" size={15} />
            <Chip
              x={260}
              y={80}
              w={90}
              h={40}
              label="안쪽 가"
              size={15}
              lit={netBack}
            />
            <Chip
              x={260}
              y={160}
              w={90}
              h={40}
              label="안쪽 나"
              size={15}
              lit={netBack}
            />
            <Chip x={450} y={120} w={80} h={40} label="출력" size={16} />
            <Chip x={620} y={120} w={80} h={40} label="정답" size={16} />
            {[
              [150, 100, 260, 100],
              [150, 100, 260, 180],
              [150, 180, 260, 100],
              [150, 180, 260, 180],
              [350, 100, 450, 132],
              [350, 180, 450, 148],
            ].map((p, i) => (
              <Arrow
                key={i}
                d={line(p[0], p[1], p[2], p[3])}
                t={1}
                color={ANIM.muted}
                width={1.3}
                head={false}
              />
            ))}
            <Arrow
              d={line(530, 140, 620, 140)}
              t={1}
              color={ANIM.object}
              width={2}
              head={false}
            />
            <text
              x={575}
              y={130}
              textAnchor="middle"
              fill={ANIM.object}
              fontSize={13}
            >
              비교
            </text>
            <Arrow
              d={line(450, 128, 354, 104)}
              t={netBack}
              color={ANIM.accent}
              width={3.5}
            />
            <Arrow
              d={line(450, 152, 354, 176)}
              t={netBack}
              color={ANIM.accent}
              width={3.5}
            />
          </g>
          <g opacity={row}>
            {Array.from({ length: 6 }, (_, i) => (
              <Chip
                key={i}
                x={rowX(i)}
                y={100}
                w={70}
                h={40}
                label="상자"
                size={15}
                lit={i === 5 ? 1 : 0}
              />
            ))}
            {rowW.map((w, i) => (
              <Arrow
                key={i}
                d={line(rowX(5 - i) + 35, 170, rowX(4 - i) + 35, 170)}
                t={rowArrow(i)}
                color={ANIM.accent}
                width={w}
              />
            ))}
            <text
              x={rowX(5) + 70}
              y={214}
              textAnchor="end"
              fill={ANIM.muted}
              fontSize={13}
            >
              출력 쪽
            </text>
            <text x={rowX(0)} y={214} fill={ANIM.muted} fontSize={13}>
              입력 쪽
            </text>
          </g>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          {
            from: 0 * BEAT,
            text: "한 손잡이가 두 곳에 쓰이면 거꾸로 올 때 두 갈래 길이 생깁니다",
          },
          { from: 1 * BEAT, text: "두 길로 온 몫은 덮어쓰지 않고 더합니다" },
          {
            from: 2 * BEAT,
            text: "안쪽 상자에는 정답이 없고, 정답과 비교하는 곳은 출력뿐입니다",
          },
          {
            from: 3 * BEAT,
            text: "그래도 출력의 어긋남이 거꾸로 넘어와 안쪽 상자의 몫도 구할 수 있습니다",
          },
          {
            from: 4 * BEAT,
            text: "다만 상자를 많이 거칠수록 비율을 계속 곱하므로 몫이 점점 작아집니다",
          },
        ]}
      />
    </>
  );
}

// ---------- chapter 5: one learning step, then the names ----------

const STEP_BEATS = 8;
const STEP_CHIPS = [
  "팔 각도 계산",
  "정답과 비교",
  "거꾸로 훑기",
  "손잡이 조금 돌리기",
];
const stepX = (i: number) => 40 + i * 180;

function Step({ f }: { f: number }) {
  const chipIn = (i: number) => beat(f, i, 30);
  const arrowIn = (i: number) => fade(f, i * BEAT + 20, i * BEAT + 50);
  const loop = fade(f, 4 * BEAT + 10, 4 * BEAT + 60);
  const gap = beat(f, 4, 20) * (1 - beat(f, 5, 20));
  const gapWidth = 220 - 170 * fade(f, 4 * BEAT + 20, 5 * BEAT - 10);
  const names = beat(f, 5, 30) * (1 - beat(f, 6, 20));
  const code = beat(f, 6, 30);
  return (
    <>
      <svg
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        style={{ position: "absolute", left: 0, top: 0 }}
      >
        <g transform="translate(0, 22)">
          {STEP_CHIPS.map((label, i) => (
            <Chip
              key={label}
              x={stepX(i)}
              y={80}
              w={150}
              h={50}
              label={label}
              size={15}
              opacity={chipIn(i)}
              lit={f >= i * BEAT && f < (i + 1) * BEAT ? 0.8 : 0}
            />
          ))}
          {[0, 1, 2].map((i) => (
            <Arrow
              key={i}
              d={line(stepX(i) + 152, 105, stepX(i + 1) - 2, 105)}
              t={arrowIn(i + 1)}
              color={ANIM.muted}
              width={2}
            />
          ))}
          <Arrow
            d={arc(stepX(3) + 75, 134, stepX(0) + 75, 134, 70)}
            t={loop}
            color={ANIM.accent}
            width={2}
          />
          <text
            x={400}
            y={190}
            textAnchor="middle"
            fill={ANIM.accent}
            fontSize={14}
            opacity={loop}
          >
            수없이 되풀이
          </text>
          <g opacity={gap}>
            <text x={40} y={236} fill={ANIM.muted} fontSize={14}>
              팔 각도와 정답의 차이
            </text>
            <rect
              x={40}
              y={246}
              width={gapWidth}
              height={10}
              rx={5}
              fill={ANIM.object}
            />
          </g>
          <g opacity={names}>
            <text x={40} y={236} fill={ANIM.text} fontSize={16}>
              계산을 기록한 그림
              <tspan fill={ANIM.accent} fontWeight={600}>
                {"  =  computational graph"}
              </tspan>
            </text>
            <text x={40} y={266} fill={ANIM.text} fontSize={16}>
              거꾸로 훑는 계산
              <tspan fill={ANIM.accent} fontWeight={600}>
                {"  =  backpropagation"}
              </tspan>
            </text>
          </g>
          <g opacity={code}>
            <Chip
              x={250}
              y={226}
              w={300}
              h={44}
              label="loss.backward()"
              size={19}
              lit={0.6}
            />
            <text
              x={400}
              y={296}
              textAnchor="middle"
              fill={ANIM.muted}
              fontSize={13}
            >
              팔이 움직일 때는 쓰지 않음
            </text>
          </g>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          {
            from: 0 * BEAT,
            text: "학습의 한 걸음은 시연 입력으로 팔 각도를 계산하는 데서 시작합니다",
          },
          {
            from: 1 * BEAT,
            text: "계산한 각도를 정답과 비교해 어긋난 정도를 잽니다",
          },
          {
            from: 2 * BEAT,
            text: "그 어긋남을 거꾸로 훑어 손잡이마다 몫을 구합니다",
          },
          {
            from: 3 * BEAT,
            text: "몫이 가리키는 쪽으로 손잡이를 조금씩 돌립니다",
          },
          {
            from: 4 * BEAT,
            text: "이 한 걸음을 수없이 되풀이하면 어긋남이 줄어듭니다",
          },
          {
            from: 5 * BEAT,
            text: "계산 기록을 computational graph 라고 부릅니다" }, { from: 5 * BEAT + 60, text: "거꾸로 훑는 계산은 backpropagation 입니다",
          },
          {
            from: 6 * BEAT,
            text: "PyTorch 에서는 loss.backward() 한 줄로 이 계산을 합니다" }, { from: 7 * BEAT, text: "이 계산은 학습할 때만 쓰고, 팔이 움직일 때는 쓰지 않습니다",
          },
        ]}
      />
    </>
  );
}

const CHAPTERS = [
  { title: "손잡이 수의 문제", beats: PROBLEM_BEATS, Scene: Problem },
  { title: "작은 기계", beats: MACHINE_BEATS, Scene: Machine },
  { title: "거꾸로 훑기", beats: BACK_BEATS, Scene: Back },
  { title: "갈림길과 안쪽 상자", beats: WIDER_BEATS, Scene: Wider },
  { title: "학습 한 걸음", beats: STEP_BEATS, Scene: Step },
].reduce<
  {
    title: string;
    from: number;
    to: number;
    Scene: (p: { f: number }) => ReactElement;
  }[]
>((acc, ch) => {
  const from = acc.length ? acc[acc.length - 1].to : 0;
  acc.push({
    title: ch.title,
    from,
    to: from + ch.beats * BEAT,
    Scene: ch.Scene,
  });
  return acc;
}, []);

export function AutogradIntro() {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: ANIM.bg, fontFamily: "inherit" }}>
      {CHAPTERS.map((ch, i) => {
        if (frame < ch.from || frame >= ch.to) return null;
        const opacity = within(frame, ch.from, ch.to);
        return (
          <AbsoluteFill key={ch.title} style={{ opacity }}>
            <svg
              width={W}
              height={H}
              viewBox={`0 0 ${W} ${H}`}
              style={{ position: "absolute", left: 0, top: 0 }}
            >
              <ChapterHead index={i} title={ch.title} opacity={1} />
            </svg>
            <ch.Scene f={frame - ch.from} />
          </AbsoluteFill>
        );
      })}
    </AbsoluteFill>
  );
}

export const spec: AnimationSpec = {
  component: AutogradIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
};
