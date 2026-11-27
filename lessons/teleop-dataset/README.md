---
id: teleop-dataset
title: Teleop Dataset
branch: imitation
requires: [mujoco-sim, behavior-cloning]
hours: 2
summary: 사람이 조종한 시연을 학습 데이터로 남기는 방법을 다룹니다. leader-follower·VR·spacemouse 입력 장치, frame 에 담는 사진·state·action·timestamp, 기록 주기와 시각 맞추기, LeRobotDataset 의 Parquet·MP4·meta, 시연의 품질과 수를 봅니다.
papers:
  - title: "RoboTurk: A Crowdsourcing Platform for Robotic Skill Learning through Imitation"
    authors: Ajay Mandlekar et al.
    year: 2018
    url: https://arxiv.org/abs/1811.02790
  - title: "What Matters in Learning from Offline Human Demonstrations for Robot Manipulation"
    authors: Ajay Mandlekar et al.
    year: 2021
    url: https://arxiv.org/abs/2108.03298
  - title: "Learning Fine-Grained Bimanual Manipulation with Low-Cost Hardware"
    authors: Tony Z. Zhao, Vikash Kumar, Sergey Levine, Chelsea Finn
    year: 2023
    url: https://arxiv.org/abs/2304.13705
  - title: "Open X-Embodiment: Robotic Learning Datasets and RT-X Models"
    authors: Open X-Embodiment Collaboration
    year: 2023
    url: https://arxiv.org/abs/2310.08864
  - title: "LeRobot: An Open-Source Library for End-to-End Robot Learning"
    authors: Remi Cadene et al.
    year: 2026
    url: https://arxiv.org/abs/2602.22818
---

# Teleop Dataset

```animation
teleop-dataset-intro
```

같은 SO-101 팔(모터 6 개짜리 값싼 로봇 팔)로 블록을 집어 상자에 넣는 시연을 똑같이 50 개씩 모아도, 어떤 dataset 으로 학습한 policy 는 블록을 잘 집는 반면 어떤
dataset 으로 학습한 policy 는 블록 위에서 한참 멈추거나 엉뚱한 높이에서 집게를 닫기도 합니다. 시연을 모을 때 무엇을 어떻게 기록해야 학습에
쓸 수 있는 dataset 이 될까요?

사람이 로봇을 조종하는 동안 그 순간의 카메라 사진, 관절 각도, 보낸 명령을 같은 시각끼리 묶어 쌓은 기록이 teleop dataset 입니다. 이 강의는
그 기록을 만드는 장치와 기록 방식, 저장 형식, 품질 기준을 다룹니다.

LeRobot 은 Hugging Face 가 공개한 로봇 학습 library 로, 시연을 기록하는 도구와 dataset 형식을 함께 제공합니다. LeRobot 논문에 따르면
2025 년 9 월 기준으로 2,200 명 넘는 기여자가 LeRobotDataset 형식의 dataset 16,000 개 이상을 공개했고, 그중 절반 넘는 dataset 을 SO-100·SO-101
계열의 값싼 팔로 모았습니다.

## teleoperation 과 입력 장치

사람이 떨어진 곳에서 장치를 조작해 로봇을 움직이는 것을 **teleoperation**(줄여서 teleop)이라 하고, 사람이 일을 처음부터 끝까지 한 번 해 보인
기록을 **시연**(demonstration) 또는 **episode** 라고 합니다. 기록하는 동안에는 일정한 간격으로 그 순간의 값을 한 묶음씩 남기는데, 이 한 묶음이
**frame** 입니다.

이 강의의 예시 로봇인 SO-101 은 관절 5 개(좌우 회전 `shoulder_pan`, 어깨 `shoulder_lift`, 팔꿈치 `elbow_flex`, 손목 꺾기 `wrist_flex`, 손목
돌리기 `wrist_roll`)와 집게(`gripper`) 하나에 모터가 하나씩 달린 팔이라서, 팔에 보내는 명령은 목표 각도 6 개입니다. 사람이 쥐는 입력 장치가
무엇이든 장치가 만드는 값은 결국 이 6 개로 바뀌어야 합니다.

입력 장치는 두 갈래입니다. leader 팔은 관절 각도를 직접 읽고, 나머지 장치는 손끝 목표를 만든 뒤 IK 로 관절 각도를 구합니다. 아래 그림에서
calibration 은 두 팔의 같은 자세가 같은 값이 되도록 센서 값을 맞추는 절차입니다.

![입력 장치 네 가지의 출력값과 그 값이 관절 6 개의 목표 각도로 바뀌는 길. leader 팔은 관절 각도를 calibration 만 거쳐 옮기고, VR 조종기·스마트폰, spacemouse, 키보드는 손끝 목표를 IK 로 관절 각도로 바꾼다](figures/teleop-devices.svg)

leader 팔은 관절 각도를 직접 읽으므로 그대로 옮기면 되고(joint-space mapping), 나머지 장치는 손끝(end-effector)의 목표 위치를 먼저 만든 뒤 그
목표를 관절 각도로 바꾸는 IK(inverse kinematics) 계산을 한 번 더 거칩니다(task-space mapping). LeRobot 에서는 SO-101 의 leader 팔 말고도
키보드, 게임패드, 스마트폰, NVIDIA Isaac Teleop 의 XR(VR) 조종기로 같은 팔을 움직일 수 있습니다.

## leader-follower 팔과 calibration

로봇 팔과 같은 모양의 작은 팔을 하나 더 두고 사람이 그 팔을 손으로 움직이면, 로봇 팔이 그 관절 각도를 따라 합니다. 사람이 움직이는 쪽을
**leader** 라 하고, 따라 하는 로봇 쪽을 **follower** 라고 합니다. leader 의 관절에도 각도 센서가 있어서, 짧은 간격마다 leader 의 각도 6 개를 읽어
follower 의 목표 각도로 보냅니다.

두 팔은 같은 자세에서 센서가 같은 값을 읽어야 합니다. 예를 들어 같은 자세에서 leader 의 어깨 센서가 20° 를 읽고 follower 의
어깨 센서가 25° 를 읽는다면, leader 각도에 5° 를 더해야 같은 자세가 됩니다. 이 어긋남을 offset 이라고 하고, 모터가 반대 방향으로 달린 관절이라면 부호도 뒤집어야 합니다.

![leader 팔과 follower 팔. 예로 든 값으로, 사람이 leader 의 어깨를 20° 로 들면 offset 5° 를 더한 25° 가 follower 의 목표 각도가 된다](figures/leader-follower.svg)

LeRobot 은 이 맞춤을 calibration 절차로 한 번에 합니다. SO-101 문서에 따르면 모든 관절을 움직일 수 있는 범위의 가운데에 두고 Enter 를
누른 뒤 관절마다 끝에서 끝까지 움직입니다. 그러면 모터마다 기준점(`homing_offset`), 방향(`drive_mode`), 움직인 범위의 양 끝(`range_min`, `range_max`)이
파일에 저장됩니다. 이 과정은 leader 와 follower 에 각각 합니다.

ALOHA 는 ACT 논문에서 쓴 양팔 로봇 시스템이고, 시연을 leader-follower 방식으로 모았습니다. 저자들은 VR 조종기 대신 관절 각도를 그대로 옮기는 방식을 고른 이유를 두 가지 밝혔습니다.

