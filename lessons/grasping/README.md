---
id: grasping
title: Grasp Planning
branch: grasping
requires: [hand-eye-calibration, cnn]
hours: 2
summary: 물체의 어디를 어느 방향으로 얼마나 벌려 쥘지 정하는 계산으로, grasp 표현, gripper 종류, friction cone 과 antipodal grasp, force closure, grip force, Ferrari-Canny 품질, Dex-Net·GraspNet-1Billion·Contact-GraspNet·AnyGrasp, 실행까지의 pipeline 과 실패 원인을 다룹니다.
papers:
  - title: "Planning Optimal Grasps"
    authors: Carlo Ferrari, John Canny
    year: 1992
    url: https://doi.org/10.1109/ROBOT.1992.219918
  - title: "Dex-Net 2.0: Deep Learning to Plan Robust Grasps with Synthetic Point Clouds and Analytic Grasp Metrics"
    authors: Jeffrey Mahler, Jacky Liang, Sherdil Niyaz, Michael Laskey, Richard Doan, Xinyu Liu, Juan Aparicio Ojea, Ken Goldberg
    year: 2017
    url: https://arxiv.org/abs/1703.09312
  - title: "Dex-Net 3.0: Computing Robust Robot Vacuum Suction Grasp Targets in Point Clouds using a New Analytic Model and Deep Learning"
    authors: Jeffrey Mahler, Matthew Matl, Xinyu Liu, Albert Li, David Gealy, Ken Goldberg
    year: 2018
    url: https://arxiv.org/abs/1709.06670
  - title: "GraspNet-1Billion: A Large-Scale Benchmark for General Object Grasping"
    authors: Hao-Shu Fang, Chenxi Wang, Minghao Gou, Cewu Lu
    year: 2020
    url: https://openaccess.thecvf.com/content_CVPR_2020/html/Fang_GraspNet-1Billion_A_Large-Scale_Benchmark_for_General_Object_Grasping_CVPR_2020_paper.html
  - title: "Contact-GraspNet: Efficient 6-DoF Grasp Generation in Cluttered Scenes"
    authors: Martin Sundermeyer, Arsalan Mousavian, Rudolph Triebel, Dieter Fox
    year: 2021
    url: https://arxiv.org/abs/2103.14127
  - title: "AnyGrasp: Robust and Efficient Grasp Perception in Spatial and Temporal Domains"
    authors: Hao-Shu Fang, Chenxi Wang, Hongjie Fang, Minghao Gou, Jirong Liu, Hengxu Yan, Wenhai Liu, Yichen Xie, Cewu Lu
    year: 2023
    url: https://arxiv.org/abs/2212.08333
---

# Grasp Planning

```animation
grasping-intro
```

한 변 5 cm 상자는 위에서 내려가 마주 보는 두 면을 쥐면 집히지만, 같은 규칙으로 둥근 과일이나 옆으로 누운 컵을 쥐면 손가락이 닫히는 순간 물체가 옆으로 밀려 빠져나가거나, 들어 올리는 동안 손가락 사이에서 회전하며 떨어집니다. 처음 보는 물체를 앞에 두고 손가락을 어디에 어느 방향으로 대야 미끄러지지 않을지, 쥐어 보기 전에 계산으로 알 수 있을까요?

이 계산을 **grasp planning** 이라고 합니다. 처음에는 접촉점의 마찰로 grasp 가 버틸 수 있는지를 식으로 따졌는데, 지금은 그 계산으로 만든 대량의 데이터로 network 를 학습해 depth image 한 장에서 바로 grasp 를 고릅니다. UC Berkeley 의 Dex-Net 2.0 은 합성 데이터 670 만 개로 학습한 network 로 0.8 초 만에 grasp 를 골라, 쥐기 까다로운 모양의 물체 8 개에서 93% 를 집었습니다(2017).

## grasp 표현

[Classical Pick & Place](../classical-pick/README.md) 에서 본 grasp pose 는 손끝 위치와 gripper 방향이었습니다. grasp planning 에서는 손가락을 얼마나 벌릴지까지 함께 정하는데, 두 손가락짜리 parallel-jaw gripper 의 grasp 는 아래 네 가지로 적습니다.

- grasp 중심 $t$: 두 손가락 끝 사이의 가운데 위치
- approach vector $a$: 손이 물체로 다가가는 방향
- closing vector $b$: 두 손가락이 닫히는 방향으로, $a$ 와 직각입니다. baseline vector 라고도 부릅니다
- 폭 $w$: 손가락 사이를 벌린 거리

![grasp 표현. 왼쪽은 두 손가락 끝 사이의 중심 t, 다가가는 방향 a, 닫히는 방향 b, 손가락 사이 폭 w 로 정하는 grasp 다. 오른쪽은 위치 3 개, 방향 3 개, 폭 1 개로 숫자 7 개가 되는 것과, 위에서 찍은 depth image 위의 pixel (u, v), 각도 φ, gripper depth z 숫자 4 개로 정하는 planar grasp 다](figures/grasp-repr.svg)

$a$ 와 $b$ 를 정하면 둘에 모두 직각인 셋째 축도 따라 나오므로 gripper 의 rotation 이 하나로 정해집니다. rotation 은 [Transforms](../transforms/README.md) 에서 본 것처럼 숫자 3 개로 적을 수 있어서, grasp 하나는 위치 3 개, 방향 3 개, 폭 1 개를 합친 숫자 7 개입니다. 독립적으로 정하는 숫자의 개수를 DoF(degree of freedom, 자유도)라고 하는데, 위치와 방향이 6-DoF 라서 이 표현을 6-DoF grasp 라고 부릅니다.

GraspNet-1Billion 은 이를 $G = [R \; t \; w]$ 로 적습니다. 여기서 $R$ 은 $a$, $b$, 그리고 둘에 직각인 축을 열로 늘어놓은 3×3 rotation 행렬이라, 숫자 3 개와 같은 정보를 행렬로 펼쳐 쓴 것입니다. AnyGrasp 는 폭까지 세어 7-DoF grasp 라고 부릅니다.

classical-pick 의 첫째 cube 를 쥔 top-down grasp 를 이 표현으로 옮기면 아래와 같습니다.

| 숫자 | 값 | 뜻 |
| --- | --- | --- |
| $t$ | $(0.20, 0, 0.025)$ m | cube 가운데 |
| $a$ | $(0, 0, -1)$ | 수직 아래로 다가감 |
| $b$ | $(\cos 10°, \sin 10°, 0)$ | 수평면에서 cube 의 yaw 10° 방향으로 닫음 |
| $w$ | 7 cm 로 벌렸다가 5 cm 에서 멈춤 | cube 폭 5 cm |

카메라가 위에서 내려다보고 물체가 책상 위에 있으면 $a$ 를 늘 수직 아래로 고정할 수 있어서 숫자가 줄어듭니다. Dex-Net 2.0 은 depth image 위의 pixel $(u, v)$, image 평면에서의 각도 $\varphi$, 카메라에서 gripper 까지의 depth $z$ 숫자 4 개로 grasp 를 적었습니다. 이런 grasp 를 planar grasp 라고 하는데, 숫자가 적어 학습이 쉬운 대신 선반 안의 책이나 통 벽에 기댄 물체처럼 옆에서 쥐어야 하는 물체는 표현하지 못해서 GraspNet-1Billion 논문은 6-DoF grasp 를 다룹니다.

