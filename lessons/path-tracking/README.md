---
id: path-tracking
title: Path Tracking
branch: navigation
requires: [path-planning, pid-control]
hours: 2
summary: planner 가 그린 경로를 따라가도록 매 주기 직진·회전 속도를 정하는 controller 를 다룹니다. differential drive·bicycle kinematics, pure pursuit 와 lookahead, Stanley, MPC, Nav2 의 DWB·RPP·MPPI 를 봅니다.
papers:
  - title: "Implementation of the Pure Pursuit Path Tracking Algorithm"
    authors: R. Craig Coulter
    year: 1992
    url: https://www.ri.cmu.edu/publications/implementation-of-the-pure-pursuit-path-tracking-algorithm/
  - title: "The Dynamic Window Approach to Collision Avoidance"
    authors: Dieter Fox, Wolfram Burgard, Sebastian Thrun
    year: 1997
    url: https://doi.org/10.1109/100.580977
  - title: "Stanley: The Robot that Won the DARPA Grand Challenge"
    authors: Sebastian Thrun, Mike Montemerlo, Hendrik Dahlkamp, David Stavens, et al.
    year: 2006
    url: https://doi.org/10.1002/rob.20147
  - title: "Aggressive Driving with Model Predictive Path Integral Control"
    authors: Grady Williams, Paul Drews, Brian Goldfain, James M. Rehg, Evangelos A. Theodorou
    year: 2016
    url: https://doi.org/10.1109/ICRA.2016.7487277
  - title: "Regulated Pure Pursuit for Robot Path Tracking"
    authors: Steve Macenski, Shrijit Singh, Francisco Martín, Jonatan Ginés
    year: 2023
    url: https://arxiv.org/abs/2305.20026
---

# Path Tracking

```animation
path-tracking-intro
```

Nav2 에서 목표를 찍으면 planner 가 지도 위에 경로를 그려 주지만, 로봇이 받는 명령은 직진 속도와 회전 속도 두 숫자뿐입니다. 로봇이 경로에서
왼쪽으로 벗어났을 때 벗어난 거리만큼 오른쪽으로 돌게 하면, 로봇은 경로를 지나쳐 오른쪽으로 넘어갔다가 다시 왼쪽으로 넘어오기를 되풀이합니다.
옆으로 곧장 움직이지 못하는 로봇을 흔들림 없이 경로 위로 되돌리려면 1초에 20 번 보내는 속도를 어떻게 정해야 할까요?

경로를 따라가도록 그 속도를 정하는 일을 **path tracking** 이라고 합니다. CMU 는 1980 년대부터 바퀴 여섯 개의 야외 주행 로봇 Terregator 와 자율주행 차량 Navlab 에서
경로 앞쪽의 한 점을 향해 원호를 그리는 pure pursuit 를 썼습니다. 2005 년 DARPA Grand Challenge(사람 없이 사막 코스를 달리는 자율주행 차 대회)를 6 시간 53 분 만에 가장 먼저 완주한
Stanford 의 Stanley 는 앞바퀴와 경로 사이의 거리로 핸들 각도를 1초에 20 번 정했습니다. 지금 Nav2 에서는 controller server 가 이 일을 맡습니다.

## 경로와 controller

[Path Planning](../path-planning/README.md) 에서 다루는 planner 는 출발점에서 목표까지 이어진 점의 목록을 냅니다. Nav2 의 기본 behavior tree(planner 와 controller 를 부르는 순서를 정하는 구조입니다)는
planner 를 1초에 한 번 불러 이 경로를 다시 계산합니다. 경로를 받아 매 주기 로봇에 줄 속도를 정하는 쪽이 **controller** 입니다.
Nav2 에서는 `controller_server` node 가 이 일을 맡고, 기본 설정(`controller_frequency: 20.0`)에서 1초에 20 번 직진 속도 $v$ 와 회전 속도
$\omega$ 를 정해 `cmd_vel` topic 으로 보냅니다.

로봇이 경로에서 옆으로 벗어난 거리를 **cross-track error** $e$ 라고 하고, 로봇이 향한 방향과 그 자리에서 경로가 뻗은 방향의 각도 차이를
**heading error** $\theta_e$ 라고 합니다. controller 는 이 두 오차를 매 주기 잽니다.

![경로 추종의 두 오차. 로봇이 경로에서 옆으로 벗어난 거리가 cross-track error(그림은 0.25 m)이고, 로봇이 향한 방향과 경로 방향의 각도 차이가 heading error 다](figures/pt-errors.svg)

부호는 이 강의 전체에서 같게 씁니다. $e$ 는 로봇이 경로 왼쪽에 있으면 +, 오른쪽에 있으면 − 이고, $\theta_e$ 는 로봇이 경로 방향보다 왼쪽(반시계)으로 틀어져 있으면 +, 오른쪽이면 − 이며 rad 로 씁니다.
회전 속도 $\omega$ 도 반시계(왼쪽으로 돎)가 + 입니다. 예를 들어 경로 왼쪽 0.25 m 에 있으면 $e = +0.25$ m, 오른쪽 0.25 m 에 있으면 $e = -0.25$ m 입니다.

## Differential drive

TurtleBot3 나 물류 로봇처럼 좌우 바퀴를 따로 돌리는 구동 방식을 **differential drive** 라고 합니다. 두 바퀴를 같은 속도로 돌리면 곧게 가고,
오른쪽 바퀴를 더 빨리 돌리면 왼쪽으로 돕니다.

예를 들어 바퀴 간격이 0.16 m 인 TurtleBot3 Burger 의 오른쪽 바퀴가 0.19 m/s, 왼쪽 바퀴가 0.11 m/s 로 돌면 로봇 중심의 직진 속도는 두 값의 평균 $(0.19 + 0.11) \div 2 = 0.15$ m/s 이고,
회전 속도는 속도 차를 바퀴 간격으로 나눈 $(0.19 - 0.11) \div 0.16 = 0.5$ rad/s 입니다.

| 이 예의 값 | 기호로 쓴 값 |
| --- | --- |
| 바퀴 간격 0.16 m | $b$ |
| 오른쪽 바퀴 0.19 m/s, 왼쪽 바퀴 0.11 m/s | $v_R$, $v_L$ |
| 직진 속도 $(0.19 + 0.11) \div 2 = 0.15$ m/s | $v = (v_R + v_L) / 2$ |
| 회전 속도 $(0.19 - 0.11) \div 0.16 = 0.5$ rad/s | $\omega = (v_R - v_L) / b$ |

$$
v = \frac{v_R + v_L}{2}, \qquad \omega = \frac{v_R - v_L}{b}
$$

![두 가지 kinematics. 바퀴 간격 0.16 m 인 differential drive 는 오른쪽 바퀴 0.19 m/s, 왼쪽 바퀴 0.11 m/s 로 반지름 0.3 m 의 원을 돌고, 축간거리 2.7 m 인 차는 앞바퀴를 최대 35° 꺾어도 반지름 3.86 m 보다 작게 돌 수 없다](figures/pt-kinematics.svg)

반대로 controller 가 $v = 0.15$ m/s, $\omega = 0.5$ rad/s 를 보내면 driver 는 위 식을 거꾸로 풀어
$v_R = v + \omega b/2 = 0.15 + 0.5 \times 0.08 = 0.19$ m/s, $v_L = 0.15 - 0.04 = 0.11$ m/s 로 바퀴를 돌립니다. 이때 로봇은 반지름
$R = v / \omega = 0.15 \div 0.5 = 0.3$ m 의 원을 그립니다.

