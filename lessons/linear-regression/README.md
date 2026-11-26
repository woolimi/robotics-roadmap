---
id: linear-regression
title: Linear Regression
branch: core
requires: [derivatives]
hours: 2
summary: 측정 데이터에 직선을 맞추는 법으로, MSE loss, gradient descent, learning rate 와 발산, train·test, normal equation, sensor calibration 과 policy 의 action head 를 다룹니다.
papers:
  - title: "Nouvelles méthodes pour la détermination des orbites des comètes"
    authors: Adrien-Marie Legendre
    year: 1805
    url: https://www.york.ac.uk/depts/maths/histstat/legendre2.pdf
  - title: "Méthode générale pour la résolution des systèmes d'équations simultanées"
    authors: Augustin-Louis Cauchy
    year: 1847
---

# Linear Regression

```animation
linear-regression-intro
```

로봇 청소기 바퀴 motor 에 전압을 넣고 1초 동안 굴러간 거리를 재면 1 V 에서 5.5 cm, 2 V 에서 7.5 cm, 3 V 에서 10.5 cm, 4 V 에서
14.5 cm 처럼 바닥 상태에 따라 조금씩 흔들린 값(noise)이 나와서, 네 점을 모두 지나는 직선은 그을 수 없습니다. 10 cm 를 가려면 몇 V 를
넣어야 하는지 알려면 점들을 대표하는 직선 하나가 필요합니다. 컴퓨터는 수많은 직선 가운데 가장 잘 맞는 하나를 어떻게 고를까요?

linear regression 은 직선이 점들에서 벗어난 정도를 loss 라는 숫자 하나로 재고, loss 가 줄어드는 쪽으로 직선의 기울기와 절편을 조금씩
고쳐 가며 그 직선을 찾습니다. 이 계산은 센서 보정에 쓰이고, 로봇의 동작을 정하도록 학습한 모델의 마지막 층에도 들어 있습니다.

## 데이터와 모델

