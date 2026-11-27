---
id: diffusion-policy
title: Diffusion Policy
branch: imitation
requires: [rt1, ddpm, act]
hours: 2
summary: 관측을 조건으로 noise 에서 앞으로 몇 step 의 action 을 한 덩어리로 걷어 내는 policy 입니다. 관측 조건 denoising, prediction·action horizon 과 receding horizon, CNN·transformer denoiser, DDIM, PushT 결과를 다룹니다.
papers:
  - title: "Planning with Diffusion for Flexible Behavior Synthesis"
    authors: Michael Janner, Yilun Du, Joshua B. Tenenbaum, Sergey Levine
    year: 2022
    url: https://arxiv.org/abs/2205.09991
  - title: "Diffusion Policy: Visuomotor Policy Learning via Action Diffusion"
    authors: Cheng Chi et al.
    year: 2023
    url: https://arxiv.org/abs/2303.04137
---

# Diffusion Policy

```animation
diffusion-policy-intro
```

T 자 블록을 밀어 목표 자리에 맞추는 PushT 과제의 시연을 사람이 모으면, 블록 아래쪽을 밀러 갈 때 어떤 시연은 블록의 왼쪽으로 돌아가고 어떤 시연은
오른쪽으로 돌아갑니다. 이 시연을 MSE 로 따라 배운 policy 는 두 길의 평균인 블록 한가운데로 손끝을 밀어 넣고, 한 step 씩 왼쪽과 오른쪽 중 하나를
따로 뽑는 policy 는 두 길 사이를 오가며 떨립니다. 시연에 있던 길 하나를 골라 끝까지 따라가게 하려면 policy 의 출력은 무엇이어야 할까요?

이 문제는 앞으로 몇 step 의 action 을 한 덩어리로 묶어 DDPM 으로 만들어 풉니다. 이렇게 만든 덩어리는 처음부터 끝까지 한 길을
따릅니다. 2023 년 Chi 등이 발표한 Diffusion Policy 가 이 방법을 쓰며, 논문의 실물 PushT 실험에서 UR5 로봇 팔은 20 번 가운데 19 번(95%) 성공했습니다.
종 모양 여러 개를 섞어 action 의 확률을 구하는 LSTM-GMM 은 가장 좋은 설정이 20% 였고, action 마다 점수를 매겨 가장 좋은 action 을 찾는 IBC 는 0% 였습니다.

## 정답이 둘인 장면과 diffusion head

[Behavior Cloning](../behavior-cloning/README.md) 의 상자 장면을 다시 써 봅시다. 차선 한가운데에 상자가 놓인 장면에서 시연 10 번 가운데 5 번은
핸들을 왼쪽으로 20° 꺾어 상자의 왼쪽으로 피했고, 나머지 5 번은 오른쪽으로 20° 꺾어 오른쪽으로 피했습니다. 오른쪽을 양수로 적으면 정답 action 은
$-20$° 5 개와 $+20$° 5 개이고, 그 사이인 $-10$° ~ $+10$° 로 꺾으면 상자에 부딪힙니다. 이처럼 같은 관측에 정답 action 이 여럿이어서 값이 몰린
봉우리가 여러 개인 분포를 **multimodal** 분포라고 합니다.

policy 에서 사진과 로봇 상태를 요약한 숫자 묶음(feature)에서 action 을 출력하는 뒷부분을 **action head** 라고 합니다. 같은 feature 에 head 를
세 종류 붙여 보면 결과가 갈립니다. 아래 표 마지막 줄의 $K$ 는 diffusion head 가 noise 를 한 번씩 걷어 내는 단계의 수입니다.

![상자 앞 시연 −20° 5 개와 +20° 5 개에서 세 head 가 출력하는 답. MSE head 는 0° 를 출력해서 상자에 부딪히고, RT-1 head 는 두 칸 가운데 하나를 고르며, diffusion head 는 −20° 나 +20° 근처의 값 하나를 출력한다](figures/head-compare.svg)

| | MSE head | RT-1 head | diffusion head |
| --- | --- | --- | --- |
| 출력 | 각도 숫자 1 개 | 256 칸 각각의 확률 | noise 를 걷어 내고 남은 각도 |
| 상자 앞에서의 행동 | 0° (충돌) | $-19.5$° 또는 $+20.5$° | $-20$° 근처 또는 $+20$° 근처 |
| 같은 관측으로 다시 실행한 결과 | 언제나 같은 값 | argmax 면 같은 칸 | 출발 noise 에 따라 다른 봉우리 |
| 손끝 $(x, y)$ 의 짝 | 평균끼리 짝 | 차원마다 따로 골라 짝이 깨질 수 있음 | 모든 차원을 함께 만들어 짝을 지킴 |
| action 하나당 network 계산 횟수 | 1 번 | 1 번 | $K$ 번 |

오차 제곱의 평균을 가장 작게 만드는 값은 정답들의 평균이라 MSE head 는 0° 를 출력하고, [RT-1](../rt1/README.md) 의 head 는 시연이 떨어진 두 칸에
확률을 0.5 씩 배정합니다.

칸 번호는 RT-1 강의와 같은 계산으로 구합니다. 각도 범위를 예를 들어 $-128$° ~ $+128$° 로 두고 칸 256 개로 나누면 칸 폭이 1° 라서, $-20$° 는
$(-20 + 128) \div 1 = 108$ 번 칸이고 $+20$° 는 $(20 + 128) \div 1 = 148$ 번 칸입니다. 108 번 칸은 $-20$° ~ $-19$° 이고 가운데 값이 $-19.5$° 이며,
148 번 칸은 $+20$° ~ $+21$° 이고 가운데 값이 $+20.5$° 입니다.

PushT 에서 action 은 손끝의 목표 위치 $(x, y)$ 라서 숫자가 둘입니다. 시연 A 에서는 손끝을 왼쪽 위로 옮기고 시연 B 에서는 오른쪽 아래로 옮겼다면
시연에는 $(x, y)$ 짝이 이 두 가지뿐입니다. RT-1 head 는 x 의 칸과 y 의 칸을 따로 골라서 시연에 없는 왼쪽 아래나 오른쪽 위의 조합이 나올 수 있고,
diffusion head 는 x 와 y 를 하나의 덩어리로 함께 만들어서 시연에 있던 짝만 나옵니다.

**diffusion head** 는 [DDPM](../ddpm/README.md) 의 sampling 으로 action 을 만드는 head 입니다. 무작위 숫자(noise)에서 출발해 network 를 $K$ 번 써서
noise 를 조금씩 걷어 내고(denoising), 끝에 남은 값을 action 으로 씁니다. 출발 noise 는 실행할 때마다 새로 뽑으므로, 여러 번 실행하면 절반쯤은
$-20$° 근처에서 끝나고 나머지는 $+20$° 근처에서 끝납니다. 0° 근처에서 끝나는 경우는 거의 없습니다.

> **오해** diffusion head 의 network 도 MSE 로 학습하니 결국 평균을 냅니다.
>
> **사실** network 가 MSE 로 맞히는 것은 action 이 아니라 섞인 noise 이고, 이 추정은 한 단계에서 조금 움직일 방향만 정합니다. 단계 하나가 작으면
> 한 단계 전 값 $A^{k-1}$ 의 후보는 지금 값 $A^k$ 근처에 모이므로, 그 후보들의 평균을 내도 지금 값에서 조금만 움직입니다. 처음에는 두 봉우리의
> 가능성이 모두 남아 있지만, 이 작은 이동을 여러 단계 이어 가는 동안 값이 한쪽 봉우리로 기울고 그 뒤로는 그 봉우리의 가능성만 남습니다. 그래서
> 최종 action 은 두 봉우리의 평균이 되지 않습니다.

**확인 문제.** 시연이 $-20$° 7 개와 $+20$° 3 개라면 MSE head 는 몇 도를 낼까요? 이상적으로 학습한 RT-1 head 는 $-20$° 가 든 108 번 칸과 $+20$° 가
든 148 번 칸에 각각 확률을 얼마씩 줄까요?

<details><summary>답 보기</summary>

1. MSE head 는 평균을 냅니다: $\big(7 \times (-20) + 3 \times 20\big) \div 10 = -80 \div 10 = -8$°
2. $-8$° 는 $-10$° ~ $+10$° 안이라 상자에 부딪힙니다
3. RT-1 head 는 칸마다 정답이 나온 비율대로 확률을 배정합니다. 칸 번호는 위의 계산(범위 $-128$° ~ $+128$°, 칸 폭 1°)에서 나온 값입니다: 108 번 칸($-20$°) 0.7, 148 번 칸($+20$°) 0.3

</details>

## 행동 값의 정규화

DDPM 은 원래 값의 크기가 noise 와 비슷하다고 가정하고 noise 를 아래 식으로 섞습니다.

$$
A^k = \sqrt{\bar\alpha_k}\; A^0 + \sqrt{1 - \bar\alpha_k}\; \epsilon, \qquad \epsilon \sim \mathcal N(0, 1)
$$

