---
id: flow-matching
title: Flow Matching
branch: generative
requires: [diffusion-policy]
hours: 2
summary: noise 와 데이터를 잇는 직선 위의 속도를 network 가 맞히게 학습하고, 그 속도로 Euler step 몇 번만 밟아 sample 을 만드는 생성 방법을 다룹니다. target velocity, step 수와 품질, diffusion 과의 비교, π0·GR00T N1 의 action 생성을 봅니다.
papers:
  - title: "Flow Matching for Generative Modeling"
    authors: Yaron Lipman, Ricky T. Q. Chen, Heli Ben-Hamu, Maximilian Nickel, Matt Le
    year: 2022
    url: https://arxiv.org/abs/2210.02747
  - title: "Flow Straight and Fast: Learning to Generate and Transfer Data with Rectified Flow"
    authors: Xingchao Liu, Chengyue Gong, Qiang Liu
    year: 2022
    url: https://arxiv.org/abs/2209.03003
  - title: "Building Normalizing Flows with Stochastic Interpolants"
    authors: Michael S. Albergo, Eric Vanden-Eijnden
    year: 2022
    url: https://arxiv.org/abs/2209.15571
  - title: "Flow Matching Guide and Code"
    authors: Yaron Lipman et al.
    year: 2024
    url: https://arxiv.org/abs/2412.06264
  - title: "π0: A Vision-Language-Action Flow Model for General Robot Control"
    authors: Kevin Black et al.
    year: 2024
    url: https://arxiv.org/abs/2410.24164
  - title: "GR00T N1: An Open Foundation Model for Generalist Humanoid Robots"
    authors: NVIDIA et al.
    year: 2025
    url: https://arxiv.org/abs/2503.14734
---

# Flow Matching

```animation
flow-matching-intro
```

[DDPM](../ddpm/README.md) 으로 로봇 행동을 만드는 Diffusion Policy 는 noise 를 100 단계에 걸쳐 걷어 내도록 학습합니다. 실제 로봇에서는 100
단계를 다 밟을 시간이 없어서 DDIM 이라는 계산으로 10 단계만 밟지만, 그렇게 줄여도 NVIDIA RTX 3080 GPU 에서 action chunk(행동 한 덩어리) 하나를
만드는 데 0.1 초가 걸립니다.

이 방식은 학습을 100 단계로 하고 쓸 때만 계산을 고쳐 단계를 건너뜁니다. 처음부터 몇 단계 만에 noise 에서 행동까지 가도록 학습할 수는 없을까요?

2022 년에 발표된 flow matching 은 noise 와 데이터를 직선으로 잇고 그 직선을 따라 움직이는 속도를 network 가 맞히게 하는 방법입니다.
경로가 곧은 만큼 큰 step 몇 번만으로도 데이터에 닿습니다.

Physical Intelligence 의 VLA 모델 π0 는 action 50 개(1 초에 명령을 50 번 보내는 로봇의 1 초 분량)를 flow matching 으로 만듭니다.
network 를 10 번 써서 만드는데, 이 10 번이 RTX 4090 에서 27 ms 걸립니다. 이미지와 지시문을 읽는 계산까지 합하면 73 ms 이고(뒤의 π0 절),
GPU 와 하는 일이 달라서 위의 0.1 초와 직접 견줄 수는 없습니다.

## DDPM sampling 의 step 수

DDPM 은 sample(새로 만든 데이터 하나)을 만들 때 표준 정규분포 $\mathcal N(0, 1)$ 에서 뽑은 값에서 출발해 network 가 맞힌 noise 를 한
step 씩 걷어 냅니다. step 하나에 network 를 한 번 쓰므로 $T$ step 이면 network 를 $T$ 번 씁니다. DDPM 원논문은 $T = 1000$ 이고 Diffusion Policy 는 $T = 100$ 입니다.

DDPM 의 reverse step 식은 한 step 의 변화가 작다는 가정에서 나왔기 때문에 step 을 크게 건너뛰면 식이 성립하지 않습니다. 이 식은 끝에 새 noise 도
더하므로 같은 값에서 출발해도 결과가 매번 달라집니다. 아래 그림 왼쪽은 DDPM 강의의 $T = 5$ sampling 계산표에서 0.60 이 2.00 에 닿기까지의 경로이고,
step 마다 움직인 양이 제각각입니다.

![왼쪽은 DDPM 의 T = 5 sampling 경로로 step 마다 이동량이 들쭉날쭉하고, 오른쪽은 noise −1 과 데이터 2 를 잇는 직선으로 t 가 0.25 늘 때마다 0.75 씩 일정하게 움직인다](figures/ddpm-vs-line.svg)

그림 오른쪽처럼 noise $-1$ 과 데이터 2 를 처음부터 직선으로 이어 두면 일정하게 움직입니다. 출발점에서 시간 1 동안 3 만큼 간다는
것만 알면 중간을 건너뛰고 $-1 + 3 \times 1 = 2$ 로 한 번에 도착할 수 있습니다. 이 아이디어는 2022 년에 Lipman 등(Flow Matching), Liu 등(rectified
flow), Albergo 와 Vanden-Eijnden(stochastic interpolant)이 거의 같은 시기에 따로 발표했습니다.

**확인 문제.** network 한 번에 0.02 초가 걸립니다. step 1000 번, 100 번, 10 번으로 sample 하나를 만들면 각각 몇 초가 걸릴까요?

<details><summary>답 보기</summary>

| step 수 | 계산 | 시간 |
| --- | --- | --- |
| 1000 | $1000 \times 0.02$ | 20 초 |
| 100 | $100 \times 0.02$ | 2 초 |
| 10 | $10 \times 0.02$ | 0.2 초 |

걸리는 시간은 network 를 쓰는 횟수에 그대로 비례합니다.

</details>

## 속도와 velocity field

flow matching 의 network 가 출력하는 값은 속도입니다. 속도는 시간 1 동안 움직이는 거리라서, 속도가 일정하면 나중 위치는 처음 위치에 속도 × 지난
시간을 더한 값이 됩니다. 이 강의에서 시간 $t$ 는 초가 아니라 출발(0)부터 도착(1)까지 얼마나 왔는지를 나타내는 숫자입니다.

flow matching 에서는 점의 위치와 시각에 따라 속도가 달라집니다. 위치 $x$ 와 시각 $t$ 를 넣으면 그 자리의 속도를 정해 주는 규칙을
**velocity field** 라고 하고 $v(x, t)$ 로 적습니다. field 는 물리학에서 공간의 자리마다 값이 하나씩 정해져 있는 것을 가리키는 말입니다. 시각
1 에 위치 2 에 닿게 하는 규칙을 예로 들면, 그 자리에서 필요한 속도는 남은 거리 $2 - x$ 를 남은 시간 $1 - t$ 로 나눈 값입니다.

$$
v(x, t) = \frac{2 - x}{1 - t}
$$

![규칙 v(x, t) = (2 − x) ÷ (1 − t) 의 velocity field. 화살표는 모두 t = 1 에서 x = 2 를 향하고, 화살표를 따라 움직인 점은 직선을 그리며 2 에 닿는다](figures/velocity-field.svg)

velocity field 는 일기예보의 바람 지도가 지역마다 바람의 방향과 세기를 화살표로 그려 두는 것과 같습니다. 위치가 변하는 비율이 그 자리의 속도와
같다는 조건은 아래처럼 적습니다.

$$
\frac{dx}{dt} = v(x, t)
$$

$\frac{dx}{dt}$ 는 "$x$ 가 $t$ 에 따라 변하는 비율" 로 읽습니다. 변하는 비율의 규칙만 주고 위치를 구하게 하는 이런 식을 ODE(ordinary
differential equation, 상미분방정식)라고 합니다. flow matching 은 network 로 $v$ 를 배우고, 이 ODE 를 $t = 0$ 부터 1 까지 풀어 noise 를
데이터로 옮깁니다.

**확인 문제.** 위 규칙 $v(x, t) = (2 - x) \div (1 - t)$ 에서 $x = 0$, $t = 0.5$ 와 $x = 4$, $t = 0$ 의 속도는 얼마일까요?

<details><summary>답 보기</summary>

$x = 0$, $t = 0.5$ 는 남은 거리 $2 - 0 = 2$ 를 남은 시간 $1 - 0.5 = 0.5$ 로 나눠 4 이고, $x = 4$, $t = 0$ 은 $(2 - 4) \div 1 = -2$ 입니다.

</details>

## 직선 경로와 target velocity

데이터를 $x_1$ 이라 하고 $\mathcal N(0, 1)$ 에서 뽑은 noise 를 $\epsilon$("엡실론")이라 할 때, 둘을 잇는 직선 위에서 시각 $t$ 의 점은
아래와 같습니다.

