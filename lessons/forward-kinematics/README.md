---
id: forward-kinematics
title: Forward Kinematics
branch: kinematics
requires: [transforms]
hours: 2
summary: joint angle 과 URDF 로 손끝 pose 를 구하는 계산을 다룹니다. 2 관절 팔, joint transform 의 곱, URDF, robot_state_publisher 와 tf2, DH·PoE, 실물과의 오차를 차례로 봅니다.
papers:
  - title: "A Kinematic Notation for Lower-Pair Mechanisms Based on Matrices"
    authors: Jacques Denavit, Richard S. Hartenberg
    year: 1955
    url: https://doi.org/10.1115/1.4011045
  - title: "Robotic manipulators and the product of exponentials formula"
    authors: Roger W. Brockett
    year: 1984
    url: https://doi.org/10.1007/BFb0031048
  - title: "Modern Robotics: Mechanics, Planning, and Control"
    authors: Kevin M. Lynch, Frank C. Park
    year: 2017
    url: https://hades.mech.northwestern.edu/index.php/Modern_Robotics
---

# Forward Kinematics

```animation
forward-kinematics-intro
```

카메라로 컵을 찾으면 "로봇 base 에서 앞으로 30 cm, 왼쪽으로 10 cm" 처럼 위치가 나오지만, SO-101 같은 로봇 팔의 motor 여섯 개에서
읽을 수 있는 숫자는 저마다 몇 도 돌아가 있는지뿐입니다. 각도밖에 모르는 팔은 지금 집게 끝이 컵에서 몇 cm 떨어져 있는지 어떻게 알까요?

로봇은 자기 몸의 치수를 적은 파일에서 관절이 어디에 있고 어느 축으로 도는지를 읽고, 지금 각도를 넣어 base 에서 집게 끝까지 관절을 하나씩
거치며 위치를 계산합니다. 이 계산이 forward kinematics 입니다. ROS 2 로봇에서는 `robot_state_publisher` 라는 프로그램이 URDF 와 지금의 관절 각도로 joint 마다
transform 을 계산해 tf2(frame 사이의 transform 을 모아 두는 ROS 2 library)에 보내고, ROS 의 3D 화면 도구인 RViz 도 이 결과로 화면에 팔을 그립니다.

## link 와 joint

로봇 팔은 휘지 않는 막대 몇 개를 돌아가는 마디로 이은 구조입니다. 막대 하나하나를 **link** 라고 하고, 두 link 를 이어 그 사이에서 돌아가게
하는 마디를 **joint** 라고 합니다. 맨 아래 link 는 책상에 고정되어 움직이지 않는데 이 link 를 base 라고 부르고, 팔 끝에서 물건을 집는 집게나
흡착판은 **end-effector** 라고 합니다. effector 는 일을 하는 것이라는 뜻이니, end-effector 는 팔 끝에서 실제로 일을 하는 부분입니다. 이
강의에서는 end-effector 가 있는 팔 끝 자리를 짧게 손끝이라고도 부릅니다.

![관절 두 개짜리 평면 팔. 바닥에 고정된 base 에서 joint 1, link 1, joint 2, link 2 가 차례로 이어지고 끝에 손끝(end-effector)이 있다](figures/arm-parts.svg)

위 그림은 이 강의에서 계속 쓰는 평면 팔로, 종이 위에서만 움직여 위치를 $(x, y)$ 두 숫자로 적습니다. link 의 길이는 length 의 첫 글자를 따서
$L_1$, $L_2$ 로 씁니다.

joint 마다 motor 가 하나씩 달려 있고, motor 안의 encoder(회전 각도를 재는 센서)가 joint 가 얼마나 돌았는지를 잽니다. 이 각도를 **joint
angle** 이라 하고 $\theta_1$, $\theta_2$ 로 적습니다.

## forward kinematics

joint angle 에서 손끝의 위치와 방향을 계산하는 일을 **forward kinematics**(FK)라고 합니다. kinematics 는 그리스어 kinēma(움직임)에서 온
말로, 힘은 따지지 않고 무엇이 어디에 있고 어떻게 움직이는지만 다루는 분야를 가리킵니다. forward 는 원인인 joint angle 에서 결과인 손끝
쪽으로 계산한다는 뜻입니다.

![forward kinematics 의 입력과 출력. joint angle 30°, 60° 를 넣으면 손끝 위치 (0.866, 1.5) 가 나온다](figures/fk-overview.svg)

위 그림은 link 길이가 둘 다 1 인 팔에 $\theta_1 = 30°$, $\theta_2 = 60°$ 를 넣으면 손끝이 $(0.866, 1.5)$ 에 온다는 것을 보여 줍니다. 물건을
집는 목표는 손끝이 갈 위치로 주어지는데 로봇이 직접 아는 것은 joint angle 뿐이라서, 손끝이 목표에서 얼마나 떨어져 있는지 재려면 FK 가 있어야
합니다.

거꾸로 손끝을 $(0.8, 1.4)$ 에 두는 joint angle 을 구하는 일은 inverse kinematics(IK)라고 합니다. IK 를 반복 계산으로 풀 때는 매번 FK 를
쓰므로 FK 를 먼저 알아야 합니다.

**확인 문제.** (가) "joint angle 이 $(10°, 20°)$ 일 때 손끝은 어디 있을까요?" 와 (나) "손끝을 $(0.5, 0)$ 에 두려면 joint angle 이 얼마여야
할까요?" 중 forward kinematics 로 답하는 것은 무엇일까요?

<details><summary>답 보기</summary>

(가)입니다. (가)는 joint angle 을 넣어 손끝 위치를 구하므로 FK 이고, (나)는 손끝 위치에서 joint angle 을 구하므로 IK 입니다.

</details>

## 2 관절 평면 팔

길이 $L$ 인 막대를 원점을 중심으로 $\theta$ 만큼 돌리면 막대 끝은 $(L\cos\theta, L\sin\theta)$ 에 옵니다. 그래서 joint 1 이 원점에 있는 팔에서 link 1
끝에 있는 joint 2 의 자리(사람 팔이라면 팔꿈치)는 $(L_1\cos\theta_1, L_1\sin\theta_1)$ 입니다.

joint 2 의 각도 $\theta_2$ 는 바닥의 오른쪽 방향이 아니라 link 1 이 뻗은 방향에서 잽니다. joint 2 의 motor 는 link 1 끝에 실려 link 1 과 함께
움직이므로, 이 motor 의 encoder 가 잴 수 있는 것은 link 2 가 link 1 에서 꺾인 각도뿐입니다. 앞 link 를 기준으로 잰 이런 각도를 상대
각도라고 하는데, 상대 각도는 joint 를 지날 때마다 쌓이므로 link 2 가 바닥에서 보아 가리키는 방향은 두 각도를 더한 $\theta_1 + \theta_2$ 가 됩니다.

![θ₂ 를 link 1 기준으로 읽으면(왼쪽) 손끝은 (0.866, 1.5) 에 오고, 바닥 기준으로 잘못 읽으면(오른쪽) (1.366, 1.366) 에 온다](figures/relative-angle.svg)

위 그림의 왼쪽은 $\theta_2$ 를 맞게 읽은 경우입니다. 점선은 link 1 을 그대로 더 뻗은 방향이고 보라색 $60°$ 는 이 점선에서 잰 각도라서, link 2 는
$30° + 60° = 90°$ 방향인 똑바로 위를 가리킵니다. 손끝은 팔꿈치에서 link 2 방향으로 $L_2$ 만큼 더 간 자리이니 아래 표처럼 계산합니다.

| 단계 | 계산 | 결과 |
| --- | --- | --- |
| 팔꿈치 | $(1 \times \cos 30°,\ 1 \times \sin 30°)$ | $(0.866, 0.5)$ |
| link 2 의 방향 | $\theta_1 + \theta_2 = 30° + 60°$ | $90°$ |
| 더할 이동량 | $(1 \times \cos 90°,\ 1 \times \sin 90°)$ | $(0, 1)$ |
| 손끝 | $(0.866 + 0,\ 0.5 + 1)$ | $(0.866, 1.5)$ |