$A^0$ 은 noise 가 없는 action 이고 $\epsilon$ 은 $\mathcal N(0, 1)$ 에서 뽑은 noise 입니다. $\alpha_k = 1 - \beta_k$ 이고 $\bar\alpha_k$ 는
$\alpha_1$ 부터 $\alpha_k$ 까지 곱한 값이라, 원래 값은 $k$ 단계까지 오는 동안 $\sqrt{\bar\alpha_k}$ 배로 줄어듭니다. $t$ 는 로봇의 시각에 써야 해서,
[DDPM](../ddpm/README.md) 에서 $t$ 로 적은 단계 번호를 여기서는 $k$ 로 적습니다.

이 강의의 손계산에는 단계별 noise 분산 $\beta_k$ 를 0.1, 0.2, 0.3, 0.4, 0.5 로 정한 $K = 5$ 단계 schedule 을 씁니다. 이 schedule 에서
$k = 3$ 은 $\bar\alpha_3 = 0.9 \times 0.8 \times 0.7 = 0.504$ 라서 $\sqrt{\bar\alpha_3} = 0.71$, $\sqrt{1 - \bar\alpha_3} = \sqrt{0.496} = 0.70$ 입니다.
마지막 단계의 두 계수는 $\sqrt{\bar\alpha_5} = 0.39$, $\sqrt{1 - \bar\alpha_5} = 0.92$ 입니다.

PushT 의 action 은 0 ~ 512 pixel 범위의 손끝 목표 위치라, 400 을 그대로 넣으면 noise 를 다 섞은 $A^5$ 도 평균이 $0.39 \times 400 = 156$ 인
값이 됩니다. 그런데 action 을 만들 때는 $\mathcal N(0, 1)$ 에서 출발하므로 학습 때 본 적 없는 자리에서 걷어 내기 시작합니다. 그래서
action 을 먼저 $-1$ ~ $+1$ 로 바꿔 넣습니다.

시연의 최솟값을 $-1$, 최댓값을 $+1$ 로 옮기고 그 사이를 고르게 늘이는 계산을 **min-max 정규화**라고 합니다.

$$
\tilde a = \frac{a - a_{\min}}{a_{\max} - a_{\min}} \times 2 - 1
$$

![min-max 정규화. 시연의 최솟값 −20° 를 −1, 최댓값 +20° 를 +1 로 옮기면 −10° 는 −0.5, 0° 는 0, +10° 는 +0.5 가 된다](figures/normalize.svg)

최솟값과 최댓값은 숫자마다 따로 구하는데, LeRobot 의 `lerobot/pusht` dataset 에서 action 의 x 는 12 ~ 511 이고 y 는 25 ~ 511 입니다. 만든
값이 $+1.03$ 처럼 범위를 넘으면 시연에 없던 위치를 내보내므로 $-1$ ~ $+1$ 로 자릅니다(clip). LeRobot 은 `clip_sample` 이 기본으로 켜져 있어서,
denoising 단계마다 "noise 를 모두 걷어 냈다면 action 이 얼마일까" 하는 추정값을 만들고 그 값이 $-1$ ~ $+1$ 을 넘으면 자릅니다.

<details><summary><b>심화: 되돌리는 식</b></summary>

$\tilde a = \frac{a - a_{\min}}{a_{\max} - a_{\min}} \times 2 - 1$ 을 $a$ 에 대해 풀면 아래와 같습니다.

$$
\begin{aligned}
\tilde a + 1 &= \frac{a - a_{\min}}{a_{\max} - a_{\min}} \times 2 \\
\frac{\tilde a + 1}{2} \times (a_{\max} - a_{\min}) + a_{\min} &= a
\end{aligned}
$$

첫째 줄은 양쪽에 1 을 더한 것이고, 둘째 줄은 양쪽을 2 로 나누고 범위의 폭을 곱한 뒤 최솟값을 더한 것입니다. 상자 시연에서 만든 값이
$\tilde a = 0.5$ 라면 $\frac{1.5}{2} \times 40 - 20 = 10$° 입니다.

</details>

**확인 문제.** 시연의 최솟값이 0, 최댓값이 512 일 때 값 384 의 정규화한 값은 얼마일까요? 정규화한 값 $-0.5$ 는 원래 얼마일까요?

<details><summary>답 보기</summary>

1. 정규화: $384 \div 512 = 0.75$, $0.75 \times 2 - 1 = 0.5$
2. 되돌리기: $\frac{-0.5 + 1}{2} \times 512 + 0 = 0.25 \times 512 = 128$

</details>

## 관측을 조건으로 받는 denoising

DDPM 의 network $\epsilon_\theta(x_k, k)$ 에는 noise 가 섞인 값과 단계 번호만 들어갑니다($\theta$ 는 network 의 weight 전체). 그런데 policy 는 상자
장면에서는 $\pm 20$° 가운데 하나를 출력해야 하고 곧은 길에서는 0° 를 출력해야 합니다. 장면을 모르는 network 는 둘을 구별할 수 없으므로 Diffusion Policy
의 network 에는 관측도 함께 넣습니다.

$$
\epsilon_\theta(O,\ A^k,\ k)
$$

$O$ 는 카메라 사진과 로봇 상태로 이루어진 관측(observation)이고, $A^k$ 는 noise 를 $k$ 단계만큼 섞은 action 입니다. 이처럼 무엇을 만들지
정하는 데 쓰도록 함께 넣는 정보를 **조건**(condition)이라고 합니다. 학습 한 번의 순서는 DDPM 과 같고, 관측을 함께 넣는 것만 다릅니다.

1. 시연에서 (관측 $O$, 정규화한 action $A^0$) 한 쌍을 꺼냅니다
2. 단계 번호 $k$ 를 1 부터 $K$ 까지에서 무작위로 고릅니다
3. $\epsilon$ 을 뽑아 $A^k = \sqrt{\bar\alpha_k}\,A^0 + \sqrt{1 - \bar\alpha_k}\,\epsilon$ 을 만듭니다
4. network 에 $O$, $A^k$, $k$ 를 넣어 noise 를 맞히게 하고, 맞힌 값과 정답 $\epsilon$ 의 차이를 제곱해 loss 로 씁니다
5. loss 가 줄어드는 쪽으로 weight 를 고칩니다. 사진을 요약하는 encoder 의 weight 도 이 loss 로 함께 고칩니다

조건이 들어가면 같은 $A^k$ 여도 장면에 따라 맞혀야 할 noise 가 달라집니다. 곧은 길 장면은 시연이 모두 0°($A^0 = 0$)라 $A^5 = 0.92\,\epsilon$
이므로, $A^5 = 0.60$ 에 섞인 noise 는 $0.60 \div 0.92 \approx 0.65$ 입니다. 상자 장면에서는 0.60 이 $+1$ 에서 왔을 가능성과 $-1$ 에서 왔을 가능성을
함께 따져야 해서, 충분히 학습한 network 의 출력은 0.54 입니다. 이 계산은 아래 심화에서 다룹니다.

reverse 한 단계도 DDPM 의 식에 조건만 더하면 됩니다.

$$
A^{k-1} = \frac{1}{\sqrt{\alpha_k}}\Big(A^k - \frac{\beta_k}{\sqrt{1 - \bar\alpha_k}}\;\epsilon_\theta(O, A^k, k)\Big) + \sigma_k\, z
$$

$\frac{\beta_k}{\sqrt{1 - \bar\alpha_k}}$ 는 쌓인 noise 가운데 이번 단계에서 뺄 몫을 정하는 계수입니다. $\sigma_k = \sqrt{\beta_k}$ 는 새로
더하는 noise $z$ 의 크기이고, $z$ 는 $\mathcal N(0, 1)$ 에서 새로 뽑습니다. 괄호 안의 계산은 $A^{k-1}$ 이 놓일 범위의 가운데 값만 구하는데, 가운데만
따라가면 sample 이 실제 데이터보다 좁게 몰리므로 새 noise 로 그 범위 안에서 하나를 뽑는 것입니다.

식은 network 가 맞힌 noise 에 계수를 곱해 $A^k$ 에서 빼고, $\sqrt{\alpha_k}$ 로 나눈 뒤 $\sigma_k z$ 를 더하라는 뜻입니다. 마지막 단계($k = 1$)에는
$z$ 를 더하지 않습니다. 5 단계 schedule 의 $k = 5$ 에서는 뺄 몫의 계수, $1 / \sqrt{\alpha_5}$, $\sigma_5$ 가 각각 0.54, 1.41, 0.71 입니다.
뺄 몫의 계수 0.54 와 앞에서 본 network 의 출력 0.54 는 이름이 다른 값이고 우연히 같습니다.

![관측을 조건으로 받는 reverse 한 단계의 예. 상자 장면에서 network 가 0.54 를 내면 A⁵ = 0.60 이 A⁴ = 0.65 가 된다. 곧은 길 관측이면 같은 0.60 에서 network 가 0.65 를 출력한다](figures/reverse-flow.svg)

관측이 바뀌면 network 의 출력만 바뀌고 그 뒤의 계산은 같습니다. 이 한 단계를 다섯 번 되풀이하면 아래처럼 됩니다.

