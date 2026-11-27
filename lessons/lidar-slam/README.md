---
id: lidar-slam
title: LiDAR SLAM
branch: estimation
requires: [particle-filter]
hours: 2
summary: 처음 들어간 건물에서 LiDAR 로 지도를 그리면서 그 지도 위의 자기 위치도 함께 구하는 방법으로, occupancy grid 와 log-odds, scan matching, pose graph 와 loop closure, slam_toolbox 를 다룹니다.
papers:
  - title: "High resolution maps from wide angle sonar"
    authors: Hans P. Moravec, Alberto Elfes
    year: 1985
    url: https://doi.org/10.1109/ROBOT.1985.1087316
  - title: "A Method for Registration of 3-D Shapes"
    authors: Paul J. Besl, Neil D. McKay
    year: 1992
    url: https://doi.org/10.1109/34.121791
  - title: "Globally Consistent Range Scan Alignment for Environment Mapping"
    authors: Feng Lu, Evangelos Milios
    year: 1997
    url: https://doi.org/10.1023/A:1008854305733
  - title: "Real-Time Correlative Scan Matching"
    authors: Edwin B. Olson
    year: 2009
    url: https://doi.org/10.1109/ROBOT.2009.5152375
  - title: "Real-Time Loop Closure in 2D LIDAR SLAM"
    authors: Wolfgang Hess, Damon Kohler, Holger Rapp, Daniel Andor
    year: 2016
    url: https://research.google/pubs/real-time-loop-closure-in-2d-lidar-slam/
  - title: "SLAM Toolbox: SLAM for the dynamic world"
    authors: Steve Macenski, Ivona Jambrecic
    year: 2021
    url: https://doi.org/10.21105/joss.02783
---

# LiDAR SLAM

```animation
lidar-slam-intro
```

로봇을 조종해 사무실 복도를 한 바퀴 돌면서 바퀴 odometry 로 구한 위치에 LiDAR scan 을 차례로 붙여 지도를 그리면, 출발점에 돌아왔을 때
처음 그린 벽과 마지막에 그린 벽이 겹치지 않아 같은 벽이 두 겹으로 그려집니다. 위치가 틀려서 지도가 틀렸으니 지도로 위치를 고치고 싶지만, 그
지도마저 틀린 위치로 그린 것입니다. 지도도 위치도 없이 출발한 로봇은 어떻게 반듯한 지도를 얻을까요?

SLAM(Simultaneous Localization and Mapping)은 지도와 위치를 함께 추정해 이 문제를 풉니다. ROS 2 에서는 `slam_toolbox` 가 ROS 1 에서 쓰던
SLAM package 인 GMapping 을 대신하는 기본 package 가 되었고, 2021 년 논문에는 이 package 로 24,000 m² 넓이 공간의 지도를 실시간으로 만든
사례가 실려 있습니다.

## 지도와 위치의 순환

[Particle Filter](../particle-filter/README.md) 에서 본 AMCL 은 지도가 주어진 상태에서 LiDAR scan 이 지도와 얼마나 잘 맞는지로 위치를
찾습니다. 반대로 scan 을 찍은 자리를 정확히 안다면 각 scan 을 그 자리에 놓고 빛이 벽에 닿아 돌아온 곳을 벽으로 칠하면 지도가 됩니다. 처음 들어간
건물에서는 위치도 지도도 모르니 두 문제가 서로를 필요로 합니다.

| 문제 | 아는 것 | 구하는 것 | 대표 예 |
| --- | --- | --- | --- |
| localization | 지도 | 지도 위의 위치 | AMCL |
| mapping | scan 마다 찍은 위치 | 지도 | 주어진 위치에 scan 을 칠해 occupancy grid 를 만드는 일 |
| SLAM | 센서 값과 odometry 뿐 | 위치와 지도 둘 다 | `slam_toolbox`, Cartographer |

SLAM 은 이 순환을 두 부분으로 나눠 풉니다. front-end 는 odometry 를 출발점 삼아 새 scan 을 바로 앞의 scan 이나 작은 지도 조각에 맞춰
위치를 고치고, 고친 위치로 지도를 늘려 갑니다. 그래도 오차가 조금씩 남기 때문에, 로봇이 예전에 지나간 곳에 다시 왔다는 것(**loop closure**)을
알아차리면 back-end 가 그 정보로 지금까지의 경로 전체를 한꺼번에 다시 맞춥니다.

GMapping 은 SLAM 을 particle filter 로 푸는 방식이라 particle 마다 지도를 하나씩 따로 둡니다. Google 이 만든
SLAM package 인 Cartographer 논문의 저자들은 이 방식이 particle 마다 전체 상태를 저장해야 해서, 3 km 를 걸으며 22,000 m² 를 지도로 그리는 것처럼
큰 공간에서는 자원이 많이 든다고 지적했습니다. 지금 ROS 2 에서 쓰는 `slam_toolbox` 와 Cartographer 는 둘 다 뒤에서 볼 pose graph 방식입니다.

## odometry 오차의 누적

바퀴 odometry 는 바퀴가 몇 바퀴 돌았는지로 이동 거리를 세고, 양쪽 바퀴가 돈 양의 차이로 회전을 셉니다. 바퀴 지름을 1% 크게 알고 있으면
거리도 1% 크게 세어서 60 m 를 달리면 0.6 m 가 어긋납니다.

방향 오차는 달린 거리에 비례해 옆으로 벗어나는 거리를 키웁니다. 회전을 한 번 1° 틀리게 세면 그 뒤로 달리는 거리가 모두 1° 틀어진 방향으로
쌓이므로, 옆으로 벗어나는 거리는 "달린 거리 × sin(방향 오차)" 가 됩니다.

| 방향 오차 | 10 m 뒤 | 20 m 뒤 | 50 m 뒤 |
| --- | --- | --- | --- |
| 0.5° | 0.09 m | 0.17 m | 0.44 m |
| 1° | 0.17 m | 0.35 m | 0.87 m |
| 2° | 0.35 m | 0.70 m | 1.74 m |

50 m 를 달린 뒤 0.5° 방향 오차가 만드는 0.44 m 는 같은 거리에서 바퀴 지름 1% 오차가 만드는 0.5 m 와 비슷한 크기이고, 방향 오차가 1° 만 되어도 이를 넘어섭니다.

아래 그림은 20 m × 10 m 복도를 한 바퀴(60 m) 도는 경우를 계산한 결과입니다. 바퀴 지름을 1% 크게 알고 있고 90° 를 돌 때마다 1° 를 더 돈
것으로 센다고 두면 네 변의 방향이 차례로 0°, 1°, 2°, 3° 씩 틀어지고 길이는 1% 길어집니다. 네 변을 이어 붙이면 로봇은 실제로 출발점에
돌아왔지만 odometry 는 출발점에서 0.78 m 떨어진 곳이라고 계산합니다.

