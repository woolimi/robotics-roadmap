---
id: impedance-control
title: Force & Impedance Control
branch: kinematics
requires: [mujoco-sim]
hours: 2
summary: 물체에 닿는 작업을 위해 손끝의 힘과 단단함을 정하는 제어를 다룹니다. τ = JᵀF, computed-torque control, impedance·admittance·hybrid force/position control, torque residual 로 하는 충돌 감지, variable impedance 를 봅니다.
papers:
  - title: "Hybrid Position/Force Control of Manipulators"
    authors: M. H. Raibert, J. J. Craig
    year: 1981
    url: https://doi.org/10.1115/1.3139652
  - title: "Impedance Control: An Approach to Manipulation: Part I—Theory"
    authors: Neville Hogan
    year: 1985
    url: https://doi.org/10.1115/1.3140702
  - title: "A unified approach for motion and force control of robot manipulators: The operational space formulation"
    authors: Oussama Khatib
    year: 1987
    url: https://doi.org/10.1109/JRA.1987.1087068
  - title: "Variable Impedance Control in End-Effector Space: An Action Space for Reinforcement Learning in Contact-Rich Tasks"
    authors: Roberto Martín-Martín, Michelle A. Lee, Rachel Gardner, Silvio Savarese, Jeannette Bohg, Animesh Garg
    year: 2019
    url: https://arxiv.org/abs/1906.08880
---

# Force & Impedance Control

```animation
impedance-control-intro
```

position 제어로 움직이는 팔로 책상을 닦게 하면, 책상이 프로그램이 아는 높이보다 1 mm 만 높아도 손끝이 책상을 수십 N 으로 짓누르거나 충돌
감지로 팔이 멈추고, 1 mm 낮으면 허공을 닦습니다. 카메라로 잰 책상 높이는 mm 단위로 틀리기 마련인데, 높이를 정확히 모르는 채로 일정한 힘으로
닦게 하려면 motor 에 무엇을 명령해야 할까요?

이 문제를 푸는 좋은 방법은 목표와 손끝 사이에 가상의 용수철과 damper 가 달린 것처럼 팔을 움직이게 하는 것입니다. 목표를 책상보다 조금
아래에 두면 손끝은 책상 윗면에서 멈추고 용수철이 늘어난 만큼의 힘으로 누르므로, 책상 높이를 정확히 몰라도 됩니다. 이 방법이 Neville Hogan 이
1985 년 정리한 impedance control 입니다.

Franka 로봇 팔은 joint torque 명령을 1 초에 1000 번 보낼 수 있습니다. 공식 예제에는 손끝의 x·y·z 위치(Cartesian 좌표)를 기준으로 용수철의
stiffness 를 150 N/m 로 둔 Cartesian impedance controller 가 들어 있습니다. stiffness 는 용수철을 1 m 늘이는 데 드는 힘입니다.

## 접촉과 position 제어

[PID Control](../pid-control/README.md) 에서 본 PD 제어는 목표 각도와의 오차에 $K_p$ 를 곱한 torque 를 joint 에 만듭니다. $K_p$ 의 단위는
N·m/rad 이라서, joint 에 목표 각도에 묶인 비틀림 용수철을 단 것과 같고, $K_p$ 를 **joint stiffness** 라고 합니다.

손끝에서 보면 같은 팔이 목표 위치에 묶인 용수철입니다. 손끝 위치가 1 m 어긋날 때 만드는 힘을 **손끝 stiffness** $K$ (N/m) 라고 하고,
$K$ 는 팔 길이로 정해집니다. 손끝까지 $l$ 인 joint 가 $\Delta\theta$ 만큼 돌면 손끝은 $l\,\Delta\theta$ 움직이고, joint 의 torque
$K_p\,\Delta\theta$ 는 손끝에서 $K_p\,\Delta\theta / l$ 의 힘이 됩니다. 이 힘을 움직인 거리로 나누면 아래와 같습니다.

$$
K = \frac{K_p}{l^2}
$$

허공에서는 손끝이 목표까지 움직여 오차가 0 이 됩니다. 목표가 책상 안쪽에 있으면 손끝은 책상에 막혀 멈추고 오차가 그대로 남아, 손끝 stiffness
$K$ 에 남은 오차를 곱한 힘으로 책상을 누릅니다.

![단단한 position 제어와 접촉. 목표가 책상 1 mm 아래면 손끝이 막혀 오차 1 mm 가 남고, controller 가 만든 용수철 K 가 K × 0.001 m 의 힘으로 누른다. K 가 500, 3000, 12000, 57000 N/m 이면 힘은 0.5, 3, 12, 57 N 이다](figures/ic-contact.svg)

Franka 에 position 명령을 보내면 로봇 안쪽 controller 가 그 명령을 torque 로 바꿉니다. 이 안쪽 controller 의 stiffness 는 libfranka 의
`setJointImpedance` 와 `setCartesianImpedance` 로 정하고, 설정 범위의 최댓값은 joint 가 14,250 N·m/rad, 손끝 위치가 3000 N/m 입니다.
예제의 `setDefaultBehavior` 는 1 ~ 3 번 joint 를 3000 N·m/rad 로, 손끝 위치를 3000 N/m 로 둡니다. 이 설정은 내부 controller 의 값입니다. motion generator 없이 torque 만 보내는 모드에서는 내부 controller 가 작동하지 않으므로 이 값을 쓰지 않습니다.

| 손끝 stiffness $K$ | 값의 출처 | 1 mm 오차에서 누르는 힘 |
| --- | --- | --- |
| 500 N/m | 이 강의의 impedance 예 | 0.5 N |
| 3,000 N/m | 로봇 안쪽 Cartesian impedance 의 최댓값이자 예제 기본값(설정 범위 10 ~ 3000) | 3 N |
| 12,000 N/m | joint 3000 N·m/rad, 팔 길이 0.5 m: $3000 \div 0.5^2$ | 12 N |
| 57,000 N/m | joint 14,250 N·m/rad, 팔 길이 0.5 m: $14250 \div 0.5^2$ | 57 N |

오차가 5 mm 면 마지막 줄은 285 N 이 됩니다. 여기에 I 항까지 있으면 막혀서 남은 오차가 I 항에 계속 쌓이므로 힘이 끝없이 커집니다.

힘은 motor 가 만들 수 있는 torque 한계에 이르러서야 커지기를 멈춥니다. Franka FR3 의 1 ~ 4 번 joint 한계인 87 N·m 를 0.5 m 팔 끝에서
힘으로 바꾸면 $87 \div 0.5 = 174$ N 입니다. 적당히 단단한 부품끼리 닿을 때는 상대 위치가 조금만
달라져도 큰 접촉 힘이 생깁니다. Raibert 와 Craig 는 1981 년 논문에서 이 문제를 다뤘습니다.

<details><summary><b>심화: 직렬로 이은 두 용수철</b></summary>

손끝을 누르는 controller 의 용수철 $K_r$ 과 눌리는 책상의 용수철 $K_e$ 는 한 줄로 이어져 있습니다. 목표를 책상 윗면에서 $d$ 만큼 아래에 두면 두
용수철이 $d$ 를 나눠 가지며, 힘은 아래와 같습니다.