| 명령 $(v, \omega)$ | $v_R$ | $v_L$ | 움직임 |
| --- | --- | --- | --- |
| (0.15, 0) | 0.15 | 0.15 | 직진 |
| (0.15, 0.5) | 0.19 | 0.11 | 반지름 0.3 m 의 좌회전 |
| (0, 1.0) | 0.08 | −0.08 | 제자리 회전 |
| (0.22, 0.5) | 0.26 | 0.18 | 바퀴 한계를 0.22 m/s 로 가정하면 만들 수 없음 |

TurtleBot3 의 teleop 예제는 Burger 의 직진 속도를 0.22 m/s 까지로 제한합니다. 이 값을 바퀴 하나의 최고 속도로도 가정하면(실제 바퀴의 한계는 모터에 따라 다릅니다)
직진과 회전이 바퀴 속도의 한계를 나눠 쓰므로, 최고 속도로 달리는 동안에는 돌 수 없고 0.5 rad/s 로 돌려면 직진 속도를 $0.22 - 0.04 = 0.18$ m/s 로 줄여야 합니다.

differential drive 는 제자리에서 돌 수 있지만 옆으로는 움직이지 못합니다. 바퀴가 옆으로 미끄러지지 않으면 로봇의 속도는 늘 로봇이 향한 방향입니다.
그래서 경로 옆 0.25 m 에 있는 로봇은 몸을 돌려 비스듬히 다가가야 합니다. 이처럼 어디로든 갈 수는 있지만 그 순간 움직일 수 있는 방향이
제한된 로봇을 nonholonomic 하다고 합니다.

## Bicycle model

차는 앞바퀴를 꺾은 각도 $\delta$ 로 정해지는 원을 그리며 나아갈 뿐 제자리에서 돌지 못합니다. 좌우 바퀴를 하나로 합쳐 앞바퀴 하나와
뒷바퀴 하나로 그린 모델을 **bicycle model** 이라고 합니다. 바퀴가 옆으로 미끄러지지 않는다고 가정하면 뒷바퀴 축 중심이 그리는 원의 반지름
$R$ 은 축간거리 $W$ 와 조향각으로 정해집니다.

$$
\tan\delta = \frac{W}{R}
$$

승용차 크기로 정한 예시 값인 축간거리 2.7 m, 최대 조향각 35° 를 넣으면 가장 작은 회전 반지름은 $2.7 \div \tan 35° = 2.7 \div 0.700 = 3.86$ m
입니다. 이보다 급하게 꺾이는 경로는 controller 가 어떻게 해도 따라갈 수 없으므로, 차에 쓰는 planner 는 처음부터 이 회전 반지름을 지키는 경로를
그려야 합니다.

controller 는 회전 반지름 $R$ 대신 곡률 $\kappa = 1/R$ 을 정할 수 있습니다. 곡률은 경로가 얼마나 급하게 휘는지 나타내는 값으로, 반지름 10 m 의 원은 $\kappa = 0.1$ /m,
반지름 2 m 의 원은 $\kappa = 0.5$ /m 이며 클수록 급한 커브입니다. 곡률을 정하면 차의 조향각은 $\delta = \arctan(W\kappa)$ 로 구하는데, $\kappa = 0.1$ /m 이면
$\arctan(2.7 \times 0.1) = \arctan(0.27) = 15.1°$ 입니다. differential drive 는 $R = v/\omega$ 에서 $\omega = v\kappa$ 로 구합니다.

그래서 곡률만 정해 주면 두 로봇이 모두 따라갈 수 있습니다. 다음 절부터 곡률을 정하는 방법을 봅니다.

**확인 문제.** 바퀴 간격 0.4 m 인 로봇의 오른쪽 바퀴가 0.6 m/s, 왼쪽 바퀴가 0.4 m/s 로 돕니다. 직진 속도, 회전 속도, 회전 반지름은?

<details><summary>답 보기</summary>

$v = (0.6 + 0.4) \div 2 = 0.5$ m/s, $\omega = (0.6 - 0.4) \div 0.4 = 0.5$ rad/s 이고, 반지름은 $R = v / \omega = 0.5 \div 0.5 = 1$ m 입니다.
오른쪽 바퀴가 빠르므로 왼쪽으로 돕니다.

</details>

## Cross-track error 에 건 PID

가장 단순한 방법은 cross-track error 에 PID 를 거는 것입니다. $v = 0.5$ m/s 로 달리는 differential drive 로봇이 직선 경로
왼쪽 0.5 m($e = +0.5$)에서 경로와 나란히 출발하고, 회전 속도를 $\omega = -K_p e$ ($K_p = 2$)로 정했다고 해 봅시다. $e > 0$ 은 경로 왼쪽이고 $\omega < 0$ 은 오른쪽으로 도는 것이라서,
이 식은 왼쪽으로 벗어난 만큼 오른쪽으로 돌라는 명령입니다. 처음에는 $\omega = -2 \times 0.5 = -1$ rad/s 입니다. 아래는 이 조건의 시뮬레이션 결과입니다(controller 를 20 Hz 로 계산).

![cross-track error 에 PID 를 건 결과. 직선에서 e 만 보는 P 제어는 ±0.5 m 를 넘나들며 줄지 않고, heading error 를 더하면 4 초 안에 경로로 들어온다. 반지름 2 m 원에서는 heading 항을 더해도 0.12 m 바깥에 남고, 곡률 feedforward 를 더해야 0 이 된다](figures/pt-pid-cte.svg)

로봇은 3.4 초 뒤 경로 오른쪽 0.52 m, 6.8 초 뒤 왼쪽 0.54 m, 10.2 초 뒤 오른쪽 0.56 m 에 가 있어서, 흔들림이 줄지 않고 조금씩 커집니다. 왜 줄지 않을까요?
경로 위에 도착한 순간 $e = 0$ 이라 회전 명령도 0 이지만, 로봇은 이미 경로를 비스듬히 가로지르는 방향을 향하고 있어서 그대로 반대편으로
넘어갑니다. [PID Control](../pid-control/README.md) 에서 P 만 쓴 카트가 목표 위치에서 힘이 0 인데도 속도 때문에 지나친 것과 같은 일입니다.

카트에서는 힘이 속도를 거쳐 위치를 바꿨는데, 로봇에서는 회전 속도가 방향을 바꾸고 그 방향이 옆으로 움직이는 속도 $v \sin\theta_e$ 를 정한
뒤에야 $e$ 가 바뀝니다. heading error 를 보면 $e$ 가 얼마나 빨리 변하는지 알 수 있으므로, heading error 항을 더하면 D 항을 넣은 것과 같은
효과가 납니다. $\omega = -2e - 2\theta_e$ 로 바꾸면 로봇은 경로를 넘지 않고 3.9 초 만에 경로 5 cm 안으로 들어옵니다.
$\theta_e > 0$ 이면 로봇이 경로 왼쪽으로 더 멀어지고 있으므로 이 항에도 $e$ 항처럼 − 가 붙어 오른쪽으로 돌립니다.

직선에서는 이것으로 충분하지만, 반지름 2 m 원 경로에서는 경로 위에서 출발해도 로봇이 원 바깥쪽 0.12 m 에 머뭅니다. 이 원을 왼쪽으로 0.5 m/s 로
돌려면 늘 $\omega = v\kappa = 0.5 \times 0.5 = +0.25$ rad/s 가 필요합니다. $\omega = -2e$ 에서 +0.25 가 나오려면 $e = -0.25 \div 2 \approx -0.12$ m, 곧 경로 오른쪽으로
0.12 m 나가 있어야 합니다. 왼쪽으로 도는 원에서 오른쪽은 원의 바깥쪽입니다. PID 강의에서 gravity 가 카트를 당겨 남긴 steady-state error 와 같은 구조라서,
경로 곡률로 구한 회전 속도 $v\kappa$ 를 미리 더하는 feedforward 를 넣으면 남는 오차가 0 이 됩니다.