1. 정밀한 작업은 특이 자세(singularity) 근처에서 할 때가 많습니다. 특이 자세는 팔이 쭉 펴진 자세처럼 손끝을 어떤 방향으로는 움직일 수 없게 되는 자세이고, [IK 강의](../inverse-kinematics/README.md#singularity)에서 본 것처럼 그 근처에서는 IK 가 관절 각도를 안정적으로 구하지 못합니다. 저자들은 관절 6 개짜리 팔에서 기성 IK 가 그 근처에서 자주 실패했다고 적었습니다.
2. leader 팔은 무게 덕분에 사람의 너무 빠른 움직임과 작은 떨림이 줄어듭니다.

다만 로봇마다 같은 모양의 작은 팔을 한 대 더 갖춰야 합니다.

leader 팔로 모은 시연은 action 에 follower 의 각도가 아니라 leader 의 각도를 적습니다. 여기서 action 은 follower 에 보내는 목표 각도이고, state 는 follower 가 실제로 있는 각도입니다. 집게가 블록을 쥘 때를 보면 이유를 알 수 있습니다.

1. 사람이 leader 의 집게를 거의 끝까지 닫습니다.
2. follower 의 집게는 블록에 막혀서 덜 닫힙니다.
3. 모터는 P 제어처럼 목표와 현재 각도의 차이에 비례한 힘으로 블록을 쥡니다.
4. 그래서 follower 의 각도를 action 으로 적으면 쥐는 힘이 기록에서 사라집니다.

자세한 계산은 [ACT](../act/README.md#aloha-와-시연-데이터) 에서 다룹니다.

SO-101 팔로 레고 블록을 집어 상자에 넣는 시연 50 개를 모은 공개 dataset lerobot/svla_so101_pickplace 의 episode 0 에서, frame 170 ~ 210 동안 집게는 블록을 쥐고 있습니다. 집게 값은 0 ~ 100 범위이고 0 이 닫힘, 100 이 열림입니다. 이 동안 집게의 action 은 1 안팎으로 거의 닫혀 있는데, follower 의 집게 값은 블록에 막혀 7.0 에서 멈춰 있습니다.

## end-effector 를 움직이는 입력 장치

VR 조종기(손에 쥐고 허공에서 움직이는 컨트롤러)와 스마트폰은 손에 쥔 장치의 위치와 자세를 재서 손끝 목표로 쓰고, spacemouse(손잡이를 밀고 비틀어 6 방향 움직임을 입력하는 3D 마우스)는 손잡이를 밀고 비튼 양을 손끝의 이동·회전량으로
씁니다. 키보드는 키 하나에 한 축 방향의 정해진 거리를 정해 둡니다.

예를 들어 오른쪽 키를 누르는 동안 frame 마다 손끝을 5 mm 씩 옮기게 정했다면, frame 이 1초에 30 번 올 때 손끝은 1초에 $5 \times 30 = 150$ mm 를 갑니다. 어느 장치든 손끝 목표가 나오면, 그다음은
[Inverse Kinematics](../inverse-kinematics/README.md) 에서 본 IK 로 관절 각도를 구합니다.

장치에 따라 사람이 일을 끝내는 데 걸리는 시간이 크게 다릅니다. RoboTurk 는 여러 사람이 원격으로 로봇을 조종해 시연을 모으는 플랫폼이고, 저자들은 대학생 8 명에게 simulation 속 Sawyer 팔로 물체를 골라 통에
넣는 picking 작업을 네 장치로 시키고 평균 완료 시간을 쟀습니다.

| 입력 장치 | 사람이 조작하는 값 | picking 작업 평균 완료 시간 |
| --- | --- | --- |
| VR 조종기 (HTC Vive) | 손의 위치·자세를 그대로 손끝에 | 79.36 초 |
| 스마트폰 (iPhone, ARKit) | 휴대폰의 위치·자세를 손끝에 | 89.97 초 |
| spacemouse (3D mouse) | 손잡이를 민 방향·비튼 방향 | 112.57 초 |
| 키보드 | 키마다 한 축으로 정해진 거리 | 151.45 초 |

이 실험에는 leader 팔이 들어 있지 않아서 표에 행이 없습니다. ALOHA 저자들은 숫자 없이, 정밀한 작업에서 VR 조종기를 쥘 때보다 leader 팔로 관절 각도를 옮길 때 성능이 낫다고 느꼈다고 적었습니다.

RoboTurk 저자들은 평균 시간이 우연히 갈렸을 가능성을 5% 유의수준의 검정으로 따졌습니다. 키보드와 spacemouse 는 스마트폰·VR 보다 우연이라 보기 어려울 만큼 느렸지만, 스마트폰과 VR 의 차이는 우연으로도 생길 수 있는 크기여서 둘이 다르다고 결론낼 수 없었습니다.

저자들은 키보드로는 3차원 움직임을 자연스럽게 만들기 어려워서 축에 나란한 움직임만 이어 붙인 시연이 되기 쉽다고 적었습니다. policy 는 시연을 그대로 따라
배우므로, 키보드 시연으로 학습한 policy 는 한 축씩 번갈아 꺾이는 경로를 그대로 따라 합니다.

<details><summary><b>심화: 손끝 이동량과 관절 각도</b></summary>

키 입력 한 번의 5 mm 가 관절에서는 얼마나 작은 각도인지 계산해 봅니다.

![키보드 조종의 계산. 예로 든 값으로, 오른쪽 키를 누르고 있으면 frame 마다 손끝을 5 mm 씩 옮기고 1초에 30 번이라 15 cm 를 간다. 반지름 30 cm 자세에서 5 mm 는 첫째 관절 약 1° 에 해당한다](figures/keyboard-steps.svg)

좌우 회전 관절에서 손끝까지의 거리를 반지름 $r$ 이라 하면, 관절이 한 바퀴(360°) 돌 때 손끝은 원 둘레 $2\pi r$ 을 갑니다.
$r = 300$ mm 이면

$$
2\pi \times 300 \approx 1885 \text{ mm}
$$

이고 1° 에는 $1885 \div 360 \approx 5.2$ mm 입니다. 그래서 키보드의 5 mm 는 이 관절을 $5 \div 5.2 \approx 0.96$° 돌리는 양입니다. 각도를 radian 으로 쓰면 손끝
이동 거리는 $r \times$ 회전각(radian) 으로 간단히 쓸 수 있습니다. 실제 팔은 어깨·팔꿈치를 함께 움직여 손끝의 높이와 거리도 맞추므로, IK 는
관절 여러 개의 각도를 한꺼번에 풉니다.

같은 키를 3 초 동안 누르면 손끝은 $5 \times 30 \times 3 = 450$ mm(45 cm)를 가고, 이 관절만 보면 $0.96 \times 30 \times 3 \approx 86$° 돌아갑니다.

</details>

## episode 와 frame

기록 장치는 episode 동안 일정한 간격으로 그 순간의 값을 한 묶음씩 남기고, 이 한 묶음을 **frame** 이라고 부릅니다. 1초에 frame 을 몇 개
남기는지가 fps(frames per second)이고, 같은 뜻을 Hz(헤르츠, 1초에 몇 번)로도 적습니다. 30 fps 는 30 Hz 입니다.

30 fps 면 frame 사이 간격은 $1000 \div 30 \approx 33.3$ ms 입니다. frame 에는 episode 마다 0 부터
번호 $k$ 를 붙이고, $k$ 번째 frame 의 시각인 **timestamp** 는

$$
t_k = \frac{k}{\text{fps}}
$$

초입니다. 30 fps 에서 frame 57 은 $57 \div 30 = 1.9$ 초입니다. LeRobot 도 frame 을 저장할 때 시계를 읽지 않고 이 식으로 timestamp 를 적습니다.

svla_so101_pickplace 의 frame 하나에는 아래 값이 들어 있습니다.

| 이름 | 크기 | 내용 |
| --- | --- | --- |
| `observation.images.up`, `observation.images.side` | 480×640×3 씩 | 위와 옆에서 찍은 카메라 사진 두 장(높이 480 × 너비 640 pixel, 색은 빨강·초록·파랑 3 가지) |
| `observation.state` | 6 | 그 순간 follower 관절 5 개와 집게의 값 |
| `action` | 6 | 그 순간 follower 에 보낸 목표 값(leader 의 값) |
| `timestamp` | 1 | episode 안에서의 시각, 위 식 |
| `frame_index`, `episode_index`, `index` | 1 씩 | episode 안의 번호, episode 번호, dataset 전체의 번호 |
| `task_index` | 1 | "pink lego brick into the transparent box" 같은 작업 문장의 번호 |

policy 에 들어가는 입력인 사진과 state 를 관측(observation)이라 하고, action 은 policy 가 맞혀야 할 정답입니다.

state 와 action 은 둘 다 관절 값 6 개라 헷갈리기 쉽습니다. state 는 지금 팔이 실제로 있는 자세이고 action 은 이제 가라고 보낸 목표입니다.

task 문장은 빨간 컵과 파란 컵을 옮기는 시연이 섞인 dataset 처럼 사진만으로 작업을 가를 수 없을 때 씁니다.

**확인 문제.** 20 fps 로 기록한 8 초짜리 episode 는 frame 이 몇 개이고, frame 30 의 timestamp 는 몇 초일까요?

<details><summary>답 보기</summary>

1. frame 수: $8 \times 20 = 160$ 개
2. frame 30 의 timestamp: $30 \div 20 = 1.5$ 초

</details>

## action 과 state 의 시간 차이

frame $k$ 의 관측은 그 frame 의 action 을 보내기 직전에 읽은 값이라서, 그 action 의 결과는 다음 frame 부터 state 에 나타납니다.

어깨 관절 하나만 봅시다. 사람이 leader 를 1초에 30° 씩 들어 올리고, 모터가 명령을 곧바로 따라간다고 합니다. 그러면 frame 0 에서 state 는 10° 이고 action 은 11° 이며, frame 0 의 action 이 frame 1 의 state(11°)가 됩니다.

![예로 든 시간축 위의 frame 다섯 개. 각 frame 에 사진, 어깨 state, 어깨 목표가 세로로 놓이고, frame k 의 action 이 frame k+1 의 state 가 되는 화살표가 대각선으로 이어진다](figures/episode-timeline.svg)

실제 모터는 이보다 늦게 따라갑니다. svla_so101_pickplace 의 episode 50 개 전체에서 action 을 몇 frame 뒤의 state 와 견줘야 차이가 가장 작은지
계산하면, 관절 6 개 모두 4 frame 이 나옵니다.

이 dataset 의 관절 값은 degree 가 아니라 −100 ~ 100 범위로 옮겨 적은 값으로 보이므로(근거는 아래 '공통 dataset 형식' 절), 범위 전체의 폭이 200 입니다. 좌우 회전 관절의 평균 차이는 아래와 같습니다.

| 비교한 state | 같은 frame | 1 frame 뒤 | 2 frame 뒤 | 3 frame 뒤 | 4 frame 뒤 | 5 frame 뒤 | 6 frame 뒤 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| \|action − state\| 평균 | 4.14 | 3.13 | 2.12 | 1.09 | 0.26 | 1.20 | 2.24 |

같은 frame 의 차이 4.14 는 범위의 약 2% 이고, 4 frame 뒤의 0.26 은 약 0.13% 입니다.

![lerobot/svla_so101_pickplace 의 episode 0 에서 어깨(shoulder_lift)의 action 과 state. 팔을 들어 올리는 동안 state 곡선이 action 곡선을 오른쪽으로 4 frame 쯤 밀어 놓은 모양으로 따라가고, frame 105 의 action 값에 state 가 닿는 것은 frame 109 다](figures/state-lag.svg)

30 fps 에서 4 frame 은 $4 \times 33.3 \approx 133$ ms 라서, 이 dataset 의 팔은 명령을 받고 그 자리에 닿기까지 0.13 초쯤 걸렸습니다. 그래서 state 와
action 은 같은 frame 안에서 늘 조금 다르며, 이 차이는 정상입니다.

> **오해** action 을 먼저 보내고 그 결과를 같은 frame 의 관측으로 적어도 상관없습니다.
>
> **사실** 위의 곧바로 따라가는 예에서 이렇게 적으면 frame 0 에 state 11° 와 action 11° 가 함께 들어갑니다. 그러면 policy 는 지금 각도를 그대로 action 으로 출력하는 법을 배웁니다. 실행하면 목표가 지금 자세와 같으니 팔이 움직이지 않습니다. 학습 loss 는 낮은데 팔은 처음 자세에
> 머뭅니다.

## 기록 loop 와 주기

기록 프로그램은 frame 마다 같은 일을 같은 순서로 되풀이하고, 이 한 바퀴를 loop 라고 합니다. LeRobot 의 `lerobot-record` 는 frame 마다 아래 순서로 일합니다.

1. follower 의 관절 값을 읽고, 카메라의 가장 최근 사진을 가져옵니다.
2. leader 를 읽어 action 을 만듭니다.
3. action 을 follower 에 보냅니다.
4. 관측·action·task 를 frame 하나로 저장합니다.
5. $1 / \text{fps}$ 초가 될 때까지 기다립니다.

![한 frame 동안의 기록 순서. 관측을 읽고, 입력 장치를 읽어 action 을 만들고, follower 에 보낸 뒤, 관측과 action 과 task 를 frame 하나로 저장하고, 1/30 초가 될 때까지 기다렸다가 다음 frame 으로 간다](figures/teleop-loop.svg)

`lerobot-record` 의 기본값은 30 fps 에 episode 길이 60 초, episode 사이 정리 시간 60 초, episode 50 개입니다.

기록 중에 오른쪽 화살표를 누르면 episode 를 일찍 끝내고, 왼쪽 화살표를 누르면 지금 episode 를 지우고 다시 찍습니다.

loop 한 번이 33.3 ms 안에 끝나야 30 fps 가 지켜집니다. 그런데 timestamp 는 실제 시각이 아니라 $k / 30$ 으로 적으므로 loop 가 늦어지면 기록 속 시각이 실제와 어긋납니다.

그래서 `lerobot-record` 는 실제로 지킨 주기를 episode 마다 알려 주고 loop 가 느리면 경고합니다. 기록 주기는 loop 를 1초에 몇 번 되풀이했는지(Hz)로 적고, 목표 fps 와 같은 단위입니다. 공식 문서의 예시에서는 주기가 29.88 Hz 였고, loop 599 번 중 8 번이 33.3 ms 를 넘었습니다.

기록 주기는 사람이 조종하기 쉬운 정도에도 영향을 줍니다. ALOHA 는 조종과 기록을 50 Hz(1초에 50 번)로 했는데, leader 를 5 Hz 로만 읽게 바꾸자
같은 작업을 하는 데 걸린 시간이 62% 늘었습니다. 그 실험은 [ACT](../act/README.md#aloha-와-시연-데이터) 에서 다룹니다.

Hugging Face 의 dataset 수집 안내는 영상을 30 fps 안팎으로 기록하라고 권합니다.

<details><summary><b>심화: 늦은 loop 가 남기는 timestamp 의 어긋남</b></summary>

사진 저장이 밀려 frame 1 에서 frame 2 로 가는 loop 가 50 ms 걸렸다고 합시다. 적힌 timestamp 는 $k / 30$ 이므로 그 뒤의 frame 은 모두 적힌
시각보다 늦게 기록됩니다.

| frame $k$ | 적힌 timestamp $k/30$ (ms) | 실제 시각 (ms) | 어긋남 (ms) |
| --- | --- | --- | --- |
| 0 | 0 | 0 | 0 |
| 1 | 33.3 | 33.3 | 0 |
| 2 | 66.7 | $33.3 + 50 = 83.3$ | 16.7 |
| 3 | 100 | 116.7 | 16.7 |

밀린 16.7 ms 는 그 뒤로 그대로 남습니다. frame 3 에서 frame 4 로 가는 데 다시 50 ms 가 걸리면 frame 4 의 적힌 시각은 $4 \div 30 \times 1000 \approx 133.3$ ms 인데
실제 시각은 $116.7 + 50 = 166.7$ ms 라서, 어긋남이 frame 하나만큼인 33.3 ms 로 커집니다. 그래서 기록을 마친 뒤 loop 의 실제 주기가 목표에서 크게
벗어나지 않았는지 확인합니다.

</details>

<details><summary><b>심화: simulation 의 기록 주기</b></summary>

시연을 실물 팔 대신 MuJoCo simulation 에서 모을 때의 기록 주기입니다. simulation 은 physics 를 정해진 크기의 step 으로 쌓아 가므로, frame 간격이 step 의 배수가 아니면 기록 시각이 어긋납니다.

MuJoCo Menagerie 의 SO-101 모델은 physics 를 5 ms 마다 한 step 씩 계산하는데, 30 fps 의 frame 하나는 33.3 ms 라서 $33.3 \div 5 \approx 6.67$ step
이 되어 정수로 떨어지지 않습니다. 예를 들어 frame 마다 6 step 만 계산하면 frame 300 개가 기록에는 $300 \div 30 = 10$ 초로 적히지만 simulation 은
$300 \times 6 \times 5 = 9000$ ms(9 초)만 진행됩니다. 이 기록의 action 을 실물 팔에 30 fps 로 다시 보내면 같은 움직임에 10 초가 걸려, simulation 의 9 초보다 약 11% 느려집니다.

![frame 하나의 시간 비교. 30 fps 의 33.3 ms 를 5 ms step 으로 채우면 6 step 이 30 ms 에서 멈춰 3.3 ms 가 모자란다. 25 fps 의 40 ms 는 8 step 으로 정확히 채워진다](figures/sim-steps.svg)

그래서 frame 하나가 정수 개의 step 이 되도록 fps 를 고르거나(25 fps 는 8 step, 40 fps 는 5 step 이 됩니다), simulation 시각이 frame 시각을 처음 넘는 step
에서 기록합니다. 뒤의 방식은 [MuJoCo Simulation](../mujoco-sim/README.md#physics-step-제어-주기-카메라-frame) 에서 본 카메라 그리기와 같습니다.
timestep 이 2 ms 이고 50 fps 로 기록한다면 frame 간격 $1000 \div 50 = 20$ ms 가 정확히 $20 \div 2 = 10$ step 이라 시각이 어긋나지 않습니다.

</details>

## 주기가 다른 센서의 시각 맞추기

센서마다 값을 만드는 주기가 달라서, 한 frame 에 담을 사진과 관절 값이 같은 순간의 값이 아닐 수 있습니다. 설명을 위한 예로 카메라는 1초에 30 장(30 Hz, 33.3 ms 마다) 찍고 관절 센서는 1초에 100 번(100 Hz, 10 ms 마다) 값을 만든다고 합시다.

같은 순간끼리 묶는 가장 단순한 방법은 사진마다 찍힌 시각에서 가장 가까운 관절 값을 고르는 것입니다. 관절 값은 10 ms 마다 있으므로 이렇게 고른 짝의 시각 차이는 아무리 커도 그 절반인
5 ms 입니다.

![0 에서 133 ms 까지의 시간축. 예로 든 값으로, 위 줄은 10 ms 마다 나오는 관절 값, 아래 줄은 33.3 ms 마다 찍히는 사진이다. 사진마다 가장 가까운 관절 값(0, 30, 70, 100, 130 ms)에 선을 이어 짝짓는다](figures/clock-sync.svg)

LeRobot 은 이런 짝짓기를 따로 하지 않고 loop 의 순서로 해결합니다. 카메라마다 따로 실행되는 thread 가 사진을 계속 받아 두고, loop 는 관절 값을 읽는 순간 그때까지 들어온 가장 최근 사진을 가져갑니다. 관절 값도 loop 가 frame 마다 한 번만 읽습니다(30 fps 면 30 Hz).

사진이 500 ms 보다 오래됐으면 카메라가 멈춘 것으로 보고 오류로 처리합니다. 30 fps 카메라라면 가져간 사진은 관절을 읽기 0 ~ 33 ms 전에 찍힌 것이고 평균은 약 17 ms 입니다. 여기에 카메라가 사진을 컴퓨터로 넘기는 데 걸리는 시간(latency)이 더해집니다.

시각이 어긋나면 사진과 관절 값이 서로 다른 순간을 담게 됩니다. 어깨가 1초에 60° 씩 회전하면(각속도, 각도가 변하는 빠르기가 60°/초) 1 ms 에 0.06° 를 회전하므로, 어긋난 시간만큼 각도 오차가 생깁니다. 팔의 회전축에서 손끝까지가 30 cm 라면 1° 는 손끝으로 약 5.2 mm 입니다(원 둘레 $2\pi \times 300 \approx 1885$ mm 를 360 으로 나눈 값).

| 시각 어긋남 | 계산 | 각도 오차 | 손끝 오차 (반지름 30 cm) |
| --- | --- | --- | --- |
| 16.7 ms (사진이 찍힌 뒤 지난 시간의 평균) | $0.06 \times 16.7$ | 약 1° | 약 5 mm |
| 33.3 ms (frame 하나) | $0.06 \times 33.3$ | 약 2° | 약 1 cm |
| 100 ms (예로 든 카메라 latency) | $0.06 \times 100$ | 6° | 약 3.1 cm |

![시간에 따른 어깨 각도 직선. 예로 든 값으로, 1초에 60° 로 올라가는 팔에서 사진이 실제로 찍힌 시각과 도착한 시각이 100 ms 차이 나면 두 시각의 각도가 6° 벌어진다](figures/sync-error.svg)

사진이 100 ms 늦게 도착하는데 도착한 시각을 찍힌 시각으로 적으면 policy 는 사진 속 팔과 관절 값이 3 cm 어긋난 짝으로 배우고, 실행 때 블록에서 그만큼 벗어난 곳을 집기 쉽습니다.

<details><summary><b>심화: 각도 오차에서 손끝 오차로</b></summary>

각도 오차는 (각속도) × (시각 어긋남)입니다. 1초에 60° 면 100 ms 에 $60 \times 0.1 = 6$° 입니다. 손끝이 회전축에서 $r$ 떨어져 있으면 1° 에 손끝이
$2\pi r \div 360$ 만큼 움직이므로, $r = 300$ mm 에서는 1° 에 약 5.2 mm, 6° 에 약 31 mm 입니다. 같은 식으로 16.7 ms 어긋나면 1° 에 약 5 mm 이고, 33.3 ms
어긋나면 2° 에 약 10 mm 입니다.

카메라와 loop 가 같은 30 fps 라도 두 시계는 서로 맞춰져 있지 않아서, 사진이 찍힌 뒤 지난 시간이 frame 마다 0 ~ 33.3 ms 사이에서 달라집니다. 카메라를 60 fps 로 바꾸면 그 범위가 $1000 \div 60 \approx 16.7$ ms 로 줄어서 어긋남도 절반이 됩니다.

</details>

## 공통 dataset 형식

연구실마다 시연을 다른 방식으로 저장하면 남이 모은 데이터를 쓸 때마다 읽는 방법부터 새로 짜야 합니다. 예를 들어 어떤 곳은 관절 각도를
radian 으로 적고 어떤 곳은 degree 로 적습니다. 1 radian 은 $360 \div (2 \times 3.14) \approx 57.3$° 라서 두 곳에 적힌 "1.0" 은 57.3° 와 1° 로
전혀 다른 자세입니다.

Open X-Embodiment 연구진은 34 개 연구실의 robot dataset 60 개를 RLDS(episode 를 담는 공통 dataset 형식)라는 한 형식으로 바꿔, 로봇 22 종의 trajectory(시연이나 실행 한 번의 기록으로, episode 하나에 해당)
100 만 개 이상을 한 곳에 모았습니다.

같은 SO-101 이라도 LeRobot 의 설정에 따라 단위가 다릅니다. 지금 LeRobot 의 SO-101 설정은 관절 값을 degree 로 적는 것이 기본이지만, 관절마다
calibration 에서 잰 범위를 −100 ~ 100 으로 옮겨 적는 방식도 있습니다(집게는 어느 쪽이든 0 ~ 100). 두 방식의 dataset 을 섞거나 한쪽으로 학습한 policy 를 다른 쪽 설정의 팔에 적용하면, 같은 숫자가 다른 자세를 뜻하게 됩니다.

svla_so101_pickplace 는 뒤 방식으로 기록한 것으로 보입니다. 이 dataset 의 stats(값마다 최솟값·최댓값을 적은 파일)에서 어떤 관절 action 의 최솟값이 정확히 −100 이고 다른 관절의 최댓값이 정확히 100 인데, 범위를 −100 ~ 100 으로 옮기고 그 밖을 잘라 내면 이런 값이 나오기 때문입니다.

Hugging Face 의 dataset 수집 안내는 로봇 종류(`robot_type`)를 정확히 적고, 카메라 이름은 `images.top`, `images.wrist.left` 처럼 위치로 짓고,
task 문장은 25 ~ 50 글자로 쓰라고 권합니다. `robot_type` 은 dataset 이 어느 로봇으로 모은 기록인지 알려 주는 이름입니다. svla_so101_pickplace 의 info.json(dataset 의 설명 파일) 에는 SO-101 로 모았는데도 `robot_type` 이 `so100_follower` 로 적혀 있습니다.

## LeRobotDataset 의 표와 영상

LeRobot 은 시연을 LeRobotDataset 형식(지금 v3.0)으로 저장해 Hugging Face Hub(dataset 을 공개하고 내려받는 사이트)에 공개합니다. 이 형식은 기록을 숫자 표, 카메라 영상, 그 둘을 설명하는 meta 파일의 세 가지로 나눠 담습니다.

dataset 폴더에는 세 폴더가 있습니다. `meta/` 에는 info.json·stats.json 과 tasks·episodes 파일이 있고, `data/` 에는 숫자 표인 Parquet 파일이 있고, `videos/` 에는 카메라마다 MP4 영상 파일이 있습니다. 폴더 구조는 아래 그림과 같습니다.

![LeRobotDataset v3.0 의 폴더 구조. meta 에 info.json·stats.json·tasks·episodes, data 의 표 파일에 frame 마다 한 행, videos 의 영상 파일에 카메라마다 영상이 들어간다](figures/dataset-layout.svg)

관절 state, action, timestamp 처럼 frame 마다 숫자 몇 개인 값은 Parquet 파일 하나에 모읍니다. frame 하나가 한 행이고 값의 종류마다 한 열입니다.
Parquet 는 값을 열 단위로 모아 저장하는 형식이라 action 열처럼 필요한 열만 빠르게 꺼낼 수 있습니다. svla_so101_pickplace 의 frame 11,939 개짜리
표는 전체가 370 KB 입니다. task 문장은 행마다 적지 않고 번호로 적은 뒤 번호와 문장의 짝을 tasks 파일에 따로 둡니다.

카메라 사진은 표에 넣기에 너무 큽니다. frame 11,939 개의 사진을 그대로 두면 카메라 하나에 약 11 GB 라서, 사진은 MP4 영상으로 압축합니다. 이웃한
frame 의 사진은 거의 같으므로 영상은 몇 frame 마다 사진 전체를 적고 그 사이에는 바뀐 부분만 적습니다. 이렇게 압축한 이 dataset 의 영상 파일은
두 카메라가 각각 40.1 MB 와 45.5 MB 입니다. 학습할 때는 표의 timestamp 로 영상에서 그 시각의 사진을 찾아 꺼냅니다.

<details><summary><b>심화: 사진 크기와 영상 압축</b></summary>

480×640 사진은 pixel 마다 빨강·초록·파랑 밝기 세 숫자를 1 byte 씩 적으므로 $480 \times 640 \times 3 = 921{,}600$ byte, 약 0.92 MB 입니다. frame
11,939 개면 $11{,}939 \times 921{,}600 \approx 110$ 억 byte(약 11 GB) 입니다.

이 dataset 의 영상은 AV1 방식으로 압축되어 있습니다. AV1 은 영상 압축 방식의 하나이고, 압축한 영상에서 사진을 꺼내려면 압축을 푸는 계산(decode)이 필요합니다. 영상에는 2 frame 마다 사진 전체를 적은 frame(keyframe)이 있고 평균 크기는
6.2 KB 이며, 그 사이에 바뀐 부분만 적은 frame 은 평균 0.46 KB 입니다. 위 카메라 영상 파일 전체는 40.1 MB 라서 압축하지 않은 11 GB 의 약 270 분의 1 이고, 옆 카메라는
45.5 MB 로 약 240 분의 1 입니다.

keyframe 을 촘촘히 두면 파일은 조금 커지지만, 학습 중에 아무 frame 이나 꺼낼 때 가장 가까운 keyframe 부터 그 frame 까지만 decode 하면 됩니다. 지금 LeRobot 의 영상 기본 설정도 AV1(`libsvtav1`, AV1 압축기의 이름)에 keyframe 간격 2 입니다.

</details>

v3.0 은 episode 마다 파일을 만들지 않고 여러 episode 를 한 파일에 이어 붙입니다. 파일이 적어야 episode 가 수천 ~ 수백만 개인 dataset 도 빨리 열 수
있기 때문입니다. 그 대신 episode 하나가 파일의 어디부터 어디까지인지를 meta 의 episodes 파일에 적습니다.

![여러 episode 를 이어 붙인 lerobot/svla_so101_pickplace 의 파일. 표 파일에서 episode 0 은 행 0 ~ 302, episode 1 은 행 303 ~ 568 이고, 영상 파일에서 episode 1 은 10.1 초부터 18.97 초까지다. episode 1 의 frame 57 은 표의 행 360, 영상의 12.0 초에 있다](figures/episode-index.svg)

위 그림은 svla_so101_pickplace 의 실제 값입니다. episode 0 이 303 frame($303 \div 30 = 10.1$ 초)이라서 episode 1 은 표의 행 303, 영상의 10.1 초에서
시작합니다. 학습할 때 episode 1 의 frame 57 이 필요하면 표에서 행 $303 + 57 = 360$ 을 읽고, 영상에서는 $10.1 + 57 \div 30 = 12.0$ 초의 사진을 꺼냅니다.

**확인 문제.** episode 0 이 240 frame, episode 1 이 250 frame 이고 30 fps 입니다. episode 1 의 frame 10 은 표의 몇 번 행이고 영상의 몇 초에 있을까요?

<details><summary>답 보기</summary>

1. episode 0 이 행 0 ~ 239 를 쓰므로 episode 1 은 행 240 에서 시작하고, frame 10 은 $240 + 10 = 250$ 번 행입니다
2. episode 0 이 영상의 $240 \div 30 = 8.0$ 초를 차지하므로 frame 10 은 $8.0 + 10 \div 30 \approx 8.33$ 초에 있습니다

</details>

## meta 폴더와 stats

`meta` 폴더에는 데이터를 설명하는 파일이 들어 있습니다.

| 파일 | 담는 정보 | svla_so101_pickplace 의 값 |
| --- | --- | --- |
| info.json | 형식 버전, fps, 값마다 이름·크기·자료형, 파일 경로 규칙 | v3.0, 30 fps, episode 50 개, frame 11,939 개 |
| stats.json | 값마다 최솟값·최댓값·평균·표준편차·개수 | action·state 는 관절마다 따로 |
| tasks | task 문장과 번호의 짝 | 작업 1 가지 |
| episodes | episode 마다 길이, task, 표의 시작·끝 행, 영상의 시작·끝 시각 | episode 길이 183 ~ 306 frame |

info.json 은 사람이 열어 읽을 수 있는 JSON 텍스트 파일입니다. 그 안의 이름 목록을 보면 action 의 여섯 숫자가 `shoulder_pan.pos` 부터 `gripper.pos` 까지
어느 관절의 값인지 알 수 있습니다.

stats 는 학습 전에 숫자의 크기를 맞추는 데 씁니다. 관절마다 범위가 다른 숫자를 그대로 넣으면 범위가 큰 관절의 오차가 loss 를 거의 다 차지하므로,
최솟값·최댓값으로 모든 값을 −1 ~ 1 로 옮기거나(MIN_MAX) 평균을 빼고 표준편차로 나눕니다(MEAN_STD). 이렇게 크기를 맞추는 일을 normalization 이라고 합니다.

LeRobot 의 기본 설정에서 [ACT](../act/README.md) 는 MEAN_STD 를 쓰고, [Diffusion Policy](../diffusion-policy/README.md) 는 state 와 action 에 MIN_MAX 를 씁니다. stats 는 dataset 전체에서 계산한 값이라 episode 를
지우거나 다른 dataset 과 합치면 다시 계산해야 합니다.

episode 경계도 학습에 직접 쓰입니다. ACT 는 관측 하나에 action 100 개를 한 묶음으로 출력하는 policy 이고(100 은 ACT 의 chunk 길이입니다), 학습할 때 frame $k$ 의 관측에는 frame $k$ ~ $k+99$ 의 action 을 정답으로 붙입니다.
LeRobot 은 이 100 개를 지금 frame 의 timestamp 에 $0$, $1 / \text{fps}$, $2 / \text{fps}$, … 초를 더한 시각의 값으로 지정해 불러옵니다.

episode 끝에 가까워 뒤 frame 이 모자라면 마지막 행을 되풀이해 채우고 `action_is_pad` 라는 표시를 붙여 loss 에서 빼게 합니다. 경계를 잘못 적으면 다음 episode 의 action 이 정답으로 섞입니다.

<details><summary><b>심화: MIN_MAX normalization 계산</b></summary>

MIN_MAX 는 값 $x$ 를

$$
x' = 2 \times \frac{x - \min}{\max - \min} - 1
$$

로 옮깁니다. 값에서 최솟값을 빼고 범위(최댓값 − 최솟값)로 나누면 0 ~ 1 이 되고, 거기에 2 를 곱하고 1 을 빼면 −1 ~ 1 이 됩니다.
svla_so101_pickplace 의 stats 에서 집게 action 은 최솟값 0, 최댓값 33.0 입니다.

| 집게 action $x$ | 계산 | $x'$ |
| --- | --- | --- |
| 0 | $2 \times \frac{0 - 0}{33.0} - 1$ | −1 |
| 16.5 | $2 \times \frac{16.5 - 0}{33.0} - 1$ | 0 |
| 33.0 | $2 \times \frac{33.0 - 0}{33.0} - 1$ | 1 |

좌우 회전 관절 action 은 최솟값이 −93.5 이고 최댓값이 88.0 이라서 0 은 $2 \times \frac{0 + 93.5}{181.5} - 1 \approx 0.03$ 으로 옮겨집니다. MEAN_STD 는
$(x - \text{평균}) \div \text{표준편차}$ 이고, 이 관절은 평균이 8.0 이고 표준편차가 44.6 이라서 0 은 $(0 - 8.0) \div 44.6 \approx -0.18$ 이 됩니다.

</details>

## 머뭇거림과 정지 구간

behavior cloning 은 policy 의 출력과 시연 action 의 차이를 제곱해 평균한 MSE 를 줄이도록 학습하므로, 같은 장면에 시연 action 이 여러 개면 그
평균을 배웁니다. 이 평균에서 시연 하나의 비중은 시연 수가 아니라 그 장면의 frame 수에 비례합니다.

예를 들어 집게가 블록 바로 위에 있는 장면이 시연 10 개에 모두 들어 있다고 합시다. 7 개는 이 장면을 frame 2 개 동안만 지나며 frame 마다 1 cm 씩
내렸고, 3 개는 1초(frame 30 개) 동안 멈췄습니다.

| 시연 종류 | 시연 수 | 이 장면의 frame 수 | action: frame 마다 내리는 거리 |
| --- | --- | --- | --- |
| 바로 내림 | 7 | $7 \times 2 = 14$ | 1 cm |
| 1초 멈춤 | 3 | $3 \times 30 = 90$ | 0 cm |

policy 가 배우는 평균은 $(14 \times 1 + 90 \times 0) \div 104 \approx 0.13$ cm 입니다. 머뭇거린 시연은 10 개 중 3 개였지만 frame 으로는 104 개 중 90 개를
차지해서, policy 는 바로 내린 시연의 7 분의 1 도 안 되는 속도로 내려갑니다. 집게가 거의 움직이지 않으면 다음 frame 의 관측도 거의 같아서 policy 는
다시 거의 멈추라는 action 을 출력하고, 실행하면 집게가 블록 위에서 한참 머뭅니다.

![예로 든 블록 위 장면의 frame 104 개. 바로 내린 시연의 frame 14 개(1 cm)와 멈춘 시연의 frame 90 개(0 cm)를 막대로 나란히 놓으면 평균은 0.13 cm 로 0 쪽에 붙는다](figures/hesitation.svg)

공개 dataset 에도 멈춘 frame 이 많습니다. svla_so101_pickplace 에서 episode 의 처음과 끝에 어느 관절의 action 도 frame 사이에 0.5 넘게 바뀌지 않는
구간은, 처음 구간이 평균 약 25 frame(약 0.85 초)이고 끝 구간이 평균 약 26 frame 입니다. 두 구간을 합치면 frame 11,939 개 중 2,556 개(21%)가 멈춘
frame 이었습니다. ACT 저자들도 시연 중의 멈춤은 지금 관측 하나만 보고 다음 action 하나를 정하는 policy 가 따라 하기 어렵고, action 여러 개를 묶어 출력하는
action chunking 이 이 문제를 덜어 준다고 설명했습니다.

그래서 시연할 때는 매번 같은 방식으로 망설임 없이 움직이고, 시작 전과 끝난 뒤의 정지 구간은 짧게 남깁니다. 이미 모은 시연은 멈춘 구간을 잘라 낼 수 있는데, 위
예에서 정지 구간을 30 frame 에서 3 frame 으로 줄이면 평균이 $14 \div (14 + 3 \times 3) \approx 0.61$ cm 로 올라갑니다.

**확인 문제.** 같은 장면에서 시연 8 개는 frame 2 개 동안 1 cm 씩 내렸고, 시연 2 개는 frame 12 개 동안 멈췄습니다. policy 가 배우는 평균은 얼마일까요?

<details><summary>답 보기</summary>

| 시연 종류 | frame 수 | action |
| --- | --- | --- |
| 바로 내림 | $8 \times 2 = 16$ | 1 cm |
| 멈춤 | $2 \times 12 = 24$ | 0 cm |

평균은 $16 \times 1 \div (16 + 24) = 16 \div 40 = 0.4$ cm 입니다.

</details>

## 실패한 시연

사람도 시연 중에 집게를 너무 높은 곳에서 닫아 블록을 놓치거나 블록을 쳐서 넘어뜨리곤 합니다. 실패한 episode 를 지우지 않으면 policy 는 그 실수도 정답으로 배웁니다.
예를 들어 시연 50 개 중 45 개는 블록 바닥으로부터 2 cm 높이에서 집게를 닫아 성공했고 5 개는 6 cm 높이에서 닫아 놓쳤다면, policy 가 배우는 높이는

$$
\frac{45 \times 2 + 5 \times 6}{50} = \frac{120}{50} = 2.4 \text{ cm}
$$

입니다. 실패 시연이 10% 섞이면 집는 높이가 0.4 cm 올라가고, 실패가 10 개(20%)면 $(40 \times 2 + 10 \times 6) \div 50 = 2.8$ cm 까지 올라갑니다. 잡을 수
있는 높이의 범위가 좁은 물체일수록 이 차이로 성공과 실패가 갈립니다.

![예로 든 집게를 닫은 높이. 성공한 시연 45 개는 2 cm, 실패한 시연 5 개는 6 cm 에서 닫았고, 둘을 섞어 배운 policy 는 2.4 cm 에서 닫는다](figures/failed-demo.svg)

그래서 실패한 episode 는 그 자리에서 왼쪽 화살표로 지우고 다시 찍습니다. 다만
블록을 놓쳤다가 다시 집어 끝내 성공한 시연은 시연 범위를 벗어난 상황에서 돌아오는 법을 보여 주므로 남겨 두기도 합니다. 그런 상황에서 policy 가 점점
더 틀리는 compounding error 는 [Behavior Cloning](../behavior-cloning/README.md#compounding-error) 에서 다룹니다.

## 시연자와 방식의 일관성

성공한 시연끼리도 방식이 다를 수 있습니다. 어떤 시연은 블록을 위에서 내려와 집고(손목 0°) 어떤 시연은 옆에서 다가가 집는다면(손목 90°), 두 방식이
반씩 섞인 장면에서 MSE 로 학습한 policy 는 평균인 45° 로 비스듬히 다가가 어느 쪽으로도 잡지 못합니다. 같은 관측에 정답이 여럿인 시연에서 평균이
나오는 이유와 그 평균을 피하는 policy 는 [Behavior Cloning](../behavior-cloning/README.md#multimodal-시연과-평균) 에서 다룹니다.

![예로 든 같은 블록을 집는 두 방식. 위에서 집는 손목 0° 시연과 옆에서 집는 손목 90° 시연을 반씩 섞으면 policy 는 그 평균인 45° 로 비스듬히 다가가 어느 쪽으로도 잡지 못한다](figures/grasp-consistency.svg)

시연자가 여럿이면 숙련도와 방식이 함께 섞입니다. robomimic 은 로봇 시연으로 policy 를 학습하는 방법들을 비교한 연구 framework 이고, 그 논문의 저자들은 simulation 속 팔로 사각 너트를 막대에 끼우는 Square 작업의 시연을 RoboTurk
로 모아, 같은 behavior cloning 으로 학습한 policy 의 성공률을 데이터 묶음마다 쟀습니다. 이 실험의 policy 는 사진 대신 물체 위치를 숫자로 받았습니다.

| 데이터 묶음 | 시연 수 | 성공률 (behavior cloning) |
| --- | --- | --- |
| 숙련자 한 명 (Proficient-Human) | 200 | 78.7% |
| 숙련도가 다른 6 명 (Multi-Human) | 300 | 52.7% |
| 숙련된 2 명 (Better) | 100 | 58.7% |
| 서툰 2 명 (Worse) | 100 | 22.0% |
| Better + Worse | 200 | 46.7% |

여섯 명의 묶음 300 개는 숙련자 한 명의 묶음 200 개보다 시연이 100 개 많은데도 성공률이 52.7% 로, 숙련자 묶음의 78.7% 보다 낮았습니다. 숙련된 2 명의 묶음 100 개보다도 낮았습니다. 저자들은 서툴거나 방식이 갈리는 시연이 섞인 것이 원인일 가능성이 크다고 봤습니다. 숙련된 2 명의
시연 100 개에 서툰 2 명의 100 개를 더하자 성공률이 58.7% 에서 46.7% 로 떨어졌습니다. LeRobot 의 수집 안내도 처음에는 한 가지 집기 방식을 지키고, policy 가 잘
집게 된 뒤에 집는 자리·방식·카메라 위치 같은 변화를 조금씩 늘리라고 권합니다.

## 카메라와 장면 조건

policy 는 사진을 보고 action 을 정하므로, 사진이 담는 정보가 시연마다 들쭉날쭉하면 사진의 어디를 보고 움직여야 하는지 배우기 어렵습니다.
카메라를 고정해야 하는 이유는 [Behavior Cloning](../behavior-cloning/README.md#end-to-end-policy) 에서 숫자로 다뤘습니다. Hugging Face 의 dataset
수집 안내는 사진에 관한 조건을 아래처럼 정리합니다.

| 조건 | 이유 |
| --- | --- |
| 카메라 두 대, 흔들림 없이 고정 | 고정 카메라로 블록의 자리를 보고 손목 카메라로 마지막 몇 cm 를 봅니다 |
| 일정한 조명, 일정한 노출과 초점 | 시간에 따라 밝기가 바뀌면 같은 장면이 다른 사진이 됩니다 |
| leader 팔과 사람의 손·몸은 화면 밖 | 실행 때는 leader 와 사람이 없어서, 그것을 보고 움직이는 법은 쓸모가 없습니다 |
| 움직이는 것은 follower 와 물체뿐, 배경은 고정 | 사진의 변화가 작업과 관계있는 것에서만 생깁니다 |
| 480×640 이상의 해상도 | 작은 물체와 집게 끝이 보여야 합니다 |

LeRobot 의 SO-101 학습 안내는 물체가 카메라 화면 안에 들어오게 하고, 사람이 카메라 사진만 보고도 그 일을 할 수 있는지를 기준으로 삼으라고
권합니다. 사람이 사진만으로 못 하는 일은 사진만 받는 policy 도 하기 어렵습니다.

## 시연 수와 물체 위치

시연이 몇 개면 충분한지는 작업의 어려움, 물체 위치의 범위, policy 의 종류에 따라 다릅니다. 단순한 집기 작업의 출발점으로 LeRobot 의 안내서는
물체를 놓는 자리마다 10 개씩, 모두 50 개 이상을 권합니다. 이 숫자와 자리를 고루 나눠야 하는 이유는 [Behavior Cloning](../behavior-cloning/README.md#end-to-end-policy)
에서 다뤘습니다.

ALOHA 는 작업마다 시연 50 개(벨크로 끈을 꿰는 작업만 100 개)를 모았는데, 저자들에 따르면 10 ~ 20 분 분량의 데이터를 모으는 데 정리와 조종
실수 때문에 30 ~ 60 분이 걸렸습니다.

바꾸는 조건이 늘면 조합의 수가 곱셈으로 늘어납니다. 예를 들어 위치 5 곳 × 블록 색 2 가지 × 조명 2 가지면 조합이 $5 \times 2 \times 2 = 20$ 가지이고,
조합마다 10 개씩이면 시연이 200 개 필요합니다. 그래서 위치만 바꾼 50 개로 시작해 policy 가 잘 집는 것을 확인한 뒤 조건을 하나씩 늘립니다.

시연을 더할 곳은 학습한 policy 를 자리마다 실행해 보고 정합니다. 예를 들어 다섯 자리에서 10 번씩 실행한 결과가 아래와 같다면 전체 성공률은
$(9 + 8 + 10 + 7 + 3) \div 50 = 74\%$ 지만 E 만 유난히 낮으므로, 모든 자리에 고루 더하기보다 E 에 시연을 10 개쯤 더 모아 다시 학습합니다.

| 블록 자리 | 시도 | 성공 | 성공률 |
| --- | --- | --- | --- |
| A (왼쪽 앞) | 10 | 9 | 90% |
| B (오른쪽 앞) | 10 | 8 | 80% |
| C (가운데) | 10 | 10 | 100% |
| D (왼쪽 뒤) | 10 | 7 | 70% |
| E (오른쪽 뒤) | 10 | 3 | 30% |

![예로 든 자리별 성공률 막대. A 90%, B 80%, C 100%, D 70%, E 30% 이고, 가장 낮은 E 에 시연을 더 모은다](figures/success-by-position.svg)

> **오해** 시연은 많을수록 무조건 좋습니다.
>
> **사실** 위에서 집은 시연 250 개와 옆에서 집은 시연 250 개를 모아도 평균은 $(250 \times 0 + 250 \times 90) \div 500 = 45$° 그대로입니다. 머뭇거림·실패·방식 차이가 섞인 시연은 수를 늘려도 나아지지
> 않습니다.

**확인 문제.** 학습한 policy 를 네 자리에서 10 번씩 실행해 8, 6, 9, 1 번 성공했습니다. 전체 성공률은 얼마이고, 시연을 어디에 더 모을까요?

<details><summary>답 보기</summary>

1. 전체 성공률: $(8 + 6 + 9 + 1) \div 40 = 24 \div 40 = 60\%$
2. 10 번 중 1 번만 성공한 넷째 자리에 시연을 더 모읍니다

</details>

## replay 로 하는 기록 확인

기록이 제대로 저장됐는지는 replay 로 확인합니다. replay 는 기록한 episode 의 action 만 frame 순서대로 다시 보내는 일이라서, policy 처럼 관측을 보고 action 을 고르지 않습니다. LeRobot 에서는 `lerobot-replay` 가 이 일을 합니다.

simulation 에서는 처음 상태가 같으면 같은 action 이 매번 같은 결과를 만듭니다. 처음 상태에는 팔의 처음 자세뿐 아니라 블록의 처음 위치도 들어갑니다. 팔의 처음 자세는 frame 0 의 state 에 있지만, 블록의 위치는 위의 frame 표에 없으므로 episode 와 함께 따로 저장해 두어야 합니다.

저장해 두었다면 replay 한 관절 state 가 기록과 거의 그대로 겹쳐야 합니다(예를 들어 0.5° 안). 크게 벌어지면 먼저 블록의 처음 위치를 저장했는지 봅니다. 그다음 기록한 action 과 실제로 보낸 action 이 같은지, 시각 맞추기가 어긋나지 않았는지를 확인합니다.

![기록과 replay 의 어깨 각도. simulation 에서는 두 곡선이 거의 겹치고, 실물에서는 블록 위치나 모터 반응의 작은 차이 때문에 replay 곡선이 기록에서 점점 벗어난다](figures/replay-compare.svg)

실물 팔은 simulation 과 달리 같은 처음 상태를 다시 만들 수 없습니다. 블록이 1 cm 다른 곳에 놓이거나 모터 반응과 접촉이 조금씩 달라서 replay 가 기록과 정확히 겹치지 않습니다. 기록된 action 을 그대로 보내면 처음의 작은 차이가 바로잡히지 않고 남으므로, 실물에서는 replay 가 기록과 완전히 겹치지 않아도 이상한 것이 아닙니다.

**확인 문제.** 실물 팔에서 시연 때보다 블록을 2 cm 오른쪽에 놓고 그 시연을 replay 했습니다. 집게는 어디로 갈까요?

<details><summary>답 보기</summary>

replay 는 사진을 보지 않고 기록된 action 만 보내므로 집게는 시연 때 블록이 있던 자리로 가고, 2 cm 옆의 블록을 놓칩니다.

</details>

## 핵심 질문

답을 열기 전에 자기 말로 먼저 말해 봅니다.

teleoperation 의 입력 장치는 각각 무엇을 읽고, 그 차이는 시연에 어떻게 남을까요?

<details><summary>답 보기</summary>

leader 팔은 관절 각도를 그대로 옮기고, VR 조종기·스마트폰·spacemouse·키보드는 손끝 목표를 만들어 IK 로 관절 각도를 구합니다. RoboTurk 의 picking
작업에서 평균 완료 시간은 VR 로는 79 초, 키보드로는 151 초가 걸렸고, 장치의 특성은 시연에 남아 policy 가 그대로 따라 합니다.

</details>

frame 하나에는 무엇이 들어 있고, action 은 왜 같은 frame 의 state 와 늘 조금 다를까요?

<details><summary>답 보기</summary>

사진, state, action(leader 의 값), timestamp $k / \text{fps}$, task 가 들어 있습니다. 관측은 action 을 보내기 전에 읽으므로 action 의 결과는 다음
frame 부터 state 에 나타나고, svla_so101_pickplace 에서 SO-101 의 state 는 action 을 4 frame(약 133 ms) 늦게 따라갔습니다.

</details>

주기가 다른 센서의 값은 어떻게 한 frame 으로 묶을까요?

<details><summary>답 보기</summary>

LeRobot 은 frame 마다 관절 값을 한 번 읽고 그 순간 가장 최근 사진을 가져옵니다. 사진은 관절을 읽기 0 ~ 33 ms 전에 찍힌 것이고, 시각 어긋남은 각속도에 곱해져 각도 오차가 되므로 어긋남이 커질수록 사진 속 팔과 관절 값이 다른 자세를 가리킵니다.

</details>

LeRobotDataset v3.0 은 시연을 어떻게 나눠 저장할까요?

<details><summary>답 보기</summary>

여러 episode 를 Parquet 표와 MP4 영상에 이어 붙이고, meta 폴더의 파일에 형식, normalization 통계, task 문장, episode 경계를 적습니다. 영상에서는
표의 timestamp 로 그 시각의 사진을 찾습니다.

</details>

정지 구간·실패·방식 차이가 섞인 시연은 왜 많이 모아도 나아지지 않을까요?

<details><summary>답 보기</summary>

policy 는 frame 수에 비례해 반영한 평균을 배우기 때문입니다. 멈춘 frame 은 평균을 0 쪽으로 끌고, 실패 시연은 집는 높이를 높이고, 서로 다른 방식은 어느
쪽도 아닌 중간 동작이 됩니다. 정지 구간·실패·방식 차이를 줄인 일관된 시연이 수보다 중요합니다.

</details>

이렇게 모은 시연에도 policy 가 실행 중 시연 밖 상태로 벗어났을 때의 정답은 없습니다. 그런 상태에서 expert 에게 정답을 다시 묻는 방법은
[DAgger](../dagger/README.md) 에서 다룹니다. 머뭇거림처럼 한 step 씩 따라 하기 어려운 시연을 action 묶음으로 배우는 방법은 [ACT](../act/README.md)
에서 다룹니다. 같은 형식으로 모은 SO-101 시연으로 학습한 policy 를 실제 팔에서 실행하고 평가하는 과정은 [Real Robot](../real-robot/README.md) 에서 다룹니다.

시연을 그대로 재생하면 처음의 작은 차이가 남기 때문에, 시연을 학습한 policy 는 지금 보이는 것을 보고 그때그때 action 을 정합니다. 그 학습의 원리는 [Behavior Cloning](../behavior-cloning/README.md) 에서 다룹니다.

## 참고 자료

- LeRobot, [Imitation Learning on Real-World Robots](https://huggingface.co/docs/lerobot/il_robots) — `lerobot-record` 의 설정과 키보드 조작,
  "Tips for gathering data" 의 수집 요령, "Cadence reporting" 의 주기 보고를 봅니다
- LeRobot, [LeRobotDataset v3.0](https://huggingface.co/docs/lerobot/lerobot-dataset-v3) — "Format design" 절의 표·영상·meta 구성과 여러 episode
  를 한 파일에 담는 방식을 봅니다
- LeRobot, [SO-101](https://huggingface.co/docs/lerobot/so101) — leader·follower 팔의 조립과 calibration 절차를 봅니다
- Hugging Face 블로그, [LeRobot Community Datasets](https://huggingface.co/blog/lerobot-datasets) (2025) — "What Makes a Good Dataset?" 절의 사진
  품질·metadata·이름 짓기·task 문장 기준을 봅니다
- [lerobot/svla_so101_pickplace](https://huggingface.co/datasets/lerobot/svla_so101_pickplace) — SO-101 로 모은 pick-and-place episode 50 개의 dataset 입니다. `meta/info.json`
  을 열어 보고, [visualize_dataset](https://huggingface.co/spaces/lerobot/visualize_dataset) Space 에서 영상과 관절 곡선을 함께 봅니다
- Mandlekar et al., [RoboTurk](https://arxiv.org/abs/1811.02790) (2018) — 3.2 절의 키보드·spacemouse·VR·스마트폰 완료 시간 비교를 봅니다
- Zhao et al., [Learning Fine-Grained Bimanual Manipulation with Low-Cost Hardware](https://arxiv.org/abs/2304.13705) (2023) — ALOHA 의
  joint-space mapping 을 고른 이유, 50 Hz 기록, 작업당 시연 50 개를 봅니다
- Mandlekar et al., [What Matters in Learning from Offline Human Demonstrations](https://arxiv.org/abs/2108.03298) (2021) — 4.1 절 Table 1 과 4.2 절 Table 2 의
  시연자 숙련도에 따른 성공률을 봅니다
- Open X-Embodiment Collaboration, [Open X-Embodiment](https://arxiv.org/abs/2310.08864) (2023) — 여러 연구실의 dataset 을 한 형식으로 모은 과정을 봅니다
- Cadene et al., [LeRobot](https://arxiv.org/abs/2602.22818) (2026) — 3.2 절의 LeRobotDataset 설계와 Hub 에 공개된 dataset 의 규모를 봅니다
- [paper2video 논문 해설 영상](https://www.youtube.com/watch?v=57L3o4DuB3k) — 논문 해설 영상을 봅니다
