---
id: trajectory-generation
title: Trajectory Generation
branch: motion
requires: [inverse-kinematics, pid-control]
hours: 2
summary: 지나갈 자세의 목록에 시각을 붙여 관절 한계 안에서 움직이게 하는 계산입니다. path 와 trajectory, joint·Cartesian 보간, 사다리꼴·S-curve profile, cubic·quintic 다항식과 spline, 관절 동기화, TOTG·TOPP-RA 와 MoveIt 2 의 scaling factor 를 다룹니다.
papers:
  - title: "Time-Optimal Trajectory Generation for Path Following with Bounded Acceleration and Velocity"
    authors: Tobias Kunz, Mike Stilman
    year: 2012
    url: https://www.roboticsproceedings.org/rss08/p27.pdf
  - title: "A New Approach to Time-Optimal Path Parameterization based on Reachability Analysis"
    authors: Hung Pham, Quang-Cuong Pham
    year: 2018
    url: https://arxiv.org/abs/1707.07239
  - title: "Jerk-limited Real-time Trajectory Generation with Arbitrary Target States"
    authors: Lars Berscheid, Torsten Kröger
    year: 2021
    url: https://arxiv.org/abs/2105.04830
---

# Trajectory Generation

```animation
trajectory-generation-intro
```

MoveIt 2 에서 목표 자세를 정하고 plan 을 누르면 planner 가 장애물을 피해 지나갈 자세의 목록을 냅니다. 그런데 이 목록에는 언제 어느 자세에 있어야 하는지가 적혀 있지 않습니다.

관절 여섯 개는 저마다 최고 속도와 가속도가 다르고, 한계를 넘는 명령이 가면 driver 가 멈추거나 팔이 목표를 따라가지 못합니다. 모든 관절이 한계를 넘지 않으면서 같은 순간에 도착하고, 그러면서도 가장 빨리 끝나게 하려면 목록의 자세마다 시각을 어떻게 붙여야 할까요?

자세의 목록에 시각을 붙여 매 순간의 목표 자세를 정하는 일이 **trajectory generation** 입니다. MoveIt 2 는 planner 가 낸 경로에 TOTG(Time-Optimal Trajectory Generation)로 시각을 붙이고, TOTG 는 Kunz 와 Stilman 이 2012 년에 발표한 방법입니다. 공식 문서에는 TOTG 가 기본값이라고 적혀 있습니다.

이 강의는 관절 하나의 움직임에서 시작해 여러 관절, 꺾인 경로, MoveIt 2 의 설정 순서로 진행합니다.

## path 와 trajectory

**path** 는 로봇이 지나갈 자세를 이어 놓은 선이고, 시간 정보가 없습니다. 관절 각도를 모은 vector 를 $\mathbf q$ 라고 하면, path 위의 위치는 출발점에서 잰 거리 $s$ 하나로 정해지므로 $\mathbf q(s)$ 로 적습니다.

**trajectory** 는 시각 $t$ 마다 어느 자세에 있을지 정한 것이라 $\mathbf q(t)$ 로 적습니다. 둘을 잇는 것이 path 위 위치를 시각마다 정하는 함수 $s(t)$ 이고, $s(t)$ 를 정하면 $\mathbf q(t) = \mathbf q(s(t))$ 가 됩니다. Lynch 와 Park 의 Modern Robotics 는 $s(t)$ 를 time scaling 이라 하고, MoveIt 에서는 time parameterization 이라고 부릅니다.

![path 와 trajectory. 왼쪽은 joint 공간의 A 에서 B 로 가는 곧은 path 이고, 주황 점은 2.5 초 trajectory 에서 0.25 초마다 찍은 위치라 양 끝에서 촘촘하고 가운데에서 성기다. 오른쪽은 같은 path 를 2.5 초와 4.5 초에 지나는 두 trajectory 의 진행률이다](figures/tg-path-traj.svg)

위 그림의 path 는 두 관절을 $(0, 0)$ 에서 $(2, 1)$ rad 로 곧게 옮기는 선 하나입니다. 두 관절의 한계가 모두 최고 속도 1 rad/s, 가속도 2 rad/s² 라면 가장 빨리 지나는 시간이 2.5 초입니다(사다리꼴 절에서 계산합니다). 한계를 절반으로 줄이면 4.5 초가 됩니다(MoveIt 절의 표).

0.25 초마다 찍은 점이 처음과 끝에서 촘촘한 것은 정지 상태에서 천천히 출발해 천천히 멈추기 때문입니다. 장애물을 피하는 일은 path 를 찾을 때 이미 끝났으므로, trajectory generation 은 그 선을 벗어나지 않으면서 관절의 속도·가속도 한계만 따져 얼마나 빨리 지날지 정합니다.

## joint space 보간과 Cartesian 보간

두 자세 사이는 joint space 보간이나 Cartesian 보간으로 잇습니다. joint space 보간은 관절 각도를 시작값에서 끝값까지 같은 진행률로 움직이고, Cartesian 보간은 손끝(end effector, 줄여서 eef)을 공간에서 곧은 선으로 움직입니다.

joint space 보간은 관절마다 식 하나로 계산이 끝나고 관절 한계를 확인하기 쉽지만, 손끝은 휘어진 길을 갑니다. 얼마나 휠까요? 위팔과 아래팔이 각각 0.2 m 인 2 관절 팔의 어깨를 원점에 두고, 손끝이 $(0.2, 0.2)$ m 에서 $(0.2, 0)$ m 까지 수직으로 내려가는 경우를 보겠습니다(가로 $x$, 높이 $z$). 두 끝 자세의 관절 각도(가로축에서 잰 어깨 각도와, 위팔 방향에서 잰 팔꿈치의 상대 각도. 두 해 가운데 팔꿈치 각도가 양수인 해를 고름)는 $(0°, 90°)$ 와 $(-60°, 120°)$ 이고, 둘을 평균한 $(-30°, 105°)$ 로 FK 를 풀면 손끝은 $x = 0.225$ m 에 있어서, 수직선에서 앞으로 2.5 cm 벗어납니다.

Cartesian 보간은 손끝의 곧은 선을 잘게 나누고 나눈 점마다 IK 를 풀어 관절 각도를 구합니다. MoveIt 의 `computeCartesianPath` 는 이 일을 하는 함수이고, 선을 `eef_step`(튜토리얼 값 0.01 m) 간격으로 나눕니다. 위치는 직선 위에서 고르게 나누고 손의 방향은 [Rigid Transforms](../transforms/README.md) 에서 본 slerp 로 보간합니다. 점마다 IK 를 풀기 때문에 아래 문제가 생깁니다.

- 중간 점에 IK 해가 없을 수 있습니다. 팔이 닿지 않거나 관절 한계에 걸리면 `computeCartesianPath` 는 거기서 멈추고, 목표 경로를 어디까지 만들었는지를 0 ~ 1 의 비율로 알려 줍니다
- 이웃한 두 점의 IK 해가 elbow-up 과 elbow-down 처럼 다른 갈래로 바뀌면 손끝은 조금 움직였는데 관절은 크게 움직입니다. elbow-up 은 팔꿈치가 위로 솟은 자세이고, elbow-down 은 아래로 처진 자세입니다([Inverse Kinematics](../inverse-kinematics/README.md)). MoveIt 은 관절 공간에서 이런 jump 가 있는지 검사하는 기능이 있지만, 요청에 `jump_threshold` 를 0 보다 크게 줘야 켜지고 기본은 꺼져 있습니다
- 손끝 속도가 일정해도 singularity 에 다가갈수록 관절 속도가 한없이 커집니다