![새 noise 를 정해 두고 계산한 K = 5 sampling 세 번의 예. 상자 장면은 0.60 에서 출발하면 +20° 에 닿고 −0.40 에서 출발하면 −20° 에 닿는다. 곧은 길 장면은 0.60 에서 출발해도 0° 에 닿는다](figures/denoise-paths.svg)

<details><summary><b>심화: 상자 장면의 noise 추정과 sampling 계산표</b></summary>

5 단계 schedule 의 reverse 계수는 아래와 같습니다.

| 단계 $k$ | 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- |
| $\beta_k / \sqrt{1 - \bar\alpha_k}$ (뺄 몫의 계수) | 0.32 | 0.38 | 0.43 | 0.48 | 0.54 |
| $1 / \sqrt{\alpha_k}$ (나눠 되돌리는 수) | 1.05 | 1.12 | 1.20 | 1.29 | 1.41 |
| $\sigma_k = \sqrt{\beta_k}$ (새 noise 의 크기) | 0.32 | 0.45 | 0.55 | 0.63 | 0.71 |

상자 장면의 시연은 $-1$ 과 $+1$ 이 반반입니다. $+1$ 에서 온 $A^5$ 는 평균이 $0.39$ 이고 $-1$ 에서 온 $A^5$ 는 평균이 $-0.39$ 인데, 둘 다
표준편차 0.92 인 종 모양으로 퍼집니다. 0.60 자리에서 두 종의 높이는 0.422 와 0.243 이라, $+1$ 쪽일 가능성은 $0.422 \div (0.422 + 0.243) \approx
0.635$ 이고 $-1$ 쪽일 가능성은 0.365 입니다. 두 가능성으로 가중 평균한 원래 값의 추정은 $0.635 \times 1 + 0.365 \times (-1) = 0.27$ 이고, 이 추정에 맞는 noise 는 아래와 같습니다.

$$
\epsilon = \frac{0.60 - 0.39 \times 0.27}{0.92} = \frac{0.495}{0.92} \approx 0.54
$$

network 의 출력은 단계마다 같은 방법으로 계산합니다. 예를 들어 $k = 4$, $A^4 = 0.65$ 는 $\bar\alpha_4 = 0.3024$ 라서 $+1$ 쪽 종의 평균이 0.55 이고
$-1$ 쪽이 $-0.55$ 이며 표준편차는 둘 다 $\sqrt{1 - 0.3024} = 0.84$ 입니다. 0.65 자리에서 두 종의 높이는 0.475 와 0.170 이라 $+1$ 쪽일 가능성이
$0.475 \div 0.645 \approx 0.736$ 이고, 원래 값의 추정은 $0.736 - 0.264 = 0.47$ 입니다. 이 추정에 맞는 noise 는
$(0.65 - 0.55 \times 0.47) \div 0.84 \approx 0.47$ 으로 표의 $k = 4$ 칸과 같습니다(추정과 noise 가 우연히 비슷한 값입니다).

이렇게 구한 출력으로 $A^5 = 0.60$ 에서 sampling 하면 아래 표가 됩니다. 새 noise $z$ 는 예로 $k = 5, 4, 3, 2$ 에서 각각 $0.3$, $-0.2$, $0.2$, $0.2$ 를
골랐습니다. 곱한 결과는 소수 셋째 자리에서 반올림했습니다.

| $k$ | $A^k$ | network 의 출력 | 뺄 몫 | $A^k$ − 몫 | $\times \frac{1}{\sqrt{\alpha_k}}$ | $\sigma_k z$ | $A^{k-1}$ |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 5 | 0.60 | 0.54 | $0.54 \times 0.54 = 0.29$ | 0.31 | $1.41 \times 0.31 = 0.44$ | $0.71 \times 0.3 = 0.21$ | 0.65 |
| 4 | 0.65 | 0.47 | $0.48 \times 0.47 = 0.23$ | 0.42 | $1.29 \times 0.42 = 0.54$ | $0.63 \times (-0.2) = -0.13$ | 0.41 |
| 3 | 0.41 | 0.05 | $0.43 \times 0.05 = 0.02$ | 0.39 | $1.20 \times 0.39 = 0.47$ | $0.55 \times 0.2 = 0.11$ | 0.58 |
| 2 | 0.58 | $-0.41$ | $0.38 \times (-0.41) = -0.16$ | 0.74 | $1.12 \times 0.74 = 0.83$ | $0.45 \times 0.2 = 0.09$ | 0.92 |
| 1 | 0.92 | $-0.09$ | $0.32 \times (-0.09) = -0.03$ | 0.95 | $1.05 \times 0.95 = 1.00$ | 0 | 1.00 |

마지막 1.00 을 되돌리면 $\frac{1 + 1}{2} \times 40 - 20 = +20$° 입니다. 값은 $A^3 = 0.41$ 로 한 번 내려갔지만, $A^2 = 0.58$ 은 $+1$ 쪽에서 왔을
가능성이 커서 network 의 출력이 음수 $-0.41$ 이었습니다. 음수 몫을 빼자 값이 0.92 로 올라갔습니다.

같은 장면에서 $A^5 = -0.40$ 에서 출발하고 새 noise 가 $-0.4$, 0.3, 0.2, $-0.1$ 이면 아래처럼 됩니다.

| $k$ | $A^k$ | network 의 출력 | 뺄 몫 | $A^k$ − 몫 | $\times \frac{1}{\sqrt{\alpha_k}}$ | $\sigma_k z$ | $A^{k-1}$ |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 5 | $-0.40$ | $-0.36$ | $-0.19$ | $-0.21$ | $-0.30$ | $0.71 \times (-0.4) = -0.28$ | $-0.58$ |
| 4 | $-0.58$ | $-0.41$ | $-0.20$ | $-0.38$ | $-0.49$ | $0.63 \times 0.3 = 0.19$ | $-0.30$ |
| 3 | $-0.30$ | $-0.02$ | $-0.01$ | $-0.29$ | $-0.35$ | $0.55 \times 0.2 = 0.11$ | $-0.24$ |
| 2 | $-0.24$ | 0.54 | 0.21 | $-0.45$ | $-0.50$ | $0.45 \times (-0.1) = -0.04$ | $-0.54$ |
| 1 | $-0.54$ | 1.29 | 0.41 | $-0.95$ | $-1.00$ | 0 | $-1.00$ |

마지막 $-1.00$ 은 $-20$° 입니다. 곧은 길 장면은 원래 값이 0 이라 network 의 출력이 $A^k \div \sqrt{1 - \bar\alpha_k}$ 입니다. 첫 표와 같은 출발점·새
noise 로 계산하면 $A^k$ 가 0.60, 0.56, 0.18, 0.19, 0.15 를 거쳐 0.00(0°)에 닿습니다.

</details>

> **오해** 출발 noise 가 양수면 언제나 $+20$° 로 갑니다.
>
> **사실** 앞쪽 단계에서 더하는 새 noise $\sigma_k z$ 가 출발점보다 크면 값이 음수 쪽으로 넘어갈 수 있어서, 어느 봉우리로 갈지는 출발점과 여러 단계의 새 noise, network 의 추정이 함께 정합니다.

**확인 문제.** 곧은 길 시연에서 $A^0 = 0$ 을 꺼냈고 $k = 3$, $\epsilon = -1$ 이 뽑혔습니다. $A^3$ 은 얼마일까요? network 가 $-0.8$ 을 출력했다면 loss 는 얼마일까요?

<details><summary>답 보기</summary>

1. $\bar\alpha_3 = 0.9 \times 0.8 \times 0.7 = 0.504$ 이므로 $k = 3$ 의 계수는 $\sqrt{\bar\alpha_3} = 0.71$, $\sqrt{1 - \bar\alpha_3} = 0.70$ 입니다
2. $A^3 = 0.71 \times 0 + 0.70 \times (-1) = -0.70$
3. loss: $\big(-1 - (-0.8)\big)^2 = (-0.2)^2 = 0.04$

</details>

## action chunk 와 prediction horizon

지금까지는 다음 제어 step 에 실행할 action 하나만 만들었는데, 제어 step 은 로봇이 action 하나를 실행하는 시간 단위입니다. step 마다 따로
sampling 하면 관측이 거의 같은 처음 몇 step 동안 $-20$° 와 $+20$° 가 반반으로 나옵니다. 다음 sampling 이 앞 step 에서 고른 쪽을 모르기
때문입니다.

![step 마다 따로 고른 경우와 chunk 로 정한 경우의 예. 왼쪽은 + − − + + − + − 가 섞여 나와 흔들리다 상자에 부딪히고, 오른쪽은 왼쪽 길 8 step 을 한 번에 정해 상자를 비켜 간다](figures/mode-switch.svg)

step 마다 따로 뽑을 때 8 step 이 모두 같은 쪽으로 나올 확률은 $2 \times 0.5^8 = 2 \div 256 \approx 0.008$ 뿐입니다.

Diffusion Policy 는 앞으로 $T_p$ step 동안의 action 을 한 덩어리로 만듭니다.