계산을 손으로 따라가기 쉽도록 noise 가 없는 세 점부터 시작하고, 서론의 흔들린 네 점은 [normal equation](#normal-equation) 절에서 다시
쓰겠습니다. 전압 $x$ 를 넣었을 때 1초에 움직인 거리 $y$ 를 잰 결과가 아래와 같다고 해 봅시다.

| 전압 $x$ (V) | 1 | 2 | 3 |
| --- | --- | --- | --- |
| 거리 $y$ (cm) | 5 | 8 | 11 |

전압이 1 V 늘 때마다 거리가 3 cm 씩 늘고 0 V 로 이어 보면 2 cm 라서, 세 점은 직선 $y = 3x + 2$ 위에 있습니다. 컴퓨터는 이 규칙을 모르는
채로 숫자 두 개를 비워 둔 직선을 준비하고, 데이터를 보며 그 두 숫자를 채웁니다.

$$
\hat y = w x + b
$$

$\hat y$("y hat")는 직선이 계산한 예측으로, 실제로 잰 $y$ 와 구별하려고 모자를 씌웠습니다. $w$ 는 $x$ 가 1 늘 때 예측이 얼마나 느는지를 정하는
기울기(weight)이고, $b$ 는 $x = 0$ 일 때의 예측인 절편(bias)입니다. 입력을 받아 예측을 계산하는 이런 규칙을 **모델**이라고 하고, 모델 안에서
데이터를 보고 정해야 하는 $w$, $b$ 같은 숫자를 **parameter** 라고 합니다. 데이터에 가장 잘 맞는 parameter 를 찾는 일이 학습이고, 직선 모델로 연속된
숫자를 예측하는 이 문제를 **linear regression** 이라고 부릅니다.

![왼쪽은 직선 y = 3x + 2 위에서 x 가 1 늘 때 y 가 3 느는 모습과 x = 0 일 때의 높이 2. 오른쪽은 w 와 b 를 바꾸면 직선이 달라지는 모습](figures/line-parameters.svg)

이 직선의 parameter 는 두 개뿐이고 카메라 사진을 보고 로봇 팔의 동작을 정하는 학습 모델(policy)의 parameter 는 수천만 ~ 수십억 개지만,
데이터를 보고 parameter 를 고치는 방식은 같습니다.

## MSE loss

parameter 를 아무렇게나 $w = 2$, $b = 1$ 로 정하면 예측은 $2 \times 1 + 1 = 3$, $2 \times 2 + 1 = 5$, $2 \times 3 + 1 = 7$ 로 세 점 모두
정답보다 작습니다. 점 하나에서 예측이 정답과 얼마나 다른지는 예측에서 정답을 뺀 $\hat y - y$ 로 재고, 이 값을 **오차**(residual)라고 합니다.
음수면 예측이 정답보다 작고 양수면 큽니다.

| $x$ | 정답 $y$ | 예측 $\hat y = 2x + 1$ | 오차 $\hat y - y$ | 오차의 제곱 |
| --- | --- | --- | --- | --- |
| 1 | 5 | 3 | $-2$ | 4 |
| 2 | 8 | 5 | $-3$ | 9 |
| 3 | 11 | 7 | $-4$ | 16 |

오차를 그냥 더하면 위로 빗나간 점의 오차와 아래로 빗나간 점의 오차가 서로 지워집니다. 두 점 $(1, 4)$, $(2, 2)$ 에 수평선 $\hat y = 3$ 을
대면 오차가 $-1$ 과 $+1$ 이라 합이 0 인데, 실제로는 두 점 모두 1 씩 틀렸습니다. 그래서 오차를 제곱해 부호를 없앤 뒤 평균을 내는데, 평균을 쓰면
점이 3 개든 300 개든 점 하나당 얼마나 틀렸는지로 비교할 수 있습니다. 이렇게 오차를 제곱(squared)해 평균(mean)한 값을 **MSE**(mean squared
error)라고 합니다.

$$
L = \frac{1}{N}\sum_{i=1}^{N} (\hat y_i - y_i)^2
$$

$N$ 은 점의 개수이고 $\hat y_i - y_i$ 는 $i$ 번째 점의 오차이며, $\sum_{i=1}^{N}$ 은 1 번째부터 $N$ 번째 점까지 모두 더하라는 기호입니다. 위 표에서는
제곱의 합이 $4 + 9 + 16 = 29$ 이고 점이 3 개라 $L = 29 \div 3 \approx 9.67$ 입니다. 이렇게 모델이 얼마나 틀렸는지를 숫자 하나로 나타낸
값을 **loss** 라고 하고, 학습은 loss 를 줄이는 쪽으로 parameter 를 고치는 일입니다.

![점 세 개와 직선 ŷ = 2x + 1. 점에서 직선까지의 세로 거리가 오차이고, 오차를 제곱해 평균한 값이 9.67 이다](figures/residuals.svg)

위 그림에서 정답 점(주황)과 같은 $x$ 의 예측(파랑)을 잇는 빨간 점선의 길이가 오차입니다. 직선을 바닥에 눕혀 $w = 0$, $b = 0$ 으로 하면
오차가 $-5, -8, -11$ 이고 제곱의 합이 $25 + 64 + 121 = 210$ 이라, loss 는 $210 \div 3 = 70$ 으로 커집니다.

제곱하면 오차 1 은 그대로 1 이지만 오차 10 은 100 이 되어서, 크게 빗나간 점 하나가 loss 를 크게 키우므로 직선이 그 점 쪽으로 기웁니다. 1 ~ 4 V 에서 5, 8,
11, 14 cm 를 잰 깨끗한 데이터라면 loss 가 가장 작은 직선은 $y = 3x + 2$ 입니다. 4 V 의 값이 센서 오류로 24 cm 로 찍히면 loss 가 가장 작은 직선이
$y = 6x - 3$ 으로 바뀝니다([normal equation](#normal-equation) 절에서 배우는 방법으로 구한 직선입니다).

![4 V 에서 14 cm 이어야 할 측정이 24 cm 로 잘못 찍히면 MSE 가 가장 작은 직선이 y = 3x + 2 에서 y = 6x − 3 으로 바뀐다](figures/outlier-pull.svg)

로봇 데이터에는 관절 각도를 재는 센서(encoder)의 값이 한 번 튄 경우나 사람이 조종하다 손이 미끄러진 순간처럼 크게 빗나간 점이 섞이기 쉽습니다.
오차를 제곱하지 않고 절댓값(부호를 뗀 크기)을 그대로 평균하는 방법이 L1 loss 이고, 제곱해 평균하는 MSE 는 L2 loss 라고도 합니다. L1 loss 는 크게 빗나간 점에 덜
끌려갑니다.

사람의 시연을 따라 로봇 팔을 움직이도록 학습하는 policy 인 ACT 의 논문 저자들은 관절 목표 각도(action)를 학습할 때 L2 loss 대신 L1 loss 를
썼고, L1 loss 가 action 을 더 정밀하게 학습시켰다고 보고했습니다.

> **오해** loss 는 데이터가 얼마나 나쁜지를 잽니다.
>
> **사실** 같은 세 점이라도 $(w, b)$ 를 $(0, 0)$, $(2, 1)$, $(3, 2)$ 로 바꾸면 loss 가 70, 9.67, 0 으로 바뀝니다. loss 는 지금 고른 parameter 가 이 데이터에 얼마나 안 맞는지를 잽니다.

**확인 문제.** 데이터가 두 점 $(1, 3)$, $(2, 5)$ 이고 직선이 $\hat y = x + 1$ 일 때 MSE 는 얼마일까요?

<details><summary>답 보기</summary>

| 점 | 예측 $x + 1$ | 오차 (예측 − 정답) | 오차의 제곱 |
| --- | --- | --- | --- |
| $(1, 3)$ | $1 + 1 = 2$ | $2 - 3 = -1$ | 1 |
| $(2, 5)$ | $2 + 1 = 3$ | $3 - 5 = -2$ | 4 |

제곱의 합은 $1 + 4 = 5$ 이고 점이 2 개라 MSE 는 $5 \div 2 = 2.5$ 입니다.

</details>

## parameter 에 따른 loss

데이터는 이미 재 놓아서 바뀌지 않으므로 loss 를 바꾸는 것은 $w$ 와 $b$ 뿐입니다. 그래서 loss 는 parameter 를 넣으면 숫자 하나가 나오는
함수로 보고 $L(w, b)$ 로 적습니다. 앞에서 구한 값은 $L(2, 1) \approx 9.67$ 과 $L(0, 0) = 70$ 입니다.

이 함수의 모양을 보려고 $b = 2$ 로 고정하고 $w$ 만 바꿔 봅시다. $b = 2$ 이면 예측 $wx + 2$ 에서 정답 $3x + 2$ 를 빼므로 오차가 $(w - 3) \times x$ 가 됩니다.

| $w$ | 0 | 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- | --- |
| 오차 $(w - 3)x$ | $-3, -6, -9$ | $-2, -4, -6$ | $-1, -2, -3$ | $0, 0, 0$ | $1, 2, 3$ | $2, 4, 6$ |
| loss $L(w, 2)$ | $126 \div 3 = 42$ | $56 \div 3 \approx 18.67$ | $14 \div 3 \approx 4.67$ | 0 | 4.67 | 18.67 |

![b = 2 로 고정했을 때 w 에 따른 loss 의 그래프. w = 3 에서 0 으로 가장 낮고 양쪽으로 갈수록 올라가는 U 자 모양이다](figures/loss-parabola.svg)

loss 곡선은 $w = 3$ 에서 0 으로 가장 낮은 U 자 모양입니다. $b = 2$ 일 때 loss 는 $L = \frac{14}{3}(w - 3)^2$ 입니다. 예측 $wx + b$ 에 $w$ 가 한 번만 곱해지고 loss 는 그 오차를 제곱하므로 $w$ 의 이차식이 되고,
이차식의 그래프는 늘 이렇게 아래로 볼록한 U 자입니다.

## MSE 의 gradient

parameter 가 수억 개면 표를 다 채워 바닥을 찾을 수 없지만, 지금 자리에서 parameter 를 어느 쪽으로 움직여야 loss 가 줄어드는지 알면 그쪽으로
조금씩 옮겨 갈 수 있습니다. [Derivatives & Gradients](../derivatives/README.md) 에서 본 것처럼 다른 값은 고정하고 하나만 조금 바꿨을 때의 변화율이
partial derivative 이고, parameter 마다 구한 partial derivative 를 묶은 것이 gradient 입니다.

$w = 2$, $b = 1$ 에서 $b$ 는 그대로 두고 $w$ 만 0.01 늘려 $w = 2.01$ 로 바꾸면 예측이 3.01, 5.02, 7.03 이 되고 loss 는 $9.6667$ 에서 $9.5338$ 로
$0.1329$ 줄어듭니다.

![w 를 2 에서 2.01 로 바꿨을 때 예측, 오차, loss 가 차례로 바뀌고, loss 변화 −0.1329 를 0.01 로 나누면 −13.29 가 되는 계산 흐름](figures/nudge-flow.svg)

loss 의 변화를 $w$ 를 늘린 양으로 나누면 $-0.1329 \div 0.01 \approx -13.29$ 이고, 늘리는 양을 0.001, 0.0001 로 줄이면 이 비율은 $-13.33$ 에
다가갑니다. 그래서 이 자리의 $\frac{\partial L}{\partial w}$ 는 약 $-13.33$ 인데, $w$ 를 조금 늘리면 loss 가 늘린 양의 약 13.33 배만큼
줄어든다는 뜻입니다.

gradient 는 parameter 마다 값이 하나씩 있고, 각 값은 부호로 읽습니다.

| gradient 값 | 뜻 | loss 를 줄이려면 |
| --- | --- | --- |
| $+$ (양수) | 그 parameter 를 늘리면 loss 가 커집니다 | 그 parameter 를 줄입니다 |
| $-$ (음수) | 그 parameter 를 늘리면 loss 가 줄어듭니다 | 그 parameter 를 늘립니다 |
| $0$ | 조금 바꿔도 loss 가 거의 변하지 않습니다 | 그대로 둡니다 |

값의 크기는 그 parameter 를 조금 바꿨을 때 loss 가 얼마나 크게 변하는지를 나타내는데, 앞의 U 자 곡선에서는 곡선 위 한 점의 기울기가 이
값입니다.

![b = 2 로 고정한 loss 곡선 위 세 점의 접선. w = 1, 3, 5 에서 기울기가 각각 −18.67, 0, +18.67 이다](figures/loss-curve.svg)

$w = 1$ 에서는 기울기가 $-18.67$ 이므로 $w$ 를 늘려야 loss 가 줄어듭니다. $w = 5$ 에서는 $+18.67$ 이어서 $w$ 를 줄여야 합니다. 바닥인 $w = 3$ 에서는
0 이고, 바닥에서 멀수록 기울기의 크기가 커집니다.

> **오해** $w$ 와 gradient 는 둘 다 기울기이니 같은 것입니다.
>
> **사실** $w$ 는 데이터 위에 그은 직선의 기울기이고 gradient 는 loss 곡선의 기울기라서, $w = 1$ 일 때 직선의 기울기는 1 이지만 loss 곡선의 기울기는 $-18.67$ 입니다.

gradient 는 매번 조금씩 바꿔 보지 않아도 공식으로 바로 구할 수 있습니다. $i$ 번째 점의 오차를 $e_i = \hat y_i - y_i$ 라고 하면, 오차의 제곱 $e_i^2$ 은
$e_i$ 가 변하는 양의 $2e_i$ 배로 변하고 loss 는 이 값을 $N$ 개 점에서 평균한 것이라서 $\frac{2}{N}$ 이 붙습니다.

$$
\frac{\partial L}{\partial w} = \frac{2}{N}\sum_{i=1}^{N} e_i \times x_i, \qquad
\frac{\partial L}{\partial b} = \frac{2}{N}\sum_{i=1}^{N} e_i
$$

왼쪽 식은 점마다 오차에 그 점의 $x_i$ 를 곱해 모두 더한 뒤 $\frac{2}{N}$ 을 곱하고, 오른쪽 식은 오차를 그냥 더합니다. $w$ 를 조금 늘리면
예측이 $x_i$ 배만큼 변하지만 $b$ 를 늘리면 모든 점에서 같은 양만큼 변하기 때문입니다. $w = 2$, $b = 1$ 에서는 MSE 표에서 구한 오차
$-2, -3, -4$ 를 넣습니다.

| $x$ | 오차 $e$ | $e \times x$ |
| --- | --- | --- |
| 1 | $-2$ | $-2$ |
| 2 | $-3$ | $-6$ |
| 3 | $-4$ | $-12$ |
| 합 | $-9$ | $-20$ |

$\frac{\partial L}{\partial w} = \frac{2}{3} \times (-20) \approx -13.33$ 으로 조금 바꿔 보며 잰 값과 같고, $\frac{\partial L}{\partial b} = \frac{2}{3}
\times (-9) = -6$ 입니다. 둘 다 음수라서 $w$ 와 $b$ 를 모두 키워야 하고, 직선이 세 점보다 아래에 있으니 그래프로 봐도 맞는 방향입니다.

<details><summary><b>심화: gradient 공식의 유도와 검산</b></summary>

loss 는 점마다 구한 오차 제곱의 평균이라, 점 하나의 오차 제곱을 $w$ 로 미분하는 법만 알면 됩니다. 점 $(2, 8)$ 에서 $b = 1$ 로 두면 오차는
$e = 2w + 1 - 8$ 입니다. $w$ 는 $e$ 를 바꾸고, $e$ 가 다시 $e^2$ 을 바꾸므로 두 칸으로 나눠 $w$ 를 2 에서 2.01 로 바꿔 봅니다.

| 값 | 변화 전 | 변화 후 | 변화량 |
| --- | --- | --- | --- |
| $w$ | 2 | 2.01 | $+0.01$ |
| $e$ | $2 \times 2 + 1 - 8 = -3$ | $2.01 \times 2 + 1 - 8 = -2.98$ | $+0.02$ |
| $e^2$ | $(-3)^2 = 9$ | $(-2.98)^2 = 8.8804$ | $-0.1196$ |

$w \to e$ 의 비율은 $0.02 \div 0.01 = 2$ 이고 $e \to e^2$ 의 비율은 $-0.1196 \div 0.02 = -5.98$ 이라, 둘을 곱한 $-11.96$ 이 전체 비율
$-0.1196 \div 0.01$ 과 같습니다. 이렇게 단계별 변화율을 곱해 전체 변화율을 얻는 규칙이 chain rule 입니다.

![점 (2, 8) 에서 w 를 2 에서 2.01 로 바꾸면 오차는 −3 에서 −2.98 로 0.02 늘고 오차의 제곱은 9 에서 8.8804 로 0.1196 줄어든다. 두 칸의 비율 2 와 약 −6 을 곱하면 −12 다](figures/chain-flow.svg)

공식으로 쓰면 첫 칸의 비율은 $w$ 에 곱해진 수 $x_i$ 이고 둘째 칸의 비율은 $e^2$ 의 derivative $2e$ 입니다. 이 점에서는 $x_i = 2$, $e = -3$ 이라
두 비율의 곱이 $2 \times (-6) = -12$ 이고, 숫자로 잰 $-11.96$ 에 가깝습니다. 바꾸는 양을 줄일수록 $-12$ 에 다가갑니다.

두 비율의 곱을 기호로 쓰면 아래와 같습니다.

$$
\frac{\partial}{\partial w}(w x_i + b - y_i)^2 = 2\,(w x_i + b - y_i) \times x_i
$$

이것을 $N$ 개 점에서 평균한 것이 본문의 공식입니다. $b$ 로 미분하면 첫 칸의 비율이 $x_i$ 대신 1 이라서 $2\,(w x_i + b - y_i)$ 만 남습니다.

손으로 정리한 공식은 2 를 빠뜨리거나 $x_i$ 를 잘못 곱하기 쉬워서, 조금 바꿔 본 값과 비교해 검산합니다. 한쪽으로만 늘리면 $h = 0.01$ 에서
$-13.29$ 처럼 공식과 차이가 나므로, 양쪽으로 $h$ 만큼 옮긴 두 loss 의 차이를 $2h$ 로 나누는 central difference 를 씁니다.
$L(2.01, 1) = 9.5338$, $L(1.99, 1) = 9.800467$ 이라 $(9.5338 - 9.800467) \div 0.02 \approx -13.3333$ 으로 공식과 같습니다.

$h$ 는 너무 작아도 안 되어서 보통 0.00001 근처를 씁니다. 컴퓨터는 숫자를 앞에서부터 16 자리쯤만 저장하므로, loss 70 근처에서는 저장할 수 있는
숫자의 간격이 약 $1.4 \times 10^{-14}$ 입니다. $w = b = 0$ 에서 계산하면 $h = 0.00001$ 일 때 $-36.00000000005821$ 로 공식의 $-36$ 과 소수점 아래
10 자리까지 같습니다. $h = 10^{-15}$(소수점 아래 15 번째 자리) 이면 두 loss 의 실제 차이가 $-7.2 \times 10^{-14}$ 로 저장 간격의 몇 배밖에 안 되어서,
저장하며 생기는 반올림 오차가 결과를 $-42.6$ 으로 틀어 놓습니다.

</details>

**확인 문제.** 데이터가 두 점 $(1, 3)$, $(2, 5)$ 이고 $w = 0$, $b = 0$ 일 때 $\frac{\partial L}{\partial w}$ 와 $\frac{\partial L}{\partial b}$ 는 얼마일까요?

<details><summary>답 보기</summary>

예측이 모두 0 이라 오차는 정답에 마이너스를 붙인 값입니다.

| 점 | 오차 $e$ | $e \times x$ |
| --- | --- | --- |
| $(1, 3)$ | $0 - 3 = -3$ | $-3 \times 1 = -3$ |
| $(2, 5)$ | $0 - 5 = -5$ | $-5 \times 2 = -10$ |
| 합 | $-8$ | $-13$ |

점이 2 개라 $\frac{2}{N} = 1$ 이므로 $\frac{\partial L}{\partial w} = 1 \times (-13) = -13$, $\frac{\partial L}{\partial b} = 1 \times (-8) = -8$ 입니다.

</details>

## gradient descent

gradient 의 부호를 보면 loss 가 커지는 쪽을 알 수 있으므로, parameter 를 gradient 의 반대쪽으로 조금 옮기면 loss 가 줄어듭니다. 이 일을 되풀이하는 학습
방법이 **gradient descent** 입니다.

$$
w \leftarrow w - \eta \times \frac{\partial L}{\partial w}, \qquad b \leftarrow b - \eta \times \frac{\partial L}{\partial b}
$$

화살표 $\leftarrow$ 는 오른쪽을 계산해 왼쪽에 새로 넣는다는 뜻입니다. $\eta$(eta)는 gradient 에 곱해 한 번에 움직일 크기를 정하는 양수이고
**learning rate** 라고 합니다([Derivatives & Gradients](../derivatives/README.md) 에서는 $\alpha$ 로 썼습니다). 지금 $w = 1$ 이고 gradient 가 $+5$ 라면
$\eta = 0.1$ 일 때 $1 - 0.1 \times 5 = 0.5$ 로 $w$ 가 줄고, gradient 가 $-5$ 라면 $1 - 0.1 \times (-5) = 1.5$ 로 $w$ 가 늡니다. 식에 빼기 부호가
있어서 gradient 의 반대 방향으로 움직입니다.

parameter 를 한 번 고치는 것을 update 라고 하고, 예측 → loss → gradient → update 를 한 번 거치는 것을 step 이라고 합니다. learning rate 처럼 사람이
학습 전에 정해 두는 값은 parameter 와 구별해 hyperparameter 라고 부릅니다.

Cauchy 는 1847 년 천체 궤도의 모르는 값 여섯 개를 구하려고, 식들의 제곱합을 gradient 의 반대 방향으로 조금씩 줄여 가는 이 방법을 제안했습니다.

세 점 $(1, 5)$, $(2, 8)$, $(3, 11)$ 에 직선을 맞추되 $w = b = 0$ 에서 시작해 $\eta = 0.01$ 로 학습해 봅시다. step 0 의 계산은 다음과 같습니다.

1. 예측이 모두 0 이라 오차는 $-5, -8, -11$ 입니다
2. $\frac{\partial L}{\partial w} = \frac{2}{3} \times (-5 - 16 - 33) = -36$, $\frac{\partial L}{\partial b} = \frac{2}{3} \times (-5 - 8 - 11) = -16$ 입니다
3. 첫 update 는 $w = 0 - 0.01 \times (-36) = 0.36$, $b = 0 - 0.01 \times (-16) = 0.16$ 입니다

새 parameter 로 예측부터 다시 계산하는 일을 되풀이하면 아래 표와 같습니다.

| step | $w$ | $b$ | loss | $\partial L / \partial w$ | $\partial L / \partial b$ |
| --- | --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 70 | $-36$ | $-16$ |
| 1 | 0.36 | 0.16 | 55.34 | $-32.00$ | $-14.24$ |
| 2 | 0.68 | 0.3024 | 43.75 | $-28.44$ | $-12.68$ |
| 5 | 1.4420 | 0.6425 | 21.63 | $-19.97$ | $-8.95$ |
| 20 | 2.9294 | 1.3206 | 0.68 | $-3.38$ | $-1.64$ |
| 100 | 3.1971 | 1.5519 | 0.029 | $+0.05$ | $-0.11$ |
| 1000 | 3.0226 | 1.9486 | 0.0004 | $+0.005$ | $-0.012$ |
| 3000 | 3.0002 | 1.9996 | 0.0000 | $0.0000$ | $-0.0001$ |

![step 0, 1, 5, 20 에서 직선의 모습. step 이 지날수록 파란 직선이 정답 직선 y = 3x + 2 에 다가간다](figures/gd-line-steps.svg)

![learning rate 0.01 로 학습할 때 step 에 따른 loss. 70 에서 시작해 처음 20 step 에 0.68 까지 빠르게 떨어지고 그 뒤로는 천천히 0 에 다가간다](figures/loss-history.svg)

loss 는 처음 20 step 에 70 에서 0.68 까지 빠르게 떨어진 뒤 완만해지는데, 바닥에 가까울수록 gradient 가 작아져 같은 learning rate 를 곱해도
움직이는 양이 줄기 때문입니다. 이렇게 반복할수록 parameter 가 한 값에 다가가 거의 움직이지 않게 되는 것을 **수렴**(convergence)이라고 합니다.

표를 보면 $w$ 와 $b$ 가 움직이는 정도가 다릅니다. $w$ 는 20 step 만에 2.93 까지 오고 100 step 에는 3 을 넘어 3.2 가 되지만, $b$ 는 그때도
1.55 에 머뭅니다. $\frac{\partial L}{\partial w}$ 에는 오차마다 $x_i$(1, 2, 3)가 곱해져 $w$ 쪽 gradient 가 더 크기 때문입니다.

$b$ 가 아직 작은 동안에는 직선이 점들보다 낮게 시작합니다. 낮은 자리에서 점들의 가운데 $(2, 8)$ 을 지나려면 기울기를 더 세워야 해서 $w$ 가 3 을 넘습니다. 그 뒤 $b$ 가 천천히 2 로 올라가면
$w$ 도 3 으로 내려옵니다.

처음 20 step 뒤로는 $b$ 가 2 에 천천히 다가가는 동안 loss 도 천천히 줄었습니다.

![학습 loop. 예측, loss, gradient, update 를 loss 가 충분히 작아질 때까지 되풀이한다](figures/training-loop.svg)

위 그림의 네 단계는 모델이 neural network 로 바뀌어도 그대로입니다. 데이터가 수백만 개면 step 마다 일부만 뽑은 작은 묶음(mini-batch)의 평균
gradient 로 update 하는데, 이 방법과 데이터 전체를 한 번 다 보는 단위인 epoch 는 [PyTorch Training Loop](../pytorch-mlp/README.md) 에서 다룹니다.

**확인 문제.** 두 점 $(1, 3)$, $(2, 5)$ 에서 $w = b = 0$ 이면 gradient 가 $(-13, -8)$ 입니다. $\eta = 0.1$ 로 한 step 뒤의 $w$ 와 $b$ 는 얼마일까요?

<details><summary>답 보기</summary>

| parameter | 고치기 전 | $-\eta \times$ gradient | 고친 뒤 |
| --- | --- | --- | --- |
| $w$ | 0 | $-0.1 \times (-13) = +1.3$ | 1.3 |
| $b$ | 0 | $-0.1 \times (-8) = +0.8$ | 0.8 |

gradient 가 둘 다 음수라 두 parameter 가 모두 커졌습니다.

</details>

## learning rate 의 크기

learning rate 의 효과는 parameter 가 하나인 loss $L(w) = w^2$ 에서 잘 보입니다. 바닥은 $w = 0$ 이고 gradient 는 $2w$ 라서, update 는
$w \leftarrow w - \eta \times 2w = (1 - 2\eta)\,w$ 이고 update 할 때마다 $w$ 에 같은 수 $1 - 2\eta$ 가 곱해집니다. $w = 1$ 에서 시작해 $\eta$ 를
세 가지로 바꿔 보면 아래와 같습니다.

| $\eta$ | 곱해지는 수 $1 - 2\eta$ | step 0 ~ 4 의 $w$ | 움직임 |
| --- | --- | --- | --- |
| 0.1 | 0.8 | $1, 0.8, 0.64, 0.512, 0.41$ | 한쪽에서 0 으로 다가갑니다 |
| 0.75 | $-0.5$ | $1, -0.5, 0.25, -0.125, 0.0625$ | 0 을 넘나들며 다가갑니다 |
| 1.5 | $-2$ | $1, -2, 4, -8, 16$ | 넘나들 때마다 더 멀리 튑니다 |

![L(w) = w² 에서 learning rate 0.1, 0.75, 1.5 일 때 w 가 움직이는 모습. 0.1 은 한쪽에서 다가가고, 0.75 는 0 을 넘나들며 다가가고, 1.5 는 넘나들며 멀어진다](figures/lr-number-line.svg)

곱해지는 수의 절댓값(부호를 뗀 크기)이 1 보다 작으면 $w$ 가 0 으로 다가가고, 1 보다 크면 $w$ 의 크기가 끝없이 커집니다. $\eta = 1.5$ 에서는 멀어진
자리일수록 경사가 가팔라 gradient 가 커지고, 커진 gradient 에 같은 learning rate 를 곱하므로 다음 update 에서 더 멀리 움직입니다. 반복할수록 값이 끝없이 커지는 것을
**발산**(divergence)이라고 합니다. $L = w^2$ 에서는 $\eta$ 가 1 을 넘어 곱해지는 수가 $-1$ 보다 작아질 때 발산합니다.

loss 가 더 가파른 $L(w) = a w^2$ ($a$ 는 양수)이면 gradient 가 $2aw$ 라서 곱해지는 수는 $1 - 2a\eta$ 입니다. 이 수가 $-1$ 보다 작아지는 $\eta > 1 / a$ 에서
발산하므로, $a = 2$ 이면 상한이 0.5 이고 $a = 10$ 이면 0.1 입니다. loss 곡선이 가파를수록 쓸 수 있는 learning rate 의 상한이 낮아집니다.

세 점의 MSE 에서도 같은 일이 일어납니다. 이 데이터에서 $\eta = 0.1$ 이면 첫 step 에 $w = 0 - 0.1 \times (-36) = 3.6$ 으로 정답 3 을 조금
넘었다가 돌아오며 수렴하고, 0.17 이면 크게 넘나들면서도 수렴합니다. 상한은 약 0.18 이고(뒤 절의 심화에서 계산합니다), 이를 넘는 $\eta = 0.2$ 에서는 loss 가
70, 103.92, 154.29, 229.10 으로 step 마다 커집니다.

<details><summary><b>심화: η = 0.2 로 발산하는 step</b></summary>

| step | $w$ | $b$ | loss | $\partial L / \partial w$ |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 70 | $-36$ |
| 1 | 7.2 | 3.2 | 103.92 | $+44$ |
| 2 | $-1.6$ | $-0.64$ | 154.29 | $-53.49$ |
| 3 | 9.10 | 4.10 | 229.10 | $+65.30$ |
| 4 | $-3.96$ | $-1.62$ | 340.18 | $-79.47$ |

첫 step 에서 $w = 0 - 0.2 \times (-36) = 7.2$, $b = 0 - 0.2 \times (-16) = 3.2$ 가 되면 예측이 10.4, 17.6, 24.8 로 정답보다 5.4, 9.6, 13.8 크고
loss 는 $(29.16 + 92.16 + 190.44) \div 3 = 103.92$ 로 오히려 커집니다. 그 뒤 $w$ 는 정답 3 의 양쪽을 오가며 점점 멀리 튀고 gradient 도 부호를 바꾸며
커집니다.

</details>

![loss 곡선 위의 gradient descent. learning rate 가 작으면 가장 낮은 점으로 다가가고, 크면 가장 낮은 점을 넘어 점점 멀어진다](figures/gd-steps.svg)

$\eta = 0.2$ 로 계속 계산하면 1782 step 째에 loss 가 컴퓨터가 담을 수 있는 가장 큰 수(309 자리쯤 되는 수)를 넘어 inf(infinity)가 되고, 그 뒤 inf 끼리
빼는 계산이 나오면 nan(not a number)이 됩니다. 학습 기록에서 loss 가 step 마다 커지거나 inf, nan 이 보이면 learning rate 부터 줄여 봅니다.

> **오해** learning rate 가 크면 한 번에 많이 움직이니 빨리 배웁니다.
>
> **사실** $L = w^2$ 에서 $\eta = 0.75$ 이면 세 step 뒤 $w$ 의 크기가 0.125 로 $\eta = 0.1$ 일 때의 0.512 보다 0 에 가깝지만, $\eta = 1.5$ 이면 $w$ 가 아예 멀어집니다.
> learning rate 를 키우면 어느 선까지는 빨라지다가 그 선을 넘으면 발산합니다.

**확인 문제.** $L(w) = 2w^2$ 이고 $\eta = 0.6$ 이면 update 마다 곱해지는 수는 얼마이고, $w$ 는 어떻게 움직일까요?

<details><summary>답 보기</summary>

$a = 2$ 이므로 곱해지는 수는 $1 - 2 \times 2 \times 0.6 = 1 - 2.4 = -1.4$ 입니다. 크기가 1 보다 크고 음수라 부호를 바꾸며 멀어지는데, $w = 1$ 에서
시작하면 $1 \to -1.4 \to 1.96$ 입니다. 상한 $1 / a = 0.5$ 보다 $\eta$ 가 크기 때문입니다.

</details>

## 입력의 크기와 standardization

learning rate 의 상한은 데이터에 따라서도 달라집니다. $b = 2$ 로 고정하고 직선의 MSE 를 $w$ 하나만의 함수로 보면 $a (w - 3)^2$ 꼴입니다. 이
$a$ 는 입력의 제곱 $x_i^2$ 의 평균이라서, 입력이 커질수록 loss 곡선이 가파르고 상한이 낮습니다. 세 점의 입력을 10 배인 10, 20, 30 으로 바꾸면
$x_i^2$ 의 평균이 100 배가 되어 상한이 약 0.18 에서 0.002 로 떨어집니다. 그래서 원래 데이터에서 잘 수렴하던 $\eta = 0.01$ 로도 첫 step 에 loss 가
70 에서 약 4840 으로 커지며 발산합니다.

<details><summary><b>심화: 입력의 크기가 상한을 정하는 식</b></summary>

$b = 2$ 로 고정하면 오차가 $(w - 3) \times x_i$ 이므로 모든 점에 공통인 $(w - 3)^2$ 을 앞으로 묶어 낼 수 있습니다.

$$
L(w) = \frac{1}{N}\sum_{i=1}^{N} \big((w - 3)\,x_i\big)^2 = \frac{x_1^2 + x_2^2 + \cdots + x_N^2}{N} \times (w - 3)^2
$$

세 점에서는 $a = (1 + 4 + 9) \div 3 = 14 / 3$ 이라 상한이 $1 / a = 3 / 14 \approx 0.21$ 입니다. 이 값은 $b$ 를 고정했을 때의 상한이고,
$w$ 와 $b$ 를 함께 고치면 상한이 약 0.18 로 조금 낮아집니다.

1. 두 parameter 를 함께 고칠 때 loss 의 가파른 정도는 행렬 $\begin{bmatrix} 28/3 & 4 \\ 4 & 2 \end{bmatrix}$ 로 나옵니다. 각 값은 $\frac{2}{3}$ 에 $\sum x_i^2 = 14$, $\sum x_i = 6$, 점의 개수 3 을 곱한 것입니다
2. 이 행렬의 eigenvalue(행렬이 vector 를 늘이는 배수) 가운데 큰 값은 $\frac{34/3 + \sqrt{(34/3)^2 - 4 \times 8/3}}{2} \approx 11.09$ 이고, 이 값이 $b$ 를 고정했을 때의 $2a = 28/3 \approx 9.33$ 자리에 들어갑니다
3. 가장 가파른 방향에서 update 마다 곱해지는 수는 $1 - 11.09\eta$ 이고, 이 수가 $-1$ 보다 작아지는 $\eta > 2 / 11.09 \approx 0.18$ 에서 발산합니다

입력이 10 배면 $a$ 가 100 배라서 상한도 대략 100 분의 1 이 됩니다.

</details>

로봇 데이터에서는 이 차이가 훨씬 큽니다. Dynamixel XM430-W350 의 encoder 는 한 바퀴를 4096 눈금으로 재므로, 관절 각도를 radian 대신 encoder
눈금 수로 넣으면 입력이 $4096 / (2\pi) \approx 652$ 배가 되고 $x_i^2$ 의 평균은 약 42 만 배가 됩니다. 같은 모델이라도 단위 하나 때문에 learning
rate 를 42 만 분의 1 로 줄여야 합니다.

그래서 학습 전에 입력에서 평균을 빼고 흩어진 정도(표준편차)로 나눠 평균 0, 표준편차 1 로 맞추고, 이것을 **standardization** 이라고 합니다.
로봇 학습 라이브러리 LeRobot 의 ACT 도 기본 설정에서 카메라 영상, 관절 상태, action 을 모두 dataset 의 평균과 표준편차로 이렇게 바꾼 뒤 학습합니다.

loss 를 평균이 아니라 합으로 정의해도 같은 문제가 생깁니다. 오차 제곱의 합(sum)은 평균에 점의 개수 $N$ 을 곱한 값이라 바닥의 위치는 그대로지만
gradient 도 $N$ 배가 되어서, sum 에 learning rate $\eta$ 를 쓰는 것은 mean 에 $N\eta$ 를 쓰는 것과 같습니다. mean 을 쓰면 데이터 수나 mini-batch
크기를 바꿔도 같은 learning rate 를 쓸 수 있어서, PyTorch 의 `MSELoss` 도 기본값이 평균(`reduction='mean'`)입니다.

<details><summary><b>심화: mean 과 sum 의 step 비교</b></summary>

![learning rate 0.01 로 한 step 움직인 거리. mean 으로는 점이 3 개든 6 개든 0.36 이고, sum 으로는 점 3 개에서 1.08 이고 6 개에서 2.16 이다](figures/mean-sum-step.svg)

위 그림은 세 점에서 $w = b = 0$ 일 때 $\eta = 0.01$ 로 한 step 움직인 거리입니다. mean 의 gradient 는 $\frac{2}{3} \times (-54) = -36$ 이고 sum 의 gradient 는
$2 \times (-54) = -108$ 이라 sum 이 3 배 멀리 갑니다. 같은 세 점을 두 번씩 넣어 6 개로 만들면 mean 의 gradient 는 그대로인데 sum 의 gradient 는 두
배가 됩니다. $\eta = 0.1$ 을 쓰면 mean 은 $w$ 가 3.6, 3.2, 3.24 로 수렴하지만, sum 은 mean 의 $\eta = 0.3$ 과 같아서 상한 0.18 을 넘어 10.8,
$-14.4$, 44.2 로 발산합니다.

</details>

**확인 문제.** 입력을 1, 2, 3 에서 2, 4, 6 으로 바꾸면 $x_i^2$ 의 평균은 몇 배가 되고, learning rate 상한은 대략 어떻게 될까요?

<details><summary>답 보기</summary>

$x_i^2$ 은 4, 16, 36 이고 평균은 $56 / 3$ 이라 원래 $14 / 3$ 의 4 배입니다. loss 곡선이 4 배 가팔라지므로($a$ 가 4 배) 상한 $1 / a$ 는 대략 4 분의 1 로
낮아집니다.

</details>

## normal equation

loss 의 바닥에서는 gradient 가 0 이므로, gradient 공식을 0 으로 놓고 $w$, $b$ 를 바로 풀 수도 있습니다. MSE 의 gradient 는 $w$, $b$ 의 일차식이라
0 으로 놓으면 연립방정식 두 개가 나오는데, 이 식들을 **normal equation** 이라고 합니다. 세 점 $(1, 5)$, $(2, 8)$, $(3, 11)$ 에서는 두 식이
$\frac{14}{3} w + 2b = 18$ 과 $2w + b = 8$ 이 되고, 풀면 gradient descent 가 수천 step 에 걸쳐 다가간 $(3, 2)$ 가 한 번에 나옵니다.

오차 제곱의 합을 가장 작게 하는 parameter 를 고르는 이 방법을 least squares(최소제곱법)라고 합니다. Legendre 는 1805 년 혜성 궤도 계산법을 다룬 책의
부록에서, 관측으로 얻은 식이 모르는 값보다 많아 모든 오차를 0 으로 만들 수 없을 때 이 방법을 쓰자고 처음 제안했습니다.

[Vectors & Matrices](../vectors-matrices/README.md) 에서 본 행렬로도 쓸 수 있습니다. 세 점에서는 점마다 $x_i$ 와 1 을 한 행에 적은 행렬 $A$ 와
정답 vector $\mathbf{y}$ 가 아래와 같고, parameter vector $\boldsymbol\theta = (w, b)$ 를 곱한 $A\boldsymbol\theta$ 가 세 점의 예측 $w + b$, $2w + b$, $3w + b$ 입니다.

$$
A = \begin{bmatrix} 1 & 1 \\ 2 & 1 \\ 3 & 1 \end{bmatrix}, \qquad
\mathbf{y} = \begin{bmatrix} 5 \\ 8 \\ 11 \end{bmatrix}
$$

오차 vector $\mathbf{e} = A\boldsymbol\theta - \mathbf{y}$ 에 $A^\top$ 을 곱하면 첫째 성분은 $\sum x_i e_i$ 이고 둘째 성분은 $\sum e_i$ 라서, 앞의 gradient 공식에서
$\frac{2}{N}$ 을 뺀 두 합과 같습니다. gradient 가 0 이려면 이 곱이 0 이어야 하므로, normal equation 은 아래와 같습니다.

$$
A^\top A\,\boldsymbol\theta = A^\top \mathbf{y}
$$

식이 모르는 값보다 많아 $A\boldsymbol\theta = \mathbf{y}$ 를 정확히 맞출 수 없을 때도 이 식은 답을 줍니다. 그 답이 오차 제곱의 합을 가장 작게 합니다.

서론의 흔들린 네 점 $(1, 5.5)$, $(2, 7.5)$, $(3, 10.5)$, $(4, 14.5)$ 는 직선 $3x + 2$ 의 값 5, 8, 11, 14 에 noise $\pm 0.5$ 를 섞어
만든 예로, 풀면 $w = 3$, $b = 2$ 가 나옵니다. 이 직선에서도 오차가 $-0.5, +0.5, +0.5, -0.5$ 로 남아 가장 작은 loss 는 0.25 입니다. 이 예에서는 noise 가
위아래로 고르게 섞여 답이 원래 직선과 같았지만, 보통은 답이 원래 직선에서 조금 벗어나고 점이 많을수록 가까워집니다.

서론의 질문에는 이 직선으로 답합니다. 10 cm 는 $3x + 2 = 10$ 이라서 $x = 8/3 \approx 2.67$ V 를 넣으면 됩니다.

식을 바로 풀 수 있는데도 학습에 gradient descent 를 쓰는 이유는 다음과 같습니다.

- normal equation 은 gradient 가 parameter 의 일차식일 때만 나옵니다. neural network 는 parameter 끼리 곱해지는 단계를 여러 번 거쳐서 gradient 를
  0 으로 놓은 식을 풀 방법이 없습니다
- parameter 가 $d$ 개면 $A^\top A$ 는 $d \times d$ 행렬이고 이 식을 푸는 계산량은 대략 $d^3$ 에 비례합니다. $d = 100{,}000$ 이면 행렬의 숫자만 100 억 개인데,
  gradient descent 는 step 마다 숫자 $d$ 개짜리 gradient 만 있으면 됩니다

직선처럼 작은 문제에서는 normal equation 의 답을 gradient descent 의 검산에도 씁니다. 같은 데이터에서 두 답이 여러 자리까지 같으면 gradient
공식, update 식, learning rate 가 모두 제대로 정해졌다고 볼 수 있습니다.

<details><summary><b>심화: normal equation 의 유도와 풀이</b></summary>

$\frac{\partial L}{\partial w} = \frac{2}{N}\sum (w x_i + b - y_i)\,x_i = 0$ 에서 양변에 $\frac{N}{2}$ 을 곱하고 괄호를 풀어 모두 더하면
$w \sum x_i^2 + b \sum x_i - \sum x_i y_i = 0$ 입니다. $N$ 으로 나누면 각 합이 평균이 되어 $w\,\overline{x^2} + b\,\bar x = \overline{xy}$ 입니다. 기호
위의 막대는 평균이라는 뜻으로 $\bar x$ 는 $x_i$ 의 평균, $\overline{x^2}$ 은 $x_i^2$ 의 평균, $\overline{xy}$ 는 $x_i y_i$ 의 평균입니다.
$\frac{\partial L}{\partial b} = 0$ 도 같은 순서로 정리하면 $b$ 가 점마다 한 번씩 $N$ 번 더해져 $w\,\bar x + b = \bar y$ 가 됩니다.

| 평균 | 세 점 | 흔들린 네 점 |
| --- | --- | --- |
| $\bar x$ | $(1 + 2 + 3) \div 3 = 2$ | $(1 + 2 + 3 + 4) \div 4 = 2.5$ |
| $\overline{x^2}$ | $(1 + 4 + 9) \div 3 = 14/3$ | $(1 + 4 + 9 + 16) \div 4 = 7.5$ |
| $\bar y$ | $(5 + 8 + 11) \div 3 = 8$ | $(5.5 + 7.5 + 10.5 + 14.5) \div 4 = 9.5$ |
| $\overline{xy}$ | $(5 + 16 + 33) \div 3 = 18$ | $(5.5 + 15 + 31.5 + 58) \div 4 = 27.5$ |

세 점의 식 $\frac{14}{3} w + 2b = 18$, $2w + b = 8$ 은 다음 순서로 풉니다.

1. 둘째 식에서 $b = 8 - 2w$
2. 첫째 식에 넣으면 $\frac{14}{3} w + 16 - 4w = 18$ 이고, 정리하면 $\frac{2}{3} w = 2$ 라서 $w = 3$
3. $b = 8 - 2 \times 3 = 2$

흔들린 네 점의 식은 $7.5w + 2.5b = 27.5$, $2.5w + b = 9.5$ 입니다. 둘째 식에서 $b = 9.5 - 2.5w$ 를 첫째 식에 넣으면 $7.5w + 23.75 - 6.25w = 27.5$ 이고,
정리하면 $1.25w = 3.75$ 라서 $w = 3$, $b = 9.5 - 7.5 = 2$ 입니다.

앞의 $A$ 로 계산하면 세 점의 $A^\top A$ 와 $A^\top \mathbf{y}$ 는 아래와 같습니다.

$$
A^\top A = \begin{bmatrix} 14 & 6 \\ 6 & 3 \end{bmatrix}, \qquad
A^\top \mathbf{y} = \begin{bmatrix} 54 \\ 24 \end{bmatrix}
$$

$A^\top A\,\boldsymbol\theta = A^\top \mathbf{y}$ 의 두 줄 $14w + 6b = 54$, $6w + 3b = 24$ 는 위의 평균 식에 3 을 곱한 것과 같습니다. gradient 도 같은
행렬로 $\nabla L = \frac{2}{N} A^\top (A\boldsymbol\theta - \mathbf{y})$ 라서, $w = b = 0$ 이면 $\frac{2}{3} \times (-54, -24) = (-36, -16)$ 입니다.
normal equation 은 이 gradient 를 0 으로 놓은 식입니다.

</details>

**확인 문제.** 두 점 $(1, 3)$, $(2, 5)$ 에서 normal equation 을 풀어 $w$ 와 $b$ 를 구해 봅시다.

<details><summary>답 보기</summary>

평균은 $\bar x = 1.5$, $\overline{x^2} = (1 + 4) \div 2 = 2.5$, $\bar y = 4$, $\overline{xy} = (3 + 10) \div 2 = 6.5$ 라서 식은 $2.5w + 1.5b = 6.5$ 와
$1.5w + b = 4$ 입니다.

1. 둘째 식에서 $b = 4 - 1.5w$
2. 첫째 식에 넣으면 $2.5w + 6 - 2.25w = 6.5$ 이고, 정리하면 $0.25w = 0.5$ 라서 $w = 2$
3. $b = 4 - 1.5 \times 2 = 1$

두 점은 직선 $y = 2x + 1$ 위에 있습니다.

</details>

## train loss 와 test loss

loss 가 작다고 좋은 모델인 것은 아닙니다. 흔들린 네 점에 직선 $3x + 2$ 를 맞추면 loss 가 0.25 인데, 곡선 $\hat y = 0.5x^2 + 0.5x + 4.5$ 는 네 점을
모두 정확히 지나서 loss 가 0 입니다($x = 2$ 이면 $2 + 1 + 4.5 = 7.5$). 그런데 5 V 에서 새로 잰 거리가 17.5 cm 였다고 해 봅시다.

| 모델 | 네 점의 loss | 5 V 의 예측 | 5 V 의 오차 | 5 V 의 오차 제곱 |
| --- | --- | --- | --- | --- |
| 직선 $3x + 2$ | 0.25 | $15 + 2 = 17$ | $-0.5$ | 0.25 |
| 곡선 $0.5x^2 + 0.5x + 4.5$ | 0 | $12.5 + 2.5 + 4.5 = 19.5$ | $+2.0$ | 4 |

![train 점 네 개에서 직선 3x + 2 의 loss 는 0.25 이고, 네 점을 모두 지나는 곡선의 loss 는 0 이다. 처음 보는 5 V 에서 잰 값을 17.5 cm 로 정한 예에서 직선은 17 로 예측해 오차 제곱이 0.25 이고, 곡선은 19.5 로 예측해 오차 제곱이 4 다](figures/overfit-extrapolate.svg)

곡선은 데이터에 섞인 noise 까지 따라가도록 휘었는데, 같은 noise 가 새 측정에서 다시 나오지는 않으므로 그 휨이 오히려 오차가 됩니다. 학습에 쓴 데이터를
**train set** 이라고 하고, 학습에 쓰지 않고 성능을 재는 데만 쓰는 데이터를 **test set** 이라고 합니다. train set 에는 아주 잘 맞지만 처음 보는
데이터에서 성능이 떨어지는 현상은 **overfitting** 이라고 하는데, 모델이 규칙을 배우지 못하고 학습 데이터를 외웠을 때 생깁니다.

로봇에서는 이 차이가 데이터를 잰 범위 밖에서 드러납니다. 1 ~ 4 V 에서 맞춘 곡선은 그 안에서는 직선과 비슷하지만, 5 V 에서는 19.5 cm 로 예측해
실제 17.5 cm 에서 2 cm 벗어나고 직선은 17 cm 로 0.5 cm 만 벗어납니다. 그래서 모델의 성능은 학습에 쓰지 않은 데이터, 그중에서도 로봇이 실제로 쓸 범위의 데이터로 잽니다. 데이터를
train·validation·test 세 묶음으로 나누는 법과 학습이 길어지며 overfitting 이 생기는 모습은 [PyTorch Training Loop](../pytorch-mlp/README.md) 에서
다룹니다.

> **오해** train loss 가 0 이면 완벽한 모델입니다.
>
> **사실** 휘어질 수 있는 모델은 noise 까지 따라가 train loss 를 0 으로 만들 수 있습니다. 위 곡선도 train loss 는 0 이지만 5 V 에서의 오차 제곱이 직선의 16 배입니다.

**확인 문제.** 어떤 모델의 train loss 가 0.01, test loss 가 3.2 이고, 다른 모델은 train loss 0.3, test loss 0.35 입니다. 로봇에 올릴 모델은 어느 쪽이고,
첫째 모델에서 일어난 일은 무엇일까요?

<details><summary>답 보기</summary>

처음 보는 데이터에서 덜 틀리는 둘째 모델을 씁니다. 첫째 모델은 train loss 가 test loss 보다 수백 배 작아서 학습 데이터의 noise 까지 외운
overfitting 으로 보이고, 둘째 모델은 두 loss 가 비슷해서 학습한 규칙이 새 데이터에도 맞습니다.

</details>

## 로봇에서의 linear regression

linear regression 은 센서와 motor 의 숫자를 실제 단위로 바꾸는 보정(calibration)에 자주 쓰이고, 학습한 policy 의 마지막 층에도 들어 있습니다.

![왼쪽은 XM430-W350 사양의 stall 점 세 개에 원점을 지나는 직선을 맞춰 얻은 torque constant 1.79 N·m/A 이고, 오른쪽은 예로 정한 표식 세 개의 pixel 좌표 151, 198, 251 에 맞춘 직선 500 pixel/m × X + 100 이다](figures/robot-fits.svg)

[Vectors & Matrices](../vectors-matrices/README.md) 의 표식 예를 이어서 camera 의 pixel 축척을 구해 봅시다. 그 강의에서는 표식 두 개로 식 두 개를
세워 pixel 좌표 $= sX + c$ 의 $s$ 와 $c$ 를 정확히 풀었습니다. 표식을 $X = 0.1, 0.2, 0.3$ m 세 곳에 두고 pixel 좌표를 151, 198, 251 로 읽었다고
하면 모르는 값은 둘인데 식이 셋이라 세 식을 모두 맞추는 답이 없습니다. normal equation 으로 풀면 $s = 500$ pixel/m, $c = 100$ pixel
이고 세 표식의 오차는 $-1, +2, -1$ pixel 입니다. 표식을 많이 둘수록 한 표식을 잘못 읽어도 답이 덜 흔들립니다.

motor 의 torque constant 는 torque 를 전류로 나눈 비율입니다. ROBOTIS 의 XM430-W350 사양에 따르면 motor 가 멈춘 채 만들 수 있는 가장 큰 torque
인 stall torque 는 11.1 V 에서 3.8 N·m(전류 2.1 A)이고, 12 V 에서 4.1 N·m(2.3 A)이며, 14.8 V 에서 4.8 N·m(2.7 A)입니다. 전류 0 이면 torque 도 0 이라고 보고 parameter 하나짜리
모델 $\tau = k\,I$ 를 맞춥니다. loss $\frac{1}{N}\sum (k I_i - \tau_i)^2$ 의 gradient 는 $\frac{2}{N}\sum (k I_i - \tau_i)\,I_i$ 이고, 0 으로 놓으면
$k \sum I_i^2 = \sum I_i \tau_i$ 라서 $k = \sum I_i \tau_i \div \sum I_i^2$ 입니다. 세 점의 값을 넣으면 아래와 같습니다.

$$
k = \frac{2.1 \times 3.8 + 2.3 \times 4.1 + 2.7 \times 4.8}{2.1^2 + 2.3^2 + 2.7^2} = \frac{30.37}{16.99} \approx 1.79 \text{ N·m/A}
$$

이 servo 에서는 지금 흐르는 전류를 단위가 약 2.69 mA 인 정수로 읽을 수 있어서, 읽은 값이 300 이면 전류는 $300 \times 2.69 \approx 807$ mA
이고 torque 는 $1.79 \times 0.807 \approx 1.44$ N·m 로 어림할 수 있습니다. gripper 가 물체를 얼마나 세게 쥐었는지나 팔이 어딘가에 부딪혀 평소보다
큰 torque 를 만드는지도 이렇게 전류로 짐작합니다. 다만 사양의 세 점은 멈춘 상태의 값이라, 정확히 쓰려면 알려진 무게를 매달아 직접 잰 점들로 다시 맞춥니다.

policy 의 마지막 층도 linear regression 과 같은 꼴입니다. LeRobot 의 ACT 에서는 앞쪽 층들이 카메라 사진과 관절 상태를 숫자 512 개
$h_1, \ldots, h_{512}$ 로 요약하고, 이 숫자는 학습으로 정해지는 중간 값입니다. 마지막 층은 이 숫자들로 관절마다 목표 각도를 계산하는데, 관절 하나의 식만 뽑아 쓰면 다음과 같습니다.

$$
\hat a = w_1 h_1 + w_2 h_2 + \cdots + w_{512} h_{512} + b
$$

입력마다 weight 를 곱해 더하는 이런 층을 linear 층이라고 하고, 관절 목표 각도(action)를 계산하는 마지막 층이라서 action head 라고 부릅니다.
motor 가 6 개인 SO-101 팔이면 이런 식이 6 개입니다. 입력이 전압 하나에서 숫자 512 개로 늘었을 뿐 $wx + b$ 와 같은 계산이라, 학습도 시연 데이터의 관절 목표와의
오차로 loss 를 만들어 gradient 로 weight 를 고치는 방식입니다. 다만 ACT 는 입력 $h$ 를 만드는 앞쪽 층도 함께 학습하고, 앞에서 본 대로 MSE 가 아니라 L1 loss 를 씁니다.

**확인 문제.** 어떤 servo 에서 (전류 1 A, torque 2 N·m), (전류 2 A, torque 3.6 N·m) 를 쟀습니다. 원점을 지나는 직선 $\tau = kI$ 로 맞춘 $k$ 는 얼마일까요?

<details><summary>답 보기</summary>

$k = \sum I_i \tau_i \div \sum I_i^2$ 에 넣습니다.

1. 분자: $1 \times 2 + 2 \times 3.6 = 2 + 7.2 = 9.2$
2. 분모: $1^2 + 2^2 = 5$
3. $k = 9.2 \div 5 = 1.84$ N·m/A

$k$ 는 두 점 각각의 비율 2 와 1.8 사이에 있고, 전류가 커서 오차 제곱에 더 크게 들어가는 둘째 점의 비율에 더 가깝습니다.

</details>

## 핵심 질문

답을 열기 전에 자기 말로 먼저 말해 봅니다.

linear regression 은 점들에서 어떻게 직선 하나를 고를까요?

<details><summary>답 보기</summary>

직선 $\hat y = wx + b$ 의 parameter 를 MSE loss 가 가장 작아지게 고릅니다. 오차를 제곱해서 반대쪽 오차끼리 지워지지는 않지만 큰 오차에 민감해,
4 V 의 값 하나가 24 cm 로 찍히면 직선이 $3x + 2$ 에서 $6x - 3$ 으로 바뀝니다.
서론의 네 점에서는 직선이 $y = 3x + 2$ 이고, 10 cm 를 가려면 약 2.67 V 를 넣습니다.

</details>

gradient 의 부호는 무엇을 알려 주고, gradient descent 는 그 부호로 무엇을 할까요?

<details><summary>답 보기</summary>

gradient 가 양수(+)면 parameter 를 늘릴 때 loss 가 커지고, 음수(−)면 줄어들고, 0 이면 거의 변하지 않습니다. gradient descent 는
$w \leftarrow w - \eta\,\partial L / \partial w$ 처럼 parameter 를 gradient 의 반대쪽으로 옮기기를 되풀이합니다.

</details>

learning rate 가 너무 크면 왜 발산하고, 입력이 클 때는 어떻게 해야 할까요?

<details><summary>답 보기</summary>

update 마다 곱해지는 수 $1 - 2a\eta$ 의 크기가 1 을 넘으면 발산합니다. loss 가 가파르거나 입력이 클수록 $a$ 가 커져 쓸 수 있는 learning rate 의 상한이 낮아지므로,
learning rate 를 줄이고 입력은 standardization 으로 크기를 맞춥니다.

</details>

작은 문제는 어떻게 바로 풀고, 모델의 성능은 어떤 데이터로 잴까요?

<details><summary>답 보기</summary>

gradient 를 0 으로 놓은 normal equation 으로 바로 풀 수 있습니다. 모델의 성능은 학습에 쓰지 않은 test 데이터로 잽니다. train loss 가 0 이어도 새 데이터에서는
크게 틀릴 수 있기 때문입니다.

</details>

linear regression 은 로봇의 어디에서 쓰일까요?

<details><summary>답 보기</summary>

sensor calibration, motor 의 torque constant, policy 의 action head 가 모두 이 계산을 씁니다.

</details>

linear regression 은 연속된 숫자 하나를 직선으로 예측합니다. 물체를 잡았는지 놓쳤는지처럼 답이 둘 중 하나인 문제에서 출력이 문턱을 넘는지로
둘을 가르는 학습 규칙은 [Perceptron](../perceptron/README.md) 에서 다룹니다. 사람이 조종한 시연을 정답으로 삼아 같은 loss 와 gradient 로 policy 를
학습하는 방법은 [Behavior Cloning](../behavior-cloning/README.md) 에서 다룹니다.

## 참고 자료

- 3Blue1Brown, [Gradient descent, how neural networks learn](https://www.3blue1brown.com/lessons/gradient-descent) — loss 곡면 위에서
  gradient 가 가리키는 방향과 gradient descent 가 내려가는 모습을 그림으로 보여 주는 영상
- Google Machine Learning Crash Course, [Linear regression: Gradient descent](https://developers.google.com/machine-learning/crash-course/linear-regression/gradient-descent)
  — loss 곡선을 읽는 법을 다루는 짧은 글. 같은 과정의 [Hyperparameters](https://developers.google.com/machine-learning/crash-course/linear-regression/hyperparameters)
  편은 learning rate 가 너무 작거나 클 때의 loss 곡선과 batch, epoch 을 다루는 글
- Stanford CS231n, [Optimization: Stochastic Gradient Descent](https://cs231n.github.io/optimization-1/) — 숫자로 잰 gradient 와 공식으로
  구한 gradient 를 비교하는 검산과 central difference 를 쓰는 이유를 다루는 글("Computing the gradient" 절)
- Legendre, [Sur la méthode des moindres quarrés (PDF)](https://www.york.ac.uk/depts/maths/histstat/legendre2.pdf) — least squares 를 처음
  발표한 1805 년 부록(링크한 PDF 판본의 표지에는 1806 년이 찍혀 있습니다). 첫 쪽의 제안(식이 모르는 값보다 많을 때 오차 제곱의 합을 가장 작게 한다)
- Lemaréchal, [Cauchy and the Gradient Method (PDF)](https://www.maths.tcd.ie/EMIS/journals/DMJDMV/vol-ismp/40_lemarechal-claude.pdf) — Cauchy 가
  1847 년 노트에서 궤도 계산을 위해 제곱합을 gradient 의 반대 방향으로 줄여 간 방법을 원문과 함께 설명하는 4 쪽 글
- ROBOTIS, [Dynamixel XM430-W350 e-Manual](https://emanual.robotis.com/docs/en/dxl/x/xm430-w350/) — 이 강의에서 쓴 stall torque 와 전류,
  4096 pulse/rev 해상도, Present Current 의 단위(약 2.69 mA)가 적힌 사양과 control table
- LeRobot, [modeling_act.py](https://github.com/huggingface/lerobot/blob/main/src/lerobot/policies/act/modeling_act.py) — ACT 의 `action_head`
  (512 → action 차원의 linear 층)와 L1 loss 계산이 있는 구현. 같은 폴더의 `configuration_act.py` 는 standardization 설정(`MEAN_STD`)이 있는 파일
- PyTorch, [MSELoss](https://docs.pytorch.org/docs/stable/generated/torch.nn.MSELoss.html) — `reduction` 의 기본값 `'mean'` 과 `'sum'` 의 차이
