---
id: vla-rl
title: "VLA + RL"
branch: frontier
requires: [pi0, ppo, dagger, off-policy]
hours: 2
summary: 시연으로 배운 VLA 를 성공 여부 reward 로 더 학습하는 RL fine-tuning 을 다룹니다. 시연이 정하는 상한, reward 의 출처, token VLA 와 flow matching VLA 의 확률, on-policy 와 off-policy, 실물 로봇의 비용·안전·사람의 개입을 봅니다.
papers:
  - title: "Diffusion Policy Policy Optimization"
    authors: Allen Z. Ren et al.
    year: 2024
    url: https://arxiv.org/abs/2409.00588
  - title: "Precise and Dexterous Robotic Manipulation via Human-in-the-Loop Reinforcement Learning"
    authors: Jianlan Luo, Charles Xu, Jeffrey Wu, Sergey Levine
    year: 2024
    url: https://arxiv.org/abs/2410.21845
  - title: "RLDG: Robotic Generalist Policy Distillation via Reinforcement Learning"
    authors: Charles Xu, Qiyang Li, Jianlan Luo, Sergey Levine
    year: 2024
    url: https://arxiv.org/abs/2412.09858
  - title: "ConRFT: A Reinforced Fine-tuning Method for VLA Models via Consistency Policy"
    authors: Yuhui Chen et al.
    year: 2025
    url: https://arxiv.org/abs/2502.05450
  - title: "VLA-RL: Towards Masterful and General Robotic Manipulation with Scalable Reinforcement Learning"
    authors: Guanxing Lu et al.
    year: 2025
    url: https://arxiv.org/abs/2505.18719
  - title: "What Can RL Bring to VLA Generalization? An Empirical Study"
    authors: Jijia Liu et al.
    year: 2025
    url: https://arxiv.org/abs/2505.19789
  - title: "ReinFlow: Fine-tuning Flow Matching Policy with Online Reinforcement Learning"
    authors: Tonghe Zhang, Chao Yu, Sichang Su, Yu Wang
    year: 2025
    url: https://arxiv.org/abs/2505.22094
  - title: "Steering Your Diffusion Policy with Latent Space Reinforcement Learning"
    authors: Andrew Wagenmaker et al.
    year: 2025
    url: https://arxiv.org/abs/2506.15799
  - title: "Flow Matching Policy Gradients"
    authors: David McAllister et al.
    year: 2025
    url: https://arxiv.org/abs/2507.21053
  - title: "SimpleVLA-RL: Scaling VLA Training via Reinforcement Learning"
    authors: Haozhan Li et al.
    year: 2025
    url: https://arxiv.org/abs/2509.09674
  - title: "πRL: Online RL Fine-tuning for Flow-based Vision-Language-Action Models"
    authors: Kang Chen et al.
    year: 2025
    url: https://arxiv.org/abs/2510.25889
  - title: "π*0.6: a VLA That Learns From Experience"
    authors: Physical Intelligence
    year: 2025
    url: https://arxiv.org/abs/2511.14759
---

# VLA + RL

```animation
vla-rl-intro
```

시연으로 fine-tuning 한 VLA 는 시연과 비슷한 장면에서는 잘 움직입니다. 그러나 컵을 놓치거나 물건이 조금 밀리면 그 상황을 바로잡지 못하고 하던
동작을 그대로 이어 가다 실패합니다. 2025 년 5 월 Liu 등은 RL 이 VLA 에 무엇을 더하는지 실험한 논문(이 강의에서는 RL4VLA 라고 부릅니다)에서
OpenVLA 를 시연으로만 학습했을 때 이렇게 위치가 어긋난 채 동작을 계속하는 모습을 보고했습니다. 시연을 더 모아도 성공률은 어느 선에서 잘 오르지 않는데,
정답 action 을 더 주지 않고 로봇이 직접 해 본 성공과 실패만으로 이 VLA 를 더 낫게 만들 수 있을까요?

RL fine-tuning 은 VLA 에게 작업을 여러 번 시도하게 하고 성공 여부를 reward 로 주어 더 학습하는 방법입니다. Physical Intelligence 는 2025 년 11 월
이 방법의 한 형태인 RECAP(RL with Experience and Corrections via Advantage-conditioned Policies)으로 π\*0.6 을 학습했습니다. RECAP 은 로봇의 자율 시도와
사람의 수정을 모아, 각 action 이 평소보다 나았는지를 모델의 입력 조건으로 넣어 학습하는 방법이고, π\*0.6 은 π0.6(π0.5 에 더 큰 backbone 을 쓴 VLA)이
그 입력 조건을 받을 수 있게 고친 모델입니다.

가장 어려운 작업 몇 가지에서 시간당 해낸 작업 수가 두 배 넘게 늘고 실패율이 대략 절반으로 줄었으며, 이 모델은 업소용 기계로 에스프레소를 13 시간 동안
쉬지 않고 만들었습니다.

## 시연만으로 배운 VLA 의 한계

[π0](../pi0/README.md) 같은 VLA(Vision-Language-Action model)는 카메라 사진과 지시문을 보고 로봇의 action 을 출력하는 모델입니다. VLA 를
사람이 로봇을 조종해 보여 준 시연으로 fine-tuning 할 때는 그 순간 사람이 한 action 을 정답으로 삼는데, 이렇게 정답이 붙은 데이터로 하는
fine-tuning 을 **SFT**(supervised fine-tuning)라고 합니다. 정답이 사람의 action 이라서 잘 배운 모델일수록 사람이 한 일을 그대로 다시 합니다.

예로 드는 작업은 로봇 팔이 컵을 집어 상자에 넣는 일입니다. VLA 는 action 여러 개를 묶은 action chunk 를 한 번에 출력하는데, 예로 든 팔은
chunk 하나를 실행하는 데 0.5 초가 걸립니다. 작업을 처음부터 끝까지 한 번 시도한 기록을 episode 라고 하고, 이 예에서 episode 하나는
chunk 20 개라서 $20 \times 0.5 = 10$ 초입니다.

### 시연의 질이 정하는 상한

시연 100 개 가운데 70 개는 컵의 가운데를 잡았고 30 개는 가장자리를 잡았다고 해 봅시다. 가운데를 잡으면 100 번에 95 번 성공하고, 가장자리를
잡으면 들어 옮기다 자주 놓쳐 100 번에 50 번만 성공합니다. SFT 한 policy 는 시연의 비율대로 가운데를 0.7 의 확률로 잡고 가장자리를 0.3 의
확률로 잡으므로, 성공률은 잡는 법마다 고를 확률에 그때의 성공률을 곱해 더한 $0.7 \times 0.95 + 0.3 \times 0.5 = 0.815$ 입니다.

![예로 든 시연 100 개 가운데 70 개는 컵 가운데를, 30 개는 가장자리를 잡았다. 시연 비율을 그대로 따라 하는 policy 의 성공률은 0.7 × 0.95 + 0.3 × 0.5 = 81.5% 이고, 가운데만 잡는 policy 는 95% 다](figures/demo-ceiling.svg)

시연을 따라 한 policy 는 늘 가운데를 잡는 policy(95%)보다 성공률이 13.5%p 낮습니다. 가장자리를 잡은 시연 30 개도 가운데를 잡은 시연과 똑같이
정답으로 쓰이므로, SFT 의 정답에는 가장자리를 잡으면 자주 실패한다는 정보가
들어가지 않습니다. π\*0.6 논문의 저자들도 시연으로 하는 학습은 잘해야 시연 데이터만큼만 잘할 수 있다고 적었습니다.

> **오해** 시연을 더 모으면 policy 가 나아집니다.
>
> **사실** 같은 사람들이 같은 습관으로 시연을 1000 개 더 모아도 가운데와 가장자리의 비율은 70 : 30 이고, 그대로 따라 한 policy 의 성공률도 81.5% 그대로입니다. 시연이 늘면 policy 가 시연을 더 정확히 따라 하게 될 뿐 시연 자체의 질은 그대로입니다.
> 속도도 같아서 사람이 10 초 걸린 작업은 policy 도 10 초쯤 걸립니다.

**확인 문제.** 시연 100 개 가운데 가운데 잡기가 40 개, 가장자리 잡기가 60 개라면 그대로 따라 한 policy 의 성공률은 얼마일까요? (성공률은 위와 같이
95% 와 50%)

<details><summary>답 보기</summary>

$0.4 \times 0.95 + 0.6 \times 0.5 = 0.38 + 0.3 = 0.68$ 이라 68% 입니다. 시연이 가장자리 쪽으로 치우친 만큼 policy 도 나빠집니다.

</details>

### 회복 동작이 없는 시연

[Behavior Cloning](../behavior-cloning/README.md) 에서 본 compounding error 도 그대로 남습니다. policy 가 조금 다르게 움직이면 시연에 없던
자세에 들어가는데, 그 자세에서 무엇을 할지 배운 적이 없어 다음 행동도 어긋나고 이 어긋남이 쌓여 실패합니다.

예를 들어 chunk 하나를 실행할 때마다 컵이 2% 의 확률로 집게 안에서 미끄러지고, policy 는 미끄러진 컵을 다시 잡는 법을 몰라 한 번
미끄러지면 끝까지 실패한다고 해 봅시다. 성공하려면 모든 chunk 에서 미끄러지지 않아야 하므로, 성공률은 미끄러지지 않을 확률 $1 - 0.02 = 0.98$ 을
chunk 수만큼 곱한 값입니다. 미끄러짐의 80% 를 되돌릴 수 있으면 미끄러진 경우 가운데 20% 만 실패로 끝나서, chunk 하나에서 실패할 확률은
$0.02 \times 0.2 = 0.004$ 로 줄고 무사히 지나갈 확률은 0.996 이 됩니다.