$$
A_t = (a_t,\ a_{t+1},\ \ldots,\ a_{t + T_p - 1})
$$

$t$ 는 지금의 제어 step 번호이고 $a_t$ 는 step $t$ 에 실행할 action 입니다. 이 덩어리를 **action chunk** 라고 하는데, [ACT](../act/README.md) 에서
본 action chunk 와 같습니다. 덩어리에 든 action 의 개수 $T_p$ 는 논문에서 **prediction horizon**(action prediction horizon)이라고 부르며, horizon 은
내다보는 범위라는 뜻입니다.

PushT 에서 action 하나는 손끝의 목표 위치 $(x, y)$ 이고 $T_p = 16$ 이라 chunk 하나는 숫자 32 개입니다. noise 도 같은 모양으로 32 개를 뽑고,
reverse 계산도 숫자마다 앞 절과 똑같이 합니다. 다만 network 가 32 개를 한꺼번에 보고 답을 내므로, 첫 step 이 오른쪽 길이면 나머지 step 도
오른쪽 길이라는 짝을 배울 수 있습니다.

![길이 16 인 action chunk 를 한꺼번에 denoising 하는 예. k = 5 에서는 16 개 값이 무작위로 흩어져 있다가 k = 3, 1 을 지나 k = 0 에서 오른쪽으로 비켜 가는 시연 궤적과 겹친다](figures/chunk-denoise.svg)

chunk 는 조종하던 사람이 잠깐 손을 멈춰 같은 위치 action 이 여러 step 이어지는 구간(idle action)의 영향도 덜 받습니다. 논문에 따르면 step
하나씩 action 을 만드는 LSTM-GMM 과 IBC 는 멈춤 구간을 지우지 않은 실물 데이터에서 그 멈춤까지 따라 배워 자주 멈춰 섰습니다.

멈춘 순간의 관측은 멈추기 직전과 거의 같은데 action 은 멈춤이라서, 관측 하나만 보고 만드는 policy 는 다음 step 에도 계속 멈추기 쉽습니다.
chunk 에는 멈춤 뒤에 이어지는 움직임도 함께 들어 있어서, 멈춤으로 시작한 chunk 도 뒤쪽에서는 다시 움직이는 action 이 되어 실행이 이어집니다.

관측은 최근 $T_o$ step 의 것을 넣고, $T_o$ 를 observation horizon 이라고 합니다. PushT 는 $T_o = 2$ 라서 사진 두 장을 비교해 블록이 움직인 방향을
알 수 있습니다. 논문의 부록 실험에서도 대부분의 과제에서 $T_o = 2$ 가 알맞았습니다.

<details><summary><b>심화: action 세 개짜리 chunk 의 reverse 한 단계</b></summary>

action 3 개짜리 chunk 의 $k = 5$ 단계 하나를 계산합니다. $A^5 = (0.60, 0.20, -0.30)$ 이고 network 의 출력은 $(0.54, 0.10, -0.20)$, 새 noise 는
$z = (0.3, 0, -0.1)$ 입니다.

| action | $A^5$ | network 의 출력 | $0.54 \times$ 답 | $A^5$ − 몫 | $\times 1.41$ | $0.71 \times z$ | $A^4$ |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 0.60 | 0.54 | 0.29 | 0.31 | 0.44 | 0.21 | 0.65 |
| 2 | 0.20 | 0.10 | 0.05 | 0.15 | 0.21 | 0 | 0.21 |
| 3 | $-0.30$ | $-0.20$ | $-0.11$ | $-0.19$ | $-0.27$ | $-0.07$ | $-0.34$ |

action 마다 계산은 따로 하지만, network 의 출력 세 개는 세 action 을 모두 보고 만든 값입니다.

</details>

**확인 문제.** action 하나가 관절 각도 7 개이고 $T_p = 16$ 이면 chunk 하나는 숫자 몇 개이고, noise 는 몇 개를 뽑아야 할까요?

<details><summary>답 보기</summary>

1. chunk: $16 \times 7 = 112$ 개
2. noise 는 chunk 와 같은 모양이라 112 개를 뽑습니다

</details>

## receding horizon 과 action horizon

chunk 의 action 16 개를 다 실행한 뒤에야 새 관측을 보면 그동안 바뀐 상황을 늦게 반영하게 됩니다. 그래서 Diffusion Policy 는 chunk 의 앞
$T_a$ 개만 실행하고 새 관측으로 chunk 를 다시 만듭니다. $T_a$ 를 **action horizon**(action execution horizon)이라고 하며, simulation PushT 설정의
$T_a$ 는 8 입니다. 이처럼 멀리 내다보는 계획을 세우되 앞부분만 실행하고, 내다보는 구간을 앞으로 밀며 계획을 다시 세우는 방식을 **receding
horizon** 이라고 합니다. 원래 제어 이론에서 쓰던 말이고, receding 은 로봇이 나아갈수록 내다보는 구간의 끝도 함께 멀어진다는 뜻입니다.

PushT 시연은 1초에 10 step(10 Hz)이라 step 하나가 0.1 초이고, $T_a = 8$ 이면 추론(inference)은 8 step(0.8 초)마다 한 번 합니다.

![receding horizon. step 0 에 step 0 ~ 15 를 만들어 앞 8 개만 실행하고, step 8 에 step 8 ~ 23 을 다시 만든다](figures/receding-horizon.svg)

$T_a = 1$ 이면 step 마다 새 noise 에서 출발한 chunk 의 첫 action 만 실행하므로 앞 절처럼 봉우리 사이를 오갈 수 있습니다. 반대로 $T_a = 16$ 이면
step 2 에 블록이 미끄러져도 다음 추론인 step 16 까지 1.4 초 동안 옛 계획을 실행하는데, $T_a = 8$ 이면 같은 변화를 0.6 초 뒤에 반영합니다.

논문 저자들이 시험한 과제 대부분에서는 $T_a = 8$ 이 가장 좋았고, 실물 PushT 실험에서는 $T_p = 16$, $T_a = 6$ 을 썼습니다.

LeRobot 의 설정 이름으로는 $T_p$ 가 `horizon`, $T_a$ 가 `n_action_steps`, $T_o$ 가 `n_obs_steps` 입니다. 기본값은 `horizon` 64,
`n_action_steps` 32 이고 `n_obs_steps` 는 2 입니다. 16 과 8 은 PushT 에 맞춘 값이라 기본값이 더 긴 것입니다. `n_action_steps` 32 는 10 Hz 에서
3.2 초 동안 새 관측 없이 실행한다는 뜻이라, 블록이 자주 움직이는 과제에서는 줄이는 편이 맞습니다.

<details><summary><b>심화: 공식 구현의 chunk 위치</b></summary>

공식 구현과 LeRobot 은 chunk 의 첫 action 을 가장 오래된 관측 step 에 맞춥니다. $T_o = 2$, `horizon` 16, `n_action_steps` 8 이면 step $n$ 의 추론이
만드는 chunk 는 step $n - 1$ ~ $n + 14$ 이고, 실행하는 것은 step $n$ ~ $n + 7$ 입니다. 그래서 `n_action_steps` ≤ `horizon` − `n_obs_steps` + 1 이어야
하고, 지금부터 내다보는 범위는 16 이 아니라 15 step 입니다.

</details>

[ACT](../act/README.md) 도 action chunk 를 쓰지만 실행 방식이 다릅니다. ACT 는 50 Hz 로봇에서 100 step(2 초)짜리 chunk 를 매 step 새로 만들고,
같은 step 에 대한 여러 chunk 의 예측을 오래된 예측일수록 큰 weight 로 가중 평균하는 temporal ensembling 을 씁니다. ACT 는 실행할 때 style
숫자 $z$ 를 0 으로 고정해 같은 관측이면 같은 chunk 를 만들지만, diffusion head 는 sampling 마다 다른 봉우리의 chunk 를 만들 수 있습니다. 서로 다른
봉우리의 예측을 평균하면 피하려던 평균 문제가 다시 생기므로, Diffusion Policy 는 겹친 예측을 섞지 않고 chunk 하나씩 실행합니다.

![같은 step 의 예측 +20°, −20°, +20° 를 ACT 의 temporal ensembling 은 6.67° 로 평균하고, Diffusion Policy 의 receding horizon 은 실행 중인 chunk 의 +20° 를 그대로 실행한다](figures/act-vs-dp.svg)

<details><summary><b>심화: temporal ensembling 계산</b></summary>

ACT 의 weight 는 $w_i = \exp(-m \cdot i)$ 입니다. $i$ 는 오래된 예측부터 0, 1, 2 로 센 번호이고, ACT 원 구현의 $m$ 은 0.01 입니다.

| 예측을 낸 chunk | 그 step 의 예측 | $i$ | $w_i = \exp(-0.01 \times i)$ | $w_i \times$ 예측 |
| --- | --- | --- | --- | --- |
| step $t - 2$ 의 chunk | $+20$ | 0 | 1 | 20 |
| step $t - 1$ 의 chunk | $-20$ | 1 | 0.990 | $-19.8$ |
| step $t$ 의 chunk | $+20$ | 2 | 0.980 | 19.6 |
| 합 | | | 2.970 | 19.8 |