![바퀴 odometry 의 누적 오차. 바퀴 지름을 1% 크게 세고 90° 마다 1° 더 돈 것으로 세며 20 m × 10 m 복도를 한 바퀴(60 m) 돌면, odometry 경로가 출발점에서 0.78 m 떨어진 곳에서 끝나고 같은 벽이 두 겹으로 그려진다](figures/drift-loop.svg)

방향 오차는 지도에도 바로 나타납니다. LiDAR 는 로봇을 중심으로 사방에 빛을 쏴서 거리를 재므로, 로봇의 방향을 1° 틀리게 알면 3 m 앞의
벽 점은 $3 \times \sin 1° \approx 0.052$ m 옆에 찍힙니다. 지도 칸 하나가 5 cm 이면 벽이 한 칸 밀려 그려지고, 멀리 있는 벽일수록 더 많이
밀립니다. odometry 와 IMU 를 [Kalman Filter](../kalman-filter/README.md) 에서 본 `robot_localization` 으로 합치면 오차가 줄지만, 주변을
보지 않고 움직임만 쌓는 한 오차는 계속 커집니다. SLAM 은 LiDAR 가 본 벽의 모양을 기준으로 삼아 이 오차를 고칩니다.

**확인 문제.** 회전을 2° 틀리게 센 뒤 30 m 를 곧게 달렸습니다. odometry 위치는 옆으로 얼마나 벗어나 있을까요?

<details><summary>답 보기</summary>

옆으로 벗어나는 거리는 달린 거리 × sin(방향 오차)이므로 $30 \times \sin 2° = 30 \times 0.0349 \approx 1.05$ m 입니다. 거리를 정확히 셌어도 방향이
틀리면 이만큼 어긋납니다.

</details>

## occupancy grid

LiDAR SLAM 이 그리는 2D 지도는 **occupancy grid** 라는 표입니다. 바닥을 같은 크기의 네모 칸으로 나누고, 칸마다 무언가로 차 있을 확률을
적습니다. 1985 년 Moravec 과 Elfes 가 초음파 센서로 지도를 그릴 때 처음 썼고, 지금은 칸 하나를 5 cm 로 두는 경우가 많습니다(`slam_toolbox`
의 기본 `resolution` 이 0.05 m, Cartographer 논문의 지도도 5 cm). 10 m × 10 m 방을 5 cm 칸으로 나누면 $200 \times 200 = 40{,}000$ 칸이
됩니다.

칸의 확률은 처음에 모두 0.5 로 두고 LiDAR 빛 한 줄(beam)이 들어올 때마다 고칩니다. 빛이 벽에 닿아 돌아온 끝점의 칸은 **반사(hit)** 라 하고,
빛이 지나온 칸은 **통과(miss)** 라 합니다. 반사된 칸에는 무언가 있고 통과한 칸은 비어 있다는 것을 알 수 있지만, 끝점 너머의 칸은 빛이 가지
않았으니 여전히 모릅니다.

![LiDAR 빛 한 줄이 occupancy grid 를 바꾸는 방식. 빛이 통과한 칸에는 −0.41 을, 빛이 반사된 칸에는 +0.85 를 log-odds 로 더하고, 벽 뒤의 칸은 0(모름)으로 둔다](figures/occupancy-ray.svg)

TurtleBot3 의 LiDAR 인 LDS-01 은 1초에 5 바퀴(300 rpm) 돌면서 1° 간격으로 거리 360 개를 재고, 잴 수 있는 거리는 0.12 ~ 3.5 m 입니다. 1초에
빛 $360 \times 5 = 1{,}800$ 줄이 들어오고 3.5 m 를 가는 빛 한 줄은 5 cm 칸을 70 개 지납니다. 1초에 칸을 고치는 횟수가 최대
$1{,}800 \times 70 = 12.6$ 만 번이므로, 칸 하나를 고치는 계산은 가벼워야 합니다.

## log-odds 갱신

같은 칸에 빛이 여러 번 들어오면 증거를 합쳐야 합니다. [Probability & Gaussians](../probability/README.md) 에서 본 Bayes rule 로 합치면 확률의
곱셈과 나눗셈이 섞이는데, 확률을 odds 로 바꾸면 새 증거를 곱하기만 하면 됩니다.

**odds** 는 차 있을 확률을 비어 있을 확률로 나눈 값입니다. 확률이 0.7 이면 odds 는 $0.7 \div 0.3 = 2.33$ 이고, 확률이 0.5 이면 odds 는 1 입니다.

곱셈은 로그를 씌우면 덧셈이 되므로($\ln(a \times b) = \ln a + \ln b$), odds 에 ln 을 씌운 값에는 새 증거를 더하기만 하면 됩니다. 이 값이
**log-odds** $l = \ln \frac{p}{1 - p}$ 입니다. 확률 0.5 는 odds 가 1 이라 log-odds 가 0 이고, 확률이 0.5 보다 크면 양수, 작으면 음수입니다.

반사된 칸에는 차 있을 확률 0.7, 통과한 칸에는 0.4 라는 증거를 줍니다. 이 값은 칸에 저장된 확률이 아니라 빛 한 줄이 주는 증거의 세기이고,
센서마다 사람이 정합니다. 통과의 0.4 는 비어 있을 가능성이 조금 높아졌다는 뜻이라서 한 번으로 비었다고 단정하지 못하고, 여러 번 쌓여야
확률이 내려갑니다. log-odds 로는 반사마다 $\ln(0.7/0.3) = +0.85$ 를, 통과마다 $\ln(0.4/0.6) = -0.41$ 을 더합니다.

아래 표는 사람이 칸 하나에 서 있다가 떠나는 경우를 계산한 것입니다.

| scan | 그 칸에서 일어난 일 | log-odds | 차 있을 확률 |
| --- | --- | --- | --- |
| 0 | 아직 모름 | 0 | 0.50 |
| 1 | 반사 | 0.85 | 0.70 |
| 2 | 반사 | 1.69 | 0.84 |
| 3 | 반사 | 2.54 | 0.93 |
| 4 | 사람이 떠나 빛이 통과 | 2.14 | 0.89 |
| 8 | 통과 (5 번째) | 0.51 | 0.63 |
| 12 | 통과 (9 번째) | −1.11 | 0.248 |