| episode 의 chunk 수 | 회복을 모를 때 | 미끄러짐의 80% 를 되돌릴 때 |
| --- | --- | --- |
| 10 | $0.98^{10} = 0.817$ | $0.996^{10} = 0.961$ |
| 20 | $0.98^{20} = 0.668$ | $0.996^{20} = 0.923$ |
| 40 | $0.98^{40} = 0.446$ | $0.996^{40} = 0.852$ |

![예로 든 chunk 20 개짜리 episode. 위 줄은 회복을 모르는 policy 로, chunk 7 에서 미끄러진 뒤 끝까지 실패하고 성공률은 0.98²⁰ ≈ 66.8% 다. 아래 줄은 미끄러짐의 80% 를 되돌리는 policy 로, chunk 마다 실패 확률이 0.4% 가 되어 성공률이 92.3% 다](figures/recovery-chain.svg)

시연하는 사람은 실수를 피하려 애쓰고 실수한 시연은 지우는 경우가 많아서, 회복 동작은 시연에 거의 담기지 않습니다. RaC(Recovery and Correction, 2025 년 9 월)의
저자들이 DROID(여러 기관이 모은 로봇 팔 시연 dataset)의 1% 표본을 살펴보니 회복 동작이 든 episode 는 3.68% 뿐이었습니다. RaC 는 사람이 개입해 회복 동작을
시연으로 모으는 방법으로, 개입 규칙은 [DAgger](../dagger/README.md) 의 개입 기반 수집 절에 있습니다. DAgger 는 policy 가 간
상태에서 사람에게 정답 action 을 물어 이 문제를 다뤘지만, RL fine-tuning 은 정답 대신 성공 여부만 주고 policy 가 직접 실수해 보며 배우게
합니다.

**확인 문제.** chunk 마다 실패할 확률이 10% 인 policy 가 chunk 2 개짜리 작업을 하면 성공률은 얼마일까요? 3 개짜리면 어떨까요?

<details><summary>답 보기</summary>

chunk 하나를 무사히 지나갈 확률이 $1 - 0.1 = 0.9$ 라서 2 개면 $0.9 \times 0.9 = 0.81$ 이고 3 개면 $0.81 \times 0.9 = 0.729$ 입니다.

</details>

## RL fine-tuning

### SFT 다음의 reward 학습

reinforcement learning(RL)은 정답 action 대신 점수로 배웁니다. 행동한 뒤 받는 점수가 reward 이고, policy 가 직접 행동해 모은 기록이
rollout 입니다. 시연으로 SFT 한 VLA 를 출발점으로 두고 RL 로 더 학습하는 것을 **RL fine-tuning** 이라고 합니다. VLA 로 작업을 여러 번
시도해 성공하면 reward 1 을, 실패하면 0 을 받고, reward 가 큰 행동을 더 자주 하도록 VLA 를 고칩니다.

![SFT 다음의 RL fine-tuning. 시연으로 SFT 한 VLA 가 출발점이고, 그 VLA 로 rollout 을 모아 성공하면 reward 1, 실패하면 0 을 받은 뒤, reward 로 VLA 를 고치고 다시 rollout 을 모으는 고리를 되풀이한다](figures/rl-loop.svg)

위 그림의 왼쪽은 [π0](../pi0/README.md) 까지 다룬 SFT 이고, 오른쪽 고리가 RL fine-tuning 입니다. VLA 가 행동하는 environment 는
컴퓨터 속 가상 환경일 수도 있고 실물 로봇일 수도 있습니다. 앞 절의 두 한계에 RL 이 하는 일은 아래와 같습니다.

| 한계 | SFT 에서 생기는 이유 | RL fine-tuning 이 하는 일 |
| --- | --- | --- |
| 시연의 질이 정하는 상한 | 실패하기 쉬운 시연도 정답으로 쓰임 | 더 자주 성공하는 가운데 잡기의 확률 상승 |
| 회복 동작이 없는 시연 | 미끄러진 장면이 시연에 없음 | 미끄러진 뒤 우연히 다시 잡아 성공한 행동의 확률 상승 |

RL 에는 정답 action 없이 성공 여부만 있으면 되어서 사람이 매 순간 정답을 말해 줄 필요는 없지만, VLA 가 직접 많이 시도해야 합니다.

### sparse reward 와 advantage

작업에 성공했을 때 episode 끝에만 1 을 주고 그 밖에는 모두 0 을 주는 reward 처럼 드문드문 받는 reward 를 **sparse reward** 라고 합니다.
sparse reward 로는 어떤 행동이 좋았는지 하나하나 알 수 없어서, policy 는 성공한 episode 와 실패한 episode 의 차이에서만 배웁니다.

[Policy Gradient](../policy-gradient/README.md) 에서 본 advantage 는 reward 에서 baseline(평균 reward)을 뺀 값으로, update 의 방향과
크기를 정합니다. 한 batch(한 번에 모아 학습에 쓰는 episode 묶음)의 평균 성공률을 baseline 으로 쓰면, episode 20 개 가운데 6 개가 성공한
batch 의 baseline 은 $6 \div 20 = 0.3$ 입니다. 그러면 성공한 episode 의 advantage 는 $1 - 0.3 = +0.7$ 이고 실패한 episode 의 advantage 는
$0 - 0.3 = -0.3$ 입니다.

![episode 20 개짜리 batch 네 개. 성공률 0% 면 advantage 가 모두 0 이라 배울 것이 없고, 5% 면 성공 1 개만 +0.95, 30% 면 성공 6 개가 +0.7, 실패 14 개가 −0.3, 95% 면 실패 1 개만 −0.95 다](figures/sparse-signal.svg)

성공률이 0% 면 모든 advantage 가 0 이라서 update 가 일어나지 않습니다. 5% 나 95% 처럼 한쪽으로 치우치면 단서가 episode 하나에 몰려 그
하나가 우연이었는지 구별하기 어려워서, 성공과 실패가 고루 섞인 batch 에서 더 많이 배웁니다. 2025 년 9 월 SimpleVLA-RL 의 저자들은 같은
시작 상황에서 모은 rollout 묶음이 모두 성공했거나 모두 실패하면 그 묶음을 버리고, 성공과 실패가 섞인 묶음만으로 batch 를 채웠습니다.

> **오해** RL 은 시연이 없어도 무엇이든 배웁니다.
>
> **사실** 아무렇게나 움직이는 policy 가 컵을 집어 상자에 넣을 확률은 0 에 가까워서, sparse reward 만으로는 배울 단서가 생기지 않습니다. 그래서 먼저 SFT 로 성공률을 0 보다 확실히 크게 만든 뒤에 RL 을 합니다.
> πRL(2025 년 10 월)의 저자들에 따르면 가상 환경의 로봇 팔 작업 benchmark 인 LIBERO 의 작업 40 개가 모두 0 보다 큰 성공률에서 출발하려면 SFT 에 시연이 최소 40 개 필요했습니다. 실제로 π0.5 는 40 개로 시작했고 π0 는 58 개 이상을 썼습니다.

**확인 문제.** episode 10 개 가운데 2 개가 성공했습니다. baseline 과 성공·실패 episode 의 advantage 는 각각 얼마일까요?

<details><summary>답 보기</summary>

baseline 은 $2 \div 10 = 0.2$ 이고, 성공의 advantage 는 $1 - 0.2 = +0.8$ 이고 실패의 advantage 는 $0 - 0.2 = -0.2$ 입니다.

</details>

<details><summary><b>심화: 끝에서 받은 reward 의 배분과 GAE</b></summary>

reward 는 episode 끝에 한 번 오지만 VLA 는 chunk 20 개를 출력했습니다. 성공에 어느 chunk 가 기여했는지 나눠 주는 문제를 credit assignment 라고
합니다. [PPO](../ppo/README.md) 에서 본 critic 은 각 state 에서 앞으로 받을 reward 의 합을 예측한 값 $V(s)$ 를 출력하고, 이 작업에서 $V(s)$ 는
"지금 상황에서 결국 성공할 확률의 예측" 입니다. 예측이 한 step 뒤에 얼마나 바뀌었는지를 재는 TD error 는 아래와 같습니다.

$$
\delta_t = r_{t+1} + \gamma\, V(s_{t+1}) - V(s_t)
$$

$\delta_t$ 는 chunk $t$ 의 TD error 이고, $r_{t+1}$ 은 chunk $t$ 를 실행한 직후 받은 reward 이며, $V(s_t)$ 는 chunk $t$ 를 고르기 직전
상황의 예측입니다. 늦게 받는 reward 를 깎는 discount factor $\gamma$ 는 1 로 두고, episode 가 끝난 뒤의 예측은 0 입니다. 계산을 줄이려고 chunk 4 개짜리
성공 episode 에서, 예로 든 critic 의 예측을 넣으면 아래와 같습니다.

| chunk $t$ | 하는 일 | $V(s_t)$ | $r_{t+1}$ | $V(s_{t+1})$ | $\delta_t$ |
| --- | --- | --- | --- | --- | --- |
| 0 | 컵으로 다가감 | 0.3 | 0 | 0.3 | $0 + 0.3 - 0.3 = 0$ |
| 1 | 컵을 잡음 | 0.3 | 0 | 0.8 | $0 + 0.8 - 0.3 = 0.5$ |
| 2 | 들어 옮김 | 0.8 | 0 | 0.9 | $0 + 0.9 - 0.8 = 0.1$ |
| 3 | 상자에 놓음 | 0.9 | 1 | 0 (끝남) | $1 + 0 - 0.9 = 0.1$ |

