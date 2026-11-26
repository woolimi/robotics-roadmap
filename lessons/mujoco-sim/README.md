---
id: mujoco-sim
title: MuJoCo Simulation
branch: kinematics
requires: [inverse-kinematics, pid-control]
hours: 2
summary: physics engine 이 step 마다 푸는 여러 joint 의 equation of motion, MJCF 모델 파일, soft contact 와 마찰, timestep 과 발산, actuator 와 gravity compensation, sim-to-real gap 을 다룹니다.
papers:
  - title: "MuJoCo: A physics engine for model-based control"
    authors: Emanuel Todorov, Tom Erez, Yuval Tassa
    year: 2012
    url: https://doi.org/10.1109/IROS.2012.6386109
  - title: "Learning Dexterous In-Hand Manipulation"
    authors: OpenAI, Marcin Andrychowicz, Bowen Baker, Maciek Chociej, Rafal Jozefowicz, Bob McGrew, Jakub Pachocki, Arthur Petron, Matthias Plappert, Glenn Powell, Alex Ray, Jonas Schneider, Szymon Sidor, Josh Tobin, Peter Welinder, Lilian Weng, Wojciech Zaremba
    year: 2018
    url: https://arxiv.org/abs/1808.00177
  - title: "MuJoCo Menagerie: A collection of high-quality simulation models for MuJoCo"
    authors: Kevin Zakka, Yuval Tassa, MuJoCo Menagerie Contributors
    year: 2022
    url: https://github.com/google-deepmind/mujoco_menagerie
---

# MuJoCo Simulation

```animation
mujoco-sim-intro
```

MuJoCo 로 로봇 팔 예제를 처음 실행해 보면 실제로는 일어나지 않는 일을 자주 보게 됩니다. 바닥에 내려놓은 상자는 바닥 속으로 0.1 mm 쯤 들어가 있고, timestep 을 조금 키웠을 뿐인데 물체가 하늘로 솟구치며, simulation 에서 잘 집히던 큐브가 실제 팔에서는 손가락 사이로 미끄러집니다.

컴퓨터는 매 순간 무엇을 계산하길래 이런 일이 생길까요?

physics engine 은 시간을 수 ms 단위로 잘라, 구간마다 joint 들이 서로 얽힌 equation of motion 을 풀어 다음 상태를 구합니다. 물체끼리 닿은 곳의 힘은 겹친 깊이에 따라 계산하는데, 약간 말랑한 용수철과 같습니다. 2012 년 Emanuel Todorov 등이 발표한 MuJoCo 가 이런 physics engine 입니다.

OpenAI 는 2018 년 Shadow 로봇 손이 손바닥 위의 블록을 원하는 방향으로 돌리게 했습니다. 손을 움직이는 규칙(policy)을 시행착오로 고쳐 가며 익히는 과정(학습)을 MuJoCo 안에서만 하고, 그 결과를 실제 손에 옮겼습니다. 마찰과 질량 같은 숫자를 무작위로 바꾸며 쌓은 simulation 경험은 약 100 년치였는데, 학습에 걸린 시간은 약 50 시간이었습니다. 이 강의는 상자 하나, 팔 하나, 큐브 하나로 simulation 이 무엇을 계산하는지 따라갑니다.

## step 계산과 상태

physics engine 은 시간을 짧은 간격 $\Delta t$ 로 잘라 간격마다 힘 → 가속도 → 새 속도 → 새 위치를 계산합니다. 한 간격의 계산이 step 이고,
속도를 먼저 고친 뒤 그 새 속도로 위치를 옮기는 이 순서를 semi-implicit Euler 라고 합니다. 높이 1 m 에서 놓은 1 kg 상자는 gravity
$1 \times 9.81 = 9.81$ N 을 받아 가속도가 $-9.81$ m/s² 이고(음수는 아래쪽), $\Delta t = 0.1$ 초로 계산해 봅시다.

| step | 시각 (초) | 높이 (m) | 속도 (m/s) | 새 속도 = 속도 − 9.81 × 0.1 | 새 높이 = 높이 + 새 속도 × 0.1 |
| --- | --- | --- | --- | --- | --- |
| 0 | 0 | 1 | 0 | −0.981 | 0.9019 |
| 1 | 0.1 | 0.9019 | −0.981 | −1.962 | 0.7057 |
| 2 | 0.2 | 0.7057 | −1.962 | −2.943 | 0.4114 |
| 3 | 0.3 | 0.4114 | −2.943 | −3.924 | 0.0190 |
| 4 | 0.4 | 0.0190 | −3.924 | −4.905 | −0.4715 |

![1 m 높이에서 놓은 상자의 높이를 Δt = 0.1 초로 계산한 결과. step 4 까지 0.019 m 로 내려오고, step 5 에서 −0.47 m 로 바닥 아래로 뚫고 들어간다](figures/falling-box.svg)

