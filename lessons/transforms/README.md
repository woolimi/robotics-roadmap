---
id: transforms
title: Rigid Transforms
branch: kinematics
requires: [vectors-matrices]
hours: 2
summary: frame 사이에서 점의 좌표를 바꾸는 계산과, rotation matrix·homogeneous transform 의 합성과 역변환, roll-pitch-yaw·axis-angle·quaternion·slerp, tf2·손목 카메라·odom 에서의 쓰임을 다룹니다.
papers:
  - title: "Animating rotation with quaternion curves"
    authors: Ken Shoemake
    year: 1985
    url: https://dl.acm.org/doi/10.1145/325165.325242
  - title: "Modern Robotics: Mechanics, Planning, and Control"
    authors: Kevin M. Lynch, Frank C. Park
    year: 2017
    url: https://hades.mech.northwestern.edu/index.php/Modern_Robotics
  - title: "Quaternion kinematics for the error-state Kalman filter"
    authors: Joan Solà
    year: 2017
    url: https://arxiv.org/abs/1711.02508
  - title: "A micro Lie theory for state estimation in robotics"
    authors: Joan Solà, Jeremie Deray, Dinesh Atchuthan
    year: 2018
    url: https://arxiv.org/abs/1812.01537
---

# Rigid Transforms

```animation
transforms-intro
```

로봇 팔 손목에 단 카메라로 컵을 찾았더니 사진 기준으로 정면 25 cm, 오른쪽 2 cm, 위쪽 1 cm 에 있습니다. 팔을 뻗으려면 몸통
기준의 컵 위치가 필요한데, 카메라는 팔이 움직일 때마다 자리와 방향이 바뀝니다. 카메라가 잰 숫자를 몸통 기준의 숫자로 바꾸려면 무엇을
알아야 하고 어떤 계산을 해야 할까요?

카메라가 손목에 붙은 위치와 방향, 손목이 몸통에 대해 놓인 위치와 방향을 각각 4×4 행렬 하나로 적어 두면, 카메라 좌표를 몸통 좌표로 바꾸는
계산은 이 행렬들을 차례로 곱하는 일이 됩니다. 모양은 그대로 두고 돌리고 옮기기만 하는 이런 변환을 rigid transform 이라고 합니다.

ROS 2 의 tf2 는 이 변환들을 보관하고 곱해 주는 library 입니다. 좌표계(frame)를 점으로 놓고 두 frame 사이의 변환을 선으로 이은 나무(frame tree)로 저장해 두었다가,
두 frame 사이의 변환을 물으면 나무를 따라 변환들을 곱해 줍니다.

## frame 과 pose

기준이 되는 점(원점)과 서로 직각인 축의 묶음을 **frame**(좌표계)이라고 하는데, 위치를 적는 숫자는 frame 에 따라 달라집니다. 바닥에
1 m 격자를 그린 교실에서 구석에 원점을 둔 frame $a$ 로 재면 컵은 $(5, 2)$ 에 있습니다. 구석에서 $(3, 1)$ 에 같은 방향을 보고 선 로봇의 frame
$b$ 로 재면 같은 컵이 $(5 - 3,\ 2 - 1) = (2, 1)$ 에 있습니다.

![같은 컵을 두 frame 에서 잰 좌표. 교실 구석의 frame a 에서는 (5, 2) 이고, a 의 (3, 1) 에 원점이 있는 로봇의 frame b 에서는 (2, 1) 이다](figures/frames-intro.svg)

그래서 좌표에는 어느 frame 에서 잰 값인지 아래첨자로 적습니다(Tedrake 의 Robotic Manipulation 교재의 monogram notation 을 단순화한 표기).

| 기호 | 뜻 | 컵의 예 |
| --- | --- | --- |
| $p_a$ | frame $a$ 에서 잰 점 $p$ 의 좌표 | $(5, 2)$ |
| $p_b$ | frame $b$ 에서 잰 같은 점의 좌표 | $(2, 1)$ |
| $p_{ab}$ | frame $a$ 에서 잰 frame $b$ 원점의 위치 | $(3, 1)$ |

두 frame 이 같은 방향을 보면 $p_a = p_{ab} + p_b$ 로 더하기만 하면 됩니다. 실제 로봇의 frame 은 대개 서로 돌아가 있어서, 원점의 위치와 함께
frame $b$ 의 축이 frame $a$ 에서 어느 쪽인지(orientation)도 알아야 합니다. 위치와 방향을 묶어 **pose** 라고 하고, "gripper 의 pose" 는
손끝이 어디에 있고 어느 쪽을 향하는지를 함께 가리킵니다.

ROS 의 축 방향 규약(REP-103)에서 로봇 몸체 frame 인 `base_link` 의 x·y·z 축은 각각 앞·왼쪽·위 방향입니다.

## 2D rotation matrix

반지름이 1 인 원(단위원) 위에서 $(1, 0)$ 부터 시계 반대 방향으로 각도 $\theta$ 만큼 간 점의 가로 좌표가 $\cos\theta$ 이고 세로 좌표가
$\sin\theta$ 입니다. 30° 를 가면 $(0.866, 0.5)$ 이고, 90° 를 가면 꼭대기 $(0, 1)$ 에 닿습니다.

![반지름 1 인 원(단위원) 위에서 각도 30° 인 점은 (0.866, 0.5) 다. 가로 좌표가 cos 30° 이고 세로 좌표가 sin 30° 이며, 오른쪽 표는 자주 쓰는 각도의 값이다](figures/unit-circle.svg)

점 하나를 원점 중심으로 $\theta$ 돌리는 계산은 길이 1 인 화살표 두 개 $(1, 0)$, $(0, 1)$ 이 어디로 가는지만 알면 정해집니다. $(1, 0)$ 은
단위원의 $\theta$ 지점 $(\cos\theta, \sin\theta)$ 로 가고, $(0, 1)$ 은 $\theta$ 지점에서 90° 더 간 $(-\sin\theta, \cos\theta)$ 로 갑니다. 이 두 도착점을
열로 세운 행렬이 **rotation matrix** 입니다.

$$
R(\theta) = \begin{bmatrix} \cos\theta & -\sin\theta \\ \sin\theta & \cos\theta \end{bmatrix}, \qquad
R(30°) = \begin{bmatrix} 0.866 & -0.5 \\ 0.5 & 0.866 \end{bmatrix}
$$

![rotation matrix R(θ) 의 첫째 열은 (1, 0) 이 도착하는 곳이고 둘째 열은 (0, 1) 이 도착하는 곳이다. θ = 90° 와 θ = 30° 의 예](figures/rotation-matrix-2d.svg)

[Vectors & Matrices](../vectors-matrices/README.md) 의 LiDAR 예에서 30° 돌아간 LiDAR 의 두 축이 로봇 frame 에서 가리키는
$(0.866, 0.5)$ 와 $(-0.5, 0.866)$ 을 열로 세워 장애물 $(2, 1)$ 을 $(1.232, 1.866)$ 으로 바꾼 행렬이 이 $R(30°)$ 입니다.

rotation matrix 의 두 열은 길이가 1 이고($0.866^2 + 0.5^2 = 1$) 서로 직각이라서($0.866 \times (-0.5) + 0.5 \times 0.866 = 0$), 점은 두 화살표를 이어 붙인
모양 그대로 따라 돌고 원점까지의 거리가 바뀌지 않습니다. $(2, 1)$ 과 $(1.232, 1.866)$ 은 모두 원점에서 $\sqrt 5 \approx 2.236$ 떨어져 있습니다.
물체를 늘리거나 찌그러뜨리지 않고 돌리기(rotation)와 옮기기(translation)만 하는 이런 변환을 **rigid transform** 이라고 부릅니다.

반대 방향으로 30° 돌리는 $R(-30°)$ 는 $\cos(-30°) = \cos 30°$ 이고 $\sin(-30°) = -\sin 30°$ 라서 $R(30°)$ 의 행과 열을 맞바꾼 transpose 와 같습니다.
돌린 것을 되돌리는 행렬이 역행렬이므로, rotation matrix 의 역행렬은 계산할 필요 없이 $R^{-1} = R^\top$ 입니다.

로봇 모델 파일(URDF)에는 각도를 radian 으로 적는데, radian 은 단위원 둘레를 따라 간 거리로 잰 각도입니다. 한 바퀴 360° 가 원 둘레 $2\pi \approx 6.283$
rad 이라서 90° 는 $\pi/2 \approx 1.5708$ rad 이고, URDF 에 1.5708 이 보이면 90° 로 읽으면 됩니다.

<details><summary><b>심화: cos·sin 값, rotation 공식, radian</b></summary>

30° 의 값은 세 변이 모두 1 인 정삼각형을 반으로 잘라 구합니다. 반으로 자르면 빗변이 1 이고 짧은 변이 $1 \div 2 = 0.5$ 인 직각삼각형이 되고,
가장 작은 각이 30° 입니다. 30° 맞은편 변(세로)이 $\sin 30° = 0.5$ 이고, 이웃한 변(가로)이 $\cos 30°$ 이며, 가로는 피타고라스 정리(빗변 제곱 = 나머지 두 변 제곱의 합)로 구합니다.

![세 변이 1 인 정삼각형을 가로축이 반으로 나눈다. 30° 꼭짓점의 높이는 0.5 이고, 가로 길이는 √0.75 ≈ 0.866 이다](figures/triangle-30.svg)

$$
\text{가로}^2 + 0.5^2 = 1^2, \qquad \text{가로}^2 = 0.75, \qquad \text{가로} = \sqrt{0.75} \approx 0.866
$$