컵을 잡는 순간 예측이 0.3 에서 0.8 로 뛰었으므로, reward 는 마지막에 받았지만 가장 큰 TD error 0.5 는 컵을 잡은 chunk 1 이 받습니다.
GAE(Generalized Advantage Estimation)는 이 TD error 들을 뒤에서부터 $\hat A_t = \delta_t + \gamma\lambda\,\hat A_{t+1}$ 로 섞습니다.
$\lambda$ 는 뒤쪽 chunk 의 값을 얼마나 반영할지 정하는 수로, 0 이면 자기 chunk 의 TD error 만 쓰고 1 이면 끝까지 모두 반영합니다.
여기서는 $\gamma = 1$ 이고 $\lambda = 0.5$ 라서 $\gamma\lambda = 0.5$ 이고, 마지막 chunk 뒤의 $\hat A_4$ 는 0 입니다. 계산은 아래와 같습니다.

| 순서 | chunk $t$ | $\delta_t$ | $0.5 \times \hat A_{t+1}$ | $\hat A_t$ |
| --- | --- | --- | --- | --- |
| 1 | 3 | 0.1 | $0.5 \times 0 = 0$ | 0.1 |
| 2 | 2 | 0.1 | $0.5 \times 0.1 = 0.05$ | 0.15 |
| 3 | 1 | 0.5 | $0.5 \times 0.15 = 0.075$ | 0.575 |
| 4 | 0 | 0 | $0.5 \times 0.575 = 0.2875$ | 0.2875 |

![chunk 4 개짜리 성공 episode. 예로 든 critic 의 예측은 0.3, 0.3, 0.8, 0.9 이고 reward 는 마지막에 1 만 받는다. TD error 는 0, 0.5, 0.1, 0.1 이라 컵을 잡은 chunk 1 이 가장 큰 몫을 받고, γλ = 0.5 의 GAE 는 0.2875, 0.575, 0.15, 0.1 이다](figures/credit-gae.svg)

$\lambda = 0$ 이면 TD error 그대로 $(0,\ 0.5,\ 0.1,\ 0.1)$ 이고, $\lambda = 1$ 이면 끝까지 받은 reward 에서 예측을 뺀 $1 - V(s_t)$ 인
$(0.7,\ 0.7,\ 0.2,\ 0.1)$ 입니다. 이 값에는 어느 chunk 가 성공에 기여했는지에 대한 critic 의 판단이 들어 있지 않아서, 컵을 잡은 chunk 1 과 다가가기만 한 chunk 0 이 모두 0.7 로 같습니다.

critic 은 처음에 엉터리 예측을 출력하기 때문에, RL 을 시작하기 전에 critic 만 먼저 학습시키기도 합니다. OpenVLA 를 PPO 로 fine-tuning 한
VLA-RL(2025 년 5 월)의 저자들은 이것을 critic warmup 이라고 불렀고, LIBERO-Spatial 에서 warmup 을 5 step 한 전체 방법의 성공률은 90.2% 였으며 하지
않으면 80.0% 였습니다.

</details>

## reward 의 출처

성공하면 1 이라는 reward 도 누군가 성공을 판정해야 줄 수 있습니다.

| 출처 | 예 | 한계 |
| --- | --- | --- |
| simulator 의 판정 프로그램 | LIBERO·ManiSkill(로봇 팔 simulator)의 성공 조건(SimpleVLA-RL, RL4VLA) | 실물 로봇에는 없음 |
| reward classifier | HIL-SERL: 카메라 이미지로 성공 여부를 맞히는 작은 모델 | 판정이 틀리면 틀린 쪽으로 학습 |
| 사람의 판정 | π\*0.6: episode 마다 사람이 성공 여부를 표시 | 사람의 작업량 |
| process reward model | VLA-RL: 작업의 중간 진행을 점수로 매기는 모델 | 학습한 모델이라 점수 오류 가능 |

2024 년 10 월 HIL-SERL 의 저자들은 작업마다 로봇을 조종해 성공 장면 200 개와 실패 장면 1000 개를 모아(5 분쯤 걸립니다) reward classifier
를 학습했고, 정확도는 대개 95% 를 넘었습니다. 그래도 컵을 상자 가장자리에
걸쳐 놓은 장면을 classifier 가 성공으로 잘못 판정하면 그 행동도 reward 1 을 받아 확률이 올라갑니다.

π\*0.6 의 reward 는 성공 여부 표시 하나로 만들되 빨리 끝낼수록 좋게 설계했습니다. step 마다 −1 을 주고, 마지막 step 에는 성공했으면 0 을 주고
실패했으면 큰 음수 $-C$ 를 줍니다. 저자들은 $C$ 를 실패한 episode 의 value 가 낮아지도록 정하는 큰 상수라고 적었습니다.

그러면 critic 은 성공까지 남은 step 수에 − 를 붙인 값을 예측합니다. 이 강의의 예에서는 step 하나를 chunk 하나로 세어서, 성공까지 20 chunk 남은
상태의 value 는 −20 이고 5 chunk 남은 상태의 value 는 −5 입니다. 저자들은 학습할 때 이 값을 작업마다 최대 길이로 나눠 −1 ~ 0 사이로 맞춥니다.

20 chunk 짜리 작업에서 $C$ 를 100 으로 두면 실패로 끝나는 상태의 value 는 −100 쯤으로
어떤 성공보다 낮습니다. 성공률이 이미 높은 작업에서도 더 빨리 끝내는 행동이 더 큰 reward 를 받습니다.

중간 단계에도 점수를 주면 단서가 늘어납니다. RL4VLA 는 맞는 물체를 잡아 쥐고 있으면 reward 0.1 을 주고 제자리에 놓으면 1.0 을 주었습니다.
VLA-RL(2025 년 5 월)은 process reward model 을 더해 LIBERO 가운데 물건의 위치 관계를 다루는 작업 10 개(LIBERO-Spatial)의 성공률을 85.8% 에서
90.2% 로 올렸습니다. 85.8% 는 process reward model 을 뺀 값이고 90.2% 는 전체 방법의 값입니다. 그러나 중간 점수를 잘못 정하면 엉뚱한 행동이 강해집니다. 위 연구와 다른 가상의 설계로, 컵을 쥐고 있는 chunk 마다 0.1 을
주고 놓으면 1 을 준다고 해 봅시다.

| 행동 | 쥐고 있는 chunk | 쥐고 있는 동안의 reward | 놓기 reward | 합 |
| --- | --- | --- | --- | --- |
| chunk 1 에서 잡고 chunk 3 에 놓음 | 3 개 (1·2·3) | $3 \times 0.1 = 0.3$ | 1 | 1.3 |
| chunk 1 에서 잡고 끝까지 쥐고 있음 | 19 개 (1 ~ 19) | $19 \times 0.1 = 1.9$ | 0 | 1.9 |

컵을 놓지 않고 쥐고만 있는 policy 가 더 큰 reward 를 받으므로 RL 은 이 행동의 확률을 올립니다. 이렇게 policy 가 reward 를 설계한 사람의
의도와 달리 reward 숫자만 키우는 행동을 찾아내는 것을 **reward hacking** 이라고 합니다. 그래서 중간 점수는 작게 주거나 한 번만 주고, 최종 성공의 reward 가 늘 가장
크게 남도록 설계합니다.

**확인 문제.** 같은 가상 설계에서 쥐고 있는 chunk 마다 0.02 를 준다면 두 행동의 reward 합은 각각 얼마이고, RL 은 어느 쪽을 키울까요?

<details><summary>답 보기</summary>

놓는 행동은 $3 \times 0.02 + 1 = 1.06$, 쥐고만 있는 행동은 $19 \times 0.02 = 0.38$ 이라 RL 은 놓는 행동을 키웁니다.

</details>

## token VLA 의 ratio

[PPO](../ppo/README.md) 는 데이터를 모을 때의 옛 policy 와 지금 고치는 새 policy 가 같은 action 을 고를 확률의 비인 probability ratio
로 update 크기를 제한했습니다.

$$
r_t(\theta) = \frac{\pi_\theta(a_t \mid s_t)}{\pi_{\theta_\text{old}}(a_t \mid s_t)}
$$

$\pi_\theta(a_t \mid s_t)$ 는 parameter 가 $\theta$ 인 policy 가 state $s_t$ 에서 action $a_t$ 를 고를 확률이고, $\theta_\text{old}$ 는
데이터를 모을 때의 parameter 입니다. 이 식을 쓰려면 policy 가 실제로 고른 action 의 확률을 계산할 수 있어야 합니다.

[RT-2 → OpenVLA](../vla-tokens/README.md) 에서 본 OpenVLA 는 action 의 숫자마다 값의 범위를 구간 256 개로 나누고, 숫자마다 구간에 짝지은
token 을 하나씩 고릅니다. 모델은 softmax 로 token 마다 확률을 계산하고, rollout 을 모을 때는 가장 확률이 큰 token 만 고르지 않고 이 확률대로
뽑아서 가끔 다른 action 도 해 봅니다.

뒤 자리의 token 은 앞 자리의 token 을 본 다음에 고르므로, action 의 확률은 자리마다 고른 token 의
확률을 차례로 곱한 값입니다. 계산을 줄이려고 관절 세 개짜리 팔이 관절마다 token 하나를 출력한다고 하고, rollout 을 모은 뒤 VLA 를 몇 번
고쳤더니 관절 1 token 의 확률만 0.5 에서 0.6 으로 바뀌었다고 해 봅시다. 관절 2, 3 token 의 확률이 0.8 과 0.25 로 그대로라면 action 의 확률은
$0.5 \times 0.8 \times 0.25 = 0.1$ 에서 $0.6 \times 0.8 \times 0.25 = 0.12$ 로 바뀌어 ratio 가 1.2 이고, 이 값은 자리별 ratio 의 곱
$1.2 \times 1 \times 1$ 과 같습니다.

![action token 세 자리의 확률. 예로 든 옛 policy 는 0.5, 0.8, 0.25 를 주어 곱이 0.1 이고, 새 policy 는 0.6, 0.8, 0.25 를 주어 곱이 0.12 다. 자리마다 ratio 는 1.2, 1, 1 이고 action 전체의 ratio 는 그 곱인 1.2 다](figures/token-ratio.svg)