$$
F = \frac{K_r K_e}{K_r + K_e}\, d
$$

예로 책상의 stiffness 를 $K_e = 10^6$ N/m 로 잡으면, $K_r = 500$ N/m 일 때 $F = 499.75\,d$ 로 거의 $K_r d$ 이고, $K_r = 57000$ 이면 $F = 53900\,d$ 로 역시
$K_r$ 에 가깝습니다. 두 용수철 가운데 무른 쪽이 힘을 정합니다. impedance control 은 로봇 쪽 용수철을 일부러 무르게 만들어 원하는 힘을 정하는 방법입니다.

</details>

**확인 문제.** joint P gain 이 $K_p = 2000$ N·m/rad 이고 손끝까지 0.4 m 입니다. 목표가 책상 2 mm 아래에 있으면 손끝은 몇 N 으로 누를까요?

<details><summary>답 보기</summary>

손끝 stiffness 는 $K = K_p / l^2 = 2000 \div 0.4^2 = 2000 \div 0.16 = 12500$ N/m 입니다. 남은 오차 2 mm 를 곱하면 $12500 \times 0.002 = 25$ N 입니다.

</details>

## 손끝 힘과 joint torque

손끝으로 책상을 10 N 으로 누르려면 각 joint 의 motor 가 몇 N·m 를 만들어야 할까요? 손끝 힘 $F$ 를 joint torque $\tau$ 로 바꿀 때는 [Inverse
Kinematics](../inverse-kinematics/README.md) 에서 본 Jacobian 의 transpose 를 곱합니다.

$$
\tau = J^\top F
$$

[MuJoCo Simulation](../mujoco-sim/README.md) 의 두 joint 팔(위팔과 아래팔이 0.5 m)을 어깨 $\theta_1 = 0°$, 팔꿈치 $\theta_2 = 90°$ 로 두면, 손끝은
어깨에서 가로 0.5 m, 세로 0.5 m 에 있고 Jacobian 은 $J = \begin{bmatrix} -0.5 & -0.5 \\ 0.5 & 0 \end{bmatrix}$ 입니다.

![손끝 힘과 joint torque. 위팔과 아래팔이 0.5 m 인 팔이 θ₁ = 0°, θ₂ = 90° 일 때, 손끝으로 아래로 10 N 누르려면 어깨 −5 N·m, 팔꿈치 0 이 필요하고, 옆으로 10 N 밀려면 두 joint 모두 −5 N·m 가 필요하다](figures/ic-jacobian.svg)

| 손끝 힘 $F$ | $\tau_1$ ($J$ 첫째 열과 $F$) | $\tau_2$ ($J$ 둘째 열과 $F$) |
| --- | --- | --- |
| 아래로 10 N, $(0, -10)$ | $(-0.5)(0) + (0.5)(-10) = -5$ | $(-0.5)(0) + (0)(-10) = 0$ |
| 옆으로 10 N, $(10, 0)$ | $(-0.5)(10) + (0.5)(0) = -5$ | $(-0.5)(10) + (0)(0) = -5$ |

아래로 누를 때 팔꿈치 torque 가 0 인 이유는 손끝이 팔꿈치 바로 위에 있어서, 아래로 누르는 힘의 방향이 팔꿈치를 지나는 직선 위에 놓이기 때문입니다.
어깨는 손끝에서 가로로 0.5 m 떨어져 있어 $0.5 \times 10 = 5$ N·m 가 필요하고, 음수 부호는 시계 방향을 뜻합니다.

다음 절의 computed torque 는 joint 공간에서 계산하지만, 그 뒤의 impedance·hybrid control 은 손끝 힘 $F$ 를 먼저 정하고 $J^\top$ 를 곱해 torque 로
바꿉니다.

거꾸로 joint torque 를 재서 손끝 힘을 추정할 수도 있습니다. $J^\top$ 의 역행렬($J^{-\top}$ 로 씁니다)을 곱해 $F = J^{-\top}\tau$ 로 계산합니다. 팔을 쭉 편
singularity 에서는 팔을 따라 미는 힘을 팔의 뼈대가 그대로 버텨서 joint torque 가 생기지 않습니다. 이때는 $J^\top$ 의 역행렬이 없어서 그 방향의 힘을
torque 로 알아낼 수 없습니다. Franka 의 libfranka 는 손끝에 걸린 외력의 추정값 `O_F_ext_hat_K` 를 제공하는데, 문서에 따르면 singularity 근처에서는
이 값이 0 이 됩니다.

<details><summary><b>심화: virtual work 와 joint stiffness</b></summary>

손끝이 아주 조금 $\delta x$ 움직이는 동안 손끝이 환경에 하는 일은 $F^\top \delta x$ 이고, 그동안 motor 가 joint 에 하는 일은 $\tau^\top \delta q$ 입니다.
일은 힘 × 움직인 거리이고, 두 값은 같아야 합니다. $\delta x = J\,\delta q$ 이므로 $F^\top J\,\delta q = \tau^\top \delta q$ 가 모든 $\delta q$ 에서 맞아야 하고,
그래서 $\tau = J^\top F$ 입니다(Lynch & Park, Modern Robotics 5장).

joint 마다 stiffness $K_q$ 를 두면 손끝 stiffness 행렬 $K$ 는 어떻게 될까요? 용수철에 쌓이는 에너지는 ½ × stiffness × (늘어난 양)² 이고, 같은 에너지를
joint 에서 재도 손끝에서 재도 같아야 합니다. $\tfrac12\,\delta q^\top K_q\,\delta q = \tfrac12\,\delta x^\top K\,\delta x$ 에 $\delta q = J^{-1}\delta x$ 를 넣으면 아래와 같습니다.

$$
K = J^{-\top} K_q J^{-1}
$$

위 자세에서 $J^{-1} = \begin{bmatrix} 0 & 2 \\ -2 & -2 \end{bmatrix}$ 이고 $K_q$ 가 두 joint 모두 3000 N·m/rad 이면
$K = 3000 \begin{bmatrix} 4 & 4 \\ 4 & 8 \end{bmatrix}$ 입니다. 대각 값은 가로 12,000 N/m 와 세로 24,000 N/m 이고, 비대각 12,000 N/m 은 손끝을 가로로 1 mm 밀면
가로 12 N 과 함께 세로로도 12 N 의 힘이 생긴다는 뜻입니다. joint 의 gain 이 같아도 손끝 stiffness 는 방향과 자세에 따라 다릅니다.

</details>

**확인 문제.** 같은 자세에서 손끝으로 위쪽 20 N, $F = (0, 20)$ 을 만들려면 두 joint torque 는 얼마일까요?

<details><summary>답 보기</summary>

$\tau_1 = (-0.5)(0) + (0.5)(20) = 10$ N·m, $\tau_2 = (-0.5)(0) + (0)(20) = 0$ 입니다. 위쪽으로 미는 힘의 방향도 팔꿈치를 지나는 직선 위에 있으므로 팔꿈치는 0 입니다.

</details>

## computed-torque control