$$
x_t = (1 - t)\,\epsilon + t\,x_1
$$

두 계수의 합이 언제나 1 이라서 $t = 0$ 이면 noise 그대로이고
$t = 1$ 이면 데이터 그대로입니다. 그 사이의 값은 둘을 $1 - t : t$ 로 섞은 값인데, $\epsilon = -1$, $x_1 = 2$ 로 계산하면 아래 표와 같습니다.

| $t$ | $(1 - t) \times \epsilon$ | $t \times x_1$ | $x_t$ |
| --- | --- | --- | --- |
| 0 | $1 \times (-1) = -1$ | $0 \times 2 = 0$ | $-1$ |
| 0.25 | $0.75 \times (-1) = -0.75$ | $0.25 \times 2 = 0.5$ | $-0.25$ |
| 0.5 | $0.5 \times (-1) = -0.5$ | $0.5 \times 2 = 1$ | 0.5 |
| 1 | $0 \times (-1) = 0$ | $1 \times 2 = 2$ | 2 |

$t$ 가 0.25 늘 때마다 $x_t$ 는 0.75 씩 늘어나므로 속도는 $0.75 \div 0.25 = 3$ 이고, 이 값은 $x_1 - \epsilon = 2 - (-1)$ 과 같습니다. 괄호를
풀어 $t$ 가 곱해진 항끼리 묶으면 어떤 $\epsilon$, $x_1$ 에서도 속도는 $x_1 - \epsilon$ 입니다.

$$
x_t = \epsilon - t\,\epsilon + t\,x_1 = \epsilon + t\,(x_1 - \epsilon)
$$

마지막 식은 "처음 위치 + 속도 × 지난 시간" 꼴이라서 처음 위치는 $\epsilon$ 이고 속도는 $x_1 - \epsilon$ 입니다. 이 속도에는 $t$ 가 없어서 직선
위 어디서나 같고, network 가 맞혀야 할 정답이 바로 이 값입니다. 이것을 **target velocity** 라고 부릅니다.

![noise ε 와 데이터 x₁ 을 잇는 직선 경로의 예 두 개. ε = −1, x₁ = 2 인 직선은 속도가 늘 3 이고, ε = 0.5, x₁ = −2 인 직선은 속도가 늘 −2.5 다](figures/straight-path.svg)

데이터가 숫자 여러 개를 묶은 vector 이면 noise 도 같은 개수의 숫자를 따로 뽑고 자리마다 같은 계산을 합니다. $\epsilon = (0.5, -1)$,
$x_1 = (2, 0)$ 이면 target velocity 는 $(2 - 0.5,\ 0 - (-1)) = (1.5,\ 1)$ 입니다. 로봇의 action chunk 는 숫자가 수백 개인 vector 지만, 이처럼
자리마다 직선을 따로 그어 계산합니다.

> **오해** DDPM 처럼 여기서도 $x_0$ 이 원래 데이터이고, 아래첨자가 클수록 noise 가 많습니다.
>
> **사실** 이 강의는 Lipman 등의 논문과 π0 논문을 따라 noise 를 $x_0 = \epsilon$, 데이터를 $x_1$ 로 적어서 $t$ 가 커질수록 데이터에 가깝습니다. π0 의 공개 구현처럼 $t = 1$ 을 noise 로 두는
> 코드도 있으니, 다른 자료는 어느 쪽이 noise 인지 확인하고 읽어야 합니다.

<details><summary><b>심화: DDPM 의 섞는 식과의 차이</b></summary>

DDPM 도 데이터와 noise 를 섞은 값에서 출발합니다. 한 번에 건너뛰는 식 $x_t = \sqrt{\bar\alpha_t}\,x_0 + \sqrt{1 - \bar\alpha_t}\,\epsilon$ 의
두 계수는 $\bar\alpha_t$(DDPM 강의에서 본, 원래 값이 남는 비율)에서 정해집니다. 두 계수의 제곱의 합이 1 이라서 섞은 값이 퍼진 정도(분산)가 1 로 유지됩니다. 예를 들어
$\bar\alpha_t = 0.5$ 이면 두 계수가 모두 $\sqrt{0.5} \approx 0.71$ 입니다. flow matching 은 두 계수 $1 - t$ 와 $t$ 의 합이 1 이 되게 섞어서, $t$ 를
바꿔 가며 찍은 점들이 한 직선 위에 놓입니다. Lipman 등은 이 경로를 optimal transport(한 분포를 다른 분포로 최소 비용으로 옮기는 문제) 의 해에서 따와 OT 경로라고 불렀습니다.
논문의 식은 $x_t = (1 - (1 - \sigma_{\min})\,t)\,\epsilon + t\,x_1$ 이고, $\sigma_{\min}$ 은 끝점($t = 1$)에서도 noise 의 폭을 아주 조금 남기는 값입니다.
$\sigma_{\min} = 0$ 으로 두면 이 강의의 식이 됩니다.

</details>

**확인 문제.** $\epsilon = 1.5$, $x_1 = 2$ 입니다. target velocity 와 $t = 0.4$ 의 $x_t$ 는 얼마일까요?

<details><summary>답 보기</summary>

① target velocity 는 $x_1 - \epsilon = 2 - 1.5 = 0.5$ 입니다.

② $x_{0.4} = \epsilon + t\,(x_1 - \epsilon) = 1.5 + 0.4 \times 0.5 = 1.7$ 입니다.

③ 섞는 식으로 구해도 $0.6 \times 1.5 + 0.4 \times 2 = 0.9 + 0.8 = 1.7$ 로 같습니다.

</details>

## conditional flow matching loss

생성할 때는 noise $\epsilon$ 만 있을 뿐 그 noise 가 어느 데이터와 짝인지 모르므로, $x_1 - \epsilon$ 을 직접 계산하지 못하고 network 가
대신 예측합니다. network 는 지금 위치 $x_t$ 와 시각 $t$ 를 받아 그 자리의 속도 $v_\theta(x_t, t)$ 를 출력하고, $\theta$("세타")는 network 의
weight 전체를 가리킵니다.

같은 위치라도 시각에 따라 맞는 속도가 달라서 시각 $t$ 도 함께 넣습니다. 데이터가 2 하나뿐이어도 위치 0.5 에서 맞는 속도는 $t = 0$ 이면
$1.5 \div 1 = 1.5$ 이고, $t = 0.5$ 이면 $1.5 \div 0.5 = 3$ 입니다.

학습 한 step 은 아래 순서입니다.

1. 데이터에서 $x_1$ 을 하나 꺼내고, $\mathcal N(0, 1)$ 에서 noise $\epsilon$ 을 뽑습니다
2. 0 과 1 사이의 어느 값이든 같은 probability 로 나오게 시각 $t$ 를 뽑습니다. 이 분포를 uniform 분포라 하고 $t \sim \mathcal U[0, 1]$ 로 적습니다
3. $x_t = (1 - t)\,\epsilon + t\,x_1$ 을 만들어 network 에 $x_t$ 와 $t$ 를 넣습니다
4. network 의 출력과 target velocity $x_1 - \epsilon$ 의 차이를 제곱해 loss 를 구하고, gradient descent 로 loss 가 줄어드는 쪽으로 $\theta$
   를 조금 고칩니다

아래 그림은 $x_1 = 2$, $\epsilon = -1$, $t = 0.5$ 가 뽑히고 학습 도중의 network 가 2.5 를 출력한 예입니다.

![학습 한 step 의 예. x_t = 0.5 와 t = 0.5 를 받은 network 가 2.5 를 내면, 정답 속도 x₁ − ε = 3 과의 차이로 loss (3 − 2.5)² = 0.25 를 구한다](figures/train-step.svg)

$t = 0$ 부터 차례로 걸어갈 필요 없이 섞는 식으로 $x_t$ 를 바로 만들고, 학습하는 동안 $t$ 를 고르게 뽑으므로 network 는 모든 시각의 속도를 배웁니다.
정답 $x_1 - \epsilon$ 은 쌍 $(\epsilon, x_1)$ 하나를 정해 두어야 계산됩니다. Lipman 등은 이렇게 쌍 하나를 조건(condition)으로 고정한다는
뜻에서 이 loss 를 **conditional flow matching loss** 라고 불렀습니다. 여기서 조건은 쌍 하나를 고정한다는 뜻이고, π0 처럼 network 에 관측을 입력으로 넣는다는
뜻과는 다릅니다.

DDPM 과 나란히 놓으면 학습하는 순서는 같고 network 가 맞히는 값만 다릅니다.