![link 길이 1, θ₁ = 30°, θ₂ = 60° 인 팔. 팔꿈치는 (0.866, 0.5) 에 있고, link 2 는 30° + 60° = 90° 방향이라 손끝은 (0.866, 1.5) 에 온다](figures/two-link-arm.svg)

표를 기호로 쓰면 아래 두 식이 되는데, link 2 가 만드는 이동량을 팔꿈치 위치에 더한다는 뜻입니다.

$$
x = L_1\cos\theta_1 + L_2\cos(\theta_1 + \theta_2), \qquad y = L_1\sin\theta_1 + L_2\sin(\theta_1 + \theta_2)
$$

> **오해** $\theta_2$ 는 바닥에서 잰 link 2 의 방향입니다.
>
> **사실** $\theta_2$ 를 바닥 기준으로 읽어 link 2 의 방향을 $60°$ 로 놓으면 손끝이 $(0.866 + 0.5,\ 0.5 + 0.866) = (1.366, 1.366)$ 으로 계산되어, 맞는 답 $(0.866, 1.5)$ 와
> 가로로 0.5, 세로로 0.134 어긋납니다. $\cos(30° + 60°)$ 를 $\cos 30° + \cos 60° = 1.366$ 으로 나눠 계산해도 틀리고, 각도를 먼저 더한 $\cos 90° = 0$ 이 맞습니다.

**확인 문제.** $L_1 = L_2 = 1$, $\theta_1 = 60°$, $\theta_2 = 30°$ 일 때 손끝은 어디일까요?

<details><summary>답 보기</summary>

1. 팔꿈치: $(\cos 60°, \sin 60°) = (0.5, 0.866)$
2. link 2 의 방향: $60° + 30° = 90°$ 라서 더할 이동량은 $(\cos 90°, \sin 90°) = (0, 1)$
3. 손끝: $(0.5 + 0,\ 0.866 + 1) = (0.5, 1.866)$

</details>

<details><summary><b>심화: 숫자를 바꾼 예와 link 가 n 개인 평면 팔</b></summary>

$\theta_2$ 만 $45°$ 로 줄여 다시 계산해 봅시다. 팔꿈치는 $\theta_1$ 만으로 정해지므로 그대로이고, link 2 가 덜 꺾여 손끝이 오른쪽으로 옮겨 갑니다.

| 단계 | 계산 | 결과 |
| --- | --- | --- |
| 팔꿈치 | $(\cos 30°, \sin 30°)$ | $(0.866, 0.5)$ |
| link 2 의 방향 | $30° + 45°$ | $75°$ |
| 더할 이동량 | $(\cos 75°, \sin 75°)$ | $(0.259, 0.966)$ |
| 손끝 | $(0.866 + 0.259,\ 0.5 + 0.966)$ | $(1.125, 1.466)$ |

joint 가 하나 늘면 쌓을 각도와 더할 이동량이 하나씩 늡니다. 길이 1 인 link 세 개를 모두 $30°$ 로 꺾으면 아래와 같습니다.

| link | 방향 | 더할 이동량 | 그 link 끝의 위치 |
| --- | --- | --- | --- |
| 1 | $30°$ | $(0.866, 0.5)$ | $(0.866, 0.5)$ |
| 2 | $30° + 30° = 60°$ | $(0.5, 0.866)$ | $(1.366, 1.366)$ |
| 3 | $60° + 30° = 90°$ | $(0, 1)$ | $(1.366, 2.366)$ |

![link 길이 1 인 관절 세 개짜리 팔, 각도 30°, 30°, 30°. link 방향은 30°, 60°, 90° 로 쌓이고 손끝은 (1.366, 2.366) 에 온다](figures/three-link.svg)

link 가 $n$ 개면 $k$ 번째 link 의 방향은 1 번부터 $k$ 번까지의 각도를 모두 더한 값이고, 그 방향으로 길이 $L_k$ 만큼 간 이동량을 모두 더하면
손끝입니다.

$$
x = \sum_{k=1}^{n} L_k \cos(\theta_1 + \cdots + \theta_k), \qquad y = \sum_{k=1}^{n} L_k \sin(\theta_1 + \cdots + \theta_k)
$$

$\sum_{k=1}^{n}$ 은 $k$ 를 1 부터 $n$ 까지 바꿔 가며 더한다는 뜻입니다. 위 표의 "방향" 열이 $\theta_1 + \cdots + \theta_k$ 이고, "더할 이동량" 열에
길이를 곱한 것이 $L_k\cos(\cdots)$ 와 $L_k\sin(\cdots)$ 입니다.

</details>

## 같은 손끝을 만드는 여러 자세와 pose

joint angle 을 정하면 손끝은 식에 따라 하나로 정해지지만, 거꾸로 서로 다른 joint angle 이 같은 손끝을 만들 수는 있습니다.

![네 가지 joint angle 과 손끝. (0°, 90°) 와 (90°, −90°) 는 서로 다른 자세인데 손끝은 둘 다 (1, 1) 이다](figures/arm-configs.svg)

| $(\theta_1, \theta_2)$ | 팔꿈치 | link 2 방향 | 손끝 |
| --- | --- | --- | --- |
| $(0°, 0°)$ | $(1, 0)$ | $0°$ | $(2, 0)$ |
| $(90°, 0°)$ | $(0, 1)$ | $90°$ | $(0, 2)$ |
| $(0°, 90°)$ | $(1, 0)$ | $90°$ | $(1, 1)$ |
| $(90°, -90°)$ | $(0, 1)$ | $0°$ | $(1, 1)$ |

셋째 자세는 팔꿈치가 오른쪽 아래 $(1, 0)$ 에 있고 넷째 자세는 왼쪽 위 $(0, 1)$ 에 있는데, 손끝은 둘 다 $(1, 1)$ 입니다. 그래서 FK 는 답이 늘
하나지만 IK 는 답이 여럿일 수 있습니다. 첫째 자세처럼 두 link 가 일직선으로 펴지면 손끝은 원점에서 $L_1 + L_2 = 2$ 만큼 떨어지는데, 이 팔은
원점에서 2 보다 먼 곳에는 어떤 joint angle 로도 닿지 않습니다.

같은 $(1, 1)$ 이라도 두 자세는 물건을 잡는 방향이 다릅니다. 평면 팔의 집게는 마지막 link 에 붙어 함께 도므로 집게가 향하는 방향은 link 2 의
방향 $\theta_1 + \theta_2$ 와 같습니다.

![손끝 위치는 둘 다 (1, 1) 이지만 (0°, 90°) 자세의 집게는 90°(위)를 향하고 (90°, −90°) 자세의 집게는 0°(오른쪽)를 향한다](figures/hand-direction.svg)

위 그림의 왼쪽 자세는 집게가 $0° + 90° = 90°$ 로 위를 향하고, 오른쪽 자세는 $90° + (-90°) = 0°$ 로 오른쪽을 향합니다. 이렇게 위치와 방향을
함께 이르는 말을 **pose** 라고 합니다. pose 는 평면에서 위치 두 숫자와 방향 하나로 숫자 3 개이고, 3 차원에서는 위치 세 숫자와 방향 세 숫자로
6 개입니다. FK 의 결과는 정확히 말하면 손끝의 pose 입니다.

**확인 문제.** $(\theta_1, \theta_2) = (45°, -45°)$ 일 때 손끝의 위치와 집게 방향은 무엇일까요?

<details><summary>답 보기</summary>

1. 팔꿈치: $(\cos 45°, \sin 45°) = (0.707, 0.707)$
2. link 2 의 방향: $45° + (-45°) = 0°$ 라서 더할 이동량은 $(1, 0)$
3. 손끝: $(0.707 + 1,\ 0.707 + 0) = (1.707, 0.707)$ 이고, 집게는 $0°$ 로 오른쪽을 향합니다

</details>

## joint transform 의 곱

앞의 식은 평면 2 관절 팔에만 맞는데, 실제 팔은 joint 가 6 ~ 7 개이고 joint 마다 자리와 축이 제각각입니다. 그래서 joint 하나를 transform
하나로 적어 차례로 곱하는 방법을 쓰고, 이렇게 하면 로봇마다 식을 새로 세울 필요가 없습니다.

