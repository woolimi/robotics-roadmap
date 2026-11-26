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

// The whole Flow Matching lesson told without a number or a formula. One example runs through every chapter: a robot
// hand has to pass a box, drawn from above as a route made of five points. A scribbled route is what the model starts
// from, and a demonstrated route is what it should end on. Chapter 1 shows why the older method (many tiny fixes) is
// too slow, chapter 2 how the model learns (join each scribble point to its demonstrated point with a straight line and
// guess the direction and speed along it), chapter 3 how a new route is made by walking those directions in a few big
// steps, chapter 4 what goes wrong when demonstrations go both left and right of the box (lines cross, the model learns
// their middle, one big step lands in front of the box, a few steps follow the bend), chapter 5 how pi0 and GR00T use it
// for the robot's next motion and the name of the method. One beat is one caption; nothing moves that the caption does
// not talk about. The captions use the lessons' voice: polite 합니다체.

const W = 800;
const H = 420;
const BEAT = 120; // frames one caption stays: four seconds

/** a 0..1 fade over the first `len` frames of beat `i` */
const beat = (f: number, i: number, len = 24) =>
  fade(f, i * BEAT, i * BEAT + len);

// ---------- the example: a route of five points around a box ----------

type Pt = [number, number];

// points are (offset from the box's centre line, height); the hand starts at the bottom (290) and ends at the top (60)
const SCRIBBLE: Pt[] = [
  [70, 270],
  [-30, 226],
  [52, 172],
  [-34, 116],
  [-60, 80],
];
const LEFT: Pt[] = [
  [0, 290],
  [-60, 238],
  [-80, 175],
  [-60, 112],
  [0, 60],
];
const RIGHT: Pt[] = LEFT.map(([x, y]) => [-x, y]);

type View = { cx: number; cy: number; sx: number; sy: number };
const place = (p: Pt, v: View): Pt => [
  v.cx + p[0] * v.sx,
  v.cy + (p[1] - 175) * v.sy,
];
const mix = (a: Pt[], b: Pt[], t: number): Pt[] =>
  a.map((p, i) => [p[0] + (b[i][0] - p[0]) * t, p[1] + (b[i][1] - p[1]) * t]);
const midpoint = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/** a smooth curve that passes near every point */
function smooth(pts: Pt[]) {
  const last = pts.length - 1;
  let d = `M ${pts[0][0]} ${pts[0][1]} L ${midpoint(pts[0], pts[1]).join(" ")}`;
  for (let i = 1; i < last; i++)
    d += ` Q ${pts[i][0]} ${pts[i][1]} ${midpoint(pts[i], pts[i + 1]).join(" ")}`;
  return `${d} L ${pts[last][0]} ${pts[last][1]}`;
}

function Route({
  pts,
  view,
  color,
  width = 3,
  opacity = 1,
  dots = false,
}: {
  pts: Pt[];
  view: View;
  color: string;
  width?: number;
  opacity?: number;
  dots?: boolean;
}) {
  const sp = pts.map((p) => place(p, view));
  return (
    <g opacity={opacity}>
      <path
        d={smooth(sp)}
        fill="none"
        stroke={color}
        strokeWidth={width}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {dots &&
        sp.map((p, i) => (
          <circle key={i} cx={p[0]} cy={p[1]} r={5} fill={color} />
        ))}
    </g>
  );
}

function BoxMark({ view, opacity = 1 }: { view: View; opacity?: number }) {
  const [x, y] = place([0, 175], view);
  const size = 56 * Math.min(1, view.sy / 0.9);
  return (
    <g opacity={opacity}>
      <rect
        x={x - size / 2}
        y={y - size / 2}
        width={size}
        height={size}
        rx={4}
        fill={ANIM.object}
      />
      {size > 40 && (
        <text
          x={x}
          y={y + 5}
          textAnchor="middle"
          fill={ANIM.bg}
          fontSize={14}
          fontWeight={600}
        >
          상자
        </text>
      )}
    </g>
  );
}

/** the arrow from each point of `from` toward its point in `to`, `share` of the way */
function Moves({
  from,
  to,
  view,
  share,
  opacity = 1,
  color = ANIM.accent,
}: {
  from: Pt[];
  to: Pt[];
  view: View;
  share: number;
  opacity?: number;
  color?: string;
}) {
  return (
    <g opacity={opacity}>
      {from.map((p, i) => {
        const a = place(p, view);
        const b = place(
          [p[0] + (to[i][0] - p[0]) * share, p[1] + (to[i][1] - p[1]) * share],
          view,
        );
        return (
          <Arrow
            key={i}
            d={line(a[0], a[1], b[0], b[1])}
            t={1}
            color={color}
            width={2.5}
          />
        );
      })}
    </g>
  );
}

// ---------- chapter 1: the slow way ----------

const SLOW_BEATS = 5;