![Cartesian 직선과 singularity. 위에서 본 팔의 손목이 0.1 m/s 로 곧은 선을 지날 때 joint 1 의 각속도는 선이 축에서 0.1 m 떨어져 있으면 최대 1 rad/s 지만, 0.02 m 떨어져 있으면 최대 5 rad/s 로 FR3 joint 1 의 한계 2.62 rad/s 를 넘는다](figures/tg-cartesian.svg)

예를 들어 joint 1 의 최고 각속도가 2.62 rad/s 인 팔(Franka Research 3, FR3 의 joint 1 한계)을 생각하겠습니다. joint 1 은 바닥에 수직인 축으로 팔 전체를 돌립니다. 위에서 내려다볼 때 손목이 이 축에서 $d$ 만큼 떨어진 곧은 선을 속도 $v$ 로 지나가면, 손목이 축에 가장 가까워지는 순간 joint 1 의 각속도가 가장 큽니다.

그 순간 손목은 반지름 $d$ 인 원 위를 속도 $v$ 로 도는 것과 같습니다. 반지름 1 m 인 원을 1 m/s 로 돌면 1 rad/s 이므로, 반지름 $d$ 에서는 각속도가 $v \div d$ 입니다.

| 선과 축 사이 거리 $d$ | 0.1 m | 0.05 m | 0.02 m |
| --- | --- | --- | --- |
| joint 1 의 최대 각속도 ($v = 0.1$ m/s) | 1 rad/s | 2 rad/s | 5 rad/s |

2.62 rad/s 한계 안에서 손목을 0.1 m/s 로 움직이려면 선이 축에서 $0.1 \div 2.62 \approx 0.038$ m 보다 멀리 지나야 합니다.

선이 축을 정확히 지나면 $d = 0$ 이라 $v \div d$ 가 무한대입니다. 손목이 축 위를 지나는 순간 축 한쪽에서 반대쪽으로 넘어가므로, joint 1 이 순간적으로 180° 를 돌아야 하기 때문입니다.

손목이 축 위에 멈춰 있을 때는 반대로 joint 1 을 돌려도 손목 위치가 변하지 않습니다. 이 자세가 shoulder singularity 이고, Modern Robotics 6.1 절은 offset 이 없는(관절 축이 어긋남 없이 만나는) 6 관절 팔에서 손목 중심이 joint 1 축 위에 오는 자세를 singular configuration 의 예로 적었습니다.

[Inverse Kinematics](../inverse-kinematics/README.md) 에서 본 것처럼 singularity 에서는 Jacobian 의 rank(손끝이 움직일 수 있는 독립된 방향의 수)가 줄어, 손끝이 어느 한 방향으로 움직일 수 없게 됩니다. 그 근처에서 손끝을 조금 옮기려면 관절이 크게 움직여야 합니다.

그래서 Cartesian 경로가 singularity 근처를 지나면 그 구간의 속도를 줄이거나, 곧은 선이 꼭 필요하지 않은 구간은 joint space 보간으로 바꿉니다.

**확인 문제.** 손목이 0.2 m/s 로 joint 1 축에서 0.05 m 떨어진 곧은 선을 지날 때 joint 1 의 최대 각속도는 얼마일까요? 한계 2.62 rad/s 안에 들어갈까요?

<details><summary>답 보기</summary>

최대 각속도는 $v \div d = 0.2 \div 0.05 = 4$ rad/s 로 2.62 rad/s 를 넘습니다. 속도를 $2.62 \times 0.05 \approx 0.13$ m/s 아래로 줄이거나 선을 축에서 $0.2 \div 2.62 \approx 0.076$ m 보다 멀리 옮겨야 합니다.

</details>

## 사다리꼴 속도 profile

관절 하나를 정지 상태에서 각도 $d$ 만큼 옮겨 다시 세우는 가장 빠른 방법은 최대 가속도 $a_{\max}$ 로 속도를 올리고, 최고 속도 $v_{\max}$ 로 가다가, 최대 가속도로 줄여 멈추는 것입니다. 속도를 시간축 위에 그리면 사다리꼴이 되어서 **사다리꼴 속도 profile**(trapezoidal velocity profile)이라고 부릅니다.

각도 그래프는 등속 구간의 직선과 그 양 끝의 포물선으로 이뤄집니다. 가속하는 동안 각도가 시간의 제곱에 비례해 늘기 때문입니다. 그래서 일부 교과서(Spong 등)에서는 linear segment with parabolic blends(LSPB)라고도 부릅니다.

![사다리꼴 속도 profile. v_max = 1 rad/s, a_max = 2 rad/s² 인 관절이 2 rad 를 움직이면 0.5 초 가속, 1.5 초 등속, 0.5 초 감속으로 2.5 초가 걸린다. 0.32 rad 만 움직이면 최고 속도에 닿기 전에 감속해야 해서 꼭짓점 0.8 rad/s 의 삼각형이 되고 0.8 초가 걸린다](figures/tg-trapezoid.svg)

$v_{\max} = 1$ rad/s, $a_{\max} = 2$ rad/s² 인 관절을 2 rad 옮겨 봅시다. 속도 그래프 아래 넓이가 움직인 각도입니다.

| 구간 | 시간 | 움직인 각도 |
| --- | --- | --- |
| 가속 | $v_{\max} \div a_{\max} = 1 \div 2 = 0.5$ s | $\tfrac12 \times 2 \times 0.5^2 = 0.25$ rad |
| 등속 | $(2 - 0.25 - 0.25) \div 1 = 1.5$ s | 1.5 rad |
| 감속 | 0.5 s | 0.25 rad |
| 합 | 2.5 s | 2 rad |

전체 시간은 $T = d / v_{\max} + v_{\max} / a_{\max} = 2 + 0.5 = 2.5$ s 로 한 번에 구할 수도 있습니다.

같은 관절을 0.32 rad 만 옮기면 어떻게 될까요? 가속과 감속에만 0.25 + 0.25 = 0.5 rad 가 들어서 최고 속도에 닿지 못합니다. 움직일 각도가 $v_{\max}^2 / a_{\max} = 0.5$ rad 보다 작으면 속도는 꼭짓점에서 바로 내려오는 삼각형이 됩니다.

꼭짓점 속도는 $\sqrt{a_{\max} d} = \sqrt{2 \times 0.32} = 0.8$ rad/s 이고 전체 시간은 $2 \times 0.8 \div 2 = 0.8$ s 입니다. 짧은 이동에서는 최고 속도 한계가 시간에 영향을 주지 않고 가속도 한계만 시간을 정합니다.

실제 팔의 한계를 넣어 봅시다. FR3 의 joint 1 은 `franka_description` 의 `joint_limits.yaml` 에 최고 각속도가 2.62 rad/s 로 적혀 있습니다. Franka 의 제어 library `libfranka` 의 `rate_limiting.h` 는 FR3 의 관절 가속도 상한을 모든 관절 10 rad/s² 로 둡니다.