computed-torque control 은 joint 공간에서 model 로 gravity 와 관성을 지우는 방법이고, 여기서 지우는 gravity 항 $g(q)$ 는 다음 절 impedance 식에 그대로 들어갑니다.

$\tau = J^\top F$ 는 팔 자체의 무게와 관성이 없다고 본 식입니다. 실제 motor 는 손끝 힘을 만드는 일 외에 gravity 를 버티고, 팔의 관성과 joint 끼리 주고받는 힘을
처리하는 일도 해야 합니다. [MuJoCo Simulation](../mujoco-sim/README.md) 에서 본 equation of motion $M(q)\ddot q + c(q, \dot q) = \tau$ 의 mass matrix $M$ 과
bias force $c$(gravity torque $g(q)$ 와 속도 때문에 생기는 torque 의 합)를 controller 가 알고 있으면, 원하는 가속도를 만드는 torque 를 거꾸로 계산할 수 있습니다.

$$
\tau = M(q)\left(\ddot q_d + k_d\,\dot e + k_p\,e\right) + c(q, \dot q)
$$

$e = q_d - q$ 는 목표 각도 $q_d$ 에서 현재 각도 $q$ 를 뺀 오차이고, $\dot e = \dot q_d - \dot q$ 는 오차의 변화율입니다. 이 절의 오차는 PID Control 과 같이
목표에서 현재를 뺀 값입니다. 괄호 안은 목표 가속도에 오차를 줄일 가속도를 더한 값이고, 여기에 $M$ 을 곱하면 그 가속도를 만드는 torque 가 됩니다.

$k_p$ 와 $k_d$ 는 torque 가 아니라 가속도에 곱하는 gain 이라서, torque 에 곱하는 PD 의 $K_p$, $K_d$ 와 구분해 소문자로 씁니다. 식 끝에 gravity 와 속도 때문에 생기는
torque $c$ 를 더해 그 몫을 미리 상쇄하므로, joint 마다 $\ddot e + k_d \dot e + k_p e = 0$ 이 되어, 모든 joint 가 질량 1 인 독립된 PD 처럼 움직입니다.
이 방법을 **computed-torque control**(inverse dynamics control)이라고 합니다.

MuJoCo Simulation 에서는 팔을 편 자세에서 어깨에만 1 N·m 를 주자 팔꿈치가 −8 rad/s² 로 꺾였습니다. computed torque 로 어깨만 4 rad/s² 로 돌리고
싶으면 $\tau = M \times (4, 0) = (1.25 \times 4,\ 0.5 \times 4) = (5, 2)$ 를 만들어야 합니다. 이 가운데 팔꿈치 motor 의 2 N·m 는 팔꿈치가 꺾이지 않게 붙잡는 몫입니다.

![computed-torque control 과 PD 의 비교. 어깨를 1 초 동안 0° 에서 60° 로 minimum-jerk 로 옮기며 팔꿈치는 90° 에 두라고 할 때, PD 는 어깨가 최대 6.9°, 팔꿈치가 2.6° 벗어나고, gravity compensation 을 더하면 1.9° 와 0.9°, computed torque 는 0 이다. model 의 질량이 20% 가벼우면 어깨 3.2°, 팔꿈치 3.8° 까지 벗어난다](figures/ic-computed-torque.svg)

위 그림과 아래 표는 팔이 움직이는 평면이 수직이라 gravity 가 joint torque 로 걸리는 팔을 simulation 한 결과입니다. 어깨는 1 초 동안 0° 에서 60° 로
옮기고, 팔꿈치는 90° 에 두라고 명령했습니다. 어깨의 목표는 [PID Control](../pid-control/README.md) 에서 본 minimum-jerk 목표입니다.

| controller | 어깨 최대 오차 | 팔꿈치 최대 오차 |
| --- | --- | --- |
| PD ($K_p = 100$ N·m/rad, $K_d = 20$ N·m·s/rad) | 6.9° | 2.6° |
| PD + gravity compensation | 1.9° | 0.9° |
| computed torque ($k_p = 100$, $k_d = 20$) | 0° | 0° |
| computed torque, model 질량이 실제보다 20% 가벼움 | 3.2° | 3.8° |

질량 1 에서의 critical damping 은 $k_d = 2\sqrt{k_p} = 2\sqrt{100} = 20$ 이라서 이 값을 바로 쓸 수 있습니다. model 이 정확하면 오차가 0 입니다.
질량이 20% 틀리면 지우지 못한 gravity 와 관성이 남아 어깨가 3.2°, 팔꿈치가 3.8° 까지 벗어납니다.

**확인 문제.** 팔을 편 자세($M = \begin{bmatrix} 1.25 & 0.5 \\ 0.5 & 0.25 \end{bmatrix}$)에서 gravity 없이, 팔꿈치만 $+4$ rad/s² 로 돌리고 어깨는
멈춰 두려면 두 torque 는 얼마일까요?

<details><summary>답 보기</summary>

$\tau = M \times (0, 4)$ 라서 $\tau_1 = 1.25 \times 0 + 0.5 \times 4 = 2$ N·m, $\tau_2 = 0.5 \times 0 + 0.25 \times 4 = 1$ N·m 입니다. 어깨도 2 N·m 를 만들어야
팔꿈치의 움직임에 끌려가지 않습니다.

</details>

## impedance control

computed torque 는 joint 를 목표 각도에 정확히 붙이는 방법이라서, 목표가 책상 안쪽에 있으면 앞 절의 단단한 position 제어와 같은 문제가 생깁니다.
Hogan 은 1985 년 논문에서, 물체를 다루려면 팔이 물체에 닿아 서로 힘을 주고받아야 하므로 위치나 힘 하나만 제어해서는 부족하다고 주장했습니다. 팔이
밀렸을 때 얼마나 움직이고 얼마나 되미는지, 그러니까 팔의 dynamic behavior 까지 제어해야 한다는 주장입니다.

제어하는 것은 움직임과 힘 사이의 관계입니다. 손끝이 밀린 만큼 얼마나 세게 되밀지를 정하는 관계를 **impedance** 라고 하고, 거꾸로 받은 힘으로 얼마나 움직일지를
정하는 관계를 **admittance** 라고 합니다.

**impedance control** 은 손끝이 목표 $x_d$ 에 용수철 $K$ 와 damper $D$ 로 매달린 것처럼 힘을 만듭니다. $x$ 와 $\dot x$ 는 손끝의 위치와 속도이고,
$x_d$ 와 $\dot x_d$ 는 목표 위치와 목표 속도입니다. 오차 $e = x_d - x$ 와 $\dot e = \dot x_d - \dot x$ 로 쓰면 앞 절과 같은 부호입니다.

$$
F = K\,(x_d - x) + D\,(\dot x_d - \dot x) = K\,e + D\,\dot e, \qquad \tau = J^\top F + g(q)
$$

위치가 목표에서 어긋난 만큼 용수철 힘이 생기고, 속도가 목표 속도와 다른 만큼 damper 힘이 생깁니다. **damper** 는 속도에 비례해 움직임에 맞서는 장치이고
(자동차의 shock absorber 와 같습니다), PID 의 D 항 $-K_d \times v$ 와 같은 역할을 합니다. 두 힘의 합 $F$ 에 $J^\top$ 를 곱해 joint torque 로 바꾸고,
앞 절의 gravity 항 $g(q)$ 를 더해 gravity 를 버팁니다.