token 이 많아지면 확률의 곱이 아주 작아지므로 실제로는 확률에 $\ln$ 을 씌운 log-probability 를 더해 계산합니다. ratio 를 바로 구할 수
있으니 PPO 의 clip 도 그대로 쓸 수 있는데, clip 은 ratio 가 0.8 ~ 1.2($\epsilon = 0.2$ 일 때) 밖으로 나가는 쪽으로는 더 고치지 않아서 운
좋은 성공 하나 때문에 VLA 가 한 번에 크게 바뀌지 않습니다.

언어 모델 학습에 쓰던 GRPO 도 token VLA 에 그대로 쓸 수 있습니다. GRPO 는 critic 없이, 같은 시작 상황에서 모은 episode 묶음(group)의 평균
reward 를 baseline 으로 씁니다. 8 번 시도해 3 번 성공했다면 평균이 $3 \div 8 = 0.375$ 라서, 성공한 episode 의 advantage 는 $+0.625$ 이고
실패한 episode 의 advantage 는 $-0.375$ 입니다. 논문은 이 값을 group 의 표준편차로 한 번 더 나누는데, 여기서는 그 단계를 생략했습니다.

- VLA-RL(2025 년 5 월): OpenVLA-7B 를 PPO 로 fine-tuning 해 LIBERO 작업 40 개의 평균 성공률을 76.5% 에서 81.0% 로 올렸습니다
- RL4VLA(2025 년 5 월): ManiSkill(로봇 팔 simulator)의 물건 옮기기에서 OpenVLA-7B 를 PPO·GRPO·DPO(Direct Preference Optimization, 좋은 궤적과 나쁜 궤적을
  짝지어 좋은 쪽의 확률을 높이는 방법)로 학습해 비교했더니 PPO 가 가장 나았습니다. SFT 와 비교하면
  처음 보는 물체에서는 성공률이 0.453 에서 0.714 로 올랐고, 로봇이 처음 놓인 자세를 바꾼 경우에는 0.339 에서 0.797 로 올랐습니다
- SimpleVLA-RL(2025 년 9 월): OpenVLA-OFT([RT-2 → OpenVLA](../vla-tokens/README.md) 에서 본, OpenVLA 를 빠르게 개선한 모델. 원래는 연속값을 출력하지만 이 논문은 action 을 token 으로 출력하도록 고쳐 썼습니다)를 0 또는 1 의 reward 와 GRPO 로 학습했습니다. 작업마다 시연을 1 개씩만 써서 SFT 한 모델로
  시작해, 여러 단계가 이어지는 LIBERO-Long 의 성공률을 17.3% 에서 91.7% 로 올렸습니다

VLA-RL 은 요소를 하나씩 바꿔 LIBERO-Spatial 성공률을 다시 쟀습니다. temperature 는 rollout 을 뽑을 때 token 확률을 얼마나 고르게 펼칠지 정하는 값입니다.

| 전체 방법의 값 | 바꾼 조건 | 그때 값 |
| --- | --- | --- |
| 90.2% | process reward model 제거 | 85.8% |
| 90.2% | critic warmup 5 step → 0 step | 80.0% |
| 90.2% | temperature 1.5 → 1.0 | 85.8% |

SimpleVLA-RL 의 저자들은 RL 뒤에 시연에 없던 행동이 나왔다고도 보고했습니다. 캔을 정해진 냄비 옆으로 옮기는 작업의 시연은 모두 "잡고, 옮기고,
놓는" 순서였는데, RL 뒤의 policy 는 캔을 잡지 않고 밀어서 목표 자리에 넣었습니다. 저자들은 이것을 밀기(push)와 지름길(shortcut)을 합쳐
pushcut 이라고 불렀습니다. 시연을 따라 하기만 하는 SFT 로는 이런 행동이 나올 수 없습니다.

**확인 문제.** token 세 자리의 ratio 가 1.1, 1.0, 0.9 이면 action ratio 는 얼마일까요? clip 범위가 0.8 ~ 1.2 라면 잘릴까요?

<details><summary>답 보기</summary>

action ratio 는 자리별 ratio 의 곱이라 $1.1 \times 1.0 \times 0.9 = 0.99$ 입니다. 0.8 과 1.2 사이라 잘리지 않습니다.

</details>

<details><summary><b>심화: token VLA 의 clipped surrogate 계산</b></summary>

PPO 는 sample 마다 $\min\big(r\hat A,\ \operatorname{clip}(r, 1-\epsilon, 1+\epsilon)\,\hat A\big)$ 를 계산합니다. $\epsilon$ 은 보통 0.2 라서
clip 은 $r$ 을 0.8 과 1.2 사이로 자른 값입니다. sparse reward 에서 성공 episode 의 advantage 를 $+0.7$ 로 두고 실패 episode 를 $-0.3$ 으로
두어 세 경우를 계산하면 아래와 같습니다.

| 경우 | 자리별 ratio | action ratio $r$ | $\hat A$ | $r\hat A$ | $\operatorname{clip}(r)\hat A$ | 고른 값 | gradient |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 성공 | 1.2, 1, 1 | 1.2 | $+0.7$ | 0.84 | $1.2 \times 0.7 = 0.84$ | 0.84 | 0 이 아님 |
| 성공 | 1.2, 1.05, 1.2 | 1.512 | $+0.7$ | 1.0584 | $1.2 \times 0.7 = 0.84$ | 0.84 | 0 |
| 실패 | 0.7, 1, 1 | 0.7 | $-0.3$ | $-0.21$ | $0.8 \times (-0.3) = -0.24$ | $-0.24$ | 0 |

gradient 열은 고른 값이 $r$ 에 따라 변하면 0 이 아니고, 잘려서 상수가 된 값을 고르면 0 입니다. 둘째 줄은 성공한 action 의 확률을 이미 1.2 배 넘게 올렸으므로 더 올리지 않고, 셋째 줄은 실패한 action 의 확률을 이미 0.8 배 아래로
내렸으므로 더 내리지 않습니다. SimpleVLA-RL 은 위쪽 경계만 1.28 로 넓혀 확률이 낮던 token 이 더 크게 오를 수 있게 했습니다.

rollout 을 뽑는 softmax 의 temperature 는 token 마다 계산한 점수(logit)를 나눈 뒤 softmax 를 하는 수라서, 1 보다 크면 확률이 고르게 퍼져 낮은 확률의 token 도
더 자주 뽑힙니다. SimpleVLA-RL 은 temperature 를 1.0 에서 1.6 으로 올려 더 다양한 action 을 시도하게 했습니다. VLA-RL 에서 temperature 를 1.5 에서 1.0 으로
낮추면 LIBERO-Spatial 의 성공률이 전체 방법의 90.2% 에서 85.8% 로 떨어졌습니다.

log-probability 로 같은 ratio 를 구하면, 옛 확률은 $\ln 0.5 + \ln 0.8 + \ln 0.25 = -0.693 - 0.223 - 1.386 = -2.303$, 새 확률은
$\ln 0.6 + \ln 0.8 + \ln 0.25 = -0.511 - 0.223 - 1.386 = -2.120$ 이고 $e^{-2.120 - (-2.303)} = e^{0.183} \approx 1.2$ 입니다.

</details>

## flow matching VLA 의 확률

### 같은 noise 에서 같은 chunk

[π0](../pi0/README.md) 는 action 을 token 으로 고르지 않고, [Flow Matching](../flow-matching/README.md) 에서 본 것처럼 평균 0, 표준편차 1
인 Gaussian 에서 뽑은 무작위 숫자 noise $\epsilon$ 에서 출발해 network 가 출력한 속도를 따라 Euler step 을 10 번 거쳐 action chunk 를 만듭니다.
이 계산에서 무작위로 정하는 것은 처음의 noise 하나뿐이라서, 같은 관측에 같은 noise 를 넣으면 늘 같은 chunk 가 나옵니다.

연속된 값에서는 정확히 한 값이 나올 확률이 0 이라서, PPO 에서 연속 action 을 다룰 때처럼 종 모양 곡선의 높이인 확률 밀도를 씁니다. action 의
확률 밀도는 그 action 을 만든 noise 의 높이를, noise 에서 action 으로 가며 공간이 늘어난 배수로 나눈 값입니다. 관절 7 개짜리 팔의 action
50 개를 묶은 chunk 는 숫자 $50 \times 7 = 350$ 개라서, 이 배수를 알려면 출력 350 개 각각이 입력 350 개 각각에 따라 얼마나 변하는지를
나타내는 변화 비율 $350 \times 350 = 122{,}500$ 개가 필요합니다. 속도를 출력하는 network 는 자리마다 다른 값을 출력하므로 이 계산을 Euler step 10 번마다
따로 해야 합니다.

πRL 저자들은 flow matching VLA 의 action log-likelihood 를 다루기 어렵다(intractable)고 적었고, π\*0.6 저자들도 같은 이유로 policy
gradient 방식의 학습이 어렵다고 적었습니다.

<details><summary><b>심화: 1 차원 flow 의 확률 밀도</b></summary>

1 차원으로 줄여 Euler step 한 번이 $a = 2\epsilon + 1$ 이 되는 예를 봅시다. noise 가 0 과 0.5 사이에 떨어질 확률 0.1915 는 그대로 action 이
1 과 2 사이에 떨어질 확률이 되는데, 폭 0.5 에 담겼던 확률이 폭 1 에 퍼졌으므로 높이는 절반이 됩니다. 그래서 action 1 의 높이는 noise 0 의
높이 0.3989 를 2 로 나눈 약 0.1995 입니다.