| | DDPM | flow matching |
| --- | --- | --- |
| network 가 맞히는 값 | 섞인 noise $\epsilon$ | 직선의 속도 $x_1 - \epsilon$ |
| 시각 입력 | step 번호 (1 ~ $T$ 의 정수) | $t$ (0 ~ 1 의 실수) |
| $x_t$ 를 만드는 식 | $\sqrt{\bar\alpha_t}\,x_0 + \sqrt{1 - \bar\alpha_t}\,\epsilon$ | $(1 - t)\,\epsilon + t\,x_1$ |
| $x_1 = 2$, $\epsilon = -1$ 일 때 정답 | $-1$ | 3 |

<details><summary><b>심화: 여러 예의 평균과 loss 의 식</b></summary>

여러 예를 한꺼번에 학습할 때는 각 예의 loss 를 평균합니다. 아래 표의 network 출력은 학습 도중이라고 보고 정한 값입니다.

| 예 | $x_1$ | $\epsilon$ | $t$ | $x_t$ | target $x_1 - \epsilon$ | 출력 | loss |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 2 | $-1$ | 0.5 | $-0.5 + 1 = 0.5$ | 3 | 2.5 | $(3 - 2.5)^2 = 0.25$ |
| 2 | $-2$ | 0.5 | 0.4 | $0.3 - 0.8 = -0.5$ | $-2.5$ | $-1.5$ | $(-2.5 + 1.5)^2 = 1$ |
| 3 | 2 | 1 | 0.25 | $0.75 + 0.5 = 1.25$ | 1 | 1.2 | $(1 - 1.2)^2 = 0.04$ |

세 loss 의 평균은 $(0.25 + 1 + 0.04) \div 3 = 0.43$ 입니다. 기호로는 아래처럼 씁니다.

$$
L = \frac{1}{N}\sum_{i=1}^{N} \Big\lVert (x_{1,i} - \epsilon_i) - v_\theta(x_{t_i}, t_i) \Big\rVert^2,
\qquad x_{t_i} = (1 - t_i)\,\epsilon_i + t_i\,x_{1,i}
$$

$N$ 은 예의 개수이고, $\sum$ 은 1 번째부터 $N$ 번째까지 모두 더하라는 기호이며, $\lVert \cdot \rVert^2$ 은 자리마다 제곱해 더한 값입니다.
위 표라면 $N = 3$ 이고 $L = 0.43$ 입니다. 숫자 2 개짜리 데이터에서 target 이 $(1.5, 1)$ 이고 network 가 $(1.2, 1.4)$ 를 출력했다면 loss 는
$(1.5 - 1.2)^2 + (1 - 1.4)^2 = 0.09 + 0.16 = 0.25$ 입니다.

</details>

**확인 문제.** $x_1 = -2$, $\epsilon = 1$, $t = 0.5$ 이고 network 가 $-2$ 를 출력했습니다. 이 예의 loss 는 얼마일까요?

<details><summary>답 보기</summary>

① target velocity 는 $x_1 - \epsilon = -2 - 1 = -3$ 입니다.

② loss 는 $(-3 - (-2))^2 = (-1)^2 = 1$ 입니다.

$x_t = 0.5 \times 1 + 0.5 \times (-2) = -0.5$ 는 network 의 입력이고, loss 계산에는 직접 쓰이지 않습니다.

</details>

## Euler 법

network 가 속도를 출력해도 속도가 자리마다 바뀌기 때문에 위치를 바로 구할 수는 없습니다. 그래서 0 부터 1 까지를 $n$ 토막으로 잘라, 한 토막
동안은 속도가 바뀌지 않는다고 보고 직진하기를 되풀이합니다. 이 방법을 **Euler 법**이라고 합니다.

$$
x_{\text{새}} = x + \Delta t \times v(x, t), \qquad \Delta t = \frac{1}{n}
$$

$\Delta t$("델타 t")는 한 토막의 길이이고, 한 번 직진하는 것을 step 이라 부릅니다. flow matching 에서는 network 가 $v$ 를 출력하므로 step 하나에
network 를 한 번 씁니다.

경로가 직선이면 Euler 법은 오차가 없습니다. 앞의 규칙 $v(x, t) = (2 - x) \div (1 - t)$ 를 따라 $x = -1$ 에서 출발한 점은 속도가 줄곧 3 이라서
$n = 1$ 이어도 $-1 + 1 \times 3 = 2$ 로 정확합니다.

속도가 step 도중에 바뀌면 오차가 생깁니다. 속도가 시각에 따라 $v = 2t$ 로 커지는 점을 봅시다. $t^2$ 의 변화율이 $2t$ 라서([미분](../derivatives/README.md) 의 power rule) 이 점은 $x = t^2$ 을 따라 움직이고, $t = 1$ 에 위치 1 에 닿습니다.
Euler 법은 step 을 시작할 때의 속도로 끝까지 직진하므로, 이 점처럼 step 도중에 빨라지면 매번 실제보다 덜 갑니다.

![속도가 v = 2t 로 커질 때의 Euler 법. 실제 위치는 초록 점선 x = t² 를 따라 1 에 닿고, Euler 법이 닿는 위치는 step 수 1·2·4·10 에서 각각 0·0.5·0.75·0.9 다](figures/euler-curve.svg)

위 그림에서 $n = 2$ 이면 $0.5 = 1 - \frac{1}{2}$ 에, $n = 4$ 이면 $0.75 = 1 - \frac{1}{4}$ 에 닿습니다. 닿는 위치는 $1 - \frac{1}{n}$ 이라서 오차가 정확히 $\frac{1}{n}$ 입니다(유도는 아래 심화). step 을 잘게 나눌수록 한 step 안에서 속도가 덜 바뀌어 오차가 줄지만, step 마다 network 를 한 번
쓰므로 시간은 그만큼 늘어납니다. flow matching 이 경로를 직선으로 정하는 것은 step 을 늘리지 않고도 오차를 줄이기 위해서입니다.

> **오해** step 은 많을수록 좋습니다.
>
> **사실** 생성 경로가 직선이면(데이터가 하나일 때) step 1 번과 1000 번의 결과가 같아서 나머지 999 번은 시간만 씁니다. 데이터가 여럿이면 학습 정답의 직선들이 엇갈려 생성 경로가 휘므로 step 이 필요합니다(아래 절).

<details><summary><b>심화: v = 2t 의 Euler 계산표와 Heun 법</b></summary>

$v = 2t$ 인 점을 0 에서 출발시켜 $n = 4$($\Delta t = 0.25$)로 걸으면 아래와 같습니다.

| step 시작 시각 $t$ | 그때 속도 $2t$ | 이동 $0.25 \times 2t$ | 새 위치 |
| --- | --- | --- | --- |
| 0 | 0 | 0 | 0 |
| 0.25 | 0.5 | 0.125 | 0.125 |
| 0.5 | 1 | 0.25 | 0.375 |
| 0.75 | 1.5 | 0.375 | 0.75 |

$n = 10$ 이면 이동량의 합이 $0.1 \times 2 \times (0 + 0.1 + \cdots + 0.9) = 0.2 \times 4.5 = 0.9$ 입니다. 일반적으로 $n$ step 의 결과는
$\frac{2}{n^2}(0 + 1 + \cdots + (n - 1)) = \frac{n - 1}{n} = 1 - \frac{1}{n}$ 입니다.

Heun 법은 step 하나에서 속도를 두 번 구해 평균을 냅니다. 먼저 Euler 법처럼 한 번 직진해 도착할 자리 $\tilde x$("$x$ 틸데")를 어림하고, 그
자리의 속도를 한 번 더 구한 뒤 두 속도의 평균으로 다시 직진합니다. 이름은 독일 수학자 Karl Heun 에서 왔습니다.

$$
\tilde x = x + \Delta t \times v(x, t), \qquad
x_{\text{새}} = x + \Delta t \times \frac{v(x, t) + v(\tilde x, t + \Delta t)}{2}
$$

$v = 2t$ 를 Heun 법 1 step($\Delta t = 1$)으로 계산하면 출발 속도 0 과 $t = 1$ 의 속도 2 를 평균한 1 로 직진해 $0 + 1 \times 1 = 1$ 에
정확히 닿습니다. Heun 법은 step 하나에 network 를 두 번 쓰므로 Euler 법과는 network 를 쓰는 횟수를 맞춰 비교합니다. network 를 똑같이 2 번
쓸 때 Euler 2 step 은 0.5 에 닿고 Heun 1 step 은 1 에 닿습니다. 속도가 바뀌지 않는 직선 경로에서는 두 속도가 같아서 Heun 법이 얻는 것 없이
network 만 한 번 더 씁니다.