![impedance control. 손끝과 목표 x_d 사이에 가상 용수철 K 와 damper D 를 둔다. 목표를 책상 윗면보다 1 cm 아래에 두고 K = 500 N/m 이면 손끝은 윗면에서 멈춘 채 5 N 으로 누르고, 책상 높이가 1 mm 틀려도 4.5 ~ 5.5 N 이다](figures/ic-impedance.svg)

$K$ 를 작게 잡은 position 제어와 무엇이 다를까요? 식은 같지만 쓰는 방법이 다릅니다. position 제어는 손끝을 목표에 정확히 붙이려고 $K$ 를 키웁니다.
impedance control 은 목표를 일부러 물체 안쪽에 두고 $K$ 를 무르게 두어, 누르는 힘을 $K$ × 목표의 깊이로 정합니다.

$K = 500$ N/m 로 두고 목표를 책상 윗면보다 1 cm 아래에 두면, 손끝은 윗면에서 멈추고 $500 \times 0.01 = 5$ N 으로 누릅니다. 책상이 프로그램이 아는
것보다 1 mm 높으면 용수철이 11 mm 늘어나 5.5 N 이 되고, 1 mm 낮으면 9 mm 늘어나 4.5 N 이 됩니다. 같은 1 mm 차이가 손끝 stiffness 12,000 N/m 인
position 제어에서는 12 N 의 차이를 만듭니다.

대가는 허공에서의 정확도입니다. 마찰 같은 외력이 걸리면 손끝은 목표에서 외력 ÷ $K$ 만큼 어긋나고, 예를 들어 $K = 500$ N/m 에서 1 N 의 마찰은
$1 \div 500 = 0.002$ m 라서 2 mm 의 오차가 됩니다.

구멍에 핀을 꽂는 peg-in-hole 작업도 같은 이유로 impedance 를 씁니다. 예로 카메라로 잰 구멍 위치가 옆으로 0.5 mm 틀렸다고 해 봅시다. 옆 방향 stiffness 가
12,000 N/m 이면 핀이 구멍 가장자리에 걸린 채 $12000 \times 0.0005 = 6$ N 으로 옆을 밀어서 끼이거나 긁힙니다. Franka 예제의 150 N/m 이면 옆으로 미는
힘이 $150 \times 0.0005 = 0.075$ N 뿐입니다. 그래서 핀이 구멍 입구의 경사면(구멍 가장자리를 깔때기처럼 비스듬히 깎은 chamfer)을 따라 옆으로 밀리며 들어갑니다.

방향마다 다른 stiffness 가 필요하면 $K$ 를 숫자 하나가 아니라 x·y·z 마다 값을 가진 대각 행렬로 씁니다. 옆 방향 x·y 는 150 N/m 로 무르게 두고 꽂는 방향 z 는
3000 N/m 로 단단하게 두면 $K = \mathrm{diag}(150, 150, 3000)$ 이고, $F = K\,e$ 는 방향마다 따로 계산됩니다.

> **오해** impedance control 은 힘을 제어하는 방법입니다.
>
> **사실** 직접 정하는 것은 위치 오차와 힘의 비율 $K$ 이고, 누르는 힘은 목표를 얼마나 깊이 두었느냐와 환경의 위치로 정해집니다. 책상이 없으면 손끝은 목표까지 내려가고 힘은 0 이 됩니다.

## damping ratio 와 effective mass

$D$ 는 [PID Control](../pid-control/README.md) 에서 본 critical damping 과 같은 방식으로 고릅니다. 손끝에서 본 질량을 $m$ 이라 하면
$D = 2\zeta\sqrt{K m}$ 으로 쓰고, 여기서 $\zeta$ 를 **damping ratio** 라고 합니다. $\zeta = 1$ 이 넘치지 않으면서 가장 빨리 자리 잡는 값입니다.

![damping ratio 에 따른 손끝의 움직임. 질량 2 kg, K = 500 N/m 인 손끝을 1 cm 밀어 놓았다가 놓으면 ζ = 0.2 는 52.7% 넘치며 흔들리고, D = 2√K = 44.7 인 ζ = 0.707 은 4.3% 넘치고, ζ = 1 은 넘치지 않는다](figures/ic-damping.svg)

손끝에서 본 질량은 팔의 자세와 미는 방향에 따라 다릅니다. MuJoCo Simulation 의 두 joint 팔은 팔꿈치와 손끝에 1 kg 추를 하나씩 단 예입니다.
$\theta_1 = 0°$, $\theta_2 = 90°$ 자세에서 어깨에서 팔꿈치로 향하는 방향을 가로, 위쪽을 세로라고 하겠습니다.

가로로 밀면 팔꿈치만 돌아서 팔꿈치 추는 제자리에 있고 손끝 추 1 kg 만 움직입니다. 세로로 밀면 어깨와 팔꿈치가 서로 반대로 돌아 손끝이 곧게 올라가고,
팔꿈치 추와 손끝 추가 함께 올라가므로 2 kg 이 됩니다. 이 값을 **effective mass** 라고 합니다. 세로 방향에서 $K$ 를 500 N/m 로 두면 $D$ 와 넘친 양은 아래와 같습니다.

| $\zeta$ | $D = 2\zeta\sqrt{500 \times 2}$ (N·s/m) | 1 cm 밀었다 놓았을 때 넘친 양 |
| --- | --- | --- |
| 0.2 | 12.6 | 52.7% (5.3 mm) |
| 0.707 | 44.7 | 4.3% (0.43 mm) |
| 1 | 63.2 | 0% |

가운데 줄의 44.7 은 Franka 예제가 쓰는 식 $D = 2\sqrt{K}$ 에 $K = 500$ 을 넣은 값입니다. 이 식은 effective mass 가 1 kg 일 때 $\zeta = 1$ 이 되도록
만든 식이라서, 가로 방향(1 kg)에서는 critical damping 이지만 세로 방향(2 kg)에서는 $\zeta$ 가 $44.7 \div 63.2 = 0.707$ 이 됩니다.

<details><summary><b>심화: operational space formulation</b></summary>

Khatib 은 1987 년 논문에서 손끝의 움직임을 직접 equation of motion 으로 쓰는 operational space formulation 으로 운동과 힘의 제어를 한 틀에서
다뤘습니다. 이 formulation 에서 joint 공간의 $M(q)$ 에 해당하는 손끝 공간의 질량 행렬은 아래와 같습니다.

$$
\Lambda(q) = \left(J M^{-1} J^\top\right)^{-1}
$$

