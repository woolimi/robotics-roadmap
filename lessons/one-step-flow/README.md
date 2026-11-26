---
id: one-step-flow
title: One-step Flow
branch: frontier
requires: [diffusion-policy, pi0]
hours: 2
summary: flow matching 의 Euler step 을 network 한 번으로 줄이는 방법으로, 순간 속도 대신 평균 속도를 배우는 원리, reflow·distillation·consistency model 의 학습, shortcut model·MeanFlow 의 한 단계 학습, 로봇 policy 의 계산 시간과 성공률을 다룹니다.
papers:
  - title: "Flow Straight and Fast: Learning to Generate and Transfer Data with Rectified Flow"
    authors: Xingchao Liu, Chengyue Gong, Qiang Liu
    year: 2022
    url: https://arxiv.org/abs/2209.03003
  - title: "Consistency Models"
    authors: Yang Song, Prafulla Dhariwal, Mark Chen, Ilya Sutskever
    year: 2023
    url: https://arxiv.org/abs/2303.01469
  - title: "One Step Diffusion via Shortcut Models"
    authors: Kevin Frans, Danijar Hafner, Sergey Levine, Pieter Abbeel
    year: 2024
    url: https://arxiv.org/abs/2410.12557
  - title: "Consistency Policy: Accelerated Visuomotor Policies via Consistency Distillation"
    authors: Aaditya Prasad, Kevin Lin, Jimmy Wu, Linqi Zhou, Jeannette Bohg
    year: 2024
    url: https://arxiv.org/abs/2405.07503
  - title: "Mean Flows for One-step Generative Modeling"
    authors: Zhengyang Geng, Mingyang Deng, Xingjian Bai, J. Zico Kolter, Kaiming He
    year: 2025
    url: https://arxiv.org/abs/2505.13447
  - title: "ManiFlow: A General Robot Manipulation Policy via Consistency Flow Training"
    authors: Ge Yan et al.
    year: 2025
    url: https://arxiv.org/abs/2509.01819
  - title: "Mean-Flow based One-Step Vision-Language-Action"
    authors: Yang Chen, Xiaoguang Ma, Bin Zhao
    year: 2026
    url: https://arxiv.org/abs/2603.01469
  - title: "SnapFlow: One-Step Action Generation for Flow-Matching VLAs via Progressive Self-Distillation"
    authors: Wuyang Luan, Junhui Li, Weiguang Zhao, Rui Ma, Tieru Wu
    year: 2026
    url: https://arxiv.org/abs/2604.05656
---

# One-step Flow

```animation
one-step-flow-intro
```

π0 는 action 50 개를 flow matching 의 Euler 10 step 으로 만듭니다. RTX 4090 에서는 그 10 step 에 27 ms 가 걸리지만, 로봇 옆에 두는 작은
GPU 에서는 같은 계산이 훨씬 오래 걸립니다.

GTX 1650 이 달린 노트북으로 저가형 로봇팔 SO-101 을 움직인 실험이 있습니다. 카메라 이미지와 지시문을 읽고 action 을 만드는
VLA(Vision-Language-Action) 모델 SmolVLA 는 이 노트북에서 앞으로 실행할 action 여러 개를 묶은 action chunk 하나를 만드는 데
228.2 ms 가 걸렸습니다.

step 을 1 번으로 줄이면 시간도 줄겠지만, [Flow Matching](../flow-matching/README.md) 에서 본 것처럼 정답이 두 봉우리로 갈린 데이터에서
Euler 1 step 은 두 봉우리의 평균에 닿습니다. network 를 한 번만 쓰면서도 평균이 아닌 봉우리 하나에 닿게 할 수는 없을까요?

이 강의에서 다루는 방법들은 network 가 지금 순간의 속도 대신 한 번에 건너뛸 끝점이나 평균 속도를 배우게 해서 이 문제를 풉니다. 2026 년
Chen 등은 그중 하나인 MeanFlow 로 같은 SO-101 팔의 action 생성을 network 한 번으로 바꿔, 같은 노트북에서 action chunk 하나를 26.1 ms 에
만들었습니다.

## 순간 속도와 평균 속도

[Flow Matching](../flow-matching/README.md) 의 예처럼 데이터가 $+2$ 와 $-2$ 반반이고, network 가 그 강의에서 구한 marginal velocity field 를
정확히 출력한다고 해 봅시다. noise $\epsilon = 0.5$ 에서 출발하면 $t = 0$ 에서는 두 데이터가 반반이라, 지금 자리를 지나는 쌍들의 데이터 평균
$\hat x_1$ 이 $0.5 \times 2 + 0.5 \times (-2) = 0$ 입니다. 그래서 network 가 출력하는 속도는 아래와 같습니다.

$$
v(0.5,\ 0) = \frac{\hat x_1 - x}{1 - t} = \frac{0 - 0.5}{1 - 0} = -0.5
$$

Euler 1 step 은 이 속도로 시간 1 동안 직진하므로 $0.5 + 1 \times (-0.5) = 0$ 에 닿습니다. 그런데 step 을 아주 잘게 나눠 같은 velocity field 를
따라가면 이 점은 처음에 조금 내려갔다가 다시 올라가 $t = 1$ 에 $+2$ 에 닿습니다. 출발점의 속도는 출발한 순간의 방향일 뿐이라서, 경로가 휘면
그 방향으로 끝까지 가도 도착점에 닿지 못합니다.

![데이터가 +2 와 −2 반반일 때 noise ε = 0.5 에서 출발한 실제 경로(회색 점선)는 처음에 조금 내려갔다가 올라가 +2 에 닿는다. 출발점의 순간 속도 −0.5 로 1 step 을 가면 0 에 닿고(주황), 출발점과 도착점을 잇는 평균 속도 1.5 로 1 step 을 가면 +2 에 닿는다(초록)](figures/tangent-vs-chord.svg)

어느 한 순간의 속도를 **순간 속도**라 하고, 어떤 시간 동안 움직인 양을 그 시간으로 나눈 값을 **평균 속도**라 합니다. 위 점의 $t = 0$ 부터
1 까지의 평균 속도는 이동량 $2 - 0.5 = 1.5$ 를 시간 1 로 나눈 1.5 입니다. 평균 속도에 걸린 시간을 곱하면 정의에 따라 이동량이 되므로, 경로가 아무리 휘어 있어도
평균 속도 1.5 로 한 번 직진하면 $0.5 + 1 \times 1.5 = 2$ 로 도착점에 정확히 닿습니다.

| | 순간 속도로 1 step | 평균 속도로 1 step |
| --- | --- | --- |
| 쓰는 속도 | $t = 0$ 의 속도 $-0.5$ | $t = 0$ 부터 1 까지의 평균 1.5 |
| 도착 | $0.5 + 1 \times (-0.5) = 0$ | $0.5 + 1 \times 1.5 = 2$ |
| 맞는 경우 | 경로가 직선일 때만 | 언제나 |

flow matching 의 network 는 순간 속도를 배우므로 휘는 경로를 따라가려면 step 을 여러 번 나눠 계산해야 합니다. 이 강의의 방법들은 모두 network 가
순간 속도 대신 한 번에 건너뛸 끝점이나 평균 속도를 배우게 해서 network 를 쓰는 횟수를 1 번까지 줄입니다.

끝점과 평균 속도는 같은 정보입니다. 도착 시각이 1 이면 끝점은 출발점에 평균 속도 × 남은 시간을 더한 값이고, 평균 속도는 이동량을 남은 시간으로 나눈 값이기 때문입니다.

평균 속도는 출발 시각과 도착 시각을 모두 알아야 정해집니다. 위 점에서도 $t = 0$ 부터 0.5 까지의 평균 속도와 0.5 부터 1 까지의
평균 속도가 서로 다릅니다. 그래서 one-step 방법의 network 는 지금 위치와 시각 말고도 어디까지 건너뛸지(도착 시각이나 step 의 크기)를 입력에 넣거나,
도착 시각을 1 로 정해 두고 그 하나만 배웁니다.

> **오해** network 를 한 번만 쓰려면 경로가 완전한 직선이어야 합니다.
>
> **사실** 평균 속도는 경로의 모양과 상관없이 출발점과 도착점만으로 정해지므로, network 가 평균 속도를 맞히면 휜 경로에서도 1 step 으로 도착점에 닿습니다.

**확인 문제.** 위 데이터에서 $\epsilon = -1.2$ 에서 출발한 실제 경로는 $t = 1$ 에 $-2$ 에 닿습니다. $t = 0$ 의 순간 속도로 1 step 을 가면
어디에 닿을까요? 평균 속도는 얼마이고, 평균 속도로 1 step 을 가면 어디에 닿을까요?