log-odds 는 $p = 1 / (1 + e^{-l})$ 로 확률로 되돌립니다. 세 번 반사된 칸은 0.93 까지 올라가고, 사람이 떠난 뒤에는 빛이 아홉 번 통과해야
지도 저장 도구인 Nav2 map saver 가 비어 있다고 보는 0.25 아래로 내려갑니다. LiDAR 가 1초에 5 바퀴 돌면 1.8 초가 걸립니다.

![한 칸의 occupancy 확률 변화. 0.5 에서 시작한 칸이 반사 3 번에 0.93 까지 오르고, 사람이 떠난 뒤 통과 9 번(5 Hz 면 1.8 초) 만에 free 기준 0.25 아래로 내려간다](figures/logodds-update.svg)

반사와 통과에 주는 값의 크기에 따라 벽이 얼마나 쉽게 생기고 지워지는지가 달라집니다. Cartographer 의 기본값은 반사 0.55, 통과 0.49 로
log-odds 로는 $+0.20$ 과 $-0.04$ 입니다. 반사 한 번이 0.7 일 때보다 약해서, 칸 하나가 map saver 의 차 있음 기준 0.65 를 넘으려면 연달아
네 번 반사되어야 합니다($4 \times 0.20 = 0.80$, 확률 0.69).

그래서 엉뚱하게 나온 측정 한두 번으로는 벽이 생기지 않습니다. 반대로 반사 한 번을 지우려면 통과가 다섯 번 필요해서, 한 번 벽으로 칠한 칸은
잘 지워지지 않습니다.

`slam_toolbox` 는 log-odds 대신 횟수를 셉니다. 칸마다 빛이 통과하거나 반사된 횟수와 그중 반사된 횟수를 세어 둡니다. 앞의 횟수가
`min_pass_through`(기본 2)보다 많은 칸만 칠하는데, 반사된 횟수 ÷ 통과하거나 반사된 횟수가 `occupancy_threshold`(기본 0.1)를 넘으면 차 있음으로,
넘지 않으면 비어 있음으로 칠합니다.

앞의 사람 예에서 세 번 반사되고 아홉 번 통과한 칸은 $3 / 12 = 0.25$ 라 아직 차 있음이고, 통과하거나 반사된 횟수가 30 이 되어 $3 / 30 = 0.1$ 로
떨어져야 비어 있음으로 바뀝니다. 기준이 0.1 로 낮아서 열 번에 한 번보다 자주 반사되는 칸은 벽으로 남습니다.

> **오해** 확률 0.5 인 칸은 반쯤 차 있습니다.
>
> **사실** 0.5 는 처음 값 그대로라서 정보가 없다는 뜻이고, 빛이 한 번도 닿지 않은 칸이 이 값으로 남습니다. ROS 의 `nav_msgs/OccupancyGrid` 는 이런 칸을 −1 로 적고 map saver 는 지도 그림에서 회색으로
> 칠하며, 경로를 계획할 때 이 칸을 빈 곳으로 다룰지 막힌 곳으로 다룰지는 따로 정해야 합니다.

**확인 문제.** 빛이 반사되면 +0.85, 통과하면 −0.41 을 더합니다. 처음 0.5 인 칸에 반사, 반사, 통과가 차례로 들어오면 차 있을 확률은 얼마일까요?

<details><summary>답 보기</summary>

log-odds 는 $0 + 0.85 + 0.85 - 0.41 = 1.29$ 이고, 확률로 되돌리면 $1 / (1 + e^{-1.29}) \approx 0.78$ 입니다. 순서를 바꿔도 더하기라서 결과는 같습니다.

</details>

<details><summary><b>심화: log-odds 갱신식 유도</b></summary>

칸이 차 있는 사건을 $m$, 지금까지의 측정을 $z_{1:t}$ 라고 합시다. 칸의 상태가 정해져 있으면 측정끼리는 서로 독립이라고 가정하고 Bayes rule 을
쓰면, 차 있음과 비어 있음의 확률 비(odds)는 아래처럼 측정 하나씩의 odds 를 곱한 꼴이 됩니다.

$$
\frac{p(m \mid z_{1:t})}{1 - p(m \mid z_{1:t})} = \frac{p(m \mid z_t)}{1 - p(m \mid z_t)} \cdot \frac{p(m \mid z_{1:t-1})}{1 - p(m \mid z_{1:t-1})} \cdot \frac{1 - p(m)}{p(m)}
$$

양변에 log 를 씌우면 곱이 덧셈이 됩니다.

$$
l_t = l_{t-1} + \ln \frac{p(m \mid z_t)}{1 - p(m \mid z_t)} - l_0
$$

$l_0$ 는 측정 전의 log-odds 인데, 처음 확률을 0.5 로 두면 $l_0 = 0$ 이라 마지막 항이 사라집니다. 가운데 항 $p(m \mid z_t)$ 가 "빛이 반사되면 0.7,
통과하면 0.4" 처럼 측정 하나만 보고 칸의 상태를 거꾸로 추정한 값이고, 이 값을 정하는 모델을 inverse sensor model 이라고 합니다. Cartographer 논문의 저자들은
같은 계산을 odds $p / (1 - p)$ 의 곱으로 적고, 결과를 정해 둔 최솟값과 최댓값
사이로 자릅니다(clamp, 구현에서는 0.1 과 0.9).

</details>

## scan matching

LDS-01 이 한 바퀴 도는 0.2 초 사이에 찍은 두 scan 은 거의 같은 벽을 보므로, 새 scan 을 얼마나 옮기고 돌려야 앞의 scan(또는 지금까지 그린
지도)과 겹치는지 찾으면 그 이동이 로봇이 실제로 움직인 양입니다. 이 일을 **scan matching** 이라고 하고, 2D 에서 답은 $\Delta x$, $\Delta y$,
$\Delta\theta$ 세 숫자입니다. odometry 값은 탐색을 시작할 출발점으로 씁니다.

![두 가지 scan matching. ICP 는 새 scan 의 점마다 가장 가까운 점과 짝지어 맞추기를 되풀이하고, correlative scan matching 은 위치 26 × 26, 각도 21 개로 나눈 후보 14,196 개를 모두 점수 매겨 가장 높은 자세를 고른다](figures/scan-matching.svg)

**ICP**(Iterative Closest Point)는 1992 년 Besl 과 McKay 가 3D 형상을 맞추려고 제안한 방법입니다. 새 scan 의 점마다 기준 scan 에서 가장 가까운
점을 짝으로 정하고, 짝끼리의 거리 제곱 합이 가장 작아지는 회전과 이동을 구해 새 scan 을 옮깁니다. 옮기고 나면 짝이 바뀌므로 짝짓기와
옮기기를 변화가 작아질 때까지 되풀이합니다. Besl 과 McKay 가 밝혔듯이 ICP 는 출발점에서 가장 가까운 local minimum 으로 수렴해서, odometry 가
크게 틀려 처음 짝이 엉뚱하게 지어지면 틀린 답에서 멈춥니다.