FR3 의 값으로 90°(1.571 rad)를 돌리면, 최고 속도에 닿는 데 $2.62 \div 10 = 0.262$ s 가 걸립니다. 1.571 rad 는 $2.62^2 \div 10 \approx 0.69$ rad 보다 길어서 사다리꼴이고, 전체 시간은 $1.571 \div 2.62 + 0.262 \approx 0.86$ s 입니다.

사다리꼴 profile 은 속도·가속도 한계를 꽉 채워 쓰므로 그 두 한계 아래에서는 가장 빠릅니다. 다만 가속도가 0 에서 2 rad/s² 로, 다시 2 에서 0 으로 한순간에 바뀝니다.

<details><summary><b>심화: 사다리꼴 profile 의 일반식</b></summary>

$d \ge v_{\max}^2 / a_{\max}$ 이면 사다리꼴이고 시간 $t$ 의 각도는 세 구간으로 나눠 씁니다. $t_a = v_{\max}/a_{\max}$, $T = d/v_{\max} + t_a$ 입니다.

$$
q(t) = \begin{cases} \tfrac12 a_{\max} t^2 & 0 \le t \le t_a \\ v_{\max}\,(t - \tfrac12 t_a) & t_a \le t \le T - t_a \\ d - \tfrac12 a_{\max} (T - t)^2 & T - t_a \le t \le T \end{cases}
$$

$d < v_{\max}^2 / a_{\max}$ 이면 등속 구간이 없어지고 $t_a = \sqrt{d / a_{\max}}$, $T = 2t_a$ 입니다. 가운데 줄에 $t = t_a$ 를 넣으면 $v_{\max} t_a / 2 = \tfrac12 a_{\max} t_a^2$ 로 첫 줄과 이어지는 것을 확인할 수 있습니다.

</details>

**확인 문제.** $v_{\max} = 1$ rad/s, $a_{\max} = 2$ rad/s² 인 관절을 0.18 rad 옮깁니다. profile 의 모양, 꼭짓점 속도, 걸리는 시간은 얼마일까요?

<details><summary>답 보기</summary>

$v_{\max}^2 / a_{\max} = 1 \div 2 = 0.5$ rad 보다 짧으므로 삼각형입니다. 꼭짓점 속도는 $\sqrt{2 \times 0.18} = \sqrt{0.36} = 0.6$ rad/s 이고, 가속 시간이 $0.6 \div 2 = 0.3$ s 라서 전체 시간은 $2 \times 0.3 = 0.6$ s 입니다.

</details>

## jerk 제한과 S-curve

가속도가 1초에 변하는 양을 **jerk** 라고 합니다. 사다리꼴 profile 에서는 가속도가 계단처럼 바뀌어서 그 순간의 jerk 가 무한대입니다.

motor 가 만드는 torque 가 계단처럼 바뀌면 탄성이 있는 감속기와 link 가 흔들리고, 그 흔들림이 팔 끝에 진동으로 남습니다. Ruckig 논문에 따르면 Franka 로봇은 내부 controller 에서 jerk 를 감시하다가 가속도가 불연속이면 동작을 종료합니다. `libfranka` 의 `rate_limiting.h` 는 FR3 의 관절 jerk 상한을 모든 관절 5000 rad/s³ 로 둡니다.

jerk 를 $j_{\max}$ 로 제한하면 가속도가 0 에서 $a_{\max}$ 까지 $a_{\max} / j_{\max}$ 동안 비스듬히 올라갑니다. 그러면 속도 곡선의 모서리가 둥글어져 S 자 모양이 되므로 **S-curve** profile 이라고 부릅니다.

S-curve 에는 가속과 감속마다 jerk 가 $\pm j_{\max}$, 0, $\mp j_{\max}$ 인 구간이 세 개씩 있고 가운데에 등속 구간이 하나 있어서, 모두 일곱 구간입니다.

![jerk 를 제한한 S-curve. 같은 2 rad 이동에서 사다리꼴은 가속도가 계단처럼 바뀌어 jerk 가 무한대이고 2.5 초가 걸린다. jerk 를 10 rad/s³ 로 제한하면 가속도가 0.2 초 동안 기울게 바뀌고 속도 곡선의 모서리가 둥글어지며 2.7 초가 걸린다](figures/tg-scurve.svg)

앞의 2 rad 이동에 jerk 한계 $j_{\max} = 10$ rad/s³ 를 더해 보겠습니다. 계산을 쉽게 하려고 FR3 의 상한 5000 rad/s³ 보다 훨씬 작게 둔 값입니다. 가속도가 2 rad/s² 까지 오르는 데 $2 \div 10 = 0.2$ s 가 걸립니다.

가속도가 오르는 0.2 s 와 내려오는 0.2 s 동안은 평균 가속도가 절반이라서, 속도를 1 rad/s 까지 올리는 시간이 사다리꼴의 0.5 s 보다 0.2 s 늘어난 $0.5 + 0.2 = 0.7$ s 가 됩니다.

가속 구간의 평균 속도가 0.5 rad/s 라서 이 동안 $0.7 \times 0.5 = 0.35$ rad 를 가고, 감속 구간도 같은 0.35 rad 라서 두 구간의 각도 합은 0.7 rad 입니다. 전체 2 rad 에서 이 각도를 뺀 $2 - 0.7 = 1.3$ rad 를 1.3 s 동안 등속으로 갑니다. 전체 시간은 $0.7 + 1.3 + 0.7 = 2.7$ s 로, 사다리꼴보다 $a_{\max} / j_{\max} = 0.2$ s 만 깁니다.

속도·가속도 한계에 모두 닿는 이동에서는 S-curve 의 시간이 늘 이만큼만 늘어나서, jerk 를 제한해도 이동 시간은 크게 늘지 않습니다.

Berscheid 와 Kröger 가 2021 년에 발표한 Ruckig 는 이 S-curve 를 실시간으로 계산하는 library 입니다. Ruckig 는 위 예처럼 정지에서 정지로 가는 경우뿐 아니라 속도와 가속도가 0 이 아닌 상태에서 출발하는 경우도 다룹니다.

Ruckig 는 목표 위치·속도·가속도에 도착하는 시간 최적 trajectory 를 jerk·가속도·속도 한계 안에서 구하고, 여러 관절이 같은 시각에 도착하도록 맞춥니다. 논문에서 7 관절 계산 한 번은 평균 19.8 µs 가 걸렸고 가장 오래 걸린 경우도 123 µs 였습니다(Intel i7-8700K, thread 하나).

Franka 팔의 제어 주기는 1 ms 라서 이 시간이면 충분합니다. 센서 입력 때문에 목표가 바뀌어도 다음 제어 주기에 바로 새 trajectory 를 계산할 수 있고, 이렇게 실행 중에 계산하는 방식을 online trajectory generation 이라고 합니다.

## cubic 과 quintic 다항식

이동 시간 $T$ 를 먼저 정해 두는 경우에는 시간의 다항식으로 trajectory 를 만듭니다. 다항식의 계수 개수만큼 조건을 걸 수 있습니다. 3차식인 **cubic** 은 계수가 넷이라 출발·도착의 위치와 속도 네 가지를 맞추고, 5차식인 **quintic** 은 계수가 여섯이라 출발·도착의 가속도까지 맞춥니다.