function Slow({ f }: { f: number }) {
  const center: View = { cx: 400, cy: 185, sx: 2.2, sy: 0.9 };
  const early = 1 - fade(f, 2 * BEAT - 14, 2 * BEAT);
  const second = beat(f, 1, 30);
  const panels = beat(f, 2) * (1 - fade(f, 3 * BEAT - 14, 3 * BEAT));
  const left: View = { cx: 190, cy: 185, sx: 1.5, sy: 0.9 };
  const right: View = { cx: 610, cy: 185, sx: 1.5, sy: 0.9 };
  const rowOn = beat(f, 3);
  const MINI_X = [100, 300, 500, 700];
  const mini = (cx: number): View => ({ cx, cy: 165, sx: 0.6, sy: 0.6 });
  const squeeze = beat(f, 4);
  const arrowIn = fade(f, 2 * BEAT + 40, 2 * BEAT + 80);
  const startMark = place(LEFT[0], center);
  const goalMark = place(LEFT[4], center);
  return (
    <>
      <svg
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        style={{ position: "absolute", left: 0, top: 0 }}
      >
        <g opacity={early}>
          <BoxMark view={center} opacity={beat(f, 0, 20)} />
          <Route
            pts={LEFT}
            view={center}
            color={ANIM.accent}
            opacity={beat(f, 0, 40)}
          />
          <Route
            pts={RIGHT}
            view={center}
            color={ANIM.accent}
            opacity={second}
          />
          <text
            x={startMark[0] + 14}
            y={startMark[1] + 5}
            fill={ANIM.muted}
            fontSize={14}
            opacity={beat(f, 0, 40)}
          >
            출발
          </text>
          <text
            x={goalMark[0] + 14}
            y={goalMark[1] + 5}
            fill={ANIM.muted}
            fontSize={14}
            opacity={beat(f, 0, 40)}
          >
            도착
          </text>
        </g>
        <g opacity={panels}>
          <BoxMark view={left} />
          <Route pts={SCRIBBLE} view={left} color={ANIM.muted} />
          <text
            x={190}
            y={62}
            textAnchor="middle"
            fill={ANIM.muted}
            fontSize={15}
          >
            낙서
          </text>
          <BoxMark view={right} />
          <Route pts={LEFT} view={right} color={ANIM.accent} />
          <text
            x={610}
            y={62}
            textAnchor="middle"
            fill={ANIM.accent}
            fontSize={15}
          >
            정답 길
          </text>
          <Arrow d={line(340, 190, 460, 190)} t={arrowIn} color={ANIM.text} />
          <text
            x={400}
            y={176}
            textAnchor="middle"
            fill={ANIM.text}
            fontSize={15}
            opacity={arrowIn}
          >
            고치기
          </text>
        </g>
        <g opacity={rowOn * (1 - fade(f, 5 * BEAT, 5 * BEAT + 1))}>
          {MINI_X.map((cx, i) => {
            const dim = i === 1 || i === 2 ? 1 - 0.85 * squeeze : 1;
            return (
              <g key={cx} opacity={dim}>
                <BoxMark view={mini(cx)} />
                <Route
                  pts={mix(SCRIBBLE, LEFT, i / 3)}
                  view={mini(cx)}
                  color={
                    i === 3 ? ANIM.accent : i === 0 ? ANIM.muted : ANIM.text
                  }
                  width={2.5}
                />
                {i < 3 && (
                  <Arrow
                    d={line(cx + 62, 165, cx + 138, 165)}
                    t={1}
                    color={ANIM.muted}
                    width={1.5}
                  />
                )}
              </g>
            );
          })}
          <g opacity={squeeze}>
            <Arrow
              d={arc(130, 100, 670, 100, -70)}
              t={fade(f, 4 * BEAT + 20, 4 * BEAT + 70)}
              color={ANIM.accent}
            />
            <text
              x={400}
              y={72}
              textAnchor="middle"
              fill={ANIM.accent}
              fontSize={16}
            >
              몇 걸음
            </text>
          </g>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          {
            from: 0 * BEAT,
            text: "로봇 손이 상자를 비켜 지나가는 길을 만들어야 합니다",
          },
          {
            from: 1 * BEAT,
            text: "사람의 시연에는 상자를 왼쪽으로 돌아간 길도, 오른쪽으로 돌아간 길도 있습니다",
          },
          {
            from: 2 * BEAT,
            text: "모델은 아무렇게나 그린 낙서에서 출발해, 그 낙서를 이런 길로 고쳐 갑니다",
          },
          {
            from: 3 * BEAT,
            text: "예전 방법은 낙서를 아주 조금씩, 여러 번에 나눠 고칩니다",
          },
          {
            from: 4 * BEAT,
            text: "그런데 로봇은 기다릴 틈이 없으니, 몇 걸음 만에 길이 나오면 좋겠지요",
          },
        ]}
      />
    </>
  );
}