**correlative scan matching** 은 출발점 둘레의 정해 둔 범위 안에서 후보 자세를 모두 시험해 점수가 가장 높은 것을 고릅니다. 후보 자세마다
scan 의 점을 지도 칸에 대 보고, 점이 놓인 칸이 차 있을수록 점수를 높게 줍니다. 범위 전체를 보므로 odometry 가 조금 틀려도 답을 놓치지
않지만 계산량이 많습니다.

Olson 은 2009 년 논문에서 이런 확률 기반 방식이 계산은 더 들지만 출발점이 부정확해도 더 안정적이라고 보였고, CPU 에서는 해상도를 바꿔 가며
찾아 실시간으로 계산할 수 있게 했습니다. `slam_toolbox` 기본값으로 후보 수를 세면 아래와 같습니다.

| 단계 | 위치 | 각도 | 후보 수 |
| --- | --- | --- | --- |
| 거친 탐색 | ±0.25 m 를 2 cm 간격 → 26 × 26 | ±20° 를 2° 간격 → 21 개 | 14,196 |
| 고운 탐색 | 최고점 둘레 ±1 cm 를 1 cm 간격 → 3 × 3 | ±1° 를 0.2° 간격 → 11 개 | 99 |

거친 탐색에서 후보 14,196 개마다 LDS-01 의 점 360 개를 칸에 대 보면 칸 조회가 약 510 만 번입니다. 위치 범위 0.5 m 는
`correlation_search_space_dimension` 으로 정하고, 각도 범위 ±20° 는 `coarse_search_angle_offset`(0.349 rad)으로 정합니다. 범위를 넓히면
odometry 가 더 많이 틀려도 답을 찾지만 위치 후보 수가 범위의 제곱으로 늡니다.

Cartographer 는 매 scan 을 최근 scan 으로 만드는 작은 지도 조각(submap, scan 90 개가 쌓일 때까지 키움)에 맞춥니다. 이 맞추기는 ICP 처럼 출발점 근처의 local minimum 을
찾기 때문에 좋은 출발점이 필요해서, 저자들은 IMU 로 scan 사이의 회전을 미리 추정해 출발점으로 씁니다.

loop closure 를 찾을 때는 출발점이 크게 틀려 있을 수 있어서 ±7 m, ±30° 의 넓은 범위를 모두 시험합니다. 각도 간격은 가장 먼 점이 한 칸(5 cm)
넘게 움직이지 않을 만큼으로 정해서, 30 m 를 보는 LiDAR 면 $0.05 \div 30 \approx 0.0017$ rad(약 0.1°)입니다. 이 간격으로 모두 시험하면 위치 후보는 $x$, $y$ 각각 14 m ÷ 5 cm + 1 = 281 가지이고, 각도 후보는 60° = 1.047 rad 를 0.00167 rad 로 나눈 약 630 가지라서
전체 후보는 $281 \times 281 \times$ 약 630 으로 5 천만 개에 가깝습니다.

5 천만 개를 하나씩 점수 매기면 느려서 저자들은 branch-and-bound 를 씁니다. 최댓값을 미리 계산해 둔 낮은 해상도 격자에서 후보 묶음의 점수 상한을 먼저 구해, 상한이
지금까지의 최고점보다 낮은 묶음은 통째로 건너뛰는 방법으로, 이 계산을 실시간으로 할 수 있게 했습니다.

scan matching 으로 원리적으로 풀 수 없는 곳도 있습니다. 양쪽 벽이 곧고 나란한 긴 복도에서는 scan 을 복도 방향으로 얼마나 밀어도 벽이 똑같이
겹쳐 점수가 같으므로, scan 으로는 복도 방향의 이동을 알 수 없습니다. 이 방향은 odometry 에 기댈 수밖에 없어서 긴 복도를 지나면 지도가
늘어나거나 줄어들기도 합니다. scan matching 결과를 믿을 수 있는 정도가 이렇게 방향마다 다르기 때문에, `slam_toolbox` 의 scan matcher 는
답과 함께 방향별 불확실성(covariance)을 계산해 뒤에서 볼 pose graph 에 넣습니다.

<details><summary><b>심화: 짝이 정해졌을 때의 회전과 이동</b></summary>

새 scan 의 점 $p_i$ 와 그 짝 $q_i$ 가 정해지면, 오차 $\sum_i \lVert R p_i + t - q_i \rVert^2$ 을 가장 작게 하는 회전 $R$ 과 이동 $t$ 는 되풀이
없이 바로 구할 수 있습니다.

1. 두 점 집합의 중심 $\bar p$, $\bar q$ 를 구하고 각 점에서 중심을 뺍니다
2. $H = \sum_i (p_i - \bar p)(q_i - \bar q)^\top$ 을 SVD(행렬을 회전, 축별 늘림, 회전의 곱으로 나누는 분해)로 $U \Sigma V^\top$ 로 나눕니다
3. $R = V U^\top$, $t = \bar q - R \bar p$ 입니다

회전이 없다면 $t$ 는 짝끼리의 차이 $q_i - p_i$ 의 평균일 뿐입니다. 다만 가장 가까운 점으로 정한 짝은 틀릴 수 있으므로, ICP 는 옮길 때마다
짝을 다시 지어 위 계산을 되풀이합니다.

</details>

## pose graph 와 loop closure

scan matching 으로 고쳐도 scan 사이 이동마다 작은 오차가 남아 계속 쌓입니다. 1997 년 Lu 와 Milios 는 scan 을 지도 하나에 차례로 합치지
말고, scan 마다 찍은 위치를 따로 두고 scan 사이의 상대 위치(scan matching 이나 odometry 로 구한 값)를 모두 보관하자고 제안했습니다.

보관한 상대 위치를 모두 제약으로 삼아 모든 scan 의 위치를 한꺼번에 구합니다. 이 구조를 그래프로 그린 것이 **pose graph** 입니다.

- node 는 scan 을 찍은 순간의 로봇 자세 $(x, y, \theta)$ 입니다. `slam_toolbox` 는 로봇이 0.5 m 를 가거나 0.5 rad(약 29°)를 돌 때마다 node 를 하나
  만듭니다(`minimum_travel_distance`, `minimum_travel_heading`)