이 자세($\theta_2 = 90°$)의 mass matrix 는 팔을 편 자세의 $M$ 과 다른 값입니다. 팔꿈치를 굽히면 손끝 추가 어깨에 가까워져 inertia 가 바뀌기 때문입니다.
$M = \begin{bmatrix} 0.75 & 0.25 \\ 0.25 & 0.25 \end{bmatrix}$ 이면 $M^{-1} = \begin{bmatrix} 2 & -2 \\ -2 & 6 \end{bmatrix}$,
$J M^{-1} J^\top = \begin{bmatrix} 1 & 0 \\ 0 & 0.5 \end{bmatrix}$ 이라서 $\Lambda = \begin{bmatrix} 1 & 0 \\ 0 & 2 \end{bmatrix}$ kg 입니다. 본문의 가로
1 kg, 세로 2 kg 이 이 대각선 값입니다.

손끝의 원하는 가속도 $a$ 에 $\Lambda$ 를 곱해 힘으로 바꾸면 $F = \Lambda a + \mu + p$ 가 됩니다. $\mu$ 는 속도 때문에 생기는 손끝 공간의 힘이고 $p$ 는
gravity 를 버티는 힘이라서, 이는 computed torque 를 손끝 공간에서 한 것과 같습니다. 이렇게 하면 모든 방향의 effective mass 를 원하는 값으로 맞출 수 있는데,
이것을 inertia shaping 이라고 합니다. libfranka 의 Cartesian impedance 예제 주석에는 inertia shaping 을 하지 않는 단순한 controller 라고 적혀 있습니다.

</details>

**확인 문제.** effective mass 가 4 kg 인 방향에 $K$ 를 400 N/m 로 두었습니다. critical damping 이 되는 $D$ 는 얼마일까요? 이 방향에 $D = 2\sqrt{K}$ 를 쓰면 $\zeta$ 는 얼마일까요?

<details><summary>답 보기</summary>

$D = 2 \times 1 \times \sqrt{400 \times 4} = 2 \times 40 = 80$ N·s/m 입니다. $D = 2\sqrt{400} = 40$ 을 쓰면 $\zeta = 40 \div 80 = 0.5$ 입니다.

</details>

## Franka 의 torque interface

impedance control 은 motor 에 torque 를 직접 명령할 수 있어야 쓸 수 있습니다. Franka 로봇의 FCI(Franka Control Interface, 외부 컴퓨터가 로봇에 명령을 보내는
인터페이스) 문서는 1 kHz 실시간 명령을 보낼 수 있다고 적습니다. 명령은 joint position, joint velocity, Cartesian pose, Cartesian velocity, joint torque
다섯 종류이고, 이 가운데 joint torque 는 gravity 와 마찰을 로봇이 보상한 torque 입니다. 그래서 아래 예제의 식에는 $g(q)$ 가 없습니다.

1 kHz 는 1 초에 1000 번이라 controller 는 1 ms 안에 다음 torque 를 계산해 보내야 합니다. 만들 수 있는 torque 는 1 ~ 4 번 joint 가 87 N·m 이고
5 ~ 7 번 joint 가 12 N·m 이며, torque 가 1 초에 바뀔 수 있는 양은 1000 N·m/s 로 제한됩니다.

libfranka 의 `cartesian_impedance_control` 예제는 이 강의의 식을 거의 그대로 씁니다. 목표는 controller 를 시작할 때의 손끝 자세이고, 사람이 손끝을 밀어 보도록 만든 예제라서
stiffness 를 3000 N/m 가 아니라 150 N/m 로 낮게 둡니다.

- stiffness 는 위치 방향이 150 N/m 이고 회전 방향이 10 N·m/rad 입니다. damping 은 $2\sqrt{K}$ 라서 150 N/m 에서는 $2\sqrt{150} \approx 24.5$ N·s/m 입니다
- 1 ms 마다 손끝의 위치·자세 오차 $e$ 와 손끝 속도 $J\dot q$ 로 $F = K\,e - D\,J\dot q$ 를 계산합니다(목표 속도는 0). $F$ 는 힘 3 개와 회전 방향 torque 3 개를 합친 6 개 숫자입니다
- $\tau = J^\top F$ 에 Coriolis torque(bias force 에서 gravity 를 뺀, 속도 때문에 생기는 torque)를 더해 보냅니다
- 손끝을 2 cm 밀면 $150 \times 0.02 = 3$ N 으로 되밀고, 손끝을 0.1 rad 비틀면 $10 \times 0.1 = 1$ N·m 로 되돌립니다

ROS 2 의 franka_ros2 에도 같은 계산을 하는 `cartesian_impedance_example_controller` 가 있습니다. parameter 기본값은 `translational_stiffness` 150,
`rotational_stiffness` 10, `nullspace_stiffness` 20 입니다. 이 controller 는 1 초에 1000 번 계산해 joint 마다 `effort` command interface 로 torque 를
보냅니다. effort 는 joint 에 보내는 torque 를 뜻합니다.

[ROS 2 Basics](../ros2-basics/README.md) 의 topic(node 가 메시지를 계속 보내는 통로)과 service(한 번 요청하고 답을 받는 호출)로 설정도 바꿉니다. 목표 자세는
`~/equilibrium_pose` topic 으로 바꾸고, stiffness 는 `~/set_cartesian_stiffness` service 로 실행 중에 바꿉니다. stiffness 가 갑자기 바뀌지 않도록
controller 는 1 ms 마다 남은 차이의 0.5% 씩 새 값 쪽으로 옮겨 갑니다.

Franka 는 joint 가 7 개인데 손끝의 위치와 자세는 숫자 6 개라서, 손끝을 고정해도 팔꿈치가 움직일 수 있는 방향이 하나 남습니다. 손끝을 움직이지 않는 이 joint
움직임의 방향을 **null space** 라고 합니다. impedance 힘은 손끝 6 개 방향에만 작용하므로 이 방향은 따로 당겨 두지 않으면 팔꿈치가 떠돌 수 있습니다.
`nullspace_stiffness` 는 이 방향으로만 joint 를 처음 자세 쪽으로 당겨서 손끝에 영향 없이 팔꿈치를 붙잡습니다.

## admittance control

많은 산업용 팔은 controller 가 position 이나 velocity 명령만 받아서 torque 를 직접 줄 수 없습니다. 이런 팔은 손목에 F/T(force/torque) sensor 를
달아 손끝 힘을 재고, 그 힘으로 움직일 위치를 계산해 position controller 에 넘깁니다. 이 방법이 **admittance control** 입니다.

$$
M_a\,\ddot x + D_a\,\dot x + K_a\,(x - x_d) = F_{\text{잰 힘}}
$$

$M_a$, $D_a$, $K_a$ 는 손끝이 따라 하게 만들 가상의 질량·damping·stiffness 입니다. 제어 주기마다 잰 힘을 넣어 이 식에서 $\ddot x$ 를 구하고, 이를
적분해 얻은 속도와 위치를 명령으로 보냅니다.

![impedance control 과 admittance control 의 구조. impedance control 은 잰 위치와 속도로 낼 힘을 계산해 τ = JᵀF 로 joint torque 를 내고, admittance control 은 손목 F/T sensor 로 잰 힘으로 움직일 위치를 계산해 position controller 에 넘긴다](figures/ic-admittance.svg)

사람이 손끝을 잡고 끄는 hand guiding 을 예로 들어 $K_a = 0$, $D_a = 50$ N·s/m, $M_a = 2$ kg 으로 두어 봅시다. 사람이 5 N 으로 밀면 손끝은 결국
$5 \div 50 = 0.1$ m/s 로 움직이고, 속도가 0.1 m/s 의 63% 에 닿는 시간(time constant)은 $M_a / D_a = 0.04$ 초입니다.