$e$ 에 PID 를 거는 방식은 경로가 앞에서 어떻게 휘는지 보지 않습니다. 경로의 앞쪽을 보고 명령을 정하는 방법이 pure pursuit 입니다.

<details><summary><b>심화: heading 항이 damping 이 되는 이유</b></summary>

$\theta_e$ 가 작으면 $\sin\theta_e \approx \theta_e$ 입니다. $\theta_e$ 는 rad 로 쓰며, 예를 들어 0.2 rad(약 11°)의 sin 은 0.199 입니다. 변수 위의 점은 시간으로 한 번 미분한
값으로, $\dot e$ 는 $e$ 가 변하는 빠르기이고 $\dot\theta_e$ 는 $\theta_e$ 가 변하는 빠르기입니다. 경로가 직선이면 경로 방향이 바뀌지 않아 $\dot\theta_e = \omega$ 이므로
로봇의 움직임을 아래 두 식으로 쓸 수 있습니다.

$$
\dot e = v\,\theta_e, \qquad \dot\theta_e = \omega = -K_p e - K_\theta \theta_e
$$

첫 식을 한 번 더 미분해 둘째 식을 넣으면 $\ddot e = v\dot\theta_e = -vK_p\,e - K_\theta\,\dot e$ 가 되는데, 질량 1 인 카트에 spring $vK_p$ 와
damper $K_\theta$ 를 단 식과 같은 꼴입니다. 이처럼 $\ddot e$ 까지 나오는 식이 2차 시스템입니다. 그래서 $K_\theta = 0$ 이면 끝없이 진동합니다.
[PID Control](../pid-control/README.md) 에서 넘치지 않으면서 가장 빨리 닿는 damper 값은 $2\sqrt{K_p m}$ 이었고, 여기서는 spring 이 $vK_p$ 이고 $m = 1$ 이라서
$K_\theta = 2\sqrt{vK_p} = 2\sqrt{0.5 \times 2} = 2$ 입니다. 본문의 $-2e - 2\theta_e$ 가 이 값을 쓴 것입니다. $vK_p$ 에 속도가 들어 있으므로, 같은
gain 이라도 속도가 바뀌면 응답이 달라집니다.

</details>

## Pure pursuit

**pure pursuit** 는 경로 위에서 로봇으로부터 거리 $L$ 만큼 떨어진 점(lookahead point)을 고르고, 로봇의 지금 위치에서 출발해 지금 향한 방향에
접하면서 그 점을 지나는 원호를 따라갑니다. 원호를 정하는 데 필요한 값은 lookahead point 가 로봇 기준으로 옆으로 떨어진 거리 $y$ 하나이고,
그 원의 곡률은 아래와 같습니다.

$$
\kappa = \frac{2y}{L^2}
$$

![pure pursuit 의 기하. 로봇에서 1 m 떨어진 경로 위 점이 옆으로 0.25 m 에 있으면, 두 점을 지나는 원호의 곡률은 2 × 0.25 ÷ 1² = 0.5 /m(반지름 2 m)이고, 0.5 m/s 로 달리면 회전 속도는 0.25 rad/s 다](figures/pt-pure-pursuit.svg)

$L = 1$ m 앞의 점이 옆으로 $y = 0.25$ m 에 있으면 $\kappa = 2 \times 0.25 \div 1^2 = 0.5$ /m, 반지름은 2 m 이고, 로봇이 0.5 m/s 로 달리면
$\omega = v\kappa = 0.5 \times 0.5 = 0.25$ rad/s 를 보냅니다. 다음 주기에는 로봇이 2.5 cm 나아가 있으므로 그 자리에서 다시 $L$ 앞의 경로 점을 고릅니다.
로봇이 나아가면 목표 점도 경로를 따라 앞으로 옮겨 가서, 로봇은 늘 경로 위 $L$ 앞의 점을 쫓아가는 모양이 됩니다. pursuit(추격)라는 이름은 이 쫓아가기에서 왔습니다.

식을 다시 보면 pure pursuit 도 P 제어인데, 오차가 로봇 옆이 아니라 $L$ 앞의 경로가 옆으로 떨어진 거리 $y$ 이고 gain 이 $2/L^2$ 입니다. 그 오차를
경로 앞쪽에서 재기 때문에 로봇이 경로를 향해 몸을 돌리면 $y$ 가 먼저 줄어들고, 곡선이 다가오면 $y$ 가 먼저 커집니다. heading 과 곡률 정보가
$y$ 하나에 들어 있어서 앞 절에서 따로 더한 heading 항과 곡률 feedforward 가 필요 없습니다. 운전자가 바로 옆 차선이 아니라 몇십 m 앞의 길을 보고
핸들을 돌리는 것과 같습니다.

Coulter 의 1992 년 보고서에 따르면, 그가 Navlab II 의 tracker 코드를 다시 쓰다 보니 기존 코드의 한 부분은 lookahead 를 18 m 로, 다른 부분은
4.5 m 로 쓰고 있었습니다. 그 상태로도 석 달 동안 대부분의 경로를 따라갔으니, $L$ 을 꽤 다르게 정해도 로봇은 경로에 붙습니다. $L$ 이 바꾸는 것은 얼마나 천천히,
얼마나 덜 흔들리며 붙는지입니다(다음 절).

같은 보고서에는 한계도 적혀 있습니다. pure pursuit 는 차와 actuator 의 능력을 모델에 넣지 않으므로, 빠른 속도에서 곡률이 갑자기 바뀌면
뒷바퀴가 미끄러질 수 있고 조향이 늦게 따라오는 만큼 경로에 늦게 붙습니다.

<details><summary><b>심화: 곡률 식 유도</b></summary>

로봇의 뒷바퀴 축 중심(differential drive 는 두 바퀴 사이)을 원점으로, 앞을 $x$, 왼쪽을 $y$ 로 둡니다. lookahead point $(x, y)$ 는 원점에서 $L$ 만큼
떨어져 있으니 $x^2 + y^2 = L^2$ 입니다. 로봇이 지금 향한 방향에 접하는 원은 중심이 $y$ 축 위의 $(0, R)$ 에 있고, 그 원이 $(x, y)$ 를 지나려면
중심까지의 거리가 $R$ 이어야 합니다.

$$
x^2 + (R - y)^2 = R^2 \;\Rightarrow\; x^2 + y^2 = 2Ry \;\Rightarrow\; R = \frac{L^2}{2y}, \quad \kappa = \frac{2y}{L^2}
$$

$y$ 대신 로봇이 향한 방향과 lookahead point 사이의 각도 $\alpha$ 로 쓰면 $y = L\sin\alpha$ 라서 $\kappa = 2\sin\alpha / L$ 이고, bicycle model 에
넣으면 조향각은 $\delta = \arctan(2W\sin\alpha / L)$ 입니다. Nav2 의 Regulated Pure Pursuit 코드도 lookahead point 를 로봇 좌표로 옮긴 뒤
$2y \div (x^2 + y^2)$ 로 곡률을 계산합니다.

</details>

## Lookahead 거리

pure pursuit 에서 정해야 할 parameter 는 사실상 $L$ 하나인데, gain 이 $2/L^2$ 라서 $L$ 이 짧으면 작은 오차에도 크게 돌고 길면 천천히 돕니다.
$L = 0.3$ m 이면 gain 이 $2 \div 0.09 = 22.2$, $L = 1.5$ m 이면 $2 \div 2.25 = 0.89$ 로 25 배 차이입니다. 아래 그림과 표는 $v = 0.5$ m/s 로 달리는
로봇에서 $L$ 만 바꿔 계산한 결과입니다. 왼쪽은 경로 0.25 m 옆에서 출발하고 명령이 0.3 초 늦게 바퀴에 반영된다고 가정한 경우이고, 오른쪽은 지연
없이 90° 모퉁이를 도는 경우입니다.

