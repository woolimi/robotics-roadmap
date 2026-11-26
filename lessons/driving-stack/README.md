---
id: driving-stack
title: Autonomous Driving Stack
branch: driving
requires: [path-tracking, lidar-perception]
hours: 2
summary: 센서 입력을 핸들·브레이크 명령으로 바꾸는 자율주행차의 module 구성과 NDT localization, Lanelet2 지도, prediction·planning·control, latency budget, SAE level 과 ODD, end-to-end 를 다룹니다.
papers:
  - title: "The Normal Distributions Transform: A New Approach to Laser Scan Matching"
    authors: Peter Biber, Wolfgang Straßer
    year: 2003
    url: https://doi.org/10.1109/IROS.2003.1249285
  - title: "Autoware on Board: Enabling Autonomous Vehicles with Embedded Systems"
    authors: Shinpei Kato et al.
    year: 2018
    url: https://doi.org/10.1109/ICCPS.2018.00035
  - title: "Lanelet2: A High-Definition Map Framework for the Future of Automated Driving"
    authors: Fabian Poggenhans et al.
    year: 2018
    url: https://doi.org/10.1109/ITSC.2018.8569929
  - title: "The Architectural Implications of Autonomous Driving: Constraints and Acceleration"
    authors: Shih-Chieh Lin et al.
    year: 2018
    url: https://doi.org/10.1145/3173162.3173191
  - title: "Planning-oriented Autonomous Driving"
    authors: Yihan Hu et al.
    year: 2023
    url: https://arxiv.org/abs/2212.10156
---

# Autonomous Driving Stack

```animation
driving-stack-intro
```

시속 50 km 로 달리는 차는 1초에 13.9 m 를 가므로, LiDAR 가 앞의 보행자를 잡은 순간부터 브레이크가 걸리기까지 0.3 초만 걸려도 그사이
4 m 넘게 더 나아갑니다. 그 짧은 시간에 차는 지도 위의 자기 위치, 주변 물체가 갈 곳, 자기가 갈 길과 속도를 모두 정하고 핸들과 브레이크
명령까지 만들어야 합니다. 이 일을 어떻게 나눠야 제때 끝낼 수 있을까요?

자율주행차는 이 일을 localization, perception, prediction, planning, control 같은 module 로 나누고, module 마다 정해진 주기로 앞
module 의 결과를 가져와 계산합니다. 이렇게 나눈 소프트웨어 전체를 **autonomous driving stack** 이라고 부릅니다. Shinpei Kato 등이 공개한
Autoware 는 localization 부터 control 까지 모든 module 을 갖춘 오픈소스 stack 으로, 지금은 Autoware Foundation 이 ROS 2 위에서 개발합니다.

이제 Autoware 의 기본 설정값을 예로 module 마다 무엇을 하는지 함께 살펴봅시다.

## 자율주행 stack 의 module