실행할 각도는 $19.8 \div 2.970 \approx 6.67$° 라서 상자에 부딪히는 $-10$° ~ $+10$° 안에 듭니다.

</details>

**확인 문제.** 10 Hz 로봇에서 $T_p = 16$, $T_a = 4$ 로 바꾸면 추론은 몇 초마다 하고, chunk 하나에서 버리는 action 은 몇 개일까요? step 3 에 상황이
바뀌면 몇 초 뒤에 반영될까요?

<details><summary>답 보기</summary>

1. 추론 간격: 4 step 마다라 $4 \times 0.1 = 0.4$ 초
2. 버리는 action: $16 - 4 = 12$ 개
3. 추론은 step 0, 4, 8 … 에 하므로 step 3 의 변화는 step 4 에 반영됩니다. $4 - 3 = 1$ step 늦으니 0.1 초입니다

</details>

## image encoder 와 spatial softmax

논문의 Diffusion Policy 는 사진을 feature 로 바꾸는 image encoder 로 [ResNet](../resnet/README.md) 에서 본 ResNet-18 을 쓰고, pretrained weight
없이 diffusion head 의 loss 로 처음부터 함께 학습합니다. 카메라마다 encoder 를 따로 둡니다. ResNet-18 의 BatchNorm 도 GroupNorm 으로 바꾸는데,
그 이유는 [ResNet](../resnet/README.md) 에서 다룹니다.

ResNet-18 의 끝에 있는 global average pooling 은 feature map 하나마다 모든 칸의 평균 하나만 남겨서, 무엇이 있는지는 남지만 어디에 있는지는
사라집니다. 블록을 밀어야 하는 로봇에게는 블록의 위치가 중요하므로, Diffusion Policy 는 이 층을 **spatial softmax** 로 바꿉니다. spatial softmax 는
feature map 하나마다 값이 큰 칸의 위치 $(x, y)$ 를 아래 순서로 뽑습니다.

1. 모든 칸에 softmax 를 적용해 칸마다 확률을 만듭니다. 칸의 값 $s$ 마다 $e^{s}$ 를 구해 그 합으로 나누므로, 값이 클수록 확률이 크고 확률의 합은 1 입니다
2. 왼쪽 위 칸을 $(-1, -1)$, 오른쪽 아래 칸을 $(1, 1)$ 로 두고 그 사이를 고르게 나눠 칸마다 좌표를 정합니다
3. 확률을 weight 로 삼아 좌표의 가중 평균(기댓값)을 구합니다

![spatial softmax. 3×3 feature map 의 오른쪽 위 칸만 2 일 때 softmax 확률은 그 칸이 0.480 이고 나머지가 0.065 다. 확률로 좌표의 기댓값을 구하면 값이 가장 큰 칸 (1, −1) 쪽으로 끌려간 (0.415, −0.415) 가 나온다](figures/spatial-softmax.svg)

이렇게 뽑은 위치를 keypoint 라고 합니다. 사진에서 keypoint 좌표를 뽑는 이 구조(spatial softmax 와 기댓값 층)는 Levine 등(2016)의 로봇 연구에서 나왔고, Diffusion Policy 는 robomimic(Mandlekar 등, 2021)의 방식을 가져왔습니다.

LeRobot 구현은 1×1 convolution 으로 feature map 을 32 개로 줄여 keypoint 32 개를 뽑으므로 사진 한 장이 숫자 $32 \times 2 = 64$ 개가 됩니다.

<details><summary><b>심화: spatial softmax 손계산</b></summary>

3×3 feature map 이 오른쪽 위 칸만 2 이고 나머지 여덟 칸이 0 입니다.

1. softmax: $e^2 \approx 7.389$, $e^0 = 1$ 이라 합은 $7.389 + 8 = 15.389$ 이고, 오른쪽 위 칸의 확률은 $7.389 \div 15.389 \approx 0.480$, 나머지는
   $1 \div 15.389 \approx 0.065$ 씩입니다
2. $x$: 오른쪽 열($x = 1$)의 확률 합은 $0.480 + 0.065 + 0.065 = 0.610$, 왼쪽 열($x = -1$)은 $0.065 \times 3 = 0.195$ 라
   $x = 0.610 \times 1 + 0.195 \times (-1) = 0.415$
3. $y$: 위 줄($y = -1$)의 합이 0.610, 아래 줄($y = 1$)이 0.195 라 $y = 0.610 \times (-1) + 0.195 \times 1 = -0.415$

결과 $(0.415, -0.415)$ 는 값이 가장 큰 칸 $(1, -1)$ 쪽으로 끌려간 위치입니다.

</details>

저자들은 robomimic(로봇 조작 simulation 과제 모음)의 Square 과제에서 encoder 구조와 학습 방식에 따라 성공률이 어떻게 달라지는지 쟀습니다. Square 는
사각 고리를 막대에 끼우는 과제입니다.

비교한 구조는 ResNet-18, ResNet-34 와 ViT-B/16 입니다. [ViT](../vit/README.md) 는 사진을 16×16 pixel 조각으로 잘라 Transformer 에 넣는 encoder 이고,
B/16 은 Base 크기에 조각 크기 16 이라는 뜻입니다. ResNet 은 ImageNet-21k(약 2 만 1 천 종류로 사진을 나눈 dataset)로 pretraining 한 weight 를 썼고,
ViT-B/16 은 CLIP(사진과 설명 글을 짝지어 학습한 모델)으로 pretraining 한 weight 를 썼습니다. 학습 방식은 세 가지로, 처음부터 학습하거나
pretrained weight 를 고정(freeze)하거나 pretrained weight 에서 출발해 fine-tuning 합니다. fine-tuning 할 때는 encoder 의 learning rate 를
policy network 의 10 분의 1 로 두었습니다.

| encoder | 처음부터 학습 | pretrained, 고정(freeze) | pretrained 에서 fine-tuning |
| --- | --- | --- | --- |
| ResNet-18 (ImageNet-21k) | 0.94 | 0.58 | 0.92 |
| ResNet-34 (ImageNet-21k) | 0.92 | 0.40 | 0.94 |
| ViT-B/16 (CLIP) | 0.22 | 0.70 | 0.98 |

저자들은 ViT 를 처음부터 학습하면 0.22 에 그치는 것을 두고 dataset 이 작기 때문일 것이라고 보았습니다. 고정한 encoder 의 성공률이 크게 떨어진
것은 Diffusion Policy 에 필요한 사진 요약이 흔한 pretraining 방법으로 얻는 요약과 다르기 때문이라고 해석했습니다.

LeRobot 의 지금 기본값은 torchvision 의 ImageNet weight(`ResNet18_Weights.IMAGENET1K_V1`)에서 출발하는 encoder 이고 BatchNorm 을 그대로 둡니다.

`use_group_norm` 을 켠 채 pretrained weight 를 지정하면 오류가 납니다. pretrained conv weight 는 BatchNorm 이 정규화한 값을 입력으로 쓰도록
학습됐는데, GroupNorm 으로 바꾸면 다음 층에 들어가는 값이 달라지기 때문입니다. 공개 checkpoint `lerobot/diffusion_pusht` 의 설정은 이 기본값이
아니라 pretraining 없음과 GroupNorm 입니다.

> **오해** Diffusion Policy 논문은 pretrained encoder 가 나쁘다고 결론 내렸습니다.
>
> **사실** robomimic Square 에서 성공률이 크게 떨어진 것은 pretrained weight 를 고정한 경우였고, 작은 learning rate 로 fine-tuning 하면 처음부터
> 학습한 것과 비슷하거나 더 좋았습니다. CLIP 으로 pretraining 한 ViT-B/16 은 fine-tuning 으로 50 epoch(dataset 전체를 50 번 훑는 학습) 만에 0.98 에
> 도달했습니다. 실물 PushT 의 ImageNet·R3M encoder 는 논문이 고정인지 fine-tuning 인지 적지 않았고, 저자들은 처음부터 함께 학습한 encoder 가 가장
> 좋았다고 적었습니다.

**확인 문제.** 3×3 feature map 의 가운데 칸만 2 이고 나머지가 0 이면 spatial softmax 의 결과는 무엇일까요?

<details><summary>답 보기</summary>

1. 확률: 가운데 칸 0.480, 나머지 여덟 칸 0.065 씩
2. 나머지 칸은 가운데를 중심으로 좌우·위아래가 똑같이 놓여 있어서 $x$ 와 $y$ 의 기여가 서로 지워집니다
3. 가운데 칸의 좌표가 $(0, 0)$ 이라 결과는 $(0, 0)$ 입니다

</details>

## CNN denoiser 와 transformer denoiser

noise 를 맞히는 network 를 denoiser 라고 하는데, 논문은 denoiser 두 가지를 제안했습니다. 아래 그림은 `lerobot/diffusion_pusht` 설정에서 관측과
단계 번호가 숫자 260 개짜리 조건 vector 가 되어 denoiser 에 들어가는 과정입니다.