sensor 의 정확도도 같이 봐야 합니다. UR5e 의 tool flange 에 들어 있는 F/T sensor 는 datasheet 에 따르면 힘의 범위가 ±50 N 이고 정확도가 ±4.0 N 입니다.
$D_a = 50$ 이면 4 N 의 오차가 0.08 m/s 의 움직임이 되므로, 아무도 손대지 않은 팔이 흘러가지 않도록 시작할 때 sensor 를 0 으로 맞추고 작은 힘은 무시하는 구간을 둡니다.

admittance control 은 단단한 물체에 닿으면 불안정해지기 쉽습니다. 잰 힘으로 속도를 정하는데($\dot x = F / D_a$), 단단한 벽은 조금만 밀어도 큰 힘이 걸리기
때문입니다. 예로 벽의 stiffness 를 $K_e = 10^5$ N/m 로 두고 제어 주기를 $\Delta t = 0.002$ 초로 잡아 봅시다. position controller 가 명령을 바로
따라간다고 보면, 벽을 $x$ 만큼 누른 손끝은 한 주기 뒤에 $x\,(1 - \Delta t\,K_e / D_a)$ 만큼 눌린 자리에 있습니다.

| $D_a$ (N·s/m) | $\Delta t\,K_e / D_a$ | 한 주기 뒤 누른 깊이 | 결과 |
| --- | --- | --- | --- |
| 50 | 4 | $-3x$ | 벽 반대편으로 넘어가며 진동 증가 |
| 200 | 1 | 0 | 한 주기에 벽 표면 도달 |
| 400 | 0.5 | $0.5x$ | 매끄러운 감소 |

누른 깊이 $-3x$ 는 벽 표면에서 바깥쪽으로 $3x$ 떨어진 자리입니다. 한 주기 만에 눌린 깊이 $x$ 가 벽 밖 $3x$ 로 넘어갑니다. 이 계산은 접촉이 끊기지
않고 벽의 용수철이 손끝을 계속 되돌린다고 본 모델입니다. 실제 벽은 손끝이 떨어지면 힘이 0 이지만, 사람이 계속 벽 쪽으로 밀고 있으면 손끝이 다시 벽에
부딪히고 같은 일이 되풀이되어 3 배씩 커집니다.

$\Delta t\,K_e / D_a$ 가 2 를 넘으면 발산합니다. [PID Control](../pid-control/README.md) 의 계산 주기와 gain 표에서 본 것과 같은 관계라서, 환경이
단단할수록 큰 damping 이나 짧은 주기가 필요합니다.

Lynch & Park 의 Modern Robotics 는 impedance control 이 가볍고 backdrivable 한 팔에 어울리고 admittance control 은 기어비가 큰 팔에 어울린다고
정리합니다. backdrivable 은 바깥에서 밀면 motor 가 쉽게 돌아간다는 뜻입니다. ros2_controllers 에는 F/T sensor 값을 읽어 joint 명령을 만드는
`admittance_controller` 가 있고, 이 controller 는 축마다 `admittance.mass`, `admittance.damping_ratio`, `admittance.stiffness` 를 parameter 로 정합니다.

**확인 문제.** admittance control 에서 $K_a = 0$, $D_a = 80$ N·s/m 입니다. 손목 sensor 가 사람이 미는 힘 12 N 을 재면 손끝은 결국 몇 m/s 로 움직일까요?

<details><summary>답 보기</summary>

$K_a = 0$ 이고 속도가 일정해지면 $\ddot x = 0$ 이라 $D_a \dot x = F$ 입니다. $\dot x = 12 \div 80 = 0.15$ m/s 입니다.

</details>

## hybrid force/position control

책상 닦기에서 손끝은 책상 면을 따라 정해진 경로를 지나야 하고(x, y), 책상을 누르는 방향(z)으로는 정한 힘을 만들어야 합니다. 환경이 막고 있는 방향은 힘으로,
막지 않은 방향은 위치로 제어하면 됩니다. 막힌 방향의 위치를 정확히 맞추려 하면 큰 힘이 생기고, 자유로운 방향의 힘을 정하려 하면 막는 것이 없어서 손끝이
계속 가속하기 때문입니다.

Raibert 와 Craig 는 1981 년 작업 좌표(손끝 x·y·z 축처럼 작업에 맞춰 잡은 좌표, 닦기에서는 책상 면 기준)의 축마다 위치를 제어할지 힘을 제어할지 고르는
**hybrid force/position control** 을 발표했습니다. 축마다 0 과 1 로 고르는 대각 행렬을 compliance selection matrix $S$ 라고 합니다. 이 강의에서는
대각 값 1 을 position 축, 0 을 force 축으로 둡니다. position 제어가 정한 손끝 힘 $F_{\text{pos}}$ 와 force 제어가 정한 손끝 힘 $F_{\text{force}}$ 를 축마다 골라 합칩니다.

$$
F = S\,F_{\text{pos}} + (I - S)\,F_{\text{force}}
$$

닦기에서는 $S = \mathrm{diag}(1, 1, 0)$ 이라서 x·y 는 position 축이고 z 는 force 축입니다. force 축에서는 원하는 힘과 잰 힘의 차이로 PI 제어를 합니다.

![예로 높이가 ±1 mm 오르내리는 책상을 정해 10 N 으로 닦을 때 누르는 힘. K = 12000 N/m 인 position 제어는 0 ~ 22 N 사이를 오가고 책상이 낮은 곳에서는 떨어지며, K = 500 N/m 인 impedance 는 9.5 ~ 10.5 N, z 축을 force 제어하는 hybrid 는 10 N 을 유지한다](figures/ic-wiping.svg)

위 그림은 높이가 ±1 mm 오르내리는 책상을 예로 정해 두고, 손끝이 천천히 움직인다고 보아 10 N 으로 닦을 때 누르는 힘을 계산한 결과입니다. 손끝 stiffness 12,000
N/m 인 position 제어로 10 N 을 만들려면 목표를 $10 \div 12000 \approx 0.83$ mm 아래에 둬야 합니다. 책상이 1 mm 낮은 곳에서는 손끝이 책상에서 떨어지고
1 mm 높은 곳에서는 22 N 이 됩니다. $K = 500$ N/m 의 impedance 로 목표를 2 cm 아래에 두면 힘이 9.5 ~ 10.5 N 사이에 머물고, z 축을 force 로 제어하면 10 N 을 지킵니다.

Modern Robotics 에 따르면 force 제어 중에 밀 대상이 없을 때 힘 오차가 줄지 않아 명령이 계속 커지므로, 속도에 비례하는 damping 을 더해야 합니다. 이 damping 은
impedance 의 damper 와 PID 의 D 항(목표가 멈춰 있으면 오차의 변화율이 속도)과 같은 것입니다. 반면 force 오차의 변화율에 곱하는 D 항은 잘 쓰지 않는데,
같은 책은 힘의 측정값에 noise 가 많기 때문이라고 설명합니다. noise 가 있는 값을 미분하면 더 커집니다([Derivatives & Gradients](../derivatives/README.md)).