단위원 위의 점은 어느 각도에서도 빗변이 1 인 직각삼각형을 이루어서 $\cos^2\theta + \sin^2\theta = 1$ 입니다. 60° 는 같은 삼각형의 가로와 세로를 맞바꾼
$(0.5, 0.866)$ 이고, 120° 는 60° 지점을 $y$ 축에 대고 뒤집은 $(-0.5, 0.866)$ 입니다.

$R(\theta)$ 를 $(x, y)$ 에 곱한 결과를 칸별로 적으면 아래 두 줄입니다. $x'$ 는 "엑스 프라임" 이라고 읽고 돌린 뒤의 가로 좌표입니다.

$$
x' = x\cos\theta - y\sin\theta, \qquad y' = x\sin\theta + y\cos\theta
$$

$\theta = 90°$ 이면 $\cos 90° = 0$, $\sin 90° = 1$ 이라 $(x, y) \to (-y, x)$ 가 되고, $(2, 1)$ 은 $(-1, 2)$ 로 갑니다.

도를 radian 으로 바꿀 때는 $\pi / 180$ 을 곱합니다.

| 도 | 한 바퀴 중 비율 | radian | 소수 |
| --- | --- | --- | --- |
| 360° | 1 | $2\pi$ | 6.2832 |
| 180° | $\frac{1}{2}$ | $\pi$ | 3.1416 |
| 90° | $\frac{1}{4}$ | $\frac{\pi}{2}$ | 1.5708 |
| 30° | $\frac{1}{12}$ | $\frac{\pi}{6}$ | 0.5236 |

</details>

## frame 사이의 rotation 과 translation

이 행렬은 돌아간 frame 에서 잰 좌표를 바꾸는 계산으로도 읽습니다. frame $b$ 가 frame $a$ 와 원점은 같고 90° 돌아 있으면 $x_b$ 축은
frame $a$ 에서 위쪽 $(0, 1)$ 이고 $y_b$ 축은 왼쪽 $(-1, 0)$ 입니다. 그래서 frame $b$ 의 $(2, 1)$ 은 frame $a$ 에서
$2 \times (0, 1) + 1 \times (-1, 0) = (-1, 2)$ 로, 점을 90° 돌린 결과와 같습니다.

![같은 계산의 두 가지 해석. 왼쪽은 점 (2, 1) 을 90° 돌려 (−1, 2) 로 보내고, 오른쪽은 90° 돌아 있는 frame b 에서 (2, 1) 인 점을 frame a 에서 (−1, 2) 로 읽는다](figures/viewpoints.svg)

이렇게 읽을 때는 행렬에 frame 이름을 붙여 $R_{ab}$ 로 적고 $p_a = R_{ab}\,p_b$ 로 씁니다. $R_{ab}$ 의 첫째 열은 frame $b$ 의 $x$ 축을 frame
$a$ 에서 잰 값이고 둘째 열은 $y$ 축을 잰 값입니다. 그래서 행렬만 보고도 frame $b$ 의 축이 어느 쪽인지 알 수 있고, frame $b$ 의 orientation 을
이 $R_{ab}$ 로 적습니다.

frame $b$ 의 원점이 frame $a$ 의 $(3, 1)$ 에 있고 90° 돌아 있으면, frame $b$ 에서 잰 좌표를 먼저 frame $a$ 의 방향으로 돌린 뒤 원점의 위치를 더합니다.

$$
p_a = R_{ab}\,p_b + p_{ab}
$$

| 단계 | 계산 | 결과 |
| --- | --- | --- |
| 방향 바꾸기 $R_{ab}\,p_b$ | $R(90°) \times (2, 1)$ | $(-1, 2)$ |
| 원점 위치 더하기 $+\,p_{ab}$ | $(-1, 2) + (3, 1)$ | $(2, 3)$ |

![frame b 는 frame a 의 (3, 1) 에 놓이고 90° 돌아 있다. frame b 에서 (2, 1) 인 점은 위로 2 만큼 가고 왼쪽으로 1 만큼 간 자리이고, frame a 에서는 (2, 3) 이다](figures/frame-b-2d.svg)

> **오해** 원점 위치를 먼저 더하고 돌려도 같습니다.
>
> **사실** $p_{ab}$ 는 이미 frame $a$ 에서 잰 값이라 돌리면 안 됩니다. 순서를 바꿔 $(2, 1) + (3, 1) = (5, 2)$ 를 돌리면 맞는 답 $(2, 3)$ 과 전혀 다른 $(-2, 5)$ 가 나옵니다.

![회전과 이동의 순서 비교. 90° 회전 뒤 (3, 1) 이동하면 (2, 1) 이 (2, 3) 이 되고, 먼저 (3, 1) 이동한 뒤 회전하면 (−2, 5) 가 된다](figures/order-compare.svg)

## homogeneous transform

$p_a = R_{ab}\,p_b + p_{ab}$ 에는 곱하기와 더하기가 섞여 있어서, frame 을 여러 개 거치면 "곱하고 더한 것에 다시 곱하고 더하는" 식이 겹겹이
쌓입니다. 좌표 끝에 1 을 붙여 $(2, 1)$ 을 $(2, 1, 1)$ 로 적으면 두 단계를 행렬 곱 하나로 바꿀 수 있습니다. 이렇게 1 을 붙인 좌표를
**homogeneous coordinates** 라고 합니다.

행렬은 rotation matrix 오른쪽에 원점 위치를 열로 붙이고 맨 아래에 $(0, 0, 1)$ 행을 붙여 만듭니다.

$$
T_{ab} = \begin{bmatrix} R_{ab} & p_{ab} \\ 0 \ \ 0 & 1 \end{bmatrix}
= \begin{bmatrix} 0 & -1 & 3 \\ 1 & 0 & 1 \\ 0 & 0 & 1 \end{bmatrix}
$$

![3×3 homogeneous transform T 와 (2, 1, 1) 의 곱. 각 행과의 곱을 더하면 (2, 3, 1) 이 나와 회전과 이동을 한 번에 계산한다](figures/homogeneous-flow.svg)

$(2, 1, 1)$ 에 곱하면 첫째 행과의 곱은 $0 \times 2 + (-1) \times 1 + 3 \times 1 = 2$ 인데, 앞의 $0 \times 2 + (-1) \times 1$ 이 rotation 이고 끝의
$3 \times 1$ 이 translation 입니다. 둘째 행도 $1 \times 2 + 0 + 1 \times 1 = 3$ 이라 두 단계로 구한 $(2, 3)$ 이 한 번에 나옵니다.

끝에 붙인 1 은 translation 열 $p_{ab}$ 에 곱해져서 $p_{ab}$ 를 한 번 더하는 데 쓰입니다. 마지막 행 $(0, 0, 1)$ 은 결과의 끝을 다시 1 로 만들어 다음 행렬을 이어 곱할 수 있게 합니다.

이 행렬 $T_{ab}$ 를 **homogeneous transform** 이라고 합니다. frame $a$ 에서 본 frame $b$ 의 pose 이면서 frame $b$ 의 좌표를 frame $a$ 의 좌표로 바꾸는
행렬입니다.

3D 에서는 3×3 rotation 칸, 세 칸짜리 translation 열, 마지막 행 $(0, 0, 0, 1)$ 로 이루어진 4×4 행렬이 됩니다. ROS 2 의 `ros2 run tf2_ros tf2_echo base_link camera_link` 명령은
`base_link` 에서 본 `camera_link` 의 pose 를 translation, quaternion, roll-pitch-yaw, 이 4×4 행렬로 함께 출력합니다.

<details><summary><b>심화: 3D 의 예</b></summary>