- edge 는 두 node 사이의 상대 이동을 잰 값과 그 불확실성입니다. 이웃한 node 사이의 edge 는 scan matching 과 odometry 로 만듭니다
- loop closure 는 로봇이 예전에 지나간 곳에 다시 왔을 때 지금 scan 이 예전 scan 과 겹치는 것을 찾아내, 멀리 떨어진 두 node 를 잇는 edge 를
  하나 더 넣는 일입니다

loop closure edge 가 들어가면 출발점에 돌아왔다는 정보와 odometry 로는 0.78 m 떨어져 있다는 정보가 서로 어긋납니다. 최적화는 edge 마다
어긋남(잰 상대 이동과 node 위치로 계산한 상대 이동의 차)을 제곱해 그 edge 의 분산으로 나눈 값을 모두 더하고, 이 합이 가장 작아지는 node
위치를 찾습니다. 그 결과 어긋남이 고리 위의 모든 edge 에 조금씩 나뉩니다.

![pose graph 의 loop closure. odometry edge 로 이은 node 25 개는 출발점에서 0.78 m 떨어진 곳에서 끝나지만, loop closure edge 를 넣고 최적화하면 어긋남이 모든 edge 에 나뉘어 고리가 닫힌다](figures/pose-graph.svg)

1차원으로 줄이면 손으로 계산할 수 있습니다. 로봇이 복도를 5 m 씩 두 번 갔다가 되돌아왔는데 odometry edge 는 $+5.0$, $+5.0$, $-4.8$, $-4.8$ m
로 쟀다고 합시다. node 의 위치를 출발점부터 차례로 $x_0, x_1, x_2, x_3, x_4$ 라 하면 $x_0 = 0$ 이고, odometry 만 이으면 $x_4$ 는
$5.0 + 5.0 - 4.8 - 4.8 = 0.4$ m 입니다.

그런데 마지막 scan 이 첫 scan 과 겹쳐서 $x_4$ 가 출발점과 같은 자리(0 m)라는 loop closure edge 가 들어왔습니다. 0.4 m 의 어긋남을 나누는
비율은 edge 별 분산으로 정합니다.

| 가정 | 각 edge 가 떠안는 양 | 고친 위치 $x_0 \sim x_4$ |
| --- | --- | --- |
| 다섯 edge 의 분산이 모두 같다 | $0.4 \div 5 = 0.08$ m 씩 | 0, 4.92, 9.84, 4.96, 0.08 |
| loop closure 의 분산이 0 에 가깝다 | odometry edge 넷이 $0.4 \div 4 = 0.1$ m 씩 | 0, 4.9, 9.8, 4.9, 0 |

첫 행에서는 loop closure edge 도 0.08 m 를 떠안아 $x_4$ 가 0 이 아니라 0.08 m 로 고쳐지고, 둘째 행에서는 loop closure edge 가 거의 고쳐지지 않아
$x_4$ 가 0 입니다.

edge 하나가 떠안는 양은 전체 어긋남 × (그 edge 의 분산 ÷ 고리 위 모든 edge 의 분산의 합)입니다. 분산이 큰 측정일수록 많이 고치는 것은
[Kalman Filter](../kalman-filter/README.md) 에서 본 Kalman gain 과 같은 원리입니다.

2D 에서는 각도가 섞여 손으로 풀 수 없어서, 같은 문제(어긋남을 분산으로 나눠 제곱한 합을 가장 작게 하는 node 위치)를 추정값을 조금씩 고치는
반복 계산으로 풉니다. 이 반복 방법에는 Gauss-Newton 과 Levenberg-Marquardt 가 있고, `slam_toolbox` 는 기본으로 Google 의 최적화 library 인
Ceres 에서 Levenberg-Marquardt 설정을 씁니다.

큰 규모에서도 처리가 실시간보다 빠릅니다. Cartographer 논문의 저자들은 1,913 초 동안 걸으며 모은 데이터를 실제 시간 360 초에 처리했고, 데이터 길이보다 5.3 배
빨리 끝났다고 밝혔습니다.

`slam_toolbox` 는 지금 추정한 위치에서 3 m(`loop_search_maximum_distance`) 안에 있는 예전 node 만 loop closure 후보로 봅니다. 후보 가운데
pose graph 에서 이웃한 node 끼리 이어진 묶음(chain)이 node 10 개(`loop_match_minimum_chain_size`) 이상인 것만 남깁니다.

남은 묶음을 8 m 폭(`loop_search_space_dimension`)의 범위에서 지금 scan 과 맞춰 보고, 맞춘 점수가 문턱(거친 단계 0.35, 고운 단계 0.45)을 넘을
때만 edge 를 넣습니다. 추정 위치가 실제와 3 m 넘게 벗어나면 맞는 예전 node 가 후보에 들지 못하므로, 오차가 3 m 를 넘기 전에 예전 장소로 돌아와야
loop closure 를 찾을 수 있습니다.

> **오해** loop closure 는 많이 넣을수록 지도가 좋아집니다.
>
> **사실** 똑같이 생긴 두 복도처럼 서로 다른 장소를 같은 곳으로 잘못 이으면, 그 edge 의 어긋남을 줄이려는 계산이 두 장소 사이의 모든 node 를 이동시켜서 잘못된 loop closure 하나가 지도 전체를 휘게 합니다. 그래서 SLAM
> package 는 점수 문턱과 묶음 크기 같은 조건으로 loop closure 를 깐깐하게 고르고, 틀린 edge 의 영향을 줄이는 방법을 쓰기도 합니다.

**확인 문제.** odometry edge 가 $+3.0$, $+3.0$, $-2.9$, $-2.9$ m 이고, 마지막 node 가 첫 node 와 같은 자리라는 loop closure edge 의 분산이
0 에 가깝습니다. 고친 뒤 첫 번째 odometry edge(+3.0 m)는 얼마가 될까요?

<details><summary>답 보기</summary>

odometry 만 이은 끝 위치는 $3.0 + 3.0 - 2.9 - 2.9 = 0.2$ m 입니다. loop closure 는 거의 고치지 않으므로 odometry edge 넷이 $0.2 \div 4 = 0.05$ m 씩
떠안습니다. 첫 번째 edge 는 $3.0 - 0.05 = 2.95$ m 가 되고, 같은 방식으로 올 때의 edge 는 $-2.9 - 0.05 = -2.95$ m 가 되어 끝 위치가 0 이 됩니다.

</details>

<details><summary><b>심화: pose graph 최적화 식</b></summary>