이 절에서는 시간을 이동 시간으로 나눈 값 $\tau = t / T$ (0 에서 1)를 씁니다. path 위 위치 $s$ 와 구별하려는 문자입니다. 출발과 도착에서 속도와 가속도를 모두 0 으로 둔 quintic 이 [PID Control](../pid-control/README.md) 에서 본 minimum-jerk 목표 $10\tau^3 - 15\tau^4 + 6\tau^5$ 입니다. 그 강의는 이 값을 $s$ 로 적었습니다.

![cubic 과 quintic 다항식. 0° 에서 90° 로 1 초에 가는 두 다항식이다. cubic 은 최고 각속도 135 °/s 이고 출발 순간 각가속도가 0 에서 540 °/s² 로 갑자기 올라간다. quintic 은 최고 각속도 168.75 °/s 이고 각가속도가 0 에서 시작해 최대 519.6 °/s² 를 지나 0 으로 끝난다](figures/tg-poly.svg)

처음과 끝에 정지한 상태로 관절을 1 초 동안 0° 에서 90° 로 옮기는 두 다항식은 아래와 같습니다.

| | cubic $90(3\tau^2 - 2\tau^3)$ | quintic $90(10\tau^3 - 15\tau^4 + 6\tau^5)$ |
| --- | --- | --- |
| 맞추는 조건 | 위치·속도 (4개) | 위치·속도·가속도 (6개) |
| 최고 각속도 | 평균 90 °/s 의 1.5 배인 135 °/s | 1.875 배인 168.75 °/s |
| 출발 순간 각가속도 | 540 °/s² (정지 상태의 0 에서 갑자기 올라감) | 0 |
| 가장 큰 각가속도 | 540 °/s² | 519.6 °/s² ($\tau = 0.211$) |

cubic 은 속도만 0 에서 시작하고 가속도는 출발 순간 0 에서 540 °/s² 로 갑자기 올라가므로, 사다리꼴처럼 출발과 도착에서 jerk 가 무한대입니다. quintic 은 가속도도 0 에서 시작해서 끊기는 곳이 없고, 가장 큰 가속도도 cubic 보다 작습니다.

다항식을 만드는 식에는 속도·가속도 한계가 들어가지 않으므로, 한계를 지키려면 $T$ 를 넉넉히 골라야 합니다. $v_{\max} = 1$ rad/s, $a_{\max} = 2$ rad/s² 인 관절을 2 rad 옮길 때 quintic 은 최고 속도 조건 $1.875 \times 2 \div T \le 1$ 에서 $T \ge 3.75$ s 여야 합니다.

같은 이동의 사다리꼴은 2.5 s 였습니다. quintic 은 한계에 한순간만 닿고 나머지 시간에는 한계보다 느리게 움직여서 1.25 s 가 더 걸립니다.

<details><summary><b>심화: cubic 계수 구하기</b></summary>

$q(t) = a_0 + a_1 t + a_2 t^2 + a_3 t^3$ 에 출발 위치 $q_0$, 출발 속도 $v_0$, 도착 위치 $q_f$, 도착 속도 $v_f$ 를 넣습니다.

$$
a_0 = q_0, \quad a_1 = v_0, \quad a_2 = \frac{3(q_f - q_0) - (2v_0 + v_f)T}{T^2}, \quad a_3 = \frac{-2(q_f - q_0) + (v_0 + v_f)T}{T^3}
$$

$q_0 = 0$, $q_f = 90$, $v_0 = v_f = 0$, $T = 1$ 이면 $a_2 = 270$, $a_3 = -180$ 이라 $q = 270t^2 - 180t^3 = 90(3t^2 - 2t^3)$ 입니다. 속도 $540t - 540t^2$ 는 $t = 0.5$ 에서 135, 가속도 $540 - 1080t$ 는 $t = 0$ 에서 540 입니다.

quintic 은 가속도 조건 두 개를 더해 미지수 여섯 개인 연립방정식을 풉니다. 다음 절의 spline 은 도착 속도 $v_f$ 를 0 이 아닌 값으로 둔 cubic 을 이어 붙입니다.

</details>

**확인 문제.** cubic 으로 관절을 0° 에서 60° 로 2 초 동안 옮깁니다(처음과 끝은 정지). 최고 각속도와 출발 순간의 각가속도는 얼마일까요?

<details><summary>답 보기</summary>

최고 각속도는 평균 각속도 $60 \div 2 = 30$ °/s 의 1.5 배인 45 °/s 입니다. 출발 순간 각가속도는 $6 \times 60 \div 2^2 = 90$ °/s² 입니다(1 초 예의 $6 \times 90 \div 1^2 = 540$ 과 같은 식).

</details>

## waypoint 와 spline

planner 가 내는 path 는 자세 두 개가 아니라 waypoint 여러 개를 이은 것입니다. waypoint 마다 멈추게 하면 계산은 쉽지만 느립니다.

관절 하나가 0 → 1 → 1.5 rad 를 시각 0, 1, 2 초에 지나야 한다고 하겠습니다. 구간마다 minimum-jerk 로 이으면 가운데 waypoint 에서 속도가 0 이 되었다가 다시 출발해야 해서, 첫 구간에서 평균 속도 1 rad/s 의 1.875 배인 최고 1.875 rad/s 가 필요합니다.

![waypoint 를 잇는 두 방법. 0, 1, 1.5 rad 를 시각 0, 1, 2 초에 지나야 할 때 waypoint 마다 멈추는 minimum-jerk 는 가운데에서 속도가 0 이고 최고 1.875 rad/s 가 필요하다. cubic spline 은 가운데 waypoint 를 1.125 rad/s 로 지나며 최고 각속도가 1.34 rad/s 로 낮다](figures/tg-spline.svg)

구간마다 cubic 을 쓰되 가운데 waypoint 의 속도 $v_1$ 을 0 이 아닌 값으로 두고, 그 waypoint 에서 양쪽 구간의 가속도가 같아지게 $v_1$ 을 고른 것이 **cubic spline** 입니다. 처음과 끝의 속도는 0 으로 둡니다.

이 조건을 풀면 $4v_1 = 3 \times (1.5 - 0) \div 1$ 이라서 $v_1 = 1.125$ rad/s 입니다(식의 유도는 아래 심화). 이렇게 이으면 가운데 waypoint 에서 가속도가 양쪽 모두 −1.5 rad/s² 로 이어지고, 최고 각속도는 1.875 rad/s 에서 1.34 rad/s 로 내려갑니다.

위 예의 cubic spline 도 $t = 0$ 에서는 가속도가 0 에서 3.75 rad/s² 로 갑자기 올라갑니다. 처음과 끝의 가속도까지 맞추려면 quintic spline 처럼 차수를 올려야 합니다.

spline 은 가속도가 이어지도록 waypoint 의 속도를 정하므로, 값이 올라갔다가 내려오는 waypoint 에서도 속도가 0 이 아닐 수 있습니다. 처음과 끝에 정지한 채 0 → 1 → 0.5 rad 를 1 초 간격으로 지나면 가운데 waypoint 의 속도가 0.375 rad/s 이고, 곡선은 1 rad 를 지나쳐 약 1.02 rad 까지 올라갔다가 돌아옵니다. 그래서 waypoint 가 관절 한계 근처에 있으면 waypoint 사이에서도 한계를 넘는지 따로 확인해야 합니다.