![lookahead 거리 비교. 왼쪽은 경로 0.25 m 옆에서 출발하고 명령이 0.3 초 늦게 반영될 때로, L = 0.3 m 는 경로를 사이에 두고 진동하고 L = 0.6 m 는 1.7 초 만에 들어오며 L = 1.5 m 는 4.5 초가 걸린다. 오른쪽은 90° 모퉁이로, L 이 0.3, 0.6, 1.5 m 일 때 꼭짓점에서 각각 0.11, 0.23, 0.57 m 떨어진 곳으로 모퉁이를 가로지른다](figures/pt-lookahead.svg)

| $L$ | gain $2/L^2$ | 5 cm 안에 들어오는 시간 (0.5 m/s, 0.3 초 지연) | 모퉁이 꼭짓점과의 거리 (0.5 m/s, 지연 없음) |
| --- | --- | --- | --- |
| 0.3 m | 22.2 | 25 초가 지나도 ±5 cm 넘게 진동 | 0.11 m |
| 0.6 m | 5.6 | 1.7 초 | 0.23 m |
| 1.5 m | 0.89 | 4.5 초 | 0.57 m |

짧은 $L$ 은 경로에 바짝 붙지만 지연이 있으면 경로를 사이에 두고 흔들리는데, 0.3 초 전에 정한 큰 회전 명령이 로봇이 경로에 거의 다 왔을 때
반영되기 때문입니다. 긴 $L$ 은 흔들리지 않지만 경로에 늦게 붙고, 모퉁이에서는 멀리 앞의 점을 향해 원호를 그리므로 안쪽을 가로지릅니다(corner
cutting). 지연이 없더라도 측위 결과가 몇 cm 씩 흔들리면, 짧은 $L$ 에서는 gain 이 큰 만큼 회전 명령도 크게 변합니다.

Coulter 는 lookahead 가 길수록 로봇이 경로에 천천히, 덜 흔들리며 붙는다고 보고, 이를 2차 시스템의 damping 에 비유했습니다. 2차 시스템은 [PID Control](../pid-control/README.md) 에서
카트를 spring 과 damper 로 설명한 식처럼 미분을 두 번 한 항까지 나오는 시스템이고, $L$ 은 그 damper 처럼 흔들림을 줄입니다.
CMU 의 Jarrod Snider 는 2009 년에 같은 경로에서 여러 controller 를 비교한 보고서에서 $L$ 을 줄이면 정확해지다가 결국 진동하고, 늘리면 안정해지지만 덜 정확해진다고 정리했습니다.
그래서 $L$ 을 속도에 비례하게 바꾸는 구현이 흔한데, 빠를수록 같은 시간에 더 멀리 가므로 더 먼 곳을 보게 하는 이 변형을 adaptive pure
pursuit 라고 합니다. Snider 는 승용차에서 $L$ 을 3 ~ 25 m 로 제한해 썼습니다.

Nav2 의 Regulated Pure Pursuit 는 기본값으로 고정 거리 `lookahead_dist: 0.6` m 를 쓰고, `use_velocity_scaled_lookahead_dist` 를 켜면
$L = v \times$ `lookahead_time`(기본 1.5 초)를 `min_lookahead_dist` 0.3 m ~ `max_lookahead_dist` 0.9 m 안으로 제한한 값을 씁니다. 0.5 m/s 면
0.5 × 1.5 = 0.75 m 이고, 1.0 m/s 면 1.5 m 가 아니라 최댓값 0.9 m 입니다. 이 package 의 README 에는 로봇이 좌우로 흔들리면 거리를 늘리고, 경로에 원하는 만큼 빨리 붙지 않으면 줄이라고 적혀 있습니다.

> **오해** lookahead 를 짧게 할수록 경로를 정확히 따라갑니다.
>
> **사실** 지연이 없고 측위가 완벽한 simulator 에서만 그렇습니다. 위 계산처럼 0.5 m/s 에서 0.3 초 지연만 넣어도 $L = 0.3$ m 는 경로에 들어오지 못하므로, $L$ 은 로봇의 속도·지연·제어 주기에 맞춰 정확도와 안정성
> 사이에서 골라야 합니다.

**확인 문제.** 로봇이 0.4 m/s 로 달리고, 경로 위 $L = 0.8$ m 앞의 점이 옆으로 0.16 m 에 있습니다. pure pursuit 가 보낼 회전 속도는?

<details><summary>답 보기</summary>

곡률은 $\kappa = 2y / L^2 = 2 \times 0.16 \div 0.8^2 = 0.32 \div 0.64 = 0.5$ /m 이고, 회전 속도는 $\omega = v\kappa = 0.4 \times 0.5 = 0.2$ rad/s
입니다. 반지름 $1 \div 0.5 = 2$ m 의 원호를 따라갑니다.

</details>

## Stanley

Stanford 의 Stanley 는 오차를 앞쪽 경로가 아니라 앞바퀴 축 중심에서 잽니다. 앞바퀴 축 중심에서 가장 가까운 경로 점까지의 거리를 $e$ 라 하고
그 점의 경로 방향과 차의 방향 차이를 $\theta_e$ 라 하면, 앞바퀴 각도 $\delta$ 는 아래 식으로 정합니다. $k$ 는 오차를 얼마나 세게 고칠지 정하는 gain 으로 단위는 1/s 입니다.
Hoffmann 등(2007)의 식 (1)·(2)와 Figure 2 에서 $e$ 와 $\theta_e$ 는 이 강의와 같은 부호(차가 경로 왼쪽이면 $e > 0$, 왼쪽으로 틀어졌으면 $\theta_e > 0$)이고,
$\delta$ 는 반대로 오른쪽(시계 방향)으로 꺾는 각도가 + 입니다.

$$
\delta = \theta_e + \arctan\frac{k\,e}{v}
$$

![Stanley 방법의 기하. 앞바퀴 축 중심에서 경로까지의 거리 e 와 경로에 대한 차의 방향 차이 θe 로 앞바퀴 각도를 정한다. k = 1, e = 0.5 m 이면 1 m/s 에서는 26.6°, 10 m/s 에서는 2.9° 를 더 꺾는다](figures/pt-stanley.svg)

첫째 항은 앞바퀴를 경로와 나란하게 맞추고, 둘째 항은 벗어난 만큼 경로 쪽으로 더 꺾습니다. 그림처럼 차가 경로 왼쪽 0.5 m($e = +0.5$)에서 경로보다 20°
왼쪽($\theta_e = +20°$)을 향하면 첫째 항이 오른쪽으로 20° 를 꺾고, $k = 1$, 1 m/s 이면 둘째 항이 $\arctan(1 \times 0.5 \div 1) = 26.6°$ 를 오른쪽으로 더
꺾습니다. 합친 오른쪽 46.6° 는 앞에서 예로 든 최대 조향각 35° 를 넘으므로 실제로는 한계 각도 35° 로 제한됩니다.

빠를수록 같은 각도로 꺾어도 옆으로 더 빨리 움직이므로 둘째 항은 분모에 속도를 두었고, 그래서 같은 0.5 m 오차라도 10 m/s 에서는
$\arctan(0.05) = 2.9°$ 만 더 꺾습니다. 오차가 작으면 $\arctan(ke/v) \approx ke/v$ 라서 오차가 줄어드는 빠르기가 $\dot e \approx -ke$ 가 되고, Hoffmann 등(2007)은 이를 풀어
$e(t) \approx e(0)\exp(-kt)$ 로 줄어든다고 보였습니다(식 (7)). $\exp(-kt)$ 는 일정한 시간마다 오차가 같은 비율로 줄어드는 지수 함수입니다.