node $i$ 의 자세를 $\mathbf{x}_i$, edge 가 잰 node $i$ 에서 $j$ 로의 상대 이동을 $\mathbf{z}_{ij}$ 라 하고, 그 불확실성의 역수를 $\Omega_{ij}$
(information matrix)라 합시다. 1차원에서는 $\Omega = 1 / \sigma^2$ 이라 불확실할수록 작습니다. 최적화는 아래 합을 가장 작게 하는 자세들
$\mathbf{x}^*$ 를 찾는 문제이고, $\arg\min$ 은 합을 가장 작게 하는 $\mathbf{x}$ 를 뜻합니다.

$$
\mathbf{x}^* = \arg\min_{\mathbf{x}} \sum_{(i,j)} \mathbf{e}_{ij}^\top \Omega_{ij} \, \mathbf{e}_{ij}, \qquad \mathbf{e}_{ij} = \mathbf{z}_{ij} - (\mathbf{x}_j \ominus \mathbf{x}_i)
$$

$\mathbf{x}_j \ominus \mathbf{x}_i$ 는 지금 자세들로 계산한 $i$ 에서 본 $j$ 의 상대 자세입니다. 1차원에서는 $\ominus$ 가 뺄셈이라, 위 합은
$\sum (x_j - x_i - z_{ij})^2 / \sigma_{ij}^2$ 이 됩니다. 고리 하나에서 이 합을 가장 작게 하면 어긋남이 각 edge 의 $\sigma^2$ 에 비례해 나뉩니다.

2D 에서는 $\ominus$ 에 회전이 들어가 곡선이므로, 지금 추정 근처에서 직선으로 근사(선형화)해 풀고 다시 근사하기를 되풀이합니다(Gauss-Newton).
edge 가 대부분 이웃 node 끼리만 이어져 있어서 근사한 식의 행렬은 거의 0 으로 차 있고, 이렇게 sparse 한 행렬은 푸는 비용이 적게 듭니다. Cartographer 논문의 실험(Xeon E5-1650 3.2 GHz)에서는 node 가 만 개를 넘는 graph 의 최적화 한 번이
약 0.3 초였습니다. `slam_toolbox` 가 Ceres 에서 sparse 구조에 맞는 방식(`SPARSE_NORMAL_CHOLESKY`)을 쓰는 것도 이 때문입니다. 자세한 유도는 Grisetti
등의 graph-based SLAM tutorial 에 있습니다.

Cartographer 논문의 Deutsches Museum 실험에서는 1,913 초 동안 2,253 m 를 걸으며 모은 데이터로 node 11,456 개, edge 35,300 개의 pose graph 를
만들었습니다. 최적화는 node 가 몇 개 추가될 때마다 다시 했고, 한 번에 3 회쯤 반복하는 데 0.3 초가 걸렸습니다.

전체 처리에는 CPU 시간 1,018 초가 들었고 실제 시간은 360 초였습니다. 논문의 CPU 시간은 loop closure 의 scan matching 에 background thread 를
최대 4 개까지 쓴 여러 thread 의 시간을 합친 값이라 실제 시간보다 큽니다.

node 간격은 Cartographer 와 `slam_toolbox` 가 다릅니다. Cartographer 의 기본 `motion_filter` 는 0.2 m 이상 움직이거나 1° 이상 돌았을 때 scan 을
넣으므로, 논문의 설정이 기본값과 같았다면 2,253 ÷ 0.2 ≈ 11,300 으로 node 수와 비슷하고, `slam_toolbox` 의 0.5 m 간격이면 같은 거리에서 node 가 더 적습니다.

</details>

## slam_toolbox 와 Cartographer

ROS 2 에서 쓸 수 있는 2D LiDAR SLAM package 로 `slam_toolbox` 와 Cartographer 가 있고, Nav2 문서는 SLAM 이 필요하면 `slam_toolbox` 를
쓰라고 권합니다.

| 항목 | `slam_toolbox` | Cartographer |
| --- | --- | --- |
| 출발 | SRI 의 오픈소스 SLAM library 인 Open Karto 에서 시작, 2021 년 논문 | Google 의 2016 년 논문 |
| 매 scan 의 scan matching | correlative (거친 탐색 → 고운 탐색) | 최근 scan 으로 키우는 submap(최대 90 개)에 국소 최적화 |
| loop closure 탐색 | correlative, 3 m 안의 예전 node | branch-and-bound, ±7 m · ±30° |
| 칸 갱신 | 반사 비율이 0.1 을 넘으면 차 있음 | odds 곱 (반사 0.55, 통과 0.49) |
| 저장해서 이어 그리기 | pose graph 와 raw scan 을 통째로 저장 | 처리한 submap 저장 |
| 관리 상태 | Nav2 의 SLAM tutorial 이 쓰는 package | 원 저장소는 활발한 관리 없음, ROS fork 는 제한적 관리 |

![slam_toolbox 를 쓴 지도 작성 흐름. /scan 과 odometry 를 받아 0.5 m 또는 0.5 rad 마다 node 를 만들고 pose graph 를 최적화해, /map 은 5 초마다 내고 map → odom tf 는 50 Hz 로 낸다. 다 그린 지도는 map_saver_cli 로 저장해 map_server 와 AMCL 에 넘긴다](figures/slam-toolbox-flow.svg)

`slam_toolbox` 는 `/scan` topic 의 LiDAR 값과 odometry 나 EKF 가 보내는 `odom` → `base_footprint` tf 를 받아서, 지도는 `/map` topic 으로 보내고
고친 위치는 `map` → `odom` tf 로 보냅니다. [ROS 2 Basics](../ros2-basics/README.md) 에서 본 tf2 의 frame 사슬에서 odometry 가 보내는
`odom` → `base_footprint` 는 끊김 없이 이어지지만 오차가 쌓이고, SLAM 이 보내는 `map` → `odom` 이 그 쌓인 오차를 보정합니다. Nav2 의 SLAM
tutorial 은 AMCL 과 map server 를 빼고(`use_localization:=False`) Nav2 를 실행한 뒤 `online_async_launch.py` 로 `slam_toolbox` 를 실행합니다.

기본 설정 파일(`mapper_params_online_async.yaml`)에서 자주 바꾸는 값은 아래와 같습니다.

| parameter | 기본값 | 뜻 |
| --- | --- | --- |
| `resolution` | 0.05 | 지도 칸 한 변의 길이(m) |
| `minimum_travel_distance` | 0.5 | 새 scan 을 node 로 넣는 최소 이동 거리(m) |
| `minimum_travel_heading` | 0.5 | 새 scan 을 node 로 넣는 최소 회전각(rad) |
| `map_update_interval` | 5.0 | `/map` 을 다시 그려 보내는 주기(초) |
| `transform_publish_period` | 0.02 | `map` → `odom` tf 를 보내는 주기(초), 50 Hz |
| `do_loop_closing` | true | loop closure 를 찾을지 여부 |
| `loop_search_maximum_distance` | 3.0 | loop closure 후보로 볼 예전 node 까지의 최대 거리(m) |
| `max_laser_range` | 20.0 | 지도를 칠할 때 쓰는 LiDAR 거리의 상한(m) |