먼저 link 마다 frame 을 하나씩 붙입니다. link 에 붙은 frame 은 link 와 함께 움직이고 돌아서, link 위의 점은 그 frame 에서 재면 joint angle 이
어떻게 바뀌어도 좌표가 그대로입니다.

![link 마다 붙은 frame. 손끝은 frame 2 에서 보면 언제나 (1, 0) 이고, base frame 에서 보면 (0.866, 1.5) 다](figures/link-frames.svg)

위 그림에서 빨간 화살표가 각 frame 의 $x$ 축이고, frame 1 과 frame 2 의 $x$ 축은 각자의 link 를 따라 놓입니다. 손끝은 frame 2 에서 보면
언제나 $x$ 축 방향으로 link 2 의 길이만큼 간 $(1, 0)$ 이고, FK 는 이 좌표를 base frame(frame 0)의 좌표 $(0.866, 1.5)$ 로 바꾸는 일입니다.

[Rigid Transforms](../transforms/README.md) 에서 본 homogeneous transform 으로 joint 하나를 적어 봅시다. 평면에서는 이 transform 을 $3 \times 3$ 행렬로
적습니다. $2 \times 2$ rotation matrix 오른쪽에 원점의 위치를 열로 붙이고 맨 아래에 $(0, 0, 1)$ 행을 둔 행렬이고, 점의 좌표도 끝에 1 을 붙여 씁니다.

원점은 그대로 두고 $\theta$ 만큼 돌리는 transform 을 $R(\theta)$ 라 하고, 돌리지 않고 $x$ 축 방향으로 $L$ 만큼 옮기는 transform 을 $\mathrm{Tr}(L)$ 이라
하겠습니다. 앞 frame 에서 다음 frame 으로 가려면 joint 자리까지 옮긴 뒤 joint angle 만큼 돌립니다.

| 단계 | 하는 일 | transform |
| --- | --- | --- |
| base → frame 1 | 이동 없이 $\theta_1$ 만큼 회전(joint 1 이 원점에 있음) | $T_{01} = R(\theta_1)$ |
| frame 1 → frame 2 | link 1 을 따라 $L_1$ 만큼 이동해 팔꿈치에 간 뒤 $\theta_2$ 만큼 회전 | $T_{12} = \mathrm{Tr}(L_1)\,R(\theta_2)$ |
| frame 2 → 손끝 | link 2 를 따라 $L_2$ 만큼 이동(손끝에는 joint 가 없음) | $T_{2h} = \mathrm{Tr}(L_2)$ |

$T_{01}$ 은 frame 0 에서 본 frame 1 의 pose 이고, $h$ 는 손끝(hand) frame 입니다. 옮기는 $\mathrm{Tr}$ 은 link 길이로 고정되고, 돌리는 $R$ 은 joint
angle 에 따라 바뀝니다. base 에서 본 손끝은 이 셋을 base 쪽부터 곱한 것입니다.

$$
T_{0h} = T_{01}\,T_{12}\,T_{2h} = R(\theta_1)\ \mathrm{Tr}(L_1)\ R(\theta_2)\ \mathrm{Tr}(L_2)
$$

[Rigid Transforms](../transforms/README.md) 에서 본 대로 같은 곱을 두 가지로 읽을 수 있습니다. frame 을 따라 움직일 때는 왼쪽부터 읽어
frame 이 base 에서 출발해 팔을 따라 손끝까지 움직이고, 점 하나에 곱할 때는 오른쪽 끝의 transform 부터 점에 적용합니다. 어느 쪽으로 읽어도 결과는 같습니다.

오른쪽에 $R(\theta)$ 를 곱하면 원점은 그대로이고 축만 $\theta$ 만큼 더 돌고, 오른쪽에 $\mathrm{Tr}(L)$ 을 곱하면 원점이 지금 frame 의 $x$ 축 방향으로
$L$ 만큼 갑니다.

![base frame 에서 시작해 R(30°), 1 만큼 이동, R(60°), 1 만큼 이동을 차례로 적용하면 frame 이 팔을 따라 움직여 손끝 (0.866, 1.5) 에 닿는다](figures/transform-chain.svg)

위 그림은 $\theta_1 = 30°$, $\theta_2 = 60°$, $L_1 = L_2 = 1$ 일 때 이 네 단계를 보여 줍니다. ① $R(30°)$ 로 축이 $30°$ 를 가리키고, ② $\mathrm{Tr}(1)$ 로
그 방향을 따라 1 만큼 가 팔꿈치 $(0.866, 0.5)$ 에 닿습니다. ③ $R(60°)$ 로 축이 $30° + 60° = 90°$ 를 가리키고, ④ $\mathrm{Tr}(1)$ 로 위쪽으로
1 만큼 가 손끝 $(0.866, 1.5)$ 에 닿습니다. 마지막 frame 의 $x$ 축 방향 $90°$ 가 집게 방향 $\theta_1 + \theta_2$ 와 같으므로, transform 을 곱하면
손끝의 위치와 방향이 한꺼번에 나옵니다. ③ 까지 곱한 값은 base 에서 본 link 2 의 pose 라서, link 가 물체에 부딪히는지 검사할 때 쓰는 link 하나하나의 pose 도
같은 곱에서 얻습니다.

3 차원에서는 transform 이 $4 \times 4$ 행렬이 되고 joint 마다 축이 다르지만 곱하는 방법은 같아서, joint 가 하나 늘면 곱셈도 하나 늡니다.

> **오해** joint 의 변환은 아무 순서로나 곱해도 됩니다.
>
> **사실** $R(30°)\,\mathrm{Tr}(1)$ 을 적용하면 원점이 $(0.866, 0.5)$ 에 닿고 $\mathrm{Tr}(1)\,R(30°)$ 를 적용하면 $(1, 0)$ 에 닿습니다. joint 는 base 에서 손끝 쪽으로 link
> 가 이어진 순서대로 곱해야 합니다.

**확인 문제.** $\theta_1 = 0°$, $\theta_2 = 90°$, $L_1 = L_2 = 1$ 일 때 $R(\theta_1)\,\mathrm{Tr}(1)\,R(\theta_2)\,\mathrm{Tr}(1)$ 을 왼쪽부터
적용하며 원점과 $x$ 축 방향을 적어 봅시다.

<details><summary>답 보기</summary>

| 적용한 transform | 원점 | $x$ 축 방향 |
| --- | --- | --- |
| $R(0°)$ | $(0, 0)$ | $0°$ |
| $\mathrm{Tr}(1)$ | $(1, 0)$ | $0°$ |
| $R(90°)$ | $(1, 0)$ | $90°$ |
| $\mathrm{Tr}(1)$ | $(1, 1)$ | $90°$ |

손끝은 $(1, 1)$ 이고 집게는 $90°$ 를 향하므로 앞 절의 표에서 구한 셋째 자세와 같습니다.

</details>

<details><summary><b>심화: 점에 오른쪽부터 곱하는 계산</b></summary>

같은 곱을 손끝 frame 의 원점에 오른쪽 transform 부터 곱해도 같은 답이 나옵니다. 점은 $3 \times 3$ 행렬에 곱할 수 있도록 $(0, 0, 1)$ 로 적는데,
끝의 1 은 행렬의 이동 열이 계산에 반영되게 하는 성분입니다. 식에서 점에 가장 가까운 것이 오른쪽 끝이라 그쪽부터 곱합니다.

| 차례 | 곱하는 transform | 계산 | 결과 |
| --- | --- | --- | --- |
| 시작 | | 손끝 frame 의 원점 | $(0, 0)$ |
| 1 | $\mathrm{Tr}(1)$ | 가로로 1 이동 | $(1, 0)$ |
| 2 | $R(60°)$ | $(1 \times 0.5 - 0 \times 0.866,\ 1 \times 0.866 + 0 \times 0.5)$ | $(0.5, 0.866)$ |
| 3 | $\mathrm{Tr}(1)$ | 가로로 1 이동 | $(1.5, 0.866)$ |
| 4 | $R(30°)$ | $(1.5 \times 0.866 - 0.866 \times 0.5,\ 1.5 \times 0.5 + 0.866 \times 0.866)$ | $(0.866, 1.5)$ |