// ---------- chapter 2: learning along straight lines ----------

const LINE_BEATS = 6;
const WIDE: View = { cx: 400, cy: 185, sx: 2.4, sy: 0.9 };

function Straight({ f }: { f: number }) {
  const together = beat(f, 0, 30);
  const joined = fade(f, BEAT + 10, BEAT + 60);
  const sweep = fade(f, 2 * BEAT + 10, 2 * BEAT + 100);
  const tMix = fade(f, 3 * BEAT + 20, 3 * BEAT + 100);
  const mixT = f < 3 * BEAT ? 0.15 + 0.7 * sweep : 0.2 + 0.6 * tMix;
  const first = 1 - fade(f, 4 * BEAT - 14, 4 * BEAT);
  const second = beat(f, 4);
  const panelA: View = { cx: 150, cy: 185, sx: 1.4, sy: 0.8 };
  const panelB: View = { cx: 650, cy: 185, sx: 1.4, sy: 0.8 };
  const half = mix(SCRIBBLE, LEFT, 0.5);
  const pull = SCRIBBLE.map(
    (p, i) => [LEFT[i][0] - p[0], LEFT[i][1] - p[1]] as Pt,
  );
  const miss: Pt[] = [
    [10, -8],
    [-14, 6],
    [8, 12],
    [-6, -10],
    [12, 4],
  ];
  const guess = beat(f, 4, 40);
  const correct = fade(f, 5 * BEAT + 10, 5 * BEAT + 50);
  const cur = mix(SCRIBBLE, LEFT, mixT);
  return (
    <>
      <svg
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        style={{ position: "absolute", left: 0, top: 0 }}
      >
        <g opacity={first}>
          <BoxMark view={WIDE} />
          <g opacity={f < 2 * BEAT ? 1 : 0.4}>
            <Route
              pts={SCRIBBLE}
              view={WIDE}
              color={ANIM.muted}
              dots
              opacity={together}
            />
            <Route
              pts={LEFT}
              view={WIDE}
              color={ANIM.accent}
              dots
              opacity={together}
            />
          </g>
          <g opacity={together}>
            <line
              x1={46}
              y1={72}
              x2={76}
              y2={72}
              stroke={ANIM.muted}
              strokeWidth={3}
            />
            <text x={84} y={77} fill={ANIM.muted} fontSize={14}>
              낙서
            </text>
            <line
              x1={46}
              y1={96}
              x2={76}
              y2={96}
              stroke={ANIM.accent}
              strokeWidth={3}
            />
            <text x={84} y={101} fill={ANIM.accent} fontSize={14}>
              정답 길
            </text>
          </g>
          {SCRIBBLE.map((p, i) => {
            const a = place(p, WIDE);
            const b = place(LEFT[i], WIDE);
            return (
              <Arrow
                key={i}
                d={line(a[0], a[1], b[0], b[1])}
                t={joined}
                color={ANIM.muted}
                width={1.5}
                head={false}
              />
            );
          })}
          {f >= 2 * BEAT && (
            <>
              <Route pts={cur} view={WIDE} color={ANIM.text} width={3.5} dots />
              {f >= 2 * BEAT && f < 3 * BEAT && (
                <g opacity={beat(f, 2)}>
                  <line
                    x1={260}
                    y1={50}
                    x2={540}
                    y2={50}
                    stroke={ANIM.border}
                    strokeWidth={3}
                    strokeLinecap="round"
                  />
                  <circle
                    cx={260 + 280 * mixT}
                    cy={50}
                    r={7}
                    fill={ANIM.text}
                  />
                  <text
                    x={250}
                    y={55}
                    textAnchor="end"
                    fill={ANIM.muted}
                    fontSize={13}
                  >
                    낙서
                  </text>
                  <text x={550} y={55} fill={ANIM.accent} fontSize={13}>
                    정답
                  </text>
                </g>
              )}
            </>
          )}
          {f >= 3 * BEAT && (
            <g opacity={beat(f, 3)}>
              {cur.map((p, i) => {
                const a = place(p, WIDE);
                const dx = pull[i][0] * WIDE.sx * 0.3;
                const dy = pull[i][1] * WIDE.sy * 0.3;
                return (
                  <Arrow
                    key={i}
                    d={line(a[0], a[1], a[0] + dx, a[1] + dy)}
                    t={1}
                    color={ANIM.accent}
                    width={3}
                  />
                );
              })}
            </g>
          )}
        </g>
        <g opacity={second}>
          <BoxMark view={panelA} />
          <Route pts={half} view={panelA} color={ANIM.text} width={3} dots />
          <text
            x={150}
            y={62}
            textAnchor="middle"
            fill={ANIM.muted}
            fontSize={14}
          >
            섞인 길
          </text>
          <Arrow
            d={line(236, 175, 318, 175)}
            t={guess}
            color={ANIM.muted}
            width={1.5}
          />
          <Chip
            x={324}
            y={140}
            w={92}
            h={70}
            label="모델"
            size={20}
            lit={guess}
          />
          <Arrow
            d={line(422, 175, 560, 175)}
            t={fade(f, 4 * BEAT + 40, 4 * BEAT + 80)}
            color={ANIM.muted}
            width={1.5}
          />
          <BoxMark view={panelB} />
          <Route pts={half} view={panelB} color={ANIM.border} width={3} />
          <text
            x={650}
            y={62}
            textAnchor="middle"
            fill={ANIM.muted}
            fontSize={14}
          >
            점마다 어느 쪽으로, 얼마나 빨리
          </text>
          <g opacity={fade(f, 4 * BEAT + 70, 4 * BEAT + 100)}>
            {half.map((p, i) => {
              const a = place(p, panelB);
              const dx = pull[i][0] * panelB.sx * 0.3 + miss[i][0];
              const dy = pull[i][1] * panelB.sy * 0.3 + miss[i][1];
              return (
                <Arrow
                  key={i}
                  d={line(a[0], a[1], a[0] + dx, a[1] + dy)}
                  t={1}
                  color={ANIM.muted}
                  width={2.5}
                />
              );
            })}
          </g>
          <g opacity={correct}>
            {half.map((p, i) => {
              const a = place(p, panelB);
              return (
                <Arrow
                  key={i}
                  d={line(
                    a[0],
                    a[1],
                    a[0] + pull[i][0] * panelB.sx * 0.3,
                    a[1] + pull[i][1] * panelB.sy * 0.3,
                  )}
                  t={1}
                  color={ANIM.accent}
                  width={2.5}
                />
              );
            })}
            <line
              x1={560}
              y1={284}
              x2={590}
              y2={284}
              stroke={ANIM.accent}
              strokeWidth={3}
            />
            <text x={598} y={289} fill={ANIM.accent} fontSize={13}>
              정답
            </text>
            <line
              x1={650}
              y1={284}
              x2={680}
              y2={284}
              stroke={ANIM.muted}
              strokeWidth={3}
            />
            <text x={688} y={289} fill={ANIM.muted} fontSize={13}>
              모델이 낸 값
            </text>
          </g>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          {
            from: 0 * BEAT,
            text: "배우는 방법은 이렇습니다. 낙서 하나와 정답 길 하나를 짝지어 놓습니다",
          },
          { from: 1 * BEAT, text: "짝이 된 점끼리 곧은 선으로 잇습니다" },
          {
            from: 2 * BEAT,
            text: "그 선 위의 어느 지점이든, 낙서와 정답이 그만큼 섞인 길이 하나 생깁니다",
          },
          {
            from: 3 * BEAT,
            text: "선 위에서는 점이 가야 할 방향과 빠르기가 어디서나 같습니다",
          },
          {
            from: 4 * BEAT,
            text: "모델에게 섞인 길을 보여 주고, 점마다 어느 쪽으로 얼마나 빨리 갈지 묻습니다",
          },
          {
            from: 5 * BEAT,
            text: "정답과 다르면 그 차이만큼 모델을 고칩니다. 이것을 수없이 되풀이합니다",
          },
        ]}
      />
    </>
  );
}