이 계산에는 바닥이 없어서, 상자는 0.4 초에 바닥 바로 위 0.019 m 까지 내려온 뒤 다음 step 에서 바닥을 47 cm 뚫고 들어갑니다. 닿았는지 검사하고
미는 힘을 구하는 계산은 [접촉과 soft contact](#접촉과-soft-contact) 에서 다룹니다.

MuJoCo 는 simulation 동안 바뀌지 않는 길이·질량·모양·motor 를 `mjModel` 에 두고, 매 step 바뀌는 상태(state)를 `mjData` 에 둡니다. 상태는 위치와
속도인데, 위 표에서도 다음 step 을 계산하려면 지금 높이와 속도가 모두 필요했습니다.

![simulation loop. 상태에서 gravity·motor·접촉의 힘을 모아 속도를 먼저 고친 뒤 위치를 옮기고, 새 위치에서 부품의 자리와 닿은 곳을 다시 구한다](figures/sim-loop.svg)

새 joint angle 에서 부품의 자리를 다시 구하는 계산은 [Forward Kinematics](../forward-kinematics/README.md) 이고, controller 가 정한 motor
명령은 힘을 모으는 단계에 들어갑니다.

이 계산은 빠릅니다. 뒤에서 쓸 로봇 팔 모델(SO-101)을 MuJoCo 3.13 으로 노트북 CPU 한 코어에서 재 보면 step 하나에 약 3.2 µs(마이크로초, 0.0000032 초)가 걸려서, timestep 이 5 ms 인 이 모델은 실제 시간보다 약 1560 배 빠릅니다. 실제 팔로 10 초 걸리는 시도를 100 만 번 하면 쉬지 않고 해도 $10 \times 10^6 \div 86400 \approx 116$ 일이 걸리지만, physics 계산은 2 시간이 안 걸립니다.

**확인 문제.** 상자 두 개가 똑같이 높이 0.5 m 에 있는데 하나는 멈춰 있고 하나는 아래로 2 m/s 로 떨어지는 중입니다. 가속도를 −10 m/s² 로
어림하고 $\Delta t = 0.1$ 초로 한 step 계산하면 두 상자의 새 높이는 각각 얼마일까요?

<details><summary>답 보기</summary>

| 상자 | 새 속도 = 속도 + (−10) × 0.1 | 새 높이 = 0.5 + 새 속도 × 0.1 |
| --- | --- | --- |
| 멈춘 상자 | 0 − 1 = −1 | 0.5 − 0.1 = 0.4 |
| 떨어지는 상자 | −2 − 1 = −3 | 0.5 − 0.3 = 0.2 |

답: 0.4 m 와 0.2 m 입니다. 위치가 같아도 속도가 다르면 다음 위치가 달라서 상태에는 속도가 꼭 들어가야 합니다.

</details>

## 여러 joint 의 equation of motion

[PID Control](../pid-control/README.md) 의 pendulum(0.5 m 막대 끝에 1 kg 추)은 joint 가 하나라서 $I\alpha = \tau - b\,\omega - mgl\sin\theta$
한 줄로 움직임을 적었습니다. $I = ml^2 = 1 \times 0.5^2 = 0.25$ kg·m² 는 축을 돌리기 어려운 정도인 moment of inertia 이고, $\alpha$ 는
각가속도입니다. joint 가 둘 이상이면 한 joint 의 각도에 따라 다른 joint 가 받는 inertia 와 gravity 가 바뀌어서 이 식을 joint 마다 따로 쓸 수 없습니다.

### joint 두 개짜리 팔

어깨 joint 에 길이 0.5 m 인 위팔이 붙고, 위팔 끝의 팔꿈치 joint 에 길이 0.5 m 인 아래팔이 붙습니다. 팔꿈치 자리와 손끝에 1 kg 추가 하나씩
달려 있고 막대 무게는 없다고 둡니다. 어깨 각도는 $\theta_1$ 이고, 팔꿈치 각도 $\theta_2$ 는 위팔을 기준으로 재서 팔을 쭉 펴면 0° 입니다.

팔꿈치를 고정하고 어깨만 돌리면 팔 전체가 막대 하나처럼 돌고, inertia 는 추마다 질량 × (어깨까지 거리)² 를 더한 값입니다. 팔을 펴면 손끝 추가
어깨에서 1 m 라 어깨 inertia 는 $1 \times 0.5^2 + 1 \times 1^2 = 1.25$ kg·m² 이고, 팔꿈치를 직각으로 굽히면 손끝 추까지 (거리)² 가
$0.5^2 + 0.5^2 = 0.5$ 라 $0.25 + 0.5 = 0.75$ kg·m² 입니다. 같은 1 N·m 에서 어깨의 각가속도는 $1 \div 1.25 = 0.8$ 과 $1 \div 0.75 \approx 1.33$
rad/s² 로 달라집니다.

![joint 두 개짜리 팔의 두 자세. 팔을 펴면 손끝 추가 어깨에서 1 m 떨어져 어깨의 inertia 가 1.25 이고, 팔꿈치를 직각으로 굽히면 거리의 제곱이 0.5 라 0.75 다](figures/two-link-inertia.svg)

pendulum 의 $I$ 는 늘 0.25 였지만 팔의 inertia 는 팔꿈치 각도에 따라 바뀌어서, physics engine 은 이 값을 매 step 다시 계산합니다.

### mass matrix

이번에는 팔꿈치도 풀어 두고, gravity 의 영향이 없도록 팔을 책상 위에 눕혀 수평면에서만 움직이게 해 봅시다. 팔을 편 채 멈춘 상태에서 어깨에만
torque 1 N·m 를 줍니다.

![팔을 편 채 어깨에만 torque 1 N·m 를 준 첫 순간. 팔꿈치 추는 앞으로 가속하지만 손끝 추는 제자리에 남으려 해서, 어깨 각가속도는 +4 이고 팔꿈치는 반대쪽으로 −8 만큼 꺾인다](figures/elbow-coupling.svg)

팔꿈치 torque 가 0 이면 팔꿈치 joint 가 아무 저항 없이 돌 수 있어서, 아래팔은 손끝 추를 밀지 못하고 팔꿈치 추가 가는 대로 꺾이기만 합니다. 힘을 받지 못한 손끝 추는 관성으로 제자리에 남습니다.

각도는 반시계 방향이 + 이고, 팔꿈치 각도는 위팔을 기준으로 잽니다. 어깨 torque 는 사실상 팔꿈치 추 하나만 돌리므로 어깨의 각가속도는 $1 \div 0.25 = 4$ rad/s² 이고, 팔꿈치 추는 $0.5 \times 4 = 2$ m/s² 로 앞쪽으로 가속합니다.

손끝 추의 가속도가 0 이려면 아래팔이 도는 쪽이 이 2 m/s² 를 정확히 지워야 합니다. 아래팔의 각가속도는 $\alpha_1 + \alpha_2$ 이고 길이가 0.5 m 라서 $2 + 0.5\,(\alpha_1 + \alpha_2) = 0$ 이고, $\alpha_1 = 4$ 를 넣으면 $\alpha_2 = -8$ 입니다. 팔꿈치가 위팔의 반대쪽(− 방향)으로 꺾입니다.

두 joint 의 식으로 쓰면 아래와 같습니다.

$$
1.25\,\alpha_1 + 0.5\,\alpha_2 = \tau_1, \qquad 0.5\,\alpha_1 + 0.25\,\alpha_2 = \tau_2
$$

첫 식은 어깨의 torque 와 각가속도의 관계이고 둘째 식은 팔꿈치의 관계입니다. 편 자세에서 각 숫자는 다음과 같이 나옵니다.

1. 어깨 식의 1.25 는 앞에서 구한 어깨 inertia 입니다
2. 어깨 식의 0.5 는 아래팔이 도는 만큼 손끝 추(1 kg)가 가속하는 양 $0.5\,\alpha_2$ 에 어깨까지의 거리 1 m 를 곱한 값입니다
3. 팔꿈치 식의 0.5 는 어깨가 도는 만큼 손끝 추가 가속하는 양 $1 \times \alpha_1$ 에 팔꿈치까지의 거리 0.5 m 를 곱한 값입니다
4. 팔꿈치 식의 0.25 는 팔꿈치가 손끝 추 하나를 돌리는 inertia 입니다

일반 식은 심화에서 계산합니다.

$\tau_1 = 1$, $\tau_2 = 0$ 을 넣어 풀면 $\alpha_1 = 4$, $\alpha_2 = -8$ 이 나오는데, 식의 숫자 네 개를 행렬로 모은 것을 **mass matrix** $M$ 이라고 합니다.

$$
M = \begin{bmatrix} 1.25 & 0.5 \\ 0.5 & 0.25 \end{bmatrix}
$$

왼쪽 위 1.25 는 팔꿈치를 고정했을 때의 어깨 inertia 이고, 오른쪽 아래 0.25 는 팔꿈치가 손끝 추 하나를 돌리는 inertia $1 \times 0.5^2$ 입니다.
대각선 밖의 0.5 는 한 joint 의 가속이 다른 joint 의 식에 미치는 영향이라서, 이 값이 0 이었다면 어깨 torque 를 주어도 팔꿈치의 식이 변하지 않았을 것입니다.
팔꿈치를 직각으로 굽히면 $M$ 의 대각선이 0.75 와 0.25 로 바뀌고 대각선 밖도 0.25 가 되어, 같은 $\tau = (1, 0)$ 에서 각가속도는 $(2, -2)$ 입니다.

<details><summary><b>심화: 연립방정식 풀이와 M(θ₂) 의 일반 식</b></summary>

편 자세에서 $\tau = (1, 0)$ 일 때의 풀이는 아래 순서입니다.

1. 둘째 식 $0.5\,\alpha_1 + 0.25\,\alpha_2 = 0$ 의 양변에 4 를 곱하면 $2\,\alpha_1 + \alpha_2 = 0$ 이라 $\alpha_2 = -2\,\alpha_1$ 입니다
2. 첫 식에 넣으면 $1.25\,\alpha_1 - 1.0\,\alpha_1 = 0.25\,\alpha_1 = 1$ 이라 $\alpha_1 = 4$ 이고, 1 단계 식에서 $\alpha_2 = -8$ 입니다
3. 검산: $1.25 \times 4 + 0.5 \times (-8) = 5 - 4 = 1$, $0.5 \times 4 + 0.25 \times (-8) = 2 - 2 = 0$

굽힌 자세는 둘째 식 $0.25\,\alpha_1 + 0.25\,\alpha_2 = 0$ 에서 $\alpha_2 = -\alpha_1$ 이고, 첫 식에 넣으면
$0.75\,\alpha_1 - 0.25\,\alpha_1 = 0.5\,\alpha_1 = 1$ 이라 $\alpha_1 = 2$, $\alpha_2 = -2$ 입니다.

이 팔의 mass matrix 는 팔꿈치 각도의 함수입니다.

$$
M(\theta_2) = \begin{bmatrix} 0.75 + 0.5\cos\theta_2 & 0.25 + 0.25\cos\theta_2 \\ 0.25 + 0.25\cos\theta_2 & 0.25 \end{bmatrix}
$$

$\cos 0° = 1$ 을 넣으면 1.25 와 0.5 가 나오고, $\cos 90° = 0$ 을 넣으면 0.75 와 0.25 가 나옵니다. 질량 $m_1$, $m_2$ 와 길이 $l_1$, $l_2$ 로 쓰면
왼쪽 위는 $m_1 l_1^2 + m_2(l_1^2 + l_2^2 + 2 l_1 l_2 \cos\theta_2)$ 이고, 대각선 밖은 $m_2(l_2^2 + l_1 l_2 \cos\theta_2)$, 오른쪽 아래는
$m_2 l_2^2$ 입니다(Lynch & Park, Modern Robotics 8장).

</details>

### gravity torque 와 bias force

팔을 세우면 joint 에 gravity torque 가 걸립니다. joint 마다 그보다 바깥에 있는 추의 무게(질량 × 9.81)에 수평 거리를 곱해 더하므로, 팔을 수평으로
펴면 어깨의 gravity torque 는 $9.81 \times 0.5 + 9.81 \times 1.0 = 14.715$ N·m 이고 팔꿈치는 $9.81 \times 0.5 = 4.905$ N·m 입니다. 위팔은 수평 그대로 두고 아래팔만
늘어뜨리면 손끝 추가 팔꿈치 바로 아래로 와서 어깨는 $9.81 \times 0.5 + 9.81 \times 0.5 = 9.81$ N·m 로 줄고 팔꿈치는 0 이 됩니다.

![joint 두 개짜리 팔의 gravity torque. 수평으로 편 자세에서는 어깨가 14.715 N·m 이고 팔꿈치가 4.905 N·m 다. 아래팔을 늘어뜨리면 어깨는 9.81 N·m 이고 팔꿈치는 0 이다](figures/two-link-gravity.svg)

팔이 움직이는 동안에는 도는 추가 바깥으로 쏠리는 힘(centrifugal force)처럼 속도 때문에 생기는 torque 도 더해집니다. 이 torque 와 gravity torque 를
joint 마다 합친 것이 **bias force** $c(q, \dot q)$ 입니다. 팔이 가속하지 않고 지금 상태를 지키려면 motor 가 이만큼의 torque 를 더 주어야 한다는 뜻이라서, 아래 식에서는 왼쪽에 놓습니다.

<details><summary><b>심화: 속도에서 생기는 torque 의 크기</b></summary>

팔꿈치를 직각으로 굽힌 채 어깨가 각속도 $\omega_1$ 로 돌면 손끝 추가 바깥으로 쏠리며 팔꿈치를 펴려고 합니다. 이 팔에서 그 자세를 지키는 데 필요한
팔꿈치 torque 는 $m_2 l_1 l_2 \sin\theta_2\,\omega_1^2 = 0.25 \sin\theta_2\,\omega_1^2$ 입니다. $\theta_2 = 90°$, $\omega_1 = 2$ rad/s 면
$0.25 \times 1 \times 4 = 1$ N·m 이고, 4 rad/s 면 $0.25 \times 16 = 4$ N·m 로 각속도의 제곱에 비례해 커집니다. 팔을 편 자세($\sin 0° = 0$)에서는 쏠리는
힘이 아래팔을 따라 곧게 당기기만 해서 팔꿈치를 돌리지 못합니다.

</details>

### 전체 식

joint angle 들을 묶은 vector 를 $q$ 라 하고 각속도와 각가속도를 $\dot q$, $\ddot q$ 로 쓰면, joint 가 몇 개든 equation of motion 은 아래 꼴입니다.

$$
M(q)\,\ddot q + c(q, \dot q) = \tau + \tau_{\text{접촉}}
$$

각가속도를 만드는 데 드는 torque $M\ddot q$ 에 bias force 를 더한 값이, motor 가 준 torque $\tau$ 와 접촉이 준 torque $\tau_{\text{접촉}}$ 의 합과 같다는 뜻입니다. $M$ 은 pendulum 에서 0.25
하나였고, joint 가 6 개인 SO-101 에서는 $6 \times 6$ 행렬입니다. MuJoCo 문서는 같은 식을 $M\dot v + c = \tau + J^\top f$ 로 적습니다.

- $\dot v$ 는 각가속도이고, hinge 만 있으면 $\ddot q$ 와 같습니다
- $f$ 는 접촉 같은 constraint 의 힘입니다
- $J^\top$ 은 그 힘을 joint 의 torque 로 바꾸는 행렬입니다

MuJoCo 는 매 step 계산한 $c$ 를 `qfrc_bias` 에 저장합니다.

> **오해** joint 마다 pendulum 식을 하나씩 따로 쓰면 됩니다.
>
> **사실** 어깨에만 torque 를 줘도 팔꿈치가 −8 rad/s² 로 꺾였듯 joint 들은 mass matrix 의 대각선 밖 숫자로 얽혀 있어서, 따로 계산하면 틀린 답이 나옵니다.

**확인 문제.** 팔을 편 채 멈춘 상태에서 이번에는 팔꿈치에만 torque 1 N·m 를 줍니다($\tau_1 = 0$, $\tau_2 = 1$, gravity 없음). 두 joint 의
각가속도는 얼마일까요?

<details><summary>답 보기</summary>

편 자세의 식은 $1.25\,\alpha_1 + 0.5\,\alpha_2 = 0$, $0.5\,\alpha_1 + 0.25\,\alpha_2 = 1$ 입니다.

1. 첫 식에서 $\alpha_1 = -0.5\,\alpha_2 \div 1.25 = -0.4\,\alpha_2$
2. 둘째 식에 넣으면 $0.5 \times (-0.4\,\alpha_2) + 0.25\,\alpha_2 = 0.05\,\alpha_2 = 1$ 이라 $\alpha_2 = 20$
3. $\alpha_1 = -0.4 \times 20 = -8$

답: 어깨는 −8 rad/s² 이고 팔꿈치는 20 rad/s² 입니다. 팔꿈치를 돌렸더니 어깨가 반대로 돕니다.

</details>

## MJCF 모델 파일

physics engine 이 $M$ 과 $c$ 를 만들고 접촉을 계산하려면 URDF 에 적는 연결·joint 자리·축 말고도 질량과 inertia, 충돌용 모양과 마찰 계수,
actuator, timestep 이 더 필요합니다. MuJoCo 의 모델 형식인 MJCF 는 이 정보를 `<body>` 같은 태그로 적는 XML 입니다. MuJoCo 는 URDF 도 읽지만,
actuator 나 접촉 설정처럼 URDF 에 없는 정보는 MJCF 로 더 적어야 합니다.

![두 joint 팔을 적은 MJCF 의 구조. worldbody 안에 위팔 body, 그 안에 아래팔 body 가 들어 있고, body 마다 joint·geom·질량이 있다. actuator 는 따로 모아 어느 joint 를 돌리는지 적는다](figures/mjcf-tree.svg)

부품 하나가 **body** 이고, MuJoCo 는 body 를 휘지 않는 rigid body 로 계산합니다. body 를 다른 body 안에 넣으면 바깥 body 에 붙어 있다는 뜻이라,
모델 전체는 맨 바깥의 `worldbody` 에서 시작하는 tree 가 됩니다. body 에 적은 joint 는 바깥 body 를 기준으로 움직이는 방식을 정하고, joint 가 없는
body 는 URDF 의 fixed joint 처럼 바깥 body 에 고정됩니다.

| MJCF joint | 움직임 | DOF | URDF 의 비슷한 것 |
| --- | --- | --- | --- |
| hinge | 축 하나를 중심으로 회전 | 1 | revolute, continuous |
| slide | 축 방향으로 이동 | 1 | prismatic |
| ball | 한 점을 중심으로 모든 방향 회전 | 3 | 없음 |
| free | 공중에서 자유로운 이동과 회전 | 6 | 없음 |

DOF(degree of freedom)는 움직일 수 있는 방향의 수입니다. 로봇이 집어 올릴 상자처럼 어디에도 붙지 않은 물체에는 free joint 를 답니다. 물체의 방향은 숫자 4 개로 적는 quaternion 으로 나타내서 위치를 적는 숫자는 자리 3 개와 방향 4 개로 7 개입니다. 방향이 바뀌는 방식은 세 방향의 회전뿐이라 속도는 옮겨 가는 속도 3 개와 각속도 3 개로 6 개입니다. MuJoCo 는 두
개수를 `nq` 와 `nv` 로 따로 셉니다.

| 장면 | 위치를 적는 숫자 `nq` | 속도를 적는 숫자 `nv` |
| --- | --- | --- |
| hinge 6 개짜리 SO-101 팔 | 6 | 6 |
| 상자 하나 (free joint) | $3 + 4 = 7$ | $3 + 3 = 6$ |
| SO-101 팔 + 상자 하나 | $6 + 7 = 13$ | $6 + 6 = 12$ |

### geom 과 질량

body 의 모양은 **geom** 으로 적는데, sphere·box·cylinder·capsule(양 끝이 반구인 원기둥) 같은 단순한 모양과 삼각형을 이어 붙인 mesh 가
있습니다. geom 은 접촉 계산에 쓰이고, 질량을 따로 적지 않으면 부피 × 밀도로 질량과 inertia 를 정하는 데도 쓰입니다. 기본 밀도는 물과 같은
1000 kg/m³ 라서 한 변 0.1 m 인 상자 geom 은 $0.1^3 \times 1000 = 1$ kg 입니다.

단순한 모양은 접촉 검사가 빠릅니다. 반지름이 0.05 m 와 0.03 m 인 공 두 개라면 중심 거리가 반지름의 합 $0.05 + 0.03 = 0.08$ m 보다 작은지만 보면 됩니다.

mesh 는 MuJoCo 가 그 mesh 를 감싸는 convex hull(안쪽으로 파인 곳이 없는 가장 작은 껍질)로
바꿔 접촉을 계산해서, 컵 안쪽이나 손가락 사이 홈처럼 오목한 곳은 메워진 것처럼 닿습니다. 그래서 오목한 부품은 볼록한 조각 여러 개로 나눠 적습니다.

같은 1 kg, 0.5 m 팔이라도 질량이 끝에 몰렸는지 고르게 퍼졌는지에 따라 inertia 가 0.25 와 0.083 kg·m² 로 세 배 차이 나므로, 모델의 질량
분포가 실물과 다르면 같은 torque 에서 움직임이 달라집니다.

<details><summary><b>심화: 질량 분포와 inertia</b></summary>

| 모델 | 무게중심 (축에서) | inertia | torque 1 N·m 의 각가속도 | 수평 자세의 gravity torque |
| --- | --- | --- | --- | --- |
| 끝에 몰린 추 | 0.5 m | $1 \times 0.5^2 = 0.25$ | $1 \div 0.25 = 4$ | $9.81 \times 0.5 = 4.905$ |
| 고르게 퍼진 막대 | 0.25 m | $1 \times 0.5^2 \div 3 \approx 0.083$ | $1 \div 0.083 = 12$ | $9.81 \times 0.25 = 2.4525$ |

![같은 1 kg, 0.5 m 팔의 두 모델. 질량이 끝에 몰린 추는 inertia 가 0.25 라 torque 1 에 각가속도가 4 이고, 막대 전체에 고르게 퍼진 막대는 inertia 가 0.083 이라 각가속도가 12 다. 수평 자세의 gravity torque 도 4.905 와 2.45 로 다르다](figures/inertia-compare.svg)

고르게 퍼진 막대는 질량의 많은 부분이 축 가까이에 있어 inertia 가 $ml^2 \div 3$ 으로 추의 3 분의 1 이고, 무게중심도 가운데라 gravity torque 가
절반입니다.

</details>

### MuJoCo Menagerie 의 SO-101

Google DeepMind 는 2022 년부터 실제 로봇을 옮겨 적은 MJCF 모음인 MuJoCo Menagerie 를 공개하고 있습니다. SO-101 모델은 팔 joint 5 개와 집게
joint 1 개로 hinge 가 6 개이고 손목에 카메라가 달려 있는데, 원본 MJCF 에서 integrator 를 implicitfast 로 바꾸고 팔과 집게에 단순한 충돌용
geom 을 더했습니다. 이 강의에서 쓰는 `<option>` 값을 MuJoCo 기본값과 비교하면 아래와 같습니다.

| `<option>` 항목 | 뜻 | MuJoCo 기본값 | Menagerie SO-101 |
| --- | --- | --- | --- |
| `timestep` | 한 step 의 시간 | 0.002 초 | 0.005 초 |
| `integrator` | 속도와 위치를 고치는 계산 방법(timestep 과 안정성 절) | Euler | implicitfast |

SO-101 의 URDF 와 MJCF 는 따로 만든 파일이라 숫자가 모두 같지는 않습니다. 모든 joint angle 이 0 인 자세에서 직접 계산해 보면, URDF 의
`gripper_frame_link` 와 MJCF 의 `gripperframe` site(모델에 이름 붙여 둔 점)가 19.9 mm 떨어져 있습니다. 그래서 URDF 로 [Inverse
Kinematics](../inverse-kinematics/README.md) 의 목표 joint angle 을 구하고 MJCF 로 도착한 자리를 재면 팔이 정확히 움직여도 2 cm 가까이 틀린
것처럼 보입니다. 두 파일을 함께 쓸 때는 같은 점을 쓰는지부터 확인합니다.

**확인 문제.** SO-101 팔 옆에 상자를 두 개 놓은 장면에서 `nq` 와 `nv` 는 각각 몇일까요?

<details><summary>답 보기</summary>

hinge 하나는 위치 1 개와 속도 1 개이고, free joint 상자 하나는 위치 7 개와 속도 6 개입니다.

| | 팔 | 상자 1 | 상자 2 | 합 |
| --- | --- | --- | --- | --- |
| `nq` | 6 | 7 | 7 | 20 |
| `nv` | 6 | 6 | 6 | 18 |

답: `nq` = 20, `nv` = 18 입니다.

</details>

## 접촉과 soft contact

physics engine 은 매 step 두 geom 이 겹쳤는지 검사하고, 겹쳤으면 접촉(contact)으로 보고 닿은 면에 수직으로 밀어내는 normal force 를 계산합니다.
바닥에 가만히 놓인 1 kg 상자라면 바닥이 위로 9.81 N 을 밀어 gravity 와 균형을 이룹니다. 그런데 step 단위로 끊어 계산하면 상자가 바닥에 조금
들어간 뒤에야 닿은 것을 알게 되므로, MuJoCo 는 조금 겹치는 것을 허용하고 겹친 깊이(penetration)에 따라 커지는 힘으로 밀어냅니다. 이렇게 약간
말랑하게 계산하는 접촉이 **soft contact** 입니다.

예를 들어 바닥을 단단함(stiffness) $k = 10000$ N/m 인 용수철로 두면, 1 kg 상자가 멈춰 있으려면 $k \times (\text{침투}) = 9.81$ 이어야 해서 침투는
$9.81 \div 10000 \approx 0.001$ m, 약 1 mm 입니다. 속도에 맞서는 damping 도 함께 넣어 상자가 출렁이지 않게 합니다.

![바닥에 놓인 1 kg 상자. gravity 9.81 N 이 아래로, 접촉의 normal force 9.81 N 이 위로 작용하고, 단단함 10000 N/m 인 접촉에서 상자는 바닥에 약 1 mm 파고든 채로 멈춘다](figures/contact-spring.svg)

MuJoCo 는 이 단단함을 geom 의 `solref` 에 N/m 대신 시간으로 적습니다. 기본값 `solref="0.02 1"` 의 첫 숫자 0.02 초는 겹침을 되돌리는 데 걸리는 시간의 기준인 time constant 이고, 클수록 무른 접촉이 됩니다. 둘째 숫자 1 은 damping ratio 이며, 1 이면 출렁이지 않으면서 가장 빨리 제자리로 돌아오는 critical damping 입니다. 침투가 깊어질수록 접촉을 단단하게 바꾸는 설정(`solimp`)도 있고, 이 강의는 기본값을 그대로 씁니다.

기본 `solref` 는 N/m 값이 아니라 질량에 맞춰 단단함을 정해서, 위 예시의 $k = 10000$ 과 같지 않습니다. 1 kg 상자에서 잰 침투 0.108 mm 를 정지 조건에 거꾸로 넣으면 $k \approx 9.81 \div 0.000108 \approx 91000$ N/m 로, 예시보다 약 9 배 단단하고 그래서 침투가 1 mm 보다 훨씬 작습니다.

![MuJoCo 3.13 으로 직접 잰 1 kg 상자의 정지 침투. solref time constant 를 0.02 초(기본값), 0.01 초(SO-101 집게), 0.005 초로 줄이면 침투는 0.108, 0.061, 0.043 mm 로 줄어든다. 같은 기본값에서 10 g 상자도 0.108 mm 다](figures/contact-solref.svg)

위 그림은 한 변 10 cm 상자를 바닥에 놓고 MuJoCo 3.13 으로 3 초 동안 simulation 한 뒤 잰 침투입니다. 질량을 1 kg 에서 10 g 으로 바꿔도 침투가
0.108 mm 로 같은데, `solref` 가 질량에 맞춰 단단함을 정해서 가볍든 무겁든 같은 시간 안에 겹침을 되돌리기 때문입니다.

<details><summary><b>심화: time constant 와 정지 침투</b></summary>

MuJoCo 문서(Modeling 장의 Solver parameters)의 식에서 정지 침투는 time constant 의 제곱에 비례하고 접촉 전 가속도(바닥의 상자라면 gravity 가속도)에 비례하는데, 질량은 식에 들어 있지 않습니다. 그래서 상자가 1 kg 이든 10 g 이든 침투가 같습니다.

같은 식대로라면 time constant 를 절반으로 줄일 때 침투는 4 분의 1 이 되어야 하지만, 실제로 잰 침투는 0.108 mm 에서 0.061 mm 로 약 1.8 분의 1 만 줄었습니다. 침투 깊이에 따라 단단함이 바뀌고(`solimp`) 상자는 네 모서리가 닿기 때문입니다.

</details>

접촉 힘은 닿기 전에는 0 이고 닿는 순간 수 N 으로 갑자기 커지며, 상자의 네 모서리처럼 여러 곳이 동시에 닿으면 한 곳의 힘이 다른 곳의 힘을 바꿉니다.
그래서 MuJoCo 는 한 step 안에서 모든 접촉점의 힘과 마찰을 constraint solver 로 함께 구합니다. 기본 solver 인 Newton 은 최대 100 번 반복하다가
오차가 `tolerance`(기본 $10^{-8}$)보다 작아지면 멈춥니다.

**확인 문제.** 접촉을 단단함 5000 N/m 인 용수철로 보면 바닥에 놓인 1 kg 상자는 대략 몇 mm 파묻힐까요?

<details><summary>답 보기</summary>

정지하려면 $5000 \times (\text{침투}) = 9.81$ 이어야 하므로 침투는 $9.81 \div 5000 \approx 0.00196$ m, 약 2 mm 입니다. 단단함이 10000 N/m 의 절반이라
침투는 두 배입니다.

</details>

## 마찰과 grasp

바닥에 놓인 상자를 옆으로 밀면 마찰이 미끄러짐을 막는데, 마찰 힘의 크기에는 한계가 있습니다.

$$
\text{마찰 힘} \le \mu \times (\text{normal force})
$$

$\mu$(mu)는 두 면이 얼마나 미끄러지기 어려운지를 나타내는 friction coefficient 이고, 이 규칙을 Coulomb friction 이라고 합니다. 1 kg 상자를
$\mu = 1$ 인 바닥에서 밀면 한계는 $1 \times 9.81 = 9.81$ N 입니다.

| 미는 힘 | 마찰 힘의 한계 | 실제 마찰 힘 | 힘의 합 | 가속도 |
| --- | --- | --- | --- | --- |
| 5 N | 9.81 N | 5 N | 0 | 0 (움직이지 않음) |
| 9.81 N | 9.81 N | 9.81 N | 0 | 0 (미끄러지기 직전) |
| 12 N | 9.81 N | 9.81 N | $12 - 9.81 = 2.19$ N | 2.19 m/s² |

![미는 힘에 따른 마찰 힘. 마찰 힘은 미는 힘과 같이 커지다가 한계 μ × 9.81 = 9.81 N 에서 멈추고, 그보다 세게 밀면 남는 힘만큼 상자가 가속한다](figures/friction-limit.svg)

MuJoCo geom 의 마찰 기본값은 `friction="1 0.005 0.0001"` 이고 첫 숫자가 미끄러짐(sliding)의 $\mu$ 입니다. 뒤의 두 숫자는 접촉점을 축으로 비틀리는 회전과 구르는 회전을 막는 계수이며, 이 강의의 계산에는 쓰지 않습니다.

기본 `condim="3"`(contact dimension, 접촉이 막는 방향의 수)에서는 미끄러짐만 막고, `condim="6"` 이면 비틀림과 구름까지 막습니다. 닿은 두 geom 의 $\mu$ 가 다르면 항목마다 큰 값을 씁니다.

> **오해** 마찰 힘은 늘 $\mu \times (\text{normal force})$ 입니다.
>
> **사실** 그 값은 한계일 뿐이고, 미끄러지지 않는 동안의 마찰 힘은 미는 힘만큼만 생깁니다. 5 N 으로 민 상자가 9.81 N 의 마찰을 받는다면 상자가 거꾸로 밀려 와야 합니다.

### 집게로 물체를 들 때

두 손가락이 0.1 kg 큐브(무게 $0.1 \times 9.81 = 0.981$ N)를 양옆에서 누르면 누르는 힘이 손가락 면의 normal force 가 되어, 손가락 하나가
위로 받쳐 줄 수 있는 마찰은 $\mu \times (\text{누르는 힘})$ 까지입니다. 큐브가 미끄러지지 않으려면 $2 \times \mu \times (\text{누르는 힘}) \ge 0.981$
이어야 합니다.

| $\mu$ | 손가락마다 0.6 N 으로 누를 때 마찰의 한계 $2 \times \mu \times 0.6$ | 결과 | 필요한 최소 누르는 힘 $0.981 \div (2\mu)$ |
| --- | --- | --- | --- |
| 1 | 1.2 N | 들립니다 | 0.49 N |
| 0.6 | 0.72 N | 미끄러집니다 | 0.82 N |

![두 손가락으로 0.1 kg 큐브를 0.6 N 씩 누를 때. μ = 1 이면 마찰 한계 1.2 N 이 무게 0.981 N 보다 커서 들리고, μ = 0.6 이면 0.72 N 이라 미끄러진다](figures/grasp.svg)

simulation 에서 $\mu = 1$ 로 학습한 집기 동작을 $\mu = 0.6$ 인 매끈한 실물 큐브에 쓰면 큐브가 손가락 사이로 빠집니다. MuJoCo 문서도 미끄러짐을
고칠 때 먼저 집게의 최대 힘 × sliding friction 계수가 물체 무게보다 충분히 큰지 확인하라고 적습니다.

마찰 한계 안쪽이어도 soft contact 는 속도가 정확히 0 인 상태를 보장하지 않아서, 오래 쥐고 있으면 물체가 천천히 미끄러질 수 있습니다(slow
slippage). 문서가 권하는 대처는 세 가지입니다.

- `cone` 은 마찰 한계의 모양입니다. 기본 pyramidal 은 한계를 각진 피라미드로 근사하고, elliptic 은 둥근 원뿔로 정확히 계산합니다
- `impratio` 는 마찰을 normal force 보다 몇 배 단단하게 할지를 정하는 값이고, 1 보다 크게 하면 미끄러짐이 줄어듭니다
- `noslip_iterations` 는 접촉을 푼 뒤 미끄러짐만 줄이도록 더 반복하는 횟수입니다

Menagerie 의 SO-101 은 elliptic cone 에 `impratio="10"` 을 쓰고, 집게의 충돌용 geom 에는 `condim="6"` 과 `solref="0.01 1"` 을 줍니다.

**확인 문제.** $\mu = 0.5$ 인 손가락 두 개로 0.2 kg 물체를 집으려면 손가락마다 최소 몇 N 으로 눌러야 할까요?

<details><summary>답 보기</summary>

1. 물체의 무게는 $0.2 \times 9.81 = 1.962$ N 입니다
2. 미끄러지지 않으려면 $2 \times 0.5 \times (\text{누르는 힘}) \ge 1.962$ 이고, $2 \times 0.5 = 1$ 이라 누르는 힘이 1.962 N 이상이어야 합니다

답: 손가락마다 1.962 N 이상입니다.

</details>

## timestep 과 안정성

physics engine 의 $\Delta t$ 를 timestep 이라고 하고, MuJoCo 기본값은 0.002 초(1 초에 500 step)입니다. MuJoCo 문서는 timestep 을 속도와
정확도의 trade-off 를 정하는 가장 중요한 parameter 로 꼽습니다. 작을수록 정확하고 안정하지만 step 수가 늘어 계산이 오래 걸리고, 너무 크면 값이 끝없이 커지는 발산이 생깁니다.

### 용수철로 본 timestep 의 한계

접촉을 용수철처럼 계산하므로 용수철 하나로 timestep 의 영향을 볼 수 있습니다. 단단함 $k = 100$ N/m 인 용수철에 1 cm 눌려 있던 1 kg 물체를 놓으면
용수철은 벗어난 거리 $x$ 의 반대쪽으로 $-kx$ 의 힘으로 당깁니다. semi-implicit Euler 로 계산하면 $\Delta t = 0.1$ 초에서는 물체가 −0.01 m 와 0.01 m
사이를 오가지만, $\Delta t = 0.3$ 초에서는 −0.08, 0.55, −3.77, 25.84 m 로 부호를 바꾸며 점점 멀리 벗어납니다.

![단단함 100 N/m 용수철에 1 cm 눌린 1 kg 물체. Δt = 0.1 초면 −0.01 과 0.01 사이를 오가고, Δt = 0.3 초면 −0.08, 0.55, −3.77, 25.84 로 튀며 발산한다](figures/timestep-spring.svg)

$\Delta t = 0.3$ 에서는 첫 step 의 힘 −1 N 이 0.3 초 동안 그대로 작용해 물체를 원래 자리 너머 −0.08 m 까지 보내고, 그 자리의 더 큰 힘이 다시
반대쪽으로 더 멀리 보냅니다. 물체가 네 번 계산하는 사이에 25 m 밖으로 날아가는 것은 물리 법칙이 아니라 계산 방식 때문이고, 발산하지 않으려면 아래 조건을
지켜야 합니다.

$$
\Delta t < 2\sqrt{\frac{m}{k}}
$$

$k = 100$, $m = 1$ 이면 $2\sqrt{1 \div 100} = 0.2$ 초가 경계라서 0.1 초는 안정하고 0.3 초는 발산합니다. MuJoCo 문서는 같은 한계를
$h \lesssim 2/\omega_{\max}$ 로 적는데, $h$ 는 timestep 이고 $\omega_{\max}$ 는 모델에서 가장 빨리 진동하는 부분의 각진동수입니다. 각진동수는 한 번 오가는 것을 $2\pi$ rad 로 셀 때 1 초에 몇 rad 인지를 뜻하고, 용수철이라면 $\sqrt{k/m}$ 입니다.

| 단단함 $k$ (N/m) | 질량 $m$ (kg) | 경계 $2\sqrt{m / k}$ (초) | 1 초에 필요한 최소 step 수 |
| --- | --- | --- | --- |
| 100 | 1 | 0.2 | 5 |
| 10000 | 1 | 0.02 | 50 |
| 1000000 | 1 | 0.002 | 500 |
| 10000 | 0.01 | 0.002 | 500 |

접촉이 단단하고 부품이 가벼울수록 timestep 이 작아야 해서, 같은 $k = 10000$ 바닥이라도 10 g 부품이 올라가면 경계가 0.002 초로 떨어집니다.
MuJoCo 의 `solref` 는 단단함 $k$ 대신 time constant 를 적고, engine 이 질량에 맞춰 $k$ 를 정합니다. 그래서 10 g 부품이 올라가도 $k$ 와 $m$ 을 따로 볼 필요 없이, time constant 가 timestep 의 몇 배인지만 봅니다. 문서는 time constant 를 timestep 의
2 배 이상으로 두라고 하고, 기본으로 켜져 있는 `refsafe` flag 가 이를 강제합니다. 기본값은 0.02 초 ÷ 0.002 초 = 10 배이고, SO-101 집게는
0.01 초 ÷ 0.005 초 = 2 배로 하한에 딱 맞습니다.

<details><summary><b>심화: 두 timestep 의 step 표와 안정 조건</b></summary>

$\Delta t = 0.1$ 초:

| step | 위치 $x$ | 속도 $v$ | 힘 $-100x$ | 새 속도 $v + \text{힘} \times 0.1$ | 새 위치 $x + \text{새 속도} \times 0.1$ |
| --- | --- | --- | --- | --- | --- |
| 0 | 0.01 | 0 | −1 | −0.1 | 0 |
| 1 | 0 | −0.1 | 0 | −0.1 | −0.01 |
| 2 | −0.01 | −0.1 | 1 | 0 | −0.01 |
| 3 | −0.01 | 0 | 1 | 0.1 | 0 |
| 4 | 0 | 0.1 | 0 | 0.1 | 0.01 |

$\Delta t = 0.3$ 초:

| step | 위치 $x$ | 속도 $v$ | 힘 $-100x$ | 새 속도 $v + \text{힘} \times 0.3$ | 새 위치 $x + \text{새 속도} \times 0.3$ |
| --- | --- | --- | --- | --- | --- |
| 0 | 0.01 | 0 | −1 | −0.3 | −0.08 |
| 1 | −0.08 | −0.3 | 8 | 2.1 | 0.55 |
| 2 | 0.55 | 2.1 | −55 | −14.4 | −3.77 |
| 3 | −3.77 | −14.4 | 377 | 98.7 | 25.84 |

조건 $\Delta t < 2\sqrt{m/k}$ 는 $k\,\Delta t^2 / m < 4$ 와 같습니다.

| $\Delta t$ | $k \Delta t^2 / m = 100 \times \Delta t^2$ | 4 보다 작은가 | 결과 |
| --- | --- | --- | --- |
| 0.1 | $100 \times 0.01 = 1$ | 예 | 오갑니다 |
| 0.19 | $100 \times 0.0361 = 3.61$ | 예 | 오갑니다 |
| 0.21 | $100 \times 0.0441 = 4.41$ | 아니오 | 발산합니다 |
| 0.3 | $100 \times 0.09 = 9$ | 아니오 | 발산합니다 |

PID 의 P 항도 오차에 비례하는 힘이라서 용수철과 같은 꼴이고, P 제어를 계산할 때도 $K_p \Delta t^2 / m$ 꼴의 같은 숫자가 안정성을 정합니다.

</details>

### integrator 와 계산 시간

속도와 위치를 고치는 방법을 integrator 라고 합니다. MuJoCo 의 기본값 Euler 는 앞에서 쓴 semi-implicit Euler 입니다. 문서는 대부분의 모델에 implicitfast 를 권합니다. implicit 계산은 힘을 지금 값이 아니라 다음 순간의 값으로 구해서 큰 timestep 에서도 값이 덜 커지고, implicitfast 는 계산량이 Euler 와 비슷합니다. position actuator 의 속도 항 $k_v$ 를 쓸 때도 implicitfast 나 implicit 을 쓰라고 하며, SO-101 도 implicitfast 를 씁니다.

<details><summary><b>심화: MuJoCo 의 integrator</b></summary>

`<option integrator>` 로 고르는 integrator 는 아래와 같습니다(MuJoCo 문서 Computation 장의 Numerical Integration).

| integrator | 계산 방법 | 쓰임 |
| --- | --- | --- |
| Euler (기본값) | semi-implicit Euler 에 joint damping 만 implicit 적용 | 예전 모델과의 호환 |
| implicit | 접촉 힘을 뺀 모든 힘을 다음 순간 기준으로 계산 | 여러 link 진자처럼 회전이 서로 얽힌 계 |
| implicitfast | implicit 에서 속도 때문에 생기는 힘(Coriolis·centrifugal)을 뺀 더 빠른 계산 | 문서가 대부분의 모델에 권하는 선택, Menagerie 의 SO-101 |
| RK4 | 한 step 안에서 계산을 네 번 하는 방법 | 에너지가 거의 보존되는 계 |

문서는 explicit Euler(위치를 먼저 옮기고 속도를 나중에 고치는 방법)를 지원하지 않는다고 적는데, semi-implicit Euler 가 계산량은 같으면서 더
안정하기 때문입니다.

</details>

timestep 을 줄이면 계산 시간이 늘어납니다. 앞에서 잰 SO-101 의 step 당 약 3.2 µs 로 계산하면 아래와 같습니다.

| timestep | simulation 1 초의 step 수 | 계산 시간 | 실제 시간 대비 배속 |
| --- | --- | --- | --- |
| 5 ms | 200 | 0.64 ms | 약 1560 배 |
| 2 ms | 500 | 1.6 ms | 약 625 배 |
| 0.5 ms | 2000 | 6.4 ms | 약 156 배 |

실시간으로 simulation 하려면 timestep 이 step 하나의 계산 시간보다 커야 하고(RK4 는 4 배), 접촉이 많은 장면일수록 step 하나가 오래 걸립니다.
학습처럼 빠를수록 좋은 경우에는 발산하지 않는 범위에서 timestep 을 최대한 크게 잡습니다.

> **오해** simulation 이 발산하면 모델의 물리가 틀린 것입니다.
>
> **사실** 용수철에서 봤듯 같은 모델도 timestep 만 0.1 초에서 0.3 초로 바꾸면 발산하므로, 물체가 갑자기 날아가면 먼저 timestep 과 접촉의 단단함을 의심합니다.

**확인 문제.** $k = 400$ N/m, $m = 1$ kg 인 용수철을 semi-implicit Euler 로 계산할 때 발산하지 않는 $\Delta t$ 의 경계는? $\Delta t = 0.12$
초로 계산하면 어떻게 될까요?

<details><summary>답 보기</summary>

1. 경계는 $2\sqrt{1 \div 400} = 2 \times 0.05 = 0.1$ 초입니다
2. $\Delta t = 0.12$ 이면 $k\,\Delta t^2 / m = 400 \times 0.0144 = 5.76$ 으로 4 를 넘습니다

답: 경계는 0.1 초이고, 0.12 초로 계산하면 발산합니다.

</details>

## actuator 와 제어

모델 파일에서 joint 를 돌리는 장치를 **actuator** 라고 합니다. actuator 는 controller 가 정한 숫자 하나(control input)를 torque 로 바꿔 joint 에 가합니다.
그 숫자를 torque 로 바꾸는 규칙에 따라 종류가 나뉩니다.

![두 가지 제어 구조. 위는 torque 제어로, 바깥의 controller 가 PD 와 gravity compensation 으로 torque 를 계산해 넣는다. 아래는 position 제어로, 목표 각도를 넣으면 engine 안의 PD 가 torque 를 계산한다. 둘 다 torque 는 ±2.94 N·m 로 잘린다](figures/control-structure.svg)

`<motor>` 는 명령값을 그대로 torque 로 내는 torque 제어라서, PD 같은 controller 를 바깥에서 짜서 $\tau = K_p\,(q_{\text{목표}} - q) - K_d\,\dot q$
를 계산해 넣습니다. `<position>` 은 명령값을 목표 각도로 보고 engine 안에서 아래 식으로 torque 를 계산하는 position 제어입니다.

$$
\tau = k_p\,(\text{명령값} - q) - k_v\,\dot q
$$

기본값은 $k_p = 1$, $k_v = 0$ 이고 `forcerange` 로 torque 의 한계를 정합니다. SO-101 의 관절에 쓰는 STS3215 servo 는 목표 각도를 받아 servo 안에서 motor 를 제어하므로 이 방식과 같습니다.

Menagerie 의 SO-101 은 position actuator 에 $k_p = 998.22$ N·m/rad, $k_v = 2.731$ N·m·s/rad, `forcerange="-2.94 2.94"` 를 쓰는데, 모델 파일의
주석에 따르면 SO-101 을 제어하는 software 인 LeRobot 의 servo gain 을 그대로 옮긴 값이 아닙니다. servo 의 P gain 을 16 으로 가정하고 주석이 인용한 방법으로 계산한 값이며, 16 을 고른 이유는 주석에 없습니다. 멈춘 joint 가 목표에서 0.1 rad
떨어져 있으면 계산한 torque 는 $998.22 \times 0.1 = 99.8$ N·m 지만 한계에 걸려 2.94 N·m 로 잘립니다. 이렇게 잘리는 것을 saturation 이라고 하며,
한계에 닿기 시작하는 오차는 $2.94 \div 998.22 \approx 0.00295$ rad, 약 0.17° 입니다.

![SO-101 position actuator 의 오차와 torque. 계산한 torque 998.22 × 오차는 오차 0.00295 rad(0.17°)에서 한계 2.94 N·m 에 닿고, 그보다 큰 오차에서는 늘 2.94 N·m 로 잘린다](figures/position-saturation.svg)

joint 가 거의 멈춰 있어 $k_v \dot q$ 항이 작다면, 오차가 1° 든 30° 든 torque 는 늘 2.94 N·m 로 같습니다. 오차에 비례해 미는 PD 처럼 동작하는 구간은 목표에서 0.17° 안쪽뿐입니다.

> **오해** position 제어에서는 명령값을 넣는 순간 joint 가 그 각도로 옮겨 갑니다.
>
> **사실** joint 에는 engine 이 계산한 torque 가 가해지고, equation of motion 에 따라 가속하고 감속하며 다가갑니다. 그래서 시간이 걸리고, gravity 때문에 목표를 지나치거나 못 미칠 수도 있습니다.

### gravity compensation

PD 만으로 팔을 붙잡으면 멈춘 뒤에는 D 항이 0 이라 P 항 혼자 gravity 를 버텨야 해서, (gravity torque) ÷ P gain 만큼 처진 채 남습니다. MuJoCo 3.13
으로 SO-101 의 모든 joint angle 을 0 으로 두고 계산한 bias force 의 크기는 `shoulder_lift` 가 0.573 N·m 이고, `elbow_flex` 는
0.483 N·m 이며 `wrist_flex` 는 0.130 N·m 입니다.

| 제어 | P gain | `shoulder_lift` 의 처짐 |
| --- | --- | --- |
| 바깥에서 짠 PD (torque 제어) | $K_p = 10$ | $0.573 \div 10 = 0.0573$ rad $\approx 3.3°$ |
| Menagerie 의 position actuator | $k_p = 998.22$ | $0.573 \div 998.22 \approx 0.00057$ rad $\approx 0.033°$ |
| PD + gravity compensation | $K_p = 10$ | 0 |

physics engine 은 매 step bias force $c(q, \dot q)$ 를 미리 계산하므로 그 값을 torque 에 그대로 더할 수 있습니다.

$$
\tau = K_p\,(q_{\text{목표}} - q) - K_d\,\dot q + c(q, \dot q)
$$

더한 bias force 가 gravity 와 속도에 따른 torque 를 미리 상쇄하므로 PD 는 목표와의 차이만 고치면 되는데, 이 방법을 **gravity compensation**
이라고 합니다. pendulum 하나의 $mgl\sin\theta$ 는 손으로 계산할 수 있지만 joint 가 여럿이면 engine 이 모델 파일로 계산한 값을 씁니다. 이 자세에서
`shoulder_lift` 는 gravity 를 버티는 데만 한계 2.94 N·m 의 약 19.5%($0.573 \div 2.94 \approx 0.195$)를 씁니다.

### physics step, 제어 주기, 카메라 frame

SO-101 의 physics 는 5 ms 마다(1 초에 200 번) 계산하므로, controller 가 20 ms 마다(1 초에 50 번) 명령값을 정하면 명령값 하나가 physics step
4 번 동안 그대로 쓰입니다. 30 fps 카메라 영상은 $1000 \div 30 \approx 33.3$ ms 마다 한 장이면 되고 그림 한 장을 그리는 데는 physics step 보다 훨씬
오래 걸려서, simulation 시각이 frame 시각을 처음 넘는 step 에서만 그립니다(33.3 ms 의 frame 은 35 ms step 에서).

![100 ms 동안의 세 주기. physics step 은 5 ms 마다 계산하고 controller 는 20 ms 마다 명령값을 정하며, camera 는 33.3 ms 마다 frame 을 하나 그린다. 명령값 하나는 physics step 4 번 동안 쓰인다](figures/timing.svg)

실제 로봇에서는 명령이 motor 에 닿기까지 시간이 걸리는데, MuJoCo 3.5 부터 actuator 에 `delay` 속성이 있어 정한 시간만큼 지난 명령값을
쓰게 할 수 있습니다.

**확인 문제.** physics timestep 이 2 ms 이고 controller 가 100 Hz 로 계산합니다. 명령값 하나가 physics step 몇 번 동안 쓰일까요? `elbow_flex` 의
bias force 0.483 N·m 를 $K_p = 5$ 인 PD 만으로 버티면 대략 몇 rad 처질까요?

<details><summary>답 보기</summary>

1. controller 는 $1000 \div 100 = 10$ ms 마다 계산하고, 그동안 physics step 은 $10 \div 2 = 5$ 번 진행됩니다
2. 처짐은 $0.483 \div 5 \approx 0.097$ rad, 약 5.5° 입니다

답: 5 번, 약 0.097 rad 입니다. gravity compensation 으로 0.483 N·m 를 미리 더하면 처짐은 0 이 됩니다.

</details>

## sim-to-real gap

simulation 에서 잘 되던 동작이 실제 로봇에서 잘 안 되는 차이를 **sim-to-real gap** 이라고 합니다. 원인은 모델 파일의 숫자가 실물과 다른 경우와
실물의 현상이 모델에 아예 없는 경우로 나뉩니다.

실제 SO-101 의 부품이 모델보다 20% 무겁다고 합시다. 그러면 `shoulder_lift` 가 버텨야 하는 torque 는 $0.573 \times 1.2 = 0.688$ N·m 인데 gravity compensation
은 0.573 N·m 만 더합니다. 남는 $0.688 - 0.573 = 0.115$ N·m 를 $K_p = 10$ 인 PD 가 버티면 $0.115 \div 10 = 0.0115$ rad 처지고, `shoulder_lift` 축에서
집게 끝까지가 0.35 m 라고 가정하면 집게 끝은 $0.35 \times 0.0115 \approx 0.004$ m, 약 4 mm 내려갑니다. 0.573 N·m 는 모든 joint angle 이 0 인 자세의 값이라서 이 계산도 그 자세에서만 맞습니다.

마찰 계수가 틀리면 앞의 집기 표처럼 큐브가
미끄러지고, convex hull 로 홈이 메워지면 simulation 과 다른 곳이 닿습니다.

모델에 아예 없는 현상으로는 명령이 servo 에 반영되기까지의 지연, 기어 틈만큼 link 가 흔들리는 backlash, 각도 측정값의 noise, 온도와 전압에 따라
줄어드는 motor torque, 장면마다 조명과 반사가 다른 카메라 영상이 있습니다. joint 가 1 rad/s 로 움직이는 중에 명령이 20 ms 늦게 닿으면 그사이
$1 \times 0.02 = 0.02$ rad(약 1.1°)를 더 움직여 있고, 지연 없이 학습한 controller 는 이런 어긋남에 대비되어 있지 않습니다.

줄이는 방법 중 모델 숫자를 실물에 맞추는 쪽부터 봅시다. **system identification** 은 부품 무게를 달고 joint 를 흔들어 마찰과 damping 을 재는 식으로 실물을 측정해 모델 숫자를 고치는 방법입니다. **domain
randomization** 은 학습 중 episode(처음부터 끝까지 한 번의 시도)를 시작할 때마다 모델 숫자를 정한 범위 안에서 무작위로 다시 뽑아, 그 범위
어디에서도 통하는 policy 를 배우게 하는 방법입니다. 서론의 Shadow hand 연구는 두 방법을 함께 썼습니다. 실제 손의 움직임에 맞춰 MuJoCo 모델의 joint damping·마찰 손실·actuator gain
등을 먼저 보정했고, 많은 숫자는 그 보정값을 중심으로 아래 범위에서 episode 마다 뽑았습니다. 모델에 없는 기어 틈과 명령 지연·noise 도 simulation
에 일부러 넣었습니다.

| 무작위로 바꾼 숫자 (논문 Table 1 의 일부) | 원래 값에 곱한 배율의 범위 |
| --- | --- |
| 물체 크기 | 0.95 ~ 1.05 |
| 물체와 로봇 link 의 질량 | 0.5 ~ 1.5 |
| 면의 마찰 계수 | 0.7 ~ 1.3 |
| joint damping | 0.3 ~ 3.0 (log 눈금에서 고르게) |
| actuator 의 P gain | 0.75 ~ 1.5 (log 눈금에서 고르게) |

이 밖에 joint 한계에는 표준편차 0.15 rad, 중력 vector 에는 표준편차 0.4 m/s² 의 Gaussian noise 를 더했습니다.

![sim-to-real gap 과 줄이는 방법. 모델 숫자의 오차(질량 20% 차이로 집게 끝 4 mm 처짐, μ 1 대 0.6 으로 집기 실패)와 모델에 없는 현상(지연, 기어 틈, noise, 영상)이 gap 을 만든다. system identification 은 모델 숫자를 실물에 맞추고, domain randomization 은 숫자를 범위 안에서 무작위로 뽑는다](figures/sim2real.svg)

범위는 실제 값을 포함해야 효과가 있지만, 넓힐수록 학습에 필요한 경험도 늘어납니다. 논문에 따르면 simulation 안에서 물체를 돌리는 같은 성능에 이르는 데 randomization 이 없으면 약 3 년치 경험(학습에 걸린 시간 약 1.5 시간)이면 되고, 모든 randomization 을 켜면 서론의 약 100 년치(약 50 시간)가 필요했습니다. 걷는 로봇에 쓰는 domain
randomization 은 [Sim-to-Real Locomotion](../sim2real-locomotion/README.md) 에서 다룹니다.

> **오해** simulator 는 정확하지 않으니 쓸모없습니다.
>
> **사실** simulator 는 빠르고 부서지지 않으며 같은 장면을 정확히 되풀이할 수 있고, 실물에서는 잴 수 없는 접촉 힘도 읽을 수 있습니다. 그래서 simulation 에서 동작을 다듬어 실물에서 확인하고, 드러난 차이를 다시 모델에 반영합니다.

**확인 문제.** domain randomization 으로 마찰 계수를 보정한 값의 0.7 ~ 1.3 배에서 뽑으며 집기를 학습했습니다. 보정한 값이 1 인데 실제 큐브의
마찰 계수가 0.5 라면 무엇이 문제일까요?

<details><summary>답 보기</summary>

학습한 범위는 $1 \times 0.7 = 0.7$ 부터 $1 \times 1.3 = 1.3$ 까지라서 실제 값 0.5 는 범위 밖입니다. policy 는 이렇게 미끄러운 큐브를 겪어 본 적이 없어
누르는 힘이 모자라 미끄러질 수 있습니다. 실제 마찰을 재서 보정값을 고치거나(system identification), 범위가 0.5 를 포함하도록 넓혀야 합니다.

</details>

## 핵심 질문

답을 열기 전에 자기 말로 먼저 말해 봅니다.

physics engine 은 한 step 에서 무엇을 계산하고, joint 가 둘 이상인 팔을 joint 마다 따로 계산하면 왜 틀릴까요?

<details><summary>답 보기</summary>

timestep 마다 equation of motion $M(q)\ddot q + c(q, \dot q) = \tau + \tau_{\text{접촉}}$ 을 풀어 속도를 먼저 고치고 그 속도로 위치를 옮깁니다. $M$ 은 자세마다 바뀌고 대각선 밖 숫자로 joint 들을 얽어서, 두 joint 팔의 어깨에만 1 N·m 를 줘도 팔꿈치가 −8 rad/s² 로 꺾입니다.

</details>

soft contact 와 마찰은 상자와 집게의 움직임을 어떻게 정할까요?

<details><summary>답 보기</summary>

MuJoCo 는 조금 겹치는 것을 허용하고 겹친 깊이에 따라 밀어내서, 기본 `solref` 에서 1 kg 상자는 0.1 mm 쯤 파고듭니다. 마찰 힘은 $\mu \times$ normal force 까지만 생기고, 집게가 물체를 들 수 있는지도 이 한계로 정해집니다.

</details>

timestep 이 크면 왜 발산하고, PD 로 붙잡은 팔이 gravity 때문에 처지는 것은 어떻게 막을까요?

<details><summary>답 보기</summary>

timestep 이 $2\sqrt{m/k}$ 를 넘으면 한 step 의 힘이 물체를 원래 자리 너머로 보내고 그 자리의 더 큰 힘이 다시 더 멀리 보내서 발산합니다. SO-101 의 position actuator 는 P gain 이 커서 처짐이 0.033° 로 작지만 목표에서 0.17° 만 벗어나도 한계 2.94 N·m 에 걸립니다. P gain 이 작은 torque 제어 PD 는 3.3° 처지는데, bias force 를 미리 더하는 gravity compensation 으로 이 처짐을 없앱니다.

</details>

simulation 에서 잘 되던 동작이 실제 로봇에서 안 되는 이유는 무엇이고, 어떻게 줄일까요?

<details><summary>답 보기</summary>

모델 숫자의 오차(질량·마찰)와 모델에 없는 현상(지연·backlash·noise)이 sim-to-real gap 을 만듭니다. system identification 은 숫자를 실물에 맞추고, domain randomization 은 숫자를 범위 안에서 바꿔 가며 학습합니다.

</details>

팔을 원하는 곳으로 보내는 방법은 갖췄지만 무엇을 어디서 집을지는 아직 정하지 않았습니다. 카메라로 물체를 찾아 IK·경로·실행으로 집는 순서를 사람이 짠 파이프라인은 [Classical Pick & Place](../classical-pick/README.md) 에서 다룹니다. 사람이 조종한 시연을 학습 데이터로 모으는 방법은 [Teleop Dataset](../teleop-dataset/README.md) 에서 다루고, 손끝의 힘과 단단함을 정하는 제어는 [Force & Impedance Control](../impedance-control/README.md) 에서 다룹니다.

## 참고 자료

- Todorov, Erez, Tassa, [MuJoCo: A physics engine for model-based control](https://doi.org/10.1109/IROS.2012.6386109) (2012) — MuJoCo 를 처음
  발표한 논문입니다. generalized coordinate 로 쓴 여러 joint 의 dynamics 와 접촉 계산을 정리합니다
- MuJoCo 문서 [Overview](https://mujoco.readthedocs.io/en/stable/overview.html) — body·joint·geom·actuator 와 `mjModel`·`mjData` 의 구분을 설명합니다.
  [MJCF 모델 파일](#mjcf-모델-파일) 절과 함께 읽습니다
- MuJoCo 문서 [Computation](https://mujoco.readthedocs.io/en/stable/computation/index.html) — $M\dot v + c = \tau + J^\top f$, constraint solver,
  integrator 의 정의와 고르는 기준을 설명합니다. [timestep 과 안정성](#timestep-과-안정성) 절과 함께 읽습니다
- MuJoCo 문서 [Modeling](https://mujoco.readthedocs.io/en/stable/modeling.html) — `solref`·`solimp` 의 식과 "Preventing slip" 의 미끄러짐 대처법을 설명합니다
- [MJCF XML reference](https://mujoco.readthedocs.io/en/stable/XMLreference.html) — `timestep`·`integrator`·`cone`·`impratio`·`friction`·`kp`·`kv`
  같은 항목의 기본값과 뜻을 적습니다
- MuJoCo Menagerie [robotstudio_so101](https://github.com/google-deepmind/mujoco_menagerie/tree/main/robotstudio_so101) — 이 강의의 SO-101 모델입니다.
  `so101.xml` 의 `<option>` 과 actuator 주석, README 의 변경 목록을 읽습니다
- OpenAI 외, [Learning Dexterous In-Hand Manipulation](https://arxiv.org/abs/1808.00177) (2018) — MuJoCo 에서 domain randomization 으로 학습해 실제
  Shadow hand 로 옮긴 연구입니다. Table 1 의 randomization 범위와 부록의 MuJoCo 모델 보정 과정을 읽습니다
- MuJoCo 공식 [tutorial notebook](https://colab.research.google.com/github/google-deepmind/mujoco/blob/main/python/tutorial.ipynb) — 브라우저에서
  상자 떨어뜨리기, 접촉, 마찰을 직접 실행해 봅니다
- Lynch & Park, [Modern Robotics](https://hades.mech.northwestern.edu/index.php/Modern_Robotics) — 8장 dynamics 에서 mass matrix 와 여러 joint 의
  equation of motion 을 유도합니다