[Autoware 의 설계 문서](https://docs.autoware.org/main/design/autoware-architecture-v1/)는 stack 을 Sensing, Map, Localization,
Perception, Planning, Control, Vehicle Interface 로 나눕니다. module 하나는 ROS 2 node 여러 개로 이루어지고, module 사이에서는 메시지
형식이 정해진 topic 으로 결과를 넘깁니다. Autoware 는 prediction 을 Perception 안에 두지만, 이 강의에서는 하는 일이 달라서 따로 봅니다.

![자율주행 stack 의 module. Sensing, Localization, Perception, Prediction, Planning, Control 이 차례로 이어져 Vehicle 에 명령을 내고, Map 의 point cloud map 은 localization 이, Lanelet2 는 perception·prediction·planning 이 쓴다. Autoware 기본값으로 EKF 는 50 Hz, planning 은 10 Hz, control 은 0.03 초마다 계산한다](figures/stack-pipeline.svg)

module 마다 입력, 출력, 계산 주기는 아래와 같고, 주기는 Autoware 기본 설정 파일의 값입니다. 표에 나오는 **path** 는 차가 지나갈 위치의
점을 이은 것이고, **trajectory** 는 그 점마다 지나는 시각과 속도를 붙인 것입니다. 같은 path 라도 언제 얼마나 빠르게 지나는지에 따라
trajectory 가 달라집니다.

| module | 입력 | 출력 | 계산 주기 |
| --- | --- | --- | --- |
| Sensing | LiDAR, camera, IMU, GNSS 의 원본 | 시각을 맞추고 걸러 낸 point cloud, image | 센서마다 다름 |
| Map | 저장된 지도 파일 | localization 이 쓰는 point cloud 지도, 그 밖의 module 이 쓰는 Lanelet2 지도 | 없음 (저장된 지도) |
| Localization | point cloud, point cloud 지도, IMU·바퀴 속도 | 지도 좌표계의 pose, 속도, 가속도와 각각의 covariance | 50 Hz (`predict_frequency`) |
| Perception | point cloud, image, 자기 위치, 지도 | 주변 물체의 종류·위치·크기·속도, 신호등 색 | 센서 frame 마다 |
| Prediction | 추적한 물체, Lanelet2 지도 | 물체마다 미래 경로 여러 개와 그 확률 (차량은 15 초 앞까지) | 추적 결과가 올 때마다 |
| Planning | 자기 위치, 물체와 예측, 지도, 목적지 | 처음 10 초는 0.1 초 간격인 trajectory (그 뒤는 1 m 이상 간격, 최대 300 m) | 10 Hz (`planning_hz`) |
| Control | trajectory, 자기 위치 | steering 각, 목표 속도·가속도 | 0.03 초마다 (`ctrl_period`) |
| Vehicle Interface | control 의 steering·가속도 명령 | 차량이 받는 형식의 제어 신호, 차의 속도·steering 각 같은 상태 | 차량마다 다름 |

module 은 앞 module 이 끝나기를 기다리지 않고, 각자의 주기에 맞춰 가장 최근에 받은 입력으로 계산합니다.

LiDAR scan 은 1초에 10 번 안팎인데 localization 은 50 Hz 로 pose 를 발행합니다. scan 과 scan 사이를 IMU 와 바퀴 속도로 예측해 채우기
때문이고, 이 예측과 보정은 [Kalman Filter](../kalman-filter/README.md) 에서 본 EKF 가 맡습니다.

planning 이 10 Hz 로 trajectory 를 만드는 사이에 control 은 0.03 초마다 명령을 다시 계산합니다. 느린 층이 목표를 정하면 빠른 층이 그
목표를 더 자주 따라가는 방식이라서, [PID Control](../pid-control/README.md) 에서 본 "학습한 policy 아래의 PID" 와 같은 두 층 구조입니다.

module 사이의 메시지가 정해져 있어서, Autoware 는 localization 의 pose 추정 방법을 LiDAR 기반 NDT(기본값)와 camera 기반 YabLoc 등에서
launch 인자 `pose_source` 하나로 바꿔도 나머지 module 은 그대로 둡니다.

Control 과 Vehicle Interface 사이에는 `vehicle_cmd_gate` 가 있습니다. 자동 주행 module, 외부 조작, 비상 처리에서 온 명령 가운데 하나를 골라
차에 보내고, 가속도·jerk·steering 각의 한계를 넘는 명령은 제한합니다. 고장이 나면 `mrm_handler` 가 정지 동작(MRM, minimal risk maneuver)을
고르고, 그 정지 명령이 비상 입력으로 gate 에 들어와 선택됩니다.

> **오해** planning 이 끝나야 control 이 계산을 시작합니다.
>
> **사실** control 은 planning 을 기다리지 않고 0.03 초마다 계산하고, 새 trajectory 가 오기 전까지는 지난번 trajectory 를 따라갑니다. 새 trajectory 가 0.9 초 넘게 오지
> 않으면(`cyclic_message_timeout_thr_sec`) 진단 메시지에 오류로 보고합니다.

**확인 문제.** planning 이 10 Hz, control 이 0.03 초마다 계산합니다. trajectory 하나가 새로 올 때까지 control 은 몇 번 계산할까요?

<details><summary>답 보기</summary>

planning 은 $1 \div 10 = 0.1$ 초마다 trajectory 를 만들고 $0.1 \div 0.03 \approx 3.3$ 이라서, 같은 trajectory 로 3 ~ 4 번 계산합니다.

</details>

## NDT scan matching 과 localization

차가 차로 안에서 달리려면 자기 위치의 오차가 차로 폭보다 훨씬 작아야 합니다. Autoware 의 localization 문서는 GNSS 만 쓰면 오차가 10 m 쯤이고,
기준국 보정을 받는 RTK-GNSS 나 3D LiDAR 와 point cloud 지도를 쓰면 10 cm 쯤이라고 적습니다. 오차가 10 m 면 옆 차로나 인도 위에 있다고
계산하게 되므로, 건물이 GNSS 신호를 가리는 도심에서는 주로 LiDAR scan 을 지도와 맞춰 봅니다.

미리 차를 몰며 모은 point cloud 를 지도(point cloud map)로 저장해 두고, 지금 LiDAR 가 본 scan 을 이 지도에 겹쳐 가장 잘 맞는 자세를
찾는 일을 **scan matching** 이라고 합니다. [LiDAR SLAM](../lidar-slam/README.md) 에서 본 ICP 는 scan 의 점마다 지도에서 가장 가까운 점을
짝지어 거리를 줄였습니다. 한편 Autoware 가 기본으로 쓰는 **NDT**(Normal Distributions Transform)는 점을 짝짓지 않고, 지도를 일정한 크기의
칸으로 나눈 뒤 칸 안의 지도 점들로 평균과 covariance 를 구해 Gaussian 하나로 만들어 둡니다. 벽이 지나가는 칸의 Gaussian 은 벽을 따라서는
길고 벽에 수직한 방향으로는 얇은 타원 모양입니다.

![NDT scan matching. 지도 point cloud 를 2 m 칸으로 나눠 칸마다 Gaussian 을 두고, 자세가 틀린 LiDAR scan 의 점이 각 칸의 Gaussian 에서 받는 score 를 더한다. σ = 0.1 m 인 칸에서 점이 벽에서 0.3, 0.2, 0.1, 0 m 떨어지면 score 는 0.01, 0.14, 0.61, 1.00 이라, score 가 커지는 쪽으로 자세를 옮기면 scan 이 지도에 맞는다](figures/ndt-matching.svg)

자세 후보가 하나 주어지면 scan 의 점을 모두 그 자세로 옮겨 지도 좌표에 놓고, 점마다 그 점이 들어간 칸의 Gaussian 값을 score 로 삼아
더합니다. 벽에 수직한 방향의 표준편차가 0.1 m 인 칸이라면, 최댓값을 1 로 맞춘 score 는 점이 벽에서 떨어진 거리에 따라 아래처럼 바뀝니다.

| 벽에서 떨어진 거리 | 0.3 m | 0.2 m | 0.1 m | 0 m |
| --- | --- | --- | --- | --- |
| score $e^{-d^2 / (2 \times 0.1^2)}$ | 0.01 | 0.14 | 0.61 | 1.00 |

score 는 자세를 조금 바꿀 때마다 매끄럽게 변하므로, 어느 쪽으로 옮겨야 score 가 커지는지 [미분](../derivatives/README.md) 으로 구할 수
있습니다. NDT 는 **Newton 방법**으로 자세를 고칩니다. 지금 자세에서 score 의 기울기와 그 기울기가 변하는 정도를 재서, score 의 꼭대기가
어디쯤인지 한 번에 어림해 그 자세로 옮기는 방법입니다. 옮긴 자세에서 score 를 다시 계산하기를 되풀이하다가 자세가 거의 바뀌지 않으면 멈춥니다.

σ 가 0.1 m 인
칸에서는 0.5 m 만 틀려도 score 가 $e^{-12.5}$ 로 사실상 0 이고 기울기도 없어서, NDT 를 쓰려면 처음 자세가 어느 정도 맞아야 합니다. 칸을
크게 잡으면 Gaussian 이 넓게 퍼져 더 많이 틀린 자세에서도 기울기를 찾지만, 지도의 세밀한 모양은 뭉개집니다.

Autoware 의 `ndt_scan_matcher` 기본 설정은 아래와 같습니다.

| parameter | 기본값 | 뜻 |
| --- | --- | --- |
| `resolution` | 2.0 m | 지도를 나누는 칸의 한 변 |
| `max_iterations` | 30 | 자세를 고치는 최대 횟수 |
| `trans_epsilon` | 0.01 | 수렴 판정 문턱. 연속한 두 자세의 차이(위치 m·회전 rad 6 성분을 합친 크기)가 이보다 작으면 종료 |
| `critical_upper_bound_exe_time_ms` | 100 ms | matching 이 잘못됐을 가능성을 의심하는 계산 시간의 상한 |
| `particles_num` | 200 | 처음 자세를 찾을 때 시험하는 후보 자세 수 |

맨 처음에는 GNSS 나 사람이 RViz 에서 찍어 준 대략의 자세 주변에서 후보 200 개를 시험해 score 가 가장 높은 자세로 시작하고, 그 뒤로는
EKF 가 예측한 자세에서 출발합니다.

NDT 결과는 표준편차 0.15 m(covariance 0.0225 m²)로 EKF 에 들어가는데, 이 값은 경험으로 정한 고정값입니다. EKF 는 이 covariance 를 센서의
오차 분산, 곧 [Kalman Filter](../kalman-filter/README.md) 의 $R$ 로 씁니다. 값이 작을수록 NDT 결과를 더 믿어 예측한 자세를 많이 고치고, 클수록
예측한 자세를 더 믿습니다. 고정값이라서 matching 이 얼마나 잘 됐는지와 상관없이 같은 크기로 반영합니다.

NDT 결과는 scan 을 찍은 시각보다 늦게 나옵니다. 그래서 Autoware 의 `ekf_localizer` 는 과거 50 step(50 Hz 로 1 초)의 상태를 저장해
두었다가, 늦게 온 결과를 scan 을 찍은 시각의 상태에 맞춰 반영합니다. 센서 메시지의 시각(`header.stamp`)에 처리를 마친 시각이 아니라 센서가
측정한 시각을 적어야 하는 것도 이 때문입니다.

> **오해** score 가 높게 나오면 위치가 맞습니다.
>
> **사실** 벽 하나의 Gaussian 은 벽에 수직한 방향의 위치만 정해 주고, 벽을 따라 미끄러진 자세에서는 score 가 거의 바뀌지 않습니다. 예를 들어
> scan 점이 모두 한 방향의 벽 위에 있으면 벽을 따라 1 m 움직여도 score 는 그대로입니다. 그 방향은 직각으로 놓인 다른 벽이 잡아 주는데, 양쪽 벽이
> 나란히 길게 이어지는 터널이나 고가도로에는 앞뒤 방향을 잡아 줄 모양이 없어서 score 가 높아도 위치가 차의 진행 방향으로 어긋날 수 있습니다.

**확인 문제.** σ = 0.1 m 인 칸들 위에 scan 점 세 개가 있습니다. 자세 A 에서는 점들이 벽에서 0.1, 0.1, 0.2 m, 자세 B 에서는 0, 0.2, 0.3 m
떨어집니다. NDT 는 어느 자세를 고를까요?

<details><summary>답 보기</summary>

위 표의 score 를 더하면 A 는 $0.61 + 0.61 + 0.14 = 1.36$, B 는 $1.00 + 0.14 + 0.01 = 1.15$ 라서 합이 큰 A 를 고릅니다. B 에는 딱 맞는
점이 하나 있지만 나머지 두 점이 많이 벗어나 있습니다.

</details>

<details><summary><b>심화: NDT 의 score 와 Newton 방법</b></summary>

칸 $k$ 에 들어간 지도 점 $\mathbf{y}_1, \dots, \mathbf{y}_m$ 으로 평균과 covariance 를 구합니다. $m$ 이 아니라 $m - 1$ 로 나누는 것은
평균을 같은 점들에서 구했을 때 covariance 가 작게 나오는 쏠림을 바로잡는 통상의 표본 covariance 식이기 때문입니다.

$$
\boldsymbol{\mu}_k = \frac{1}{m}\sum_i \mathbf{y}_i, \qquad \Sigma_k = \frac{1}{m - 1}\sum_i (\mathbf{y}_i - \boldsymbol{\mu}_k)(\mathbf{y}_i - \boldsymbol{\mu}_k)^\top
$$

자세 $\mathbf{p}$ 는 위치 3 성분과 회전 3 성분, 모두 6 개의 수입니다. scan 점 $\mathbf{x}_j$ 를 $\mathbf{p}$ 로 옮긴 점을
$T(\mathbf{p}, \mathbf{x}_j)$ 라고 하고 그 점이 들어간 칸을 $k(j)$ 라고 쓰면, 칸은 옮긴 점의 위치로 정해져 점마다 다릅니다. score 는 점마다 그 칸의
Gaussian 값을 더해 구합니다.

$$
s(\mathbf{p}) = \sum_j \exp\!\left(-\tfrac{1}{2}\,(T(\mathbf{p}, \mathbf{x}_j) - \boldsymbol{\mu}_{k(j)})^\top \Sigma_{k(j)}^{-1} (T(\mathbf{p}, \mathbf{x}_j) - \boldsymbol{\mu}_{k(j)})\right)
$$

$\Sigma_k^{-1}$ 이 방향마다 다른 무게를 주므로, 벽에 수직한 방향으로 벗어나면 score 가 빨리 떨어지고 벽을 따라 벗어나면 천천히 떨어집니다.

Newton 방법은 지금 자세 $\mathbf{p}$ 근처에서 $s$ 를 2차식으로 근사합니다. $\mathbf{g}$ 는 $s$ 의 gradient(6 성분)이고 $H$ 는 두 번 미분한
행렬(Hessian, $6 \times 6$)입니다.

$$
s(\mathbf{p} + \Delta\mathbf{p}) \approx s(\mathbf{p}) + \mathbf{g}^\top \Delta\mathbf{p} + \tfrac{1}{2}\,\Delta\mathbf{p}^\top H\,\Delta\mathbf{p}
$$

이 2차식의 기울기가 0 이 되는 자리가 근사한 꼭대기이고, 그 조건이 $H\,\Delta\mathbf{p} = -\mathbf{g}$ 입니다. 6 개의 식으로 이루어진 연립방정식이라서
풀면 $\Delta\mathbf{p}$ 가 나오고, 자세를 $\Delta\mathbf{p}$ 만큼 고칩니다. Biber 와 Straßer 가 2003 년 2D scan 에 이 방법을 제안했고, Magnusson 등이 2007 년 3D point cloud 로 넓혔습니다.
Autoware 는 3D point cloud 를 matching 하므로 3D 판을 씁니다.

</details>

## HD map 과 Lanelet2

localization 이 쓰는 point cloud 지도에는 점만 있을 뿐 "여기가 차로다", "여기서 서야 한다" 같은 뜻은 없습니다. 차로마다 경계와 연결, 그
차로의 교통 규칙까지 담은 지도를 **HD map**(high-definition map)이라고 부르고, Autoware 는 HD map 형식으로 Lanelet2 를 씁니다.

Lanelet2 는 KIT 의 Poggenhans 등이 2018 년 공개한 지도 형식이자 C++ library 로, 지도를 아래 다섯 가지 요소로 만듭니다.

- point: 3차원 위치가 적힌 점입니다. 위치는 point 에만 적고, 나머지 요소는 모두 point 를 이어 만듭니다
- linestring: point 두 개 이상을 순서대로 이은 선으로, 차선 표시, 연석, 차로의 경계를 나타냅니다
- lanelet: 차가 한 방향으로 움직이는 지도의 가장 작은 구간입니다. 왼쪽 경계 linestring 하나와 오른쪽 경계 linestring 하나로 정해지고, 구간
  안에서는 교통 규칙과 다른 lanelet 과의 연결이 바뀌지 않습니다
- area: 주차장이나 광장처럼 정해진 진행 방향이 없는 구역입니다
- regulatory element: 속도 제한, 신호등, 정지선, 우선 통행 같은 교통 규칙입니다. 그 규칙을 따라야 하는 lanelet 이 이 요소를 참조합니다

![Lanelet2 지도. lanelet A 는 왼쪽 경계와 오른쪽 경계 linestring 두 개로 정해지고, 끝에 신호등과 stop line 이 regulatory element 로 붙어 있다. A 다음에는 직진 lanelet B 와 우회전 lanelet C 가 이어지고, route 는 A 에서 B 로 가는 lanelet 의 순서다](figures/lanelet2-map.svg)

이어지는 lanelet 은 경계의 끝점을 공유하므로, "lanelet A 다음에는 B 와 C 로 갈 수 있다" 는 연결 graph 를 따로 적지 않아도 지도에서 바로
얻습니다. 경계 linestring 이 점선인지 실선인지를 보면 옆 lanelet 으로 차로를 바꿔도 되는지 알 수 있습니다. 위 그림의 lanelet A 를 달리는 차는
끝에 붙은 regulatory element 를 보고, 신호가 빨간색이면 stop line 앞에 서야 한다는 것을 압니다.

Autoware 는 두 지도를 함께 씁니다. point cloud 지도(PCD 파일)는 localization 의 NDT 가 쓰고, Lanelet2 지도는 목적지까지의 route 계산,
behavior planning, 다른 차의 경로 예측, 신호등 위치 찾기에 씁니다. Autoware 의 지도 요구 사항에 따르면 lanelet 마다 앞뒤·좌우 lanelet 과의
연결과 속도 제한·신호등·정지선 같은 규칙이 빠짐없이 들어 있어야 하고, 지도는 차가 달릴 지역 전체를 덮어야 합니다. 목적지까지의 route 는
lanelet 을 node 로 삼은 graph 위의 최단 경로라서, [Path Planning](../path-planning/README.md) 에서 본 graph 탐색으로 구합니다.

HD map 이 있으면 perception 이 매 순간 차선과 규칙을 센서 데이터에서 찾아낼 필요가 없지만, 지도를 만들어야 하고 도로 공사나 차선 변경이 있을
때마다 고쳐야 합니다. 지도가 없는 지역은 달릴 수 없습니다. 자율주행 기능이 동작하도록 설계된 조건을 **ODD**(operational design domain)라고
부르는데, HD map 이 덮는 지역은 그 조건의 하나입니다.

## perception 과 prediction

perception 은 LiDAR 와 camera 로 주변 물체를 찾아 종류·위치·크기·속도를 파악하고, 물체마다 번호(ID)를 붙여 frame 이 바뀌어도 같은 물체로
추적합니다. 물체를 찾고 추적하는 방법은 [LiDAR Perception](../lidar-perception/README.md) 에서 다뤘습니다. Autoware 의 perception 은 분류한
물체 목록과 함께 종류를 몰라도 피해야 할 장애물의 point cloud 를 따로 발행합니다. detector 가 처음 보는 물체를 놓쳐도 planning 이 그
자리의 장애물을 반영할 수 있습니다.

planning 에 필요한 것은 물체의 지금 위치가 아니라, 내 차가 그곳을 지날 때 그 물체가 있을 위치입니다. **prediction** 은 추적한 물체마다
앞으로의 경로를 만들고, 갈 수 있는 경로가 여럿이면 경로마다 확률을 붙입니다. Autoware 의 `map_based_prediction` 은 물체가 올라 있는 lanelet
을 찾은 뒤, 그 lanelet 에서 이어지는 lanelet 마다 경로를 하나씩 만듭니다.

![map 기반 prediction. 10 m/s 로 달리는 차량이 교차로에 다가오면, 이어지는 lanelet 마다 경로를 하나씩 만들고 0.5 초 간격(5 m)으로 미래 위치를 찍는다. 직진 경로의 확률 0.7 과 우회전 경로의 확률 0.3 은 설명을 위해 정한 값이다](figures/map-prediction.svg)

위 그림에서는 교차로 뒤로 이어지는 lanelet 이 직진과 우회전 둘이라 경로도 둘이고, 두 경로의 확률 0.7 과 0.3 은 설명을 위해 정한 값입니다.

Autoware 는 경로마다 점수를 매긴 뒤 합이 1 이 되도록 나눠 확률로 씁니다. 점수는 차로 유지 1.0, 차로 변경 0.3 처럼 행동에 정해 둔 값(차로 변경 중이라고 감지되지 않았을 때의 값)에,
물체가 올라 있는 lanelet 에 얼마나 잘 맞는지를 곱해 구합니다. 차로 변경 0.3 은 옆 차로로 옮겨 가는 경로에 붙는 값으로, 그림의 두 경로에는 나오지 않습니다.

맞는 정도는 차로 중앙에서 옆으로 벗어난 거리를 0.5 m(`sigma_lateral_offset`)로 나눈 값과 차로 방향에서 틀어진 각도를 5 도(`sigma_yaw_angle_deg`)로
나눈 값을 각각 제곱해 더한 뒤, 1 을 그 합으로 나눈 값입니다. 중앙에서 0.5 m 벗어나 5 도 틀어진 차는 $1 \div (1^2 + 1^2) = 0.5$ 이고, 0.25 m 벗어나
똑바로 놓인 차는 $1 \div (0.5^2 + 0) = 4$ 입니다. 정확히 중앙에 차로 방향으로 놓이면 나누는 수가 0 에 가까워져 점수가 아주 커지고(소스는 나누는 수가 $10^{-6}$ 아래로 내려가지 않게 막습니다), 합이 1 이 되도록 나누면
그 lanelet 의 경로가 확률을 거의 다 가져갑니다. 같은 lanelet 에서 갈라지는 직진과 우회전 경로는 이 점수가 같아서 확률도 같습니다.

기본값은 차량의 경로를 15 초 앞까지 0.5 초 간격으로 만들어서, 경로 하나에 점이 $15 \div 0.5 = 30$ 개 찍히고 10 m/s 면
$10 \times 15 = 150$ m 앞까지 갑니다. 보행자는 10 초 앞까지 예측합니다.

> **오해** prediction 은 물체의 지금 속도로 직선을 그어 늘이면 됩니다.
>
> **사실** 교차로나 굽은 길에서 직선으로 늘인 경로는 인도나 건물 쪽으로 뻗습니다. 지도의 차로 모양을 따라가야 다른 차가 실제로 갈 수 있는 곳을 예측할 수 있고, 갈 수 있는 길이 여럿이면 경로도 여럿 만들어야 합니다.

**확인 문제.** 보행자가 1.39 m/s 로 걷습니다. 10 초 앞까지 0.5 초 간격으로 예측하면 경로 하나에 점이 몇 개 찍히고, 마지막 점은 지금
위치에서 몇 m 떨어져 있을까요?

<details><summary>답 보기</summary>

점은 $10 \div 0.5 = 20$ 개이고, 마지막 점은 $1.39 \times 10 = 13.9$ m 떨어져 있습니다.

</details>

## behavior planning 과 motion planning

Autoware 의 planning 은 세 층으로 나뉩니다. mission planning 은 지금 위치에서 목적지까지 거쳐 갈 lanelet 의 순서(route)를 정합니다.

**behavior planning** 은 교통 규칙과 주변 상황을 보고 차로 변경, 교차로 진입, 정지선이나 횡단보도 앞 정지, 길가에 선 차 피해 돌아가기 가운데
무엇을 할지 정합니다. 결과는 1 m 쯤 간격의 점으로 된 path 와 멈출 곳입니다.

**motion planning** 은 이 path 를 따라 시간마다 위치와 속도를 정한 trajectory 를 만듭니다. 승차감을 위해 가속도와 jerk(가속도가 변하는 정도)를
제한하고 앞 장애물과 거리를 두며, 결과는 처음 10 초(`post_resample_time`)를 0.1 초 간격으로, 그 뒤는 1 m 이상 간격으로 최대 300 m 까지 점을 찍어 control 에 넘깁니다.

![planning 의 세 층과 motion planning 이 만든 속도. mission planning 이 lanelet route 를, behavior planning 이 path 와 멈출 곳을, motion planning 이 시간에 따른 속도를 정한다. 30 m 앞 장애물에 5 m 여유를 두고 25 m 에 서려면, 4.17 m/s 에서 1.0 m/s² 로 감속하는 데 8.7 m 가 필요해 16.3 m 에서 감속을 시작한다](figures/planning-layers.svg)

위 그림은 Autoware 기본값으로 계산한 예입니다. 4.17 m/s(15 km/h)는 설정 파일에 적힌 기본 최고 속도이고, 차량과 ODD 에 맞춰 바꾸는 값입니다.
다음 절의 지연 예시는 50 km/h 와 100 km/h 를 쓰므로 두 숫자는 서로 다른 속도이고, 감속 거리를 구하는 식은 속도가 달라도 같습니다. 감속도는 평소 1.0 m/s² 를 쓰되 꼭 필요하면
2.5 m/s² 까지 허용합니다. 장애물 앞에서는 5 m(`stop_margin`)를 두고 서므로, 30 m 앞에 장애물이 있으면 25 m 에 서야 합니다. 4.17 m/s 에서
1.0 m/s² 로 서는 데는 $4.17^2 \div (2 \times 1.0) \approx 8.7$ m 가 필요해서, motion planning 은 $25 - 8.7 = 16.3$ m 에서 감속을
시작하는 속도를 trajectory 에 적습니다. 정지선에서는 정지선 바로 앞(`stop_margin` 0 m)에 서서 1 초(`required_stop_duration_sec`)를 머문 뒤
출발합니다.

| 층 | Autoware 의 구현 | 출력 |
| --- | --- | --- |
| mission planning | `mission_planner` | 목적지까지의 lanelet route |
| behavior planning | `behavior_path_planner`, `behavior_velocity_planner` | path 의 모양(차로 변경·회피)과 멈출 곳(정지선·횡단보도·신호등) |
| motion planning | `motion_velocity_planner`, `velocity_smoother` | 장애물 앞 정지와 감속, 가속도·jerk 한계 안의 속도 |

behavior planning 의 결정은 HD map 의 규칙과 prediction 결과에서 나옵니다. 보행자의 예측 경로가 횡단보도를 지나면 횡단보도 앞에 서고, 옆
차로 차량의 예측 경로가 내 차의 경로와 같은 시각에 겹치면 차로를 바꾸지 않습니다.

> **오해** planning 은 장애물에 부딪히지 않는 경로 하나를 찾는 일입니다.
>
> **사실** 부딪히지 않는 경로라도 정지선을 넘거나 반대 차로로 가면 안 되고, 다른 차가 움직이므로 같은 경로라도 언제 지나는지에 따라 안전이 달라집니다. 그래서 planning 은 경로가 아니라 trajectory 를 만듭니다.

**확인 문제.** 4.17 m/s 로 가다가 30 m 앞에 장애물이 나타나 2.5 m/s² 로 감속해야 합니다. 5 m 를 두고 서려면 몇 m 지점에서 감속을 시작해야 할까요?

<details><summary>답 보기</summary>

서는 데 $4.17^2 \div (2 \times 2.5) \approx 3.5$ m 가 필요하고, 설 곳은 $30 - 5 = 25$ m 라서 $25 - 3.5 = 21.5$ m 에서 감속을 시작합니다.

</details>

## control

control 은 trajectory 를 실제 차의 steering 각과 목표 가속도로 바꿉니다. Autoware 의 `trajectory_follower` 는 좌우 방향을 맡는 lateral
controller 와 앞뒤 방향을 맡는 longitudinal controller 를 0.03 초마다 계산합니다. lateral controller 는 기본이 MPC 이고 pure pursuit 로 바꿀
수 있는데, 두 방법은 [Path Tracking](../path-tracking/README.md) 에서 다뤘습니다. longitudinal controller 는 목표 속도와 실제 속도의 오차로
가속도를 정하는 PID 입니다.

| parameter | 기본값 | 뜻 |
| --- | --- | --- |
| `ctrl_period` | 0.03 초 | control 을 계산하는 주기 |
| `mpc_prediction_horizon` × `mpc_prediction_dt` | 50 × 0.1 초 | MPC 가 미래를 예측하는 길이 5 초 |
| `input_delay` | 0.24 초 | steering 명령이 실제 바퀴 각도에 반영되기까지의 지연 |
| PID `kp`, `ki`, `kd` | 1.0, 0.1, 0.0 | 속도 오차에 곱하는 gain |
| `delay_compensation_time` | 0.1 초 | 가속·감속 명령의 지연 |

차의 steering 은 명령을 받자마자 돌지 않습니다. 50 km/h(13.89 m/s)에서 0.24 초면 $13.89 \times 0.24 \approx 3.3$ m 를 가므로, 지금 상태로
steering 을 계산하면 그 명령은 3.3 m 앞 지점에서야 바퀴에 반영돼 커브마다 바퀴가 늦게 꺾입니다. 그래서 Autoware 의 MPC 는 지금 상태에서 0.24 초
동안 차가 움직인 결과인 0.24 초 뒤의 상태를 먼저 예측하고, 그 상태에서 출발해 steering 을 계산합니다. 이렇게 하면 명령이 바퀴에 반영되는 시점의
차 상태와 계산에 쓴 상태가 맞습니다.

## latency budget

센서가 물체를 본 순간부터 그에 맞는 명령이 바퀴에 반영될 때까지 걸리는 시간을 pipeline 의 **latency**(지연)라고 합니다. 그동안 차는 원래
속도 그대로 달리므로 지연 동안 간 거리는 속도 × 지연입니다. 허용할 수 있는 지연의 총량을 정해 두고 단계마다 나눠 준 것을
**latency budget** 이라고 합니다.

![pipeline 지연 동안 차가 가는 거리. 거리는 속도 × 지연이라 30, 50, 100 km/h 마다 직선이 된다. 50 km/h 에서 0.1 초면 1.39 m, 0.33 초면 4.6 m, UniAD 한 frame 인 0.56 초면 7.7 m 를 간다](figures/latency-distance.svg)

Lin 등은 2018 년 논문 2.4 절에서 자율주행 system 이 사람보다 빨리 반응해야 한다고 보고, 논문이 인용한 사람의 반응 시간 두 가지를 듭니다.
하나는 사람이 할 수 있는 가장 빠른 동작의 100 ~ 150 ms 이고, 다른 하나는 운전 중 브레이크 반응으로 Johansson 과 Rumar(1971)의 연구를 인용한
600 ms(끼어들 상황을 예상하고 있을 때)와 850 ms(예상하지 못했을 때)입니다. 앞의 값은 자극을 보고 곧바로 몸을 움직이는 단순 반응이고 뒤의 값은
상황을 알아채고 판단해 브레이크를 밟기까지라서 서로 다릅니다.

저자들은 system 이 이 가장 빠른 사람의 반응보다 빨라야 한다는 이유로 처리 지연을 100 ms 안으로, 계산 주기를 100 ms 이하(1초에 10 번 이상)로
잡았습니다.

지연은 한 단계에서만 생기지 않습니다. 브레이크를 밟아야 하는 상황의 지연을 단계별로 나눈 아래 표는 측정값이 아니라 단계마다 허용한 최대 지연,
곧 latency budget 입니다. perception·prediction·planning 몫은 Lin 등이 제시한 처리 지연 상한 100 ms 를 이 세 module 에 통째로 가져다 쓴 가정입니다.
planning 이 10 Hz 라서 결과를 기다리는 시간은 따로 더하지 않고, 세 module 의 처리와 그 기다림을 합쳐 100 ms 안에 끝난다고 가정합니다. 처리 시간과
기다림을 따로 재면 더 길어질 수 있습니다. 나머지는 주기와 Autoware 기본값에서 나옵니다.

| 단계 | 최대 지연 | 근거 |
| --- | --- | --- |
| LiDAR 가 그 방향을 다시 볼 때까지 | 100 ms | 1초에 10 바퀴 도는 LiDAR 라 $1 \div 10$ 초 |
| perception·prediction·planning 처리 | 100 ms | 가정 (Lin 등의 처리 지연 상한을 세 module 몫으로 가져다 씀) |
| control 의 다음 계산까지 | 30 ms | `ctrl_period` |
| 브레이크가 실제로 걸리기까지 | 100 ms | longitudinal controller 의 `delay_compensation_time` |
| 합 | 330 ms | |

50 km/h 에서 330 ms 면 $13.89 \times 0.33 \approx 4.6$ m 를 브레이크 없이 지나갑니다. 그 뒤 2.5 m/s² 로 감속하면 서는 데
$13.89^2 \div (2 \times 2.5) \approx 38.6$ m 가 더 들어서, 물체를 보고 서기까지 43.2 m 가 필요합니다. 속도가 두 배인 100 km/h 에서는 지연
동안 간 거리가 9.2 m 로 두 배가 되고, 감속 거리는 154 m 로 네 배가 됩니다.

Lin 등은 평균 지연이 아니라 99.99 percentile 같은 꼬리 지연(tail latency)으로 판단해야 한다고 강조합니다. 평균이 80 ms 여도 1 만 번에 한 번
300 ms 가 걸리면, 10 Hz 로 1 시간 달리는 동안 36,000 번 계산하므로 그런 일이 3 ~ 4 번 생깁니다. 그 논문의 측정에서도 multicore CPU 의
localization 은 평균 지연으로는 기준을 맞췄지만 꼬리 지연으로는 맞추지 못했습니다.

> **오해** LiDAR 가 10 Hz 이고 planning 도 10 Hz 이므로 지연은 0.1 초입니다.
>
> **사실** 주기는 결과가 얼마나 자주 나오는지이고, 지연은 그 결과가 얼마나 오래된 scan 으로 계산됐는지입니다. 두 단계가 각각 100 ms 가 걸려도,
> 앞 단계가 다음 scan 을 처리하는 동안 뒤 단계가 앞 scan 의 결과를 처리하면(pipelining) 결과는 0.1 초마다 나와 1초에 10 번이지만 결과 하나의 지연은
> 100 + 100 = 200 ms 입니다. 단계가 셋이면 300 ms 라서, 10 Hz 로 나온 planning 결과가 0.3 초 전의 scan 으로 계산한 것일 수 있습니다.

**확인 문제.** 100 km/h 로 달리는 차의 pipeline 지연이 0.2 초입니다. 지연 동안 차는 몇 m 를 갈까요?

<details><summary>답 보기</summary>

100 km/h 는 $100 \div 3.6 \approx 27.78$ m/s 라서 $27.78 \times 0.2 \approx 5.6$ m 입니다.

</details>

## SAE level 과 ODD

SAE International 의 표준 J3016 은 주행 중 사람과 system 이 무엇을 나눠 맡는지에 따라 자율주행 기능을 level 0 ~ 5 로 나눕니다. 용어는 네 가지입니다.

- **DDT**(dynamic driving task): 운전 중 해야 하는 일 전체로, 차를 가속·제동·조향하는 일과 OEDR 로 이루어집니다
- **OEDR**(object and event detection and response): 주변 물체와 사건을 알아채고 대응하는 일입니다
- **fallback**: 무언가 잘못됐을 때 차를 안전하게 처리하는 일로, J3016 은 DDT 밖에 따로 둡니다
- **ODD**: 앞에서 본 대로 기능이 동작하도록 설계된 조건입니다

아래 표는 카네기멜런 대학 Koopman 의 J3016 해설을 따라 level 마다 맡는 일을 정리했습니다.

| level | 이름 | system 이 맡는 일 | 사람이 맡는 일 |
| --- | --- | --- | --- |
| 0 | No Driving Automation | 없음 (자동 긴급 제동처럼 잠깐만 개입하는 기능도 level 0) | DDT 전체 |
| 1 | Driver Assistance | ODD 안에서 속도와 조향 중 하나 | 나머지 DDT 전부 |
| 2 | Partial Driving Automation | ODD 안에서 속도와 조향 둘 다 (OEDR 은 일부만) | system 이 알아채지 못하는 사건을 알아채고 직접 운전해 대응 |
| 3 | Conditional Driving Automation | ODD 안에서 DDT 전체 | 평소에는 운전하지 않다가 개입 요청이나 명백한 고장이 나면 fallback 을 직접 수행 |
| 4 | High Driving Automation | ODD 안에서 DDT 와 fallback 전체 | ODD 안에서는 없음 |
| 5 | Full Driving Automation | 제한 없는 ODD 에서 DDT 와 fallback 전체 | 없음 |

level 2 의 system 은 속도와 조향을 맡지만 OEDR 은 일부만 하므로, 사람이 주변을 계속 살피다가 system 이 알아채지 못한 사건에 직접 대응합니다.
level 3 부터 system 이 DDT 전체를 맡지만 fallback 은 level 3 에서는 사람이, level 4 부터는 system 이 맡습니다. 이 차이가 level 3 과 4 를
가릅니다.

ODD 에는 지역뿐 아니라 도로 종류, 속도 범위, 날씨, 밝기, 차선 상태, HD map 이 있는지 같은 조건이 모두 들어갑니다. Mercedes-Benz 의 DRIVE
PILOT 은 level 3 기능으로, 독일 아우토반의 오른쪽 차로에서 앞차를 따라 달릴 때 95 km/h 까지 동작합니다. 처음에는 정체 구간에서 60 km/h
까지만 동작했는데, 2024 년 12 월 독일 연방자동차청(KBA)이 95 km/h 까지 승인했고, Mercedes 는 이 조건이면 13,191 km 길이의 독일 아우토반
전체에서 쓸 수 있다고 밝혔습니다. 운전자는 요청을 받으면 바로 운전을 넘겨받아야 하고, 응답이 없으면 system 이 뒤따르는 차가 대응할 수 있게
차를 세웁니다.

ODD 를 벗어나거나 고장이 나서 더 달릴 수 없을 때 차를 세워 사고 위험을 줄인 상태를 J3016 은 **MRC**(minimal risk condition)라고 부릅니다.
Autoware 에서는 `mrm_handler` 가 고른 정지 동작(emergency stop, comfortable stop, pull over)이 차를 이 상태로 세우고, 그 명령은 앞에서 본
`vehicle_cmd_gate` 를 거쳐 차에 전달됩니다.

엔지니어에게 ODD 는 요구 사항의 출발점입니다. 최고 속도를 정하면 앞 절의 latency budget(허용 지연 총량)과 센서가 봐야 할 거리가 따라 정해집니다. 달릴
지역을 정하면 HD map 을 만들 범위가 정해지고, 비나 밤까지 포함하면 써야 할 센서와 검증할 장면이 늘어납니다.

> **오해** level 숫자가 높을수록 더 안전한 차입니다.
>
> **사실** J3016 은 누가 무엇을 맡는지를 나누는 용어 표준이고 안전 기준이 아닙니다. Koopman 은 해설에서, 운전자 감시 system 이 허술한 level 2 차는 운전자가 방심하는 탓에 level 1 차보다 사고가 더 많을 수도 있다고
> 짚습니다.

## modular 와 end-to-end

지금까지 본 stack 은 사람이 module 을 나누고 module 사이에 주고받을 것을 정한 **modular** 구조입니다. 물체 목록, 예측 경로, trajectory 처럼
interface 가 정해져 있어서 module 마다 따로 만들고 시험할 수 있고, 차가 이상하게 움직이면 어느 module 의 출력이 틀렸는지 찾아볼 수 있습니다.

대신 앞 module 이 버린 정보는 뒤 module 이 쓸 수 없습니다. perception 이 box 목록만 넘기면 흐릿한 물체나 보행자의 몸 방향처럼 box 로 정리되지
않은 단서는 planning 까지 오지 않고, 앞 module 의 오차는 뒤로 갈수록 쌓입니다.

또 module 마다 detection 정확도나 예측 오차 같은 자기 기준으로 학습하므로, 그 기준이 좋아져도 운전이 나아진다는 보장이 없습니다.

**end-to-end** 방식은 센서 입력에서 경로까지를 network 하나로 잇고, 최종 경로로 계산한 loss 로 전체를 함께 학습합니다. Hu 등이 2023 년
CVPR 에서 발표한 UniAD 는 tracking, online mapping(차로와 횡단보도를 camera 영상에서 추정), 움직임 예측, occupancy 예측(주변 공간의 칸이 앞으로
차 있을지 예측), planning 을 한 network 안에 두고, 사람이 정한 box 목록 대신 학습한 vector 로 다음 부분에 정보를 넘깁니다. 논문은 이 vector 를
query 라고 부르고, 물체 하나나 자기 차 같은 대상 하나에 대한 정보를 담습니다. 예를 들어 TrackFormer 가 물체마다 만든 query 는 MotionFormer 로
들어가 그 물체의 미래 경로를 예측하는 데 쓰입니다.

![modular stack 과 end-to-end. modular stack 은 perception, prediction, planning, control 이 box 목록·경로·trajectory 같은 사람이 정한 interface 로 이어진다. UniAD 는 camera 6 대의 영상을 BEV feature 로 바꾼 뒤 TrackFormer, MapFormer, MotionFormer, OccFormer, Planner 를 network 하나로 잇고, planning 의 loss 로 전체를 함께 학습한다](figures/modular-vs-e2e.svg)

UniAD 는 camera 영상만으로 위에서 내려다본 feature(BEV, bird's-eye view)를 만들고, HD map 대신 MapFormer 가 차로와 횡단보도를 camera 영상에서
추정합니다. nuScenes dataset 에서 3 초 앞까지의 계획 경로를 사람이 실제로 운전한 경로와 비교한 결과는 아래와 같습니다. L2 는 1, 2, 3 초 시점에서
잰 두 경로의 위치 차이를 평균한 값이고, 충돌률은 계획한 경로가 다른 물체와 겹친 비율입니다.

| 방법 | 평균 L2 | 평균 충돌률 |
| --- | --- | --- |
| ST-P3 (이전 camera 기반 end-to-end) | 2.11 m | 0.71% |
| UniAD | 1.03 m | 0.31% |

대신 UniAD 는 A100 GPU 한 장에서 1초에 1.8 frame 을 처리하므로 한 frame 에 $1 \div 1.8 \approx 0.56$ 초가 걸립니다. 이는 Lin 등의 기준
100 ms 의 다섯 배가 넘고, 그동안 50 km/h 의 차는 $13.89 \times 0.56 \approx 7.7$ m 를 갑니다.

> **오해** nuScenes 의 L2 가 작으면 운전을 잘하는 것입니다.
>
> **사실** 이 평가는 기록된 주행 장면에서 계획 경로를 사람의 경로와 비교할 뿐, 계획대로 차를 움직였을 때 장면이 어떻게 바뀌는지는 보지 않습니다(open-loop 평가). Li 등은 2024 년, nuScenes 데이터의 73.9% 가 직진
> 장면이라서 주변을 거의 보지 않고 내 차의 속도·가속도·방향 같은 ego status 만으로 경로를 이어 붙여도 L2 가 작게 나온다는 것을 보였습니다. 실제 운전 능력은 계획대로 움직인 결과가 다음 입력으로 돌아오는 closed-loop simulation 이나 실차 시험으로 확인해야 합니다.

두 방식의 경계는 뚜렷하지 않습니다. Autoware 의 detection 도 학습한 network 이고, UniAD 도 network 안에 tracking·mapping·예측 부분을 따로 두고
각각의 정답으로 함께 학습합니다. 어디까지를 학습으로 잇고 어디에 사람이 읽을 수 있는 interface 와 규칙을 남길지는 설계에서 고를 문제입니다.

## 핵심 질문

답을 열기 전에 자기 말로 먼저 말해 봅니다.

자율주행 stack 은 어떤 module 로 나뉘고, module 은 어떤 박자로 계산할까요?

<details><summary>답 보기</summary>

sensing, localization, perception, prediction, planning, control 로 나뉘고, module 마다 정해진 메시지를 각자의 주기로 주고받습니다.
Autoware 기본값으로 localization 은 50 Hz, planning 은 10 Hz 로 결과를 내고, control 은 0.03 초마다 계산합니다.

</details>

NDT 는 어떻게 지도 위의 자기 위치를 찾고, Lanelet2 지도는 무엇을 담고 있을까요?

<details><summary>답 보기</summary>

NDT 는 지도를 2 m 칸의 Gaussian 으로 바꿔 LiDAR scan 의 score 가 가장 큰 자세를 찾고, EKF 로 IMU·바퀴 속도와 합칩니다.
Lanelet2 지도는 차로의 경계·연결·교통 규칙을 담아 prediction 과 planning 이 씁니다.

</details>

planning 은 어떤 세 층이고, pipeline 지연은 정지 거리를 얼마나 늘릴까요?

<details><summary>답 보기</summary>

planning 은 route 를 정하는 mission, 무엇을 할지 정하는 behavior, 시간마다 속도를 정하는 motion 의 세 층입니다.
pipeline 지연은 속도 × 지연만큼 정지 거리를 늘려서, 50 km/h 에서 330 ms 면 4.6 m 가 더해집니다.

</details>

SAE level 과 ODD 는 각각 무엇을 정할까요?

<details><summary>답 보기</summary>

SAE level 은 DDT 와 fallback 을 사람과 system 이 어떻게 나누는지를 정하고, ODD 는 기능이 동작하도록 설계된 조건을 정합니다.

</details>

modular stack 과 UniAD 같은 end-to-end 방식은 무엇이 다를까요?

<details><summary>답 보기</summary>

end-to-end 방식은 module 사이의 정보 손실을 줄이지만, UniAD 는 한 frame 에 0.56 초가 걸려서 지연과 검증이 과제로 남습니다.
modular 는 interface 가 정해져 있어 module 마다 시험하고 틀린 곳을 찾을 수 있지만, 앞 module 이 버린 정보는 뒤에서 쓸 수 없습니다.

</details>

UniAD 는 사람이 운전한 기록을 정답으로 삼아 network 를 학습합니다. 사람의 시연을 정답 삼아 policy 를 학습하는 이 방법을 behavior cloning
이라고 하는데, 1989 년의 ALVINN 이 이미 카메라 영상과 거리 센서 값만으로 차의 핸들 방향을 냈습니다. 이 방법과, 학습한 policy 가 시연에 없던
상황에서 점점 어긋나는 이유는 robot learning 트리의 [Behavior Cloning](../behavior-cloning/README.md) 에서 다룹니다.

## 참고 자료

- Autoware Documentation, [Autoware architecture](https://docs.autoware.org/main/design/autoware-architecture-v1/) — module 구성과
  [Localization](https://docs.autoware.org/main/design/autoware-architecture-v1/components/localization/)·[Planning](https://docs.autoware.org/main/design/autoware-architecture-v1/components/planning/)·[Map](https://docs.autoware.org/main/design/autoware-architecture-v1/components/map/)
  component 의 입출력과 요구 사항
- Autoware, [`map_based_prediction`](https://github.com/autowarefoundation/autoware_universe/tree/main/perception/autoware_map_based_prediction)·[`vehicle_cmd_gate`](https://github.com/autowarefoundation/autoware_universe/tree/main/control/autoware_vehicle_cmd_gate)·[`mrm_handler`](https://github.com/autowarefoundation/autoware_universe/tree/main/system/autoware_mrm_handler) —
  prediction 의 경로·확률 계산, 명령 선택과 제한, 정지 동작 선택의 README 와 기본 설정
- Autoware, [`ndt_scan_matcher.param.yaml`](https://github.com/autowarefoundation/autoware_core/blob/main/localization/autoware_ndt_scan_matcher/config/ndt_scan_matcher.param.yaml) —
  parameter 마다 뜻을 주석으로 단 NDT 기본 설정 파일
- Kato et al., [Autoware on Board](https://doi.org/10.1109/ICCPS.2018.00035) (2018) — Autoware 의 module 구성과 embedded 보드에서의 실행 지연
- Biber & Straßer, [The Normal Distributions Transform](https://doi.org/10.1109/IROS.2003.1249285) (2003) — 2D scan 을 칸별 Gaussian 으로 바꿔
  점의 짝 없이 matching 하는 NDT 원 논문. 3D 판은 Magnusson 등의 [Scan registration for autonomous mining vehicles using 3D-NDT](https://doi.org/10.1002/rob.20204) (2007)
- Poggenhans et al., [Lanelet2](https://www.mrt.kit.edu/z/publ/download/2018/Poggenhans2018Lanelet2.pdf) (2018) — point·linestring·lanelet·area·regulatory
  element 의 정의와 지도의 층 구조
- Lin et al., [The Architectural Implications of Autonomous Driving](https://doi.org/10.1145/3173162.3173191) (2018) — 2.4 절의 100 ms·10 Hz
  지연 기준과 그 근거인 사람의 반응 시간, tail latency 로 평가해야 하는 이유
- Philip Koopman, [SAE J3016 User Guide](https://users.ece.cmu.edu/~koopman/j3016/index.html) — J3016 의 level, DDT, OEDR,
  fallback, ODD, MRC 정의 해설과 흔한 오해
- heise, [Autonomous driving: Mercedes is allowed to drive up to 95 km/h](https://heise.de/-10209142) (2024) — DRIVE PILOT 의 95 km/h 승인과
  오른쪽 차로·앞차 조건, 운전자가 응답하지 않을 때의 정지
- electrive, [Mercedes receives approval for new autonomous system in Germany](https://www.electrive.com/2024/12/17/mercedes-receives-approval-for-new-autonomous-system-in-germany) (2024) —
  13,191 km 아우토반 전체라는 사용 범위
- Hu et al., [Planning-oriented Autonomous Driving](https://arxiv.org/abs/2212.10156) (2023) — UniAD 논문. 표 7 의 planning 결과와 부록 표 13 의
  실행 속도
- Li et al., [Is Ego Status All You Need for Open-Loop End-to-End Autonomous Driving?](https://arxiv.org/abs/2312.03031) (2024) — nuScenes
  open-loop planning 평가의 한계 분석
- [paper2video 논문 해설 영상](https://www.youtube.com/watch?v=LEnR8GL6sf4) — 이 강의의 논문 해설 영상