// ---------- chapter 3: making a route by walking ----------

const WALK_BEATS = 5;
const WALK: View = { cx: 320, cy: 185, sx: 2.2, sy: 0.9 };
const STEP_END = [BEAT + 70, 2 * BEAT + 55, 2 * BEAT + 110, 3 * BEAT + 70];

function Walk({ f }: { f: number }) {
  const t =
    0.25 *
    (fade(f, BEAT + 10, BEAT + 70) +
      fade(f, 2 * BEAT + 10, 2 * BEAT + 55) +
      fade(f, 2 * BEAT + 65, 2 * BEAT + 110) +
      fade(f, 3 * BEAT + 10, 3 * BEAT + 70));
  const cur = mix(SCRIBBLE, LEFT, t);
  const arrows = beat(f, 1) * (1 - fade(f, 4 * BEAT - 20, 4 * BEAT));
  const old = beat(f, 4);
  return (
    <>
      <svg
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        style={{ position: "absolute", left: 0, top: 0 }}
      >
        <BoxMark view={WALK} />
        {[0, 0.25, 0.5, 0.75].map((g) => (
          <Route
            key={g}
            pts={mix(SCRIBBLE, LEFT, g)}
            view={WALK}
            color={ANIM.muted}
            width={2}
            opacity={t > g + 0.02 ? 0.35 : 0}
          />
        ))}
        <Route
          pts={cur}
          view={WALK}
          color={t > 0.99 ? ANIM.accent : ANIM.text}
          width={3.5}
          dots
          opacity={beat(f, 0, 30)}
        />
        <Moves
          from={cur}
          to={LEFT}
          view={WALK}
          share={0.25}
          opacity={t > 0.99 ? 0 : arrows}
        />
        <text
          x={680}
          y={62}
          textAnchor="middle"
          fill={ANIM.muted}
          fontSize={13}
          opacity={beat(f, 1)}
        >
          모델을 부른 횟수
        </text>
        <g opacity={old}>
          <text
            x={640}
            y={88}
            textAnchor="middle"
            fill={ANIM.accent}
            fontSize={13}
          >
            지금
          </text>
          <text
            x={730}
            y={88}
            textAnchor="middle"
            fill={ANIM.muted}
            fontSize={13}
          >
            예전
          </text>
        </g>
        {[0, 1, 2, 3].map((k) => (
          <circle
            key={k}
            cx={640}
            cy={110 + k * 38}
            r={9}
            fill={ANIM.accent}
            fillOpacity={fade(f, STEP_END[k] - 10, STEP_END[k])}
            stroke={ANIM.border}
            strokeWidth={1.5}
            opacity={beat(f, 1)}
          />
        ))}
        <g opacity={old}>
          {Array.from({ length: 12 }, (_, i) => (
            <circle
              key={i}
              cx={730}
              cy={110 + i * 16}
              r={4}
              fill={ANIM.muted}
            />
          ))}
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          {
            from: 0 * BEAT,
            text: "이제 길을 새로 만들어 봅시다. 출발은 아무렇게나 그린 낙서입니다",
          },
          {
            from: 1 * BEAT,
            text: "모델이 알려 준 방향과 빠르기대로 한 걸음 갑니다",
          },
          {
            from: 2 * BEAT,
            text: "도착한 자리에서 다시 물어보고, 알려 준 대로 또 걷습니다",
          },
          {
            from: 3 * BEAT,
            text: "선이 곧아서 걸음이 커도 정답 길 가까이 닿습니다",
          },
          {
            from: 4 * BEAT,
            text: "걸음마다 모델을 한 번씩 부르니, 걸음이 적을수록 길이 빨리 나옵니다",
          },
        ]}
      />
    </>
  );
}