**확인 문제.** planar grasp 는 숫자 4 개만 정합니다. 6-DoF grasp 와 폭을 합친 숫자 7 개 가운데 정하지 않는 숫자 3 개는 무엇일까요?

<details><summary>답 보기</summary>

pixel $(u, v)$ 와 depth $z$ 가 위치 3 개를 정하고, 각도 $\varphi$ 가 수직축을 도는 rotation 1 개를 정합니다. 남는 3 개는 수직 아래로 고정해 따로 정하지 않는 $a$ 의 기울기 2 개와 폭 $w$ 입니다.

</details>

## gripper 종류

Dex-Net 3.0 논문은 접촉 한 곳만으로 물체를 들 수 있는 vacuum 방식이 산업 현장에서 널리 쓰이고, parallel-jaw gripper 나 multi-finger hand 보다 먼저 고르는 경우가 많다고 적었습니다.

![세 가지 end-effector. parallel-jaw gripper 는 접촉 두 곳을 양쪽에서 눌러 마찰로 버티고, suction gripper 는 한 면을 밀폐해 압력 차이로 당기며, multi-finger hand 는 여러 손가락의 관절로 물체를 감싸 쥔다. 그림의 손은 Allegro Hand V3 처럼 손가락 넷에 관절이 넷씩 달렸다](figures/end-effectors.svg)

| | parallel-jaw gripper | suction gripper | multi-finger hand |
| --- | --- | --- | --- |
| 붙잡는 방식 | 접촉 두 곳을 양쪽에서 눌러 마찰로 버팀 | 한 면을 밀폐하고 압력 차이로 당김 | 여러 손가락으로 감싸거나 손끝으로 쥠 |
| 잘 집는 물체 | 손가락 폭 안에 마주 보는 두 면이 있는 물체 | 평평하고 공기가 새지 않는 면 | 모양이 복잡한 물체, 손 안에서 돌려야 하는 작업 |
| 못 집는 물체 | 손가락보다 넓거나 책상에 납작하게 붙은 물체 | 구멍이 났거나 거칠고 울퉁불퉁한 면 | 계획과 제어가 어려워 아직 연구 단계가 많음 |
| 예 | Robotiq 2F-85: 폭 85 mm, 손가락이 누르는 힘(grip force) 20 ~ 235 N | Dex-Net 3.0: 지름 15 mm 실리콘 컵, vacuum generator 의 payload 약 0.9 kg | Allegro Hand V3(MuJoCo 용 로봇 모델 모음인 MuJoCo Menagerie 의 모델): 손가락 4 개 × 관절 4 개 = 16 관절 |

suction gripper 가 당기는 힘은 컵 안팎의 압력 차이 $\Delta P$ 에 컵 입구의 넓이 $A$ 를 곱한 값입니다. 압력은 1 m² 를 누르는 힘으로 재고, 1 Pa 은 1 m² 에 1 N 이 누르는 압력이며 1 kPa 은 1,000 Pa 입니다. 대기압은 약 101 kPa 이라서, 컵 안의 공기를 빼 대기압보다 60 kPa 낮추면 바깥 공기가 컵을 60 kPa 로 누릅니다.

지름 30 mm 컵이면 $A = \pi \times 0.015^2 = 7.07 \times 10^{-4}$ m² 이므로 $60{,}000 \times 7.07 \times 10^{-4} = 42.4$ N 으로 당깁니다.

컵 테두리가 면에 빈틈없이 붙어 공기가 새지 않는 상태를 seal 이라고 합니다. seal 이 깨지면 압력 차이가 사라져 힘도 사라집니다. 그래서 Dex-Net 3.0 은 물체를 단단하고 공기가 통하지 않는(non-porous) 재질로 가정하고, seal 이 생기는지부터 계산합니다.

컵을 어느 면에 대느냐에 따라 필요한 힘이 달라집니다. 필요한 힘은 필요한 최소 힘에 안전율(safety factor) $S$ 를 곱한 값이고, suction 컵을 만드는 회사 Schmalz 는 매끈하고 치밀한 물체에는 $S$ 를 최소 1.5 로, 거칠거나 기름 묻은 물체에는 2 이상으로 권합니다.

Schmalz 의 계산 안내에 따르면 컵을 물체 윗면에 얹어 위로 들어 올릴 때는 컵이 중력과 가속을 정면으로 버티므로 필요한 힘이 $m(g + a) \times S$ 입니다. 컵을 옆면에 대고 물체를 세로로 들 때는 컵이 면을 당기는 힘이 만드는 마찰로 물체를 받쳐야 해서 $\frac{m}{\mu}(g + a) \times S$ 가 필요합니다. 여기서 $m$ 은 질량, $g$ 는 중력 가속도, $a$ 는 들어 올리는 가속도, $\mu$ 는 마찰 계수입니다.

1 kg 물체를 5 m/s² 로 들어 올리는 예로 계산해 봅시다. 윗면에 대면 $1 \times 14.81 \times 1.5 = 22.2$ N 이라 앞의 42.4 N 컵으로 충분합니다. 옆면에 대고 $\mu = 0.5$, $S = 2$ 로 두면 $\frac{1}{0.5} \times 14.81 \times 2 = 59.2$ N 이 필요해 같은 컵으로는 들 수 없습니다.

**확인 문제.** 지름 20 mm 컵에 압력 차이 50 kPa 를 만들면 당기는 힘은 몇 N 일까요? 윗면에 대고 1 kg 물체를 천천히($a = 0$) 들 때 안전율 1.5 를 지킬 수 있을까요?

<details><summary>답 보기</summary>

넓이는 $\pi \times 0.01^2 = 3.14 \times 10^{-4}$ m² 이고 힘은 $50{,}000 \times 3.14 \times 10^{-4} = 15.7$ N 입니다. 필요한 힘은 $m(g + a) \times S = 1 \times 9.81 \times 1.5 = 14.7$ N 이라 15.7 N 으로 겨우 지킵니다.

</details>

## friction cone

[MuJoCo Simulation](../mujoco-sim/README.md) 에서 본 Coulomb friction 은 마찰 힘이 normal force 의 $\mu$ 배를 넘지 못한다는 규칙이었습니다. 손가락이 물체를 누르는 힘을 표면에 수직인 normal 성분 $N$ 과 표면을 따라가는 성분 $T$ 로 나누면, 미끄러지지 않는 조건 $T \le \mu N$ 은 힘이 normal 에서 기운 각도의 조건으로 바뀝니다. 기운 각도를 $\theta$ 라 하면 $T \div N = \tan\theta$ 이므로 아래와 같습니다.

$$
\tan\theta \le \mu \quad \Longleftrightarrow \quad \theta \le \arctan\mu
$$

미끄러지지 않고 낼 수 있는 힘의 방향은 접촉점에서 normal 을 축으로 반각이 $\arctan\mu$ 인 원뿔 안에 모두 들어갑니다. 이 원뿔을 **friction cone** 이라고 합니다.

![friction cone. μ = 0.5 이면 normal 에서 26.6° 안쪽의 원뿔이 friction cone 이다. 20° 기운 힘은 원뿔 안이라 버티고, 35° 기운 힘은 원뿔 밖이라 미끄러진다. μ 가 0.2, 0.3, 0.5, 1.0 이면 반각은 11.3°, 16.7°, 26.6°, 45° 다](figures/friction-cone.svg)