![v = 2t 인 점의 Euler 법과 Heun 법. 둘 다 network 를 두 번 쓰는데, Euler 2 step 은 0.5 에 닿고 Heun 1 step 은 시작 속도 0 과 끝 속도 2 의 평균 1 로 직진해 실제 값 1 에 닿는다](figures/heun.svg)

</details>

**확인 문제.** $v = 2t$ 인 점을 0 에서 출발시켜 $n = 5$ 로 걸으면 $t = 1$ 의 위치는 어디일까요? 오차는 얼마일까요?

<details><summary>답 보기</summary>

$\Delta t = 1 \div 5 = 0.2$ 이고, step 시작 시각과 속도는 아래와 같습니다.

| step 시작 시각 $t$ | 0 | 0.2 | 0.4 | 0.6 | 0.8 |
| --- | --- | --- | --- | --- | --- |
| 속도 $2t$ | 0 | 0.4 | 0.8 | 1.2 | 1.6 |

이동량의 합은 $0.2 \times (0 + 0.4 + 0.8 + 1.2 + 1.6) = 0.2 \times 4 = 0.8$ 입니다. 답은 위치 0.8, 오차 $1 - 0.8 = 0.2 = \frac{1}{5}$ 입니다.

</details>

## 엇갈리는 경로와 marginal velocity field

데이터가 $+2$ 와 $-2$ 반반인 경우를 봅시다. 데이터의 값이 몰린 곳을 봉우리라고 하는데, 이 데이터는 봉우리가 둘입니다. 학습할 때는 noise 와
데이터를 무작위로 짝짓기 때문에 $+2$ 로 가는 직선과 $-2$ 로 가는 직선이 서로 엇갈립니다.

쌍 A 가 $\epsilon = -2$ 에서 $x_1 = +2$ 로 가고 쌍 B 가 $\epsilon = 2$ 에서 $x_1 = -2$ 로 가면, 두 직선은 $t = 0.5$ 에서 같은 자리 0 을
지납니다. 그런데 target velocity 는 쌍 A 가 $2 - (-2) = 4$ 이고 쌍 B 는 $-2 - 2 = -4$ 입니다.

![왼쪽은 데이터 +2, −2 와 무작위 noise 를 짝지어 그은 직선 18 개의 예로, 서로 여러 번 엇갈린다. 오른쪽은 속도 +4 인 직선과 속도 −4 인 직선이 t = 0.5, x = 0 에서 만나는 모습이다](figures/crossing.svg)

network 는 $x_t = 0$, $t = 0.5$ 만 보므로 두 경우에 같은 값 $c$ 를 출력합니다. 두 쌍이 같은 probability 로 나온다면 평균 loss 는 아래와 같습니다.

| 출력 $c$ | 쌍 A 의 loss $(4 - c)^2$ | 쌍 B 의 loss $(-4 - c)^2$ | 평균 |
| --- | --- | --- | --- |
| 4 | 0 | 64 | 32 |
| 2 | 4 | 36 | 20 |
| 0 | 16 | 16 | 16 |
| $-2$ | 36 | 4 | 20 |

평균 loss 를 가장 작게 하는 출력은 두 정답의 평균 0 이고, 그때도 loss 는 16 이라 0 이 되지 않습니다. 차이의 제곱으로 학습한 network 는 같은
입력에 정답이 여럿이면 그 평균을 배웁니다.

평균에서 정답마다 차지하는 비중은 그 자리를 지나는 쌍 가운데 그 정답을 가진 쌍의 비율이고, 이 비율이 probability 입니다. 예를 들어 $t = 0.5$,
$x_t = 0.25$ 를 지나는 쌍이 100 개라면 $+2$ 로 가는 쌍이 약 88 개이고 $-2$ 로 가는 쌍이 약 12 개입니다(계산은 아래 심화). 그 자리의 두 쌍을 하나씩 보면
아래와 같습니다.

| 쌍 | $x_1$ | $\epsilon$ | target velocity $x_1 - \epsilon$ | $(x_1 - x_t) \div (1 - t)$ |
| --- | --- | --- | --- | --- |
| C | 2 | $-1.5$ | $2 - (-1.5) = 3.5$ | $(2 - 0.25) \div 0.5 = 3.5$ |
| D | $-2$ | 2.5 | $-2 - 2.5 = -4.5$ | $(-2 - 0.25) \div 0.5 = -4.5$ |

마지막 두 칸이 같은 것은 섞는 식을 $\epsilon = (x_t - t\,x_1) \div (1 - t)$ 로 바꿔 $x_1 - \epsilon$ 에 넣으면 $(x_1 - x_t) \div (1 - t)$ 가 되기 때문입니다
(전개는 아래 심화). target velocity 는 데이터까지 남은 거리를 남은 시간으로 나눈 값이고, 남은 시간 0.5 는 두 쌍에 같습니다.

그래서 target velocity 에 probability 를 곱해 더한 평균은 $x_1$ 의 평균을 같은 식에 넣은 값과 같습니다. 두 쌍의 평균은
$0.88 \times 3.5 + 0.12 \times (-4.5) = 2.54$ 이고, $x_1$ 의 평균 $0.88 \times 2 + 0.12 \times (-2) = 1.52$ 를 넣은 $(1.52 - 0.25) \div 0.5$ 도 2.54 입니다.
일반적으로 network 가 배우는 속도는 아래 식입니다.

$$
v(x_t, t) = \frac{\hat x_1 - x_t}{1 - t}
$$

$\hat x_1$("$x_1$ 햇")은 지금 자리를 지나는 쌍들의 데이터 $x_1$ 에 probability 를 곱해 더한 평균이고, 모자 기호는 추정한 값이라는 표시입니다.
$t = 0$ 에서는 짝이 $+2$ 이든 $-2$ 이든 $x_0 = \epsilon$ 을 똑같이 $\mathcal N(0, 1)$ 에서 뽑으므로 어느 자리에서나 probability 가 반반이고,
$\hat x_1 = 0.5 \times 2 + 0.5 \times (-2) = 0$ 이라 $v(x, 0) = -x$ 입니다. 처음에는 모든 점이 두 데이터의 평균 0 을 향하고, $t$ 가 커져
어느 데이터로 갈지 드러나면 $\hat x_1$ 이 $+2$ 나 $-2$ 쪽으로 기웁니다.

![데이터가 +2 와 −2 반반일 때 network 가 배우는 속도와 그 속도를 따라간 파란 경로. 경로는 처음에 0 쪽으로 조금 모였다가 갈라져, 서로 엇갈리지 않고 +2 나 −2 에 닿는다](figures/marginal-field.svg)

위 그림의 파란 선은 network 가 배운 속도를 따라 아주 잘게 걸은 경로입니다. 한 자리에서 network 가 출력하는 속도는 하나뿐이라서, 두 경로가 같은
자리에 오면 그 뒤로는 같은 길을 갑니다. 그래서 학습된 경로끼리는 엇갈리지 않습니다.

쌍 하나하나의 속도를 평균해 만든 field 를 **marginal velocity field** 라고 합니다. marginal 은 표의 가장자리(margin)에 행이나 열의
합을 적던 데서 온 확률 용어입니다. Lipman 등은 conditional flow matching loss 로 학습한 network 가 이 field 를 배우고, 이 field 를 따라가면
$\mathcal N(0, 1)$ 의 분포가 데이터의 분포로 옮겨진다는 것을 보였습니다(이 강의처럼 경로 끝의 폭 $\sigma_{\min}$ 을 0 으로 두면 정확히 데이터로 갑니다). 그래서 network 가 쌍을 몰라도 데이터를 만들 수 있고, 위
그림에서 양수 noise 는 $+2$ 로 가고 음수 noise 는 $-2$ 로 가서 sample 이 반반으로 나뉩니다.

> **오해** 학습의 정답이 직선이니 생성 경로도 직선입니다.
>
> **사실** 데이터가 하나뿐이면 그렇지만, 데이터가 여럿이면 직선들이 엇갈리는 자리에서 network 가 평균을 내므로 생성 경로는 휩니다. flow matching 의 경로는 DDPM 보다 곧을 뿐 완전한 직선은 아닙니다.

<details><summary><b>심화: 남은 거리 ÷ 남은 시간과 probability 의 계산</b></summary>

섞는 식을 $\epsilon$ 에 대해 풀면 $\epsilon = (x_t - t\,x_1) \div (1 - t)$ 이고, 이것을 target velocity 에 넣으면 아래와 같습니다.

$$
x_1 - \epsilon = x_1 - \frac{x_t - t\,x_1}{1 - t} = \frac{(1 - t)\,x_1 - x_t + t\,x_1}{1 - t} = \frac{x_1 - x_t}{1 - t}
$$