// ---------- chapter 4: crossing lines ----------

const CROSS_BEATS = 7;
const DOTS_X = [240, 320, 480, 560];
const BOTTOM = 285;
const TOP = 114;
const LEFT_X = 250;
const RIGHT_X = 550;
const RANDOM_PAIR = [RIGHT_X, LEFT_X, RIGHT_X, LEFT_X];
const FLOW = [
  { c1: [352, 235], c2: [300, 190], end: LEFT_X },
  { c1: [376, 235], c2: [345, 190], end: LEFT_X },
  { c1: [424, 235], c2: [455, 190], end: RIGHT_X },
  { c1: [448, 235], c2: [500, 190], end: RIGHT_X },
];
const curve = (i: number) => {
  const c = FLOW[i];
  return `M ${DOTS_X[i]} ${BOTTOM} C ${c.c1[0]} ${c.c1[1]}, ${c.c2[0]} ${c.c2[1]}, ${c.end} ${TOP}`;
};
const curveAt = (i: number, u: number): Pt => {
  const c = FLOW[i];
  const p = [[DOTS_X[i], BOTTOM], c.c1, c.c2, [c.end, TOP]];
  const w = [(1 - u) ** 3, 3 * u * (1 - u) ** 2, 3 * u ** 2 * (1 - u), u ** 3];
  return [
    p.reduce((s, q, k) => s + q[0] * w[k], 0),
    p.reduce((s, q, k) => s + q[1] * w[k], 0),
  ];
};