<details><summary>답 보기</summary>

① $t = 0$ 에서 $\hat x_1 = 0$ 이므로 순간 속도는 $(0 - (-1.2)) \div 1 = 1.2$ 이고, 1 step 이면 $-1.2 + 1 \times 1.2 = 0$ 에 닿습니다.

② 평균 속도는 이동량 $-2 - (-1.2) = -0.8$ 을 시간 1 로 나눈 $-0.8$ 입니다.

③ 평균 속도로 1 step 이면 $-1.2 + 1 \times (-0.8) = -2$ 에 닿습니다.

답: 순간 속도로 가면 0 에 닿고, 평균 속도 $-0.8$ 로 가면 $-2$ 에 닿습니다. 순간 속도로 가면 출발점이 어디든 $t = 0$ 에서 $\hat x_1 = 0$ 이라 언제나 0 에 닿습니다.

</details>

## noise 와 결과의 짝

학습을 마친 flow matching 모델은 noise 를 하나 넣으면 Euler step 을 잘게 나눠 계산해 결과 하나를 만듭니다. noise 와 결과의 짝을 모두 모으면
noise 를 결과로 보내는 함수 하나가 되고, one-step 모델은 network 한 번으로 이 함수의 값을 출력해야 합니다.

$+2$, $-2$ 반반 데이터에서는 양수 noise 가 모두 $+2$ 로 가고 음수 noise 가 모두 $-2$ 로 가서, 이 함수의 값은 $\epsilon = 0$ 을 경계로
$-2$ 에서 $+2$ 로 한 번에 바뀝니다. Euler step 수가 적으면 이 변화를 따라가지 못합니다.

![noise ε 를 넣었을 때 sampling 결과. 실제 경로의 끝(초록)은 ε 가 음수면 −2 이고 양수면 +2 라서 0 에서 끊어진다. Euler 1 step(주황)은 어떤 ε 에서도 0 이고, 2 step(파랑)은 ε 가 0 에서 멀수록 ±2 에 가까워지지만 ε = 0.5 에서도 1.52 에 그치며, 4 step(보라)은 0 바로 옆에서만 사이 값을 낸다](figures/endpoint-map.svg)

| noise $\epsilon$ | 실제 경로의 끝 | Euler 1 step | Euler 2 step | Euler 4 step |
| --- | --- | --- | --- | --- |
| 0.01 | 2.00 | 0 | 0.04 | 1.54 |
| 0.05 | 2.00 | 0 | 0.20 | 2.00 |
| 0.5 | 2.00 | 0 | 1.52 | 2.00 |
| 1.0 | 2.00 | 0 | 1.93 | 2.00 |

표의 값은 network 대신 정확한 marginal velocity field 로 계산했습니다. Euler 1 step 은 모든 noise 를 0 으로 보내고, step 을 늘릴수록
사이 값이 나오는 noise 의 범위가 0 근처로 좁아집니다.

one-step 모델이 이 함수를 정확히 배우면 1 step 으로도 결과가 모두 $+2$ 나 $-2$ 로 나옵니다. 다만 network 의 출력은 입력을 조금 바꾸면 조금만
바뀌는 매끄러운 함수라서, 0 에서 수직으로 뛰는 모양을 완벽하게 만들기는 어렵습니다. 예를 들어 network 가 $\epsilon$ 이 $-0.05$ 와 $0.05$
사이일 때 $-2$ 에서 $+2$ 로 비스듬히 올라가는 함수를 배웠다면, 이 범위의 noise 는 두 봉우리 사이 값이 됩니다. $\mathcal N(0, 1)$ 에서 뽑은
noise 가 이 범위에 들 확률을 계산하면 약 4% 입니다. 로봇이라면 상자의 왼쪽도 오른쪽도 아닌 정면으로 손을 뻗는 action 처럼
시연에 없던 두 길의 중간 action 이 100 번에 4 번쯤 나온다는 뜻입니다.

**확인 문제.** network 가 $\epsilon$ 이 $-0.1$ 과 $0.1$ 사이일 때 결과를 $-2$ 에서 $+2$ 로 비스듬히 올리는 함수를 배웠습니다. $\mathcal N(0, 1)$
에서 뽑은 noise 가 이 범위에 들 확률이 약 8% 라면, sample 100 개 중 두 봉우리 사이 값은 몇 개쯤 나올까요? 범위가 $\pm 0.05$ 일 때와 비교하면 어떻게 달라질까요?

<details><summary>답 보기</summary>

① 범위가 $\pm 0.1$ 이면 $100 \times 0.08 = 8$ 개쯤 나옵니다.

② 범위가 $\pm 0.05$ 이면 확률이 약 4% 라서 $100 \times 0.04 = 4$ 개쯤 나옵니다.

답: 8 개쯤이고, 끊어지는 자리를 절반 폭으로 날카롭게 배우면 사이 값도 절반쯤으로 줍니다.

</details>

## reflow

noise 와 결과의 짝을 정답으로 쓰려면, 학습을 마친 모델로 짝을 만들어 그 짝을 잇는 직선으로 flow matching 을 한 번 더 학습하면
됩니다. Liu 등은 이 과정을 **reflow** 라고 불렀습니다. 논문 제목의 Rectified Flow 에 쓰인 rectify 는 곧게 편다는 뜻입니다.

처음 학습에서는 noise 와 데이터를 무작위로 짝지었기 때문에 $+2$ 로 가는 직선과 $-2$ 로 가는 직선이 서로 엇갈렸습니다. 엇갈리는 자리에서 network
는 두 정답 속도의 평균을 배웠고, 그래서 경로가 휘었습니다.