동작 방식은 synchronous 와 asynchronous 가 있습니다. synchronous mode 는 들어온 scan 을 버리지 않고 쌓아 두었다가 차례로 처리하므로, 지도
품질이 중요할 때나 녹화한 데이터를 처리할 때 알맞습니다. asynchronous mode 는 앞의 scan 처리가 끝난 시점에 들어와 있는 새 scan 만 처리해서
loop closure 계산이 오래 걸려도 실시간보다 뒤처지지 않지만, 일부 scan 이 지도에 빠질 수 있습니다. 로봇이 움직이며 위치를 바로 써야 하면
asynchronous 를 씁니다.

## 지도 해상도와 저장

칸 크기를 반으로 줄이면 가로와 세로의 칸 수가 각각 두 배라 칸 수는 네 배가 됩니다. `nav_msgs/OccupancyGrid` 는 칸 하나를 1 byte(int8)로
적으므로, `slam_toolbox` 논문에 나온 24,000 m² 공간의 지도 한 장은 아래 크기가 됩니다.

| 칸 크기 | 칸 수 | `/map` 메시지 하나 |
| --- | --- | --- |
| 10 cm | 240 만 | 약 2.4 MB |
| 5 cm | 960 만 | 약 9.6 MB |
| 2.5 cm | 3,840 만 | 약 38.4 MB |

`/map` 은 `map_update_interval` 마다 통째로 다시 보내므로 칸을 줄이면 보내는 데이터와 메모리가 그만큼 늘고, 같은 지도를 쓰는 AMCL 과 Nav2
의 costmap 도 메모리와 계산이 늡니다. 그런데 칸을 줄여도 벽이 센서보다 정확해지지는 않습니다. ROBOTIS 사양의 LDS-01 거리 정확도는
0.5 ~ 3.5 m 에서 ±5% 라, 3 m 앞 벽까지의 거리는 $\pm 3 \times 0.05 = \pm 0.15$ m 까지 틀릴 수 있습니다. 이 30 cm 폭에 5 cm 칸은 6 개,
2.5 cm 칸은 12 개가 들어가므로 벽 점이 이 폭 안에서 흩어지면 2.5 cm 칸에서는 두 배 많은 칸에 번져 찍힙니다. 1° 방향 오차로 밀리는
5.2 cm($3 \times \sin 1°$)도 2.5 cm 칸으로는 두 칸이 넘습니다.

다 그린 지도는 Nav2 의 map saver 로 저장합니다. Nav2 tutorial 의 명령 `ros2 run nav2_map_server map_saver_cli -f ~/map` 을 실행하면 지도
그림 `map.pgm` 과 설명 파일 `map.yaml` 이 생깁니다. 기본 저장 방식인 trinary 에서 map saver 는 칸의 값(0 ~ 100)을 두 문턱으로 나눠 그림을
세 가지 색으로 칠합니다.

| 칸의 값 | 저장 기준 | pgm 의 밝기 |
| --- | --- | --- |
| 25 이하 | `free_thresh_default` 0.25 | 254 (흰색, 비어 있음) |
| 65 이상 | `occupied_thresh_default` 0.65 | 0 (검은색, 차 있음) |
| 그 사이, 또는 −1 | | 205 (회색, 모름) |

`map.yaml` 에는 그림 파일 이름, 칸 크기 `resolution`, 그림 왼쪽 아래 칸의 지도 좌표 `origin` 과 함께 `occupied_thresh` 와 `free_thresh` 도
적힙니다. 위 저장 기준은 map saver 가 pgm 을 칠할 때만 쓰고, yaml 에 적히는 문턱은 나중에 map server 가 pgm 을 읽을 때 쓰는 다른 값입니다.

trinary 로 저장하면 yaml 에는 `occupied_thresh` 0.65 와 `free_thresh` 0.196 이 고정으로 적힙니다. 저장 기준 0.25 는 yaml 에서 0.196 으로 바뀌어 적힙니다. map server 는
pgm 밝기 $g$ 를 차 있을 정도 $1 - g / 255$ 로 바꿔 문턱과 비교하는데, 254 는 0.004, 205 는 $1 - 205/255 \approx 0.1961$, 0 은 1 입니다.
0.196 은 205 의 0.1961 바로 아래 값이라서 254 만 비어 있음으로, 205 는 모름으로, 0 은 0.65 이상이라 차 있음으로 읽습니다.

이 파일을 Nav2 의 map server 에 `yaml_filename` 으로 넘기면 AMCL 이 그 지도 위에서 위치를 찾습니다.

pgm 에는 칸의 색만 남고 pose graph 는 남지 않으므로, 나중에 지도를 이어 그리거나 고칠 계획이면 `slam_toolbox` 의 `serialize_map` service
로 pose graph 와 raw scan 을 함께 저장해 둡니다. 이 파일을 다시 불러오면 지난번 지도에 이어 그릴 수 있고, AMCL 을 쓰지 않고 `slam_toolbox` 의
localization mode 로 위치를 찾을 수도 있습니다. 다만 `slam_toolbox` README 는 이 localization mode 가 로봇마다 tuning 이 많이 필요하고 좋은
odometry 를 요구한다며, 처음 쓰는 사람에게는 AMCL 을 권합니다.

**확인 문제.** 50 m × 40 m 창고를 5 cm 칸으로 그리면 칸은 몇 개이고, 2.5 cm 로 줄이면 몇 배가 될까요?

<details><summary>답 보기</summary>

5 cm 칸이면 가로 $50 \div 0.05 = 1{,}000$ 칸, 세로 $40 \div 0.05 = 800$ 칸이라 $1{,}000 \times 800 = 80$ 만 칸입니다. 2.5 cm 로 줄이면 가로와
세로가 각각 두 배라 $2 \times 2 = 4$ 배인 320 만 칸이 됩니다.

</details>

## 핵심 질문

답을 열기 전에 자기 말로 먼저 말해 봅니다.

지도와 위치를 따로 구할 수 없는 이유는 무엇이고, odometry 만 쌓으면 지도가 왜 틀어질까요?

<details><summary>답 보기</summary>

지도를 그리려면 위치가 필요하고 위치를 찾으려면 지도가 필요해서 SLAM 은 둘을 함께 추정합니다. odometry 만 쌓으면 방향 오차가 달린 거리에
비례해 옆으로 커져서, 바퀴 지름 1% 와 회전마다 1° 의 오차로도 60 m 고리 끝에서 0.78 m 가 어긋납니다.