![Euler step 한 번이 a = 2ε + 1 이 되는 1 차원 예. noise 가 0 과 0.5 사이에 떨어질 확률 0.1915 가 action 에서는 폭이 두 배인 1 과 2 사이에 퍼져서, 곡선의 높이가 ε = 0 의 0.3989 에서 a = 1 의 0.1995 로 절반이 된다](figures/flow-density.svg)

$$
p(a) = \frac{p(\epsilon)}{\text{공간이 늘어난 배수}}
$$

$p(a)$ 는 action $a$ 의 높이이고 $p(\epsilon)$ 은 그 action 을 만든 noise 의 높이입니다. 1 차원 직선에서는 배수가 기울기 2 하나라서 쉽습니다. 숫자가
여럿이면 배수는 출력과 입력의 변화 비율을 모두 모은 표인 Jacobian 의 determinant 입니다. determinant 는 그 표가 공간의 부피(1 차원이면 길이)를 몇 배로 바꾸는지 나타내는 수라서, 1 차원에서는 기울기 2 가 곧 determinant 입니다.

</details>

> **오해** flow matching 의 loss 가 작으면 그 action 의 확률이 큽니다.
>
> **사실** flow matching loss 는 network 가 출력한 속도와 정답 속도의 차이를 제곱한 값이라 action 의 확률 밀도와는 다른 값입니다. 둘 사이에 관계가 있어서 Flow Matching Policy Gradients(FPO,
> 2025 년 7 월)는 같은 action 에서 잰 옛 모델과 새 모델의 loss 차이로 ratio 를 어림해 PPO 의 clip 을 썼지만, 이 값도 확률 자체가 아니라 어림값입니다.

**확인 문제.** action 하나가 숫자 7 개이고 chunk 에 action 이 25 개 들어 있다면, chunk 의 확률 밀도를 구하는 데 필요한 변화 비율은 몇 개일까요?

<details><summary>답 보기</summary>

chunk 의 숫자는 $25 \times 7 = 175$ 개이고, 출력 175 개 각각이 입력 175 개 각각에 따라 변하는 비율이 필요하므로 $175 \times 175 = 30{,}625$
개입니다. Euler step 마다 이만큼을 다시 구해야 합니다.

</details>

### 확률 문제를 피하는 네 방법

flow matching VLA 를 RL 로 고치는 연구들은 이 문제를 네 가지 방법으로 피합니다.

![VLA 를 RL 로 고치는 방법의 분류. token VLA 는 행동의 확률이 바로 나와 PPO·GRPO 를 그대로 쓴다. flow matching VLA 는 행동 하나의 확률을 바로 구하지 못해서, ① step 마다 noise 를 넣어 확률을 만들거나(DPPO·ReinFlow·πRL), ② 성공한 rollout 만 다시 배우거나(filtered BC), ③ VLA 는 두고 넣는 noise 를 고르거나(DSRL), ④ advantage 를 입력 조건으로 넣는다(π*0.6 의 RECAP)](figures/method-map.svg)

① step 마다 noise 를 넣는 방법은 Euler step 의 결과를 그대로 다음 값으로 쓰지 않고, 그 값을 평균으로 하는 종 모양 곡선에서 다음 값을
뽑습니다. 그러면 step 마다 뽑힌 값의 확률 밀도를 계산할 수 있어서, 경로 전체의 확률 밀도는 각 step 높이의 곱이 되고 ratio 도 각 step ratio 의 곱으로
구합니다. 다만 마지막 action 에도 noise 가 들어가서 같은 관측에서도 실행할 action 이 매번 조금씩 달라지는데, 정밀하게 끼워 맞추는 작업에서는 이 흔들림이 성공을 해칠 수 있습니다.
또 로봇의 결정 하나에 denoising step 이 여러 번 들어가서 계산할 양과 저장할 값이 늘어납니다.

- DPPO(2024 년 9 월): VLA 가 아닌 작은 [Diffusion Policy](../diffusion-policy/README.md) 에 PPO 를 적용했습니다. 가상 환경에서 학습한 가구
  다리 조립 policy 를 실물 로봇에 그대로 옮겨 20 번 가운데 16 번 성공했는데, 비교한 Gaussian policy 는 가상 환경에서 88% 였지만 실물에서는
  한 번도 성공하지 못했습니다. 다만 학습 범위를 제한한 Gaussian 변형은 실물에서 20 번 가운데 10 번 성공했습니다
- ReinFlow(2025 년 5 월): flow matching policy 의 경로에 학습하는 noise 를 넣어 정확한 likelihood 를 얻고 PPO 로 학습했습니다
- πRL(2025 년 10 월): 같은 방법을 π0 와 π0.5 에 적용했습니다. 시연을 조금만 써서 SFT 한 π0 의 LIBERO 평균 성공률이 57.6% 에서 97.6% 로
  올랐고, π0.5 는 77.1% 에서 98.3% 로 올랐습니다

<details><summary><b>심화: noise 를 넣은 Euler 2 step 의 ratio</b></summary>

표준편차 $\sigma = 0.1$ 인 종 모양 곡선에서 평균으로부터 $d$ 만큼 떨어진 점의 높이는 $\frac{1}{0.1\sqrt{2\pi}}\, e^{-d^2 / (2 \times 0.1^2)} = 3.9894 \times e^{-d^2/0.02}$
입니다. $d$ 가 0, 0.05, 0.1 이면 높이는 3.9894, 3.5207, 2.4197 입니다.

숫자 하나짜리 action 을 Euler step 2 번(step 길이 0.5)으로 만들고, 출발 noise 는 $a^0 = -0.5$ 입니다. step 1 에서 옛 policy 의 속도는
2.5 이고 새 policy 는 2.6 이며, step 2 에서는 둘 다 2.3 이라고 해 봅시다.

| step | 옛 policy 의 평균 | 새 policy 의 평균 | 뽑힌 점 | 옛 높이 | 새 높이 | step ratio |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | $-0.5 + 0.5 \times 2.5 = 0.75$ | $-0.5 + 0.5 \times 2.6 = 0.8$ | 0.85 | 2.4197 ($d = 0.1$) | 3.5207 ($d = 0.05$) | 1.455 |
| 2 | $0.85 + 0.5 \times 2.3 = 2.0$ | $0.85 + 0.5 \times 2.3 = 2.0$ | 1.95 | 3.5207 ($d = 0.05$) | 3.5207 ($d = 0.05$) | 1 |

![noise 를 넣은 Euler 2 step. noise −0.5 에서 출발해 step 1 의 평균은 옛 policy 0.75, 새 policy 0.8 이고 실제로 뽑힌 점은 0.85 다. σ = 0.1 인 종 모양 곡선에서 그 점의 높이는 옛 2.4197, 새 3.5207 이라 step 1 의 ratio 는 1.455 다. step 2 는 두 policy 의 평균이 모두 2.0 이고 뽑힌 점 1.95 의 높이가 같아 ratio 1 이다. 경로 전체의 ratio 는 1.455 다](figures/noisy-path.svg)

경로 전체의 ratio 는 $1.455 \times 1 = 1.455$ 입니다. 이 episode 의 advantage 가 양수라면 clip 은 ratio 를 위쪽 $1 + \epsilon = 1.2$ 에서 자르므로($\epsilon = 0.2$) 잘린 값은 1.2 이고, 앞의 token 표와 같은 규칙입니다(advantage 가 음수면 아래쪽 0.8 에서 잘립니다). log 로 계산하면 옛 경로는
$\ln 2.4197 + \ln 3.5207 = 0.8836 + 1.2586 = 2.1423$, 새 경로는 $1.2586 + 1.2586 = 2.5173$ 이고 $e^{2.5173 - 2.1423} = e^{0.375} \approx 1.455$
로 같습니다. 일반 식은 아래와 같습니다.

$$
\ln \pi_\theta(a^{0:K} \mid o) = \sum_{k=0}^{K-1} \ln \mathcal N\big(a^{k+1};\ a^k + \Delta\tau\, v_\theta(a^k, \tau_k, o),\ \sigma_k^2\big)
$$

- $a^k$ 는 $k$ 번째 step 의 값인데, $a^0$ 은 출발 noise(앞 절의 $\epsilon$)이고 $a^K$ 는 마지막 action 입니다. 위 예에서는 $K = 2$, $a^0 = -0.5$, $a^1 = 0.85$,
  $a^2 = 1.95$ 입니다
- $o$ 는 사진·지시문·관절 각도를 합친 관측이고, $\tau_k$ 는 $k$ 번째 step 의 flow 시각입니다. $\Delta\tau$ 는 step 길이로, 위 예에서는 0.5 입니다
- $\mathcal N(x;\ \mu,\ \sigma^2)$ 은 평균 $\mu$, 표준편차 $\sigma$ 인 종 모양 곡선의 $x$ 에서의 높이이고, 평균 자리에 "Euler step 으로
  갔을 자리" 가 들어갑니다
- 합이 $k = 0$ 부터 $K - 1$ 까지라서 출발 noise $a^0$ 자체의 높이는 식에 들어 있지 않습니다. 옛 policy 와 새 policy 가 같은 Gaussian 에서 출발 noise 를 뽑으므로 ratio 의 위아래에서 같은 높이가 지워집니다
πRL 은 noise 의 크기를 작은 network 가 출력하게 학습하는 Flow-Noise 와, Euler 적분을 noise 가 섞인 적분으로 바꾸는 Flow-SDE 두 방식을 썼습니다.

</details>

② **filtered BC** 는 지금 policy 로 rollout 을 모은 뒤 성공한 episode 만 골라 그 action 을 정답 삼아 다시 SFT 합니다. 이름은 성공한 episode 만 걸러(filter)
behavior cloning(BC)을 한다는 뜻이고, loss 는 flow matching loss 를 그대로 씁니다. 컵 예에서 한 번 거르면 가운데 잡기의 비율이 0.7
에서 0.816 으로 오르고 성공률은 81.5% 에서 86.7% 로 오릅니다. 다만 실패한 episode 를 버리므로 가장자리를 잡으면 실패한다는 정보도 함께
버리고, 성공이 하나도 없으면 학습할 데이터도 없습니다.