로봇 base frame $b$ 가 world frame $w$ 의 $(1, 2, 0)$ m 에 놓여 있고 $z$ 축을 중심으로 90° 돌아 있습니다($R_z$ 는 [3D rotation](#3d-rotation)
에서 다룹니다). $R_z(90°)$ 는 $(x, y, z)$ 를 $(-y, x, z)$ 로 보냅니다.

$$
T_{wb} = \begin{bmatrix} 0 & -1 & 0 & 1 \\ 1 & 0 & 0 & 2 \\ 0 & 0 & 1 & 0 \\ 0 & 0 & 0 & 1 \end{bmatrix}
$$

| 계산 | 결과 |
| --- | --- |
| base 의 $(0.3, 0, 0.1)$ 에 있는 cube: $R_z(90°) \times (0.3, 0, 0.1) + (1, 2, 0) = (0, 0.3, 0.1) + (1, 2, 0)$ | world 에서 $(1, 2.3, 0.1)$ |
| base 의 $(0.5, 0, 0.4)$ 에 단 camera: $R_z(90°) \times (0.5, 0, 0.4) + (1, 2, 0)$ | world 에서 $(1, 2.5, 0.4)$ |
| 거꾸로 world 의 cube: $R_z(90°)^\top (1, 2.3, 0.1) - R_z(90°)^\top (1, 2, 0) = (2.3, -1, 0.1) + (-2, 1, 0)$ | base 에서 $(0.3, 0, 0.1)$ |

마지막 줄은 [역변환](#역변환) 에서 다루는 식으로 계산했습니다.

![world·base·camera 세 frame 을 위에서 내려다본 그림. base 는 world 의 (1, 2, 0) 에서 z 축 중심으로 90° 돌아 있고, camera 는 base 의 (0.5, 0, 0.4) 에 있다](figures/frames.svg)

</details>

## 변환의 합성

world frame $w$ 에 로봇의 base frame $b$ 가 있고, base 에 camera frame $c$ 가 달려 있습니다. base 는 world 의 $(3, 1)$ 에서 90° 돌아 있고,
camera 는 base 의 $(2, 0)$ 에 base 와 같은 방향으로 달려 있습니다. camera 가 자기 frame 에서 $(1, 0)$ 에 있는 점을 봤다면 한 frame 씩 바꿔
world 좌표를 구합니다.

| 단계 | 계산 | 결과 |
| --- | --- | --- |
| camera → base ($T_{bc}$) | $(1, 0) + (2, 0)$ | $p_b = (3, 0)$ |
| base → world ($T_{wb}$) | $R(90°) \times (3, 0) + (3, 1) = (0, 3) + (3, 1)$ | $p_w = (3, 4)$ |

$p_w = T_{wb}\,(T_{bc}\,p_c)$ 이므로 두 행렬을 먼저 곱해 둔 $T_{wc} = T_{wb}\,T_{bc}$ 하나로 같은 답을 얻습니다. 이렇게 변환을 이어 붙여 하나로
만드는 것을 **composition**(합성)이라고 합니다.

$$
T_{wc} = \begin{bmatrix} 0 & -1 & 3 \\ 1 & 0 & 3 \\ 0 & 0 & 1 \end{bmatrix}, \qquad
T_{wc} \begin{bmatrix} 1 \\ 0 \\ 1 \end{bmatrix} = \begin{bmatrix} 3 \\ 4 \\ 1 \end{bmatrix}
$$

![world w, base b, camera c 세 frame. b 는 w 의 (3, 1) 에서 90° 돌아 있고, c 는 b 의 (2, 0) 에 있다. camera 에서 (1, 0) 인 점은 world 에서 (3, 4) 다](figures/compose-2d.svg)

곱하는 순서는 아래첨자로 확인합니다. $T_{wb}\,T_{bc}$ 처럼 앞 행렬의 뒤 글자와 뒤 행렬의 앞 글자가 같은 $b$ 로 맞닿아야 하고, 맞닿은 글자를 지우면 결과의 이름 $T_{wc}$ 가
남습니다. 순서를 바꾼 $T_{bc}\,T_{wb}$ 는 이름부터 맞지 않고, $(1, 0, 1)$ 에 곱하면 엉뚱한 $(5, 2)$ 가 나옵니다.

같은 움직임도 오른쪽에 곱하느냐 왼쪽에 곱하느냐에 따라 뜻이 다릅니다. $x$ 방향으로 2 옮기는 움직임 $M$(rotation 은 $I$)을 로봇의 pose
$T_{wb}$ 에 곱합니다.

| 곱하는 자리 | 계산 | 새 원점 | 뜻 |
| --- | --- | --- | --- |
| 오른쪽 $T_{wb}\,M$ | $R(90°) \times (2, 0) + (3, 1)$ | $(3, 3)$ | 로봇 자신의 $x$ 축(위쪽)으로 2 |
| 왼쪽 $M\,T_{wb}$ | $(3, 1) + (2, 0)$ | $(5, 1)$ | world 의 $x$ 축(오른쪽)으로 2 |

![같은 움직임 M(x 방향으로 2 이동)을 오른쪽에 곱하면 로봇 자신의 x 축(위)으로, 왼쪽에 곱하면 world 의 x 축(오른쪽)으로 움직인다](figures/order-local-world.svg)

오른쪽에 곱한 $M$ 은 $T_{wb}$ 보다 먼저 적용되어 로봇 frame 의 좌표에 더해지므로 물체 자신의 frame 에서 잰 "앞으로 2 m" 이고, 왼쪽에 곱한 $M$ 은
world 좌표에 바로 더해지므로 바깥의 고정된 frame 에서 잰 "동쪽으로 2 m" 입니다. 이 예에서 $M$ 의 rotation 이 $I$ 라서 로봇의 방향은 어느 쪽이든 그대로입니다.

**확인 문제.** 위의 $T_{wb}$(90°, $(3, 1)$)에 "$y$ 방향으로 1" 움직임을 오른쪽에 곱하면 로봇의 새 원점은?

<details><summary>답 보기</summary>

오른쪽 곱이라 로봇 자신의 $y$ 축으로 1 이고, 로봇의 $y$ 축은 world 에서 $R(90°) \times (0, 1) = (-1, 0)$ 으로 왼쪽을 향합니다.

$$
R(90°) \times (0, 1) + (3, 1) = (-1, 0) + (3, 1) = (2, 1)
$$

답: $(2, 1)$

</details>

## 역변환

frame $a$ 의 좌표를 frame $b$ 의 좌표로 바꾸는 반대 방향 변환 $T_{ba}$ 는 $T_{ab}$ 의 역행렬입니다. $p_a = R_{ab}\,p_b + p_{ab}$ 를 거꾸로
풀면 원점 위치를 먼저 빼고 $R_{ab}^\top$ 로 돌리게 되어 $p_b = R_{ab}^\top (p_a - p_{ab}) = R_{ab}^\top p_a - R_{ab}^\top p_{ab}$ 입니다.
$p_a$ 에 곱한 쪽이 rotation 칸 $R^\top$ 이고, 뒤에 붙은 쪽이 translation 칸 $-R^\top p$ 입니다.

$$
T_{ab}^{-1} = \begin{bmatrix} R_{ab}^\top & -R_{ab}^\top\,p_{ab} \\ 0 \ \ 0 & 1 \end{bmatrix}
$$

앞의 $T_{ab}$(90°, $(3, 1)$)로 확인합니다. $p_a = (2, 3)$ 에서 $p_b = (2, 1)$ 이 나와야 합니다.

| 단계 | 계산 | 결과 |
| --- | --- | --- |
| 원점 위치 빼기 | $(2, 3) - (3, 1)$ | $(-1, 2)$ |
| $R_{ab}^\top$ 곱하기 ($-90°$ 회전) | $(0 \times (-1) + 1 \times 2,\ -1 \times (-1) + 0 \times 2)$ | $(2, 1)$ |

translation 칸은 $R_{ab}^\top (3, 1) = (0 \times 3 + 1 \times 1,\ -1 \times 3 + 0 \times 1) = (1, -3)$ 에 부호를 바꾼 $(-1, 3)$ 입니다.

![역변환의 계산 순서. frame a 의 (2, 3) 에서 원점 위치 (3, 1) 을 빼고 −90° 돌리면 frame b 의 (2, 1) 이 된다. 이동 칸에 (−3, −1) 을 넣으면 틀린다](figures/inverse-flow.svg)

> **오해** 역변환의 translation 칸은 $-p_{ab}$ 입니다.
>
> **사실** $p_{ab}$ 는 frame $a$ 의 방향으로 적힌 값이라서 frame $b$ 의 좌표에서 빼려면 먼저 $R_{ab}^\top$ 로 frame $b$ 의 방향으로 바꿔야 합니다. $-p_{ab} = (-3, -1)$ 을 그대로 넣으면
> $R_{ab}^\top\,p_a + (-3, -1) = (3, -2) + (-3, -1) = (0, -3)$ 이라는 틀린 답이 나옵니다. tf2 소스(`BufferCore`)도 역변환이 필요하면 $-p$ 를
> rotation 의 역으로 돌려 translation 칸을 계산합니다.

<details><summary><b>심화: 역변환 식의 유도</b></summary>

$p_a = R_{ab}\,p_b + p_{ab}$ 를 $p_b$ 를 구하는 방향으로 한 단계씩 풉니다.

| 단계 | 식 |
| --- | --- |
| 양쪽에서 $p_{ab}$ 빼기 | $p_a - p_{ab} = R_{ab}\,p_b$ |
| 양쪽 왼쪽에 $R_{ab}^\top$ 곱하기($R^\top R = I$) | $R_{ab}^\top (p_a - p_{ab}) = p_b$ |
| 괄호 풀기 | $p_b = R_{ab}^\top\,p_a - R_{ab}^\top\,p_{ab}$ |

마지막 줄에서 $p_a$ 에 곱한 $R_{ab}^\top$ 가 rotation 칸이고, 뒤에 붙은 $-R_{ab}^\top\,p_{ab}$ 가 translation 칸입니다. 숫자로 적으면

$$
T_{ba} = \begin{bmatrix} 0 & 1 & -1 \\ -1 & 0 & 3 \\ 0 & 0 & 1 \end{bmatrix}, \qquad
T_{ba} \begin{bmatrix} 2 \\ 3 \\ 1 \end{bmatrix} = \begin{bmatrix} 0 + 3 - 1 \\ -2 + 0 + 3 \\ 1 \end{bmatrix} = \begin{bmatrix} 2 \\ 1 \\ 1 \end{bmatrix}
$$

입니다.

</details>

**확인 문제.** $T_{ab}$ 의 rotation 이 $I$ 이고 translation 이 $(3, 1)$ 이면 $T_{ba}$ 의 translation 칸은?

<details><summary>답 보기</summary>

$$
-I^\top (3, 1) = (-3, -1)
$$

답: $(-3, -1)$. rotation 이 없을 때만 $-p_{ab}$ 를 그대로 쓸 수 있고, [frame 과 pose](#frame-과-pose) 의 $p_b = p_a - p_{ab}$ 와 같은 계산입니다.

</details>

## 3D rotation

3D frame 은 서로 직각인 축 세 개 $x$, $y$, $z$ 로 이루어집니다. 셋째 축의 방향은 오른손으로 정합니다. 오른손 네 손가락을 $x$ 축 방향으로 펴고
$y$ 축 쪽으로 감아쥐었을 때 엄지가 가리키는 쪽이 $z$ 축입니다. 이 약속을 right-hand rule 이라고 하고, + 회전 방향도 엄지를 축 방향에 두고
손가락을 감아쥔 쪽으로 정합니다. 평면에서 시계 반대 방향으로 도는 회전은 화면 밖을 향한 $z$ 축 둘레의 + 회전이 됩니다.

축 하나를 중심으로 도는 rotation $R_x$, $R_y$, $R_z$ 는 그 축의 성분을 그대로 두고 나머지 두 칸은 2D rotation 처럼 돌립니다. 90° 를 넣으면 각 축이
가는 곳은 아래와 같습니다.

| rotation | 첫째 열 ($x$ 축이 가는 곳) | 둘째 열 ($y$ 축이 가는 곳) | 셋째 열 ($z$ 축이 가는 곳) |
| --- | --- | --- | --- |
| $R_x(90°)$ | $(1, 0, 0)$ 그대로 | $(0, 0, 1)$ | $(0, -1, 0)$ |
| $R_y(90°)$ | $(0, 0, -1)$ | $(0, 1, 0)$ 그대로 | $(1, 0, 0)$ |
| $R_z(90°)$ | $(0, 1, 0)$ | $(-1, 0, 0)$ | $(0, 0, 1)$ 그대로 |

![x, y, z 축 하나씩을 중심으로 90° 도는 세 가지 회전. 주황 화살표가 도는 방향이고, 엄지를 축 방향으로 두고 오른손을 감아쥔 방향이다](figures/axes-3d.svg)

2D 와 마찬가지로 $R_{ab}$ 의 세 열은 frame $b$ 의 $x$·$y$·$z$ 축을 frame $a$ 에서 잰 값이고, 길이가 1 이고 서로 직각이며 오른손 순서를 지킵니다.

카메라 하나에도 frame 이 둘 붙습니다. 카메라 몸체의 `camera_link` 는 `base_link` 처럼 x·y·z 축이 앞·왼쪽·위입니다. 사진을 다루는 optical frame 은
사진의 가로·세로·깊이 방향(오른쪽·아래·앞)이 x·y·z 축이 되도록 REP-103 이 따로 정합니다. `camera_link` 에서 재면 optical frame 의 $x$ 축(오른쪽)은 $(0, -1, 0)$ 이고, $y$ 축(아래)은
$(0, 0, -1)$ 이며, $z$ 축(앞)은 $(1, 0, 0)$ 입니다. 이 셋을 순서대로 열로 세우면 rotation matrix 가 됩니다.

$$
R_{\text{link},\,\text{optical}} = \begin{bmatrix} 0 & 0 & 1 \\ -1 & 0 & 0 \\ 0 & -1 & 0 \end{bmatrix}
$$

사진에서 오른쪽 0.1 m, 아래 0.2 m, 정면 1.0 m 인 점 $(0.1, 0.2, 1.0)$ 에 이 행렬을 곱하면 `camera_link` 의 $(1.0, -0.1, -0.2)$ 가 나옵니다.
이 rotation 을 빼먹으면 정면 거리 1.0 m 를 위쪽 거리로 잘못 읽습니다.

![같은 카메라에 붙은 두 frame. camera_link 의 x·y·z 축은 앞·왼쪽·위를 향하고, optical frame 의 z·x·y 축은 앞·오른쪽·아래를 향한다. optical frame 의 x·y·z 축을 camera_link 에서 재면 각각 (0, −1, 0)·(0, 0, −1)·(1, 0, 0) 이고, URDF 로는 rpy = (−1.5708, 0, −1.5708) 이다](figures/optical-frame.svg)

평면의 rotation 과 달리 3D rotation 은 순서를 바꾸면 결과가 달라집니다. 오른쪽 행렬을 먼저 적용하므로 $R_z(90°)\,R_x(90°)$ 에서 $x$ 축은
$(0, 1, 0)$ 으로 가지만, $R_x(90°)\,R_z(90°)$ 에서는 $R_z$ 가 보낸 $(0, 1, 0)$ 을 $R_x$ 가 다시 $(0, 0, 1)$ 로 보냅니다.

![3D 회전은 순서를 바꾸면 결과가 다르다. R_z(90°)R_x(90°) 와 R_x(90°)R_z(90°) 를 적용한 뒤의 새 축 x′, y′, z′](figures/order-3d.svg)

<details><summary><b>심화: R_x·R_y·R_z 와 SO(3)</b></summary>

$$
R_z(\theta) = \begin{bmatrix} \cos\theta & -\sin\theta & 0 \\ \sin\theta & \cos\theta & 0 \\ 0 & 0 & 1 \end{bmatrix}, \qquad
R_x(\theta) = \begin{bmatrix} 1 & 0 & 0 \\ 0 & \cos\theta & -\sin\theta \\ 0 & \sin\theta & \cos\theta \end{bmatrix}
$$

$$
R_y(\theta) = \begin{bmatrix} \cos\theta & 0 & \sin\theta \\ 0 & 1 & 0 \\ -\sin\theta & 0 & \cos\theta \end{bmatrix}
$$

$R_y$ 만 − 부호가 $\sin\theta$ 의 아래 칸에 붙는 것은 $y$ 축 중심 rotation 은 right-hand rule 순서대로 $z$ 에서 $x$ 쪽으로 돌기 때문입니다.

$R^\top R$ 의 각 칸은 $R$ 의 열 두 개의 dot product 라서, 같은 열끼리면 길이의 제곱 1 이고 다른 열끼리면 직각이라 0 입니다. 그래서 열이 길이 1
이고 서로 직각인 행렬(orthogonal matrix)은 $R^\top R = I$ 를 만족합니다. 그러나 $\begin{bmatrix} 1 & 0 & 0 \\ 0 & 1 & 0 \\ 0 & 0 & -1 \end{bmatrix}$
처럼 $z$ 축 하나를 뒤집은 행렬도 이 식을 만족합니다. 이 행렬은 오른손 frame 을 거울에 비친 왼손 frame 으로 바꾸므로 이런 자세는 어떤 rotation
으로도 만들 수 없습니다. determinant 는 행렬이 부피를 몇 배로 바꾸는지와 뒤집는지를 함께 나타내는 값으로, rotation 이면 +1 이고 거울상이면 −1 입니다. 앞의 optical
frame 행렬은 $x$ 열 $(0, -1, 0)$ 에서 $y$ 열 $(0, 0, -1)$ 쪽으로 오른손을 감아쥐면 엄지가 $(1, 0, 0)$ 을 가리켜 셋째 열과 같으므로 rotation 입니다.

$R^\top R = I$, $\det R = 1$ 을 만족하는 3×3 행렬의 모임을 SO(3)(special orthogonal group)라고 합니다. 두 rotation 을 이어서 하면 결과도 rotation
이고 모든 rotation 에는 되돌리는 rotation 이 있어서, 수학에서 group 이라고 부르는 구조를 이룹니다.

</details>

## roll-pitch-yaw

rotation matrix 는 숫자 9 개를 쓰지만, 열마다 길이가 1 이어야 한다는 조건이 3 개이고 열 두 개씩 직각이어야 한다는 조건이 3 개라서 마음대로 정할 수 있는
숫자는 $9 - 6 = 3$ 개뿐입니다. 그래서 사람이 자세를 적을 때는 각도 세 개를 쓰는 경우가 많습니다. $x$·$y$·$z$ 축 중심 회전을 각각 roll·pitch·yaw 라고 부르는데, 비행기로 치면 roll 은 날개를 기울이고,
pitch 는 코를 들거나 숙이며, yaw 는 좌우로 방향을 틉니다.

URDF 는 로봇의 부품 배치를 적는 파일이고, 각 부품은 자신이 붙은 상위 부품(부모)의 frame 을 기준으로 놓입니다. 부품의 자세는 `rpy="roll pitch yaw"` 처럼
radian 세 개로 적습니다. 부모 frame 의 고정된 $x$ 축으로 roll 만큼 돌리고, 이어서 고정된
$y$ 축으로 pitch 만큼 돌린 뒤, 마지막으로 고정된 $z$ 축으로 yaw 만큼 돌린다는 뜻입니다. 고정된 frame 기준의 움직임은 왼쪽에 곱하므로 나중에 한
rotation 이 왼쪽에 옵니다.

$$
R = R_z(\text{yaw})\,R_y(\text{pitch})\,R_x(\text{roll})
$$

Intel RealSense D435 의 URDF 는 optical frame 을 `rpy="-1.5708 0 -1.5708"` 로 달아 둡니다. $R_x(-90°)$ 를 먼저 적용하고 $R_z(-90°)$ 를 나중에
적용하면 앞 절에서 열로 세운 optical frame 행렬이 그대로 나옵니다.

| $R_x(-90°)$ 의 열 | $R_z(-90°)$ 를 곱한 결과 | 뜻 |
| --- | --- | --- |
| $(1, 0, 0)$ | $(0, -1, 0)$ | optical $x$ 는 `camera_link` 의 오른쪽 |
| $(0, 0, -1)$ | $(0, 0, -1)$ | optical $y$ 는 아래 |
| $(0, 1, 0)$ | $(1, 0, 0)$ | optical $z$ 는 앞 |

각도 세 개는 읽기 쉽지만, pitch 가 90° 이면 rpy 가 $(30°, 90°, 0°)$ 인 자세와 $(0°, 90°, -30°)$ 인 자세가 같은 행렬이 됩니다. roll 은 가장 먼저 $x$ 축을 중심으로 도는데, 뒤이은 pitch 90° 가 그 축을 $-z$ 방향으로 눕혀
버립니다. 그래서 pitch 까지 끝난 자세에서 보면 roll $a$ 는 $z$ 축 둘레로 $-a$ 만큼 돈 것과 같고(아래 심화 블록의 계산), yaw 도 $z$ 축 둘레를 돕니다.

독립인 각도 셋 가운데 하나가 사라지는 이 현상을 **gimbal lock** 이라고 합니다. 이름은 고리 여러 개를
직각으로 끼워 어느 방향으로든 돌 수 있게 만든 장치 gimbal 에서 왔는데, 이 장치도 고리 두 개의 축이 겹치면 한 방향으로는 돌 수 없게 됩니다.

![gimbal lock. pitch 가 0° 이면 roll 의 축(x)과 yaw 의 축(z)이 직각이지만, pitch 가 90° 이면 roll 의 축이 눕혀져 yaw 의 축과 같은 직선 위에 놓인다. 그래서 rpy (30°, 90°, 0°) 와 (0°, 90°, −30°) 는 같은 자세다](figures/gimbal-lock.svg)

pitch 가 90° 근처이기만 해도 자세가 조금 바뀔 때 roll 과 yaw 의 숫자가 크게 바뀝니다. 그래서 로봇 소프트웨어 안쪽 계산은 rotation matrix 나
quaternion 으로 하고, roll-pitch-yaw 는 URDF 나 `tf2_echo` 출력처럼 사람이 읽고 쓰는 곳에서만 씁니다.

<details><summary><b>심화: 두 rpy 가 같은 행렬이 되는 계산</b></summary>

$R_y(90°)$ 의 열은 $(0, 0, -1)$, $(0, 1, 0)$, $(1, 0, 0)$ 이고, $R_x(30°)$ 의 열은 $(1, 0, 0)$, $(0, 0.866, 0.5)$, $(0, -0.5, 0.866)$ 입니다.

| A = $R_y(90°)\,R_x(30°)$ 의 열 | B = $R_z(-30°)\,R_y(90°)$ 의 열 |
| --- | --- |
| $R_y(90°) \times (1, 0, 0) = (0, 0, -1)$ | $R_z(-30°) \times (0, 0, -1) = (0, 0, -1)$ |
| $R_y(90°) \times (0, 0.866, 0.5) = (0.5, 0.866, 0)$ | $R_z(-30°) \times (0, 1, 0) = (0.5, 0.866, 0)$ |
| $R_y(90°) \times (0, -0.5, 0.866) = (0.866, -0.5, 0)$ | $R_z(-30°) \times (1, 0, 0) = (0.866, -0.5, 0)$ |

세 열이 모두 같으므로 roll 30° 와 yaw −30° 가 같은 일을 합니다. pitch 가 90° 이면 roll 과 yaw 의 차이만 결과를 정하고, 둘을 따로 정할 수 없습니다.

</details>

**확인 문제.** rpy $(10°, 90°, 0°)$ 와 같은 행렬이 되는 rpy 중 roll 이 0° 인 것은?

<details><summary>답 보기</summary>

pitch 가 90° 일 때는 roll 로 돈 양과 yaw 로 반대로 돈 양이 같은 일을 하므로, roll 10° 는 yaw −10° 와 같습니다.

답: $(0°, 90°, -10°)$

</details>

## axis-angle

roll-pitch-yaw 는 rotation 을 축 세 개에 나눠 적기 때문에, pitch 가 90° 이면 roll 의 축이 yaw 의 축과 겹쳐 각도 하나를 잃는
[gimbal lock](#roll-pitch-yaw) 이 생깁니다. 그런데 원점을 고정한 3D rotation 에는 언제나 제자리에 남는 방향이 하나 있어서(Euler 의 회전 정리), 어떤 rotation 이든
나누지 않고 "그 방향을 축으로 각도 하나만큼 돈 것" 으로 한 번에 적을 수 있습니다. 이렇게 rotation 을 축과 각도로 적는 방법이 **axis-angle** 입니다.

$R_z(90°)\,R_x(90°)$ 는 열이 $(0, 1, 0)$, $(0, 0, 1)$, $(1, 0, 0)$ 이라 축을 $x \to y$, $y \to z$, $z \to x$ 자리로 하나씩 옮깁니다.
이 행렬에 $(1, 1, 1)$ 을 곱하면 행마다 $0 + 0 + 1 = 1$ 이라 $(1, 1, 1)$ 이 그대로 나오므로 이 방향이 회전축입니다. 이 rotation 을 세 번 하면
세 축이 모두 제자리로 돌아오므로, 한 번에 $360° \div 3 = 120°$ 를 돕니다(240° 는 반대 방향으로 120° 돈 것과 같습니다).

![(1, 1, 1) 방향 축을 중심으로 120° 돌면 x 축이 y 축 자리로 가고 y 축이 z 축 자리로 가며, z 축은 x 축 자리로 간다](figures/axis-angle-120.svg)

축은 방향만 중요하므로 길이 1 인 unit vector $\hat\omega$ 로 적습니다. $(1, 1, 1)$ 은 길이가 $\sqrt 3 \approx 1.732$ 라서
$\hat\omega \approx (0.577, 0.577, 0.577)$ 이 됩니다. 축에 각도(radian)를 곱한 vector $\hat\omega\theta$ 를 rotation vector 라고 하는데,
방향이 축이고 길이가 각도입니다. 120° 는 $2\pi / 3 \approx 2.094$ rad 이라 이 rotation 의 rotation vector 는 $(1.209, 1.209, 1.209)$ 입니다.

## quaternion

지금까지 본 세 표현에는 저마다 불편한 점이 있습니다.

rotation matrix 는 숫자 9 개를 쓰고, 곱셈을 거듭해 반올림 오차가 쌓이면 열의 길이가 1 에서, 열 사이가 직각에서 조금씩 벗어납니다. 이를 바로잡는 계산도 번거롭습니다.

roll-pitch-yaw 는 pitch 90° 에서 roll 과 yaw 가 같은 축으로 돌게 되어 각도 하나를 잃는 gimbal lock 이 생깁니다.

axis-angle 은 숫자 3 개로 gimbal lock 없이 적지만, 두 rotation 을 이어 붙이는 간단한 식이 없습니다. 그래서 rotation matrix 로 바꿔 곱한 뒤 축과 각도를 다시 뽑는 경우가 많습니다.

숫자 네 개로 이 세 가지를 함께 피하는 표현이 quaternion 이고, tf2 와 MuJoCo 는 자세를 quaternion 으로 저장합니다.

**quaternion** 은 axis-angle 의 축 $\hat\omega$ 와 각도 $\theta$ 를 그대로 쓰되, 각도의 절반 $\theta/2$ 로 cos 과 sin 을 구해 네 숫자를 정합니다.

$$
q = (w,\ x,\ y,\ z) = \left(\cos\tfrac{\theta}{2},\ \ \hat\omega \sin\tfrac{\theta}{2}\right)
$$

첫 숫자 $w$ 를 scalar 부분이라고 하고 나머지 세 숫자를 vector 부분이라고 하는데, 여기서 $x, y, z$ 는 점의 좌표가 아니라 숫자의 이름입니다.
각도를 절반만 적는 까닭은 quaternion 으로 점을 돌릴 때 $q$ 를 점의 앞과 뒤에 한 번씩 곱해서, 절반짜리 회전이 두 번 더해지기 때문입니다
(계산은 이 절 끝의 심화 블록).

| rotation | 축 | $\frac{\theta}{2}$ | quaternion $(w, x, y, z)$ |
| --- | --- | --- | --- |
| 아무것도 안 함 | 아무 축 | 0° | $(1, 0, 0, 0)$ |
| $z$ 축 90° | $(0, 0, 1)$ | 45° | $(0.707, 0, 0, 0.707)$ |
| $(1, 1, 1)$ 축 120° | $(0.577, 0.577, 0.577)$ | 60° | $(0.5, 0.5, 0.5, 0.5)$ |

$\cos 45° = \sin 45° \approx 0.707$ 이고, 마지막 줄은 $0.577 \times \sin 60° = 0.577 \times 0.866 \approx 0.5$ 입니다. 네 숫자를 제곱해 더하면
$\cos^2\frac{\theta}{2} + \sin^2\frac{\theta}{2} = 1$ 이라 rotation 을 나타내는 quaternion 은 늘 길이가 1 이고, 이를 unit quaternion 이라고
합니다. unit quaternion 은 rotation matrix 보다 숫자가 적고 gimbal lock 이 없으며, 반올림 오차가 쌓여도 네 숫자를 길이로 나누면 다시 rotation 이 됩니다. 두 rotation
의 합성은 rotation matrix 를 거치지 않고 quaternion 끼리의 곱 $q_1 \otimes q_2$ 로 바로 하고(계산은 이 절 끝의 심화 블록), 이 곱은 행렬 곱 $R_1 R_2$ 와 같은 rotation 입니다.

quaternion 에는 각도의 절반이 들어가서, 같은 자세인 90° 와 $90° + 360°$ 가 $\frac{\theta}{2}$ 로는 45° 와 225° 로 갈려 모든 숫자의 부호가
뒤집힙니다. 그래서 $q$ 와 $-q$ 는 같은 rotation 이고, rotation 하나에 quaternion 이 두 개씩 있습니다.

![z 축 회전의 quaternion (w, 0, 0, z) 를 w–z 평면에 찍은 그림. 회전 각도 θ 의 절반만큼 원 위를 돌아서, 360° 를 더 돌면 반대편 점 −q 에 도착한다](figures/quaternion-half.svg)

로봇 소프트웨어마다 네 숫자를 늘어놓는 순서가 다릅니다.

| 소프트웨어 | 칸 순서 | $z$ 축 90° |
| --- | --- | --- |
| ROS 2 `geometry_msgs/Quaternion`, `tf2_echo` 출력 | $x, y, z, w$ | $(0, 0, 0.707, 0.707)$ |
| MuJoCo MJCF 의 `quat` | $w, x, y, z$ | $(0.707, 0, 0, 0.707)$ |
| Eigen `Quaternion` 생성자 | $w, x, y, z$ (내부 저장은 $x, y, z, w$) | $(0.707, 0, 0, 0.707)$ |
| SciPy `Rotation.from_quat` 기본값 | $x, y, z, w$ | $(0, 0, 0.707, 0.707)$ |

> **오해** quaternion 은 네 숫자만 맞으면 됩니다.
>
> **사실** ROS 의 $(0, 0, 0.707, 0.707)$ 을 $w, x, y, z$ 순서로 읽으면 $w = 0$ 이라 $\frac{\theta}{2} = 90°$ 이므로, 축이 $(0, 0.707, 0.707)$ 인 180° 회전이라는 전혀
> 다른 자세가 됩니다. 순서뿐 아니라 길이도 맞아야 해서, tf2 는 네 숫자의 제곱합이 1 에서 0.01 이상 벗어난 quaternion 이 들어오면 `TF_DENORMALIZED_QUATERNION` 오류를 내고 그 변환을 버립니다. 0.707 을
> 0.7 로 줄여 적으면 $0.7^2 + 0.7^2 = 0.98$ 이라 버려집니다.

<details><summary><b>심화: quaternion 곱과 점 돌리기</b></summary>

두 3D vector 의 cross product $\mathbf a \times \mathbf b$ 는 둘 모두와 직각인 vector 이고, 아래 식으로 계산합니다.

$$
\mathbf a \times \mathbf b = (a_2 b_3 - a_3 b_2,\ \ a_3 b_1 - a_1 b_3,\ \ a_1 b_2 - a_2 b_1)
$$

$(1, 0, 0) \times (0, 1, 0) = (0, 0, 1)$ 이고 순서를 바꾸면 $(0, 0, -1)$ 입니다. $q_1 = (w_1, \mathbf v_1)$, $q_2 = (w_2, \mathbf v_2)$ 의 곱은

$$
q_1 \otimes q_2 = \big(w_1 w_2 - \mathbf v_1 \cdot \mathbf v_2,\ \ w_1 \mathbf v_2 + w_2 \mathbf v_1 + \mathbf v_1 \times \mathbf v_2\big)
$$

입니다. $z$ 축 90° 의 $q_z = (0.707, 0, 0, 0.707)$ 와 $x$ 축 90° 의 $q_x = (0.707, 0.707, 0, 0)$ 로 $q_z \otimes q_x$ 를 구합니다
($0.707 \times 0.707 = 0.5$).

| 부분 | 계산 | 결과 |
| --- | --- | --- |
| scalar | $0.5 - (0, 0, 0.707) \cdot (0.707, 0, 0)$ | 0.5 |
| $w_1 \mathbf v_2$ | $0.707 \times (0.707, 0, 0)$ | $(0.5, 0, 0)$ |
| $w_2 \mathbf v_1$ | $0.707 \times (0, 0, 0.707)$ | $(0, 0, 0.5)$ |
| $\mathbf v_1 \times \mathbf v_2$ | $(0, 0, 0.707) \times (0.707, 0, 0)$ | $(0, 0.5, 0)$ |
| vector 합 | | $(0.5, 0.5, 0.5)$ |

결과 $(0.5, 0.5, 0.5, 0.5)$ 는 $(1, 1, 1)$ 축 120° 회전이라 행렬 $R_z(90°)\,R_x(90°)$ 와 같습니다. 순서를 바꾼 $q_x \otimes q_z$ 는 cross product 의
부호가 뒤집혀 $(0.5, 0.5, -0.5, 0.5)$ 가 됩니다.

vector $\mathbf v$ 를 돌릴 때는 앞에 0 을 붙인 $(0, \mathbf v)$ 의 양쪽에 $q$ 와 conjugate $q^* = (w, -x, -y, -z)$ 를 곱합니다.

$$
(0, \mathbf v') = q \otimes (0, \mathbf v) \otimes q^*
$$

$q$ 가 양쪽에서 한 번씩 곱해지므로 quaternion 에는 처음부터 각도의 절반을 적어 둡니다. $q_z$ 로 $(1, 0, 0)$ 을 돌리면 첫 곱에서 45° 방향의
$(0.707, 0.707, 0)$ 이 나오고, 둘째 곱에서 $(0, 1, 0)$ 이 나옵니다.

</details>

## slerp

로봇 손이 지금 자세에서 $z$ 축으로 90° 돈 자세까지 움직일 때는 그 사이의 자세를 일정한 간격으로 만들어 보내야 손이 고르게 도는데, 이렇게
두 값 사이의 중간값을 만드는 일을 interpolation 이라고 합니다. 두 rotation matrix 를 칸마다 평균하면 rotation matrix 가 나오지 않습니다. $I$ 와
$R_z(90°)$ 의 첫째 열을 평균하면 $(0.5, 0.5, 0)$ 인데 길이가 $\sqrt{0.25 + 0.25} \approx 0.707$ 이라, 이 행렬을 곱하면 물체가 쪼그라듭니다.

진행 비율 $t$(0 에서 출발해 1 에서 도착)만큼 섞는 평균 $(1 - t)\,I + t\,R_z(90°)$ 로 넓혀 보면, $t = 0.25$ 에서 첫째 열은 $(0.75, 0.25, 0)$ 입니다.
이 열은 $z$ 축으로 18.4° 만 돈 방향이고($\tan^{-1}(0.25 \div 0.75)$) 길이가 $\sqrt{0.75^2 + 0.25^2} \approx 0.79$ 로 줄어든 상태입니다.
고르게 돈다면 22.5° 여야 하므로, 각도 간격도 고르지 않습니다.

![위에서 내려다본 로봇 손을 z 축으로 0° 에서 90° 까지 돌릴 때의 중간 자세. 원하는 움직임은 t 가 0.25 늘 때마다 22.5° 씩 고르게 돌고 크기가 그대로지만, rotation matrix 를 칸마다 평균하면 18.4°·26.6°·26.6°·18.4° 씩 돌아 간격이 고르지 않고 손이 0.79 배·0.71 배로 쪼그라든다](figures/slerp-hand.svg)

quaternion 으로는 진행 비율 $t$ 에 비례해 회전 각도를 늘립니다. $z$ 축 회전의 $(w, z) = (\cos\frac{\theta}{2}, \sin\frac{\theta}{2})$ 는
반지름 1 인 원 위의 점이라서, 그 원 위를 일정한 속도로 따라가면 각도가 고르게 늘어납니다. 축이 달라도 두 quaternion 사이를 같은 방식으로 따라가는
이 방법을 **slerp**(spherical linear interpolation)라고 하고, 1985 년 Ken Shoemake 가 computer animation 에서 물체를 고르게 돌리려고 처음 제안했습니다.

$q_0 = (1, 0, 0, 0)$ 에서 $q_1 = (0.707, 0, 0, 0.707)$($z$ 축 90°)까지 slerp 합니다. 진행 비율 $t$ 에 비례해 각도가 고르게 늘어납니다.

| $t$ | 0 | 0.25 | 0.5 | 0.75 | 1 |
| --- | --- | --- | --- | --- | --- |
| slerp 결과 | $z$ 0° | $z$ 22.5° | $z$ 45° | $z$ 67.5° | $z$ 90° |

![slerp 는 두 quaternion 을 잇는 원호를 일정한 속도로 따라간다. q₁ 쪽은 짧은 호(원호 45°)이고, −q₁ 쪽은 긴 호(원호 135°)라서 z 축으로 −270° 를 도는 먼 길이 된다](figures/slerp.svg)

같은 자세를 $-q_1$ 로 적었다면 두 quaternion 을 잇는 원호가 짧은 쪽이 아니라 긴 쪽이 되어, slerp 는 270° 를 반대로 돌아 같은 자세에 도착합니다. 그래서
slerp 전에 두 quaternion 의 네 숫자끼리 곱해 더한 값 $q_0 \cdot q_1$ 이 음수이면 $q_1$ 의 부호를 바꿔 짧은 호를 고릅니다.

tf2 는 변환을 받은 시각과 함께 저장해 두는데, 저장된 두 시각 사이의 변환을 물으면 translation 은 직선으로 보간하고 rotation 은 slerp 로
보간해 그 시각의 변환을 만듭니다.

<details><summary><b>심화: slerp 식</b></summary>

$$
\mathrm{slerp}(q_0, q_1, t) = \frac{\sin\big((1 - t)\,\Omega\big)}{\sin\Omega}\,q_0 + \frac{\sin(t\,\Omega)}{\sin\Omega}\,q_1,
\qquad \cos\Omega = q_0 \cdot q_1
$$

$\Omega$ 는 두 quaternion 사이의 원호 각도로, 위 예에서는 $q_0 \cdot q_1 = 0.707$ 이라
$\Omega = 45°$ 입니다. $t = 0.5$ 에서 두 계수는 모두 $\sin 22.5° \div \sin 45° = 0.3827 \div 0.7071 \approx 0.5412$ 라서

$$
0.5412 \times \big((1, 0, 0, 0) + (0.707, 0, 0, 0.707)\big) = (0.924, 0, 0, 0.383)
$$

이고, $0.924 = \cos 22.5°$, $0.383 = \sin 22.5°$ 이므로 $z$ 축 45° 회전입니다. $q_1$ 대신 $-q_1$ 을 쓰면 $\cos\Omega = -0.707$ 이고 $\Omega = 135°$ 라서
$t = 0.5$ 의 결과가 $z$ 축 $-135°$ 회전이 됩니다.

</details>

## gripper 에 단 카메라

서론의 손목 카메라가 잰 컵의 좌표 $p_c$ 를 base(몸통)의 좌표 $p_b$ 로 바꾸는 계산은 frame 세 개를 잇는 합성입니다.

$$
p_b = T_{be}\,T_{ec}\,p_c
$$

$e$ 는 gripper(end-effector) 의 frame 이고 $c$ 는 카메라의 optical frame 입니다. 관절 각도로 계산하는 gripper 의 pose $T_{be}$ 는 팔이 움직일 때마다
바뀌지만, 카메라를 gripper 에 고정해 둔 자리 $T_{ec}$ 는 바뀌지 않습니다.

예를 들어 gripper 가 base 의 $(0.4, 0, 0.3)$ m 에서 $x$ 축 중심으로 180° 돌아 손끝($z$ 축)이 아래를 보고 있고, 카메라는 gripper 의 $(0, 0.06, 0)$
에 gripper 와 같은 방향으로 달려 있습니다. 카메라가 사진 기준 정면 0.25 m, 오른쪽 0.02 m, 위쪽 0.01 m 에서 컵을 찾았다면
$p_c = (0.02, -0.01, 0.25)$ 입니다(optical frame 은 $y$ 가 아래라서 위쪽은 −).

| 단계 | 계산 | 결과 |
| --- | --- | --- |
| $T_{ec}$: 원점 위치 더하기 | $(0.02, -0.01, 0.25) + (0, 0.06, 0)$ | $p_e = (0.02, 0.05, 0.25)$ |
| $T_{be}$: $R_x(180°)$ 로 돌리기 | $(x, y, z) \to (x, -y, -z)$ | $(0.02, -0.05, -0.25)$ |
| $T_{be}$: 원점 위치 더하기 | $(0.02, -0.05, -0.25) + (0.4, 0, 0.3)$ | $p_b = (0.42, -0.05, 0.05)$ |

![손목 카메라에서 base 까지의 변환 사슬. camera 에서 (0.02, −0.01, 0.25) 인 컵은 T_ec 의 이동 (0, 0.06, 0) 을 더해 gripper 에서 (0.02, 0.05, 0.25) 가 된다. 이 점을 x 축 중심으로 180° 돌아 아래를 보는 gripper 의 pose T_be 로 돌리고 (0.4, 0, 0.3) 을 더하면 base 에서 (0.42, −0.05, 0.05) 다](figures/handeye-chain.svg)

렌즈 중심이 카메라 몸체 안쪽에 있어서 $T_{ec}$ 는 자로 잴 수 없는데, 고정한 marker 를 여러 자세에서 찍어 $T_{ec}$ 를 계산하는 방법은
[Hand-Eye Calibration](../hand-eye-calibration/README.md) 에서 다룹니다.

**확인 문제.** gripper 가 방향은 그대로 둔 채 base 의 $(0.5, 0.1, 0.3)$ 으로 옮겨 갔고 카메라로 잰 컵은 그대로 $p_c = (0.02, -0.01, 0.25)$ 였습니다. base 에서
컵은 어디일까요?

<details><summary>답 보기</summary>

$T_{ec}$ 와 gripper 의 방향은 그대로라 원점 위치를 더하기 전까지는 위 표와 같습니다.

| 단계 | 계산 | 결과 |
| --- | --- | --- |
| $T_{ec}$ 와 $R_x(180°)$ 까지 | 위 표와 같음 | $(0.02, -0.05, -0.25)$ |
| 새 원점 위치 더하기 | $(0.02, -0.05, -0.25) + (0.5, 0.1, 0.3)$ | $(0.52, 0.05, 0.05)$ |

답: $(0.52, 0.05, 0.05)$

</details>

## mobile robot 의 odom 과 base_link

바닥을 달리는 로봇의 pose 는 $(x, y)$ 와 yaw 하나로 정해집니다. ROS 는 이를 3D 변환으로 적어서 translation $(x, y, 0)$ 과 quaternion
$(0, 0, \sin\frac{\text{yaw}}{2}, \cos\frac{\text{yaw}}{2})$ 를 씁니다. 이 quaternion 은 축 $(0, 0, 1)$ 과 각도 yaw 로 쓴 axis-angle 의 quaternion 입니다.

이동 로봇의 tf2 에는 frame 세 개가 있습니다([REP 105](https://www.ros.org/reps/rep-0105.html)).

| frame | 뜻 |
| --- | --- |
| `map` | 지도에 고정된 frame |
| `odom` | 바퀴 odometry 를 이어 붙여 만든, 매끄럽게 이어지지만 시간이 갈수록 어긋나는 frame |
| `base_link` | 로봇 몸체에 붙은 frame |

바퀴 odometry 는 바퀴가 돈 양으로 로봇이 자기 frame 에서 얼마나 움직였는지를 구해 `odom` → `base_link` 변환을 갱신합니다. 로봇 자신의 frame 에서 잰
움직임이라 오른쪽에 곱합니다. 앞으로 가면서 동시에 돌면 로봇이 지나간 경로는 직선이 아닙니다. 1 초 동안 앞으로 1 m/s 로 가면서 왼쪽으로
90°/s 로 돌면 로봇은 길이 1 m 인 사분원을 그립니다. 사분원의 반지름 $r$ 은 $\frac{2\pi r}{4} = 1$ 에서 $2/\pi \approx 0.637$ m 라서, 로봇은
$(0.637, 0.637)$ 에서 $y$ 방향을 보고 멈춥니다.

![1 초 동안 앞으로 1 만큼 가면서 동시에 90° 도는 로봇은 반지름 2/π ≈ 0.637 인 사분원을 그리며 (0.637, 0.637) 에 도착한다](figures/twist-arc.svg)

같은 1 초를 조각으로 나누고 조각마다 시작할 때의 방향으로 곧게 간다고 계산하면 도착점이 원호에서 어긋납니다. 1 초를 한 조각으로 계산하면
로봇은 $(1, 0)$ 에 도착해 원호의 도착점과 0.733 m 떨어집니다. ros2_controllers 의 `diff_drive_controller` 소스는 돈 각도가 0 에 가깝지 않은 조각을
반지름이 이동 거리 ÷ 회전 각도인 원호로 계산하는 방식으로 이 오차를 없앱니다.

`odom` 은 바퀴 odometry 로 이어 붙인 frame 이라 로봇이 움직이는 동안 매끄럽게 변하지만, 바퀴가 미끄러지는 만큼 서서히 어긋납니다. 지도와 맞춘 위치 추정의
`map` → `base_link` 는 어긋나지 않지만 추정이 갱신될 때마다 뛸 수 있습니다. tf2 의 frame 은 부모를 하나만 가져서 `odom` → `base_link` 는 odometry 가 이미
맡고 있으므로, 위치 추정 node 는 둘의 차이만 `map` → `odom` 으로 publish 합니다. 이 변환에는 역변환을 씁니다.

[ROS 2 Basics](../ros2-basics/README.md) 의 frame tree 예와 달리, 실제 로봇에서는 출발할 때 어느 방향을 보고 있었는지에 따라 `odom` 이 `map` 에 대해
돌아가 있습니다. odometry 로 계산한 로봇의 pose 가 `odom` 의 $(2, 0)$, yaw 0° 이고 지도와 맞춘 위치 추정 결과가 `map` 의 $(5, 3)$, yaw 90° 라면,
위치 추정 node 가 publish 할 `map` → `odom` 은 아래 식으로 구합니다.

$$
T_{\text{map},\text{odom}} = T_{\text{map},\text{base}}\,(T_{\text{odom},\text{base}})^{-1}
$$

| 단계 | 계산 | 결과 |
| --- | --- | --- |
| $(T_{\text{odom},\text{base}})^{-1}$ | rotation 이 없어 translation 만 $-(2, 0)$ | $(-2, 0)$, yaw 0° |
| $T_{\text{map},\text{base}}$ 곱하기 | $R(90°) \times (-2, 0) + (5, 3) = (0, -2) + (5, 3)$ | $(5, 1)$, yaw 90° |

![map 과 odom frame. odom 의 원점은 map 의 (5, 1) 에 있고 90° 돌아 있다. odometry 가 odom 에서 (2, 0) 이라고 한 로봇은 map 에서 (5, 3) 이고, T_map_odom = T_map_base × (T_odom_base)⁻¹ 로 이 관계를 구한다](figures/map-odom.svg)

구한 `map` → `odom` 으로 odometry 의 $(2, 0)$ 을 바꾸면 $R(90°) \times (2, 0) + (5, 1) = (5, 3)$ 이라 위치 추정 결과와 맞습니다.

<details><summary><b>심화: twist 와 exponential map</b></summary>

도는 속도와 나아가는 속도를 함께 적은 숫자 6 개 $\xi = (\omega, v)$ 를 twist 라고 합니다($\xi$ 는 그리스 문자 xi 입니다). 앞 3 칸 $\omega$ 에는
축 방향의 각속도를 적고, 뒤 3 칸 $v$ 에는 물체 자신의 frame 에서 잰 속도를 적습니다. 위의 바퀴 로봇은 $\omega = (0, 0, 1.5708)$ rad/s 이고
$v = (1, 0, 0)$ m/s 입니다.

twist 를 1 초 동안 일정하게 유지했을 때 생기는 rotation 과 translation 을 구하는 계산을 exponential map 이라고 합니다. 바퀴 로봇에서는 rotation 이 $R_z(90°)$ 이고
translation 이 $(0.637, 0.637, 0)$ 이라 사분원의 도착점과 같습니다. 이 translation 은 $v = (1, 0, 0)$ 과 다른데, rotation 이 있으면 가는 동안 방향이
계속 바뀌기 때문입니다. `diff_drive_controller` 는 바닥 위에서 같은 계산을 해 원호를 구합니다.

조각마다 곧게 가는 계산의 오차는 조각을 잘게 나눌수록 줄지만 0 이 되지는 않습니다. 위 사분원으로 계산하면 아래와 같습니다.

| 나눈 조각 수 | 계산한 도착점 | 원호의 도착점까지 거리 |
| --- | --- | --- |
| 1 | $(1, 0)$ | 0.733 m |
| 10 | $(0.685, 0.585)$ | 0.071 m |
| 50 | $(0.647, 0.627)$ | 0.014 m |

</details>

**확인 문제.** 위 예에서 로봇이 자기 frame 에서 앞으로 1 m 더 가서 odometry 가 `odom` 의 $(3, 0)$, yaw 0° 가 되었습니다. `map` → `odom` 이 그대로라면
로봇은 `map` 에서 어디일까요?

<details><summary>답 보기</summary>

`map` → `odom` 은 90° 회전과 $(5, 1)$ 이동입니다.

$$
R(90°) \times (3, 0) + (5, 1) = (0, 3) + (5, 1) = (5, 4)
$$

답: $(5, 4)$. `odom` 의 $x$ 축이 `map` 의 위쪽을 향하므로 앞으로 1 m 는 `map` 에서 위로 1 m 입니다.

</details>

## 핵심 질문

답을 열기 전에 자기 말로 먼저 말해 봅니다.

같은 컵의 좌표가 frame 마다 다른데, 한 frame 의 좌표를 다른 frame 의 좌표로 바꾸려면 무엇을 알아야 하고 어떤 순서로 계산할까요?

<details><summary>답 보기</summary>

두 frame 사이의 방향 $R_{ab}$ 와 원점 위치 $p_{ab}$ 를 알아야 합니다. frame $b$ 의 좌표를 먼저 frame $a$ 의 방향으로 돌리고 그다음 원점 위치를 더해서
$p_a = R_{ab}\,p_b + p_{ab}$ 로 구합니다. 예를 들어 원점이 $(3, 1)$ 에 있고 90° 돌아 있는 frame $b$ 의 $(2, 1)$ 은 먼저 $(-1, 2)$ 로 돌린 뒤
$(3, 1)$ 을 더해 $(2, 3)$ 입니다. 순서를 바꿔 $(5, 2)$ 를 돌리면 $(-2, 5)$ 가 나와 틀립니다.

</details>

homogeneous transform 으로 여러 frame 을 거치는 변환을 어떻게 합치고, 역변환의 translation 칸은 왜 $-p$ 가 아닐까요?

<details><summary>답 보기</summary>

좌표 끝에 1 을 붙이면 rotation 과 translation 을 행렬 하나로 묶을 수 있고, 합성은 $T_{wc} = T_{wb}\,T_{bc}$ 처럼 아래첨자가 맞닿게 곱합니다. camera 에서 $(1, 0)$ 인
점은 이 곱으로 world 의 $(3, 4)$ 가 됩니다. 역변환의 translation 칸은 $-R^\top p$ 입니다. $p_{ab}$ 는 frame $a$ 의 방향으로 적힌 값이라서 먼저 $R^\top$ 로 돌려야 하고,
$(-3, -1)$ 을 그대로 넣으면 $(0, -3)$ 이라는 틀린 답이 나옵니다.

</details>

같은 3D rotation 을 적는 네 가지 방법은 어떻게 다를까요?

<details><summary>답 보기</summary>

rotation matrix 는 숫자 9 개를 쓰고, roll-pitch-yaw 와 axis-angle 은 숫자 3 개, quaternion 은 숫자 4 개를 씁니다. roll-pitch-yaw 는 pitch 90° 에서 gimbal lock 이 생겨
$(30°, 90°, 0°)$ 와 $(0°, 90°, -30°)$ 가 같은 자세가 됩니다. quaternion 은 gimbal lock 이 없고 곱 하나로 합성하지만, $q$ 와 $-q$ 가 같은 rotation 이고 숫자 순서가
ROS 에서는 $x, y, z, w$, MuJoCo·Eigen 에서는 $w, x, y, z$ 입니다.

</details>

두 자세 사이를 고르게 이으려면 어떻게 할까요?

<details><summary>답 보기</summary>

rotation matrix 를 칸마다 평균하면 $t = 0.25$ 에서 $z$ 축으로 18.4° 만 돌고 길이가 0.79 배로 줄어듭니다. slerp 는 두 quaternion 을 잇는 원호를 일정한 속도로 따라가서
$t$ 가 0.25 늘 때마다 22.5° 씩 고르게 돕니다. $q_0 \cdot q_1$ 이 음수이면 $q_1$ 의 부호를 바꿔 짧은 호를 골라야 합니다.

</details>

손목 카메라가 잰 컵의 좌표와 mobile robot 의 `odom` 에서는 이 계산을 어떻게 쓸까요?

<details><summary>답 보기</summary>

컵의 base 좌표는 $p_b = T_{be}\,T_{ec}\,p_c$ 로 구합니다. $T_{be}$ 는 팔이 움직일 때마다 바뀌고 $T_{ec}$ 는 고정이라서, 예시에서는 카메라의 $(0.02, -0.01, 0.25)$ 가 base 의
$(0.42, -0.05, 0.05)$ 가 됩니다. mobile robot 은 odometry 를 오른쪽 곱으로 쌓고, `map` → `odom` 은 $T_{\text{map},\text{base}}\,(T_{\text{odom},\text{base}})^{-1}$ 로 구해서
예시에서는 $(5, 1)$ 에 놓이고 90° 돌아 있습니다.

</details>

이 강의는 frame 하나하나의 pose 가 주어졌다고 보고 좌표를 바꿨습니다. 관절 여러 개가 이어진 로봇 팔에서 관절 각도가 gripper 의 pose $T_{be}$ 를 어떻게 정하는지는
[Forward Kinematics](../forward-kinematics/README.md) 에서 다루고, optical frame 의 3D 점이 사진의 어느 pixel 에 찍히는지는
[Camera Geometry](../camera-geometry/README.md) 에서 다룹니다.

## 참고 자료

- Lynch & Park, [Modern Robotics](https://hades.mech.northwestern.edu/index.php/Modern_Robotics) 3장 Rigid-Body Motions 는 무료
  [PDF](https://hades.mech.northwestern.edu/images/7/7f/MR.pdf) 와 절마다 짧은 강의 영상이 있고, rotation 과 rigid transform, exponential map,
  twist 를 유도합니다.
- Russ Tedrake, [Robotic Manipulation — Ch. 3 Basic Pick and Place](https://manipulation.csail.mit.edu/pick.html) 의 "Monogram
  Notation"·"Spatial Algebra" 절은 frame 이름을 아래첨자로 붙여 합성 순서 실수를 막는 표기법을 자세히 설명합니다.
- [REP 103](https://www.ros.org/reps/rep-0103.html) 과 [REP 105](https://www.ros.org/reps/rep-0105.html) 는 ROS 의 축 방향(`base_link` 의
  x·y·z 축은 앞·왼쪽·위이고, optical frame 의 z·x·y 축은 앞·오른쪽·아래입니다)과 `map`·`odom`·`base_link` 의 뜻을 정합니다.
- ROS 2 geometry2 의 [`tf2_echo.cpp`](https://github.com/ros2/geometry2/blob/rolling/tf2_ros/src/tf2_echo.cpp) 와
  [`buffer_core.cpp`](https://github.com/ros2/geometry2/blob/rolling/tf2/src/buffer_core.cpp) 는 같은 pose 를 translation·quaternion·RPY·4×4
  행렬로 출력하는 코드, quaternion 길이 검사(`TF_DENORMALIZED_QUATERNION`)와 tree 를 거슬러 갈 때의 역변환 계산을 담고 있습니다.
- ros/urdfdom_headers 의 [`pose.hpp`](https://github.com/ros/urdfdom_headers/blob/rolling/include/urdf_model/pose.hpp) `setFromRPY` 와
  [SDFormat 의 pose 설명](https://sdformat.org/tutorials/specification/specify_pose/) 에서 URDF 의 rpy 가 고정축 $x \to y \to z$ 순서의
  rotation 이라는 것을 코드와 식으로 확인할 수 있습니다.
- 3Blue1Brown 의 [Quaternions and 3d rotation, explained interactively](https://www.youtube.com/watch?v=zjMuIxRvygQ) 와
  [interactive 페이지](https://eater.net/quaternions) 는 $q \otimes (0, \mathbf v) \otimes q^*$ 가 rotation 이 되는 이유를 그림으로 보여 줍니다.
- Joan Solà, [Quaternion kinematics for the error-state Kalman filter](https://arxiv.org/abs/1711.02508) 1 ~ 3장은 quaternion 의 곱,
  rotation matrix 와의 변환, slerp, 순서·부호 규약을 식으로 정리합니다.
- Solà 외, [A micro Lie theory for state estimation in robotics](https://arxiv.org/abs/1812.01537) 는 rotation 과 rigid transform 의 exponential map 과
  log 를 한 틀로 정리한 짧은 글이고, Modern Robotics 3장을 읽은 뒤에 봅니다.
- Ken Shoemake, [Animating rotation with quaternion curves](https://doi.org/10.1145/325165.325242) (1985) 는 slerp 를 처음 제안한 글이고,
  rotation matrix 나 각도를 보간하면 왜 움직임이 고르지 않은지를 설명합니다.
- ros2_controllers 의 [`diff_drive_controller/src/odometry.cpp`](https://github.com/ros-controls/ros2_controllers/blob/master/diff_drive_controller/src/odometry.cpp) 는
  회전이 있는 한 step 을 원호로 적분하는 `integrateExact` 를 담고 있습니다.