</details>

occupancy grid 의 칸은 LiDAR 빛 한 줄마다 어떻게 갱신되고, 확률 0.5 는 무슨 뜻일까요?

<details><summary>답 보기</summary>

칸마다 차 있을 확률을 log-odds 로 적어 두고, 빛이 반사되면 더하고 통과하면 뺍니다. 확률 0.5 는 빈 칸이 아니라 모르는 칸입니다.

</details>

scan matching 은 odometry 를 어떻게 고칠까요?

<details><summary>답 보기</summary>

새 scan 을 앞의 scan 이나 지도에 겹치도록 옮기고 돌려 보고, 그 이동을 로봇이 실제로 움직인 양으로 삼습니다. ICP 는 가장 가까운 점끼리 짝지어
되풀이해 맞추고, correlative 방식은 범위 안의 후보 자세를 모두 점수 매깁니다.

</details>

loop closure 는 쌓인 오차를 어떻게 고칠까요?

<details><summary>답 보기</summary>

pose graph 에서 돌아온 곳을 알아차려 멀리 떨어진 두 node 를 잇는 edge 를 넣으면, 남은 어긋남이 고리 위의 모든 edge 에 분산에 비례해 나뉩니다.
예를 들어 분산이 모두 같은 edge 다섯 개에서는 0.4 m 의 어긋남을 0.08 m 씩 나눠 떠안습니다.

</details>

`slam_toolbox` 로 지도를 그려 저장하고 AMCL 이 쓰게 넘기는 흐름은 어떻게 되고, 칸 크기는 무엇을 바꿀까요?

<details><summary>답 보기</summary>

`slam_toolbox` 가 `/scan` 과 odometry 로 지도를 `/map` 으로 보내고, 다 그린 지도는 `map_saver_cli` 로 pgm·yaml 에 저장해 map server 로 AMCL 에
넘깁니다. 칸 크기를 반으로 줄이면 칸 수가 네 배가 되어 `/map` 의 크기와 계산이 늘지만, 센서의 정확도는 그대로입니다.

</details>

카메라만 단 로봇은 LiDAR 처럼 벽까지의 거리를 바로 잴 수 없어서, 사진 여러 장에서 같은 점을 찾아 triangulation(두 시점에서 본 방향이 만나는
곳으로 거리를 구하는 계산)으로 거리를 구합니다. 경로와 지도를 함께 최적화하는 방식은 LiDAR SLAM 과 같습니다.

다음 강의에서는 카메라로 하는 Visual SLAM 과 카메라에 IMU 를 더한 VIO(Visual-Inertial Odometry)를 다룹니다. 여기서 저장한 지도는 Nav2 가
길을 찾을 때 쓰는 costmap(장애물 둘레를 비용으로 표시한 지도)의 바탕이 되고, 그 지도 위에서 경로를 계획하는 방법은 Path Planning 에서 다룹니다.

## 참고 자료

- Steve Macenski, [slam_toolbox README](https://github.com/SteveMacenski/slam_toolbox) — mode 와 parameter 설명, 기본값은
  [`mapper_params_online_async.yaml`](https://github.com/SteveMacenski/slam_toolbox/blob/humble/config/mapper_params_online_async.yaml) 에 수록
- Nav2, [Navigating while Mapping (SLAM)](https://docs.nav2.org/rolling/tutorials/general_tutorials/navigation2_with_slam/navigation2_with_slam/) —
  Nav2 와 `slam_toolbox` 를 함께 실행하고 지도를 저장하는 공식 tutorial
- Nav2, [Map Saver](https://docs.nav2.org/rolling/configuration_and_development/configuration_guide/core_servers/map_server/configuring_map_saver/) —
  `free_thresh_default`·`occupied_thresh_default` 의 기본값과 뜻
- W. Hess 외, [Real-Time Loop Closure in 2D LIDAR SLAM](https://research.google/pubs/real-time-loop-closure-in-2d-lidar-slam/) (2016) —
  Cartographer 의 submap, odds 갱신, branch-and-bound, Deutsches Museum 실험
- S. Macenski, I. Jambrecic, [SLAM Toolbox: SLAM for the dynamic world](https://doi.org/10.21105/joss.02783) (2021) — 다른 SLAM package 와의
  비교와 synchronous·asynchronous·localization mode
- G. Grisetti 외, [A Tutorial on Graph-Based SLAM](http://www2.informatik.uni-freiburg.de/~stachnis/pdf/grisetti10titsmag.pdf) (2010) — error
  함수, 선형화, sparse 구조를 차례로 유도한 pose graph 최적화 tutorial
- E. Olson, [Real-Time Correlative Scan Matching](https://doi.org/10.1109/ROBOT.2009.5152375) (2009) — 확률 기반 correlative scan matching 과
  CPU 용 multi-resolution 구현, GPU 병렬 구현
- P. Besl, N. McKay, [A Method for Registration of 3-D Shapes](https://doi.org/10.1109/34.121791) (1992) — ICP 를 제안하고 가장 가까운 local
  minimum 으로 수렴한다고 밝힌 원 논문
- F. Lu, E. Milios, [Globally Consistent Range Scan Alignment for Environment Mapping](https://doi.org/10.1023/A:1008854305733) (1997) — scan
  사이의 상대 관계를 모두 제약으로 두고 한꺼번에 푸는 pose graph 방식의 출발점
- H. Moravec, A. Elfes, [High Resolution Maps from Wide Angle Sonar](https://frc.ri.cmu.edu/~hpm/project.archive/robot.papers/1985/al2.html)
  (1985) — occupancy grid 의 원 논문
- ROBOTIS, [LDS-01 사양](https://emanual.robotis.com/docs/en/platform/turtlebot3/appendix_lds_01/) — TurtleBot3 LiDAR 의 거리 범위, 회전 주기,
  각도 간격, 거리 정확도
- Cartographer, [trajectory_builder_2d.lua](https://github.com/cartographer-project/cartographer/blob/master/configuration_files/trajectory_builder_2d.lua)
  와 [pose_graph.lua](https://github.com/cartographer-project/cartographer/blob/master/configuration_files/pose_graph.lua) — submap 크기, 반사·통과
  확률, loop closure 탐색 범위의 기본값
- Nav2, [map_io.cpp](https://github.com/ros-navigation/navigation2/blob/main/nav2_map_server/src/map_io.cpp) — trinary 저장 때 pgm 밝기 254·205·0 과
  yaml 의 `free_thresh` 0.196