target velocity 는 데이터까지 남은 거리 $x_1 - x_t$ 를 남은 시간 $1 - t$ 로 나눈 값입니다. 남은 시간은 그 자리를 지나는 모든 쌍에 같으므로,
$x_1$ 을 먼저 평균해 $\hat x_1$ 로 바꾼 뒤 나눠도 결과가 같습니다. 앞의 velocity field 예 $(2 - x) \div (1 - t)$ 는 데이터가 2 하나뿐일 때의 답이었습니다.

$t = 0.5$, $x_t = 0.25$ 에서 $+2$ 쪽 probability 는 아래처럼 구합니다. $x_1 = +2$ 인 쌍의 $x_{0.5} = 0.5\,\epsilon + 1$ 은 1 을 가운데로 표준편차
0.5 만큼 퍼져 있고, $x_1 = -2$ 인 쌍은 $-1$ 을 가운데로 같은 폭만큼 퍼져 있습니다. 0.25 는 1 에서 표준편차 1.5 개만큼($z = 1.5$), $-1$ 에서 2.5 개만큼($z = 2.5$)
떨어져 있습니다.

종 모양 곡선(Gaussian 밀도)의 높이는 $\exp(-z^2 \div 2) \div \sqrt{2\pi}$ 를 곡선의 폭 0.5 로 나눈 값입니다. $z = 1.5$ 이면 $0.13 \div 0.5 = 0.26$ 이고
$z = 2.5$ 이면 $0.0175 \div 0.5 = 0.035$ 입니다. 데이터가 반반이므로 probability 는 높이의 비와 같고, 합이 1 이 되게 나누면
$0.26 \div 0.295 \approx 0.88$ 과 $0.035 \div 0.295 \approx 0.12$ 입니다.

| $t$ | $x_t$ | $+2$ 쪽 probability | $\hat x_1$ | $v = (\hat x_1 - x_t) \div (1 - t)$ |
| --- | --- | --- | --- | --- |
| 0 | 0.5 | 0.50 | 0 | $(0 - 0.5) \div 1 = -0.5$ |
| 0 | $-1.2$ | 0.50 | 0 | $(0 + 1.2) \div 1 = 1.2$ |
| 0.5 | 0 | 0.50 | 0 | $0 \div 0.5 = 0$ |
| 0.5 | 0.25 | 0.88 | $0.88 \times 2 + 0.12 \times (-2) = 1.52$ | $1.27 \div 0.5 = 2.54$ |
| 0.5 | 1 | 1.00 | 2.00 | $1 \div 0.5 = 2$ |

</details>

**확인 문제.** 같은 자리를 지나는 쌍이 셋이고 target velocity 가 각각 4, 4, $-4$ 입니다. 세 쌍이 같은 probability 로 나온다면 network 는 어떤
값을 배울까요?

<details><summary>답 보기</summary>

loss 를 가장 작게 하는 출력은 세 정답의 평균입니다.

$$
(4 + 4 - 4) \div 3 = 4 \div 3 \approx 1.33
$$

$+2$ 로 가는 쌍이 더 많아서 평균이 양수 쪽으로 기웁니다.

</details>

## step 수와 sample 품질

학습을 마친 network 로 sample 을 만들 때는 $\mathcal N(0, 1)$ 에서 뽑은 $\epsilon$ 을 $x$ 로 두고, $t = 0$ 부터
$x \leftarrow x + \Delta t \times v_\theta(x, t)$ 를 $n$ 번 되풀이합니다. 화살표 $\leftarrow$ 는 오른쪽 값으로 바꾼다는 뜻입니다. 아래 계산에서는
데이터가 $+2$, $-2$ 반반이고 network 가 앞 절의 평균 속도를 정확히 출력한다고 둡니다. $\epsilon = 0.5$ 에서 출발한 실제 경로는 $+2$ 에 닿지만,
Euler 법으로 만든 sample 은 아래 그림처럼 step 수에 따라 달라집니다.

![데이터가 +2 와 −2 반반일 때 noise ε = 0.5 에서 출발한 Euler sampling. 실제 경로는 +2 에 닿고, Euler 법이 닿는 값은 step 수 1·2·4·10 에서 각각 0·1.52·2.00·2.00 이다](figures/euler-steps.svg)

$n = 1$ 이면 step 이 하나뿐이라 $t = 0$ 에서 $\Delta t = 1$ 만큼 한 번에 갑니다. $t = 0$ 에서는 두 데이터의 probability 가 반반이라
$\hat x_1 = 0$ 이고 속도는 $(0 - x) \div 1 = -x$ 이므로, 출발점이 무엇이든 $x + 1 \times (-x) = 0$ 에 닿습니다. $\epsilon = 0.5$ 이면 $0.5 + (-0.5) = 0$ 입니다.
Liu 등도 rectified flow 를 Euler step 한 번으로 풀면 데이터 분포의 평균이 나온다고 적었습니다.

$n = 2$ 이면 $\Delta t = 0.5$ 이고 step 이 둘입니다. 첫 step 은 속도가 $-0.5$ 라서 $x = 0.5 + 0.5 \times (-0.5) = 0.25$ 가 됩니다.
둘째 step 은 $t = 0.5$, $x = 0.25$ 에서 시작하고, 앞 절처럼 $+2$ 쪽 probability 가 0.88 이라 $\hat x_1 = 0.88 \times 2 + 0.12 \times (-2) = 1.52$ 입니다.
속도는 $(1.52 - 0.25) \div 0.5 = 2.54$ 이고 $x = 0.25 + 0.5 \times 2.54 = 1.52$ 입니다.

둘째 step 의 결과가 $\hat x_1$ 과 같은 것은 마지막 step 이 남은 시간 $1 - t$ 를 한 번에 가기 때문입니다. $x + (1 - t) \times \frac{\hat x_1 - x}{1 - t} = \hat x_1$ 이라서,
결과는 언제나 그 step 이 시작하는 자리의 $\hat x_1$ 입니다. $n = 2$ 의 sample 이 2 에 못 미치는 것은 $t = 0.5$ 의 $\hat x_1$ 이 아직 $+2$ 쪽으로 다 기울지 않은
1.52 이기 때문이고, $n = 1$ 의 sample 이 모두 0 인 것은 $t = 0$ 의 $\hat x_1$ 이 0 이기 때문입니다.

0 은 데이터 어디에도 없는 값입니다. 상자를 왼쪽으로 비켜 간 시연과 오른쪽으로 비켜 간 시연이 반반 섞인 로봇 데이터라면, 1 step 으로 만든
action 은 두 길의 평균인 상자 정면으로 향합니다. 정답 분포에 봉우리가 여럿인 이런 데이터를 multimodal 이라고 합니다.

![noise 20000 개를 Euler 법으로 옮겨 계산한 결과의 histogram. 1 step 이면 모두 0 에 모인다. 봉우리 ±2 에서 0.3 넘게 벗어난 sample 의 비율은 step 수 2·4·10 에서 각각 47%·1%·0% 다](figures/step-hist.svg)

위 그림은 noise 20000 개로 같은 계산을 해서, 봉우리 $\pm 2$ 에서 0.3 넘게 벗어난 sample 의 비율을 step 수마다 센 결과입니다. 0.3 은 이 강의가 정한 기준으로
두 봉우리 사이 거리 4 의 약 8% 입니다. 2 step 에서 벗어난 sample 은 0 근처의 noise 에서 나오는데, 이런 noise 는 $t = 0.5$ 에서도 두 봉우리의 probability 가
비슷해서 $\hat x_1$ 이 $\pm 2$ 에 못 미칩니다.

경로가 휘는 곳은 어느 데이터로 갈지 정하는 짧은 구간뿐입니다. $n = 10$ 으로 걸으면 $t = 0.6$ 에서 $x = 0.957$ 이고 $\hat x_1 = 2$ 로 정해져서, 속도는
남은 거리 $2 - 0.957 = 1.043$ 을 남은 시간 $0.4$ 로 나눈 2.61 이 됩니다. 이 속도로 곧게 가면 $t = 0.7$ 에서도 남은 거리 $2 - 1.218 = 0.782$ 를 남은 시간 0.3 으로 나눈
2.61 이라, 그 뒤로는 속도가 바뀌지 않습니다. 곧은 구간에서는 step 을 크게 잡아도 오차가 없어서, 휘는 구간만 몇 step 으로 따라가면 됩니다.

> **오해** 경로가 직선이니 1 step 이면 됩니다.
>
> **사실** 학습 정답은 직선이지만 정답 직선들이 엇갈리면 생성 경로가 휘므로, 1 step 으로 되는 것은 데이터의 봉우리가 하나일 때뿐입니다.