이 감소율은 속도와 상관없어서 $k = 1$ 이면 1 초마다 오차가 $\exp(-1) \approx 0.37$ 배가 되고, 0.5 m 오차는 1 초 뒤 0.18 m, 3 초 뒤 0.025 m 가
됩니다. 오차가 크면 $ke/v$ 가 커져 $\arctan$ 이 90° 에 가까워지고, 앞바퀴가 경로를 향해 거의 똑바로 꺾입니다. 논문은 이때 수렴이 지수보다 느린 선형(속도 $v$)이 되지만
어느 오차에서든 0 으로 수렴한다고 증명했습니다.

Stanley 의 steering controller 는 이 식을 1초에 20 번 계산했고, 실제 차에 맞춰 항을 더 붙였습니다(식 (9)). 그 가운데 둘을 보면, 하나는 steering column(핸들과 앞바퀴를 잇는 축)의 관성 때문에
명령한 각도를 바로 따라가지 못하는 지연을 줄이는 damping 항입니다. 관성은 물체가 지금 상태를 유지하려는 성질이라서 무거운 축은 명령이 바뀌어도 늦게 따라오고,
이 항은 직전 주기 이후 측정한 핸들 각도의 변화량에 gain 을 곱해 명령에 더합니다.

다른 하나는 yaw 보정입니다. yaw 는 위에서 본 차의 방향이고, 커브에서는 타이어가 옆으로 미끄러지는 만큼 차가 안쪽을 향해야 합니다. 그래서 커브에서 차가 미끄러지지 않고 돌 때 향해야 할 방향(목표 yaw, 경로 곡률과 속도로 계산)을
$\theta_e$ 에서 빼 줍니다. 정확한 식은 논문의 식 (9)에 있고, 저속에서 gain 을 완화하는 항과 yaw rate damping 항도 함께 들어 있습니다. 이 보정은 앞에서 본 곡률 feedforward 와 비슷하게 곡선에서 필요한 방향을 미리 주는 항입니다.

Snider(2009)의 비교에서 Stanley 는 대부분 pure pursuit 보다 잘 따라갔지만, 큰 오차와 매끄럽지 않은 경로에는 pure pursuit 만큼 강건하지 않았고
lane change 코스에서는 $k$ 를 낮게 잡은 값만 쓸 만했습니다. 보고서는 그 이유를 적지 않았고, 위의 증명은 이상적인 kinematic model 에서의 결과이므로
실제 차의 지연과 조향각 한계가 있는 실험과는 따로 읽어야 합니다. 잘 맞춘 Stanley 는 앞을 보지 않으므로 모퉁이에서 안쪽을 가로지르지 않고 바깥으로 벗어난다고 Snider 는 적었습니다.

| | pure pursuit | Stanley |
| --- | --- | --- |
| 오차를 재는 곳 | $L$ 앞의 경로 점 | 앞바퀴 축 중심 |
| 조정할 값 | lookahead $L$ | gain $k$ |
| 모퉁이에서 | 안쪽 가로지름 | 바깥으로 벗어남 |
| 큰 오차·급한 차선 변경(Snider 의 실험) | 더 강건 | $k$ 를 낮게 잡아야 안정 |

## MPC

pure pursuit 와 Stanley 는 지금의 오차 하나로 명령을 정하고, 로봇이 만들 수 있는 속도의 한계는 계산이 끝난 뒤에 그 안으로 제한합니다. **MPC**(Model Predictive
Control)는 로봇의 움직임 모델로 앞으로 몇 초 동안의 움직임을 미리 계산해 보고, 그동안의 오차와 명령의 크기를 합친 비용이 가장 작은 명령의
순서를 고릅니다. horizon, 제약, 비용 세 가지를 정하면 MPC 문제가 됩니다.

- horizon: 얼마나 앞까지 계산해 볼지입니다. 몇 step 을 몇 초 간격으로 볼지로 정합니다
- 제약: 명령과 상태가 넘으면 안 되는 범위입니다. 바퀴 속도·가속도의 한계, 차의 최대 조향각, 장애물과의 거리가 여기에 들어갑니다
- 비용: horizon 동안의 cross-track error, heading error, 명령의 크기, 명령의 변화량에 각각 weight 를 곱해 더한 값입니다

예를 들어 $v = 0.5$ m/s 로 달리는 로봇이 경로 왼쪽 0.3 m($e = +0.3$)에서 경로와 나란히($\theta_e = 0$) 있고, 회전 속도는 $|\omega| \le 1$ rad/s 로 제한된다고 해 봅시다.
horizon 은 0.5 초 간격 3 step(1.5 초)이고, 각 step 에서 $\omega$ 를 0.5 초 동안 일정하게 유지하는 원호로 움직인다고 계산합니다. 비용은 각 step 의 $e$(m), $\theta_e$(rad), $\omega$(rad/s)로
$10e^2 + \theta_e^2 + 0.1\omega^2$ 를 계산해 모두 더한 값입니다. weight 10, 1, 0.1 은 이 예를 위해 정한 값으로, 세 항을 하나의 점수로 더하면서
cross-track error 를 가장 중요하게 보겠다는 뜻입니다. 후보 넷을 시뮬레이션한 결과는 아래와 같습니다.

![MPC 의 후보 비교. 경로 0.3 m 옆의 로봇이 1.5 초 앞까지 네 가지 회전 명령을 시뮬레이션하면 비용 J 가 직진 A 2.70, 계속 우회전 B 4.69, 우회전 후 되돌기 C 1.45, 완만한 D 1.64 이고, 가장 작은 C 의 첫 명령만 보낸다](figures/pt-mpc.svg)

| 후보 | $\omega$ 순서 (rad/s) | 각 step 의 $e$ (m) | 각 step 의 $\theta_e$ (rad) | 비용 $J$ |
| --- | --- | --- | --- | --- |
| A | 0, 0, 0 | 0.300, 0.300, 0.300 | 0, 0, 0 | 2.70 |
| B | −1, −1, −1 | 0.239, 0.070, −0.165 | −0.5, −1.0, −1.5 | 4.69 |
| C | −1, 0, +1 | 0.239, 0.119, 0.058 | −0.5, −0.5, 0 | 1.45 |
| D | −0.5, 0, +0.5 | 0.269, 0.207, 0.176 | −0.25, −0.25, 0 | 1.64 |

A 는 오차를 그대로 두고, B 는 경로를 넘어가면서 heading error 까지 키웁니다. C 는 세게 돌았다가 되돌아와 경로와 나란해집니다. pure pursuit 는 원호
하나만 보지만 MPC 는 지금 돌고 나중에 펴는 것 같은 명령의 순서를 통째로 비교할 수 있습니다.

실제 MPC 는 후보 몇 개가 아니라 최적화 solver 로 가장 좋은 순서를 찾습니다. 이 예에서 0.1 rad/s 간격의 $21^3 = 9261$ 개 조합을 모두 계산하면 $(-1, 0.3, 0.4)$ 의
비용 1.33 이 가장 작습니다.

MPC 는 고른 순서 가운데 첫 명령만 보내고, 다음 주기(20 Hz 면 0.05 초 뒤)에 새로 잰 위치에서 horizon 전체를 다시 계산합니다. horizon 이 로봇과
함께 앞으로 밀려 가므로 이 방식을 receding horizon 이라고 합니다.

매 주기 실제 위치에서 다시 출발하므로 모델이 틀렸거나 바닥이 미끄러워도 오차가 쌓이지 않습니다. 다만 매 주기 최적화 문제를 풀어야 해서 계산이 pure pursuit 보다 훨씬 많고,
결과가 모델과 weight 에 크게 좌우됩니다.

**확인 문제.** 위 비용 식에서 후보 A 의 비용이 2.70 이 되는 계산을 적어 보세요.

<details><summary>답 보기</summary>