$\mu = 0.5$ 이면 반각은 $\arctan 0.5 = 26.6°$ 입니다. normal 에서 20° 기운 힘은 $\tan 20° = 0.36 \le 0.5$ 라서 버티고, 35° 기운 힘은 $\tan 35° = 0.70 > 0.5$ 라서 미끄러집니다. friction cone 은 힘의 크기가 아니라 방향을 제한하므로, 원뿔 밖을 향한 힘은 아무리 세게 눌러도 미끄러집니다.

| $\mu$ | 0.2 | 0.3 | 0.5 | 1.0 |
| --- | --- | --- | --- | --- |
| 반각 $\arctan\mu$ | 11.3° | 16.7° | 26.6° | 45° |

$\mu$ 는 재질과 표면 상태에 따라 달라지는데, Schmalz 의 참고값은 젖은 면 0.2 ~ 0.3, 나무·금속·유리·돌 0.5, 거친 면 0.6 입니다. 정확한 값을 알기 어려워서 grasp 연구는 $\mu$ 를 한 값으로 두지 않습니다. Dex-Net 2.0 은 논문 표기로 $\mathcal{N}(0.5, 0.1)$ 인 Gaussian 을 0 ~ 1 로 자른 분포에서 $\mu$ 를 뽑았습니다.

force closure 를 계산할 때는 3차원 원뿔 대신 옆면 몇 개짜리 각뿔로 근사해, 모서리 방향의 힘 몇 개로 다룹니다. 접촉점 하나가 friction cone 안의 힘만 내는 모델을 point contact with friction 이라고 하고, 고무 패드처럼 접촉면이 넓어 접촉면에 수직인 축을 중심으로 한 torque 까지 마찰로 버티는 모델을 soft finger contact 라고 합니다.

## antipodal grasp

parallel-jaw gripper 의 두 손가락은 서로를 향해 밉니다. 다른 힘 없이 두 힘만으로 물체가 가만히 있으려면 두 힘은 크기가 같고 방향이 반대이며 두 접촉점을 잇는 같은 선 위에 있어야 하고, 그렇지 않으면 남는 힘이나 torque 가 물체를 움직입니다.

그래서 각 손가락의 힘은 두 접촉점을 잇는 선을 따라야 합니다. 이 선의 방향이 양쪽 접촉점의 friction cone 안에 들어오는 grasp 를 **antipodal grasp** 라고 합니다. antipodal 은 "정반대편" 이라는 뜻이고, 선과 양쪽 normal 의 각도가 모두 $\arctan\mu$ 이하인지로 판단합니다.

![antipodal grasp. 폭 5 cm 상자의 가운데를 마주 쥐면 0° 라 집히고, 1 cm 씩 엇갈려 쥐면 21.8° 라 μ = 0.5 에서는 집히지만 μ = 0.3 에서는 미끄러진다. 반지름 3 cm 원기둥을 가운데서 1.5 cm 벗어나 쥐면 30° 라 μ = 0.5 에서도 밀려 나간다](figures/antipodal.svg)

폭 5 cm 상자의 마주 보는 두 면 가운데를 쥐면 선과 normal 이 나란해서 0° 입니다. 한쪽 손가락은 1 cm 아래를 쥐고 다른 쪽은 1 cm 위를 쥐면 선이 $\arctan(2 \div 5) = 21.8°$ 기울어서 $\mu = 0.5$(26.6°)에서는 집히고 $\mu = 0.3$(16.7°)에서는 미끄러집니다.

둥근 물체에서는 normal 이 늘 중심을 향합니다. 반지름 3 cm 원기둥을 중심에서 1.5 cm 벗어난 선을 따라 쥐면 선과 normal 의 각도가 $\arcsin(1.5 \div 3) = 30°$ 라서, $\mu = 0.5$ 의 반각 26.6° 를 넘습니다. 손가락을 닫으면 물체가 밀려 나가는데, 서론에서 둥근 과일이 옆으로 빠져나간 것이 이 경우입니다. 같은 원기둥에서 중심과의 거리 $d$ 마다 필요한 $\mu$ 를 표로 봅시다.

| 중심에서 벗어난 거리 $d$ | 0.5 cm | 1 cm | 1.5 cm | 2 cm |
| --- | --- | --- | --- | --- |
| 선과 normal 의 각도 $\arcsin(d \div 3)$ | 9.6° | 19.5° | 30° | 41.8° |
| 필요한 $\mu$ 의 최솟값 $\tan$(각도) | 0.17 | 0.35 | 0.58 | 0.89 |

antipodal 조건은 계산이 가벼워서 후보를 만드는 데 많이 씁니다. Dex-Net 2.0 은 depth image 에서 깊이가 급하게 바뀌는 edge pixel 두 개를 무작위로 골라 antipodal 인지 검사하는 일을 되풀이해 후보를 최대 1000 개 만들었습니다.

GraspNet-1Billion 은 grasp 마다 $\mu$ 를 1.0 에서 0.1 씩 낮추며 antipodal 이 깨지는 값을 찾았고, 가장 낮은 $\mu$ 에서도 버티는 grasp 일수록 높은 점수를 주었습니다. $\mu$ 를 1.0, 0.9, …, 0.1 로 시험하므로 점수는 $s = 1.1 - \mu$ 이고, 1.1 은 $s$ 가 0 보다 크고 1 이하가 되게 맞춘 값입니다. $\mu = 0.1$ 에서도 버티면 $s = 1$ 이고, $\mu = 1.0$ 에서만 버티면 $s = 0.1$ 입니다.

저자들이 실제 로봇으로 물체 10 개에서 검증했더니 $s = 1$ 인 grasp 는 평균 96% 성공했고, $s = 0.1$ 인 grasp 는 물체마다 5 ~ 23% 만 성공했습니다.

**확인 문제.** 반지름 4 cm 원기둥을 중심에서 2 cm 벗어난 선을 따라 쥡니다. 미끄러지지 않으려면 $\mu$ 가 얼마 이상이어야 할까요?

<details><summary>답 보기</summary>

선과 normal 의 각도는 $\arcsin(2 \div 4) = \arcsin 0.5 = 30°$ 입니다. 이 각도가 반각 $\arctan\mu$ 이하여야 하므로 $\mu \ge \tan 30° = 0.58$ 입니다.

</details>

## force closure

antipodal grasp 는 두 손가락의 힘이 서로를 받친다는 뜻일 뿐이고, 실제로는 들어 올릴 때의 gravity, 팔이 움직일 때의 관성력, 다른 물체와 부딪힐 때의 충격이 물체에 더해집니다. 물체에 작용하는 힘 3 개와 torque 3 개를 묶은 숫자 6 개를 wrench 라고 합니다. 손가락 위치는 그대로 두고 접촉력만 friction cone 안에서 조절해 어떤 방향의 외부 wrench 든 상쇄할 수 있는 grasp 를 **force closure** grasp 라고 합니다.

판단은 wrench 공간에서 하는데, 평면 상자 예로 따라갑니다. 물체가 평면 위에 있으면 힘은 $(f_x, f_y)$ 두 개이고 torque 는 평면에 수직인 축 하나뿐이라, wrench 는 $(f_x, f_y, \tau)$ 숫자 3 개입니다. 3차원의 6 개가 평면에서 3 개로 줄었을 뿐 계산 방식은 같습니다. torque 의 단위는 N·m(힘 × 팔 길이)라 힘과 단위가 다르므로, 길이 $\rho$ 로 나눈 $\tau \div \rho$ 를 써서 세 숫자를 모두 N 단위로 맞춥니다. $\rho$ 는 접촉점이 물체 중심에서 떨어진 거리 정도로 고르고, 이 강의의 상자 예에서는 상자 반폭 2.5 cm 를 씁니다. $\rho$ 를 다르게 고르면 ε 값도 달라지므로, ε 은 같은 $\rho$ 로 계산한 grasp 사이에서만 비교합니다.