<details><summary><b>심화: ε = 0.5 의 Euler 계산표</b></summary>

$n = 2$($\Delta t = 0.5$)는 본문처럼 $+2$ 쪽 probability 를 소수 둘째 자리로 반올림한 값으로 계산했습니다.

| step | $t$ | $x$ | $+2$ 쪽 probability | $\hat x_1$ | $v = (\hat x_1 - x) \div (1 - t)$ | 새 $x$ |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 0 | 0.50 | 0.50 | 0 | $-0.50$ | 0.25 |
| 2 | 0.5 | 0.25 | 0.88 | 1.52 | 2.54 | 1.52 |

$n = 4$ 와 $n = 10$ 은 반올림하지 않은 값으로 계산해 소수 셋째 자리까지 적었으므로, 손으로 따라 하면 끝자리가 1 쯤 다를 수 있습니다.
$n = 4$($\Delta t = 0.25$)는 마지막 step 이 시작하는 $t = 0.75$ 에서 $+2$ 쪽 probability 가 1.000 이라 sample 이 2.000 이 됩니다.

| step | $t$ | $x$ | $+2$ 쪽 probability | $\hat x_1$ | $\hat x_1 - x$ | $v$ | 새 $x$ |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 0 | 0.500 | 0.500 | 0 | $-0.500$ | $-0.50 \div 1 = -0.50$ | 0.375 |
| 2 | 0.25 | 0.375 | 0.661 | 0.643 | 0.268 | $0.268 \div 0.75 = 0.36$ | 0.464 |
| 3 | 0.5 | 0.464 | 0.976 | 1.905 | 1.441 | $1.441 \div 0.5 = 2.88$ | 1.185 |
| 4 | 0.75 | 1.185 | 1.000 | 2.000 | 0.815 | $0.815 \div 0.25 = 3.26$ | 2.000 |

$n = 10$($\Delta t = 0.1$)은 아래와 같습니다.

| $t$ | 0 | 0.1 | 0.2 | 0.3 | 0.4 | 0.5 | 0.6 | 0.7 | 0.8 | 0.9 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| $x$ | 0.500 | 0.450 | 0.425 | 0.436 | 0.514 | 0.700 | 0.957 | 1.218 | 1.478 | 1.739 |
| $\hat x_1$ | 0 | 0.221 | 0.519 | 0.977 | 1.630 | 1.985 | 2.000 | 2.000 | 2.000 | 2.000 |
| $v$ | $-0.50$ | $-0.25$ | 0.12 | 0.77 | 1.86 | 2.57 | 2.61 | 2.61 | 2.61 | 2.61 |

마지막 step 뒤의 값은 $1.739 + 0.1 \times 2.61 = 2.00$ 입니다. $\epsilon = -1.2$ 에서 $n = 2$ 로 걸으면 $t = 0$ 의 속도 1.2 로
$-1.2 + 0.5 \times 1.2 = -0.6$ 에 가고, $t = 0.5$ 에서 $-2$ 쪽 probability 가 0.99 라서 $\hat x_1 \approx -1.97$ 이 그대로 sample 이 됩니다. 0 에서
멀리 출발한 noise 라서 $t = 0.5$ 에 이미 어느 쪽으로 갈지 거의 정해져 있습니다.

</details>

**확인 문제.** $n = 2$ 로 걸었더니 $t = 0.5$ 에서 $x = 0.5$ 였고, 그 자리의 $+2$ 쪽 probability 가 0.98 입니다. 둘째 step 의 속도와 sample 은 얼마일까요?

<details><summary>답 보기</summary>

① $\hat x_1 = 0.98 \times 2 + 0.02 \times (-2) = 1.96 - 0.04 = 1.92$ 입니다.

② 속도는 $(\hat x_1 - x) \div (1 - t) = (1.92 - 0.5) \div 0.5 = 2.84$ 입니다.

③ sample 은 $0.5 + 0.5 \times 2.84 = 1.92$ 입니다.

답은 속도 2.84, sample 1.92 이고, 마지막 step 이라 $\hat x_1$ 과 같습니다.

</details>

## diffusion 과의 비교

DDPM 의 reverse step 은 끝에 새 noise 를 더해서, 같은 $x_t$ 에서 출발해도 경로가 step 마다 무작위로 흔들립니다. flow matching 의 Euler step 은
새 noise 를 더하지 않고 속도대로 직진하며, 한 step 이 작다는 가정도 쓰지 않습니다. 그래서 같은 출발점에서는 항상 같은 경로가 나옵니다.

![같은 출발값 8 개에서 시작한 DDPM(T = 1000) 과 flow matching 의 경로. DDPM 경로는 새 noise 때문에 끝까지 잘게 흔들리고, flow matching 경로는 매끄럽다](figures/fm-vs-ddpm.svg)

$+2$, $-2$ 반반 데이터에서 두 방법 모두 network 대신 정확한 답(probability 를 곱해 더한 평균)을 쓰게 했습니다. DDPM 은 $T = 1000$ 의 linear
schedule($\beta$ 를 $10^{-4}$ 에서 $0.02$ 까지 같은 간격으로)에서 step $n$ 개를 같은 간격으로 골라 건너뛰고, 건너뛸 때마다 DDPM 처럼 새 noise 를 더합니다. DDIM 은 같은 건너뛰기에서 새 noise 를 더하지
않습니다. 이 조건으로 noise 20000 개를 옮겨 계산하면 봉우리에서 0.3 넘게 벗어난 sample 의 비율은 아래와 같습니다.

| step 수 $n$ | 1 | 2 | 4 | 10 |
| --- | --- | --- | --- | --- |
| flow matching (Euler) | 100% | 47% | 1% | 0% |
| DDPM (step 을 건너뛰며 새 noise 를 더함) | 100% | 97% | 29% | 약 0.2% |
| DDIM (step 을 건너뛰며 새 noise 를 더하지 않음) | 100% | 97% | 24% | 약 0.3% |

1 step 은 둘 다 평균을 내서 실패하고 10 step 이면 둘 다 거의 맞지만, 4 step 에서는 flow matching 이 1% 이고 DDPM 이 29% 로 차이가 큽니다.
새 noise 를 더하지 않는 DDIM 도 24% 라서 새 noise 만이 원인은 아닙니다. DDIM 의 경로는 flow matching 의 직선과 달리 noise schedule 을 따라 휘어 있고, 4 step 으로 건너뛸 때 그 휘어진 구간을 직선으로 지나므로 오차가 남습니다.

이미지에서도 경향은 같습니다. Lipman 등은 같은 U-Net(이미지를 줄였다 다시 키우며 이미지와 같은 크기의 값을 출력하는 CNN 구조)을 CIFAR-10(32×32
컬러 사진 dataset)으로 학습했습니다. 학습 방법만 다르게 해서 DDPM loss(섞인 noise 를 맞히는 loss)로 학습한 모델과 직선(OT) 경로의 flow
matching 으로 학습한 모델을 비교했습니다.

sample 은 ODE solver(ODE 를 수치로 푸는 방법으로 Euler 법도 그 하나)로 만들었습니다. 이 solver 는 한 step 의 계산 오차가 정한 허용치(1e-5)
아래가 되도록 step 크기를 스스로 줄이고 늘립니다. 두 모델 모두 새 noise 를 더하지 않고 이 solver 로 만들었을 때, 5 만 개 sample 의 평균으로
network 를 쓴 횟수는 DDPM loss 모델이 274 번이고 flow matching 모델이 142 번이었습니다(표 1).

step 수를 고정한 midpoint 법으로 ImageNet 32×32 모델을 만든 실험도 있습니다. 저자들은 network 를 1000 번 쓴 결과와 pixel 당 오차를 비교했는데,
flow matching 은 같은 오차에 닿는 데 network 를 diffusion 경로 모델의 약 60% 만큼만 썼다고 적었습니다(그림 7).

> **오해** flow matching 이 적은 step 으로 되는 것은 network 가 속도를 더 잘 맞혀서입니다.
>
> **사실** 위 1 차원 비교는 두 방법 모두 정확한 답을 쓰게 해서 network 의 차이가 없는데도 결과가 갈렸습니다. 차이는 경로의 모양과 그 경로를 따라가는 계산 방식에서 납니다.

학습된 모델이 만든 짝으로 경로를 곧게 펴는 reflow 와, network 를 한 번만 써서 sample 을 만드는 다른 방법들은
[One-step Flow](../one-step-flow/README.md) 에서 다룹니다.