260 개는 관측 조건 132 개와 단계 번호 embedding 128 개의 합입니다. 관측 조건은 사진 한 장의 keypoint 좌표 64 개에 손끝 위치 2 개를 더한 66 개를
관측 step 둘($T_o = 2$)에 대해 모은 $66 \times 2 = 132$ 개입니다. 단계 번호 $k$ 는 숫자 하나라서, sin·cos 로 128 개 숫자로 늘린 뒤 작은 MLP 를
거쳐 128 개짜리 embedding 으로 바꿉니다. embedding 은 번호를 학습으로 정해지는 숫자 묶음으로 바꾼 것입니다.

![Diffusion Policy 의 데이터 흐름. 사진 2 장의 keypoint 와 손끝 위치를 합친 관측 조건 132 개에 단계 번호 embedding 128 개를 이어 붙이고, 이 260 개를 FiLM 으로 1D U-Net 의 모든 block 에 넣는다. U-Net 은 Aᵏ (16, 2) 를 받아 같은 모양의 noise 추정을 출력한다](figures/architecture.svg)

기본 denoiser 는 **1D convolution U-Net** 입니다. action chunk 는 시간 순서로 늘어선 값이라 kernel 을 시간축 방향으로만 움직이며 곱해 더합니다(1D convolution).
이 계산은 이웃한 시각의 값을 곱해 더하므로 한 시각에 몰린 변화가 이웃 시각으로 퍼집니다. kernel 의 weight 는 학습으로 정해지지만, 저자들은 시간축
convolution 을 쌓은 network 가 천천히 변하는 신호를 더 쉽게 만든다고 보았습니다.

![시간축 1D convolution. weight 0.25, 0.5, 0.25 인 kernel 을 한 시각씩 밀며 곱해 더하면 입력 0, 0, 4, 0, 0, 0 이 0, 1, 2, 1, 0, 0 이 된다. 한 시각에 몰린 급한 변화가 이웃 시각으로 퍼진다](figures/conv1d.svg)

U-Net 은 [DDPM](../ddpm/README.md) 에서 사진의 noise 를 맞힐 때 본 구조입니다. 여기서는 길이 16 인 시간축을 16 → 8 → 4 로 줄였다가 다시 키우고,
줄이는 쪽의 값을 같은 길이의 키우는 쪽에 이어 붙입니다(skip connection). 길이 4 에서는 kernel 하나가 chunk 의 넓은 구간을 보므로 chunk 전체가
어느 길로 가는지 같은 큰 모양이 정해지고, skip connection 은 각 step 의 세밀한 값을 되살립니다.

조건 vector 는 [RT-1](../rt1/README.md) 에서 지시
문장을 넣을 때 본 FiLM 으로 모든 block 에 들어갑니다. FiLM 은 조건 vector 로 channel 마다 곱할 수 $\gamma$ 와 더할 수 $\delta$ 를 만들어 중간 값
$h$ 를 $\gamma h + \delta$ 로 바꿉니다. 더할 수는 RT-1 강의에서 $\beta$ 로 적었지만, 이 강의에서는 noise 분산 $\beta_k$ 와 구분하려고 $\delta$ 로 적습니다.

시간축 U-Net 으로 궤적 전체를 diffusion 으로 만드는 방법은 Janner 등(2022)의 Diffuser 가 먼저 썼고,
Diffusion Policy 는 여기에 관측 조건을 FiLM 으로 넣었습니다.

**transformer denoiser**(논문의 time-series diffusion transformer)는 같은 자리에 Transformer decoder 를 씁니다. noise 가 섞인 action 16 개가 입력 token
16 개가 되고, 단계 번호 $k$ 의 embedding 이 맨 앞 token 으로 붙습니다. 공식 구현의 설정에서 각 action token 은 자기와 앞 step 의 token 만 참고하고(causal attention),
관측 embedding 은 cross-attention 으로 참고합니다. cross-attention 은 다른 묶음의 정보를 참고하는 attention 입니다. 출력 token 16 개는 각 step 의
noise 추정입니다.

![두 denoiser 의 비교. 1D convolution U-Net 은 시간축을 16, 8, 4 로 줄였다 키우며 조건을 FiLM 으로 넣는다. transformer denoiser 는 action token 16 개에 causal attention 을 쓰고 관측은 cross-attention 으로 받는다](figures/denoiser-compare.svg)

저자들은 새 과제에서는 CNN denoiser 를 먼저 써 보라고 권했는데, 대부분의 과제에서 설정을 거의 바꾸지 않아도 잘 됐기 때문입니다. 다만 action 이 시간에 따라 급하고 날카롭게 바뀌는 과제에서는 성능이 떨어졌습니다. 위치 대신 얼마나 빨리 움직일지를 보내는 속도 명령 action 이
그런 경우입니다. 저자들은 시간축 convolution 이 천천히 바뀌는 신호를 선호하기 때문이라고 짐작했는데, 앞 그림처럼 한 시각의 급한 변화가 이웃
시각으로 퍼지는 계산과 맞는 설명입니다.

transformer 는 그런 과제와 상태 숫자만 관측으로 쓰는 과제에서 좋은 결과를 보였습니다. 다만 attention dropout(학습 중 attention 값 일부를 무작위로
0 으로 만드는 비율)과 weight decay(weight 가 커지지 않도록 step 마다 줄이는 정도)의 알맞은 값이 과제마다 크게 달랐습니다.

**확인 문제.** kernel $(0.25, 0.5, 0.25)$ 를 $(2, 2, 2, 2)$ 에 적용하면 가운데 두 시각(시간 1, 2)의 출력은 얼마일까요?

<details><summary>답 보기</summary>

1. 시간 1: $0.25 \times 2 + 0.5 \times 2 + 0.25 \times 2 = 2$
2. 시간 2: 같은 계산이라 2
3. 이미 고른 값은 그대로 남습니다

</details>

## DDIM 으로 줄이는 sampling 단계

논문의 simulation 실험에서는 원래 값이 남는 몫을 cosine 곡선 모양으로 줄여 가는 cosine schedule 로 $K = 100$ 단계를 학습과 실행에 모두 썼습니다.
그런데 실물 로봇에서 sampling 할 때 network 를 100 번 쓰면, 예를 들어 network 한 번에 0.01 초가 걸리면 chunk 하나에 1 초가 걸리고 0.8 초마다 필요한
chunk 가 제때 나오지 않습니다. 그래서 실물 실험에서는 학습은 100 단계로 하고 실행할 때는 DDIM 으로 단계를 줄였습니다. 본문 3.4 절은 실물 실험에서 10 단계만 거쳐 Nvidia 3080 에서 추론 한
번에 0.1 초가 걸렸다고 보고했습니다. 부록 A.4 절과 표 7 에는 실물 과제의 실행 단계가 16 으로 적혀 있어서, 논문 안에서도 10 과 16 이 함께
나옵니다. 실물 PushT 95% 는 표 7 의 설정이라 16 단계로 얻은 결과이고, 0.1 초는 본문이 10 단계에서 보고한 값입니다.

**DDIM**(Denoising Diffusion Implicit Models)은 Song 등이 2020 년에 제안한 방법으로, DDPM 과 같은 loss 로 학습한 network 를 그대로 쓰면서 단계를
건너뛰는 식을 씁니다. 한 번 건너뛰는 계산은 아래 두 식입니다.