각 접촉점의 friction cone 은 평면에서 모서리 방향 두 개로 근사합니다. 모서리 방향으로 normal 성분이 1 인 힘을 줄 때 물체가 받는 wrench 를 primitive wrench 라고 하고, 손가락이 낼 수 있는 wrench 는 primitive wrench 를 양수 비율로 섞은 것입니다.

primitive wrench 를 점으로 찍고 그 점들을 모두 감싸는 가장 작은 볼록한 도형을 convex hull 이라고 합니다. 비율의 합을 제한하지 않으면 세게 누를수록 wrench 도 커져서 모양을 비교할 수 없으므로, 비율의 합을 1 로 고정해 손가락 힘의 총량을 1 로 둡니다. 그러면 손가락이 낼 수 있는 wrench 는 이 convex hull 안의 점들입니다. 한 줄 위의 힘으로 예를 들면, +1 과 −1 을 낼 수 있을 때 hull 은 −1 ~ +1 선분이라 원점을 품고 양쪽 방향의 힘을 모두 상쇄하지만, +1 과 +2 만 낼 수 있으면 hull 은 +1 ~ +2 선분이라 원점이 밖에 있어 한쪽 방향의 힘만 상쇄합니다.

wrench 공간에서도 같아서, convex hull 이 원점을 안쪽에 품으면 어느 방향의 외부 wrench 가 물체를 밀어도 손가락이 반대 방향의 wrench 를 내어 상쇄할 수 있습니다. 이 조건이 force closure 이고, Ferrari 와 Canny 의 논문은 이 조건을 grasp 품질의 바탕으로 썼습니다.

평면에서는 마찰 있는 두 손가락으로 antipodal 하게 쥐면 force closure 지만, 3차원에서는 그렇지 않습니다. point contact 두 개의 힘은 모두 두 접촉점을 지나는 축 위에 있어서 그 축을 도는 외부 torque 를 버티지 못하기 때문입니다. 그래서 실제 gripper 는 고무 패드의 soft finger contact 로 그 torque 를 버티게 하거나 손가락을 셋 이상 씁니다.

> **오해** antipodal 이면 어떤 흔들림에도 버틴다.
>
> **사실** 두 접촉점을 잇는 축을 도는 torque 는 point contact 로 막지 못해서, 길쭉한 물체의 끝을 쥐면 물체가 그 축을 중심으로 회전하며 손가락 사이에서 빠집니다. 이 torque 를 얼마나 버틸지는 다음 절에서 볼 패드 마찰로 정해집니다.

## grip force

classical-pick 에서는 두 손가락이 각각 $F$ 로 누를 때 $2\mu F \ge mg$ 이면 물체가 미끄러지지 않는다고 했습니다. 실제로는 팔이 물체를 가속하고 비상 정지 때는 크게 감속하며, $\mu$ 도 정확히 모릅니다. 그래서 가속도 $a$ 와 안전율 $S$ 를 넣은 아래 식으로 grip force 를 정합니다.

$$
2\mu F \ge m(g + a) \times S
$$

Robotiq 의 2F-85 설명서는 같은 식을 들 수 있는 무게 $W = 2 F C_f \div S_f$ 로 적고, $F = 200$ N, $C_f = 0.3$, $S_f = 2.4$ 로 50 N(약 5 kg)을 계산합니다. 같은 설명서는 로봇이 2g 로 가속하면 5 kg 물체가 100 N 처럼 무거워져 떨어진다고 경고합니다.

![grip force. 왼쪽은 0.5 kg 물체를 5 m/s² 로 들어 올릴 때로, μ = 0.5, 안전율 2 이면 F 가 14.8 N 이상이어야 한다. 오른쪽은 무게중심에서 5 cm 벗어나 쥔 경우로, gravity torque 0.245 N·m 가 패드 두 개의 torsional friction 0.049 N·m 보다 커서 물체가 회전한다](figures/grip-force.svg)

예로 든 0.5 kg 물체에서 $\mu$·$a$·$S$ 를 바꿔 가며 $F = m(g + a) \times S \div (2\mu)$ 를 계산하면 아래와 같습니다.

| $\mu$ | $a$ (m/s²) | $S$ | 필요한 $F$ |
| --- | --- | --- | --- |
| 0.5 | 0 | 1 | $0.5 \times (9.81 + 0) \times 1 \div (2 \times 0.5) = 4.9$ N |
| 0.5 | 5 | 2 | $0.5 \times (9.81 + 5) \times 2 \div (2 \times 0.5) = 14.8$ N |
| 0.3 | 5 | 2 | $0.5 \times (9.81 + 5) \times 2 \div (2 \times 0.3) = 24.7$ N |
| 1.0 | 5 | 2 | $0.5 \times (9.81 + 5) \times 2 \div (2 \times 1.0) = 7.4$ N |

$\mu$ 가 0.5 에서 0.3 으로 내려가면 필요한 힘이 1.7 배가 됩니다. 2F-85 는 grip force 를 20 ~ 235 N 사이에서 정하므로, 20 N 보다 약하게 쥐어야 하는 물렁한 물체에는 다른 손이 필요합니다.

무게중심에서 벗어난 곳을 쥐면 위 식만으로는 부족합니다. 0.5 kg 물체를 무게중심에서 5 cm 떨어진 곳에서 쥐면 gravity 가 grasp 축을 중심으로 물체를 회전시키려는 torque 를 만듭니다. torque 는 힘 × 팔 길이이고 단위는 N·m 이라, 이 예에서는 $0.5 \times 9.81 \times 0.05 = 0.245$ N·m 입니다. point contact 는 이 torque 를 막지 못해서, 패드가 접촉면 안에서 내는 마찰 torque 인 torsional friction 만 버팁니다.

반지름 $R$ 인 둥근 패드 전체에 압력이 고르게 퍼진다고 가정하면, 패드 하나가 낼 수 있는 torsional friction 의 최댓값은 $\frac{2}{3}\mu F R$ 입니다. 패드 반지름은 계산을 위해 예로 둔 5 mm 입니다. 위 표의 $F = 14.8$ N, $\mu = 0.5$ 를 넣으면 패드 하나가 $\frac{2}{3} \times 0.5 \times 14.8 \times 0.005 = 0.0247$ N·m 를 버티고, 두 개를 합쳐도 0.049 N·m 입니다.

필요한 0.245 N·m 의 5 분의 1 입니다. 그래서 물체가 패드 사이에서 회전합니다.

이 torque 를 grip force 만으로 버티려면 $F = 0.245 \div (2 \times \frac{2}{3} \times 0.5 \times 0.005) = 73.6$ N 이 필요합니다.

그래서 grasp 는 무게중심 가까이를 고릅니다. AnyGrasp 는 gripper 가 지나는 평면과 무게중심 사이의 거리를 grasp 점수에 반영했고, 길고 무거운 물체를 25 번씩 집는 실험에서 손 안의 미끄러짐이 16 번에서 11 번으로 줄었습니다.

<details><summary><b>심화: 둥근 패드의 torsional friction</b></summary>