**확인 문제.** 같은 noise $\epsilon = 0.5$ 에서 flow matching 으로 10 step sampling 을 두 번 하면 두 sample 은 같을까요? DDPM 이라면 어떨까요?

<details><summary>답 보기</summary>

flow matching 은 새 noise 를 더하지 않아 두 번 모두 같은 경로로 가서 같은 값(이 강의의 데이터라면 2.00)이 나옵니다. DDPM 은 reverse step
마다 새 noise 를 뽑으므로 같은 출발점에서도 경로와 sample 이 달라질 수 있습니다.

</details>

## π0 의 action expert

π0 는 Physical Intelligence 가 2024 년에 발표한 VLA(Vision-Language-Action) 모델로, 카메라 이미지와 글로 된 지시를 읽고 로봇의 action 을
출력합니다. 저자들은 이미지와 지시를 읽는 VLM(vision-language model) PaliGemma(weight 30 억 개) 옆에, flow matching 으로 action 을 만드는
**action expert**(weight 3 억 개)를 붙였습니다. action expert 는 앞으로 $H = 50$ step 의 action 을 묶은 action chunk 를 한꺼번에 만드는데,
1 초에 명령을 50 번 보내는 로봇에서는 1 초 분량입니다. 이런 로봇에서 π0 는 그중 25 개(0.5 초)를 실행한 뒤 새 chunk 를 만듭니다.

π0 논문은 이 강의의 기호를 다르게 적습니다. 시각 $t$ 는 $\tau$("타우")로 적고, 데이터 $x_1$ 자리에는 시연의 action chunk $A_t$ 를 넣습니다.
이때 $A_t$ 의 아래첨자 $t$ 는 로봇 제어에서 몇 번째 시점인지를 뜻하고, flow matching 의 시각은 위첨자 $\tau$ 로 적습니다.

| 이 강의 | π0 논문 |
| --- | --- |
| 시각 $t$ (0 이 noise, 1 이 데이터) | $\tau$ (같은 방향) |
| 데이터 $x_1$ | 시연의 action chunk $A_t$ |
| 섞은 점 $x_t$ | $A_t^\tau$ |
| 한 step 의 길이 $\Delta t$ | $\delta$ |
| network 의 입력 $x_t$, $t$ | $A_t^\tau$, 관측 $o_t$ |
| 마지막 식 $x + \Delta t \times v$ | $A_t^{\tau + \delta} = A_t^\tau + \delta\,v_\theta$ |

$$
A_t^\tau = \tau\,A_t + (1 - \tau)\,\epsilon, \qquad
\text{target velocity} = A_t - \epsilon, \qquad
A_t^{\tau + \delta} = A_t^\tau + \delta\,v_\theta(A_t^\tau, o_t)
$$

π0 는 $\delta = 0.1$ 로 Euler step 을 10 번 밟습니다. $o_t$ 는 이미지·지시문·관절 각도를 합친 관측(observation)이고, network 가 $o_t$ 를 함께
입력으로 쓰므로 같은 noise 에서 출발해도 장면과 지시가 다르면 다른 chunk 가 나옵니다. 이때의 "조건" 은 관측을 입력으로 넣는다는 뜻입니다.

![π0 가 action 을 만드는 과정. action expert 가 VLM 의 결과와 로봇 상태, noise 가 섞인 action chunk 를 받아 속도를 내고, 속도에 0.1 을 곱해 chunk 에 더하는 일을 10 번 되풀이하면 앞으로 50 step 동안의 action 이 나온다](figures/pi0-action.svg)

10 번의 Euler step 동안 바뀌는 것은 noise 가 섞인 action 과 $\tau$ 뿐입니다. 그래서 VLM 이 관측을 읽는 계산은 chunk 하나에 한 번만 하고 결과를
저장해 둔 채, step 마다 작은 action expert 만 다시 계산합니다. 논문이 RTX 4090 에서 카메라 3 대로 잰 추론 시간은 아래와 같습니다.

| 계산 | 시간 |
| --- | --- |
| 이미지 encoder | 14 ms |
| VLM 이 관측을 읽는 계산 | 32 ms |
| action expert 10 번 (flow matching 10 step) | 27 ms |
| 합계 | 73 ms |

flow matching 한 step 은 약 $27 \div 10 = 2.7$ ms 이고, 실행하는 action 25 개가 0.5 초 분량이라서 73 ms 는 그 안에 넉넉히
들어갑니다.

학습할 때 $\tau$ 는 0 과 1 사이에서 고르게 뽑지 않고 noise 쪽을 더 자주 뽑습니다. LeRobot 의 π0 구현도 논문과 같이 기본값이 chunk 50 개이고
추론 step 은 10 번입니다.

<details><summary><b>심화: π0 의 τ 분포와 openpi 의 부호</b></summary>

π0 는 noise 가 많은 쪽($\tau$ 가 작은 쪽)을 더 자주 뽑는 beta 분포 $p(\tau) = \text{Beta}\big(\tfrac{s - \tau}{s};\ 1.5,\ 1\big)$,
$s = 0.999$ 에서 $\tau$ 를 뽑습니다. beta 분포는 0 과 1 사이의 값을 뽑되 어느 쪽을 더 자주 뽑을지를 숫자 두 개(여기서는 1.5 와 1)로 정하는 분포이고,
$\text{Beta}(1.5,\ 1)$ 은 1 에 가까운 값을 더 자주 뽑습니다. $\frac{s - \tau}{s}$ 가 1 에 가까우면 $\tau$ 가 0 에 가까우므로 noise 쪽이 더 자주 뽑힙니다.
noise 가 많은 자리에서 network 는 관측에 맞는 평균 행동을 맞혀야 하는데, 논문은 관측이 가능한 행동을 크게 좁히는 만큼 이 일이 어려워서 그 자리를
더 많이 학습한다고 설명했습니다.

공개 구현 openpi 의 코드는 시각 변수를 `time` 이라는 이름으로 두고, 섞는 식을 `time * noise + (1 - time) * actions`, 정답 속도를
`noise - actions` 로 적습니다. 그래서 `time` = 1 이 noise 이고 논문의 $\tau$ 는 $1 - $ `time` 에 해당합니다. sampling 은 `time` 을 1 에서 시작해
step 마다 `dt = -1/num_steps`(10 step 이면 $-0.1$)만큼 줄이고, 속도에 이 음수 `dt` 를 곱해 더합니다.

시각의 방향과 정답 속도의 부호가 함께 뒤집혀 있어서 논문의 식과 같은 경로를 따라갑니다. 이 코드에서는 `time` 이 1 인 쪽이 noise 입니다.

</details>

**확인 문제.** π0 식으로 $A = -1.0$, $\epsilon = 1.0$, $\tau = 0.5$ 입니다. $A^\tau$ 와 target velocity 는 얼마일까요? network 가 정답 속도를
출력한다면, $\tau = 0$ 의 noise $\epsilon = 1.0$ 에서 출발한 Euler 10 step 뒤의 값은 얼마일까요?

<details><summary>답 보기</summary>

① $A^{0.5} = 0.5 \times (-1.0) + 0.5 \times 1.0 = 0$ 입니다.

② target velocity 는 $A - \epsilon = -1.0 - 1.0 = -2.0$ 입니다.

③ step 마다 $0.1 \times (-2.0) = -0.2$ 씩 움직이므로 10 step 뒤는 $1.0 + 10 \times (-0.2) = -1.0$ 입니다.

답은 $A^{0.5} = 0$, target velocity $-2.0$, 10 step 뒤 $-1.0$ 으로 시연 값에 닿습니다.

</details>

## GR00T N1 과 step 수의 선택

NVIDIA 가 2025 년에 발표한 humanoid 용 모델 GR00T N1 도 같은 flow matching 으로 action 을 만듭니다. 속도를 출력하는 network $V_\theta$ 는
diffusion transformer 입니다. transformer 는 숫자 묶음(token) 여러 개를 받아 token 끼리 서로 참고하며 새 token 을 만드는 network 구조입니다([Transformer](../transformer/README.md)).
입력은 VLM 이 이미지와 지시문을 읽어 정리한 출력 $\phi_t$, 섞은 점 $A_t^\tau$, 로봇 상태 $q_t$(관절 각도 등)입니다.

섞는 식 $A_t^\tau = \tau A_t + (1 - \tau)\epsilon$ 과 $\tau$ 를 뽑는 beta 분포는 π0 와 같습니다. chunk 길이는 $H = 16$ 이고 Euler step 은 $K = 4$ 번인데,
논문은 $K = 4$ 가 실험한 모든 로봇에서 잘 동작했다고 적었습니다. L40 GPU 에서 action 16 개를 만드는 데는 63.9 ms 가 걸렸습니다.