spline 은 waypoint 를 지날 시각을 미리 알아야 계산할 수 있는데, planner 의 path 에는 시각이 없습니다. 그 시각을 한계에 맞춰 정하는 방법은 뒤의 time-optimal path parameterization 절에서 다룹니다.

<details><summary><b>심화: spline 의 속도 식</b></summary>

구간 시간이 모두 $h$ 로 같을 때 waypoint $i$ 의 속도 $v_i$ 는 아래 식을 만족합니다.

$$
v_{i-1} + 4v_i + v_{i+1} = 3(q_{i+1} - q_{i-1}) / h
$$

cubic 계수 식에서 구간 끝의 가속도는 $(-6\Delta q + 2v_{\text{시작}}h + 4v_{\text{끝}}h) / h^2$, 구간 시작의 가속도는 $(6\Delta q - 4v_{\text{시작}}h - 2v_{\text{끝}}h) / h^2$ 입니다($\Delta q$ 는 그 구간에서 움직인 각도). waypoint $i$ 에서 앞 구간의 끝 가속도와 뒤 구간의 시작 가속도를 같게 놓고 정리하면 위 식이 나옵니다.

위 예는 $v_0 = v_2 = 0$, $h = 1$, $q_2 - q_0 = 1.5$ 라서 $0 + 4v_1 + 0 = 3 \times 1.5$ 입니다.

</details>

## 여러 관절의 동기화

관절마다 따로 사다리꼴을 만들면 도착 시각이 관절마다 달라집니다. 세 관절이 아래처럼 움직여야 하는 경우를 봅시다.

| 관절 | 움직일 각도 | $v_{\max}$ | $a_{\max}$ | 혼자 갈 때의 최단 시간 |
| --- | --- | --- | --- | --- |
| J1 | 2 rad | 1 rad/s | 2 rad/s² | $2 \div 1 + 1 \div 2 = 2.5$ s |
| J2 | 1.2 rad | 0.4 rad/s | 1 rad/s² | $1.2 \div 0.4 + 0.4 \div 1 = 3.4$ s |
| J3 | 0.5 rad | 1 rad/s | 2 rad/s² | $0.5 = v_{\max}^2 / a_{\max}$ 라 사다리꼴과 삼각형의 경계이고, 어느 식으로 구해도 1.0 s |

가장 많이 움직이는 J1 이 아니라 한계가 낮은 J2 가 3.4 s 로 가장 느립니다. 관절마다 motor 와 감속기가 달라 한계도 다르므로, 조금만 움직이는 관절이 가장 늦게 도착할 수도 있습니다.

![여러 관절의 동기화. 왼쪽은 관절마다 자기 한계로 가장 빨리 움직인 경우로 J3 는 1.0 초, J1 은 2.5 초, J2 는 3.4 초에 도착한다. 오른쪽은 가장 느린 J2 의 3.4 초에 맞춰 모든 관절이 0.4 초 가속, 2.6 초 등속, 0.4 초 감속하는 경우로, 등속 구간의 각속도는 J1 0.67, J2 0.4, J3 0.17 rad/s 다](figures/tg-sync.svg)

왼쪽 그림처럼 관절이 제각각 움직이면 J3 가 1 초에 도착한 뒤 J1 과 J2 만 움직이므로, joint 공간에서 곧은 선이었던 path 가 꺾입니다. planner 는 곧은 선을 충돌 검사했으므로, 꺾인 경로는 검사하지 않은 자세를 지나게 되는 것이 문제입니다.

그래서 모든 관절의 이동 시간을 가장 느린 관절에 맞추고, 이를 **동기화**(synchronization)라고 합니다.

오른쪽 그림은 모든 관절이 J2 와 같은 0.4 s 가속, 2.6 s 등속, 0.4 s 감속을 쓰고 등속 각속도만 움직일 각도에 비례해 줄인 경우입니다. 등속 각속도는 J1 이 $2 \div (3.4 - 0.4) = 0.67$ rad/s 이고 J3 가 $0.5 \div 3.0 = 0.17$ rad/s 입니다. 모든 관절의 진행률이 매 순간 같아서 path 는 곧은 선 그대로 남습니다.

Ruckig 논문은 Ruckig 를 jerk 를 제한하면서 여러 관절의 시간을 완전히 맞추는 time-optimal online trajectory generation 의 첫 open-source 구현이라고 적었습니다.

Ruckig 는 관절마다 낼 수 있는 도착 시간을 모두 구한 뒤 모든 관절이 맞출 수 있는 가장 빠른 공통 시간을 고르고, 어떤 관절이 도착할 수 없는 시간 구간이 중간에 끼는 경우도 처리합니다.

**확인 문제.** J1 은 1 rad 를 $v_{\max} = 1$ rad/s, $a_{\max} = 2$ rad/s² 로, J2 는 0.6 rad 를 $v_{\max} = 0.5$ rad/s, $a_{\max} = 1$ rad/s² 로 움직입니다. 동기화한 전체 시간은 얼마일까요?

<details><summary>답 보기</summary>

J1 은 $1 \ge 1^2 / 2$ 라 사다리꼴이고 시간은 $1 \div 1 + 1 \div 2 = 1.5$ s 입니다. J2 도 $0.6 \ge 0.5^2 / 1 = 0.25$ 라 사다리꼴이고 시간은 $0.6 \div 0.5 + 0.5 \div 1 = 1.7$ s 입니다. 느린 J2 에 맞춘 1.7 s 가 전체 시간이고, J1 은 이보다 천천히 움직입니다.

</details>

## time-optimal path parameterization

path 가 정해져 있을 때 모든 관절의 속도·가속도 한계를 지키면서 그 path 를 가장 빨리 지나는 $s(t)$ 를 찾는 문제를 **TOPP**(Time-Optimal Path Parameterization)라고 합니다. 앞 절의 곧은 선 하나에서는 가장 느린 관절의 사다리꼴이 답이었습니다.

waypoint 에서 방향이 꺾이는 path 는 꺾인 점에서 움직이는 방향이 한순간에 바뀝니다. 방향이 한순간에 바뀌려면 가속도가 무한대여야 하므로, 그 path 를 정확히 따르려면 꺾인 점에서 멈춰야 합니다.

두 관절이 모두 $v_{\max} = 1$ rad/s, $a_{\max} = 2$ rad/s² 이고 path 가 A $(0, 0)$ → B $(1, 0)$ → C $(1, 1)$ rad 로 꺾이는 경우를 봅시다. B 에서 멈추면 A → B 와 B → C 가 각각 1 rad 짜리 사다리꼴($1 \div 1 + 1 \div 2 = 1.5$ s)이라 3.0 s 가 걸립니다.

TOTG 는 꺾인 점을 원호로 깎아 멈추지 않고 지납니다. 원호는 원래 path 의 꺾인 점 B 에서 $\delta$ 이상 벗어나지 않게 고릅니다($\delta$ 는 사람이 정하는 허용 거리). $\delta = 0.1$ rad 이면 이 90° 모서리의 원호는 반지름 0.24 rad 가 됩니다.