마지막 줄은 가로가 $1.299 - 0.433 = 0.866$ 이고 세로가 $0.75 + 0.75 = 1.5$ 입니다. 중간 결과의 뜻은 왼쪽부터 곱할 때와 다릅니다. 1 단계의 $(1, 0)$ 은
손끝을 frame 2 에서 본 좌표이고, 3 단계의 $(1.5, 0.866)$ 은 frame 1 에서 본 좌표입니다.

앞의 흔한 오해에 나온 두 곱은 $3 \times 3$ 행렬 곱에서 원점의 위치가 담기는 셋째 열로 확인할 수 있습니다. 각 성분은 앞 행렬의 한 행과 뒤 행렬의
셋째 열을 짝지어 곱해 더합니다.

| 곱 | 성분 | 앞 행렬의 행 | 뒤 행렬의 셋째 열 | 계산 | 값 |
| --- | --- | --- | --- | --- | --- |
| $R(30°)\,\mathrm{Tr}(1)$ | 첫째 | $(0.866, -0.5, 0)$ | $(1, 0, 1)$ | $0.866 \times 1 - 0.5 \times 0 + 0 \times 1$ | $0.866$ |
| $R(30°)\,\mathrm{Tr}(1)$ | 둘째 | $(0.5, 0.866, 0)$ | $(1, 0, 1)$ | $0.5 \times 1 + 0.866 \times 0 + 0 \times 1$ | $0.5$ |
| $\mathrm{Tr}(1)\,R(30°)$ | 첫째 | $(1, 0, 1)$ | $(0, 0, 1)$ | $1 \times 0 + 0 \times 0 + 1 \times 1$ | $1$ |
| $\mathrm{Tr}(1)\,R(30°)$ | 둘째 | $(0, 1, 0)$ | $(0, 0, 1)$ | $0 \times 0 + 1 \times 0 + 0 \times 1$ | $0$ |

그래서 $R(30°)\,\mathrm{Tr}(1)$ 은 원점을 $(0.866, 0.5)$ 에 두고 $\mathrm{Tr}(1)\,R(30°)$ 는 $(1, 0)$ 에 둡니다.

</details>

## URDF

로봇마다 link 길이, joint 의 자리, 도는 축이 다르므로 이 정보를 정해진 형식의 파일 하나에 적어 둡니다. ROS 와 MoveIt(로봇 팔의 경로를 계획하는 ROS 2 software), Gazebo, Isaac Sim 이
모두 읽는 형식이 URDF(Unified Robot Description Format)이고, `<joint>` 같은 태그로 항목을 적는 XML 파일입니다.

![관절 두 개짜리 평면 팔을 적은 URDF. joint 마다 parent, child, origin, axis 가 있고 각 joint 가 transform 하나가 된다](figures/urdf-arm.svg)

위 그림은 2 관절 팔을 link 네 개와 joint 세 개로 적은 URDF 입니다. joint1 과 joint2 는 앞 절의 transform 하나씩이 되고, 세 번째 `hand_joint` 는 link 2 끝에
손끝 link 를 붙여 두는 fixed joint 입니다. joint 하나에 적는 항목은 아래와 같습니다.

| 태그·속성 | 뜻 | 2 관절 팔의 joint2 |
| --- | --- | --- |
| `type` | joint 가 움직이는 방식 | `revolute` |
| `<parent>` | joint 의 base 쪽 link | link1 |
| `<child>` | joint 의 손끝 쪽 link | link2 |
| `<origin xyz>` | parent link frame 에서 joint 자리까지 옮기는 양 | `1 0 0` |
| `<origin rpy>` | 옮긴 뒤 joint frame 을 고정으로 돌려 두는 각도 | `0 0 0` |
| `<axis>` | joint frame 에서 본 회전축 방향 | `0 0 1` |
| `<limit>` | joint 가 움직일 수 있는 범위와 속도·힘 한계 | (그림에서는 생략) |

`rpy` 는 roll·pitch·yaw 의 머리글자로 $x$ 축, $y$ 축, $z$ 축을 중심으로 돌리는 세 각도입니다. [Rigid Transforms](../transforms/README.md) 에서 본 대로
$R_z(\text{yaw})\,R_y(\text{pitch})\,R_x(\text{roll})$ 이 되어, 점에 곱할 때 오른쪽 끝의 roll 이 가장 먼저 적용됩니다.

URDF 의 joint 하나는 바뀌지 않는 `<origin>` 부분과 `<axis>` 를 중심으로 움직이는 부분으로 나뉘어, 아래 식으로 계산합니다.

$$
T_{\text{parent},\,\text{child}} = T^{\text{origin}}\ T^{\text{motion}}(q)
$$

$T^{\text{origin}}$ 은 `<origin>` 의 xyz 와 rpy 로 만든 고정 transform 이고, $T^{\text{motion}}(q)$ 는 `<axis>` 를 중심으로 $q$ 만큼 움직이는
transform 입니다. $q$ 는 joint 의 값으로, 돌아가는 joint 에서는 회전 각도이고 미끄러지는 joint 에서는 이동 거리라서 한 기호로 함께 가리킵니다.
joint2 에 넣으면 $T^{\text{origin}} = \mathrm{Tr}(1)$, $T^{\text{motion}} = R(\theta_2)$ 라서 앞의 $T_{12}$ 와 같습니다.

![joint 하나의 변환. parent link frame 에서 origin 만큼 옮긴 joint frame 을 axis 기준으로 q 만큼 돌리면 child link frame 이 된다](figures/joint-transform.svg)

위 그림의 점선이 joint frame 이고, $q = 0$ 이면 joint frame 과 child link frame 이 겹칩니다.

$q$ 의 단위는 joint 의 type 이 정합니다. 돌아가는 joint 는 radian(rad)이고 미끄러지는 joint 는 m 입니다. radian 은 반지름과 같은 길이의 호가 이루는
각도를 1 로 세는 단위로, 반 바퀴 $180°$ 가 $\pi \approx 3.1416$ rad 이라 $90°$ 는 1.5708 rad 이고 $1°$ 는 0.01745 rad 입니다. URDF 는 각도를 모두
radian 으로 적습니다.

| type | 움직임 | $T^{\text{motion}}(q)$ | $q$ 의 단위 |
| --- | --- | --- | --- |
| revolute | `lower` ~ `upper` 범위 안의 회전 | 축 회전 | rad |
| continuous | 한계 없는 회전(바퀴) | 축 회전 | rad |
| prismatic | 축 방향의 직선 이동(레일) | 축 방향 이동 | m |
| fixed | 두 link 의 고정 | 변화 없음 | 없음 |

SO-101 을 다루는 LeRobot 의 `RobotKinematics.forward_kinematics` 는 joint 값을 도 단위로 받아 `np.deg2rad` 로 radian 으로 바꾼 뒤 URDF 계산에 씁니다.

> **오해** URDF 의 `upper="1.57"` 은 1.57° 라서 joint 가 거의 움직이지 못합니다.
>
> **사실** 이 값은 radian 이라 $1.57 \times 180 \div 3.1416 \approx 90°$ 입니다.

URDF 에는 joint angle 이 없고, link 가 어떻게 이어지고 joint 가 어디에서 어느 축으로 도는지만 적혀 있습니다. 지금 joint 가 몇 rad 돌아가
있는지는 encoder 로 매 순간 읽으므로 FK 는 URDF 와 encoder 값을 합쳐야 계산할 수 있습니다. URDF 에 함께 적힌 mesh, 질량과 관성은 FK 에 쓰지 않습니다.

**확인 문제.** URDF 에서 어떤 joint 의 `<origin xyz="0 0 2" rpy="0 0 0"/>` 은 무엇을 뜻할까요? 이 값은 로봇이 움직이는 동안 바뀔까요?

<details><summary>답 보기</summary>