> **오해** GR00T N1 논문의 식 (1) 대로 정답 속도는 $\epsilon - A_t$ 입니다.
>
> **사실** 식 (1) 은 network 출력 $V_\theta$ 를 $\epsilon - A_t$ 에 맞추는 loss 로 적혀 있습니다. 그런데 같은 논문의 Euler 식 $A_t^{\tau + 1/K} = A_t^\tau + \frac{1}{K} V_\theta$ 는 $\tau = 0$ 의 noise 에서 출발해 속도를 더해 가므로, 시연 쪽으로 가려면 속도가
> $A_t - \epsilon$ 이어야 합니다. 섞는 식에서 $\tau$ 가 1 늘 때 $A_t^\tau$ 가 변하는 양도 $A_t - \epsilon$ 이고, π0 논문도 $A_t - \epsilon$ 으로 적었습니다.

![action chunk 하나를 만들 때 network 를 쓰는 횟수. Diffusion Policy 는 100 번을 DDIM 으로 10 번으로 줄여 RTX 3080 에서 0.1 초가 걸린다. π0 는 10 번이고(action 50 개, RTX 4090 에서 73 ms), GR00T N1 은 4 번이다(action 16 개, L40 에서 63.9 ms)](figures/robot-steps.svg)

LeRobot(Hugging Face 의 로봇 학습 library)의 SmolVLA(작은 VLA 모델)도 기본값이 chunk 50 개이고 Euler step 은 10 번입니다. 두 모델이 왜 10 step 으로 충분한지는 π0 논문에서 따로 설명을 찾지 못했습니다. 로봇 제어에서는 실행 중인 chunk 가 끝나기 전에 다음 chunk 가 나와야 로봇이 멈추지 않으므로, 이
계산 시간이 step 수를 정하는 실제 조건입니다.

**확인 문제.** 시연 값이 $A = 0.5$, noise 가 $\epsilon = 1.5$ 입니다. 정답 속도를 $A - \epsilon$ 으로 학습한 network 와, 부호를 잘못 써서
$\epsilon - A$ 로 학습한 network 로 각각 Euler 4 step 을 밟으면 어디에 닿을까요? network 는 학습한 정답을 그대로 출력한다고 합시다.

<details><summary>답 보기</summary>

| 정답 속도 | 속도 | step 마다 $0.25 \times$ 속도 | 4 step 뒤 |
| --- | --- | --- | --- |
| $A - \epsilon$ | $0.5 - 1.5 = -1$ | $-0.25$ | $1.5 + 4 \times (-0.25) = 0.5$ |
| $\epsilon - A$ | $1.5 - 0.5 = 1$ | $0.25$ | $1.5 + 4 \times 0.25 = 2.5$ |

$A - \epsilon$ 으로 학습한 network 는 시연 값 0.5 에 닿고, $\epsilon - A$ 로 학습한 network 는 2.5 에 닿아 시연에서 멀어집니다. 섞는 식이 $\tau = 0$ 을 noise 로 두고 Euler
step 이 속도를 더해 가는 한, 정답 속도는 데이터 − noise 여야 합니다.

</details>

## 핵심 질문

답을 열기 전에 자기 말로 먼저 말해 봅니다.

flow matching 은 network 가 무엇을 맞히게 학습하고, 그 값으로 sample 을 어떻게 만들까요?

<details><summary>답 보기</summary>

noise $\epsilon$ 과 데이터 $x_1$ 을 직선 $x_t = (1 - t)\,\epsilon + t\,x_1$ 로 잇고, 그 위의 속도 $x_1 - \epsilon$ 을 network 가 맞히게
학습합니다. $\epsilon = -1$, $x_1 = 2$ 이면 target velocity 는 3 입니다. 만들 때는 Euler 법으로 $x + \Delta t \times v$ 를 $n$ 번
되풀이합니다.

</details>

데이터가 여럿이면 생성 경로는 왜 휘고, step 이 너무 적으면 sample 은 어떻게 될까요?

<details><summary>답 보기</summary>

직선들이 엇갈리는 자리에서 network 가 정답 속도의 평균을 배우기 때문에 생성 경로가 휩니다. 1 step 으로 만든 sample 은 데이터의 평균이 됩니다.
$\pm 2$ 데이터로 계산하면 봉우리를 벗어난 sample 의 비율이 step 1·2·4·10 에서 각각 100%·47%·1%·0% 였습니다.

</details>

flow matching 이 diffusion 보다 적은 step 으로 되는 것은 network 를 잘 맞혀서일까요?

<details><summary>답 보기</summary>

아닙니다. 같은 조건에서 두 방법 모두 정확한 답을 쓰게 했는데도 새 noise 를 더하는 DDPM 은 4 step 에서 29% 가 봉우리를 벗어났고 flow matching 은 1% 였습니다.
차이는 경로의 모양과 계산 방식에서 납니다. flow matching 의 Euler step 은 속도대로 직진할 뿐이라 작은 step 을 가정하지 않고 새 noise 도 더하지
않습니다.

</details>

π0 와 GR00T N1 은 flow matching 을 어떻게 쓰고, 정답 속도의 부호는 어떻게 될까요?

<details><summary>답 보기</summary>

π0 는 action 50 개를 $\delta = 0.1$ 의 Euler 10 step 으로 만들고, GR00T N1 은 action 16 개를 4 step 으로 만듭니다. 두 논문 모두 $\tau = 0$
이 noise 이므로 정답 속도는 $A_t - \epsilon$ 이어야 합니다.

</details>

이 강의의 network 는 관측을 입력으로 받지 않고 숫자 몇 개를 만들었습니다. 카메라 이미지와 지시문을 입력으로 넣어 그에 맞는 action 을 만드는
방법과, 그 계산을 10 번의 step 동안 다시 쓰며 실시간으로 실행하는 방법은 [π0](../pi0/README.md) 에서 다룹니다.

## 참고 자료

- Yaron Lipman 등, [Flow Matching for Generative Modeling](https://arxiv.org/abs/2210.02747) (2022) — 쌍 하나를 조건으로 정한 경로의 loss 로
  marginal velocity field 를 배우는 원리(3 절, 정리 1·2)와 DDPM 과의 network 사용 횟수 비교(6 절 표 1, 그림 7)
- Xingchao Liu, Chengyue Gong, Qiang Liu, [Flow Straight and Fast](https://arxiv.org/abs/2209.03003) (2022) — 직선 경로의 rectified flow 와,
  모델이 만든 짝으로 다시 학습하는 reflow
- Michael S. Albergo, Eric Vanden-Eijnden, [Building Normalizing Flows with Stochastic Interpolants](https://arxiv.org/abs/2209.15571)
  (2022) — 같은 시기에 noise 와 데이터를 섞는 식(interpolant)의 관점에서 같은 아이디어를 정리한 논문
- Yaron Lipman 등, [Flow Matching Guide and Code](https://arxiv.org/abs/2412.06264) (2024) — 표기와 관례를 한데 정리한 긴 tutorial
- Peter Holderrieth, Ezra Erives, [An Introduction to Flow Matching and Diffusion Models](https://arxiv.org/abs/2506.02070) — MIT 강의
  [노트](https://diffusion.csail.mit.edu/). 3 장의 conditional·marginal vector field 와 flow matching loss 풀이
- Cambridge MLG, [An introduction to Flow Matching](https://mlg.eng.cam.ac.uk/blog/2024/01/20/flow-matching.html) — 쌍마다 정한 속도와 그
  평균인 velocity field 의 관계를 그림으로 설명한 블로그
- Kevin Black 등, [π0: A Vision-Language-Action Flow Model for General Robot Control](https://arxiv.org/abs/2410.24164) (2024) — 4 절의
  flow matching 식과 Euler 10 step, 부록 B 의 $\tau$ 분포, 부록 D 의 추론 시간 표
- Physical Intelligence, [openpi `pi0.py`](https://github.com/Physical-Intelligence/openpi/blob/main/src/openpi/models/pi0.py) — π0 의 loss 와
  10 step sampling 코드로, 시각의 방향이 논문과 반대라서 `time` 이 1 이면 noise 인 구현
- NVIDIA, [GR00T N1: An Open Foundation Model for Generalist Humanoid Robots](https://arxiv.org/abs/2503.14734) (2025) — 2.1 절의 flow
  matching 식 (1), $K = 4$ step 과 $H = 16$
- Cheng Chi 등, [Diffusion Policy](https://arxiv.org/abs/2303.04137) (2023) — DDPM 100 단계로 학습하고 DDIM 10 단계로 sampling 해 RTX 3080 에서
  0.1 초가 걸린다는 설정