libfranka 의 `force_control` 예제는 손끝이 1 kg 의 무게(9.81 N)로 아래를 누르게 하는 PI controller 입니다. joint torque 오차에 P gain 1 과 I gain 2 를 곱하고,
손끝이 처음 위치에서 1 cm 넘게 움직이면 멈춥니다.

UR 로봇의 URScript `force_mode` 도 같은 구조입니다. `selection_vector` 에서 1 로 둔 축은 정한 힘이 나오도록 위치를 고치고, 0 으로 둔 축은 프로그램의
위치를 따릅니다. 이 강의의 $S$ 와 0·1 의 뜻이 반대입니다. `limits` 는 force 축의 최대 속도를 정해 밀 대상이 사라졌을 때 팔이 끝없이 가속하지 않게 합니다.

**확인 문제.** 문을 손잡이로 잡고 여는 작업에서 hybrid control 의 selection 을 정하면, 경첩을 중심으로 도는 방향(원호의 접선 방향)과 손잡이에서 경첩 쪽 또는
그 반대쪽으로 향하는 방향(반지름 방향)은 각각 무엇으로 제어할까요?

<details><summary>답 보기</summary>

규칙은 막힌 방향은 force, 자유로운 방향은 position 입니다. 문은 경첩을 중심으로 도는 방향으로만 움직일 수 있으므로 그 방향은 position(정해진 각도로 열기)으로
제어합니다. 반지름 방향은 경첩이 막고 있어 움직일 수 없으니 force 로 제어하고, 문과 경첩을 비틀지 않도록 원하는 힘을 0 근처로 둡니다.

</details>

## torque residual 과 충돌 감지

joint torque 를 재는 팔은 같은 정보로 충돌도 감지합니다. model 이 지금의 $q$, $\dot q$, $\ddot q$ 로 예측한 torque 와 실제로 잰 torque 의 차이를
**residual** 이라고 합니다. 팔이 허공에서 움직이면 residual 은 0 근처에 있고, 무언가에 닿으면 그 힘이 $J^\top F$ 만큼 joint torque 에 더해져
residual 이 커집니다.

![torque residual 로 하는 충돌 감지. 평소 residual 은 0 근처에서 흔들리고, 1.5 초에 model 에 없는 1 kg 을 0.5 m 앞에서 집으면 4.9 N·m 올라가지만 임계값 10 N·m 아래에 머물고, 3 초에 사람과 부딪히면 임계값을 넘어 팔을 멈춘다](figures/ic-residual.svg)

위 그림의 noise 와 충돌 신호는 원리를 보이려고 만든 값입니다. Franka 가 제공하는 `tau_ext_hat_filtered` 가 이 residual 인데, 문서는 이를 잰 joint
torque 와 로봇 model 이 기대한 torque 의 차이에 low-pass filter(빠르게 흔들리는 noise 를 걸러 내는 filter)를 거친 값으로 설명합니다.

`setCollisionBehavior` 는 joint 마다 임계값(threshold)을 정합니다. 낮은 임계값을 넘으면 접촉으로만 기록하고 팔은 계속 움직이며, 높은 임계값을 넘으면 충돌로 보고
팔을 멈춥니다. 임계값은 가속·감속 구간과 등속 구간에 따로 정합니다. libfranka 예제의 `setDefaultBehavior` 는 낮은 값과 높은 값을 같게 두고, 등속 구간은
10 N·m, 가속·감속 구간은 20 N·m 로 둡니다. 가속하는 동안에는 관성 model 의 오차가 residual 에 더해지기 쉬워서 임계값을 높여 둡니다.

model 에 없는 짐도 residual 을 올립니다. 1 kg 을 어깨에서 0.5 m 앞에 들면 $1 \times 9.81 \times 0.5 = 4.9$ N·m 가 더해져 임계값 10 N·m 의 절반을 차지하고,
2.5 kg 이면 $2.5 \times 9.81 \times 0.5 \approx 12.3$ N·m 가 되어 아무것도 부딪히지 않았는데도 팔이 멈춥니다. 그래서 gripper 와 짐의 질량을 model 에 넣어 두고,
임계값은 noise 와 남은 model 오차보다 크게 잡습니다. 앞에서 본 Cartesian impedance 예제는 사람에게 손끝을 밀어 보라고 안내하면서 임계값을 모두 100 으로 올리고,
비상 정지 버튼을 손에 쥐고 있으라고 경고합니다.

<details><summary><b>심화: 가속도 없이 residual 구하기</b></summary>

residual 을 $\ddot q$ 로 계산하면 각도를 두 번 미분한 값을 쓰게 되어 noise 가 큽니다. generalized momentum $M(q)\dot q$ 의 변화를 joint torque 와 비교하는
observer(잰 값에서 잰 수 없는 값을 추정하는 계산식)를 쓰면 가속도 없이 residual 을 구할 수 있습니다.

</details>

**확인 문제.** 충돌 임계값이 10 N·m 인 joint 에서 손끝까지의 수평 거리가 0.4 m 입니다. model 에 넣지 않은 짐이 몇 kg 을 넘으면 가만히 들고만 있어도 충돌로
판단될까요?

<details><summary>답 보기</summary>

짐의 torque 는 $m \times 9.81 \times 0.4 = 3.924\,m$ N·m 입니다. $3.924\,m > 10$ 에서 $m > 10 \div 3.924 \approx 2.55$ kg 입니다.

</details>

## variable impedance 와 학습

지금까지는 $K$ 와 $D$ 를 사람이 정했지만, 작업 도중에 바꿔야 할 때가 많습니다. 핀을 구멍 위로 옮기는 동안에는 stiffness 가 커야 빠르고 정확하게 가고, 꽂는 순간에는
옆 방향이 물러야 끼이지 않습니다. 시간에 따라 $K$ 와 $D$ 를 바꾸는 것을 **variable impedance** 라고 합니다.

이 값을 학습한 policy 가 정하게 하는 연구가 이어지고 있습니다. policy 는 카메라 영상과 로봇 상태를 보고 로봇이 할 action(여기서는 손끝 목표)을 정하는 학습된
함수입니다. policy 는 느린 주기로 목표를 정하고, 목표와 목표 사이를 impedance controller 가 빠른 주기로 따라갑니다.

![policy 와 impedance controller 의 두 주기. SERL 에서 policy 는 10 Hz 로 목표 자세를 정하고 impedance controller 가 1 kHz 로 따라가서, 목표 하나 사이에 torque 를 100 번 계산한다. variable impedance 는 policy 가 stiffness 와 damping 도 함께 정한다](figures/ic-layers.svg)

Franka 로 강화학습(시행착오로 policy 를 학습하는 방법)을 하는 SERL(Luo 등, 2024)은 policy 가 10 Hz 로 손끝 목표를 정하고 impedance controller 가 1 kHz 로 따라가는 구조를 씁니다.