parent link frame 에서 $z$ 방향으로 2 m 옮긴 자리에 joint 가 있고, 고정으로 돌려 두는 각도는 없다는 뜻입니다. 로봇을 만들 때 정해진 값이라
움직이는 동안 바뀌지 않고, 바뀌는 것은 그 joint 의 $q$ 뿐입니다.

</details>

## kinematic tree 와 SO-101

지금까지의 팔은 link 가 한 줄로 이어진 chain 이었지만, 실제 로봇의 집게는 두 손가락으로 갈라지고 humanoid 는 몸통에서 팔과 다리로
갈라집니다. link 를 점으로 그리고 joint 를 parent 에서 child 로 가는 화살표로 그리면 나뭇가지 모양이 되는데, 이 구조를 **kinematic tree**
라고 합니다. 어떤 joint 의 child 도 아닌 맨 위 link 는 root 라고 부릅니다. link 의 pose 는 root 에서 그 link 까지 가는 길 위의 joint 만 곱해
구하고, 모든 link 의 pose 를 구할 때는 parent 의 pose 에 joint transform 을 곱하는 일을 가지 끝 쪽으로 되풀이합니다.

$$
T_{0,\text{child}} = T_{0,\text{parent}}\ T^{\text{origin}}\ T^{\text{motion}}(q)
$$

![SO-101 URDF 의 link·joint tree. base_link 가 root 이고 gripper_link 에서 두 갈래로 나뉜다](figures/tree.svg)

TheRobotStudio 가 공개한 저가형 로봇 팔 SO-101 의 URDF(`so101_new_calib.urdf`)에는 link 8 개와 joint 7 개(revolute 6 개, fixed 1 개)가 적혀
있습니다. 위 그림처럼 tree 는 root 인 `base_link` 에서 어깨·팔꿈치·손목의 revolute joint 다섯 개를 지나 `gripper_link` 에 닿은 뒤,
`gripper_frame_link` 와 움직이는 집게 날 `moving_jaw_so101_v1_link` 두 갈래로 나뉩니다. `gripper_frame_link` 는 실제 부품 없이 집게 끝점의
자리만 나타내는 link 입니다. 이 파일은 joint 를 집게 쪽부터 거꾸로 적어 두었기 때문에, FK 를 계산할 때는 파일에 적힌 순서를 쓰지 않고
parent·child 로 tree 를 세운 뒤 그 순서를 따라 곱합니다.

모든 joint angle 이 0 인 자세에서 SO-101 은 위팔이 위로 서고 아래팔부터 앞쪽($+x$)으로 수평하게 뻗으며, 집게 끝점 `gripper_frame_link` 는
base 에서 앞쪽 0.391 m, 위쪽 0.226 m 에 있습니다. 이 값은 URDF 의 origin 과 axis 로 FK 를 계산한 결과입니다.

SO-101 의 joint 는 `<axis>` 가 모두 `0 0 1` 인데도 joint 마다 도는 방향이 다른데, `<origin>` 의 `rpy` 가 joint frame 자체를 돌려 놓았기
때문입니다. `shoulder_pan` 의 origin 은 `rpy="3.14159 0 -3.14159"` 입니다. roll 이 $x$ 축 중심 반 바퀴라서 $z$ 축이 뒤집혀 $-z$ 를 향하고,
yaw 는 $z$ 축 둘레의 회전이라 이 방향을 바꾸지 않습니다.

그래서 joint frame 의 $z$ 축이 base 의 아래쪽($-z$)을 향하고, `shoulder_pan` 을 $+90°$ 돌리면 위에서 내려다볼 때 팔이 시계 방향으로 돌아
집게 끝점이 $(0.391, 0, 0.226)$ 에서 $(0.039, -0.353, 0.226)$ 으로 옮겨 갑니다. 회전축의 실제 방향은 `<axis>` 와 `rpy` 를 함께 봐야 알 수 있습니다.

**확인 문제.** 손목에서 두 손가락이 갈라지는 로봇에서 왼쪽 손가락 끝의 pose 를 구할 때 오른쪽 손가락 joint 의 transform 도 곱해야 할까요?

<details><summary>답 보기</summary>

곱하지 않습니다. root 에서 왼쪽 손가락 끝까지 내려가는 길에 오른쪽 손가락 joint 가 없기 때문입니다. 손목까지는 두 손가락이 같은 길을
지나므로, 손목까지의 transform 은 한 번만 계산해 두 손가락에 같이 씁니다.

</details>

## robot_state_publisher 와 tf2

ROS 2 로봇에서는 FK 를 두 프로그램이 나눠 맡습니다. node, topic, tf2 는 [ROS 2 Basics](../ros2-basics/README.md) 에서 본 것입니다.

`robot_state_publisher` 는 시작할 때 URDF 를 `robot_description` parameter(실행할 때 넣어 주는 설정값)로 읽어 tree 를 세웁니다. 이후 `/joint_states` topic 으로 joint 이름과
각도가 들어올 때마다 joint 하나하나의 $T^{\text{origin}}\,T^{\text{motion}}(q)$ 를 계산해 parent → child transform 으로 보냅니다.
base 에서 손끝까지 곱하는 일은 transform 을 모아 두는 tf2 가 맡아서, 다른 프로그램이 물어볼 때 계산합니다.

![ROS 2 에서 FK 가 계산되는 흐름. joint driver 가 /joint_states 로 각도를 보내면 robot_state_publisher 가 URDF 로 joint 마다 transform 을 계산해, 움직이는 joint 6 개는 /tf 에 보내고 fixed joint 1 개는 /tf_static 에 보낸다. tf2 는 그 transform 을 곱해 base_link 에서 본 gripper_frame_link 의 pose 를 돌려준다](figures/rsp-pipeline.svg)

`robot_state_publisher` 는 값이 바뀌지 않는 fixed joint 의 transform 을 시작할 때 한 번 `/tf_static` 에 보냅니다. 이 topic 은 마지막 메시지를
남겨 두므로, 나중에 이 topic 을 받기 시작한 node 도 그 값을 읽을 수 있습니다. 움직이는 joint 는 `/joint_states` 가 올 때마다 `/tf` 에 보내고,
초당 최대 전송 횟수는 `publish_frequency` parameter 로 정하며 기본값은 20 Hz(1 초에 20 번)입니다.

tf2 buffer 는 받은 transform 을 frame 쌍마다 시각과 함께 보관하고, 기본으로 최근 10 초 동안의 값을 남겨 둡니다. RViz 나 직접 만든 node 가
`lookupTransform("base_link", "gripper_frame_link")` 를 호출하면 tf2 가 tree 에서 두 frame 을 잇는 길을 찾아 그 위의 transform 을 곱합니다.
SO-101 이라면 revolute joint 5 개와 fixed joint 1 개의 transform 을 곱합니다.

시각을 함께 주면 tf2 가 그 시각 앞뒤의 값을 보간해 알려 주므로, 손목 카메라가 찍은 사진의 시각으로 물으면 팔이 움직이는 중에도 사진을 찍던
순간의 집게 pose 를 얻을 수 있습니다.

`/joint_states` 에 joint 하나가 빠지면 그 joint 의 transform 이 tf2 에 없어서 그 아래 link 를 묻는 lookup 이 모두 실패합니다.
실제 로봇 없이 URDF 를 확인할 때는 `joint_state_publisher` 가 각도를 대신 보내 이 빈자리를 채웁니다. `robot_state_publisher` 는 각도로
transform 을 계산하는 프로그램이고, `joint_state_publisher` 는 그 각도 값을 만들어 보내는 프로그램입니다.

MoveIt 과 LeRobot 은 tf2 를 거치지 않고 자기 안에서 FK 를 직접 계산합니다. LeRobot 은 SO-101 의 `gripper_frame_link` 의 $4 \times 4$ pose 를 구합니다.

**확인 문제.** SO-101 에서 `lookupTransform("base_link", "wrist_link")` 를 부르면 tf2 는 joint transform 을 몇 개 곱할까요? 그중 `/tf_static`
에서 온 것은 몇 개일까요?

<details><summary>답 보기</summary>