2024 년 12 월 RLDG 의 저자들은 작업 하나만 잘하는 작은 policy 를 실물에서 RL 로 먼저 학습했습니다. 그 policy 가 모은 기록으로 OpenVLA 와 Octo 를 SFT 했더니
사람의 시연으로 학습할 때보다 성공률이 최대 40% 높았다고 논문 초록에 적었습니다.

<details><summary><b>심화: filtered BC 를 되풀이할 때의 변화</b></summary>

가운데 0.7, 가장자리 0.3 의 policy 로 rollout 100 개를 모으면 평균적으로 가운데 잡기 $70 \times 0.95 = 66.5$ 개와 가장자리 잡기
$30 \times 0.5 = 15$ 개가 성공합니다. 성공 81.5 개로 다시 학습하면 가운데 비율이 $66.5 \div 81.5 \approx 0.816$ 이 되어, 성공률이
$0.816 \times 0.95 + 0.184 \times 0.5 \approx 0.867$ 로 오릅니다. 이 계산을 round 마다 되풀이하면 아래와 같습니다.

| round | 가운데 비율 | 성공률 | 성공한 가운데 잡기 | 성공한 가장자리 잡기 | 다음 가운데 비율 |
| --- | --- | --- | --- | --- | --- |
| 0 (SFT) | 0.700 | 81.5% | 66.5 | 15.0 | $66.5 \div 81.5 = 0.816$ |
| 1 | 0.816 | 86.7% | 77.5 | 9.2 | $77.5 \div 86.7 = 0.894$ |
| 2 | 0.894 | 90.2% | 84.9 | 5.3 | 0.941 |
| 3 | 0.941 | 92.4% | 89.4 | 2.9 | 0.968 |
| 4 | 0.968 | 93.6% | 92.0 | 1.6 | 0.983 |
| 5 | 0.983 | 94.2% | | | |

![filtered BC 를 되풀이할 때의 변화. 가운데를 잡는 비율은 0.7, 0.816, 0.894, 0.941, 0.968, 0.983 으로 오르고, 성공률은 81.5%, 86.7%, 90.2%, 92.4%, 93.6%, 94.2% 로 95% 에 다가간다](figures/filtered-bc.svg)

성공률은 round 마다 오르지만 오르는 폭이 5.2, 3.5, 2.2, 1.2, 0.6%p 로 줄어 95% 에 천천히 다가갑니다. 좋은 행동의 비율이 오를수록 걸러
내는 차이가 작아지기 때문입니다.

</details>

③ π0 의 무작위성은 전부 출발 noise 에 있으므로, VLA 는 그대로 두고 noise 를 고르는 작은 policy(**noise policy**)만 RL 로 학습할 수도 있습니다.
DSRL(Diffusion Steering via Reinforcement Learning, 2025 년 6 월)이 이 방법을 씁니다. noise policy 는 noise 의 평균을 출력하는 Gaussian policy 라서
확률 밀도가 곡선의 높이로 바로 나오고, VLA 의 확률은 필요 없습니다. DSRL 의 저자들은 noise policy 를 지난 데이터를 다시 쓰는
SAC([DQN → SAC](../off-policy/README.md))로 학습해, LIBERO 작업 하나에서 약 1 만 step 의 시도만으로 π0 의 성공률을 약 20% 에서 약 100% 로
올렸습니다. Franka 팔에서 실행한 π0 로 토스터를 켜는 작업에서는 episode 80 개(약 11,000 step)를 시도한 뒤 20 번 가운데 5 번이던 성공이 18 번으로
늘었고, 저자들은 이것을 자신들이 아는 한 실물에서 π0 를 RL 로 fine-tuning 한 첫 사례라고 적었습니다. 다만 VLA 가 원래
만들 수 있는 행동 안에서만 고르므로 시연에 아예 없던 동작은 어떤 noise 로도 나오지 않습니다.

<details><summary><b>심화: noise policy 로 바뀌는 성공률</b></summary>

예를 들어 noise 가 0 보다 크면 오른쪽 길(성공률 90%)로 가고 작으면 왼쪽 길(성공률 60%)로 가는 VLA 가 있다고 해 봅시다.

| noise 를 뽑는 곡선 | noise 가 0 보다 클 확률 | 성공률 |
| --- | --- | --- |
| 기본: 평균 0, 표준편차 1 | 0.5 | $0.5 \times 0.9 + 0.5 \times 0.6 = 0.75$ |
| noise policy: 평균 1, 표준편차 1 | 0.8413 | $0.8413 \times 0.9 + 0.1587 \times 0.6 \approx 0.852$ |

![VLA 를 고정하고 출발 noise 만 고르는 방법. 예로 든 VLA 는 noise 가 0 보다 크면 오른쪽 길(+2, 성공률 90%), 작으면 왼쪽 길(−2, 성공률 60%)로 간다. 표준 Gaussian noise 는 반반이라 성공률 75% 이고, 평균 1 인 noise policy 는 0 보다 큰 noise 를 84.1% 의 확률로 골라 성공률이 85.2% 가 된다](figures/noise-steering.svg)

평균이 1 인 곡선은 넓이의 84.13% 가 0 보다 오른쪽에 있어서, noise policy 가 평균을 0 에서 1 로 옮기면 성공률이 75% 에서 85.2% 로 오릅니다.
평균을 더 크게 옮기면 VLA 가 학습 때 거의 본 적 없는 noise 가 들어갑니다. 표준 Gaussian 에서 3 근처의 높이는 0.0044 로 0 근처 0.3989 의
100 분의 1 남짓입니다.

</details>

④ π\*0.6 의 RECAP 은 경험과 사람의 수정을 데이터로 삼아, advantage 를 입력 조건으로 넣어 policy 를 학습하는 방법입니다. 절차는 아래와 같습니다.

1. VLA 로 작업을 시도하고 episode 마다 성공 여부를 표시합니다. 사람이 넘겨받아 고친 구간도 함께 모읍니다
2. critic 을 학습합니다. critic 은 앞에서 본 reward 로 성공까지 남은 step 수에 − 를 붙인 value 를 예측합니다
3. critic 의 value 차이로 action 마다 advantage 를 구합니다. 논문은 그 action 부터 $N = 50$ step 동안 받은 reward 의 합에 $N$ step 뒤 상태의 value 를 더하고 지금 상태의 value 를 뺍니다. 심화에서 본 TD error 를 $N$ step 으로 늘린 꼴입니다
4. advantage 가 기준보다 크면 "Advantage: positive" 라는 글을 모델 입력에 붙이고 아니면 "Advantage: negative" 를 붙여, 실패까지 포함한 모든 데이터를 SFT 처럼 학습합니다
5. 실행할 때는 늘 positive 를 넣습니다

기준은 작업마다 따로 정합니다. 논문은 fine-tuning 때 대개 그 iteration 의 rollout 가운데 약 40% 가 positive 가 되도록 기준을 잡았고(티셔츠·반바지 개기는 약 10%),
사전학습에서는 시연의 약 30% 가 positive 가 되도록 잡았습니다. 기준을 높일수록 positive 는 더 나은 action 에만 붙습니다.

컵 예는 계산을 줄이려고 $N$ step 대신 잡기 한 번으로 계산하고 기준을 0 으로 둡니다. 잡기 직전 상태의 value(그 상황에서 기대할 수 있는 성공률)가 0.815 이면 advantage 는
잡은 행동의 성공률에서 0.815 를 뺀 값입니다. 가운데 잡기(0.95)는 $+0.135$ 라서 positive 가 붙고 가장자리 잡기(0.5)는 $-0.315$ 라서 negative 가 붙습니다.

![advantage 를 조건으로 붙이는 학습. 예로 든 잡기 직전 상태의 value 는 0.815 다. 가운데 잡기는 0.95 − 0.815 = +0.135 라서 positive, 가장자리 잡기는 0.5 − 0.815 = −0.315 라서 negative 표시를 붙여 모든 rollout 을 학습한다. 실행할 때 positive 를 넣으면 가운데 잡기만 나와 성공률 95% 다](figures/recap.svg)

성공한 81.5 개만 쓰는 filtered BC 와 달리 이 방법은 negative 가 붙은 rollout 까지 100 개를 모두 학습에 씁니다. π\*0.6 저자들이 보고한 내용은 아래와 같습니다.

- 사람이 넘겨받아 고친 구간에는 기준과 상관없이 늘 positive 를 붙였습니다
- 상자 조립은 iteration 마다 자율 시도 600 번과 사람이 개입한 시도 360 번을 모아, 두 번째 iteration 뒤 처리량(시간당 성공한 작업 수)이
  두 배가 되었습니다. 티셔츠·반바지 개기는 개입 없이 자율 시도만으로 두 iteration 동안 처리량이 50% 늘었습니다
- 같은 데이터로 PPO 를 쓴 비교에서는 학습을 안정시키려고 update 범위를 아주 작게 잡아야 했고, 성능이 RECAP 에 크게 못 미쳤습니다

| 방법 | 행동의 확률 | VLA weight | 실패한 rollout 의 쓰임 | 예 |
| --- | --- | --- | --- | --- |
| ① noise 를 넣은 경로 | step 별 높이의 곱 | 수정 | 음수 advantage 로 사용 | DPPO, ReinFlow, πRL |
| ② filtered BC | 불필요 | 수정 | 폐기 | RLDG 의 데이터 생성 |
| ③ 출발 noise 고르기 | noise policy 의 확률만 사용 | 고정 | 사용 | DSRL |
| ④ advantage 조건 | 불필요 | 수정 | negative 표시로 사용 | π\*0.6 (RECAP) |