A 는 직진만 하므로 세 step 모두 $e = 0.3$ m, $\theta_e = 0$, $\omega = 0$ 입니다. 각 step 의 비용은 $10 \times 0.3^2 + 0^2 = 0.9$ 이고 세 step 을 더하면
$0.9 \times 3 = 2.7$, 명령 항은 $0.1 \times 0 = 0$ 이라 $J = 2.70$ 입니다.

</details>

**확인 문제.** 표의 값으로 후보 D 의 비용이 1.64 가 되는 계산을 적어 보세요.

<details><summary>답 보기</summary>

D 의 step 별 값은 $(e, \theta_e, \omega) = (0.269, -0.25, -0.5)$, $(0.207, -0.25, 0)$, $(0.176, 0, +0.5)$ 입니다. 각 step 의 비용은 $10 \times 0.269^2 + 0.25^2 + 0.1 \times 0.5^2 = 0.811$,
$10 \times 0.207^2 + 0.25^2 + 0 = 0.491$, $10 \times 0.176^2 + 0 + 0.1 \times 0.5^2 = 0.335$ 이므로 합은 $0.811 + 0.491 + 0.335 = 1.64$ 입니다.

</details>

<details><summary><b>심화: MPC 의 최적화 문제와 MPPI 의 가중 평균</b></summary>

상태 $\mathbf{x}_k$(위치·방향), 명령 $\mathbf{u}_k$(속도), 움직임 모델 $f$, horizon $N$ 으로 MPC 가 매 주기 푸는 문제는 아래와 같습니다.

$$
\min_{\mathbf{u}_0, \dots, \mathbf{u}_{N-1}} \sum_{k=1}^{N} \ell(\mathbf{x}_k) + \sum_{k=0}^{N-1} \mathbf{u}_k^\top R\,\mathbf{u}_k
\quad \text{s.t.} \quad \mathbf{x}_{k+1} = f(\mathbf{x}_k, \mathbf{u}_k), \;\; \mathbf{u}_{\min} \le \mathbf{u}_k \le \mathbf{u}_{\max}
$$

$\ell(\mathbf{x}_k)$ 은 위 예의 $10e^2 + \theta_e^2$ 처럼 상태가 경로에서 벗어난 정도에 매기는 비용이고, $\mathbf{u}_k^\top R\,\mathbf{u}_k$ 는 명령의 각 성분을 제곱해 weight $R$ 을 곱해 더한 비용입니다(위 예에서는 $R = 0.1$ 인 $0.1\omega^2$).
`s.t.` 는 subject to 의 줄임말로 "아래 조건을 지키면서" 라는 뜻이고, 뒤의 두 식은 상태가 모델 $f$ 를 따르고 명령이 한계 안에 있어야 한다는 제약입니다. $f$ 가 linear 하고 비용이 제곱 꼴이면 빠르게 푸는
solver 가 있지만, 장애물 비용처럼 매끄럽지 않은 항이 들어가면 풀기 어려워집니다.

MPPI(Model Predictive Path Integral)는 이 문제를 미분 없이 풉니다. 직전 주기의 답에 Gaussian noise 를 더한 명령 순서를 수천 개 뽑아 모두
시뮬레이션하고, 비용 $J_i$ 가 작은 후보일수록 큰 weight $w_i \propto \exp(-(J_i - J_{\min})/\lambda)$ 를 주어 명령을 가중 평균합니다. $\exp(-x)$ 는 $x = 0$ 이면 1 이고 $x$ 가 커질수록
0 에 가까워지는 함수라서, 가장 좋은 후보와 비용 차이가 클수록 weight 가 급히 작아집니다. 모든 비용에 같은 값을 더해도 weight 의 비율은 변하지 않습니다. $\lambda$
는 temperature 라고 부르는데, 0 에 가까우면 가장 좋은 후보만 남기고 크면 모든 후보를 고르게 섞습니다. 위 표의 네 후보에 $\lambda = 0.3$ 을 쓰면
weight 는 A 0.01, B 0.00, C 0.65, D 0.34 이고, 첫 명령은 $0.65 \times (-1) + 0.34 \times (-0.5) + 0.01 \times 0 \approx -0.82$ rad/s 입니다. 가장
좋은 후보 하나만 고를 때보다 명령이 덜 급하게 바뀌고, 비용 함수에 장애물처럼 끊긴 항이 있어도 그대로 쓸 수 있습니다.

</details>

## Nav2 controller

Nav2 의 `controller_server` 에는 DWB, Regulated Pure Pursuit, MPPI 같은 controller 를 plugin 으로 지정할 수 있습니다. 기본 설정(`nav2_bringup` 의
`nav2_params.yaml`)은 ROS 2 Humble 과 Iron 에서는 DWB 를 쓰고, Jazzy 부터는 MPPI 를 씁니다.

DWB 는 Fox, Burgard, Thrun 이 1997 년에 발표한 **dynamic window approach**(DWA)를 바탕으로 한 controller 입니다. DWA 는 직진 속도와 회전 속도를 두
축으로 하는 평면에서, 지금 속도에서 출발해 가속도 한계 안에서 다음 주기까지 닿을 수 있는 사각형(dynamic window)만 후보로 삼습니다.

![dynamic window. 직진 속도와 회전 속도의 평면에서, 지금 속도 40 cm/s, 0°/s 를 중심으로 0.25 초 안에 가속도 한계(50 cm/s², 60°/s²)로 닿을 수 있는 ±12.5 cm/s, ±15°/s 의 사각형만 후보로 삼는다](figures/pt-dynamic-window.svg)

DWA 논문의 로봇 RHINO(논문에서 실험한 이동 로봇의 이름)는 0.25 초마다 계산했고, 논문의 예시는 가속도 한계를 50 cm/s², 60°/s² 로 가정해서 후보는 지금 속도에서 $\pm 50 \times 0.25 = \pm 12.5$ cm/s,
$\pm 60 \times 0.25 = \pm 15$ °/s 안에 있습니다. 이 방법으로 RHINO 는 사람이 많은 곳에서 95 cm/s 까지 충돌 없이 달렸습니다.

DWB 의 창은 제어 주기가 아니라 `sim_time`(기본 1.7 초)으로 정해집니다. 소스는 지금 속도에 가속도 한계 × `sim_time` 을 더하고 뺀 범위를 후보 범위로 삼는데,
`nav2_bringup` 의 Humble 설정(가속도 한계 2.5 m/s², 3.2 rad/s²)에서는 $\pm 2.5 \times 1.7 = \pm 4.25$ m/s, $\pm 3.2 \times 1.7 \approx \pm 5.4$ rad/s 라서 최고 속도(0.26 m/s, 1.0 rad/s)로 잘린
직진 0 ~ 0.26 m/s, 회전 −1 ~ 1 rad/s 전체가 창이 됩니다. 위 그림의 0.25 초 창보다 훨씬 넓습니다.

DWB 는 이 창을 직진 속도 20 개(`vx_samples`)와 회전 속도 20 개(`vtheta_samples`)로 나누고, 짝지은 400 개의 조합마다 1.7 초 동안 같은 속도로 달렸을 때의 궤적을 만듭니다.
궤적마다 critic 이 점수를 매기는데, critic 은 궤적을 한 가지 기준으로 채점하는 plugin 입니다. PathDist 는 궤적 끝이 경로에서 얼마나 떨어졌는지, PathAlign 은 로봇 앞쪽 점이 경로에서
얼마나 떨어졌는지를 보고, BaseObstacle 은 장애물에 닿는 궤적은 후보에서 버리고, 닿지 않는 궤적은 지나는 costmap 칸의 비용을 점수에 더합니다. 점수를 더해 가장 좋은 조합을 보내고,
horizon 동안 속도를 바꾸지 않는 궤적만 비교하므로 앞 절의 MPC 를 아주 단순하게 만든 것으로 볼 수 있습니다.