1. `base_link` 에서 `wrist_link` 까지 가는 길: `shoulder_pan` → `shoulder_lift` → `elbow_flex` → `wrist_flex`
2. 곱하는 transform 은 4 개입니다
3. 네 joint 가 모두 revolute 라서 전부 `/tf` 에서 왔고, `/tf_static` 에서 온 것은 0 개입니다

</details>

## DH parameter

URDF 는 joint 마다 origin 을 숫자 6 개(xyz 셋과 rpy 셋)로 적는데, 1955 년 Denavit 과 Hartenberg 는 frame 을 놓는 자리를 규칙으로 정해
joint 하나를 숫자 4 개로 적는 방법을 내놓았습니다. joint 의 회전축을 늘 $z$ 축으로 두고, 이웃한 두 joint 축에 모두 직각인 선을 $x$ 축으로 두는
규칙입니다. frame 의 자리를 규칙이 정하므로 6 개 중 2 개가 필요 없어지고, 남은 4 개를 **DH parameter** 라고 합니다.

![DH parameter 네 개. joint i 의 축 z(i−1) 과 다음 축 z(i) 사이의 a(두 축에 모두 직각인 선의 길이), α(두 축이 비틀린 각도), d(축을 따라 비켜난 거리), θ(joint angle)](figures/dh-params.svg)

위 그림에서 $a_i$ 는 이웃한 두 joint 축 사이의 거리이고 $\alpha_i$(alpha)는 두 축이 서로 비틀린 각도입니다. $d_i$ 는 축을 따라 비켜난 거리이고,
$\theta_i$ 는 joint angle 입니다. 앞의 셋은 로봇을 만들 때 정해지고 $\theta_i$ 만 움직입니다.

joint 하나의 transform 은 $z$ 축으로 $\theta$ 만큼 돌고 $d$ 만큼 올라간 뒤 $x$ 축으로 $a$ 만큼 가서 $\alpha$ 만큼 기울이는 네 동작입니다.
2 관절 평면 팔($L_1 = L_2 = 1$)은 두 축이 모두 종이를 뚫고 나오는 방향이라 서로 평행하므로 $\alpha = 0$ 이고, 모든 frame 이 종이 위에 있어 $d = 0$ 입니다.
$a$ 는 link 길이입니다. 마지막 joint 뒤에는 다음 축이 없으므로 손끝에 frame 을 둡니다. 두 joint 모두 $(a, d, \alpha) = (1, 0, 0)$ 입니다.

$d = 0$, $\alpha = 0$ 이면 네 동작 가운데 $R(\theta)$ 와 $\mathrm{Tr}(a)$ 만 남아 앞 절의 곱 $R(\theta_1)\,\mathrm{Tr}(1)\,R(\theta_2)\,\mathrm{Tr}(1)$ 과 같아집니다.
Universal Robots 가 공개한 UR5e 의 DH parameter 는 아래와 같습니다.

| joint | $a$ (m) | $d$ (m) | $\alpha$ (rad) |
| --- | --- | --- | --- |
| 1 | 0 | 0.1625 | $\pi/2$ |
| 2 | −0.425 | 0 | 0 |
| 3 | −0.3922 | 0 | 0 |
| 4 | 0 | 0.1333 | $\pi/2$ |
| 5 | 0 | 0.0997 | $-\pi/2$ |
| 6 | 0 | 0.0996 | 0 |

$d_1 = 0.1625$ m 는 base 에서 어깨 축까지의 높이이고, $a_2 = -0.425$ m 와 $a_3 = -0.3922$ m 는 위팔과 아래팔의 길이입니다.
$\alpha_1 = \pi/2$ 는 base 의 수직축과 어깨 축이 직각이라는 뜻입니다. $a$ 가 음수인 것은 $x$ 축의 방향을 규칙이 정하기 때문이고,
UR5e 는 모든 각도가 0 일 때 팔이 $-x$ 쪽으로 뻗어서 두 길이가 음수로 적힙니다.

모든 각도를 0 으로 두고 이 표로 계산하면 flange(공구를 다는 마지막 면)는 $(-0.817, -0.233, 0.063)$ m 에 옵니다. 이 점은 base 의 수직축에서 수평으로
$\sqrt{0.817^2 + 0.233^2} \approx 0.850$ m 떨어져 있어 datasheet 의 reach 850 mm 와 맞습니다.

DH 에는 UR 이 쓰는 원래 규약과 Franka 가 FR3 의 표에 쓰는 Craig 규약(modified DH)이 있습니다. 원래 규약은 $z$ 축 쪽 동작($\theta$, $d$)을 먼저 하고
Craig 규약은 $x$ 축 쪽 동작($\alpha$, $a$)을 먼저 하므로, 한 규약의 표를 다른 규약의 식에 넣으면 다른 팔이 계산됩니다.

DH 는 숫자가 적어 손으로 계산하기 편하고, UR 과 Franka 같은 제조사는 지금도 문서에 이 표를 싣습니다. 대신 frame 을 규칙이 정한 자리에만
놓을 수 있어서 설계 도면의 좌표를 그대로 옮기기 어렵습니다.

또 두 축이 평행하면 두 축에 모두 직각인 선이 축 방향의 어느 자리에서든 그어져 하나로 정해지지 않고, 평행에 가까우면 작은 오차에도 그 선의
자리가 크게 바뀝니다. URDF 는 숫자 2 개를 더 쓰는 대신 frame 을 원하는 자리에 놓을 수 있습니다.

**확인 문제.** link 길이가 $L_1 = 0.4$, $L_2 = 0.25$ 인 2 관절 평면 팔을 원래 DH 규약으로 적으면 두 joint 의 $(a, d, \alpha)$ 는 무엇일까요?

<details><summary>답 보기</summary>

1. 두 joint 축이 모두 종이를 뚫고 나오는 방향이라 서로 평행하므로 비틀린 각도 $\alpha$ 는 0 입니다
2. 모든 frame 이 종이 위에 있어 축을 따라 비켜난 거리 $d$ 도 0 입니다
3. $a$ 는 이웃한 축 사이의 거리인 link 길이라서, joint 1 은 0.4 이고 joint 2 는 손끝까지의 0.25 입니다

그래서 $(a, d, \alpha)$ 는 joint 1 이 $(0.4, 0, 0)$ 이고 joint 2 가 $(0.25, 0, 0)$ 입니다. 이 값이면 joint 하나가 $R(\theta_i)\,\mathrm{Tr}(a_i)$ 가 되어
$R(\theta_1)\,\mathrm{Tr}(0.4)\,R(\theta_2)\,\mathrm{Tr}(0.25)$ 와 같습니다.

</details>

<details><summary><b>심화: DH 의 joint transform</b></summary>

원래 규약에서는 $z$ 축으로 $\theta$ 돌리고 $d$ 옮긴 뒤 $x$ 축으로 $a$ 옮기고 $\alpha$ 돌리는 네 동작을 차례로 곱해 joint $i$ 의
transform 을 만듭니다.

$$
T_{i-1,\,i} = R_z(\theta_i)\ \mathrm{Tr}_z(d_i)\ \mathrm{Tr}_x(a_i)\ R_x(\alpha_i)
$$

$R_z$·$R_x$ 는 $z$ 축·$x$ 축을 중심으로 돌리는 transform 이고, $\mathrm{Tr}_z$·$\mathrm{Tr}_x$ 는 그 축을 따라 옮기는 transform 입니다.
Craig 규약은 $x$ 축 쪽 두 동작을 먼저 합니다.

$$
T_{i-1,\,i} = R_x(\alpha_{i-1})\ \mathrm{Tr}_x(a_{i-1})\ R_z(\theta_i)\ \mathrm{Tr}_z(d_i)
$$

Craig 규약 표는 한 줄에 $a_{i-1}$, $\alpha_{i-1}$ 을 $d_i$, $\theta_i$ 와 함께 적어서, 같은 팔이라도 표의 줄이 한 칸씩 밀려 보입니다.
Franka 표의 joint 4 줄에 있는 $a = 0.0825$ 는 식의 $a_3$ 이고, joint 3 축과 joint 4 축 사이의 거리입니다.
datasheet 의 DH 표를 쓸 때는 어느 규약인지부터 확인합니다.