function Cross({ f }: { f: number }) {
  const two = 1 - fade(f, BEAT - 14, BEAT);
  const centre: View = { cx: 400, cy: 185, sx: 2.2, sy: 0.9 };
  const diagram = fade(f, BEAT, BEAT + 24);
  const lines = (1 - fade(f, 4 * BEAT - 10, 4 * BEAT + 10)) * 1;
  const ring = beat(f, 2);
  const average = beat(f, 3, 40);
  const curves = Math.max(
    beat(f, 4, 40) * (1 - fade(f, 5 * BEAT - 10, 5 * BEAT)),
    fade(f, 6 * BEAT, 6 * BEAT + 20) * 0.6,
  );
  const straight = beat(f, 5) * (1 - fade(f, 6 * BEAT - 14, 6 * BEAT));
  const stepsLine = fade(f, 6 * BEAT + 30, 6 * BEAT + 90);
  const steps = [0, 0.25, 0.5, 0.75, 1].map((u) => curveAt(3, u));
  return (
    <>
      <svg
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        style={{ position: "absolute", left: 0, top: 0 }}
      >
        <g opacity={two}>
          <BoxMark view={centre} opacity={beat(f, 0, 20)} />
          <Route
            pts={LEFT}
            view={centre}
            color={ANIM.accent}
            opacity={beat(f, 0, 30)}
          />
          <Route
            pts={RIGHT}
            view={centre}
            color={ANIM.accent}
            opacity={beat(f, 0, 30)}
          />
          <text
            x={110}
            y={180}
            textAnchor="middle"
            fill={ANIM.muted}
            fontSize={14}
            opacity={beat(f, 0, 30)}
          >
            왼쪽으로
          </text>
          <text
            x={110}
            y={202}
            textAnchor="middle"
            fill={ANIM.muted}
            fontSize={14}
            opacity={beat(f, 0, 30)}
          >
            비켜 간 시연
          </text>
          <text
            x={690}
            y={180}
            textAnchor="middle"
            fill={ANIM.muted}
            fontSize={14}
            opacity={beat(f, 0, 30)}
          >
            오른쪽으로
          </text>
          <text
            x={690}
            y={202}
            textAnchor="middle"
            fill={ANIM.muted}
            fontSize={14}
            opacity={beat(f, 0, 30)}
          >
            비켜 간 시연
          </text>
        </g>
        <g opacity={diagram}>
          <Chip
            x={LEFT_X - 85}
            y={TOP - 44}
            w={170}
            h={44}
            size={15}
            label="왼쪽으로 비켜 감"
          />
          <Chip
            x={RIGHT_X - 85}
            y={TOP - 44}
            w={170}
            h={44}
            size={15}
            label="오른쪽으로 비켜 감"
          />
          {DOTS_X.map((x) => (
            <circle key={x} cx={x} cy={BOTTOM} r={7} fill={ANIM.muted} />
          ))}
          <text
            x={DOTS_X[0] - 18}
            y={BOTTOM + 5}
            textAnchor="end"
            fill={ANIM.muted}
            fontSize={13}
          >
            낙서에서 출발
          </text>
          <g opacity={lines}>
            {DOTS_X.map((x, i) => (
              <Arrow
                key={x}
                d={line(x, BOTTOM - 8, RANDOM_PAIR[i], TOP + 2)}
                t={fade(f, BEAT + 10 + i * 8, BEAT + 50 + i * 8)}
                color={ANIM.muted}
                width={1.8}
                head={false}
              />
            ))}
            <g opacity={ring}>
              <circle
                cx={400}
                cy={197}
                r={14}
                fill="none"
                stroke={ANIM.accent}
                strokeWidth={2.5}
              />
              <Arrow
                d={line(412, 190, 462, 162)}
                t={fade(f, 2 * BEAT + 20, 2 * BEAT + 60)}
                color={ANIM.accent}
              />
              <Arrow
                d={line(388, 190, 338, 162)}
                t={fade(f, 2 * BEAT + 40, 2 * BEAT + 80)}
                color={ANIM.accent}
              />
            </g>
            <g opacity={average}>
              <text
                x={400}
                y={240}
                textAnchor="middle"
                fill={ANIM.text}
                fontSize={14}
                stroke={ANIM.bg}
                strokeWidth={4}
                paintOrder="stroke"
              >
                모델은 이 자리만 봅니다
              </text>
              <Arrow
                d={line(400, 178, 400, 126)}
                t={average}
                color={ANIM.object}
                width={3.5}
              />
            </g>
          </g>
          <g opacity={curves}>
            {DOTS_X.map((x, i) => (
              <Arrow
                key={x}
                d={curve(i)}
                t={1}
                color={ANIM.accent}
                width={2.5}
                head={false}
              />
            ))}
          </g>
          <g opacity={straight}>
            <rect
              x={375}
              y={74}
              width={50}
              height={36}
              rx={4}
              fill={ANIM.object}
            />
            <text
              x={400}
              y={97}
              textAnchor="middle"
              fill={ANIM.bg}
              fontSize={14}
              fontWeight={600}
            >
              상자
            </text>
            {DOTS_X.map((x, i) => (
              <Arrow
                key={x}
                d={line(x, BOTTOM - 8, 400, 118)}
                t={fade(f, 5 * BEAT + 10 + i * 6, 5 * BEAT + 60 + i * 6)}
                color={ANIM.object}
                width={2.5}
              />
            ))}
          </g>
          <g opacity={fade(f, 6 * BEAT + 20, 6 * BEAT + 40)}>
            <path
              d={`M ${steps.map((p) => p.join(" ")).join(" L ")}`}
              fill="none"
              stroke={ANIM.text}
              strokeWidth={3.5}
              strokeLinejoin="round"
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={1 - stepsLine}
            />
            {steps.map((p, i) => (
              <circle
                key={i}
                cx={p[0]}
                cy={p[1]}
                r={5}
                fill={ANIM.text}
                opacity={fade(
                  f,
                  6 * BEAT + 30 + i * 12,
                  6 * BEAT + 40 + i * 12,
                )}
              />
            ))}
          </g>
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          {
            from: 0 * BEAT,
            text: "정답 길이 둘이면 낙서는 둘 중 아무 길과나 짝이 됩니다",
          },
          {
            from: 1 * BEAT,
            text: "짝을 아무렇게나 지으면 곧은 선들이 서로 엇갈립니다",
          },
          {
            from: 2 * BEAT,
            text: "엇갈린 자리에서는 한 선은 왼쪽으로, 다른 선은 오른쪽으로 가라고 합니다",
          },
          {
            from: 3 * BEAT,
            text: "모델은 어느 선인지 모르니, 두 정답의 가운데로 가라고 배웁니다",
          },
          {
            from: 4 * BEAT,
            text: "그래서 모델이 만든 길은 엇갈리지 않고, 가운데 근처에서 휘어 한쪽으로 갈립니다",
          },
          {
            from: 5 * BEAT,
            text: "한 걸음에 가려 하면 가운데로 쭉 가서, 상자 정면에 닿습니다",
          },
          {
            from: 6 * BEAT,
            text: "몇 걸음으로 나누면 휘는 곳을 따라가서 한쪽 길에 닿습니다",
          },
        ]}
      />
    </>
  );
}