반지름 $R$ 인 둥근 패드에 힘 $F$ 가 고르게 퍼지면 단위 넓이당 압력은 $p = F \div (\pi R^2)$ 입니다. 패드를 중심에서 $r$ 떨어진 가는 고리들로 나누면, 고리 하나가 낼 수 있는 마찰 힘은 $\mu p$ 에 고리의 넓이를 곱한 값이고, 그 힘이 중심에 주는 torque 는 여기에 팔 길이 $r$ 을 곱한 값입니다. 중심에서 가장자리까지 모든 고리의 torque 를 더하면 아래 결과가 나옵니다. 고리를 한없이 가늘게 쪼개 더하는 계산을 적분이라고 하며, 결과는 아래와 같습니다.

$$
\tau_{\max} = \frac{2}{3}\mu F R
$$

마찰 힘이 모두 패드 가장자리에서 생긴다고 보면 $\mu F R$ 인데, 압력이 고르면 안쪽 고리의 팔 길이가 짧아서 그 $\frac{2}{3}$ 가 됩니다. 패드를 넓히거나 부드러운 재질로 바꿔 접촉면을 키우면 $R$ 이 커져 이 torque 가 커집니다. 압력 분포가 고르지 않으면 계수가 달라지므로 실제 값은 재 보아야 합니다.

</details>

**확인 문제.** 1 kg 물체를 $\mu = 0.4$ 인 패드로 천천히($a = 0$) 들어 올립니다. 안전율 2 를 지키려면 손가락 하나가 몇 N 이상으로 눌러야 할까요?

<details><summary>답 보기</summary>

$F = m(g + a) \times S \div (2\mu) = 1 \times 9.81 \times 2 \div (2 \times 0.4) = 19.62 \div 0.8 = 24.5$ N 입니다.

</details>

## grasp quality metric

force closure 는 버티는지 아닌지만 알려 줍니다. 같은 물체에도 force closure grasp 는 무수히 많아서 어느 것이 더 잘 버티는지 비교할 숫자가 필요합니다.

convex hull 이 원점을 안쪽에 품으면 force closure 였으므로, 원점이 hull 의 경계에서 얼마나 안쪽에 있는지가 버티는 여유입니다.

Ferrari 와 Canny 는 손가락이 누르는 normal force 의 합을 1 로 제한하고 만든 primitive wrench 의 convex hull 에서, 원점을 중심으로 hull 안에 넣을 수 있는 가장 큰 공(평면에서는 원)의 반지름을 grasp 의 품질로 정했습니다. 이 반지름은 원점에서 hull 의 가장 가까운 경계까지의 거리와 같고, ε(epsilon)이라 부릅니다.

이 기준을 Ferrari-Canny metric 또는 epsilon quality 라고 합니다.

![Ferrari-Canny 의 ε. 왼쪽은 primitive wrench 의 convex hull 을 2 차원으로 줄여 그린 모식도로, 원점에서 가장 가까운 면까지의 거리가 ε 이다. 오른쪽은 폭 5 cm 상자를 쥐는 grasp 다섯 개의 ε 으로, 가운데를 마주 쥐면 μ = 1.0, 0.5, 0.2 에서 0.58, 0.33, 0.14 이고, 1 cm 씩 엇갈려 쥐면 μ = 0.5 에서 0.07, μ = 0.3 에서 0 이다](figures/epsilon-quality.svg)

hull 이 어느 한 방향으로 납작하면 원점에서 그 방향의 경계가 가까워 ε 이 작고, 그 방향의 외부 wrench 에 약합니다. ε 은 가장 약한 방향에서 버틸 수 있는 외부 wrench 의 크기를 손가락 힘 1 에 대한 비율로 잰 값입니다. 여기서 손가락 힘 1 은 모든 손가락이 누르는 normal force 의 합이 1 이라는 뜻입니다.

폭 5 cm 상자를 쥐는 grasp 다섯 개를 평면에서 직접 계산하면 아래와 같습니다. wrench 는 앞 절처럼 $(f_x, f_y, \tau \div \rho)$ 이고, torque 를 나누는 길이 $\rho$ 는 앞 절에서 정한 상자 반폭 2.5 cm 입니다.

| grasp | $\mu$ | 선과 normal 의 각도 | ε |
| --- | --- | --- | --- |
| 가운데를 마주 쥠 | 1.0 | 0° | 0.58 |
| 가운데를 마주 쥠 | 0.5 | 0° | 0.33 |
| 가운데를 마주 쥠 | 0.2 | 0° | 0.14 |
| 1 cm 씩 엇갈려 쥠 | 0.5 | 21.8° | 0.07 |
| 1 cm 씩 엇갈려 쥠 | 0.3 | 21.8° | 0 |

같은 $\mu = 0.5$ 에서도 엇갈려 쥔 grasp 는 가운데를 쥔 grasp 의 약 5 분의 1 만 버팁니다. $\mu = 0.3$ 에서 엇갈려 쥐면 antipodal 조건이 깨져 force closure 가 아니므로 ε 이 0 입니다. ε 이 0 보다 크면 force closure 이므로, ε 하나로 force closure 판단과 품질 비교를 함께 합니다.

<details><summary><b>심화: 가운데를 마주 쥔 grasp 의 ε 손계산</b></summary>

상자의 왼쪽 면 $(-0.025, 0)$ 과 오른쪽 면 $(0.025, 0)$ 을 $\mu = 0.5$ 로 쥐어 봅시다. 평면의 wrench 는 $(f_x, f_y, \tau \div \rho)$ 이고 $\rho = 0.025$ m 입니다. 왼쪽 손가락의 normal force 를 1 로 두면 friction cone 의 두 모서리 힘은 $(1, \pm 0.5)$ 이고, torque $\tau = x f_y - y f_x$ 는 $-0.025 \times (\pm 0.5) = \mp 0.0125$ 라서 primitive wrench 는 $A = (1, 0.5, -0.5)$, $B = (1, -0.5, 0.5)$ 입니다. 오른쪽 손가락도 같은 방법으로 풀면 $C = (-1, -0.5, -0.5)$, $D = (-1, 0.5, 0.5)$ 가 나옵니다.

손가락이 낼 수 있는 wrench 의 집합은 네 점 $A, B, C, D$ 를 꼭짓점으로 하는 사면체(삼각형 면 네 개짜리 입체)입니다. $A + B + C + D = 0$ 이라 원점이 사면체의 무게중심에 있으므로 force closure 입니다. 원점에서 면 $ABC$ 까지의 거리를 구하려면 그 면에 수직인 vector 가 필요합니다. 외적(두 vector 에 모두 수직인 vector 를 구하는 계산)으로 $(B - A)$ 와 $(C - A)$ 의 외적을 구하면 $(1, -2, -2)$ 이고 길이는 3 입니다. 원점에서 면까지의 거리는 이 vector 방향으로 $A$ 를 잰 길이 $|(1, -2, -2) \cdot A| \div 3 = |1 - 1 + 1| \div 3 = \frac{1}{3}$ 이고, 대칭이라 네 면의 거리가 모두 같아서 $\varepsilon = 0.33$ 입니다. 3차원 물체에서는 wrench 가 숫자 6 개라 같은 계산을 6차원에서 하고, 보통 convex hull 을 계산하는 library 에 맡깁니다.

</details>

ε 은 물체의 모양과 접촉점이 정확히 알려져 있다고 가정하는데, 실제로는 카메라가 물체의 한쪽 면만 보고, 위치에 몇 mm 의 오차가 있으며, $\mu$ 도 알 수 없습니다. 그래서 Dex-Net 은 물체 pose, gripper pose, $\mu$ 를 무작위로 흔들어 가며 ε 의 기댓값을 구하고, 이를 robust epsilon quality 라고 불렀습니다. 오차가 조금 생겨도 ε 이 크게 남는 grasp 가 robust 한 grasp 입니다.