이 반지름은 Kunz 와 Stilman 의 식 $r = \delta \cos(\alpha/2) / (1 - \cos(\alpha/2))$ 로 구한 값입니다. $\alpha$ 는 두 선분의 진행 방향 사이 각(여기서는 90°)이고, 계산은 아래 심화에 있습니다.

![time-optimal parameterization 의 phase plane. 왼쪽은 joint 공간에서 A 에서 B 를 거쳐 C 로 가는 path 를 B 에서 0.1 rad 안쪽으로 도는 원호로 이은 모양이다. 오른쪽은 path 위 거리 s 와 path 속도 ṡ 의 평면으로, 빨간 선 위는 관절 속도·가속도 한계를 넘는 영역이다. 시간 최적 profile 은 한계를 따라 최대로 가속·감속하며 원호에서 0.7 rad/s 근처까지만 줄여 2.59 초에 끝나고, B 에서 멈추면 3.0 초가 걸린다](figures/tg-phase-plane.svg)

원호를 돌 때는 반지름 $r$ 인 원을 속력 $\dot s$ 로 도는 것이라서, 원의 안쪽을 향하는 가속도 $\dot s^2 \div r$ 가 필요합니다. 반지름이 작고 속력이 빠를수록 가속도가 커지므로, 가속도 한계가 원호를 지나는 속력의 상한을 정합니다. 자동차가 급커브를 빠르게 돌수록 몸이 세게 쏠리는 것과 같습니다.

이 예의 원호 입구에서는 J2 가 이 가속도를 맡으므로 $\dot s^2 \div 0.24 \le 2$ 에서 $\dot s \le 0.7$ rad/s 입니다. 곧은 구간에서는 한 관절만 움직여서 그 관절의 속도 한계 $\dot s \le 1$ rad/s 가 상한입니다.

오른쪽 그림은 path 위의 거리 $s$ 를 가로축, path 를 지나는 속력 $\dot s$ 를 세로축으로 둔 평면으로, **phase plane** 이라고 부릅니다. $s$ 마다 한계가 허용하는 $\dot s$ 의 최댓값을 이은 선이 **limit curve** 이고, 그림의 빨간 선입니다.

시간 최적 profile 은 이 limit curve 아래에서 만듭니다. 출발은 정지에서 최대 가속도로 가속합니다. 원호 입구의 상한 0.7 rad/s 에 맞추려면 입구에 닿기 전에 미리 최대 감속을 시작해야 합니다. 원호 안에서는 limit curve 를 따라가고, 원호를 벗어나면 다시 최대 가속합니다. 끝에서 멈추도록 마지막에는 최대 감속합니다.

이 예의 profile 은 2.59 s 가 걸려 B 에서 멈추는 3.0 s 보다 0.41 s 빠릅니다. 대신 path 가 B 를 정확히 지나지 않고 0.1 rad 안쪽으로 돕니다.

TOTG 와 TOPP-RA 는 이 profile 을 찾는 방법이 다릅니다.

- Kunz 와 Stilman 의 TOTG(2012)는 limit curve 를 따라가며 최대 가속에서 최대 감속으로 바뀌는 점(switching point)을 찾아 profile 을 잇습니다
- Pham 과 Pham 의 TOPP-RA(2018)는 path 를 $N$ 개 지점으로 나누고, 뒤에서 앞으로 지점마다 "여기서 출발해도 끝에서 멈출 수 있는 $\dot s^2$ 의 범위" 를 구한 뒤, 앞에서 뒤로 가며 그 범위 안에서 가장 빠른 값을 고릅니다

TOPP-RA 가 지점마다 구하는 범위를 controllable set 이라고 합니다. switching point 를 찾을 필요가 없어서 구현이 단순하고, 관절 torque 한계처럼 가속도의 linear 식으로 쓸 수 있는 다른 제약도 같은 틀로 넣을 수 있습니다. 공개 library `toppra` 가 이 방법을 구현하고, MATLAB 의 `contopptraj` 도 TOPP-RA 를 씁니다.

<details><summary><b>심화: 원호 반지름과 TOTG 논문의 실험</b></summary>

원호 반지름은 B 에서 원호까지의 거리가 $\delta$ 가 되도록 정합니다. 두 선분 사이 각이 $\alpha = 90°$ 만큼 꺾이면 원호 중심은 B 에서 $r \div \cos(\alpha/2)$ 떨어지고, 원호의 가장 가까운 점은 B 에서 $r \div \cos(\alpha/2) - r$ 떨어집니다. 이 값을 $\delta$ 로 놓고 $r$ 에 대해 풀면 논문 식과 같습니다.

$$
r = \frac{\delta \cos(\alpha/2)}{1 - \cos(\alpha/2)} = \frac{0.1 \times 0.7071}{1 - 0.7071} = 0.2414
$$

Kunz 와 Stilman 은 7 관절 팔이 선반의 병을 집어 옮기는 작업 100 번을 RRT 로 계획한 path 로 TOTG 를 시험했습니다. RRT 는 무작위로 장애물을 피하는 path 를 찾는 planner 이고 [Motion Planning](../motion-planning/README.md) 에서 다룹니다.

TOTG 는 limit curve 에서 앞으로는 최대 가속도로, 뒤로는 최소 가속도로 시간 step 만큼씩 수치 적분해 profile 을 잇습니다. 적분 step 이 크면 수치 오차 때문에 적분이 limit curve 에 잘못 닿아 계산이 멈출 수 있어서, 논문은 이를 잡는 source/sink 검사를 더했습니다. 아래 표의 마지막 두 열은 이 검사가 없을 때와 있을 때, 계산이 멈춘 비율입니다.

| 적분 step | 계산 시간 | 실행 시간(결과 trajectory 의 길이) | 멈춘 비율 (검사 없음) | 멈춘 비율 (검사 있음) |
| --- | --- | --- | --- | --- |
| 10 ms | 0.2 s | 4.74 s | 13% | 0% |
| 1 ms | 0.9 s | 4.71 s | 3% | 0% |
| 0.1 ms | 31.8 s | 4.70 s | 0% | 0% |

TOPP-RA 의 지점별 계산은 변수 두 개짜리 작은 linear program 입니다. linear program 은 일차식 조건 안에서 일차식의 최댓값이나 최솟값을 찾는 문제입니다. 논문의 비교에서는 $N = 500$ 지점, 부등식 30 개인 문제를 29.8 ms 에 풀어 수치 적분 방식(455.3 ms)보다 빨랐습니다. 같은 실험에서 TOPP-RA 는 모든 시험에서 성공했습니다.

$\mathbf q(s)$ 를 $s$ 로 미분한 것을 $\mathbf q'$, 두 번 미분한 것을 $\mathbf q''$ 라 하면 chain rule 로 관절 속도와 가속도는 아래와 같습니다.

$$
\dot{\mathbf q} = \mathbf q'\,\dot s, \qquad \ddot{\mathbf q} = \mathbf q'\,\ddot s + \mathbf q''\,\dot s^2
$$