Regulated Pure Pursuit(RPP)는 pure pursuit 에 속도를 정하는 규칙을 더한 controller 입니다. 기본 pure pursuit 는 곡률만 정하고 직진 속도는 고정해 두는 경우가 대부분이라서,
급한 곡선에서도 같은 속도로 돌다가 경로 바깥으로 벗어납니다(overshoot).

RPP 는 곡률로 구한 반지름 $R$ 이 `regulated_linear_scaling_min_radius`(기본 0.9 m)보다 작으면 직진 속도를 $R / 0.9$ 배로 줄입니다.

| lookahead 원호의 반지름 | 직진 속도 (`desired_linear_vel` 0.5 m/s) | 회전 속도 $v / R$ |
| --- | --- | --- |
| 1.2 m | 0.5 m/s (줄이지 않음) | 0.42 rad/s |
| 0.6 m | $0.5 \times 0.6 \div 0.9 = 0.33$ m/s | 0.56 rad/s |
| 0.3 m | $0.5 \times 0.3 \div 0.9 = 0.17$ → 최솟값 0.25 m/s | 0.83 rad/s |

마지막 줄에서는 계산한 0.17 m/s 가 `regulated_linear_scaling_min_speed`(기본 0.25 m/s)보다 작아서 0.25 m/s 로 올라갑니다.

RPP 는 장애물에 가까울 때도 속도를 줄이고, 지금 명령으로 앞으로 1 초(`max_allowed_time_to_collision_up_to_carrot`) 동안 갈 원호에 장애물이 있는지 검사합니다.

저자들은 Gazebo 의 TurtleBot3 simulation(ground truth 위치, 곡률 기준 반지름 1.5 m 설정)에서 1.0 m/s 로 계단 모양 경로를 따라가게 했을 때 경로와의 평균 거리가 pure pursuit 0.19 m, adaptive pure pursuit
0.10 m, RPP 0.03 m 였다고 보고했습니다. 계산도 가벼워서 README 에 따르면 최신 Intel CPU 에서 1 kHz 넘는 주기로 계산할 수 있습니다.

MPPI 는 Williams 등이 2016 년에 발표한 sampling 기반 MPC 로, 원 논문에서는 GPU 로 계산해 1/5 크기 자율주행 차 AutoRally 를 공격적으로 몰았습니다.
Nav2 의 MPPI controller 는 같은 방법을 CPU 에서 vector 연산으로 계산합니다.

Jazzy 의 `nav2_params.yaml` 은 한 주기에 후보 궤적 2000 개(`batch_size`)를 0.05 초 간격 56 step(`time_steps`, `model_dt`)씩 시뮬레이션합니다.
horizon 은 $56 \times 0.05 = 2.8$ 초이고, 최고 속도 0.5 m/s(`vx_max`)로 1.4 m 앞까지 봅니다.

한 주기에 $2000 \times 56 = 112{,}000$ 개의 상태를 계산하므로 20 Hz 면 1초에 224 만 개입니다. 점수는 경로 추종·장애물·목표에 대한 critic 으로 매기고,
`motion_model` 로 differential drive, 전방향 로봇, Ackermann(차)을 고릅니다.

장애물을 피해 경로를 잠시 벗어나는 궤적도 후보에 들어 있으므로 회피와 추종을 비용 하나로 함께 다룰 수 있습니다. 다만 계산이 많고 맞춰야 할 critic weight 도 많습니다.

RPP 는 반대로 장애물이 경로를 막아도 피해 가지 않고, 지금 명령으로 갈 원호에 장애물이 있으면 명령을 보내지 않고 실패를 알립니다. 그래도 Nav2 문서는 원형이거나 원형으로 볼 수 있는 로봇에는 어떤 planner 든 쓸 수 있다고 적었습니다.
costmap 의 inflation 이 로봇의 크기를 경로 주변의 비용으로 대신해 주므로, 그런 로봇은 점처럼 다뤄도 planner 가 만든 경로가 벽에 닿지 않기 때문입니다.

환경에 비해 큰 로봇이나 원형이 아닌 로봇에는 [Path Planning](../path-planning/README.md) 에서 본 Smac Planner 처럼 회전 반지름과 형태를 지켜 로봇이 실제로 따라갈 수 있는 경로를 그리는 planner 와 함께 쓰라고 적혀 있습니다.

## 제어 주기

controller 주기가 길수록 로봇은 한 번 정한 명령으로 오래 달리는데, 명령 하나를 유지하는 동안 가는 거리는 아래와 같습니다. mph 는 시간당 마일이고 1 mph = 0.447 m/s 라서,
Stanley 의 31.4 mph 는 $31.4 \times 0.447 = 14.0$ m/s 입니다.

| 상황 | 속도 | 주기 | 한 주기 동안 가는 거리 |
| --- | --- | --- | --- |
| Nav2 기본, 실내 로봇 | 0.5 m/s | 20 Hz | $0.5 \div 20 = 2.5$ cm |
| 같은 로봇, 주기를 낮춤 | 0.5 m/s | 5 Hz | $0.5 \div 5 = 10$ cm |
| Stanley 의 직선 사막길 주행 속도 31.4 mph | 14.0 m/s | 20 Hz | $14.0 \div 20 = 0.70$ m |

한 주기 동안 가는 거리는 pure pursuit 의 lookahead $L$ 과 비교해 봅니다. 로봇은 명령을 바꾸기 전에 그 거리만큼 가므로, $L$ 에 비해 클수록 오래된 명령으로
달리는 구간이 길어져서 [PID Control](../pid-control/README.md) 에서 계산 주기가 길 때 같은 gain 이 발산한 것처럼 흔들리기 시작합니다. Nav2 RPP 의 기본 $L = 0.6$ m 에
견주면 20 Hz 의 2.5 cm 는 $L$ 의 4%, 5 Hz 의 10 cm 는 약 17% 입니다. 흔들리기 시작하는 비율은 gain 과 지연에 따라 달라서 하나로 정해 두지 않습니다.
표의 마지막 줄 0.70 m 는 Stanley 에 lookahead 가 없어 $L$ 과 비교할 수 없지만, 경로가 직선이라 0.70 m 를 가는 동안 경로 방향이 거의 바뀌지 않으므로 한 주기 동안 오래된 명령을 써도 위험이 작습니다.

실제 로봇에서는 여기에 측위 결과가 늦게 오는 시간, controller 의 계산 시간, motor driver 가 명령을 받아 바퀴를 돌리기까지의 시간이 지연으로 더해집니다.

그렇다고 주기를 무작정 높일 수도 없습니다. MPPI 의 한 주기 계산이 50 ms 를 넘으면 20 Hz 를 지키지 못하는데, 이때 `controller_server` 는 주기를
놓쳤다는 경고를 남깁니다. MPPI README 에는 `model_dt` 를 제어 주기와 같게(20 Hz 면 0.05 초) 두고 그보다 크게 두지 말라고 적혀 있습니다.

README 에는 또 horizon 동안 최고 속도로 가는 거리가 local costmap 크기의 절반보다 길면 costmap 밖을 보지 못해 속도가 제한된다고 적혀 있습니다. README 의 예처럼 3 초를
0.5 m/s 로 내다보면 costmap 은 반지름 1.5 m, 폭 3 m 이상이어야 합니다. 그래서 주기와 horizon, 최고 속도, costmap 크기는 함께 정해야 합니다.

**확인 문제.** Nav2 기본 설정(`controller_frequency` 20 Hz, MPPI horizon 56 step × 0.05 초)을 쓰되 `vx_max` 를 1.0 m/s 로 올린 로봇이 1.0 m/s 로 달립니다.
controller 의 한 주기 동안 몇 cm 를 갈까요? MPPI 의 horizon 동안에는 몇 m 를 내다볼까요?