## analytic 과 data-driven

물리 모델로 grasp 의 품질을 계산하는 방법을 analytic 방법이라고 하고, 데이터에서 품질을 배우는 방법을 data-driven 방법이라고 합니다. Dex-Net 2.0 논문도 grasp 계획 방법을 이 둘로 나눕니다.

analytic 방법을 실제 로봇에 쓰려면 먼저 카메라로 본 point cloud 를 database 에 있는 물체의 mesh 에 겹쳐 맞춰야 합니다. point cloud 는 depth image 의 pixel 을 3차원 점으로 바꾼 점들의 모음이고, 이 점들을 알려진 mesh 에 맞춰 물체의 pose 를 구하는 일을 registration 이라고 합니다. 구한 pose 로 그 mesh 에 미리 계산해 둔 grasp 를 꺼냅니다. Dex-Net 2.0 의 비교 실험에서 이 방법은 아는 물체 8 개에서 95% 로 가장 높았지만 2.6 초가 걸렸고, 처음 보는 물체 10 개에서는 52% 로 떨어졌습니다.

data-driven 방법은 물체를 알아볼 필요 없이 depth image 의 모양에서 바로 grasp 를 고릅니다. 다만 Dex-Net 2.0 과 GraspNet-1Billion 은 학습 데이터의 label 을 analytic 계산으로 만들고 점수는 network 가 배웁니다.

### Dex-Net 2.0 과 GQ-CNN

Dex-Net 2.0 은 mesh 1,500 개를 무작위 자세로 책상 위에 놓고, 각 물체에 antipodal grasp 를 최대 100 개 뽑아 robust epsilon quality 를 계산했습니다. 같은 장면의 depth image 를 렌더링해 depth 에 비례하는 noise 를 넣고 grasp 와 짝지어 670 만 쌍을 만들었고, robust epsilon quality 가 0.002 를 넘는 grasp 를 성공으로 표시했습니다(양성 21.2%). 이 값은 3차원 grasp 를 Dex-Net 의 방식으로 잰 것이라 단위가 달라 앞의 평면 예시의 ε 과 바로 견줄 수 없습니다.

이 데이터는 simulation 으로 만든 것입니다. 같은 종류의 데이터를 실제 로봇으로 모은 Levine 등의 연구는 로봇 최대 14 대를 2 달 넘게 움직여 grasp 데이터 80 만 개를 모았습니다.

![Dex-Net 2.0 의 grasp 계획. depth image 의 edge 에서 antipodal 후보를 최대 1000 개 뽑고, 후보마다 grasp 중심과 축에 맞춰 자르고 돌린 depth crop 과 gripper depth z 를 GQ-CNN 에 넣어 성공 확률 Q 를 구한 뒤, 도달과 충돌 검사를 통과한 최고 점수 후보를 실행한다](figures/dexnet-pipeline.svg)

이 데이터로 학습한 network 가 GQ-CNN(Grasp Quality Convolutional Neural Network)입니다. 입력은 후보 grasp 의 중심 pixel 을 가운데에 두고 grasp 축이 가로가 되도록 돌린 depth image 조각과 gripper depth $z$ 이고, 출력은 그 grasp 의 성공 확률입니다.

조각을 grasp 방향에 맞춰 돌려 넣으므로 network 는 회전마다 따로 배울 필요가 없고, 구조는 [CNN](../cnn/README.md) 에서 본 convolution 층 넷과 fully connected 층 셋에 parameter 약 1,800 만 개입니다.

계획할 때는 후보를 모두 GQ-CNN 에 넣어 점수를 매기고, 팔이 닿고 책상과 부딪히지 않는 후보 가운데 가장 높은 것을 실행합니다. network 가 하는 일은 성공 확률 예측 하나이고, 어느 후보를 실행할지 고르는 일과 도달·충돌 검사는 network 밖의 계획 코드가 맡습니다. 그래서 검사 조건이 바뀌어도 그 코드만 바꾸면 되고 network 는 그대로 쓸 수 있습니다.

| 실험(ABB YuMi, 물체를 하나씩 놓음) | 성공률 | 계획 시간 |
| --- | --- | --- |
| 아는 물체 8 개, GQ-CNN | 93% | 0.8 초 |
| 아는 물체 8 개, registration 으로 pose 를 구해 미리 계산한 grasp 사용 | 95% | 2.6 초 |
| 처음 보는 물체 10 개, GQ-CNN | 80% | 0.8 초 |
| 처음 보는 가정용품 40 개, GQ-CNN + 반복 sampling | 94% (100 번 시도) | 2.5 초 |

마지막 행은 저자들이 후보를 뽑고 점수가 높은 쪽으로 분포를 다시 맞추기를 되풀이하는 cross entropy method 로 더 나은 grasp 를 찾게 한 실험입니다. 100 번 시도에서 94% 가 성공했고, GQ-CNN 이 성공 확률 50% 를 넘는 robust grasp 로 판정한 69 번 가운데 68 번(99%)이 성공했습니다.

실패는 주로 depth 카메라가 물체의 얇은 부분을 재지 못해 비어 보이는 자리를 손가락이 들어갈 자리로 잘못 판단했을 때와, 좁은 틈에서 손가락이 물체와 부딪히는 grasp 에 높은 점수가 매겨졌을 때 났습니다.

### Dex-Net 3.0 의 suction

Dex-Net 3.0 은 같은 방법을 suction 에 써서, 컵 테두리를 스프링으로 연결한 모델로 컵이 표면에 seal 을 만들 수 있는지 먼저 계산하고, seal 이 생기면 그 접촉이 gravity 의 wrench 를 버틸 수 있는지 계산했습니다. mesh 1,500 개에서 point cloud 280 만 개와 suction grasp, robust 판정을 만들어 GQ-CNN 을 학습했고, 지름 15 mm 컵을 단 ABB YuMi 로 350 번 실험했습니다. 단순한 모양에서 98%, 평범한 물체에서 82%, 컵을 댈 곳이 적은 물체에서 58% 를 집었습니다. grasp 하나를 고르는 데 평균 3.0 초가 걸렸고, 가장 흔한 실패는 표면이 굽어 seal 이 생기지 않는 자리에 컵을 댄 경우였습니다.

### 6-DoF grasp detection

여러 물체가 섞인 장면(clutter)에서 옆으로도 쥐려면 Dex-Net 2.0 의 planar grasp 대신 6-DoF grasp 를 직접 예측해야 하고, 그러려면 더 큰 데이터가 필요합니다.

GraspNet-1Billion 은 실제 카메라로 찍은 dataset 입니다. 물체 88 개 가운데 10 개 정도를 섞어 놓은 장면 190 개를, 로봇 팔에 단 RealSense D435 와 Kinect Azure 카메라 두 대로 256 곳에서 찍어 RGB-D image(색 정보 RGB 와 depth 를 함께 담은 image) 97,280 장을 모았습니다.

장면마다 첫 frame 에서만 물체의 6D pose(위치 3 개와 방향 3 개)를 사람이 맞췄습니다. 물체는 가만히 있고 카메라만 움직이므로, 첫 frame 의 물체 pose 에 frame 마다 기록한 카메라 pose 의 변화를 곱하면 나머지 frame 의 pose 가 나옵니다. 이렇게 사람이 맞춘 pose label 을 장면의 모든 frame 에 전파합니다.