**확인 문제.** 잡기 직전 상태의 value 가 0.6 이고 가운데 잡기의 성공률이 0.9, 가장자리 잡기가 0.3 이면 각 advantage 와 표시는 무엇일까요?

<details><summary>답 보기</summary>

가운데 잡기는 $0.9 - 0.6 = +0.3$ 이라 positive 가 붙고, 가장자리 잡기는 $0.3 - 0.6 = -0.3$ 이라 negative 가 붙습니다.

</details>

## on-policy 와 off-policy

모은 데이터를 얼마나 오래 쓰느냐에 따라 RL 은 둘로 나뉩니다. **on-policy** 학습은 지금 policy 가 모은 rollout 으로 몇 번 update 한 뒤 그
데이터를 버리고 새 policy 로 다시 모읍니다. PPO 와 GRPO 가 여기에 속하는데, ratio 가 옛 policy 와 새 policy 의 차이를 재는 장치라서 policy
가 많이 바뀐 뒤의 데이터는 쓸 수 없습니다. **off-policy** 학습은 시연, 사람의 개입, 지난 rollout 을 replay buffer 에 모두 쌓아 두고 되풀이해
꺼내 씁니다. [DQN → SAC](../off-policy/README.md) 에서 본 SAC 와, HIL-SERL 이 쓰는 RLPD(batch 의 절반을 시연 buffer 에서, 절반을 RL buffer 에서 뽑는 SAC 의 변형)가 여기에 속합니다.

![on-policy 와 off-policy 의 데이터 흐름. on-policy 는 지금 policy 의 rollout 으로 update 한 뒤 버리고 다시 모으며, SimpleVLA-RL·πRL 처럼 simulation 에서 쓴다. off-policy 는 시연·개입·지난 rollout 을 replay buffer 에 쌓아 되풀이해 쓰며, DSRL·HIL-SERL 처럼 실물 로봇에서 쓴다](figures/on-off-policy.svg)

시도 하나의 비용이 낮은 simulation 에서는 on-policy 로도 충분하지만, 시도 하나에 사람의 reset 이 드는 실물에서는 데이터를 버리는 비용이 큽니다.
**offline RL** 은 이미 모은 데이터만으로 critic 과 policy 를 학습하고, 학습하는 동안에는 새 데이터를 모으지 않는 방식입니다. π\*0.6 은 실물에서 반복 offline RL 을 썼습니다.
데이터를 모으는 동안에는 학습하지 않고, 다 모은 뒤 그 작업에서 지금까지 모은 데이터 전체로 critic 과 policy 를 다시 학습합니다.
지난 데이터 전체를 다시 쓴다는 점은 off-policy 와 같고, 모으는 단계와 학습하는 단계를 나눈다는 점은 on-policy 와 같아서 둘의 중간입니다.

> **오해** off-policy 는 데이터를 다시 쓰니 어떤 데이터를 넣어도 이득입니다.
>
> **사실** buffer 의 데이터가 지금 policy 의 행동과 많이 다르면 critic 의 예측이 틀어질 수 있습니다. HIL-SERL 의 저자들은 사람이 성공까지 길게 끌고 가는 개입을 계속하면 critic 이 value 를 실제보다
> 크게 예측해, 특히 학습 초반에 학습이 불안정해진다고 경고했습니다.

**확인 문제.** iteration 마다 episode 50 개를 모아 6 iteration 학습합니다. 마지막 update 에 쓸 수 있는 episode 는 on-policy 와 off-policy 에서
각각 몇 개일까요?

<details><summary>답 보기</summary>

on-policy 는 마지막 iteration 에 모은 50 개만 쓰고, off-policy 는 쌓아 둔 $50 \times 6 = 300$ 개를 모두 쓸 수 있습니다.

</details>

## 실물 로봇의 비용과 안전

### 시도 한 번의 비용

simulation 은 같은 environment 를 여러 개 동시에 실행하고, 성공 판정과 처음 자리로 되돌리는 reset 을 프로그램이 합니다. 예를 들어 10 초짜리
episode 1000 개를 모으는 데 실물 로봇 한 대는 사람이 컵을 되돌려 놓는 reset 20 초를 더해 episode 하나에 30 초라서 $1000 \times 30 = 30{,}000$ 초, 약 8.3 시간이 걸립니다.

environment 64 개를 동시에 실행하는 simulation 은 한 번에 64 개를 모으므로 $1000 \div 64 \approx 15.6$ 이라 16 번이면 충분하고, $16 \times 10 = 160$ 초면 됩니다.

![예로 든 episode 1000 개를 모으는 시간. 실물 로봇 한 대는 episode 10 초에 사람이 컵을 되돌려 놓는 reset 20 초를 더해 30,000 초, 약 8.3 시간이 걸린다. environment 64 개를 동시에 돌리는 simulation 은 16 번 × 10 초 = 160 초다](figures/sim-vs-real.svg)

simulation 쪽 숫자는 simulator 가 episode 를 실제 시간과 같은 10 초에 끝낸다는 가정이고, 실제로는 VLA 의 계산이 더 큰 부담이라 SimpleVLA-RL 은 80 GB
메모리의 A800 GPU 8 장으로 학습했습니다. 또 simulation 은 마찰·조명·카메라 이미지가 실물과 조금씩 다릅니다. SimpleVLA-RL 의 저자들은
simulation 데이터만으로 SFT 와 RL 을 한 뒤 Piper 팔 두 대에서 그대로 실행했습니다. 작업 네 개의 평균 성공률은 SFT 만 한 모델의 17.5% 에서 38.5% 로
올라 RL 의 효과가 실물까지 이어졌지만, 성공률 자체는 여전히 낮았습니다.

실물에서 바로 RL 을 하는 연구는 대개 작업 하나를 적은 시도로 배웁니다. HIL-SERL 로 학습한 policy 는 대부분의 작업에서 1 ~ 2.5 시간 만에
작업마다 100 번(IKEA 전체 조립만 10 번) 시험에서 모두 성공했고, 같은 수의 episode 와 개입으로 학습한 HG-DAgger 기준선은 평균 49.7% 였습니다. ConRFT(2025 년 2 월)는
VLA 인 Octo 를 실물 작업 8 개에서 작업마다 15 ~ 90 분씩 RL 로 fine-tuning 해 평균 성공률을 39.4% 에서 96.3% 로 올렸습니다.

**확인 문제.** 실물 로봇에서 episode 하나가 15 초, reset 이 15 초라면 episode 200 개를 모으는 데 몇 분이 걸릴까요?

<details><summary>답 보기</summary>

episode 하나에 $15 + 15 = 30$ 초라서 $200 \times 30 = 6000$ 초이고, $6000 \div 60 = 100$ 분입니다.

</details>

### 사람의 개입

[DAgger](../dagger/README.md) 에서 본 HG-DAgger 는 policy 가 움직이다 위험해지면 사람이 넘겨받아 되돌리고, 사람이 조종한 구간을 정답으로
기록했습니다. 실물 RL 도 이 기록을 함께 씁니다.

![사람이 개입한 episode 의 예. chunk 20 개 가운데 policy 가 0 ~ 11 과 15 ~ 19 의 17 개를 실행하고, chunk 11 에서 컵이 미끄러지려 하자 사람이 12 ~ 14 의 3 개를 넘겨받아 다시 잡아 준다. 사람 구간은 정답 시연으로, policy 구간과 episode 의 성공 여부는 reward 로 쓴다](figures/intervention.svg)

사람이 넘겨받은 구간은 시연에 없던 회복 동작을 담은 정답 시연이 되고, policy 가 실행한 구간과 episode 의 성공 여부는 RL 의 데이터가 됩니다.
HIL-SERL 은 개입 구간을 시연 buffer 와 RL buffer 에 모두 넣고, policy 가 실행한 구간은 RL buffer 에만 넣었습니다. 학습할 때는 RLPD 처럼 batch 의 절반을
시연 buffer 에서, 절반을 RL buffer 에서 뽑습니다. RAM 꽂기 작업에서 개입 없이 학습하면 성공률이 48% 였고 개입을 쓰면 100% 였습니다.

개입의 길이는 학습이 진행되면서 달라집니다. 저자들은 policy 가 서툰 처음에는 길게 넘겨받았다가 policy 가 나아질수록 짧은 개입으로 줄였다고 적었습니다.
앞에서 본 경고는 성공까지 길게 끌고 가는 개입을 계속하는 경우입니다.

π\*0.6 의 저자들은 사람이 수정하면 큰 실수를 바로잡고 탐색에도 도움이 되지만, 숙련된 조종자도 개입의 질을 늘 같게 유지하지 못하고 전체 속도 같은
미묘한 부분까지는 고치지 못한다고 적었습니다. 그래서 RECAP 은 개입으로 큰 실수를 고치고 세부는 자율 시도의 데이터와 reward 로 다듬습니다.

개입 데이터만으로 어디까지 가는지는 [DAgger](../dagger/README.md) 에서 본 RaC 가 보여 줍니다. RaC 는 개입 규칙을 정해 모은 5 시간의 데이터로 셔츠 걸기 성공률 78.3% 를
달성했는데, reward 나 RL 없이 사람이 보여 준 회복과 수정 동작을 정답 시연으로 학습한 결과입니다.

**확인 문제.** chunk 30 개짜리 episode 에서 사람이 두 번, 한 번에 4 chunk 씩 넘겨받았습니다. 정답 시연으로 쓰는 chunk 와 policy 가 실행한
chunk 는 각각 몇 개일까요?

<details><summary>답 보기</summary>

사람 구간은 $4 \times 2 = 8$ 개, policy 구간은 $30 - 8 = 22$ 개입니다.

</details>

### 안전장치와 평가

RL 은 안 해 본 행동을 시도해야 배우는데, 실물에서는 그 시도가 물건을 떨어뜨리거나 팔을 부딪치게 할 수 있습니다. HIL-SERL, ConRFT, π\*0.6 은 학습하는 동안 모두 사람이 지켜보다
위험할 때 넘겨받았고, 앞의 두 연구는 아래 장치를 더했습니다.