<details><summary>답 보기</summary>

기본 `controller_frequency` 는 20 Hz 라서 한 주기는 $1 \div 20 = 0.05$ 초이고, 그동안 $1.0 \times 0.05 = 0.05$ m, 5 cm 를 갑니다. horizon 은
$56 \times 0.05 = 2.8$ 초라서 $1.0 \times 2.8 = 2.8$ m 를 내다봅니다. local costmap 은 반지름 2.8 m, 폭 5.6 m 이상이어야 이 horizon 을 다 쓸 수
있습니다.

</details>

## 핵심 질문

답을 열기 전에 자기 말로 먼저 말해 봅니다.

cross-track error 에만 P 제어를 걸면 왜 경로 주위를 흔들며 못 줄어들까요?

<details><summary>답 보기</summary>

경로 위에 도착한 순간 $e = 0$ 이라 회전 명령도 0 인데, 로봇은 이미 경로를 비스듬히 가로지르는 방향을 향하고 있어서 그대로 반대편으로 넘어갑니다. 직선에서
0.5 m 옆에서 출발하면 ±0.5 m 를 넘나들며 줄지 않고 0.52, 0.54, 0.56 m 로 조금씩 커집니다. heading 항이 D 항 역할을 하고, 곡선에서는 곡률 feedforward $v\kappa$ 가 있어야 0.12 m 의 남는 오차가 사라집니다.

</details>

differential drive 와 차는 같은 곡률을 어떻게 다른 명령으로 바꿀까요?

<details><summary>답 보기</summary>

differential drive 는 $\omega = v\kappa$ 로 바꿔 보내고, 두 바퀴 속도는 그 $v$, $\omega$ 에서 구합니다. 차는 $\delta = \arctan(W\kappa)$ 로 조향각을 정하는데,
$\tan\delta = W/R$ 이라서 예로 든 축간거리 2.7 m, 최대 35° 로는 반지름 3.86 m 보다 작게 돌 수 없습니다.

</details>

pure pursuit 는 어떻게 원호를 고르고, lookahead 거리 $L$ 이 짧을 때와 길 때 무엇이 달라질까요?

<details><summary>답 보기</summary>

$L$ 앞의 경로 점이 옆으로 $y$ 만큼 떨어져 있으면 곡률 $2y/L^2$ 의 원호를 고릅니다($L = 1$, $y = 0.25$ 면 0.5 /m). $L$ 이 짧으면 gain 이 커서 지연에 흔들리고,
길면 흔들리지 않지만 경로에 늦게 붙고 모퉁이를 가로지릅니다.

</details>

Stanley 와 MPC 는 pure pursuit 와 무엇이 다를까요?

<details><summary>답 보기</summary>

pure pursuit 는 앞쪽 점 하나를 보고 원호를 정합니다. Stanley 는 앞을 보지 않고 앞바퀴에서 잰 오차 $e$ 와 $\theta_e$ 로 앞바퀴 각도를 정합니다. MPC 는 앞으로의 horizon 동안 비용이 가장 작은 명령의 순서를 골라 첫 명령만 보내고, 다음 주기에 다시 계산합니다.

</details>

controller 주기는 로봇의 속도·지연과 어떻게 이어질까요?

<details><summary>답 보기</summary>

한 주기 동안 가는 거리가 lookahead $L$ 에 비해 커질수록 흔들리기 쉽습니다. 0.5 m/s 면 20 Hz 에서 2.5 cm, 5 Hz 에서 10 cm 를 갑니다. MPPI 처럼 계산이 큰 controller 는 한 주기가 50 ms 를 넘으면 20 Hz 를 지키지 못합니다.

</details>

지금까지 본 controller 는 로봇이 자기 위치를 정확히 알고 장애물이 costmap 에 이미 그려져 있다고 가정했는데, 자율주행 차에서는 위치를 아는
일과 장애물을 찾는 일이 각각 별도 module 의 몫입니다. 다음 강의에서는 센서에서 localization, perception, prediction, planning 을 거쳐
control 까지 이어지는 자율주행 stack 과, 각 단계의 지연이 시속 수십 km 로 달리는 차에서 몇 m 가 되는지를 다룹니다.

## 참고 자료

- R. Craig Coulter, [Implementation of the Pure Pursuit Path Tracking Algorithm](http://www.enseignement.polytechnique.fr/profs/informatique/Eric.Goubault/MRIS/coulter_r_craig_1992_1.pdf) (1992) —
  곡률 식의 유도, lookahead 거리가 경로 복귀와 유지에 주는 영향, Navlab 에서의 경험을 15 쪽에 담은 CMU 보고서
- Jarrod M. Snider, [Automatic Steering Methods for Autonomous Automobile Path Tracking](https://www.ri.cmu.edu/pub_files/2009/2/Automatic_Steering_Methods_for_Autonomous_Automobile_Path_Tracking.pdf) (2009) —
  pure pursuit, Stanley, kinematic controller, LQR 계열 controller 를 같은 차 모델과 코스에서 비교한 보고서(2 장의 tuning 결과와 결론 장 수록)
- Sebastian Thrun et al., [Stanley: The Robot that Won the DARPA Grand Challenge](https://doi.org/10.1002/rob.20147) (2006) —
  9.2 절의 Stanley steering controller 식과 실제 차에 더한 항
- Gabriel M. Hoffmann et al., [Autonomous Automobile Trajectory Tracking for Off-Road Driving](https://ai.stanford.edu/~gabeh/papers/hoffmann_stanley_control07.pdf) (2007) —
  Stanley 조향 식의 부호 규약(식 (1)·(2)), 수렴 속도의 증명, 실차에 더한 항(식 (9))
- Steve Macenski et al., [Regulated Pure Pursuit for Robot Path Tracking](https://arxiv.org/abs/2305.20026) (2023) — pure pursuit 계열의 정리와
  RPP 의 곡률·장애물 기반 속도 조절, TurtleBot3 실험 결과
- Nav2, [Regulated Pure Pursuit README](https://github.com/ros-navigation/navigation2/blob/jazzy/nav2_regulated_pure_pursuit_controller/README.md) —
  parameter 목록과 기본값, lookahead 를 고르는 요령
- Nav2, [MPPI Controller README](https://github.com/ros-navigation/navigation2/blob/jazzy/nav2_mppi_controller/README.md) — MPPI 의 동작,
  critic 목록, `model_dt`·horizon·costmap 크기를 맞추는 요령
- Dieter Fox, Wolfram Burgard, Sebastian Thrun, [The Dynamic Window Approach to Collision Avoidance](https://doi.org/10.1109/100.580977) (1997) —
  속도 공간에서 dynamic window 를 정하고 목적 함수로 고르는 원 논문
- Grady Williams et al., [Aggressive Driving with Model Predictive Path Integral Control](https://doi.org/10.1109/ICRA.2016.7487277) (2016) —
  GPU 에서 계산하는 sampling 기반 MPC 인 MPPI 를 1/5 크기 AutoRally 차의 공격적 주행에 적용한 논문
- Nav2, [DWB 의 standard_traj_generator.cpp](https://github.com/ros-navigation/navigation2/blob/humble/nav2_dwb_controller/dwb_plugins/src/standard_traj_generator.cpp)·[one_d_velocity_iterator.hpp](https://github.com/ros-navigation/navigation2/blob/humble/nav2_dwb_controller/dwb_plugins/include/dwb_plugins/one_d_velocity_iterator.hpp)와 [nav2_params.yaml](https://github.com/ros-navigation/navigation2/blob/humble/nav2_bringup/params/nav2_params.yaml)(Humble) —
  dynamic window 를 `sim_time` 으로 정하는 소스와 DWB 의 기본 설정