grasp label 은 물체 mesh 마다 analytic 하게 계산한 grasp 를 장면에 옮기고 충돌을 걸러 만들었습니다. 장면마다 300 만 ~ 900 만 개이고, 모두 11 억 개가 넘습니다.

Contact-GraspNet 은 관측한 point cloud 의 점 하나를 손가락이 닿을 접촉점으로 삼아 6-DoF grasp 를 나타냅니다.

![Contact-GraspNet 의 grasp 표현. point cloud 의 점 하나를 접촉점 c 로 삼고, network 가 점마다 점수 s, approach 방향 a, baseline 방향 b, 폭 w 를 예측한다. gripper 위치는 t = c + (w ÷ 2) b + d a 로 정해져 6-DoF 와 폭을 점 하나당 4 자유도로 줄인다](figures/contact-graspnet.svg)

접촉점 $c$ 는 관측한 point cloud 의 점이라 위치를 이미 압니다. 그래서 network 가 점마다 예측하는 것은 그 점이 좋은 접촉점인지 나타내는 점수와, 방향 $a$ 와 $b$, 폭 $w$ 입니다. $a$ 와 $b$ 는 길이가 1 이고 서로 직각이라 둘을 합친 회전의 자유도는 3 이고, 폭 1 을 더해 점마다 맞히는 grasp 의 자유도는 4 입니다. 위치 3 개를 점이 대신 정해 주므로 숫자 7 개를 모두 예측하는 것보다 학습이 쉽습니다.

gripper 위치는 $t = c + \frac{w}{2} b + d a$ 로 계산합니다. $d$ 는 손가락이 닫히는 선(baseline)에서 gripper 몸체의 기준점까지 정해진 고정 거리입니다.

학습에는 simulation 으로 만든 ACRONYM dataset 의 mesh 8,872 개, grasp 1,770 만 개를 썼습니다. 장면 하나를 처리하는 데 0.28 초가 걸립니다. Franka Panda 로 처음 보는 물체 51 개를 9 개 장면에서 집는 실험에서 성공률은 90.2%, 첫 시도 성공률은 84.3% 였고, 비교한 기존 방법(6-DoF GraspNet 에 CollisionNet 을 더한 것)은 각각 80.4% 와 68.6% 에 그쳤습니다.

AnyGrasp 는 값싼 depth 카메라의 noise 를 simulation 이 그대로 흉내 내기 어렵다고 보고 실제 카메라 데이터로 학습했습니다. 저자들은 같은 장면을 100 번 찍은 depth 의 평균을 구하고 한 장의 depth 가 그 평균에서 얼마나 벗어나는지를 noise 의 크기로 쟀습니다. D435 는 최대 ±5 mm 까지 벗어났습니다. AnyGrasp 는 이 noise 에서도 잘 집었습니다.

움직이는 물체도 다룹니다. 앞에서 본 무게중심 점수에 여러 frame 의 grasp 를 이어 붙이는 기능을 더해, 헤엄치는 로봇 물고기를 잡는 실험도 했습니다.

속도도 빠릅니다. grasp 예측은 100 ms 안에 끝나고 충돌 검사를 포함한 결정도 200 ms 가 안 걸립니다. 그래서 UR5 한 대로 1 시간에 900 번 넘게 집었습니다.

논문마다 물체·카메라·gripper 가 달라서 위의 성공률을 서로 바로 비교할 수 없습니다. AnyGrasp 논문은 처음 보는 물체 300 여 개를 통에서 집어 옮기는 같은 실험에서 AnyGrasp 93.3%, Dex-Net 4.0 72.2%, 같은 모양의 집게를 손에 든 사람 93.9% 를 얻었습니다.

## 실행까지의 pipeline

grasp 를 고르는 network 는 pipeline 의 한 단계일 뿐이라, 점수가 가장 높은 grasp 라도 팔이 그 pose 에 닿지 않거나 다가가는 길에 다른 물체와 부딪히면 쓸 수 없습니다.

![grasp 계획에서 실행까지. depth image 에서 grasp 후보를 만들어 점수로 정렬하고, IK 로 팔이 닿는지와 손과 팔이 다른 물체에 부딪히지 않는지를 검사한 뒤, approach 반대 방향으로 0.1 m 물러난 pre-grasp 에서 내려가 손가락을 닫고 들어 올려 확인한다](figures/grasp-pipeline.svg)

특정 물체만 집으려면 segmentation mask 로 그 물체 주변의 점만 남깁니다. 후보는 antipodal sampling 으로 뽑거나 Contact-GraspNet·AnyGrasp 처럼 network 가 직접 예측하고, 점수 순서대로 검사하다 통과하지 못한 후보는 버리고 다음 후보를 봅니다.

카메라 image 에서 고른 grasp 는 camera frame 의 pose 라서, IK 를 풀기 전에 robot base frame 으로 옮겨야 합니다. AnyGrasp 는 UR5 실험에서 grasp 를 approach 반대 방향으로 10 cm 옮긴 waypoint 를 먼저 보내고 이어서 grasp pose 를 보냈는데, 이 waypoint 가 classical-pick 에서 본 pre-grasp 에 해당합니다.

이 변환이 어긋나면 grasp 도 어긋납니다. [Hand-Eye Calibration](../hand-eye-calibration/README.md) 에서 본 것처럼 camera frame 에서 base frame 으로 바꾸는 변환의 회전이 1° 틀리면, 0.5 m 앞의 grasp 는 $0.5 \times \tan 1° \approx 8.7$ mm 어긋납니다.

MoveIt 2 의 MoveIt Task Constructor 는 pick 같은 작업을 stage 여러 개로 나눠 이어 붙이는 도구입니다. `GenerateGraspPose` stage 는 물체 축을 중심으로 `angle_delta` 마다 grasp pose 후보를 만들고, `ComputeIK` stage 는 후보마다 IK 를 풀어 풀리지 않는 후보를 버립니다.

`angle_delta` 의 기본값은 0.1 rad 이고, 공식 예제는 이를 $\pi / 12$(15°)로 둬서 한 바퀴에 $2\pi \div (\pi / 12) = 24$ 개를 만듭니다.

**확인 문제.** `GenerateGraspPose` 의 `angle_delta` 를 기본값 0.1 rad 로 두면 물체 축을 한 바퀴 도는 동안 후보가 대략 몇 개 생길까요?

<details><summary>답 보기</summary>

한 바퀴는 $2\pi \approx 6.28$ rad 이므로 $6.28 \div 0.1 \approx 63$ 개입니다. 예제의 $\pi / 12$ 보다 촘촘해서 후보는 많아지지만 IK 를 그만큼 더 많이 풉니다.

</details>

## 실패 원인

실패는 grasp 계산보다 앞 단계인 depth 에서 시작하기도 하는데, Dex-Net 2.0 이 꼽은 얇은 부분의 실패가 그런 경우입니다.

| 상황 | 일어나는 일 | 대응 |
| --- | --- | --- |
| 투명하거나 반짝이는 물체 | 물체 표면 대신 뒤의 배경 depth 측정 또는 빈 값 | 투명한 물체의 depth 를 고쳐 주는 network(ClearGrasp), 여러 각도의 촬영 |
| 얇은 부분 | depth 에서 빠져 빈 곳으로 보임, 손가락 충돌 | 고해상도 카메라, analytic 충돌 검사 추가 |
| depth noise | D435 에서 같은 점의 depth 가 ±5 mm 까지 흔들려 접촉점 오차 발생 | 실제 noise 를 넣은 학습, 실제 데이터로 한 학습 |
| clutter | 가려져 한쪽 면만 보임, 이웃 물체와 충돌 | 6-DoF grasp, 충돌 검사, 물체를 밀어 흩뜨리는 동작 |
| 낮은 마찰 | 젖은 물체의 미끄러짐 | 안전율 증가, 패드 재질 교체 |