- HIL-SERL 은 접촉이 있는 작업에서 policy 의 목표가 지나치게 멀리 가지 않도록 제한하는 impedance controller 를 실시간 제어층에 두었습니다
- ConRFT 는 RL 중에도 시연을 따라 하는 BC loss 를 남겨 policy 가 급격히 바뀌지 않게 했고, VLA 의 이미지 encoder 와 transformer 는 고정한 채
  action head 만 학습했습니다

π\*0.6 은 학습 때 positive 표시를 가끔 빼고 학습해 두어서, 모델은 표시가 없을 때의 출력도 만들 수 있습니다. 두 출력의 차이가 positive 표시가 행동을 바꾸는 방향이라서,
실행할 때 이 차이를 $\beta$ 배로 더해 positive 쪽으로 더 밀 수 있습니다(classifier-free guidance). $\beta = 1$ 은 positive 를 넣은 출력 그대로입니다.

저자들은 $\beta$ 를 지나치게 키우면 학습 데이터의 범위 끝에 가까운 행동이 나와 동작이 과격해질 수 있다고 적었습니다. 그래서 얼마나 좋은 행동을 positive 로
볼지는 학습 때의 기준으로 정하고, 실행은 기본으로 $\beta = 1$ 로 두었습니다.

결과를 읽을 때는 평가 횟수도 봐야 합니다. 작업마다 episode 20 개로 재면 성공 하나가 $1 \div 20 = 5$%p 라서 10%p 개선은 성공이 두 개 늘어난
것과 같습니다. HIL-SERL 은 작업마다 100 번(IKEA 전체 조립만 10 번) 쟀고, ConRFT 와 DSRL 의 실물 실험은 20 번씩 쟀습니다.

## 남은 문제

여기서 다룬 연구는 모두 2024 년 9 월에서 2025 년 11 월 사이에 나왔고, 서로 다른 모델과 방법을 써서 어느 방법이 표준이 될지는 아직 정해지지
않았습니다.

- 실물에서 몇 시간 안에 배운 결과는 작업 하나씩입니다. π\*0.6 은 여러 작업을 한 번에 offline RL 로 사전학습했지만, 실물에서 다듬는 단계는 작업마다 따로 했습니다. 많은 작업을 한 VLA 로 함께 실물 RL 한 결과는 이 강의에서 다룬 연구에 없습니다
- 실물의 reward 는 사람이 판정하거나 작업마다 classifier 를 학습해야 하고, 판정이 틀리면 RL 은 틀린 쪽으로 배웁니다
- RLDG 의 저자들은 큰 VLA 를 RL 로 직접 fine-tuning 할 때의 어려움으로 불안정한 학습, 큰 계산량, pretraining 으로 얻은 능력의 손실을 꼽았습니다

## 핵심 질문

답을 열기 전에 자기 말로 먼저 말해 봅니다.

시연만으로 학습한 VLA 는 왜 더 나아지지 못하고, RL fine-tuning 은 무엇으로 이 한계를 넘으려 할까요?

<details><summary>답 보기</summary>

시연으로 SFT 한 VLA 는 시연을 그대로 따라 해서, 가운데 70 : 가장자리 30 의 예에서는 성공률이 81.5% 에 머뭅니다. 회복을 모르면 chunk 마다
2% 의 미끄러짐 때문에 20 chunk 짜리 작업의 성공률이 66.8% 로 떨어집니다. RL fine-tuning 은 정답 action 없이 성공 여부만으로 이 한계를 넘으려 합니다.

</details>

sparse reward 에서 advantage 는 어떻게 만들고, 성공률이 0% 면 어떻게 될까요?

<details><summary>답 보기</summary>

batch 의 평균 성공률을 baseline 으로 reward 에서 빼서 advantage 를 만듭니다. 성공률이 0% 면 배울 단서가 없어서 SFT 를 먼저 합니다.

</details>

token VLA 는 PPO·GRPO 를 그대로 쓰는데 flow matching VLA 는 왜 그러지 못하고, 어떻게 피할까요?

<details><summary>답 보기</summary>

token VLA 는 action 의 확률이 token 확률의 곱이라 ratio 가 바로 나옵니다. flow matching VLA 는 확률 밀도를 구하기 어려워서 noise 를 넣은
경로, filtered BC, noise 고르기, advantage 조건 학습으로 우회합니다. advantage 조건 학습(RECAP)은 advantage 가 기준보다 큰 action 에 positive 표시를 붙여 모든 데이터를 학습하는 방법입니다.

</details>

simulation 과 실물 로봇은 학습 방식이 어떻게 다를까요?

<details><summary>답 보기</summary>

simulation 은 시도의 비용이 낮아서 on-policy 학습을 쓰지만 실물과 차이가 남습니다. 실물은 reset·성공 판정·안전 때문에 비싸서 데이터를 다시 쓰는
off-policy 학습과 사람의 개입을 함께 쓰고, π\*0.6 은 모으기와 학습을 번갈아 하는 반복 offline RL 을 썼습니다.

</details>

사람이 개입한 구간은 학습에 어떻게 쓰일까요?

<details><summary>답 보기</summary>

사람이 넘겨받은 구간은 회복 시연이 되고, 나머지 구간과 성공 여부는 RL 데이터가 됩니다. HIL-SERL 은 개입 구간을 시연 buffer 와 RL buffer 에 모두 넣습니다.

</details>

여기서 다룬 RL 은 실물이나 simulator 에서 직접 시도해야 데이터가 생깁니다. 다음 장면을 예측하는 model 을 배워 그 안에서 행동을 미리 비교하고
실제 시도 횟수를 줄이는 방법은 [World Model](../world-model/README.md) 에서 다루고, 학습한 policy 를 실물 팔에서 실행하며 사람이 개입하는
수집을 붙이는 과정은 [Real Robot](../real-robot/README.md) 에서 다룹니다.

## 참고 자료

- Physical Intelligence, [π\*0.6: a VLA That Learns From Experience](https://arxiv.org/abs/2511.14759) (2025) — RECAP 의 advantage 조건 학습(Section IV)과
  reward 정의(Section V-C). [블로그](https://www.physicalintelligence.company/blog/pistar06) 에 실물 영상
- H. Li 외, [SimpleVLA-RL](https://arxiv.org/abs/2509.09674) (2025) — 시연 1 개로 시작한 실험(Table 5), sim-to-real 결과(Table 6),
  pushcut(Section 6.1)
- G. Lu 외, [VLA-RL](https://arxiv.org/abs/2505.18719) (2025) — LIBERO 결과(Table 1)와 process reward model·critic warmup 의 효과(Table 2)
- J. Liu 외, [What Can RL Bring to VLA Generalization? An Empirical Study](https://arxiv.org/abs/2505.19789) (2025) — 이 강의의 RL4VLA. PPO·GRPO·DPO 비교와
  SFT 대비 일반화 결과(Table 1). [프로젝트 페이지](https://rlvla.github.io/)
- K. Chen 외, [πRL](https://arxiv.org/abs/2510.25889) (2025) — Flow-Noise 와 Flow-SDE 의 정의와 LIBERO 결과. 구현 코드는
  [RLinf](https://github.com/RLinf/RLinf)
- A. Ren 외, [Diffusion Policy Policy Optimization](https://arxiv.org/abs/2409.00588) (2024) — denoising step 을 RL 의 step 으로 보고 PPO 를
  거는 방법과 sim-to-real 결과(Section 5.4). [프로젝트 페이지](https://diffusion-ppo.github.io/)
- T. Zhang 외, [ReinFlow](https://arxiv.org/abs/2505.22094) (2025) — flow matching policy 에 학습하는 noise 를 넣어 likelihood 를 만드는 방법
- D. McAllister 외, [Flow Matching Policy Gradients](https://arxiv.org/abs/2507.21053) (2025) — likelihood 대신 flow matching loss 의 차이로
  ratio 를 어림하는 FPO
- A. Wagenmaker 외, [Steering Your Diffusion Policy with Latent Space Reinforcement Learning](https://arxiv.org/abs/2506.15799) (2025) — DSRL.
  π0 를 noise 공간에서 조종한 LIBERO·실물 결과(Section 5.5)
- J. Luo 외, [Precise and Dexterous Robotic Manipulation via Human-in-the-Loop Reinforcement Learning](https://arxiv.org/abs/2410.21845) (2024) —
  HIL-SERL. reward classifier 학습, 개입을 buffer 에 넣는 방식, 작업별 결과(Table 1). LeRobot 의
  [HIL-SERL 문서](https://huggingface.co/docs/lerobot/hilserl) 에 실물 팔에서 해 보는 방법
- Y. Chen 외, [ConRFT](https://arxiv.org/abs/2502.05450) (2025) — 실물에서 사람의 개입과 함께 Octo 를 RL 로 fine-tuning 한 연구. 작업별 결과(Table 1)
- C. Xu 외, [RLDG](https://arxiv.org/abs/2412.09858) (2024) — 작업 전용 RL policy 가 모은 데이터로 범용 VLA 를 fine-tuning 해 사람 시연과
  비교한 연구
- Z. Hu 외, [RaC: Robot Learning for Long-Horizon Tasks by Scaling Recovery and Correction](https://arxiv.org/abs/2509.07953) (2025) — recovery 와 correction 을 모으는 개입 규칙, DROID 표본 분석
- J. Schulman 외, [Proximal Policy Optimization Algorithms](https://arxiv.org/abs/1707.06347) (2017) — clipped objective 의 원 논문
- [paper2video 논문 해설 영상](https://www.youtube.com/watch?v=YxQaiVl256g) — 이 강의의 논문을 풀어 설명한 영상