FR3 표의 $d$ 는 joint 1 줄이 0.333, joint 3 줄이 0.316, joint 5 줄이 0.384 m 이고, flange 줄이 0.107 m 입니다. $a$ 는 joint 4 줄이 0.0825,
joint 5 줄이 −0.0825, joint 7 줄이 0.088 m 이고, $\alpha$ 는 joint 1 줄과 flange 줄이 0 이고 joint 2 ~ 7 줄이 $\pm\pi/2$ 입니다.
이 표를 Craig 규약 식에 넣어 계산하면 모든 각도가 0 일 때 팔이 위로 곧게 서고 flange 가 $(0.088, 0, 0.926)$ m 에 옵니다.
libfranka 예제가 시작 자세로 쓰는 $(0, -\pi/4, 0, -3\pi/4, 0, \pi/2, \pi/4)$ 에서는 flange 가 $(0.307, 0, 0.590)$ m 에 오고,
flange 의 $z$ 축이 아래를 향합니다.

</details>

## product of exponentials

1984 년 Brockett 이 내놓은 product of exponentials(PoE)는 link 마다 frame 을 붙이지 않습니다. 대신 모든 joint angle 이 0 인 자세(zero
configuration)에서 각 joint 의 회전축이 base frame 의 어디에 있는지를 한 번만 적고, zero configuration 의 손끝 pose 에서 출발해 손끝 쪽
joint 부터 그 축을 중심으로 joint angle 만큼 차례로 돌립니다.

2 관절 팔의 zero configuration 은 오른쪽으로 쭉 뻗은 자세입니다. 이 자세에서 joint 1 축은 $(0, 0)$ 을 지나고 joint 2 축은 $(1, 0)$ 을 지나며,
손끝은 $(2, 0)$ 에 있습니다.
$\theta_1 = 30°$, $\theta_2 = 60°$ 이면 손끝 $(2, 0)$ 을 먼저 $(1, 0)$ 중심으로 $60°$ 돌리고, 그 결과를 $(0, 0)$ 중심으로 $30°$ 돌려
$(0.866, 1.5)$ 를 얻습니다.

손끝 쪽 joint 부터 돌리는 이유는 다음과 같습니다. joint 2 를 돌릴 때는 joint 1 이 아직 $0°$ 라서 joint 2 의 축이 적어 둔 $(1, 0)$ 에 그대로 있고,
그다음 joint 1 을 돌리면 joint 2 로 꺾인 팔 전체가 $(0, 0)$ 둘레를 함께 돕니다. 그래서 축마다 zero configuration 의 자리 하나만 적으면 됩니다.

Modern Robotics 교과서는 FK 를 이 방법으로 설명하면서, link 마다 frame 을 정할 필요 없이 base frame 과 손끝 frame 만 있으면 되는 것을 장점으로 꼽습니다.

**확인 문제.** PoE 로 2 관절 팔에서 $\theta_1 = 90°$, $\theta_2 = 0°$ 일 때 손끝을 구해 봅시다.

<details><summary>답 보기</summary>

1. 시작: zero configuration 의 손끝 $(2, 0)$
2. $(1, 0)$ 을 중심으로 $0°$ 돌리면 그대로 $(2, 0)$
3. $(0, 0)$ 을 중심으로 $90°$ 돌리면 $(2 \times 0 - 0 \times 1,\ 2 \times 1 + 0 \times 0) = (0, 2)$

앞 절의 표에서 구한 $(\theta_1, \theta_2) = (90°, 0°)$ 의 손끝 $(0, 2)$ 와 같습니다.

</details>

<details><summary><b>심화: PoE 식</b></summary>

zero configuration 에서 손끝의 pose 를 $M$ 이라 하고, joint $i$ 의 회전축의 자리와 방향을 base frame 에서 적은 것을 $\mathcal S_i$ 라고 하면
FK 는 아래와 같습니다. Modern Robotics 는 이 $\mathcal S_i$ 를 screw axis 라고 부릅니다.

$$
T_{0h}(\theta) = e^{[\mathcal S_1]\theta_1}\ e^{[\mathcal S_2]\theta_2} \cdots e^{[\mathcal S_n]\theta_n}\ M
$$

2 관절 팔에 $\theta_1 = 30°$, $\theta_2 = 60°$ 를 넣으면 손끝 쪽 joint 부터 이렇게 돌립니다.

| 차례 | 하는 일 | 손끝 위치 |
| --- | --- | --- |
| 시작 | zero configuration 의 손끝 | $(2, 0)$ |
| 1 | $(1, 0)$ 중심으로 $60°$ 회전 | $(1 + \cos 60°,\ \sin 60°) = (1.5, 0.866)$ |
| 2 | $(0, 0)$ 중심으로 $30°$ 회전 | $(1.5 \times 0.866 - 0.866 \times 0.5,\ 1.5 \times 0.5 + 0.866 \times 0.866) = (0.866, 1.5)$ |

$e^{[\mathcal S_i]\theta_i}$ 는 축 $\mathcal S_i$ 를 중심으로 $\theta_i$ 만큼 돌리는(prismatic joint 라면 축을 따라 옮기는) transform 을 적는 기호이고,
계산하는 방법은 Modern Robotics 3장(exponential coordinates)에 있고 FK 에 쓰는 식은 4장에 있습니다. 위 표처럼 오른쪽 끝 $M$ 에 가까운 손끝 쪽 joint 부터 적용합니다.

2 관절 팔에서 $M$ 은 위치 $(2, 0)$ 에 방향 $0°$ 이고, $\mathcal S_1$ 은 $(0, 0)$ 을 지나는 $z$ 축이며 $\mathcal S_2$ 는
$(1, 0)$ 을 지나는 $z$ 축입니다.

</details>

## 계산과 실물의 차이

FK 계산이 정확해도 실제 손끝은 계산한 자리에서 조금 어긋납니다. FK 는 URDF 의 숫자와 encoder 로 읽은 joint angle 이 정확하다고 보고
계산하지만, 실물은 그 숫자와 조금씩 다릅니다.

- encoder 의 0 점이 실제 joint 의 0 점과 다르면 joint angle 이 늘 그만큼 틀리고, 이 기준을 실물에 맞추는 작업이 calibration 입니다
- link 길이와 joint 자리가 제작할 때 생기는 허용 오차(공차)만큼 URDF 값과 다릅니다
- 기어의 틈(backlash) 때문에 motor 가 멈춰도 link 가 틈만큼 흔들립니다
- 무거운 물건을 들면 link 와 기어가 조금 휘지만 FK 는 휘지 않는다고 가정합니다

반지름 $r$ 인 원에서 $\theta$ rad 만큼 돈 호의 길이는 $r \times \theta$ 입니다. radian 이 반지름과 같은 길이의 호를 1 로 세는 단위라서 그렇습니다.
그래서 joint 에서 손끝까지 거리가 $r$ 이고 joint angle 이 $\varepsilon$ rad 틀리면, 손끝은 약 $r \times \varepsilon$ 만큼 옮겨 갑니다.

![길이 2 인 팔에서 base joint 각도가 5° 어긋나면 손끝은 약 2 × 0.0873 ≈ 0.175 만큼 어긋난다](figures/angle-error.svg)

위 그림은 길이 2 로 편 팔의 joint 1 이 $20°$ 대신 $25°$ 로 돈 경우입니다. $5° = 5 \times 0.01745 \approx 0.0873$ rad 이라 손끝은 약
$2 \times 0.0873 \approx 0.175$ 만큼 어긋납니다. SO-101 의 URDF 로 계산하면, 모든 joint angle 이 0 인 자세에서 joint 하나만 $1°$
틀리게 넣었을 때 집게 끝점은 아래 표만큼 옮겨 갑니다.

| joint | 집게 끝점의 이동 |
| --- | --- |
| `shoulder_pan` | 6.15 mm |
| `shoulder_lift` | 5.94 mm |
| `elbow_flex` | 5.13 mm |
| `wrist_flex` | 2.78 mm |
| `wrist_roll` | 0.14 mm |