ClearGrasp 논문에 따르면 투명한 물체는 일반 3D 센서에서 물체 자체가 아니라 그 너머에 있는 면의 depth 가 잡히고 거기에 noise 와 일그러짐이 섞이는 경우가 많습니다. AnyGrasp 의 물고기 잡기 실험에서는 실패의 절반 가까이가 grasp pose 는 맞았는데 물속의 낮은 마찰로 미끄러진 경우였습니다.

> **오해** grasp network 의 성공률이 90% 면 로봇이 열 번에 아홉 번 집는다.
>
> **사실** 논문의 성공률은 그 논문의 물체, 카메라, gripper, 손가락 패드에서 잰 값이고, AnyGrasp 의 실험에서도 물체 종류에 따라 철물은 81.5%, 과자와 인형은 100% 로 달랐습니다. 내 로봇의 카메라 calibration 이 몇 mm 틀리거나 패드의 $\mu$ 가 다르면 같은 network 로도 성공률이 크게 달라집니다.

## 핵심 질문

답을 열기 전에 자기 말로 먼저 말해 봅니다.

grasp 하나는 어떤 숫자로 적고, planar grasp 는 무엇을 줄인 것일까요?

<details><summary>답 보기</summary>

중심 $t$, approach $a$, closing $b$, 폭 $w$ 를 합친 숫자 7 개입니다. planar grasp 는 $a$ 를 수직 아래로 고정해 pixel $(u, v)$, 각도 $\varphi$, depth $z$ 숫자 4 개로 줄입니다.

</details>

friction cone 으로 어떻게 antipodal grasp 와 force closure 를 판단할까요?

<details><summary>답 보기</summary>

미끄러지지 않는 힘은 반각 $\arctan\mu$ 의 friction cone 안에 있습니다($\mu = 0.5$ 에서 26.6°). 두 접촉을 잇는 선이 양쪽 원뿔 안이면 antipodal 입니다. force closure 는 primitive wrench 의 convex hull 이 원점을 안쪽에 품는지로 판단하고, 원점에서 hull 경계까지의 거리가 ε 입니다. 반지름 3 cm 원기둥을 1.5 cm 벗어나 쥐면 30° 라 밀려 나갑니다.

</details>

필요한 grip force 는 무엇으로 정하고, 왜 무게중심 가까이를 쥘까요?

<details><summary>답 보기</summary>

$2\mu F \ge m(g + a) \times S$ 로 정합니다(0.5 kg, $\mu = 0.5$, $a = 5$, $S = 2$ 에서 14.8 N). 무게중심에서 벗어난 torque 는 패드의 torsional friction 만 버티므로, 5 cm 벗어나면 패드 두 개의 0.049 N·m 로는 0.245 N·m 를 막지 못합니다.

</details>

Ferrari-Canny 의 ε 은 무엇을 재고, Dex-Net·Contact-GraspNet·AnyGrasp 는 그 계산과 데이터를 어떻게 쓸까요?

<details><summary>답 보기</summary>

ε 은 primitive wrench 의 convex hull 에 원점을 중심으로 들어가는 가장 큰 공의 반지름으로, 가장 약한 방향에서 버티는 정도입니다. Dex-Net 은 오차를 넣은 robust ε 으로 합성 데이터의 label 을 만들어 GQ-CNN 을 학습했습니다. Contact-GraspNet 은 simulation 데이터로 점마다 방향과 폭만 예측해 clutter 에서 6-DoF grasp 를 얻고, AnyGrasp 는 실제 카메라 데이터로 학습해 depth noise 에 강합니다.

</details>

후보를 고른 뒤 실행까지 어떤 단계를 거치고, 어디에서 실패가 많이 생길까요?

<details><summary>답 보기</summary>

후보 → 점수 → IK → 충돌 검사 → pre-grasp → 닫기 → 확인 순서로 실행합니다. 실패는 투명한 물체·얇은 부분·depth noise 에서 많이 생깁니다.

</details>

pre-grasp 까지 다른 물체를 피해 가는 경로를 찾는 방법은 [Motion Planning](../motion-planning/README.md) 에서 다룹니다.

## 참고 자료

- C. Ferrari, J. Canny, [Planning Optimal Grasps](https://doi.org/10.1109/ROBOT.1992.219918) (ICRA 1992) — ε 을 정의한 논문. grasp quality measure 를 봅니다
- J. Mahler 외, [Dex-Net 2.0](https://arxiv.org/abs/1703.09312) (RSS 2017) — 합성 데이터와 GQ-CNN. Fig. 1, Table V·VI, 부록의 antipodal sampling 알고리즘을 봅니다
- J. Mahler 외, [Dex-Net 3.0](https://arxiv.org/abs/1709.06670) (ICRA 2018) — suction 의 seal 과 wrench 모델. 4절을 봅니다
- H.-S. Fang 외, [GraspNet-1Billion](https://openaccess.thecvf.com/content_CVPR_2020/html/Fang_GraspNet-1Billion_A_Large-Scale_Benchmark_for_General_Object_Grasping_CVPR_2020_paper.html) (CVPR 2020) — 3절의 annotation pipeline 과 Table 2 의 실제 검증을 봅니다
- M. Sundermeyer 외, [Contact-GraspNet](https://arxiv.org/abs/2103.14127) (ICRA 2021) — Fig. 3 과 식 (1)·(2) 의 접촉점 표현을 봅니다
- H.-S. Fang 외, [AnyGrasp](https://arxiv.org/abs/2212.08333) (T-RO 2023) — Table I 의 사람과의 비교와 depth noise 실험을 봅니다
- S. Sajjan 외, [ClearGrasp](https://arxiv.org/abs/1910.02550) (2019) — 투명한 물체의 depth 를 고치는 방법을 봅니다
- Robotiq, [2F-85 / 2F-140 설명서의 Specifications](https://assets.robotiq.com/website-assets/support_documents/document/online/2F-85_2F-140_TM_InstructionManual_HTML5_20190503.zip/2F-85_2F-140_TM_InstructionManual_HTML5/Content/6.%20Specifications.htm) — 마찰·안전율로 들 수 있는 무게를 계산하는 예를 봅니다
- Schmalz, [Theoretical holding force of a suction cup](https://www.schmalz.com/en/vacuum-knowledge/the-vacuum-system-and-its-components/system-design-calculation-example/theoretical-holding-force-of-a-suction-cup) — suction 컵의 방향별 필요 힘과 안전율을 봅니다
- MoveIt Task Constructor, [pick_place_task.cpp](https://github.com/moveit/moveit_task_constructor/blob/ros2/demo/src/pick_place_task.cpp) — grasp 후보, IK, 접근·닫기·들기를 이은 예제를 봅니다
- Russ Tedrake, [Robotic Manipulation — Ch. 5 Bin Picking](https://manipulation.csail.mit.edu/clutter.html) — MIT 교재에서 friction cone 과 antipodal grasp sampling 을 코드로 설명한 장을 봅니다
- [paper2video 논문 해설 영상](https://www.youtube.com/watch?v=QWxxS5GYCr0) — 이 강의의 논문을 영상으로 푼 해설을 봅니다