관절 $j$ 의 속도 한계 $|q'_j \dot s| \le v_j$ 는 $\dot s \le v_j / |q'_j|$ 를 주고, 가속도 한계 $|q'_j \ddot s + q''_j \dot s^2| \le a_j$ 는 지금 $\dot s$ 에서 허용되는 $\ddot s$ 의 범위를 줍니다. $x = \dot s^2$, $u = \ddot s$ 로 두면 가속도 제약이 $x$ 와 $u$ 의 linear 식이 됩니다.

지점 사이 간격 $\Delta$ 에서 $\ddot s$ 가 $u$ 로 일정하면 $\dot s^2$ 의 변화는 $\dot s\,\Delta\dot s = u\,\Delta$ 의 두 배이므로 $x_{i+1} = x_i + 2\Delta u_i$ 입니다. TOPP-RA 의 linear program 에 변수가 두 개뿐인 것도 이 때문입니다.

본문의 원호 입구에서는 $\mathbf q' = (1, 0)$, $\mathbf q'' = (0, 1/r)$ 입니다(반지름 $r$ 인 원을 따라 단위 길이만큼 갈 때 진행 방향이 $1/r$ rad 돌아가므로, 방향의 변화율 $\mathbf q''$ 의 크기가 $1/r$ 입니다). 그래서 J2 의 식은 $\ddot s$ 와 상관없이 $\dot s^2 / r \le 2$ 가 되어 $\dot s \le \sqrt{2 \times 0.2414} = 0.695$ rad/s 입니다. 원호 가운데에서는 $\mathbf q'$ 와 $\mathbf q''$ 가 두 관절에 $1/\sqrt2$ 씩 나뉘어 한계가 $\sqrt{2 \times 0.2414 \times \sqrt2} = 0.826$ rad/s 로 올라갑니다.

</details>

## MoveIt 2 의 time parameterization

MoveIt 2 에서 planner 가 path 를 내면, planning pipeline 의 response adapter(planner 의 결과를 후처리하는 단계)가 차례로 실행됩니다. 그 가운데 `AddTimeOptimalParameterization` 이 TOTG 로 시각을 붙입니다. 이 adapter 의 parameter 와 기본값은 아래와 같습니다(`moveit_ros_planning` 의 `default_response_adapter_params.yaml`).

| parameter | 기본값 | 뜻 |
| --- | --- | --- |
| `path_tolerance` | 0.1 | 원호가 원래 path 에서 벗어날 수 있는 최대 거리(회전 관절은 rad) |
| `resample_dt` | 0.1 | 결과 trajectory 의 점 사이 시간 간격(s) |
| `min_angle_change` | 0.001 | 이웃 waypoint 의 각도 변화가 이보다 작으면 같은 waypoint 로 보는 기준 |

`path_tolerance` 가 앞 절의 $\delta$ 라서 결과 trajectory 는 원래 path 에서 조금 벗어날 수 있습니다. 벗어난 자세는 planner 가 충돌 검사를 하지 않은 자세이므로, 좁은 곳에서는 결과를 다시 충돌 검사하는 편이 안전합니다.

한계는 URDF 나 `joint_limits.yaml` 에서 읽습니다. `joint_limits.yaml` 은 MoveIt 의 설정 도구인 Setup Assistant 가 만드는 관절 한계 파일입니다. URDF 의 `<limit>` 에는 위치·effort·속도만 있고 가속도가 없어서, 이 파일에 `has_acceleration_limits` 와 `max_acceleration` 을 채워야 합니다. 가속도 한계가 없는 관절이 있으면 TOTG 는 "No acceleration limit was defined for joint" 라는 오류로 실패합니다.

TOTG 는 관절 한계에 motion plan 요청의 `max_velocity_scaling_factor` 와 `max_acceleration_scaling_factor` 를 곱해서 씁니다. 두 값은 0 보다 크고 1 이하여야 하며, 0 처럼 범위를 벗어난 값을 주면 경고를 출력하고 1.0 으로 계산합니다.

`MoveGroupInterface` 와 RViz 의 MotionPlanning plugin 은 처음에 `joint_limits.yaml` 의 `default_velocity_scaling_factor` 와 `default_acceleration_scaling_factor` 를 읽고, 값이 없으면 0.1 을 씁니다. Setup Assistant 도 "For beginners, we downscale velocity and acceleration limits." 라는 주석과 함께 두 값을 0.1 로 적어 둡니다.

MoveIt 으로 처음 움직여 본 팔이 느린 것은 이 기본값 때문입니다. MoveIt 의 migration 문서에는 두 값을 0.2 ~ 0.6 사이로 두라고 적혀 있습니다. 앞의 관절($v_{\max} = 1$ rad/s, $a_{\max} = 2$ rad/s²)에 scaling factor 를 곱하면 시간이 아래처럼 바뀝니다.

| velocity / acceleration scaling | 2 rad 이동 | 0.32 rad 이동 |
| --- | --- | --- |
| 1.0 / 1.0 | 2.5 s | 0.8 s |
| 0.5 / 0.5 | 4.5 s | 1.14 s |
| 0.1 / 1.0 | 20.05 s | 3.25 s |
| 1.0 / 0.1 | 6.32 s (삼각형) | 2.53 s (삼각형) |
| 0.1 / 0.1 (Setup Assistant 기본값) | 20.5 s | 3.7 s |

velocity scaling 0.1 은 등속 구간을 10 배로 늘려 긴 이동을 거의 10 배 느리게 만듭니다. acceleration scaling 0.1 을 주면 최고 속도에 닿기 전에 감속해야 해서 profile 이 삼각형이 됩니다. 삼각형의 시간은 $2\sqrt{d / a_{\max}}$ 이므로, 가속도만 10 분의 1 로 줄이면 시간은 $\sqrt{10} \approx 3.16$ 배가 됩니다.

표에서는 원래 삼각형이던 0.32 rad 이동이 0.8 s 에서 2.53 s 로 3.16 배가 됩니다. 2 rad 이동은 등속 구간이 있던 사다리꼴이 삼각형으로 바뀌어서 2.5 s 에서 6.32 s 로 2.53 배입니다.

TOTG 는 jerk 를 제한하지 않아서, MoveIt 문서에는 이렇게 만든 trajectory 가 움직임을 거칠게 하거나 하드웨어를 상하게 할 수 있다고 적혀 있습니다.

이를 줄이려면 response adapter 목록에서 TOTG 뒤에 `AddRuckigTrajectorySmoothing` 을 더합니다. 그러면 Ruckig 가 jerk 한계 안으로 trajectory 를 다듬습니다. jerk 한계는 `joint_limits.yaml` 의 `has_jerk_limits` 와 `max_jerk` 로 정하고, 한계를 정하지 않은 관절에는 MoveIt 이 소스에 적힌 기본값 1000 rad/s³ 를 쓰며 경고를 출력합니다.

> **오해** scaling factor 를 0.5 로 주면 시간이 정확히 두 배가 됩니다.
>
> **사실** velocity 와 acceleration 을 함께 0.5 로 줄이면 위 표처럼 2 rad 이동은 2.5 s 에서 4.5 s 로 1.8 배가 되고, 0.32 rad 이동은 0.8 s 에서 1.14 s 로 1.43 배가 됩니다. 사다리꼴의
> 시간 $T = d / v_{\max} + v_{\max} / a_{\max}$ 에서 두 값을 같이 0.5 배 하면 첫 항만 두 배가 되고 둘째 항은 그대로이기 때문입니다. 0.32 rad 이동은 원래 삼각형이라 배율이 더 작습니다.