`shoulder_pan` 은 축에서 집게 끝점까지의 수평 거리가 0.353 m 라서 오차가 $0.353 \times 0.01745 \approx 0.00615$ m 가 되는데, 이처럼 base 에
가까운 joint 일수록 손끝까지 멀어서 오차가 큽니다. `wrist_roll` 은 회전축이 집게 끝점을 거의 지나가서, $1°$ 틀려도 집게 끝점이 0.14 mm 만
움직입니다. 같은 계산을 UR5e 의 DH 표로 하면, 모든 각도가 0 인 자세에서 base joint 가 $1°$ 틀릴 때 flange 는 $0.850 \times 0.01745 \approx 0.0148$ m,
약 15 mm 어긋납니다.

repeatability 는 같은 joint angle 을 다시 주었을 때 같은 자리로 돌아오는 정도이고, accuracy 는 계산한 자리와 실제 자리가 맞는 정도입니다.
UR5e datasheet 의 pose repeatability 는 ±0.03 mm 로 아주 작지만, accuracy 는 URDF 의 숫자가 실물과 얼마나 맞는지에 달려 있습니다.

그래서 UR 의 ROS 2 driver 문서는 공장에서 로봇마다 잰 kinematics calibration 값을 URDF 에 반영하라고 권하면서, 반영하지 않으면 손끝 위치가
cm 단위로 어긋날 수 있다고 적습니다.

**확인 문제.** 손끝이 base joint 축에서 0.5 m 떨어진 팔에서 base joint 각도가 $2°$ 틀리면 손끝은 대략 몇 mm 어긋날까요?

<details><summary>답 보기</summary>

1. 각도를 radian 으로: $2° = 2 \times 0.01745 = 0.0349$ rad
2. 호의 길이: $0.5 \times 0.0349 \approx 0.0175$ m
3. 답: 약 17 mm

</details>

## 핵심 질문

답을 열기 전에 자기 말로 먼저 말해 봅니다.

2 관절 평면 팔의 손끝은 어떻게 계산하고, $\theta_2$ 를 바닥 기준으로 읽으면 왜 틀릴까요?

<details><summary>답 보기</summary>

joint 2 의 motor 는 link 1 끝에 실려 있어서 $\theta_2$ 는 link 1 이 뻗은 방향에서 잰 상대 각도입니다. 상대 각도는 joint 를 지날 때마다 쌓이므로
link 2 의 방향은 $\theta_1 + \theta_2$ 이고, $L_1 = L_2 = 1$, $(\theta_1, \theta_2) = (30°, 60°)$ 인 팔의 손끝은 팔꿈치 $(0.866, 0.5)$ 에 link 2 가 더하는
$(0, 1)$ 을 더한 $(0.866, 1.5)$ 이고 집게는 $90°$ 를 향합니다. $\theta_2$ 를 바닥 기준 $60°$ 로 읽으면 $(1.366, 1.366)$ 으로 틀립니다.

</details>

joint 마다 transform 을 곱해 손끝 pose 를 구하는 방법은 URDF 의 어느 항목과 이어질까요?

<details><summary>답 보기</summary>

joint 하나는 `<origin>` 의 xyz·rpy 로 만든 고정 transform $T^{\text{origin}}$ 에 `<axis>` 를 중심으로 $q$ 만큼 움직이는 $T^{\text{motion}}(q)$ 를 곱한 것입니다.
root 에서 손끝까지 kinematic tree 의 길을 따라 이 transform 을 곱하면 손끝 pose 가 나옵니다. 곱하는 순서는 base 에서 손끝 쪽으로 link 가
이어진 순서이고, 바꾸면 다른 자리에 닿습니다.

</details>

ROS 2 에서 `robot_state_publisher` 와 tf2 는 FK 를 어떻게 나눠 맡을까요?

<details><summary>답 보기</summary>

`robot_state_publisher` 는 URDF 로 tree 를 세워 두고, `/joint_states` 로 각도가 올 때마다 joint 하나하나의 transform 을 계산해 `/tf` 에 보냅니다(fixed
joint 는 한 번 `/tf_static` 에 보냅니다). base 에서 손끝까지 곱하는 일은 tf2 가 맡아서, `lookupTransform` 으로 물으면 tree 의 길 위의 transform 을 곱해 알려 줍니다.

</details>

DH parameter 와 product of exponentials 는 URDF 와 무엇이 다르고, 계산한 손끝은 왜 실물과 어긋날까요?

<details><summary>답 보기</summary>

URDF 는 joint 마다 origin 을 숫자 6 개로 적어 frame 을 원하는 자리에 놓습니다. DH 는 frame 을 놓는 자리를 규칙으로 정해 joint 하나를 숫자 4 개로 적고,
PoE 는 link 마다 frame 을 붙이지 않고 zero configuration 에서 각 joint 축의 자리를 한 번만 적습니다. 실물의 손끝이 어긋나는 것은 encoder 의 0 점,
link 치수의 제작 공차, 기어의 틈, 휘어짐 때문입니다. 각도 오차는 joint 에서 손끝까지의 거리에 비례해 커져서, SO-101 에서 base joint 가 $1°$ 틀리면
집게 끝은 약 6 mm 어긋납니다.

</details>

물건을 집을 때 정작 필요한 것은 집게 끝을 컵 위 5 cm 에 두는 joint angle 을 구하는 반대 방향의 계산입니다. 이 계산은 답이 여럿이거나 아예 없을
수 있는데, FK 와 그 미분을 되풀이해 답을 찾아가는 방법은 [Inverse Kinematics](../inverse-kinematics/README.md) 에서 다룹니다. 손목에
단 카메라가 본 물체를 base 좌표로 옮기려면 FK 로 구한 집게 pose 에 집게와 카메라 사이의 transform 을 곱해야 하는데, 그 transform 을 구하는
방법은 [Hand-Eye Calibration](../hand-eye-calibration/README.md) 에서 다룹니다.

## 참고 자료

- ROS wiki 의 URDF XML 명세 [`<joint>`](http://wiki.ros.org/urdf/XML/joint) · [`<link>`](http://wiki.ros.org/urdf/XML/link) — `origin`·`axis`·`rpy`·`limit`
  의 정확한 정의
- ROS 2 tutorial, [Building a visual robot model from scratch](https://docs.ros.org/en/rolling/Tutorials/Intermediate/URDF/Building-a-Visual-Robot-Model-with-URDF-from-Scratch.html)
  — link 와 joint 를 하나씩 붙여 가며 URDF 를 쓰는 예제
- [ros/robot_state_publisher README](https://github.com/ros/robot_state_publisher) — `/tf` 와 `/tf_static` 의 구분, `publish_frequency` 같은
  parameter 의 기본값
- MoveIt 2, [Robot Model and Robot State](https://moveit.picknik.ai/main/doc/examples/robot_model_and_robot_state/robot_model_and_robot_state_tutorial.html)
  — MoveIt 안에서 FK 를 계산하는 방법
- [TheRobotStudio/SO-ARM100](https://github.com/TheRobotStudio/SO-ARM100/tree/main/Simulation/SO101) — SO-101 의 URDF 원본
- Universal Robots, [DH parameters for calculations of kinematics and dynamics](https://www.universal-robots.com/articles/ur/application-installation/dh-parameters-for-calculations-of-kinematics-and-dynamics/)
  — UR 모델별 DH 표
- Franka Robotics, [Robot specifications](https://frankarobotics.github.io/docs/robot_specifications.html) — FR3 의 Craig 규약 DH 표
- [ur_calibration README](https://github.com/UniversalRobots/Universal_Robots_ROS2_Driver/tree/main/ur_calibration) — 공장 calibration 을 URDF 에 반영하는 방법
- Lynch & Park, [Modern Robotics](https://hades.mech.northwestern.edu/index.php/Modern_Robotics) 4장 — product of exponentials 로 적는 FK 와,
  손으로 따라 하는 예인 강의 영상 [Chapter 4: Forward Kinematics Example](https://www.youtube.com/watch?v=cKHsil0V6Qk)