$$
\hat A^0 = \frac{A^k - \sqrt{1 - \bar\alpha_k}\;\epsilon_\theta(O, A^k, k)}{\sqrt{\bar\alpha_k}}, \qquad
A^{k'} = \sqrt{\bar\alpha_{k'}}\;\hat A^0 + \sqrt{1 - \bar\alpha_{k'}}\;\epsilon_\theta(O, A^k, k)
$$

첫 식은 $A^k$ 에서 noise 몫을 빼고 원래 값의 계수로 나눠 원래 값 $\hat A^0$ 을 추정하고, 둘째 식은 추정한 원래 값과 같은 noise 를 건너뛸 목표 단계
$k'$ 의 비율로 다시 섞습니다. 새 noise 를 더하지 않으므로 같은 출발점에서는 언제나 같은 결과가 됩니다. $k' = 0$ 이면 $\hat A^0$ 이 그대로 결과가
됩니다.

5 단계 schedule 에서 상자 장면의 $A^5 = 0.60$ 을 5 → 3 → 1 → 0 으로 건너뛰면 network 를 세 번만 써서 $+20$° 에 도달하지만, 5 → 2 → 0 으로 두 번만
쓰면 18.2° 에 이릅니다. $k = 2$ 에서 추정한 원래 값에는 두 봉우리의 가능성이 아직 조금 섞여 있어 1 에 못 미치는데, 그 추정이 그대로 결과가 되기
때문입니다. 단계를 너무 줄이면 이렇게 평균 쪽으로 조금 끌린 값이 남습니다.

![상자 장면 A⁵ = 0.60 에서 시작한 세 sampling 의 예. network 를 5 번 쓰는 DDPM 과 3 번 쓰는 DDIM 5→3→1→0 은 1.00 에 닿고, 2 번 쓰는 DDIM 5→2→0 은 0.91 에 닿는다](figures/ddim-jump.svg)

LeRobot 의 `lerobot/diffusion_pusht` checkpoint 설정은 `horizon`($T_p$) 16, `n_action_steps`($T_a$) 8, `n_obs_steps`($T_o$) 2 이고, `squaredcos_cap_v2`(cosine)
schedule 로 학습 단계 100 개를 씁니다. `num_inference_steps` 가 비어 있어서 sampling 때도 학습 단계 수를 따라 DDPM scheduler 로 100 단계를 모두
거칩니다. 논문처럼 줄이려면 `noise_scheduler_type` 을 DDIM 으로 바꾸고 `num_inference_steps` 를 10 으로 둡니다.

<details><summary><b>심화: cosine schedule 과 DDIM 건너뛰기 계산표</b></summary>

$K = 100$ cosine schedule 의 두 계수는 아래처럼 바뀝니다. $k = 100$ 에서 action 의 비중이 거의 0 이라 sampling 은 순수한 noise 에서 출발합니다.

| $k$ | 1 | 25 | 50 | 75 | 100 |
| --- | --- | --- | --- | --- | --- |
| $\sqrt{\bar\alpha_k}$ (action 의 비중) | 1.000 | 0.920 | 0.703 | 0.380 | 0.000 |
| $\sqrt{1 - \bar\alpha_k}$ (noise 의 비중) | 0.025 | 0.391 | 0.711 | 0.925 | 1.000 |

5 단계 schedule 에서 $k = 5, 3, 2, 1$ 의 $(\sqrt{\bar\alpha_k}, \sqrt{1 - \bar\alpha_k})$ 는 각각 (0.39, 0.92), (0.71, 0.70), (0.85, 0.53),
(0.95, 0.32) 입니다. network 의 출력은 [관측을 조건으로 받는 denoising](#관측을-조건으로-받는-denoising) 의 심화와 같은 방법으로 계산한
값입니다.

| 출발 $k$ | $A^k$ | network 의 출력 | $\hat A^0$ 계산 | $\hat A^0$ | 목표 $k'$ | $A^{k'}$ 계산 | $A^{k'}$ |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 5 | 0.60 | 0.54 | $(0.60 - 0.92 \times 0.54) \div 0.39$ | 0.26 | 3 | $0.71 \times 0.26 + 0.70 \times 0.54$ | 0.56 |
| 3 | 0.56 | 0.12 | $(0.56 - 0.70 \times 0.12) \div 0.71$ | 0.67 | 1 | $0.95 \times 0.67 + 0.32 \times 0.12$ | 0.67 |
| 1 | 0.67 | $-0.88$ | $(0.67 + 0.32 \times 0.88) \div 0.95$ | 1.00 | 0 | $\hat A^0$ 그대로 | 1.00 |

5 → 2 → 0 은 아래와 같습니다.

| 출발 $k$ | $A^k$ | network 의 출력 | $\hat A^0$ 계산 | $\hat A^0$ | 목표 $k'$ | $A^{k'}$ 계산 | $A^{k'}$ |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 5 | 0.60 | 0.54 | $(0.60 - 0.92 \times 0.54) \div 0.39$ | 0.26 | 2 | $0.85 \times 0.26 + 0.53 \times 0.54$ | 0.51 |
| 2 | 0.51 | $-0.50$ | $(0.51 + 0.53 \times 0.50) \div 0.85$ | 0.91 | 0 | $\hat A^0$ 그대로 | 0.91 |

$k = 2$ 에서 $A^2 = 0.51$ 이 $+1$ 쪽에서 왔을 가능성은 약 0.957 이라, 추정한 원래 값은 1 이 아니라 0.91 입니다. 0.91 을 되돌리면
$\frac{1.91}{2} \times 40 - 20 = 18.2$° 입니다.

</details>

> **오해** 단계를 줄이려면 network 를 다시 학습해야 합니다.
>
> **사실** DDIM 은 DDPM 과 같은 loss 로 학습한 network 를 그대로 쓰고, 실행할 때 거치는 단계와 계산식만 바꿉니다.

**확인 문제.** network 한 번에 0.02 초가 걸립니다. 100 단계와 10 단계의 추론 시간은 각각 얼마이고, 0.8 초마다 새 chunk 가 필요할 때 제때 나오는 것은 무엇일까요?

<details><summary>답 보기</summary>

1. 100 단계: $100 \times 0.02 = 2$ 초
2. 10 단계: $10 \times 0.02 = 0.2$ 초
3. 0.8 초 안에 끝나는 것은 10 단계뿐입니다

</details>

## PushT 실험

PushT 는 평면 위의 T 자 블록을 둥근 손끝으로 밀어 목표 자리에 겹치게 놓는 과제입니다. Diffusion Policy 의 저자들은 이 과제를 IBC(Implicit
Behavioral Cloning) 논문에서 가져와 썼습니다. 손끝이 블록에 닿는 곳은 한 점뿐이라, 블록을 원하는 방향으로 돌리고 옮기려면 미는 자리를 계속 바꿔야 합니다.

| 항목 | simulation PushT 설정 |
| --- | --- |
| 관측 | 96×96 카메라 사진(학습 때 84×84 로 무작위로 잘라 넣음)과 손끝의 지금 위치 $(x, y)$ |
| action | 손끝이 갈 목표 위치 $(x, y)$ |
| 시연 | 사람이 조종한 200 개 (`lerobot/pusht` 는 206 episode, 10 Hz) |
| $T_o$, $T_p$, $T_a$ | 2, 16, 8 |
| 평가 | 블록이 목표 자리를 덮은 비율(coverage) |

![PushT. 파란 원(agent)이 회색 T 블록을 밀어 초록 점선의 목표 자리에 맞추는데, 같은 장면에서 블록의 왼쪽으로도 오른쪽으로도 돌아갈 수 있다. 오른쪽 막대는 실물 PushT 의 방법별 성공률이다](figures/pusht.svg)

coverage 는 episode 하나 동안 블록이 목표 자리를 가장 많이 덮은 순간의 비율입니다. 논문은 simulation 점수의 정의를 따로 적지 않았지만, 실물 과제의
IoU 를 "최댓값이 아니라 마지막 step 에서 잰다" 고 대비해 적었으므로 simulation 쪽이 최댓값입니다. LeRobot 의 평가도 episode 의 최대 coverage 를 씁니다.

사진을 관측으로 쓰는 simulation PushT 의 coverage 는 아래와 같습니다. checkpoint 는 학습 도중 저장한 weight 이고, 값은 학습을 3 번 해서 시작 상태
50 개로 평가한 평균입니다.

| 방법 | 가장 좋은 checkpoint | 마지막 10 개의 평균 |
| --- | --- | --- |
| LSTM-GMM | 0.69 | 0.54 |
| IBC | 0.75 | 0.64 |
| Diffusion Policy (CNN) | 0.91 | 0.84 |
| Diffusion Policy (transformer) | 0.78 | 0.66 |

논문은 simulation benchmark 과제(사람 여러 명의 시연으로 학습한 mh 조건 제외)마다 (Diffusion Policy 의 최고 점수 − 기존 방법의 최고 점수) ÷ 기존 방법의 최고 점수를 구해 평균하면 46.9% 라고 보고했습니다. 평가 전체는 benchmark 4 개의 과제 15 개입니다.
이 값은 과제마다 높아진 비율을 구해 평균한 것이고, 과제 가운데에는 PushT 처럼 성공률 대신 겹친 정도를 점수로 쓰는 것도 있습니다.

실물 실험에는 UR5 로봇 팔과 숙련된 사람이 모은 시연 136 개를 썼습니다. 실물 PushT 는 simulation 보다 어려운 과제입니다.

블록을 목표 자리에 밀어 넣은 뒤에는 손끝을 따로 정해 둔 끝 구역으로 옮겨야 episode 가 끝나는데, 손끝이 카메라를 가리지 않게 하려는 규칙입니다. 블록이
목표에 얼마나 맞았는지는 IoU 로 재고, IoU 는 겹친 넓이를 두 영역을 합친 넓이로 나눈 값입니다.

IoU 는 가장 좋았던 순간이 아니라 마지막 순간에 재서, 이 값이 사람 시연에서 나온 IoU 의 최솟값보다 크면 성공으로 쳤습니다. 방법마다 같은 시작 상태
20 개로 평가했습니다.

| 방법 | 마지막 순간의 IoU | 성공률 |
| --- | --- | --- |
| 사람 시연 | 0.84 | 100% |
| Diffusion Policy (CNN, encoder 처음부터) | 0.80 | 95% |
| Diffusion Policy (CNN, 사람 영상으로 pretraining 한 R3M encoder) | 0.66 | 80% |
| Diffusion Policy (transformer, encoder 처음부터) | 0.53 | 65% |
| Diffusion Policy (CNN, ImageNet pretrained encoder) | 0.24 | 15% |
| LSTM-GMM (위치 / 속도 action) | 0.24 / 0.25 | 20% / 10% |
| IBC (위치 / 속도 action) | 0.14 / 0.19 | 0% / 0% |

R3M 은 Ego4D 라는 사람 영상 dataset 으로 pretraining 한 encoder 입니다. ImageNet 과 R3M 행의 encoder 를 고정했는지 fine-tuning 했는지는 논문에
적혀 있지 않습니다. 저자들은 R3M 이 떨리는 action 을 만들고 더 자주 멈췄으며, ImageNet 은 급하게 바뀌는 action 과 낮은 성능을 보였다고 적었습니다.

비교한 방법들의 실패는 주로 블록 밀기에서 끝 구역으로 넘어가는 순간에 났습니다. LSTM-GMM 은 20 번 가운데 8 번에서 블록 근처에서 움직이지 못하고
멈췄고, IBC 는 6 번에서 블록을 목표 자리에 다 맞추기 전에 미는 단계를 끝내고 끝 구역으로 가 버렸습니다.

LeRobot 의 `lerobot/diffusion_pusht` checkpoint 를 simulation PushT 500 episode 로 평가하면, episode 마다 가장 많이 겹쳤던 순간의 겹침 비율은
평균 0.955 이고 성공률은 65.4% 입니다(공식 구현으로 학습한 모델은 0.957 과 64.2%). 성공 기준이
최대 겹침 0.95 이상이라서, 겹침 평균이 0.955 여도 0.95 에 못 미친 episode 가 3 분의 1 쯤 됩니다.
논문 표의 0.91 과 LeRobot 의 0.955 는 학습 설정과 평가 episode 의 개수·시작 상태가 달라서 바로 비교할 수 없습니다.

**확인 문제.** 목표 자리 넓이가 100 이고 episode 동안 블록이 가장 많이 덮었을 때가 84 라면 coverage 는 얼마일까요? 이 episode 는 LeRobot 의 성공 기준을 넘을까요?

<details><summary>답 보기</summary>

1. coverage: $84 \div 100 = 0.84$
2. LeRobot 의 성공 기준은 겹침 0.95 이상이라 0.84 는 넘지 못합니다

</details>

## 핵심 질문

답을 열기 전에 자기 말로 먼저 말해 봅니다.

시연이 둘로 갈린 장면에서 MSE head 는 왜 상자에 부딪히고, diffusion head 는 무엇이 다를까요?

<details><summary>답 보기</summary>

MSE head 는 정답들의 평균을 구해서 $\pm 20$° 로 갈린 상자 장면에서 0° 를 출력하고, 그 길은 상자에 부딪힙니다. diffusion head 는 관측을 조건으로
받는 network $\epsilon_\theta(O, A^k, k)$ 로 noise 를 조금씩 걷어 내므로, sampling 할 때마다 $-20$° 근처나 $+20$° 근처의 값 하나를 출력합니다.

</details>

action 을 step 하나씩 뽑지 않고 chunk 로 만들면 무엇이 달라질까요?

<details><summary>답 보기</summary>

$T_p = 16$ 개를 한 덩어리로 만들어 chunk 안의 action 이 한 봉우리에서 나옵니다. step 마다 따로 뽑으면 8 step 이 모두 같은 쪽일 확률이 0.008 뿐입니다.

</details>

receding horizon 에서 $T_p$ 와 $T_a$ 는 각각 무엇이고, 왜 겹친 chunk 의 예측을 평균하지 않을까요?

<details><summary>답 보기</summary>

$T_p$ 는 한 번에 만드는 action 의 개수이고, $T_a$ 는 그 가운데 실행하는 앞부분의 개수입니다. 실행한 뒤 새 관측으로 chunk 를 다시 만듭니다.
겹친 예측을 평균하면 $+20$°, $-20$°, $+20$° 가 6.67° 로 섞여 피하려던 평균 문제가 다시 생기므로 chunk 하나씩 실행합니다.

</details>

CNN denoiser 와 transformer denoiser 는 어떻게 다르고, image encoder 는 왜 spatial softmax 를 쓸까요?

<details><summary>답 보기</summary>

기본 denoiser 는 조건을 FiLM 으로 넣는 1D convolution U-Net 이고, transformer denoiser 는 causal attention 과 cross-attention 을 씁니다. transformer 는
급하게 바뀌는 action 이 있는 과제에서 좋은 결과를 보였습니다. spatial softmax 는 global average pooling 이 지우는 위치 정보를 keypoint 좌표로 남깁니다.

</details>

DDIM 은 sampling 단계를 어떻게 줄이고, 그 결과는 어땠을까요?

<details><summary>답 보기</summary>

DDPM 과 같은 loss 로 학습한 network 를 그대로 쓰고 실행할 때만 단계를 건너뜁니다. 학습은 100 단계로 하고 실행은 10 ~ 16 단계로 하는데, 논문은
10 단계에서 추론 한 번이 0.1 초 걸렸다고 보고했습니다. 실물 PushT 성공률 95% 는 부록 설정표의 16 단계로 얻은 결과입니다.

</details>

Diffusion Policy 는 chunk 하나를 만들 때 network 를 10 번 이상 써서 LSTM-GMM 같은 단순한 방법보다 느리고, 논문도 이 계산량과 지연을 한계로 꼽았습니다.
또 글로 된 지시를 쓰지 않으므로 과제마다 시연을 따로 모아 학습합니다.

noise 에서 action 까지의 길을 거의 직선으로 만들어 적은 단계로 sampling 하는 방법은 [Flow Matching](../flow-matching/README.md) 에서 다룹니다.
그 방법으로 action chunk 를 만드는 head 를 사진과 글로 함께 학습한 큰 모델에 붙인 policy 는 [π0](../pi0/README.md) 에서 다루고, 실물 로봇 팔에서 시연을
모아 policy 를 실행하는 과정은 [Real Robot](../real-robot/README.md) 에서 다룹니다.

## 참고 자료

- Cheng Chi et al., [Diffusion Policy: Visuomotor Policy Learning via Action Diffusion](https://arxiv.org/abs/2303.04137) (2023) — 3 절의 denoiser·encoder,
  3.4 절의 DDIM, 4.2 절의 CNN denoiser 한계, 4.3 절의 action sequence, Table 5 의 encoder 비교, Table 6 의 실물 PushT, 부록 Table 7 ~ 8 의 설정값
- [Diffusion Policy project page](https://diffusion-policy.cs.columbia.edu/) — 실물 로봇 영상과 PushT 에서 두 길 가운데 하나를 고르는 그림
- Michael Janner et al., [Planning with Diffusion for Flexible Behavior Synthesis](https://arxiv.org/abs/2205.09991) (2022) — 시간축 1D U-Net 으로
  궤적 전체를 만드는 Diffuser
- Suraj Nair et al., [R3M: A Universal Visual Representation for Robot Manipulation](https://arxiv.org/abs/2203.12601) (2022) — 사람 영상으로
  pretraining 한 R3M encoder
- Ethan Perez et al., [FiLM: Visual Reasoning with a General Conditioning Layer](https://arxiv.org/abs/1709.07871) (2017) — FiLM 의 원 논문
- Sergey Levine et al., [End-to-End Training of Deep Visuomotor Policies](https://arxiv.org/abs/1504.00702) (2016) — spatial softmax 와 기댓값 층으로
  feature point 를 뽑는 구조
- Jiaming Song et al., [Denoising Diffusion Implicit Models](https://arxiv.org/abs/2010.02502) (2020) — 같은 network 로 단계를 건너뛰는 DDIM sampling
- Alex Nichol, Prafulla Dhariwal, [Improved Denoising Diffusion Probabilistic Models](https://arxiv.org/abs/2102.09672) (2021) — Diffusion Policy 가 쓴
  cosine noise schedule 의 출처
- 공식 구현 [real-stanford/diffusion_policy](https://github.com/real-stanford/diffusion_policy) 의
  [`conditional_unet1d.py`](https://github.com/real-stanford/diffusion_policy/blob/main/diffusion_policy/model/diffusion/conditional_unet1d.py) — FiLM 을 넣은
  1D U-Net 구현, [`transformer_for_diffusion.py`](https://github.com/real-stanford/diffusion_policy/blob/main/diffusion_policy/model/diffusion/transformer_for_diffusion.py) 와
  [transformer 설정](https://github.com/real-stanford/diffusion_policy/blob/main/diffusion_policy/config/train_diffusion_transformer_hybrid_workspace.yaml) — causal attention 과 관측 cross-attention
- LeRobot [diffusion policy 구현](https://github.com/huggingface/lerobot/tree/main/src/lerobot/policies/diffusion) 과
  [PR #3202](https://github.com/huggingface/lerobot/pull/3202) — 현재 기본값의 설정과 근거
- [lerobot/diffusion_pusht](https://huggingface.co/lerobot/diffusion_pusht) model card — PushT checkpoint 의 설정과 500 episode 평가
- [paper2video 논문 해설 영상](https://www.youtube.com/watch?v=4If_PeUrwQk) — 이 강의의 논문을 풀어 주는 영상