**확인 문제.** $v_{\max} = 1$ rad/s, $a_{\max} = 2$ rad/s² 인 관절을 1 rad 옮깁니다. scaling factor 를 둘 다 0.5 로 주면 시간은 얼마일까요?

<details><summary>답 보기</summary>

한계가 $v_{\max} = 0.5$ rad/s, $a_{\max} = 1$ rad/s² 가 됩니다. $0.5^2 \div 1 = 0.25 \le 1$ 이라 사다리꼴이고, $T = 1 \div 0.5 + 0.5 \div 1 = 2.5$ s 입니다. scaling 전의 $1 \div 1 + 1 \div 2 = 1.5$ s 보다 1.67 배 깁니다.

</details>

## 핵심 질문

답을 보기 전에 자기 말로 답해 봅니다.

path 와 trajectory 는 무엇이 다르고, trajectory generation 은 그 사이에서 무엇을 정할까요?

<details><summary>답 보기</summary>

path 는 지나갈 자세의 선이고 시간이 없으며, trajectory 는 시각마다 어느 자세에 있을지 정한 것입니다. planner 가 path 를 정하면 trajectory generation 이 관절 한계 안에서 $s(t)$ 를 붙이는 순서입니다.
손끝을 곧은 선으로 움직이는 Cartesian 보간은 점마다 IK 를 풀어야 해서 IK 실패, 해의 갈래 jump, singularity 근처의 관절 속도 급증을 겪습니다. 축에서 0.02 m 떨어진 선을 0.1 m/s 로 지나면 joint 1 에 5 rad/s 가 필요합니다.

</details>

사다리꼴 profile 과 S-curve 는 무엇이 다를까요?

<details><summary>답 보기</summary>

사다리꼴 profile 은 속도·가속도 한계를 꽉 채워 $T = d / v_{\max} + v_{\max} / a_{\max}$ 로 가장 빠르지만, 가속도가 계단처럼 바뀌어 jerk 가 무한대입니다.
S-curve 는 jerk 를 제한하는 대신 시간이 $a_{\max} / j_{\max}$ 만큼만 길어집니다. 예시의 2 rad 이동은 2.5 s 에서 2.7 s 가 됩니다.

</details>

이동 시간을 정해 둔 경우와 waypoint 가 여러 개인 경우에는 어떤 방법을 쓸까요?

<details><summary>답 보기</summary>

시간을 정해 두면 cubic(위치·속도를 맞춤)이나 quintic(가속도까지 맞춤)을 씁니다. waypoint 가 여러 개일 때는 cubic spline 으로 waypoint 에서 멈추지 않고 지납니다.
0 → 1 → 1.5 rad 예에서는 waypoint 마다 멈출 때 최고 1.875 rad/s 가 필요하지만, spline 은 1.34 rad/s 로 충분합니다.

</details>

관절이 여러 개일 때 왜 가장 느린 관절에 시간을 맞출까요?

<details><summary>답 보기</summary>

관절마다 따로 가장 빨리 움직이면 도착 시각이 달라서, joint 공간의 곧은 선이었던 path 가 꺾이고 충돌 검사를 하지 않은 자세를 지나게 됩니다. 가장 느린 관절의 시간에 모두 맞추면 진행률이 매 순간 같아서 path 가 곧게 남습니다.
예시에서는 거리가 가장 먼 J1 이 아니라 한계가 낮은 J2 가 3.4 s 로 가장 느립니다.

</details>

TOTG 와 TOPP-RA 는 꺾인 path 를 어떻게 지나고, MoveIt 2 의 scaling factor 는 무엇을 바꿀까요?

<details><summary>답 보기</summary>

꺾인 점에서 멈추면 안전하지만 느립니다. TOTG 는 꺾인 waypoint 를 원호로 깎고, phase plane 에서 limit curve 아래로 최대로 가속·감속하는 $s(t)$ 를 찾습니다. TOPP-RA 는 path 를 여러 지점으로 나눠 뒤에서 앞으로, 앞에서 뒤로 두 번 계산해 같은 문제를 풉니다.
예시에서는 B 에서 멈추는 3.0 s 가 2.59 s 로 줄어듭니다. MoveIt 2 는 관절 한계에 scaling factor(Setup Assistant 기본 0.1)를 곱해 TOTG 에 넘기므로, 값을 올리기 전에는 팔이 느립니다.

</details>

이 강의는 path 가 이미 주어졌다고 보고 시간만 붙였습니다. 장애물을 피하는 path 를 joint 공간에서 찾는 방법은 [Motion Planning](../motion-planning/README.md) 에서 다루고, 완성된 trajectory 를 controller 가 1초에 수백 번 motor 명령으로 바꾸는 과정은 [ros2_control](../ros2-control/README.md) 에서 다룹니다.

## 참고 자료

- Lynch & Park, [Modern Robotics](https://hades.mech.northwestern.edu/index.php/Modern_Robotics) — 9장 trajectory generation 에서 path 와 time scaling, 사다리꼴·S-curve·다항식, waypoint 와 phase plane 의 time-optimal 문제를 수식으로 정리한 교재입니다
- Kunz & Stilman, [Time-Optimal Trajectory Generation for Path Following with Bounded Acceleration and Velocity](https://www.roboticsproceedings.org/rss08/p27.pdf) (RSS 2012) — 원호 blend 와 phase plane 의 switching point, 수치 오차 대책을 다룬 TOTG 논문입니다. MoveIt 2 의 기본 time parameterization 입니다
- Pham & Pham, [A New Approach to Time-Optimal Path Parameterization based on Reachability Analysis](https://arxiv.org/abs/1707.07239) (IEEE T-RO 2018) — controllable set 과 두 번의 pass 로 TOPP 를 푸는 TOPP-RA 논문입니다. 구현은 [toppra](https://github.com/hungpham2511/toppra) 입니다
- Berscheid & Kröger, [Jerk-limited Real-time Trajectory Generation with Arbitrary Target States](https://arxiv.org/abs/2105.04830) (RSS 2021) — 일곱 구간 jerk profile 과 다관절 시간 동기화를 다룬 Ruckig 논문입니다. 구현은 [ruckig](https://github.com/pantor/ruckig) 입니다
- MoveIt 2, [Time Parameterization](https://moveit.picknik.ai/main/doc/examples/time_parameterization/time_parameterization_tutorial.html) — TOTG, scaling factor, `joint_limits.yaml`, Ruckig smoothing adapter 설정을 설명하는 공식 튜토리얼입니다
- MoveIt 2 source, [default_response_adapter_params.yaml](https://github.com/moveit/moveit2/blob/main/moveit_ros/planning/planning_response_adapter_plugins/res/default_response_adapter_params.yaml) — `path_tolerance`·`resample_dt`·`min_angle_change` 의 기본값과 설명입니다
- Franka Robotics, [libfranka rate_limiting.h](https://github.com/frankarobotics/libfranka/blob/main/include/franka/rate_limiting.h) 와 [FR3 joint_limits.yaml](https://github.com/frankarobotics/franka_description/blob/main/robots/fr3/joint_limits.yaml) — 실제 팔의 관절 속도·가속도·jerk 한계 값입니다