학습을 마친 모델은 양수 noise 를 $+2$ 로 보내고 음수 noise 를 $-2$ 로 보내므로, 무작위 짝
대신 모델이 만든 짝 $(\epsilon, x_1')$ 으로 직선을 다시 그으면 엇갈리지 않습니다. $\epsilon = 0.5$ 는 $+2$ 와 짝이 되어 target velocity 가
$2 - 0.5 = 1.5$ 입니다. 이 자리를 지나는 다른 직선이 없으니 network 는 1.5 를 그대로 배우고, 1 step 으로 $0.5 + 1 \times 1.5 = 2$ 에 닿습니다.

![왼쪽은 noise 와 데이터를 무작위로 짝지은 직선이라 서로 엇갈린다. 오른쪽은 noise 를 학습한 모델이 그 noise 에서 실제로 만든 값과 다시 짝지은 직선이다. 양수 noise 는 +2 와 짝이 되고 음수 noise 는 −2 와 짝이 되어 엇갈리지 않는다. ε = 0.5 는 +2 와 짝이 되어 속도 1.5 의 직선이 되고 1 step 으로 2 에 닿는다](figures/reflow.svg)

reflow 한 모델이 배우는 1.5 는 앞 절에서 $\epsilon = 0.5$ 에서 출발한 점의 $t = 0$ 부터 1 까지의 평균 속도로 구한 값과 같습니다. 엇갈림이 없는 직선 위에서는 순간
속도와 평균 속도가 같기 때문입니다.

다만 reflow 가 곧게 펴는 것은 경로이고, noise 를 결과로 보내는 함수가 $\epsilon = 0$ 에서 $-2$ 와 $+2$ 로 갈리는 것은 그대로입니다. 짝을 다시 지어도
양수 noise 는 $+2$ 와, 음수 noise 는 $-2$ 와 짝이 되므로, $\epsilon = 0$ 근처에서는 reflow 한 모델도 앞 절의 4% 문제를 겪습니다.

이 1 차원 예는 reflow 한 번으로 엇갈림이 모두 사라지는 쉬운 경우입니다. 실제 데이터에서는 reflow 를 해도 경로가 완전한 직선이 되지 않지만,
경로가 곧아진 만큼 적은 step 으로 sampling 할 수 있습니다. Liu 등은 한 번 reflow 한 모델이 Euler step 한 번으로도 쓸 만한 이미지를 만든다고
보고했습니다.

reflow 는 학습이 두 단계입니다. 먼저 보통의 flow matching 모델을 끝까지 학습하고, 그 모델로 noise 마다 여러 step 의 sampling 을 해서 짝을
만든 뒤, 그 짝으로 다시 학습합니다. 짝을 만드느라 sample 개수 × step 수만큼의 network 계산이 더 듭니다.

## distillation 과 consistency model

reflow 는 모델이 만든 짝으로 직선을 다시 그었지만, 짝의 결과를 network 의 출력으로 바로 맞히게 할 수도 있습니다. 여러 step 으로 결과를 만드는
학습된 모델을 **teacher** 라 하고, 그 결과를 network 한 번으로 출력하도록 배우는 모델을 **student** 라 합니다. teacher 의 출력을 정답으로
삼아 student 를 학습하는 방법은 **distillation** 이라 합니다. distill 은 증류한다는 뜻입니다.

$+2$, $-2$ 반반 데이터에서 teacher 가 Euler 10 step 으로 $\epsilon = 0.5$ 를 2.00 으로 보내고 $\epsilon = -1.2$ 를 $-2.00$ 으로 보냈다면, student 는
$(0.5,\ 2.00)$ 과 $(-1.2,\ -2.00)$ 을 입력과 정답의 짝으로 삼아 자기 출력과 정답의 차이의 제곱을 줄입니다. sample 하나를 만들 때
student 는 network 를 한 번 쓰고, teacher 는 10 번 씁니다.

![distillation 의 예. 왼쪽은 학습을 마친 flow matching 모델(teacher)이 noise 0.5 와 −1.2 에서 Euler 10 step 으로 만든 결과 2.00 과 −2.00 이다. 오른쪽은 student 가 그 짝 (0.5, 2.00), (−1.2, −2.00) 을 정답으로 배워 network 한 번에 바로 닿는 모습이다](figures/distillation.svg)

짝을 정답으로 그대로 쓰면 student 가 배울 정답 하나를 만들 때마다 teacher 를 끝까지 계산해야 합니다.

Song 등이 2023 년에 발표한 **consistency model** 은 teacher 를 끝까지 계산하지 않도록, 끝점 대신 경로 위의 점들이 서로 지켜야 하는 성질을 학습 목표로 삼습니다.
consistency model 의 network $f(x_t, t)$ 는 경로 위의 어느 점을 넣어도 그 경로의 끝(데이터 쪽 결과)을 출력합니다. 같은 경로 위의 점은 끝이 같으므로
아래 조건이 성립해야 하고, 이 조건을 self-consistency 라고 합니다.

$$
f(x_t,\ t) = f(x_{t'},\ t') \qquad (x_t \text{ 와 } x_{t'} \text{ 이 같은 경로 위의 점일 때})
$$

$\epsilon = 0.5$ 에서 출발한 실제 경로 위의 네 점에 이 조건을 적용하면 아래 그림과 같습니다.

![consistency function 의 예. network 는 noise 0.5 에서 출발한 실제 경로 위의 네 점 (0, 0.50), (0.25, 0.47), (0.5, 0.85), (0.75, 1.43) 을 모두 같은 경로의 끝 2.00 으로 보내야 한다. 끝점 (1, 2.00) 에서는 자기 자신을 내면 된다](figures/consistency.svg)

| 점의 시각 $t$ | 0 | 0.25 | 0.5 | 0.75 | 1 |
| --- | --- | --- | --- | --- | --- |
| 경로 위의 위치 $x_t$ | 0.50 | 0.47 | 0.85 | 1.43 | 2.00 |
| network 가 낼 값 $f(x_t, t)$ | 2.00 | 2.00 | 2.00 | 2.00 | 2.00 |

표의 위치는 정확한 velocity field 를 아주 잘게 따라가 계산한 값입니다. 경로의 끝인 $t = 1$ 에서는 이미 데이터에 닿아 있으므로
$f(x_1, 1) = x_1$ 이어야 하는데, 이 조건을 boundary condition 이라 합니다. 이 조건이 있어서 network 가 입력과 상관없이 늘 같은 값을 출력하는 상수 함수는
허용되지 않습니다. 상수 함수는 이웃한 두 점의 출력이 같아야 한다는 조건을 쉽게 만족하지만, 끝점에서 입력 그대로를 출력해야 한다는 조건은 깨기 때문입니다.

Song 등은 network 출력을 입력 $x$ 와 섞어 최종 출력을 만들어서, 학습과 상관없이 이 조건이 항상 지켜지게 했습니다. 섞는 식은 아래 심화에 있습니다.

학습할 때는 같은 경로 위의 가까운 두 점을 만들어 두 점의 출력이 같아지게 합니다. 시각이 늦은 쪽 점은 끝에 더 가까워서 그 출력이
정답에 가까우므로, 이른 쪽 점의 출력을 늦은 쪽 점의 출력에 맞춥니다. consistency model 의 학습은 두 점을 만드는 방법에 따라 아래 표처럼 나뉩니다.

| | consistency distillation (CD) | consistency training (CT) |
| --- | --- | --- |
| 두 점을 만드는 법 | 한 점에서 teacher 의 solver 한 step 으로 이웃한 점 생성 | 같은 데이터·같은 noise 를 두 시각으로 섞은 두 점 |
| teacher | 필요 (학습이 두 단계) | 불필요 (처음부터 한 단계) |
| CIFAR-10 1 step FID | 3.55 | 8.70 |
| ImageNet 64×64 1 step FID | 6.20 | 13.0 |

solver 는 ODE(속도 규칙을 따라 시간마다 위치가 어떻게 바뀌는지 적은 식)를 한 step 씩 풀어 나가는 계산이고, 앞에서 쓴 Euler 법이 그 하나입니다. CD 의 teacher 는 한 점에서 이웃한 점까지 solver 로 한 step 만 가면 되어서,
정답 하나를 만들 때 teacher 를 끝까지 계산하지 않습니다.

CT 는 teacher 가 없으므로 같은 데이터와 같은 noise 를 두 시각으로 섞습니다. 예를 들어 데이터 2.00 과 noise 0.5 를 flow matching 의 섞는 식
$(1 - t)\,\epsilon + t\,x_1$ 에 넣으면 $t = 0.5$ 에서 $0.25 + 1.00 = 1.25$ 이고 $t = 0.75$ 에서 $0.125 + 1.50 = 1.625$ 입니다. 두 점은 모두 끝이 2.00 인 같은 직선 위에 있습니다.

CIFAR-10 은 10 종류의 물체를 찍은 32×32 크기의 작은 사진을 모은 dataset 이고, ImageNet 은 1000 종류의 물체 사진을 모은 dataset 입니다.

FID(Fréchet Inception Distance)는 만든 이미지 묶음과 실제 이미지 묶음을 이미지 인식 network 에 넣어 나온 특징의 분포가 얼마나 다른지
잰 값이라, 작을수록 만든 이미지가 실제 이미지와 비슷합니다. 표의 FID 는 Song 등의 논문 표 1·표 2 의 값입니다.

Song 등의 표 2 에 따르면 teacher 인 diffusion 모델이 network 를 79 번 써서 ImageNet 64×64 이미지를 만들면 FID 가 2.44 라서, 1 step 의 품질은 teacher 보다 떨어집니다.

Song 등은 정답을 만드는 쪽 network 에 EMA 를 써야 학습이 안정된다고 적었습니다. EMA(exponential moving average)는 학습 중인 weight 를 한 번에 따라가지 않고
매 step 조금씩만 따라가는 복사본입니다.

예를 들어 복사본이 1.00 이고 학습 중인 weight 가 2.00 으로 바뀌어도 복사본은 한 step 에 0.01 만 움직여 1.01 이 됩니다.
정답이 학습 중인 network 자신의 출력에서 나오는데, 복사본으로 정답을 만들면 정답이 step 마다 크게 흔들리지 않습니다.

consistency model 은 결과에 noise 를 다시 섞어 network 를 한 번 더 쓰는 방식으로 2 step 이나 그 이상으로도 sampling 할 수 있습니다.
CD 의 FID 는 CIFAR-10 에서 1 step 일 때 3.55 이고 2 step 일 때 2.93 이었습니다.

<details><summary><b>심화: boundary condition 을 지키는 출력 식과 논문의 시각 방향</b></summary>

Song 등은 diffusion 쪽 관례를 따라 데이터 쪽 끝을 작은 시각 $\varepsilon = 0.002$ 에 두고, noise 쪽 끝을 $T = 80$ 에 둡니다. 이 강의와
시각의 방향이 반대라서, boundary condition 도 데이터 쪽 끝에서 $f(x_\varepsilon, \varepsilon) = x_\varepsilon$ 로 적습니다.

network 를 $F_\theta$ 라 할 때 출력은 아래처럼 만듭니다. $c_{\text{skip}}$ 은 입력 $x$ 를 출력에 얼마나 그대로 넘길지 정하는 값이고,
$c_{\text{out}}$ 은 network 출력 $F_\theta$ 를 얼마나 쓸지 정하는 값입니다.

$$
f_\theta(x, t) = c_{\text{skip}}(t)\,x + c_{\text{out}}(t)\,F_\theta(x, t), \qquad c_{\text{skip}}(\varepsilon) = 1,\quad c_{\text{out}}(\varepsilon) = 0
$$

데이터 쪽 끝에서는 두 값이 1 과 0 이라 $F_\theta$ 가 무엇을 출력하든 출력이 입력 $x$ 그대로가 됩니다. 그래서 boundary condition 을 지키려면
$c_{\text{skip}}(\varepsilon) = 1$ 과 $c_{\text{out}}(\varepsilon) = 0$ 만 확인하면 되고, 다른 시각의 출력은 학습이 정합니다.

Song 등은 논문 부록 C 에서
$c_{\text{skip}}(t) = \sigma_d^2 \div \big((t - \varepsilon)^2 + \sigma_d^2\big)$, $c_{\text{out}}(t) = \sigma_d\,(t - \varepsilon) \div \sqrt{\sigma_d^2 + t^2}$,
$\sigma_d = 0.5$ 를 썼습니다. $t = \varepsilon$ 을 넣으면 $c_{\text{skip}} = \sigma_d^2 \div \sigma_d^2 = 1$ 이고 $c_{\text{out}}$ 의 분자가 0 입니다.

CT 는 데이터 $x$ 와 noise $z$ 를 하나씩 뽑아 이웃한 두 시각 $t_n$ 과 $t_{n+1}$ 에서 두 점 $x + t_{n+1} z$ 와 $x + t_n z$ 를 만듭니다. 같은 $z$ 를 쓰므로 두 점은 한 데이터와 한
noise 를 잇는 경로 위에 있지만, 그 경로는 쌍 하나의 경로라서 학습된 모델이 실제로 따라가는 경로와 조금 다릅니다.

정리 2 는 teacher 가 정확하고 solver 가 Euler 법일 때 두 시각의 간격이 작아질수록 CD 의 loss 와 CT 의 loss 의 차이가 사라진다는 내용입니다.
CD 는 teacher 한 step 으로 이웃한 점을 만들고 CT 는 쌍 하나의 경로 위에서 이웃한 점을 만드는 것만 다르므로, 간격이 작으면 teacher 없이도 CD 와 거의 같은 목표로 학습한다는 뜻입니다.

</details>

**확인 문제.** consistency model 의 network 가 경로 위의 점 $(t = 0.5,\ x = 0.85)$ 에서 1.90 을 출력하고, 같은 경로 위의 점 $(t = 0.75,\ x = 1.43)$ 에서
1.98 을 출력합니다. 학습에서는 어느 쪽 출력을 어느 쪽 출력에 맞추고, 이 두 점의 loss 는 얼마일까요? 차이의 제곱을 loss 로 씁니다.

<details><summary>답 보기</summary>

① 시각이 늦은 $t = 0.75$ 쪽이 경로의 끝에 더 가까우므로 그 출력 1.98 을 정답으로 둡니다.

② 이른 쪽 출력 1.90 을 1.98 쪽으로 옮기도록 loss 를 $(1.98 - 1.90)^2 = 0.0064$ 로 구합니다.

답: $t = 0.5$ 쪽 출력을 $t = 0.75$ 쪽 출력에 맞추고, loss 는 0.0064 입니다. 두 출력이 모두 경로의 끝인 2.00 이 되면 loss 가 0 이 됩니다.

</details>

## shortcut model

distillation 과 consistency distillation 은 teacher 를 먼저 학습해야 해서 학습 단계가 둘로 나뉩니다. Frans 등이 2024 년에 발표한
**shortcut model** 은 teacher 없이 처음부터 한 번에 학습하고, network 하나로 step 수를 1 번부터 128 번까지 고를 수 있습니다.

shortcut model 의 network $s_\theta(x_t, t, d)$ 는 지금 위치와 시각에 더해 step 의 크기 $d$ 를 입력으로 넣고, 그 크기로 한 번에 건너뛸
속도를 출력합니다. 다음 위치가 $x_t + d \times s_\theta(x_t, t, d)$ 이므로, 이 속도는 $t$ 부터 $t + d$ 까지의 평균 속도와 같은 뜻입니다. $d$ 가 0 에
가까우면 건너뛰는 구간이 아주 짧아 평균 속도가 순간 속도와 같아지므로, $d = 0$ 에서는 보통의 flow matching 처럼 $x_1 - \epsilon$ 을 맞히게
학습합니다.

큰 step 의 정답은 작은 step 두 번으로 만듭니다. 크기 $d$ 로 두 번 가는 것과 크기 $2d$ 로 한 번 가는 것이 같은 자리에 닿으려면, 큰 step 의
속도가 작은 두 step 속도의 평균이어야 합니다. 이 조건을 shortcut model 의 self-consistency 라 합니다.

$$
s(x_t,\ t,\ 2d) = \frac{s(x_t,\ t,\ d) + s(x'_{t + d},\ t + d,\ d)}{2}, \qquad x'_{t + d} = x_t + d \times s(x_t,\ t,\ d)
$$

$\epsilon = 0.5$ 에서 출발한 실제 경로에서 $d = 0.5$ 인 step 의 속도 두 개를 구하면 아래와 같습니다.

| 구간 | 출발 위치 | 도착 위치 | 속도 = 이동량 ÷ 0.5 |
| --- | --- | --- | --- |
| $t = 0$ → 0.5 | 0.50 | 0.85 | $(0.85 - 0.50) \div 0.5 = 0.70$ |
| $t = 0.5$ → 1 | 0.85 | 2.00 | $(2.00 - 0.85) \div 0.5 = 2.30$ |

두 속도의 평균 $(0.70 + 2.30) \div 2 = 1.50$ 이 $d = 1$ 로 한 번에 갈 때의 속도이고, 이 속도로 가면 $0.50 + 1 \times 1.50 = 2.00$ 으로
경로의 끝에 닿습니다.

![shortcut model 의 self-consistency. noise 0.5 에서 step 크기 0.5 로 두 번 가면 속도 0.70 으로 (0, 0.50) 에서 (0.5, 0.85) 로 가고, 다시 속도 2.30 으로 (1, 2.00) 에 닿는다. 두 속도의 평균 (0.70 + 2.30) ÷ 2 = 1.50 이 step 크기 1 로 한 번에 가는 속도와 같다](figures/shortcut.svg)

한 번의 학습 step 에 함께 쓰는 학습 데이터 묶음을 batch 라 합니다. 여기서 학습 step 은 weight 를 한 번 고치는 단위이고, 크기 $d$ 의 step 은 sampling 에서
한 번에 건너뛰는 구간이며, sampling step 수는 network 를 쓰는 횟수입니다.

Frans 등은 shortcut model 의 batch 를 두 부분으로 나눠, 3/4 로는 $d = 0$ 의 flow matching 을 학습하고 1/4 로는 self-consistency 를 학습했습니다.
입력 $d = 0$ 은 건너뛰는 구간이 0 에 가까운 가장 작은 step 을 뜻하고, 이 step 의 정답은 flow matching 의 순간 속도 $x_1 - \epsilon$ 입니다.

self-consistency 쪽은 $d$ 를 $1/128, 1/64, \ldots, 1/2$ 에서 골라 크기 $d$ 의 step 두 번을 network 로 계산하고, 그 평균을 크기 $2d$ 의
정답으로 씁니다. 가장 작은 $d = 1/128$ 은 구간이 아주 짧아 평균 속도가 순간 속도와 거의 같으므로, 이 step 두 번은 입력에 $d = 0$ 을 넣어 계산합니다.
그래서 정답이 작은 step 에서 큰 step 으로 차례로 쌓여 올라갑니다.

작은 step 의 정답이 맞아야 큰 step 의 정답도 맞으므로, 학습 초기에 큰 step 의 정답은 부정확합니다. 또 $d = 0$ 의 정답은 쌍 하나의 속도라서 step 마다 흔들리고,
이 흔들림이 $d = 1$ 의 출력을 크게 요동치게 합니다. Frans 등은 정답을 만드는 network 에 weight 의 EMA 를 써서 이 흔들림을 줄였습니다.
EMA 는 앞에서 본 것처럼 학습 중인 weight 를 천천히 따라가는 복사본이라, 정답이 step 마다 바뀌는 폭이 작습니다.

Frans 등에 따르면 학습 계산은 같은 크기의 diffusion 학습보다 약 16% 늘었습니다.

Frans 등이 이미지 생성용 Transformer 인 DiT 의 기본 크기 network(DiT-B)를 방법마다 같은 계산량으로 ImageNet 256×256 에 학습했을 때 FID 는 아래와 같았습니다(논문 표 1).

| 방법 | 128 step | 4 step | 1 step |
| --- | --- | --- | --- |
| flow matching | 17.3 | 108.2 | 324.8 |
| reflow | 16.9 | 32.8 | 44.8 |
| consistency training | 42.8 | 43.0 | 69.7 |
| shortcut model | 15.5 | 28.3 | 40.3 |

flow matching 은 128 step 에서는 FID 가 낮지만 1 step 에서는 324.8 로 크게 나빠집니다. shortcut model 은 한 network 로 표의 다른 세 방법보다 세 경우 모두
낮은 FID 를 보였습니다. 한편 teacher 를 따로 두는 두 단계 방법인 progressive distillation 은 1 step 에서 35.6 으로 shortcut model 보다 나았습니다. 다만 shortcut model 도 1 step 에서는 FID 가 40.3 으로 128 step 의 15.5 보다 나빠서, Frans 등도 step 수에 따른 품질 차이가 남는다고 적었습니다.

<details><summary><b>심화: 논문의 loss 식</b></summary>

Frans 등의 시각 방향은 이 강의와 같아서 $x_0$ 은 noise 이고 $x_1$ 은 데이터이며, $x_t = (1 - t)\,x_0 + t\,x_1$ 입니다. loss 는 두 항의 합입니다.

$$
L = \big\lVert s_\theta(x_t, t, 0) - (x_1 - x_0) \big\rVert^2 + \big\lVert s_\theta(x_t, t, 2d) - s_{\text{target}} \big\rVert^2,
\qquad s_{\text{target}} = \frac{s_\theta(x_t, t, d) + s_\theta(x'_{t+d}, t + d, d)}{2}
$$

$s_{\text{target}}$ 은 정답으로만 쓰고 gradient 를 계산하지 않습니다(stop-gradient). stop-gradient 는 network 출력으로 만든 값이라도 weight 를 고칠 때는 상수로 취급해,
출력 쪽만 정답에 맞춰 고치는 방법입니다.

둘째 step 은 데이터와 noise 를 섞은 점이 아니라 network 가 첫 step 으로 옮겨 놓은 $x'_{t+d}$ 에서 계산합니다.
학습한 모델이 실제로 따라가는 경로 위의 점이어야 그 경로의 평균 속도가 정답이 되기 때문입니다.

</details>

**확인 문제.** shortcut model 의 network 가 $d = 0.25$ 인 step 을 두 번 계산해 속도 1.2 와 1.8 을 출력했습니다. $d = 0.5$ 의 정답 속도는 얼마이고, 출발 위치가 0.4 이면
$d = 0.5$ 한 번으로 어디에 닿을까요? 작은 step 두 번으로는 어디에 닿을까요?

<details><summary>답 보기</summary>

① $d = 0.5$ 의 정답 속도는 $(1.2 + 1.8) \div 2 = 1.5$ 입니다.

② 한 번에 가면 $0.4 + 0.5 \times 1.5 = 1.15$ 에 닿습니다.

③ 작은 step 두 번으로 가면 $0.4 + 0.25 \times 1.2 = 0.7$ 을 거쳐 $0.7 + 0.25 \times 1.8 = 1.15$ 에 닿습니다.

답: 정답 속도는 1.5 이고, 두 경우 모두 1.15 에 닿습니다.

</details>

## MeanFlow

shortcut model 은 큰 step 의 정답을 작은 step 부터 한 단계씩 쌓아 올리므로, 1 step 의 정답이 맞으려면 그 아래 모든 크기의 step 이 먼저 맞아야
합니다. Geng 등이 2025 년에 발표한 **MeanFlow** 는 이렇게 쌓아 올리지 않고 평균 속도의 정답을 바로 만듭니다.

MeanFlow 의 network 에는 출발점의 위치 $x_s$, 출발 시각 $s$, 도착 시각 $e$ 를 넣고, 그 구간의 평균 속도 $u(x_s, s, e)$ 를 출력합니다.
출발 시각을 조금 늦추면 남은 구간이 짧아져 평균 속도가 바뀌는데, 순간 속도와 평균 속도 사이에는 아래 관계가 늘 성립합니다. Geng 등은 이 식을
**MeanFlow identity** 라고 불렀습니다.

$$
u(x_s,\ s,\ e) = v(x_s,\ s) + (e - s) \times \frac{d}{ds}\,u(x_s,\ s,\ e)
$$

평균 속도는 지금의 순간 속도에 남은 시간 × (출발 시각을 늦출 때 평균 속도가 변하는 비율)을 더한 값입니다. 이 식이 맞는 이유를 앞의 $+2$, $-2$ 반반 데이터에서
$\epsilon = 0.5$ 에서 출발한 점($s = 0$, $e = 1$, 평균 속도 1.5, 순간 속도 $-0.5$)으로 한 단계씩 확인해 봅시다.

1. 출발 시각을 0.1 늦추면 출발점도 바뀝니다. 점이 경로를 따라 움직이므로 새 출발점은 경로를 아주 잘게 따라가 계산한 $t = 0.1$ 의 위치 0.46 이고, 비율을 잴 때 시각 $s$ 와 위치 $x_s$ 가 함께 바뀝니다.
2. 빠진 앞부분은 0.5 에서 0.46 으로 $-0.04$ 만큼 움직인 구간이라 그 속도는 $-0.04 \div 0.1 \approx -0.4$ 입니다. 구간을 짧게 잡을수록 이 값은 출발할 때의 순간 속도 $-0.5$ 에 가까워집니다.
3. 새 출발점에서 도착점 2 까지의 이동량은 $2 - 0.46 = 1.54$ 이고 남은 시간은 $0.9$ 라서, 새 평균 속도는 $1.54 \div 0.9 \approx 1.71$ 입니다.
4. 평균 속도가 1.5 에서 1.71 로 0.21 늘었으니 변하는 비율은 $0.21 \div 0.1 \approx 2.1$ 입니다. 늦추는 폭을 0.01 로 줄이면 비율이 2.01 이 되고, 0 에 가깝게 줄일수록 2.0 에 가까워집니다.

빠진 앞부분이 평균보다 느리면 그 부분이 빠질 때 평균이 올라가고, 올라가는 비율은 (평균 속도 − 빠진 앞부분의 속도) ÷ 남은 시간입니다.
폭이 0.1 이면 $(1.5 - (-0.4)) \div 0.9 \approx 2.1$ 이고, 폭이 0 에 가까우면 빠진 앞부분의 속도가 순간 속도 $-0.5$ 가 되어 $(1.5 - (-0.5)) \div 1 = 2.0$ 입니다.
이 식을 평균 속도에 대해 풀면 위의 MeanFlow identity 가 됩니다.

| 값 | 이 예의 값 ($s = 0$, $e = 1$) | 기호 |
| --- | --- | --- |
| 출발할 때의 순간 속도 | $-0.5$ | $v(x_s, s)$ |
| 남은 시간 | $1 - 0 = 1$ | $e - s$ |
| 평균 속도가 변하는 비율 | 2.0 | $\frac{d}{ds}\,u$ |
| 순간 속도 + 남은 시간 × 비율 | $-0.5 + 1 \times 2.0 = 1.5$ | $u(x_s, s, e)$ |

평균 속도를 직접 계산하면 이동량 $2 - 0.5 = 1.5$ 를 시간 1 로 나눈 1.5 라서 식의 결과와 같습니다.

![+2 와 −2 반반 데이터에서 ε = 0.5 로 출발한 점의 경로. 출발점 (0, 0.5) 의 순간 속도는 −0.5 (주황) 이고 끝 (1, 2) 에 닿는다. 0 부터 1 까지의 평균 속도는 이동량 1.5 ÷ 시간 1 = 1.5 다(초록). 출발 시각을 0.1 늦추면 점은 경로 위의 (0.1, 0.46) 으로 옮겨 가고 평균 속도는 1.54 ÷ 0.9 ≈ 1.71 이 되어(옅은 초록), 변하는 비율은 약 2.0 이다. MeanFlow identity 로 계산하면 −0.5 + 1 × 2.0 = 1.5 로 평균 속도와 같다](figures/meanflow.svg)

학습에서는 이 식의 오른쪽을 정답으로 씁니다. 식의 순간 속도 $v$ 는 marginal velocity 인데, 정답에는 flow matching 과 같이 쌍 하나의 target velocity $x_1 - \epsilon$ 을 넣습니다.
정답이 $v$ 에 대해 일차식이라서 같은 점을 지나는 쌍들의 정답을 평균하면 marginal velocity 를 넣은 정답이 되고,
이것은 [Flow Matching](../flow-matching/README.md#엇갈리는-경로와-marginal-velocity-field) 에서 쌍 하나의 속도를 정답으로 써도 평균이 marginal velocity 와 같아진다고 본 것과 같은 이유입니다.

비율 $\frac{d}{ds} u$ 는 학습 중인 network 자신의 출력을 입력(위치와 시각)에 대해 미분해서 구하고, 이 미분은 자동 미분([Autograd](../autograd/README.md))이 계산합니다.
network 가 평균 속도를 잘못 출력하면 정답도 틀리지만, 학습이 진행되면서 network 의 출력과 정답이 함께 식을 만족하는 쪽으로 옮겨 갑니다.

정답은 gradient 를 계산하지 않는 상수로 씁니다(stop-gradient). stop-gradient 는 network 출력으로 만든 값이라도 weight 를 고칠 때는 상수로 취급해, 출력 쪽만 정답에 맞춰 고치는 방법입니다.

출발 시각과 도착 시각이 같으면 남은 시간이 0 이라 정답이 순간 속도 $x_1 - \epsilon$ 이 되어, 보통의 flow matching 과 같아집니다. Geng 등은
batch 의 25% 만 두 시각을 다르게 뽑고 나머지 75% 는 같게 두었습니다. 1 step 으로 만든 ImageNet 256×256 이미지의 FID 는 두 시각을 다르게
뽑는 비율에 따라 아래와 같았습니다(논문 표 1).

| 두 시각이 다른 비율 | 0% (flow matching 과 같음) | 25% | 50% | 100% |
| --- | --- | --- | --- | --- |
| 1 step FID | 328.91 | 61.06 | 63.14 | 67.32 |

비율이 0% 면 보통의 flow matching 이라서 1 step FID 가 크게 나빠지고, 평균 속도를 조금이라도 배우면 크게 나아집니다. 이 표는 작은 network(B/4)를
데이터 전체에 80 번 반복해(80 epoch) 학습한 실험입니다.

B/4 와 XL/2 는 DiT 계열 network 의 크기 표기입니다. B(Base)는 12 층·768 차원이고 XL(Extra Large)은 28 층·1152 차원입니다. / 뒤의 숫자는 이미지를 자르는 조각(patch)의 한 변 길이이고, 작을수록 조각이 많습니다.

논문 표 2 에 따르면 큰 network(XL/2, weight 6.76 억 개)를 240 epoch 학습했을 때 1 step FID 가 3.43 이고 2 step FID 가 2.93 이었습니다.
같은 표에서 shortcut model 의 같은 크기(XL/2) network 는 1 step FID 가 10.60 입니다. 앞의 비교표에서 shortcut model 의 40.3 은 DiT-B 크기의 network 로 낸 값이라 network 크기가 다릅니다.

같은 표에서 여러 step 을 쓰는 DiT-XL/2 는 network 를 250 × 2 번 써서 FID 2.27 이었습니다. 250 은 sampling step 수이고, 2 는 classifier-free guidance 때문입니다.
classifier-free guidance 는 조건을 준 예측과 조건을 뺀 예측을 섞어 조건에 더 맞게 만드는 방법이라, step 마다 network 를 두 번 씁니다.

비율 $\frac{d}{ds} u$ 를 구하려면 network 의 출력이 입력을 따라 얼마나 변하는지 계산해야 해서 학습 한 step 의 계산이 늘어납니다. 논문의 측정에 따르면
학습 한 step 에 걸리는 시간은 B/4 모델을 TPU v4-8 에서 쟀을 때 flow matching 이 0.045 초이고 MeanFlow 가 0.052 초라서 약 16% 늘었습니다. teacher 는 필요 없습니다.

<details><summary><b>심화: 출발 시각에 대한 비율의 계산과 논문의 시각 방향</b></summary>

평균 속도 $u$ 는 위치 $x_s$ 와 출발 시각 $s$ 에 모두 달려 있습니다. 출발 시각을 $\Delta s$ 만큼 늦추면 점이 경로를 따라 $v \times \Delta s$ 만큼
움직이고 시각도 $\Delta s$ 만큼 늘어나므로, 평균 속도가 변하는 비율은 두 변화를 합한 값입니다.

$$
\frac{d}{ds}\,u = v \times \frac{\partial u}{\partial x} + \frac{\partial u}{\partial s}
$$

$\frac{\partial u}{\partial x}$ 는 시각을 그대로 두고 위치만 바꿀 때 $u$ 가 변하는 비율이고, $\frac{\partial u}{\partial s}$ 는 위치를 그대로 두고
출발 시각만 바꿀 때의 비율입니다.

이 합은 network 를 입력 방향 $(v,\ 1,\ 0)$ 으로 한 번 미분한 값이고, 이 계산을 Jacobian-vector product(JVP)라 합니다. Jacobian 은 출력이 입력 성분마다 변하는 비율을
모은 행렬이고, JVP 는 그 행렬에 입력이 움직이는 방향을 곱한 값입니다. 방향의 세 성분은 위치·출발 시각·도착 시각이 변하는 양이고, 도착 시각은 그대로라서 0 입니다.
JVP 는 자동 미분 library 로 계산할 수 있고, 논문의 측정에서 학습 계산을 약 16% 늘렸습니다.

Geng 등은 diffusion 쪽 관례를 따라 데이터를 $t = 0$ 에 두고 noise 를 $t = 1$ 에 둡니다. 그래서 $z_t = (1 - t)\,x + t\,\epsilon$ 이고, 순간 속도는
$v_t = \epsilon - x$ 로 적습니다. network 의 입력 $z_t$ 는 noise 쪽인 늦은 시각 $t$ 에 있고 도착 시각 $r$ 은 그보다 이릅니다. 그래서 identity 를
$u = v - (t - r)\,\frac{d}{dt}u$ 로 적고 sampling 도 $z_r = z_t - (t - r)\,u$ 로 시간을 거슬러 갑니다. 1 step sampling 은
$x = \epsilon - u(\epsilon, 0, 1)$ 입니다. 논문의 $t$ 는 이 강의의 출발 시각 $s$ 에, $r$ 은 도착 시각 $e$ 에 대응하고, 시각을 $1 - t$ 로 바꾸고 속도의 부호를 뒤집으면 이 강의의 식이 됩니다.

</details>

**확인 문제.** 앞의 $+2$, $-2$ 반반 데이터에서 $\epsilon = 0.5$ 에서 출발한 점이 $t = 0.5$ 에서 위치 0.85 에 있습니다. 이 자리의 순간 속도는 2.29 이고
출발 시각을 늦출 때 평균 속도가 변하는 비율은 약 0.013 입니다. 도착 시각 $e = 1$ 까지의 평균 속도를 직접 계산하고, MeanFlow identity 로도 계산해 같은지 확인해 보세요.

<details><summary>답 보기</summary>

① 직접 계산: 이동량은 $2.00 - 0.85 = 1.15$ 이고 시간은 $1 - 0.5 = 0.5$ 라서 평균 속도는 $1.15 \div 0.5 = 2.30$ 입니다.

② identity: 순간 속도 2.29 에 남은 시간 0.5 와 비율 0.013 의 곱을 더하면 $2.29 + 0.5 \times 0.013 \approx 2.30$ 입니다.

답: 둘 다 2.30 입니다.

</details>

## 방법 비교

다섯 방법은 모두 network 가 한 번에 건너뛸 끝점이나 평균 속도를 출력하게 하지만, 그 정답을 만드는 법이 서로 다릅니다.

| 방법 | 정답을 만드는 법 | 학습된 모델 | step 수 | 학습 계산 |
| --- | --- | --- | --- | --- |
| reflow | 학습된 모델이 만든 (noise, 결과) 짝의 직선 속도 | 필요 | 1 step 위주 | 짝마다 여러 step 의 sampling 추가 |
| distillation | teacher 가 여러 step 으로 만든 결과 | 필요 | 1 step | 정답마다 teacher 를 끝까지 계산 |
| consistency model | 같은 경로 위 이웃한 점의 출력 | CD 는 필요, CT 는 불필요 | 1 step 이나 noise 를 다시 섞은 여러 step | EMA network 를 함께 계산 |
| shortcut model | 작은 step 두 번의 평균 속도 | 불필요 | 1, 2, 4, …, 128 step 중 선택 | diffusion 학습보다 약 16% 증가 |
| MeanFlow | MeanFlow identity 의 오른쪽 | 불필요 | 1 step 이나 2 step | flow matching 보다 약 16% 증가 |

학습된 모델이 필요한 reflow·distillation·consistency distillation 은 먼저 보통의 flow matching 이나 diffusion 모델을 끝까지 학습해야 해서 학습이 두 단계입니다.
대신 이미 쓰고 있는 여러 step 모델이 있으면 그 모델을 출발점으로 쓸 수 있습니다. shortcut model·MeanFlow·consistency training 은 처음부터 한 번에 학습하고,
학습 step 하나의 계산이 조금 늘어납니다.

> **오해** one-step 방법은 모두 학습된 teacher 모델을 1 step 으로 줄이는 distillation 입니다.
>
> **사실** shortcut model 과 MeanFlow, consistency training 은 teacher 없이 처음부터 한 번에 학습합니다. teacher 가 필요한 것은 reflow, distillation, consistency distillation 입니다.

## 로봇 policy 의 one-step

one-step 방법은 action 을 만드는 network 의 반복 횟수만 줄입니다. 카메라 이미지와 지시문을 읽는 계산은 step 수와 상관없이 chunk 마다
한 번 하므로 그대로 남습니다.

Luan 등의 SnapFlow 는 학습을 마친 flow matching VLA 가 자기 자신이 Euler 2 step 으로 만든 결과를 정답으로 삼아 1 step 모델이 되도록 다시 학습하는 방법(self-distillation)입니다.

SnapFlow 는 π0.5 의 action 생성을 1 step 으로 줄였는데, A800 GPU 에서 chunk 하나의 계산 시간이 Euler 10 step 의 274 ms 에서 83 ms 로 줄었습니다.
274 ms 중 action expert 의 계산이 약 214 ms 였고, VLM 이 관측을 읽는 약 60 ms 는 1 step 이 되어도 남기 때문에 3.3 배만 빨라졌습니다.

SnapFlow 논문에 따르면 π0.5 의 이 distillation 은 A800 GPU 한 장으로 약 12 시간 걸렸습니다.

![one-step 으로 바꾼 로봇 policy 의 action chunk 한 개 계산 시간. π0.5 는 Euler 10 step 274 ms 에서 SnapFlow 1 step 83 ms 로 줄고 LIBERO 성공률은 97.75% 에서 98.75% 다. Diffusion Policy 는 DDIM 192 ms 에서 Consistency Policy 1 step 21 ms 로 준다. SO-101 팔에서 SmolVLA 는 228.2 ms·성공률 84.5%, MeanFlow 1 step 은 26.1 ms·78% 다](figures/robot-latency.svg)

Diffusion Policy 처럼 이미지 encoder 가 작은 policy 는 action 생성의 비중이 커서 더 많이 빨라집니다. Prasad 등은 EDM 방식으로 학습한 diffusion policy 를 teacher 로 삼아
consistency distillation 으로 Consistency Policy 를 학습했습니다. 실물 로봇 실험에 쓴 노트북 GPU(RTX 3070 Ti)에서 계산 시간은
15 step DDIM(DDPM 을 적은 step 으로 sampling 하는 계산)의 192 ms 에서 21 ms 로 줄었습니다.

Chen 등의 one-step VLA 는 VLM 으로 SmolVLA 와 같은 SmolVLM-2 를 고정하고 action 생성 부분만 MeanFlow 로 처음부터 학습한 모델입니다.
GTX 1650 노트북에서 계산 시간이 SmolVLA 의 228.2 ms 에서 26.1 ms 로 줄었습니다.

성공률은 과제에 따라 거의 그대로이거나 조금 떨어졌습니다. 아래 표의 Robomimic 은 로봇팔 조작 simulation benchmark 인데, 그중 Square 는 사각 너트를
기둥에 끼우는 과제이고 ToolHang 은 도구를 걸이에 거는 과제입니다. Push-T 는 T 모양 블록을 밀어 목표 자리에 맞추는 과제이고, LIBERO 는
지시문을 따르는 로봇팔 조작 simulation benchmark 입니다.

| 논문 | 과제 | 여러 step 모델 | 1 step 모델 |
| --- | --- | --- | --- |
| Consistency Policy (표 I) | Robomimic Square | DDPM 100 step(병렬 sampling 으로 network 27 번) 93% | Consistency Policy 92% |
| Consistency Policy (표 I) | Robomimic ToolHang | DDPM 100 step(병렬 sampling 으로 network 27 번) 79% | Consistency Policy 70% |
| shortcut model (5.5 절) | Push-T 점수 | Diffusion Policy 100 step 95% | shortcut model 87% |
| SnapFlow (표 1) | LIBERO 평균 | π0.5 Euler 10 step 97.75% | SnapFlow 98.75% |
| one-step VLA (표 V) | SO-101 세 과제 평균 | SmolVLA 84.5% | one-step VLA(MeanFlow) 78% |

값은 모두 %로 적었습니다. Robomimic·LIBERO·SO-101 은 성공률이고, Push-T 는 목표 자리를 덮은 비율을 점수로 낸 값입니다.
SO-101 의 세 과제는 PickPlace·Stacking·Sorting 이고, SmolVLA 는 86.5%·81.5%·85.5%, one-step VLA 는 88%·64%·82% 였습니다.

Frans 등은 Diffusion Policy 를 그대로 1 step 으로 sampling 하면 Push-T 점수가 12% 로 떨어지는 것도 함께 보였습니다. 1 step 에 맞게 학습한
shortcut model 의 점수는 87% 였으므로, 1 step 으로 쓰려면 그에 맞는 학습이 필요합니다. 다만 이 손해는 과제마다 달라서, SnapFlow 의 표에서는 π0.5 를
아무 학습 없이 Euler 1 step 으로 sampling 한 경우에도 LIBERO 성공률이 96.75% 였습니다. [Flow Matching](../flow-matching/README.md) 에서 본 것처럼
1 step 은 한 관측에 정답 봉우리가 여럿일 때 평균에 닿아 틀리므로, 그런 장면이 적은 과제에서는 학습 없이 1 step 으로 써도 손해가 작습니다.

one-step 으로 바꿀 때 실제로 겪는 문제는 세 가지입니다.

- 봉우리를 고르는 능력이 약해질 수 있습니다. Prasad 등은 teacher 와 Consistency Policy 가 multimodal 행동(같은 관측에서 정답 action 이 여럿인 경우의 다양성)을 일부 잃어
  Push-T 에서 한쪽으로 치우치는 경향을 보였다고 적었지만, 이를 수치로 재지는 않았습니다. [noise 와 결과의 짝](#noise-와-결과의-짝) 에서 본 것처럼
  끊어지는 자리 근처의 noise 에서는 두 봉우리 사이 action 이 나올 수도 있습니다
- 정밀한 과제에서 손해가 큽니다. one-step VLA 의 SO-101 실험에서 쌓기 과제의 성공률은 SmolVLA 의 81.5% 에서 64% 로 떨어졌고,
  Chen 등은 그 이유를 정밀도가 필요한 과제이기 때문이라고 적었습니다
- 학습 설정에 민감합니다. Chen 등은 단순한 pick-place 과제에서 network 를 5 번 쓰는 설정으로 학습 설정을 바꿔 보았습니다(표 I·표 II).
  batch 중 두 시각을 다르게 뽑는 비율을 0.2 로 두면 성공률이 84.5% 이고 1.0 으로 두면 4.5% 였으며, loss 를 단순한 차이의 제곱으로 바꾸면 9.5% 였습니다.
  이 84.5% 는 앞 표의 SmolVLA 84.5% 와 다른 실험의 값입니다

세 문제와 별개로, 생성 방법만 바꿨을 때의 성공률 차이는 크지 않을 수도 있습니다. ManiFlow 는 Yan 등이 flow matching 에 consistency training 을 더해 1 ~ 2 step 으로 action 을 만들게 한 manipulation policy 입니다.
Yan 등은 ManiFlow 논문에서 같은 encoder 와 network 구조를 두고 생성 방법만 바꿔 simulation 과제 7 개로 비교했습니다.
평균 성공률은 ManiFlow 78.0%, DDIM 77.2%, shortcut model 76.2%, rectified flow 75.7% 로 차이가 2.3%p 안이었습니다(표 5).

값마다 ± 3 ~ 4%p 의 변동이 함께 적혀 있어 이 차이는 흔들림 범위 안입니다. 표 하나의 결과라 단정할 수는 없지만, 이 비교에서는 생성 방법을 바꿔도
성공률이 크게 달라지지 않았으므로 one-step 방법은 비슷한 성공률을 더 짧은 계산으로 얻는 데 쓸 수 있습니다.

방법은 이미 가진 모델이 있는지와 계산 시간이 어디서 드는지를 보고 고릅니다.

| 상황 | 고르는 방법 | 예 |
| --- | --- | --- |
| 여러 step 으로 잘 되는 모델이 이미 있다 | 그 모델을 teacher 나 출발점으로 쓰는 distillation | Consistency Policy, SnapFlow |
| 처음부터 학습하고 step 수를 상황마다 고르고 싶다 | shortcut model | 1 step 과 4 step 을 한 network 로 비교 |
| 처음부터 학습하고 1 step 품질이 가장 중요하다 | MeanFlow | one-step VLA |
| 계산 시간 대부분이 이미지·지시문을 읽는 데 든다 | one-step 효과가 작다 | 이미지 encoder·VLM 쪽을 먼저 줄인다 |

**확인 문제.** π0 의 추론 시간은 RTX 4090 에서 이미지 encoder 가 14 ms 이고, VLM 이 관측을 읽는 계산이 32 ms 이고, action expert 10 번이 27 ms
입니다. action expert 를 1 step 으로 줄이고 action expert 한 번에 걸리는 시간은 그대로라면, 전체 시간은 얼마이고 몇 배 빨라질까요?

<details><summary>답 보기</summary>

① action expert 한 번은 $27 \div 10 = 2.7$ ms 입니다.

② 1 step 이면 전체는 $14 + 32 + 2.7 = 48.7$ ms 입니다.

③ 원래 전체는 $14 + 32 + 27 = 73$ ms 라서 $73 \div 48.7 \approx 1.5$ 배 빨라집니다.

답: 전체 시간은 48.7 ms 이고, 약 1.5 배 빨라집니다. action expert 의 계산을 10 배 줄여도 이미지와 지시문을 읽는 $14 + 32 = 46$ ms 가 남아 전체는 1.5 배만 빨라집니다.

</details>

## 핵심 질문

답을 열기 전에 자기 말로 먼저 말해 봅니다.

순간 속도로 1 step 을 가면 왜 휜 경로의 도착점에 닿지 못하고, 평균 속도로 가면 닿을까요?

<details><summary>답 보기</summary>

순간 속도는 출발한 순간의 방향일 뿐이라서 경로가 휘면 그 방향으로 끝까지 가도 도착점에 닿지 못합니다. 평균 속도는 이동량을 시간으로 나눈 값이라 경로 모양과 상관없이 출발점과 도착점만으로 정해지고, 거기에 시간을 곱하면 이동량이 됩니다.

$+2$, $-2$ 반반 데이터에서 noise 0.5 에서 출발해 순간 속도 $-0.5$ 로 1 step 을 가면 0 에 닿고, 평균 속도 1.5 로 가면 $+2$ 에 닿습니다.

</details>

reflow·distillation·consistency distillation 은 정답을 어떻게 만들고, 왜 학습이 두 단계일까요?

<details><summary>답 보기</summary>

모두 학습을 마친 모델이 만든 결과로 정답을 만듭니다. reflow 는 모델이 만든 (noise, 결과) 짝을 잇는 직선으로, distillation 은 teacher 가 여러 step 으로 만든 결과로, consistency distillation 은 teacher 로 한 step 진행해 만든 이웃한 점의 출력으로 정답을 만듭니다. 그래서 teacher 를 먼저 끝까지 학습하고 나서 student 를 학습하는 두 단계가 됩니다.

</details>

shortcut model 과 MeanFlow 는 teacher 없이 어떻게 평균 속도의 정답을 만들까요?

<details><summary>답 보기</summary>

shortcut model 은 작은 step 두 번의 평균 속도를 큰 step 한 번의 정답으로 쓰고, 가장 작은 step 에서 큰 step 으로 차례로 쌓아 올립니다. 예를 들어 속도 0.70 과 2.30 의 평균 1.50 이 $d = 1$ 의 정답입니다. MeanFlow 는 평균 속도 = 순간 속도 + 남은 시간 × (평균 속도가 변하는 비율) 인 MeanFlow identity 의 오른쪽을 바로 정답으로 씁니다. 둘 다 처음부터 한 번에 학습하고, ImageNet 256×256 의 1 step FID 는 같은 크기의 network 에서 MeanFlow 가 3.43 이고 shortcut model 이 10.60 이었습니다.

</details>

로봇 policy 에서 one-step 은 무엇을 줄이고, 무엇을 잃을 수 있을까요?

<details><summary>답 보기</summary>

action 을 만드는 network 의 반복만 줄이고, 카메라 이미지와 지시문을 읽는 계산은 그대로 남습니다. 계산 시간은 π0.5 가 274 ms 에서 83 ms 로 3.3 배 줄었고, Diffusion Policy 가 192 ms 에서 21 ms 로 줄었습니다. 성공률은 과제에 따라 거의 그대로였고, 정밀한 과제에서는 떨어졌습니다. 봉우리를 고르는 능력이 약해질 수 있고 학습 설정에도 민감합니다.

</details>

이 강의에서는 action chunk 하나를 만드는 계산을 줄이는 방법을 다뤘습니다. 계산이 끝나기를 기다리는 동안에도 로봇이 멈추지 않도록 chunk 를 겹쳐 실행하는 방법은 [π0](../pi0/README.md) 에서 다룹니다.
π0 가 VLM 의 계산을 저장해 두고 action expert 만 반복하는 구조도 같은 강의에서 다룹니다.

## 참고 자료

- Xingchao Liu, Chengyue Gong, Qiang Liu, [Flow Straight and Fast](https://arxiv.org/abs/2209.03003) (2022) — 모델이 만든 짝으로 다시
  학습하는 reflow 와, 한 번 reflow 한 모델의 1 step 이미지
- Yang Song 등, [Consistency Models](https://arxiv.org/abs/2303.01469) (2023) — self-consistency 와 boundary condition(3 절, 식 5),
  consistency distillation 과 consistency training(4·5 절), CIFAR-10·ImageNet 64×64 의 1·2 step FID(표 1·표 2)
- Kevin Frans, Danijar Hafner, Sergey Levine, Pieter Abbeel, [One Step Diffusion via Shortcut Models](https://arxiv.org/abs/2410.12557)
  (2024) — step 크기를 입력으로 받는 network 와 self-consistency(식 4, 3.1 절), 같은 계산량의 방법 비교(표 1), Push-T·Transport 의 1 step
  policy(5.5 절)
- Zhengyang Geng 등, [Mean Flows for One-step Generative Modeling](https://arxiv.org/abs/2505.13447) (2025) — 평균 속도의 정의와 MeanFlow
  identity(식 3·6), 두 시각을 다르게 뽑는 비율의 실험(표 1), ImageNet 256×256 의 1 step FID(표 2), JVP 의 계산 비용(부록 B.4)
- Aaditya Prasad 등, [Consistency Policy](https://arxiv.org/abs/2405.07503) (2024) — Diffusion Policy 를 teacher 로 쓴 consistency
  distillation, Robomimic 성공률(표 I)과 실물 로봇의 계산 시간(표 IV), multimodal 행동이 줄어드는 한계(5 절)
- Ge Yan 등, [ManiFlow](https://arxiv.org/abs/2509.01819) (2025) — consistency training 으로 학습한 manipulation policy 와, 같은 구조에서
  생성 방법만 바꾼 비교(표 5)
- Yang Chen, Xiaoguang Ma, Bin Zhao, [Mean-Flow based One-Step Vision-Language-Action](https://arxiv.org/abs/2603.01469) (2026) — SO-101
  팔에서 SmolVLA 와 비교한 계산 시간(그림 4)과 성공률(표 V), 학습 설정에 따른 성공률(표 I·표 II)
- Wuyang Luan 등, [SnapFlow](https://arxiv.org/abs/2604.05656) (2026) — π0.5·π0 의 self-distillation, LIBERO 성공률과 계산 시간(표 1),
  1 step 에서도 남는 VLM 계산 시간(부록 G)
- [paper2video 논문 해설 영상](https://www.youtube.com/watch?v=Go8qfm1tyDY) — Consistency Policy 논문을 영상으로 푼 해설