policy 가 목표를
하나 정하는 동안 controller 는 torque 를 100 번 계산합니다. policy 가 책상 안쪽 깊숙이 목표를 정하면 용수철이 큰 힘을 만드므로, SERL 은 목표와 손끝의
거리를 $\Delta$ 이하로 제한합니다. 예로 $K = 500$ N/m, $\Delta = 1$ cm 면 용수철의 힘은 5 N 을 넘지 않습니다. 저자들은 PCB(전자 회로 기판)에 부품을 꽂는 작업에서 너무 단단한
controller 는 가는 핀을 휘게 하고 너무 무른 controller 는 부품을 제자리까지 빨리 옮기지 못한다고 적었습니다.

VICES(Martín-Martín 등, 2019)는 policy 가 손끝 목표와 함께 stiffness 와 damping 까지 정하게 했습니다. policy 는 20 Hz 로 계산하고 controller 는 500 Hz 로
계산합니다. 저자들이 경로 따라가기·문 열기·표면 닦기 세 작업으로 비교했더니, 손끝이 계속 닿아 있어야 하는 표면 닦기에서 이 방식으로 학습한 policy 가 다른 방식보다 높은
reward(작업을 잘할수록 높게 매기는 점수)를 얻었습니다. franka_ros2 예제의 `~/set_cartesian_stiffness` 처럼 실행 중에 stiffness 를 바꾸는 service 가 있으면
상위 프로그램이 이 값을 controller 에 보낼 수 있습니다.

## 핵심 질문

답을 열기 전에 자기 말로 먼저 말해 봅니다.

단단한 position 제어는 왜 물체에 닿을 때 큰 힘을 만들까요?

<details><summary>답 보기</summary>

손끝이 막혀 남은 오차에 손끝 stiffness 를 곱한 힘으로 누르기 때문입니다. joint gain $K_p$ 는 손끝에서 $K = K_p / l^2$ 이 되어 3000 N·m/rad, 0.5 m 면
12,000 N/m 가 되고, 1 mm 오차에 12 N 을 만듭니다. I 항이 있으면 힘이 torque 한계까지 커집니다.

</details>

손끝 힘은 어떻게 joint torque 가 되고, computed torque 는 무엇을 지울까요?

<details><summary>답 보기</summary>

손끝 힘은 $\tau = J^\top F$ 로 joint torque 가 됩니다. computed torque 는 model $M$, $c$ 로 dynamics 를 지워 joint 마다 독립된 PD 로 만들지만,
model 이 틀린 만큼 오차가 남습니다. 이 가운데 gravity 항 $g(q)$ 는 impedance control 의 $\tau = J^\top F + g(q)$ 에도 들어갑니다.

</details>

impedance control 은 무엇을 정하고, admittance control·hybrid control 은 무엇이 다를까요?

<details><summary>답 보기</summary>

impedance control 은 손끝을 목표에 $K$, $D$ 로 매단 것처럼 움직이게 합니다. $K = 500$ N/m 에서 목표를 1 cm 아래에 두면 5 N 으로 누릅니다. $D = 2\zeta\sqrt{Km}$ 의 $m$ 은
자세와 방향에 따라 다른 effective mass 입니다. admittance control 은 F/T sensor 로 잰 힘으로 position 명령을 만들고, hybrid control 은 축마다 위치와 힘 가운데 하나를 고릅니다.

</details>

충돌은 어떻게 감지하고, 학습한 policy 는 어디에 얹힐까요?

<details><summary>답 보기</summary>

torque residual 이 임계값(libfranka 예제는 10 ~ 20 N·m)을 넘으면 충돌로 봅니다. 학습한 policy 는 impedance controller 위에서 목표와 stiffness 를 정합니다.

</details>

이 강의의 controller 는 Franka 에서 1 ms 마다 각 joint 의 `effort` command interface 로 torque 를 보냈습니다. [ros2_control](../ros2-control/README.md)
강의에서는 controller 가 이런 command interface 와 state interface 를 hardware 에서 받아 쓰는 구조와, controller_manager 가 실시간 loop 안에서 controller
를 부르는 방식을 다룹니다.

## 참고 자료

- Neville Hogan, [Impedance Control: An Approach to Manipulation: Part I—Theory](https://doi.org/10.1115/1.3140702) (1985) — 위치나 힘 하나만
  제어해서는 부족하고 dynamic behavior 까지 제어해야 하며, impedance 와 admittance 를 구분해 manipulator 는 impedance 로 다뤄야 한다고 주장한 3 부작의 첫 편
- M. H. Raibert, J. J. Craig, [Hybrid Position/Force Control of Manipulators](https://fab.cba.mit.edu/classes/865.15/classes/measurement/hybrid-position-force.pdf)
  (1981) — compliance selection matrix 로 축마다 위치와 힘을 나누는 원 논문. Mason 의 natural·artificial constraint 설명 부분이 출발점
- Oussama Khatib, [A unified approach for motion and force control of robot manipulators](https://doi.org/10.1109/JRA.1987.1087068) (1987) — 손끝
  공간의 질량 행렬 $\Lambda$ 와 운동·힘 제어를 한 틀로 쓴 operational space formulation
- Lynch & Park, [Modern Robotics](https://hades.mech.northwestern.edu/index.php/Modern_Robotics) — 5.2 절의 $\tau = J^\top F$, 11.4 절의 computed
  torque, 11.5 ~ 11.7 절의 force·hybrid·impedance·admittance control 을 같은 기호로 정리한 교재
- Franka Robotics, [FCI documentation](https://frankarobotics.github.io/docs/) — 1 kHz 제어 방식, joint torque 와 torque 변화율 한계, 외력 추정과
  충돌 감지 항목
- Franka Robotics, [libfranka examples](https://github.com/frankaemika/libfranka/tree/main/examples) — `cartesian_impedance_control.cpp`,
  `joint_impedance_control.cpp`, `force_control.cpp` 가 이 강의의 식을 수십 줄로 구현한 예제
- Franka Robotics, [libfranka robot.h](https://github.com/frankaemika/libfranka/blob/main/include/franka/robot.h) — `setJointImpedance`·`setCartesianImpedance` 의
  설정 범위와 `setCollisionBehavior` 의 낮은·높은 임계값, 구간별 임계값
- Franka Robotics, [franka_ros2 example controllers](https://github.com/frankaemika/franka_ros2/tree/main/franka_example_controllers) —
  `cartesian_impedance_example_controller` 의 parameter, null space torque, 실행 중 stiffness 변경
- Universal Robots, [Script Manual e-Series](https://docs.universal-robots.com/PolyScopeX_SDK_Documentation/build/SDK-v0.13/_static/pdf/scriptManualG5.pdf) —
  `force_mode` 의 selection vector 와 limits 설명
- Jianlan Luo et al., [SERL: A Software Suite for Sample-Efficient Robotic Reinforcement Learning](https://arxiv.org/abs/2401.16013) (2024) — 4.5 절의
  10 Hz policy 아래 1 kHz impedance controller 와 목표 제한 설명
- Roberto Martín-Martín et al., [Variable Impedance Control in End-Effector Space](https://arxiv.org/abs/1906.08880) (2019) — stiffness 를 policy 의 출력으로
  넣은 action space 와 세 작업의 비교