// ---------- chapter 5: the robot ----------

const ROBOT_BEATS = 7;
const GRID = { x: 50, y: 100, cols: 4, rows: 3, cell: 30 };
const ROUTE: View = { cx: 600, cy: 185, sx: 1.7, sy: 0.9 };

function polylineAt(pts: Pt[], u: number): Pt {
  const s = Math.min(Math.max(u, 0), 1) * (pts.length - 1);
  const i = Math.min(Math.floor(s), pts.length - 2);
  const r = s - i;
  return [
    pts[i][0] + (pts[i + 1][0] - pts[i][0]) * r,
    pts[i][1] + (pts[i + 1][1] - pts[i][1]) * r,
  ];
}

function Robot({ f }: { f: number }) {
  const scene = 1 - fade(f, 5 * BEAT - 14, 5 * BEAT);
  const t =
    0.25 *
    (fade(f, 3 * BEAT + 10, 3 * BEAT + 30) +
      fade(f, 3 * BEAT + 36, 3 * BEAT + 56) +
      fade(f, 3 * BEAT + 62, 3 * BEAT + 82) +
      fade(f, 3 * BEAT + 88, 3 * BEAT + 108));
  const cur = mix(SCRIBBLE, LEFT, t);
  const hand = polylineAt(
    LEFT.map((p) => place(p, ROUTE)),
    fade(f, 4 * BEAT + 10, 4 * BEAT + 100),
  );
  const compare = beat(f, 5) * (1 - fade(f, 6 * BEAT - 14, 6 * BEAT));
  const name = beat(f, 6, 30);
  return (
    <>
      <svg
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        style={{ position: "absolute", left: 0, top: 0 }}
      >
        <g opacity={scene}>
          <g opacity={beat(f, 0, 30)}>
            <text
              x={110}
              y={90}
              textAnchor="middle"
              fill={ANIM.muted}
              fontSize={14}
            >
              카메라 사진
            </text>
            {Array.from({ length: GRID.rows }, (_, r) =>
              Array.from({ length: GRID.cols }, (_, c) => (
                <rect
                  key={`${r}${c}`}
                  x={GRID.x + c * GRID.cell + 1}
                  y={GRID.y + r * GRID.cell + 1}
                  width={GRID.cell - 2}
                  height={GRID.cell - 2}
                  rx={3}
                  fill={r === 1 && c === 2 ? ANIM.object : ANIM.card}
                  stroke={ANIM.border}
                />
              )),
            )}
            <Chip
              x={50}
              y={215}
              w={120}
              h={40}
              size={15}
              label="말로 한 지시"
            />
          </g>
          <g opacity={beat(f, 1, 30)}>
            <Arrow
              d={line(174, 150, 233, 172)}
              t={fade(f, BEAT + 10, BEAT + 50)}
              color={ANIM.muted}
              width={1.5}
            />
            <Arrow
              d={line(174, 232, 238, 204)}
              t={fade(f, BEAT + 20, BEAT + 60)}
              color={ANIM.muted}
              width={1.5}
            />
            <Chip
              x={240}
              y={145}
              w={110}
              h={70}
              size={24}
              label="π0"
              lit={0.5}
            />
          </g>
          <g opacity={beat(f, 2, 30)}>
            <Arrow
              d={line(356, 180, 452, 180)}
              t={fade(f, 2 * BEAT + 10, 2 * BEAT + 50)}
              color={ANIM.accent}
            />
            <text
              x={404}
              y={164}
              textAnchor="middle"
              fill={ANIM.muted}
              fontSize={13}
            >
              방향과 빠르기
            </text>
            <BoxMark view={ROUTE} />
            <Route
              pts={cur}
              view={ROUTE}
              color={t > 0.99 ? ANIM.accent : ANIM.text}
              width={3.5}
              dots
            />
          </g>
          <g opacity={beat(f, 4)}>
            <circle cx={hand[0]} cy={hand[1]} r={8} fill={ANIM.text} />
            <Arrow
              d={arc(600, 278, 110, 262, 30)}
              t={fade(f, 4 * BEAT + 60, 4 * BEAT + 110)}
              color={ANIM.accent}
            />
            <text
              x={355}
              y={272}
              textAnchor="middle"
              fill={ANIM.accent}
              fontSize={13}
              opacity={fade(f, 4 * BEAT + 80, 4 * BEAT + 110)}
            >
              새 사진으로 다시
            </text>
          </g>
        </g>
        <g opacity={compare}>
          <text x={240} y={84} fill={ANIM.muted} fontSize={13}>
            모델을 부르는 걸음
          </text>
          {[
            { label: "π0", y: 100, n: 10 },
            { label: "GR00T", y: 190, n: 4 },
          ].map((row, ri) => (
            <g key={row.label}>
              <Chip
                x={80}
                y={row.y}
                w={120}
                h={46}
                size={20}
                label={row.label}
              />
              {Array.from({ length: row.n }, (_, i) => (
                <rect
                  key={i}
                  x={240 + i * 34}
                  y={row.y + 10}
                  width={26}
                  height={26}
                  rx={5}
                  fill={ANIM.accent}
                  opacity={fade(
                    f,
                    5 * BEAT + 20 + ri * 50 + i * 4,
                    5 * BEAT + 34 + ri * 50 + i * 4,
                  )}
                />
              ))}
            </g>
          ))}
        </g>
        <g opacity={name}>
          <Chip
            x={260}
            y={96}
            w={280}
            h={64}
            size={28}
            label="flow matching"
            lit={1}
          />
          {[
            { x: 140, text: "낙서와 정답을 곧은 선으로 잇고" },
            { x: 400, text: "그 위의 속도를 맞히게 배워" },
            { x: 660, text: "몇 걸음만 걸어 길을 만든다" },
          ].map((item, i) => (
            <g
              key={item.x}
              opacity={fade(f, 6 * BEAT + 30 + i * 20, 6 * BEAT + 50 + i * 20)}
            >
              <Arrow
                d={line(400, 164, item.x, 214)}
                t={1}
                color={ANIM.border}
                width={1.5}
                head={false}
              />
              <text
                x={item.x}
                y={240}
                textAnchor="middle"
                fill={ANIM.text}
                fontSize={15}
              >
                {item.text}
              </text>
            </g>
          ))}
        </g>
      </svg>
      <Captions
        frame={f}
        items={[
          {
            from: 0 * BEAT,
            text: "로봇 모델 π0 는 카메라 사진과 말로 한 지시를 먼저 읽습니다",
          },
          {
            from: 1 * BEAT,
            text: "읽은 내용에 맞는, 앞으로 할 동작 한 묶음을 만들어야 합니다",
          },
          {
            from: 2 * BEAT,
            text: "출발은 낙서 같은 동작 묶음이고, 방향과 빠르기는 모델이 알려 줍니다",
          },
          {
            from: 3 * BEAT,
            text: "몇 걸음만 걸으면 낙서가 정답에 가까운 동작이 됩니다",
          },
          {
            from: 4 * BEAT,
            text: "로봇은 이 동작대로 움직이고, 다 가기 전에 새 사진으로 다음 동작을 만듭니다",
          },
          {
            from: 5 * BEAT,
            text: "사람 모양 로봇의 모델 GR00T 도 같은 방법이고, 걸음은 더 적게 씁니다",
          },
          {
            from: 6 * BEAT,
            text: "낙서와 정답을 곧은 선으로 잇고 그 속도를 맞히는 방법을 flow matching 이라 부릅니다",
          },
        ]}
      />
    </>
  );
}

const CHAPTERS = [
  { title: "느린 방법", beats: SLOW_BEATS, Scene: Slow },
  { title: "곧은 선", beats: LINE_BEATS, Scene: Straight },
  { title: "걸어서 만들기", beats: WALK_BEATS, Scene: Walk },
  { title: "엇갈리는 선", beats: CROSS_BEATS, Scene: Cross },
  { title: "로봇 모델", beats: ROBOT_BEATS, Scene: Robot },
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

export function FlowMatchingIntro() {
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
  component: FlowMatchingIntro,
  durationInFrames: CHAPTERS[CHAPTERS.length - 1].to,
  fps: 30,
  width: W,
  height: H,
  chapters: CHAPTERS.map((ch) => ({ title: ch.title, from: ch.from })),
};
