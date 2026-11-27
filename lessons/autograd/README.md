---
id: autograd
title: Backpropagation
branch: core
requires: [perceptron]
hours: 2
summary: 정답이 출력에만 있는 network 에서 모든 parameter 의 gradient 를 출력에서 입력 쪽으로 한 번에 구하는 계산을, computational graph, local derivative, gradient 누적, reverse-mode, XOR network 손계산, vanishing gradient, PyTorch autograd 로 다룹니다.
papers:
  - title: "Learning representations by back-propagating errors"
    authors: David E. Rumelhart, Geoffrey E. Hinton, Ronald J. Williams
    year: 1986
    url: https://www.nature.com/articles/323533a0
  - title: "Automatic Differentiation in Machine Learning: a Survey"
    authors: Atılım Güneş Baydin, Barak A. Pearlmutter, Alexey Andreyevich Radul, Jeffrey Mark Siskind
    year: 2018
    url: https://jmlr.org/papers/v18/17-468.html
---

# Backpropagation

```animation
autograd-intro
```

사람이 조종해서 모은 시연이 주는 정답은 매 순간 관절이 가야 할 목표 각도뿐입니다. 그런데 로봇 팔 policy(동작을 정하는 neural network) 하나에는
학습으로 정하는 숫자(parameter)가 약 8천만 개 있고, 그 숫자 하나하나에는 정답이 따로 없습니다. 출력 각도가 틀렸을 때 8천만 개를 각각 어느
쪽으로 얼마나 고쳐야 하는지 어떻게 알 수 있을까요?

숫자 하나를 조금 늘려 한 번, 조금 줄여 한 번 network 를 계산해 출력이 얼마나 변하는지 재면, 8천만 × 2 = 1억 6천만 번 계산해야 합니다.
ACT 논문에 따르면 이 크기의 policy(약 8천만 개)로 task 하나를 처음부터 끝까지 학습하는 데 GPU 한 장(11 GB RTX 2080 Ti)으로 약 5 시간이 걸렸는데,
숫자를 한 번 고칠 때마다 1억 6천만 번 계산하면 이 시간으로 끝낼 수 없습니다.

**backpropagation** 은 계산 과정을 작은 연산을 이은 graph(값과 연산을 화살표로 이은 그림)로 기록해 두고, 출력에서 입력 쪽으로 거슬러 가며
(backward) 모든 숫자의 gradient(그 숫자를 바꿀 때 오차가 변하는 비율)를 한꺼번에 구합니다. network 를 몇 번 계산하는 정도의 시간이면 됩니다.
PyTorch 에서는 `loss.backward()` 한 줄이 이 계산을 맡습니다.

## 정답이 없는 hidden layer

[Perceptron](../perceptron/README.md) 에서는 perceptron 세 개를 두 층으로 쌓아 XOR(두 입력이 다를 때만 1)를 계산했는데, 그때 weight 와
bias 는 사람이 논리식을 보고 정했습니다. 이 숫자를 데이터로 학습시키려 하면 문제가 두 가지 생깁니다.

첫째, perceptron 학습 규칙 $w_i \leftarrow w_i + \eta(y - \hat y)x_i$ 는 그 unit 의 정답 $y$ 를 알아야 쓸 수 있는데, 정답이 있는 것은
출력 unit 뿐입니다. 입력과 출력 사이에 숨은 첫 층(hidden layer)의 unit 에는 무엇을 출력했어야 하는지 적힌 정답이 없습니다. 출력이 틀렸을 때 그
책임을 안쪽 숫자들에 어떻게 나눌지 정하는 이 문제를 **credit assignment** 문제라고 합니다. 둘째, step function(z 가 0 을 넘는 순간 0 에서
1 로 뛰는 판정)은 숫자를 조금 바꿔도 출력이 그대로라서 기울기가 0 이고, gradient descent 가 고칠 방향을 얻지 못합니다.

![두 층 network 에서 출력 unit 만 정답과 비교할 수 있고, hidden layer 의 두 unit 에는 정답이 없다. 출력이 틀렸을 때 아홉 개 숫자 중 어디를 얼마나 고칠지가 문제다](figures/credit-assignment.svg)

위 그림이 이 강의에서 학습시킬 network 입니다. 학습으로 정하는 숫자(parameter)는 unit 하나에 weight 두 개와 bias 하나가 있어서, unit 세 개를
합하면 3 × 3 = 9 개입니다.

step function 을 매끄럽게 변하는 함수로 바꾸면 기울기가 생깁니다. 각 숫자를 바꿨을 때 오차가 얼마나 변하는지는 단계별 변화율을 출력 쪽부터
차례로 곱해 구할 수 있고, 이 계산이 backpropagation 입니다. 이름은 오차를 "거꾸로(back) 전한다(propagation)" 는
뜻입니다. 1986 년 Rumelhart, Hinton, Williams 는 실제 출력과 원하는 출력의 차이를 줄이도록 이 방법으로 weight 를 되풀이해 고치면, hidden
unit 이 과제의 중요한 특징을 나타내게 된다고 보고했습니다.

## sigmoid 와 기울기

step function 대신 쓰는 매끄러운 함수가 sigmoid 입니다. weighted sum $z$ 를 unit 의 출력으로 바꾸는 함수를 activation function 이라고 하는데,
sigmoid 는 아래처럼 계산합니다.

$$
\sigma(z) = \frac{1}{1 + e^{-z}}
$$

$\sigma$("시그마")는 이 함수의 이름이고, $e$ 는 약 2.718 인 정해진 수입니다. 식은 "$e^{-z}$ 에 1 을 더하고, 1 을 그 값으로 나눈다" 로 읽습니다.
$e^{-z}$ 는 $z$ 가 클수록 0 에 가깝고 $z$ 가 작을수록 커져서, 출력은 늘 0 과 1 사이입니다. $e^{-z}$ 처럼 지수가 음수인 값은 손으로 구하기 어려워서
아래 값은 계산기로 구한 값입니다(지수의 뜻은 아래 심화에 있습니다).

| $z$ | $-4$ | $-2$ | $-1$ | $0$ | $1$ | $2$ | $4$ |
| --- | --- | --- | --- | --- | --- | --- | --- |
| $e^{-z}$ | 54.5982 | 7.3891 | 2.7183 | 1 | 0.3679 | 0.1353 | 0.0183 |
| $\sigma(z)$ | 0.0180 | 0.1192 | 0.2689 | 0.5 | 0.7311 | 0.8808 | 0.9820 |

![sigmoid 의 그래프. z 가 −2, −1, 0, 1, 2 일 때 높이가 0.1192, 0.2689, 0.5, 0.7311, 0.8808 이고, 0 과 1 사이를 부드럽게 잇는다](figures/sigmoid-curve.svg)

$z$ 를 조금 바꾸면 출력도 조금 변하므로 기울기가 0 이 아닙니다. $z = 0$ 에서 0.01 늘리면 $\sigma$ 는 0.5 에서 0.5025 로 0.0025 늘어, 비율은
$0.0025 \div 0.01 = 0.25$ 입니다. $z = 1$ 에서 같은 방법으로 재면 약 0.196 입니다.

두 값은 "출력 × (1 − 출력)" 과 같습니다. $z = 0$ 에서는 $0.5 \times 0.5 = 0.25$ 이고, $z = 1$ 에서는 $\sigma(1) = 0.7311$ 이므로
$0.7311 \times (1 - 0.7311) = 0.7311 \times 0.2689 = 0.1966$ 입니다. 이 규칙을 기호로 쓴 것이 $\sigma'(z) = \sigma(z)\big(1 - \sigma(z)\big)$ 이고,
$\sigma'$("시그마 프라임")은 sigmoid 의 derivative 입니다. 이 식이 나오는 과정은 아래 심화에 있습니다.

이 공식은 sigmoid 의 출력 값만 있으면 되어서, forward 에서 구한 $\sigma(z)$ 를 알면 기울기는 곱셈 한 번으로 나옵니다.

![sigmoid 의 기울기를 그린 그래프. z = 0 에서 가장 큰 0.25 이고, z 가 1, 2, 4 로 0 에서 멀어질수록 0.1966, 0.1050, 0.0177 로 작아지지만 0 이 되지는 않는다. step function 의 기울기는 0 이다](figures/sigmoid-slope.svg)

> **오해** sigmoid 로 바꾸면 기울기가 늘 넉넉합니다.
>
> **사실** 기울기는 $z = 0$ 에서 가장 큰 0.25 이고 $z = 4$ 에서는 $0.9820 \times 0.0180 = 0.0177$ 이라서, 출력이 0 이나 1 에 붙은 unit 은 숫자를 바꿔도 출력이 거의 변하지 않아 느리게 배웁니다.
> 이 성질 때문에 생기는 문제는 [vanishing gradient](#vanishing-gradient) 에서 다룹니다.

<details><summary><b>심화: e 의 지수 계산과 tanh</b></summary>

수의 오른쪽 위에 작게 쓴 숫자(지수)는 그 수를 몇 번 곱하는지를 나타냅니다. $e^{2} = e \times e \approx 7.389$ 이고, 지수에 마이너스가 붙으면
1 을 그 값으로 나눕니다($e^{-2} = 1 \div 7.389 \approx 0.1353$). $e^{0}$ 은 1 로 정합니다. $z = 1$ 이면 $e^{-1} = 1 \div 2.7183 = 0.3679$ 이고,
1 을 더한 1.3679 로 1 을 나누면 $\sigma(1) = 0.7311$ 입니다. 표를 보면 $\sigma(1) + \sigma(-1) = 0.7311 + 0.2689 = 1$ 인데, 어느 $z$ 에서든
$\sigma(-z) = 1 - \sigma(z)$ 라서 곡선은 점 $(0, 0.5)$ 를 중심으로 대칭입니다.

$\sigma(z) = (1 + e^{-z})^{-1}$ 이고 $e^{-z}$ 의 derivative 는 $-e^{-z}$ 이므로, chain rule 로 $\sigma'(z) = \dfrac{e^{-z}}{(1 + e^{-z})^2}$ 입니다.
이 식을 $\dfrac{1}{1 + e^{-z}} \times \dfrac{e^{-z}}{1 + e^{-z}}$ 로 나누면 앞은 $\sigma(z)$ 이고, 뒤는 $1 - \sigma(z) = \dfrac{1 + e^{-z} - 1}{1 + e^{-z}}$ 와
같아서 $\sigma'(z) = \sigma(z)(1 - \sigma(z))$ 가 됩니다.

기울기 공식이 맞는지는 $z$ 를 0.01 늘려 잰 비율과 비교해 확인할 수 있습니다.

| $z$ | $\sigma(z)$ | 공식 $\sigma(z)(1 - \sigma(z))$ | 0.01 늘려 잰 비율 |
| --- | --- | --- | --- |
| 0 | 0.5 | $0.5 \times 0.5 = 0.25$ | 0.250 |
| 1 | 0.7311 | $0.7311 \times 0.2689 = 0.1966$ | 0.196 |
| 2 | 0.8808 | $0.8808 \times 0.1192 = 0.1050$ | 0.105 |

sigmoid 와 모양이 같고 출력이 $-1$ 과 1 사이인 activation function 으로 tanh 가 있습니다.

$$
\tanh(z) = \frac{e^{2z} - 1}{e^{2z} + 1} = 2\sigma(2z) - 1, \qquad \tanh'(z) = 1 - \tanh^2(z)
$$

가운데 등식은 $2\sigma(2z) - 1 = \dfrac{2}{1 + e^{-2z}} - 1 = \dfrac{1 - e^{-2z}}{1 + e^{-2z}}$ 의 분자와 분모에 $e^{2z}$ 를 곱하면 나옵니다.

$z = 0.5$ 이면 $\tanh(0.5) = 2 \times \sigma(1) - 1 = 2 \times 0.7311 - 1 = 0.4621$ 이고, 기울기는 $1 - 0.4621^2 = 0.7864$ 입니다.

| $z$ | $-2$ | $-0.5$ | $0$ | $0.5$ | $2$ |
| --- | --- | --- | --- | --- | --- |
| $\tanh(z)$ | $-0.9640$ | $-0.4621$ | 0 | 0.4621 | 0.9640 |
| 기울기 $1 - \tanh^2(z)$ | 0.0707 | 0.7864 | 1 | 0.7864 | 0.0707 |

![sigmoid 와 tanh 를 겹쳐 그린 그래프. sigmoid 는 0 과 1 사이를 오가고 tanh 는 −1 과 1 사이를 오간다. z = 0.5 에서 sigmoid 는 0.6225, tanh 는 0.4621 이다](figures/tanh.svg)

tanh 는 $z = 0$ 에서 기울기가 1 이라 sigmoid 의 0.25 보다 큽니다. 이 강의의 손계산은 출력을 XOR 의 정답 0·1 과 바로 비교할 수 있는 sigmoid 로
하고, tanh 를 쓸 때는 정답을 $-1$·$+1$ 로 둡니다.

</details>

## computational graph

network 의 계산은 곱셈·덧셈·sigmoid 같은 작은 계산을 이어 붙인 것이라, gradient 를 구하는 방법도 아래 같은 작은 식으로 설명할 수 있습니다.

$$
L = (a \times b + c) \times f
$$

$a = 2$, $b = -3$, $c = 10$, $f = -2$ 를 넣고 연산을 하나씩 계산해 봅시다. 곱셈 결과는 $p$, 덧셈
결과는 $d$ 라고 부릅니다. 둘 다 이름일 뿐 다른 뜻은 없습니다.

| 순서 | 연산 | 계산 | 값 |
| --- | --- | --- | --- |
| 1 | $p = a \times b$ | $2 \times (-3)$ | $-6$ |
| 2 | $d = p + c$ | $-6 + 10$ | $4$ |
| 3 | $L = d \times f$ | $4 \times (-2)$ | $-8$ |

![L = (a·b + c)·f 를 연산 하나씩으로 쪼갠 computational graph. 왼쪽 a = 2, b = −3 이 곱셈으로 p = −6 이 되고, c = 10 과 더해져 d = 4 가 되고, f = −2 와 곱해져 L = −8 이 된다](figures/graph-forward.svg)

값을 상자로 그리고 연산을 원으로 그린 뒤 값이 흘러가는 길을 화살표로 이은 그림을 **computational graph** 라고 하고, 상자와 원은 모두 node
라고 부릅니다. 화살표를 따라 입력에서 출력 쪽으로 값을 계산하는 단계가 **forward** 인데, 위 표의 계산이 바로 forward 입니다. 곱셈 원의 동작은 $a$ 와
$b$ 만으로 정해지고 $p$ 가 뒤에서 어디에 쓰이는지와는 관계가 없습니다. 그래서 연산 종류마다 규칙 하나씩만 있으면, 아무리 큰 식도 그 규칙을 이어 붙여 처리할 수 있습니다.

## local derivative

입력을 조금 바꿨을 때 연산 하나의 출력이 변하는 비율을 **local derivative** 라고 합니다. local 은 graph 전체가 아니라 그 연산 하나 안에서만 잰
비율이라는 뜻입니다.

![덧셈과 곱셈의 local derivative. 덧셈 d = p + c 에서 p 를 −6 에서 −5.99 로 늘리면 d 가 4 에서 4.01 로 0.01 늘어 비율이 1 이다. 곱셈 L = d × f 에서 d 를 4 에서 4.01 로 늘리면 L 이 −8 에서 −8.02 로 0.02 줄어 비율이 −2 이고, 다른 입력 f 와 같다](figures/local-derivative.svg)

덧셈은 어느 입력을 늘려도 출력이 같은 만큼 늘어 비율이 1 입니다. 곱셈은 한 입력의 비율이 다른 입력의 값과 같아서, $L = d \times f$ 에서
$d$ 쪽 비율 $-2$ 는 다른 입력 $f = -2$ 와 같습니다. 이 강의에 나오는 연산의 local derivative 는 아래 표와 같습니다.

| 연산 | 출력 | 첫 입력 쪽 비율 | 둘째 입력 쪽 비율 |
| --- | --- | --- | --- |
| 덧셈 | $x + y$ | 1 | 1 |
| 곱셈 | $x \times y$ | $y$ (다른 입력) | $x$ (다른 입력) |
| 제곱 | $x^2$ | $2x$ | 없음 |
| sigmoid | $\sigma(x)$ | $\sigma(x)(1 - \sigma(x))$ | 없음 |

곱셈의 비율을 구하려면 다른 입력의 값이, sigmoid 의 비율을 구하려면 출력 값이 필요해서, forward 에서 계산한 값 일부를 남겨 둬야 합니다.
이 값을 쓰는 단계는 아래 backward 절에서 다룹니다.

## graph 위의 chain rule

$a$ 는 $L$ 에 바로 닿지 않고 $p$ 와 $d$ 를 거칩니다. 한 값의 변화가 여러 단계를 거쳐 $L$ 에 닿을 때 전체 비율이 단계별 비율을 곱한 값과 같다는 규칙이
chain rule 이고, 규칙 자체는 [Derivatives & Gradients](../derivatives/README.md) 에서 다룹니다. computational graph 에서는 그 단계 하나하나가
연산 하나이고, 단계별 비율은 앞 절의 local derivative 입니다. $a$ 를 2 에서 2.01 로 늘렸을 때 변화가 전해지는 모습을 값마다 따라가면 아래와 같습니다.

![a 를 2 에서 2.01 로 0.01 늘렸을 때 p, d, L 이 변하는 과정. 상자마다 변화 전·변화 후·변화량을 적었다. 단계별 비율 −0.03 ÷ 0.01 = −3, −0.03 ÷ −0.03 = 1, 0.06 ÷ −0.03 = −2 를 곱한 6 이 전체 비율 0.06 ÷ 0.01 = 6 과 같다](figures/chain-rule.svg)

$a$ 가 0.01 늘자 $L$ 은 $-8$ 에서 $-7.94$ 로 0.06 늘어 전체 비율이 $0.06 \div 0.01 = 6$ 이고, 단계별 비율의 곱 $(-3) \times 1 \times (-2)$
도 6 입니다. 세 비율은 곱셈 $a \times b$ 의 다른 입력 $b = -3$, 덧셈의 1, 곱셈 $d \times f$ 의 다른 입력 $f = -2$ 라서 모두 local derivative
표에서 바로 읽을 수 있습니다. 기호로는
$\frac{\partial L}{\partial a} = \frac{\partial L}{\partial d} \times \frac{\partial d}{\partial p} \times \frac{\partial p}{\partial a}$ 로
씁니다. $\partial$ 는 partial("파셜")로 읽고, $\frac{\partial L}{\partial a}$ 는 $a$ 만 바꾸고 나머지는 그대로 둘 때 $L$ 이 변하는 비율입니다. 이 비율을
$a$ 의 **gradient** 라고 합니다.

## backward

값마다 $L$ 까지 가는 길을 처음부터 따로 곱하면, $\frac{\partial L}{\partial a}$ 와 $\frac{\partial L}{\partial b}$ 가 둘 다 거치는
$\frac{\partial L}{\partial d} \times \frac{\partial d}{\partial p}$ 같은 곱셈을 여러 번 하게 됩니다. 그래서 $L$ 에서 출발해 연산을 하나씩
거슬러 가면서, 바로 앞 값의 gradient 에 local derivative 하나만 곱해 다음 값의 gradient 를 구합니다. 출발점인 $L$ 의 gradient 는 $L$ 을 늘린
만큼 $L$ 이 늘어서 $\frac{\partial L}{\partial L} = 1$ 입니다.

| 순서 | 값 | 그 값을 쓴 연산 | 계산 | gradient |
| --- | --- | --- | --- | --- |
| 1 | $L$ | (출발점) | | 1 |
| 2 | $d$ | $L = d \times f$ | $1 \times f = 1 \times (-2)$ | $-2$ |
| 3 | $f$ | $L = d \times f$ | $1 \times d = 1 \times 4$ | $4$ |
| 4 | $p$ | $d = p + c$ | $-2 \times 1$ | $-2$ |
| 5 | $c$ | $d = p + c$ | $-2 \times 1$ | $-2$ |
| 6 | $a$ | $p = a \times b$ | $-2 \times b = -2 \times (-3)$ | $6$ |
| 7 | $b$ | $p = a \times b$ | $-2 \times a = -2 \times 2$ | $-4$ |

![L = (a·b + c)·f 의 computational graph. node 마다 forward 로 계산한 값(흰색)과 backward 로 구한 gradient(주황)가 적혀 있다](figures/computational-graph.svg)

출력에서 입력 쪽으로 gradient 를 채워 가는 이 단계가 **backward** 입니다. 줄마다 계산은 "그 값을 쓴 연산의 출력 gradient × 그 연산의 local
derivative" 곱셈 하나뿐이고, 순서 6 과 7 은 순서 4 에서 구한 $\frac{\partial L}{\partial p} = -2$ 를 그대로 다시 씁니다. gradient 가 양수면
그 값을 늘릴 때 $L$ 이 늘고, $\frac{\partial L}{\partial b} = -4$ 처럼 음수면 $L$ 이 줄어듭니다.

> **오해** gradient 는 그 값이 얼마나 큰지를 나타냅니다.
>
> **사실** gradient 는 값을 바꿨을 때 $L$ 이 얼마나 민감하게 반응하는지를 나타냅니다. $c = 10$ 은 가장 큰 값이지만 gradient 는 $-2$ 이고, $a = 2$ 는 작은 값이지만 gradient 는 6 으로 가장 큽니다.

**확인 문제.** 같은 graph 에 $a = 1$, $b = 4$, $c = -1$, $f = 3$ 을 넣었습니다. forward 를 한 뒤 $f$, $d$, $p$, $a$, $b$ 의 gradient 를
backward 순서대로 구해 보세요.

<details><summary>답 보기</summary>

forward 는 $p = 1 \times 4 = 4$, $d = 4 + (-1) = 3$, $L = 3 \times 3 = 9$ 입니다. backward 는 $L$ 의 gradient 1 에서 출발해, 곱셈이면 다른
입력을 곱하고 덧셈이면 1 을 곱합니다.

| 값 | 계산 | gradient |
| --- | --- | --- |
| $f$ | $1 \times d = 1 \times 3$ | 3 |
| $d$ | $1 \times f = 1 \times 3$ | 3 |
| $p$ | $3 \times 1$ (덧셈) | 3 |
| $a$ | $3 \times b = 3 \times 4$ | 12 |
| $b$ | $3 \times a = 3 \times 1$ | 3 |

</details>

## 여러 곳에 쓰인 값과 backward 순서

지금까지는 값 하나가 연산 하나에만 쓰였습니다. 아래 식에서 $a$ 는 곱셈에도, 마지막 덧셈에도 쓰입니다.

$$
q = a \times b, \qquad L = q + a
$$

$q$ 도 곱셈 결과에 붙인 이름일 뿐입니다. $a = 3$, $b = 2$ 이면 $q = 6$, $L = 9$ 입니다. $a$ 가 $L$ 에 닿는 길은 두 개인데, $q$ 를 거치는 길의 비율은
$\frac{\partial q}{\partial a} = b = 2$ 에 $\frac{\partial L}{\partial q} = 1$ 을 곱한 2 이고, 덧셈으로 바로 가는 길의 비율은 1 입니다.

![a = 3 이 곱셈 q = a × b 와 덧셈 L = q + a 두 곳에 쓰인다. q 를 거친 길로 1 × b = 2 가 들어오고 바로 가는 길로 1 이 들어와 a 의 gradient 는 2 + 1 = 3 이다. a 를 3.01 로 늘리면 q 는 6 에서 6.02 가 되고 L 은 9 에서 9.03 이 되어 비율이 0.03 ÷ 0.01 = 3 이다](figures/fan-out.svg)

$a$ 를 3.01 로 늘리면 $q = 3.01 \times 2 = 6.02$, $L = 6.02 + 3.01 = 9.03$ 이라 비율은 $0.03 \div 0.01 = 3$ 으로, 두 길의 비율을 더한
$2 + 1$ 과 같습니다.

$a$ 를 늘리면 두 길로 동시에 $L$ 이 늘기 때문에, backward 는 한 값으로 들어오는 gradient 를 길마다 더해 쌓습니다.

$L = a \times a$ 도 같은 $a$ 가 곱셈의 두 입력에 다 들어간 경우입니다. $a = 3$ 이면 입력마다 다른 입력 3 이 local derivative 로 들어와
$3 + 3 = 6$ 이 되고, 이는 $a^2$ 의 derivative $2a$ 에 $a = 3$ 을 넣은 값과 같습니다.

> **오해** 두 번째 길의 gradient 가 오면 앞의 값을 지우고 바꿔 넣습니다.
>
> **사실** gradient 는 들어오는 대로 더합니다. 덮어쓰면 $L = q + a$ 에서 2 나 1 하나만 남고, $L = a \times a$ 에서는 6 대신 3 이 나옵니다.

<details><summary><b>심화: 여러 곳에 쓰인 값의 식</b></summary>

$x$ 가 $y_1, \dots, y_k$ 라는 $k$ 개 연산의 입력으로 쓰였으면 $x$ 의 gradient 는 아래와 같습니다.

$$
\frac{\partial L}{\partial x} = \sum_{j=1}^{k} \frac{\partial L}{\partial y_j} \times \frac{\partial y_j}{\partial x}
$$

$\Sigma$ 는 "$j = 1$ 부터 $k$ 까지 바꿔 가며 모두 더한다" 는 기호입니다. 위 예에 대입하면 $x = a$, $y_1 = q$, $y_2 = L$ 이라서
$1 \times 2 + 1 \times 1 = 3$ 입니다. 한 값이 여러 곳에 쓰이는 일은 network 에서 흔합니다. 두 층 network 의 입력 $x_1$ 은 hidden unit 두 개에
모두 들어가고, 이미지 처리에서는 작은 weight 묶음(filter) 하나를 이미지의 모든 위치에 같은 값으로 씁니다.

</details>

backward 에서는 어떤 값의 gradient 를 입력 쪽으로 넘기기 전에 그 값이 쓰인 모든 곳에서 gradient 가 다 들어와 있어야 해서, 처리 순서도 지켜야
합니다. $L = (a \times b + c) \times f$ 에서 $d$ 보다 $p$ 를 먼저 처리하면 아직 비어 있는 $\frac{\partial L}{\partial d} = 0$ 을 곱하게 되어
$p$, $a$, $b$ 의 gradient 가 모두 0 으로 틀립니다. graph 의 node 를 모든 node 가 자기를 만든 입력보다 뒤에 오도록 한 줄로 세운 순서를
**topological order** 라고 하는데, forward 는 이 순서로 계산하고 backward 는 이를 뒤집은 순서로 처리합니다.

![위 줄은 forward 의 topological order a, b, p, c, d, f, L 이고, 아래 줄은 그 순서를 뒤집은 backward 순서 L, f, d, c, p, b, a 와 각 값의 gradient 1, 4, −2, −2, −2, −4, 6 이다](figures/backward-order.svg)

값 $x$ 를 쓴 연산은 모두 topological order 에서 $x$ 보다 뒤에 있습니다. 그래서 순서를 뒤집으면 $x$ 차례에는 들어올 gradient 가 이미 다 더해져 있습니다.
$L = q + a$ 의 graph 를 $L, q, b, a$ 순서로 처리하면 $a$ 차례에 $L$ 에서 온 1 과 $q$ 에서 온 $1 \times b = 2$ 가 모여 3 이 되어 있습니다.

앞의 backward 표는 $L, d, f, p, c, a, b$ 순서이고 위 그림은 $L, f, d, c, p, b, a$ 순서입니다. 두 순서 모두 어떤 값도 그 값을 쓴 연산보다 먼저 처리하지 않는 유효한
순서라서 gradient 는 같게 나옵니다.

## reverse-mode automatic differentiation

지금까지 한 일을 컴퓨터에 맡기는 방법이 automatic differentiation 입니다. forward 중에 어떤 값이 어떤 연산으로 어떤 입력에서 만들어졌는지
graph 로 기록하고, backward 에서 연산마다 정해진 local derivative 규칙만 적용하므로 식 전체를 미분한 공식이 필요 없습니다. 출력 $L$ 에서 출발해
거꾸로 가는 이 방식을 **reverse-mode** automatic differentiation 이라고 하고, neural network 에 쓰는 reverse-mode 를 backpropagation 이라고
부릅니다. gradient 를 구하는 세 방법이 계산하는 횟수는 아래 표와 같습니다.

| 방법 | 하는 일 | parameter 9 개 | parameter 약 8천만 개(ACT) |
| --- | --- | --- | --- |
| 하나씩 조금 바꿔 재기 | parameter 하나를 $+h$, $-h$ 로 바꿔 forward 두 번 하고 $\big(L(w + h) - L(w - h)\big) \div 2h$ 계산 | 9 × 2 = 18 번 | 8천만 × 2 = 1억 6천만 번 |
| forward-mode | parameter 하나를 골라 forward 를 하면서 그 parameter 의 gradient 하나를 계산 | 9 번 | 8천만 번 |
| reverse-mode | forward 한 번 뒤 $L$ 에서 backward 한 번 | 1 + 1 = 2 번 | 1 + 1 = 2 번 |

![모든 parameter 의 gradient 를 구하는 데 graph 를 훑는 횟수. parameter 9 개일 때: 조금 바꿔 재기 18 번 · forward-mode 9 번 · reverse-mode 2 번. 약 8천만 개(ACT)일 때: 1억 6천만 번 · 8천만 번 · 2 번](figures/forward-vs-reverse.svg)

forward-mode 는 입력 쪽 숫자 하나에서 출발합니다. 예를 들어 $L = (a \times b + c) \times f$ 에서 $a$ 를 2 에서 2.01 로 늘려 forward 를 다시 하면
$L$ 이 $-8$ 에서 $-7.94$ 로 0.06 늘어 $a$ 의 gradient 6 이 나옵니다. 이때 $b$ 의 gradient 는 알 수 없고, $b$ 를 $-3$ 에서 $-2.99$ 로 늘려 forward 를
또 해야 $L$ 이 $-8$ 에서 $-8.04$ 로 변해 $-4$ 가 나옵니다. 실제 forward-mode 는 숫자를 늘리는 대신 변화율을 함께 계산하지만, parameter 하나마다
forward 가 한 번씩 필요한 점은 같습니다.

반면 reverse-mode 는 출력 $L$ 하나에서 출발합니다. 모든 gradient 는 "$L$ 이 변하는 비율" 이어서 도착점이 $L$ 하나뿐이므로, 앞의 backward 표에서 $a$, $b$, $c$,
$f$ 의 gradient 가 한 번의 backward 로 모두 채워졌듯이 숫자가 몇 개든 backward 한 번에 모든 gradient 가 나옵니다.

Baydin 등의 survey 에 따르면 출력이 하나일 때 reverse-mode 로 gradient 전체를 구하는 계산량은 함수를 한 번 계산하는 양의 6 배를 넘지 않고,
보통 2 ~ 3 배입니다. 학습은 parameter 가 많고 loss 는 숫자 하나라서 reverse-mode 가 맞습니다.
다만 backward 에 쓸 중간 값을 forward 동안 저장해야 해서, 필요한 메모리가 많게는 연산 수에 비례해 늘어납니다.

## sigmoid neuron 하나의 학습

perceptron 의 step function 을 sigmoid 로 바꾼 unit 을 neuron 이라고 부릅니다. neuron 하나와 정답 하나로 만든 graph 의 식은 아래와 같습니다.

$$
z = w_1 x_1 + w_2 x_2 + b, \qquad \hat y = \sigma(z), \qquad L = (\hat y - y)^2
$$

$\hat y$("와이 햇")는 예측이고 $y$ 는 정답이며, $L$ 은 둘의 차이를 제곱한 loss 입니다. 입력 $x = [1, 1]$, 정답 $y = 1$, 시작 값
$w = [0.5, 0.5]$, $b = -1$ 이면 forward 는 $z = 0.5 + 0.5 - 1 = 0$, $\hat y = \sigma(0) = 0.5$, $L = (0.5 - 1)^2 = 0.25$ 입니다.

backward 를 하면 $\hat y$ 의 gradient 는 제곱의 비율 $2(\hat y - y) = 2 \times (0.5 - 1) = -1$ 이고, $z$ 의 gradient 는
$-1 \times \sigma'(0) = -1 \times 0.5 \times 0.5 = -0.25$ 입니다. $w_1$, $w_2$, $b$ 의 gradient 는 여기에 곱셈의 다른 입력 $x_1 = 1$, $x_2 = 1$
과 덧셈의 1 을 곱해 모두 $-0.25$ 입니다.

![neuron 하나의 computational graph. x = [1, 1], w = [0.5, 0.5], b = −1 에서 z = 0, ŷ = 0.5, L = 0.25 다. backward 로 구한 gradient 는 ŷ 가 −1, z 가 −0.25 이고, w₁·w₂·b 는 모두 −0.25 다](figures/neuron-graph.svg)

gradient descent 로 "지금 값 $- \eta \times$ gradient" 를 계산해 고치면($\eta$ 는 learning rate) $\eta = 1$ 에서
$w_1 = w_2 = 0.5 - 1 \times (-0.25) = 0.75$, $b = -1 - 1 \times (-0.25) = -0.75$ 가 됩니다. 다시 forward 하면 $z = 0.75 + 0.75 - 0.75 = 0.75$,
$\hat y = \sigma(0.75) = 0.6792$ 라서 loss 가 0.25 에서 $(0.6792 - 1)^2 = 0.1029$ 로 줄어듭니다. 숫자를 이렇게 한 번 고치는 일을 update 라고 합니다.

<details><summary><b>심화: perceptron 학습 규칙과의 비교</b></summary>

$w_i$ 의 gradient 는 단계별 비율을 곱한 $2(\hat y - y) \times \sigma'(z) \times x_i$ 이므로 update 는 아래와 같습니다.

$$
w_i \leftarrow w_i - \eta \times 2(\hat y - y)\,\sigma'(z)\,x_i = w_i + \eta \times 2(y - \hat y)\,\sigma'(z)\,x_i
$$

perceptron 규칙 $w_i \leftarrow w_i + \eta(y - \hat y)x_i$ 에 $2\sigma'(z)$ 가 더 곱해진 모양이라, 두 규칙 모두 틀린 정도와 입력의 크기에
비례해 고칩니다. 또 $\hat y$ 는 0 과 1 사이의 값이라 예측이 맞는 쪽에 있어도 정답에서 멀면 조금씩 계속 고칩니다. 입력이 0 이면 그 입력에
곱해지는 weight 의 gradient 는 0 입니다. 같은 neuron 에 $x = [1, 0]$, $y = 0$ 을 넣으면 $z = -0.5$, $\hat y = 0.3775$ 이고 $\frac{\partial L}{\partial z} =
2 \times 0.3775 \times (0.3775 \times 0.6225) = 0.755 \times 0.2350 \approx 0.1774$ 인데, $x_2 = 0$ 이라 $w_2$ 의 gradient 는
$0.1774 \times 0 = 0$ 입니다. $w_2$ 를 바꿔도 $z$ 가 변하지 않으니 고칠 이유가 없습니다.

</details>

## XOR network 의 forward 와 backward

같은 입력을 받는 neuron 여러 개를 나란히 둔 것을 layer 라고 합니다. XOR 를 배울 network 는 hidden neuron $h_1$, $h_2$ 로 된 hidden layer 하나와
출력 neuron 하나로 되어 있습니다.

- $h_1$: $z_1 = w_{11} x_1 + w_{12} x_2 + b_1$, $h_1 = \sigma(z_1)$
- $h_2$: $z_2 = w_{21} x_1 + w_{22} x_2 + b_2$, $h_2 = \sigma(z_2)$
- 출력: $z_3 = v_1 h_1 + v_2 h_2 + b_3$, $\hat y = \sigma(z_3)$

$h_1$ 은 hidden neuron 의 이름이면서 그 neuron 의 출력 값 $\sigma(z_1)$ 을 가리키기도 합니다. 아래에서 "$h_1$ 의 gradient" 는 출력 값 $h_1$ 의 gradient 입니다.

$w_{12}$ 처럼 아래에 붙은 두 숫자 가운데 앞은 hidden neuron 번호이고 뒤는 입력 번호라서, $w_{12}$ 는 $h_1$ 으로 들어가는 둘째 입력의
weight 입니다. $v_1, v_2$ 는 출력 neuron 의 weight 입니다. 시작 값은 두 hidden neuron 이 서로 다르도록 아래처럼 골랐습니다.

| neuron | weight | bias |
| --- | --- | --- |
| $h_1$ | $w_{11} = 1$, $w_{12} = 1$ | $b_1 = 0$ |
| $h_2$ | $w_{21} = 1$, $w_{22} = 1$ | $b_2 = -1$ |
| 출력 | $v_1 = 1$, $v_2 = -1$ | $b_3 = 0$ |

loss 는 네 sample(입력과 정답 한 쌍)의 오차 제곱을 평균한 mean squared error(MSE)입니다. 손계산은 단계마다 소수 넷째 자리까지 반올림해 이어 갑니다.
입력 $[1, 0]$(정답 1)을 넣으면 $z_1 = 1 \times 1 + 1 \times 0 + 0 = 1$ 이고 $h_1 = \sigma(1) = 0.7311$ 입니다. $z_2 = 1 + 0 - 1 = 0$ 이므로
$h_2 = \sigma(0) = 0.5$ 입니다. 출력 쪽은 $z_3 = 1 \times 0.7311 + (-1) \times 0.5 + 0 = 0.2311$ 이고 $\hat y = \sigma(0.2311) = 0.5575$ 이며,
오차 제곱은 $(0.5575 - 1)^2 = 0.1958$ 입니다.

![XOR network 에 입력 [1, 0] 을 넣은 forward. 화살표 위에 weight 가 있고 neuron 안에 z 와 출력이 있다. h₁ = 0.7311, h₂ = 0.5, ŷ = 0.5575 이고 오차 제곱은 0.1958 이다](figures/xor-net-forward.svg)

같은 계산을 네 sample 에 하면 예측이 0.5374 ~ 0.5575 라서 정답이 0 인 입력과 1 인 입력을 전혀 구별하지 못합니다. 네 오차 제곱을 평균한 loss 는
0.2478 입니다.

<details><summary><b>심화: 네 sample 의 forward</b></summary>

| 입력 | 정답 | $z_1$ | $h_1$ | $z_2$ | $h_2$ | $z_3$ | $\hat y$ | 오차 제곱 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| $[0, 0]$ | 0 | 0 | 0.5 | $-1$ | 0.2689 | 0.2311 | 0.5575 | 0.3108 |
| $[0, 1]$ | 1 | 1 | 0.7311 | 0 | 0.5 | 0.2311 | 0.5575 | 0.1958 |
| $[1, 0]$ | 1 | 1 | 0.7311 | 0 | 0.5 | 0.2311 | 0.5575 | 0.1958 |
| $[1, 1]$ | 0 | 2 | 0.8808 | 1 | 0.7311 | 0.1497 | 0.5374 | 0.2888 |

loss 는 $L = \frac{1}{4}\sum_{k=1}^{4} (\hat y_k - y_k)^2 = (0.3108 + 0.1958 + 0.1958 + 0.2888) \div 4 = 0.9912 \div 4 = 0.2478$ 입니다.
$w_{11} = w_{12}$ 이고 $w_{21} = w_{22}$ 라서 $[0, 1]$ 과 $[1, 0]$ 은 두 입력을 서로 바꿔도 $z_1$, $z_2$ 가 같고, 그 뒤의 계산도 모두 같습니다.

</details>

입력 $[1, 0]$ 한 sample 의 오차 제곱 $\ell = (\hat y - y)^2$ 에서 출발해 출력 쪽부터 gradient 를 구해 봅시다. $\ell$("엘")은 네 sample 의 평균 $L$
과 구별하려고 sample 하나의 오차 제곱에 쓰는 기호입니다.

| 값 | 계산 | gradient |
| --- | --- | --- |
| $\hat y$ | $2(\hat y - y) = 2 \times (0.5575 - 1)$ | $-0.8850$ |
| $z_3$ | $-0.8850 \times \hat y(1 - \hat y) = -0.8850 \times 0.5575 \times 0.4425$ | $-0.2183$ |
| $h_1$ | $-0.2183 \times v_1 = -0.2183 \times 1$ | $-0.2183$ |
| $h_2$ | $-0.2183 \times v_2 = -0.2183 \times (-1)$ | $+0.2183$ |
| $z_1$ | $-0.2183 \times h_1(1 - h_1) = -0.2183 \times 0.7311 \times 0.2689$ | $-0.0429$ |
| $z_2$ | $0.2183 \times h_2(1 - h_2) = 0.2183 \times 0.5 \times 0.5$ | $0.0546$ |

![XOR network 의 입력 [1, 0] 에 대한 backward. ŷ 의 gradient −0.8850 → z₃ 의 gradient −0.2183 → v₁ = 1 을 곱한 h₁ 의 gradient −0.2183 과 v₂ = −1 을 곱한 h₂ 의 gradient +0.2183 → sigmoid 기울기 0.1966, 0.25 를 곱한 z₁ 의 gradient −0.0429 와 z₂ 의 gradient 0.0546](figures/xor-net-backward.svg)

표의 $h_1$, $h_2$ 줄처럼 정답이 없는 hidden neuron 에도 출력을 키울 때 오차 제곱이 변하는 비율이 gradient 로 전해지는데, 이것이 credit
assignment 문제의 답입니다. $h_1$ 의 gradient 는 음수라 $h_1$ 을 키우면 오차가 줄고, $h_2$ 의 gradient 는 양수라 $h_2$ 를 키우면 오차가 커집니다.
$v_2 = -1$ 이라 $h_2$ 가 클수록 $\hat y$ 가 작아지는데, 지금 $\hat y = 0.5575$ 는 정답 1 보다 작으니 $h_2$ 를 줄이라는 이 부호가 맞습니다. 출력에
곱해지는 weight $v$ 의 크기가 클수록 그 hidden neuron 이 받는 gradient 도 커집니다.

> **오해** backpropagation 은 hidden neuron 마다 정답을 만들어 줍니다.
>
> **사실** backward 가 전하는 것은 정답이 아니라 출력을 바꿀 때 loss 가 변하는 비율이고, $h_1$ 이 무엇을 계산하는 neuron 이 될지는 매 step 에서 이 비율을 따라 고친 결과로 정해집니다.

<details><summary><b>심화: 아홉 parameter 의 gradient</b></summary>

위 표의 gradient 에 곱셈의 다른 입력(hidden 출력이나 입력 $x$)이나 덧셈의 1 을 곱하면 parameter 별 gradient 가 나옵니다.

| 순서 | 값 | 계산 | gradient |
| --- | --- | --- | --- |
| 1 | $\ell$ | 출발점 | 1 |
| 2 | $\hat y$ | $2(\hat y - y) = 2 \times (0.5575 - 1)$ | $-0.8850$ |
| 3 | $z_3$ | $-0.8850 \times \hat y(1 - \hat y) = -0.8850 \times 0.5575 \times 0.4425$ | $-0.2183$ |
| 4 | $v_1$, $v_2$, $b_3$ | $-0.2183 \times h_1$, $-0.2183 \times h_2$, $-0.2183 \times 1$ | $-0.1596$, $-0.1092$, $-0.2183$ |
| 5 | $h_1$ | $-0.2183 \times v_1 = -0.2183 \times 1$ | $-0.2183$ |
| 6 | $h_2$ | $-0.2183 \times v_2 = -0.2183 \times (-1)$ | $+0.2183$ |
| 7 | $z_1$ | $-0.2183 \times h_1(1 - h_1) = -0.2183 \times 0.7311 \times 0.2689$ | $-0.0429$ |
| 8 | $z_2$ | $0.2183 \times h_2(1 - h_2) = 0.2183 \times 0.5 \times 0.5$ | $0.0546$ |
| 9 | $w_{11}$, $w_{12}$, $b_1$ | $-0.0429 \times x_1$, $-0.0429 \times x_2$, $-0.0429 \times 1$ | $-0.0429$, $0$, $-0.0429$ |
| 10 | $w_{21}$, $w_{22}$, $b_2$ | $0.0546 \times x_1$, $0.0546 \times x_2$, $0.0546 \times 1$ | $0.0546$, $0$, $0.0546$ |

$x_2 = 0$ 이라 $w_{12}$ 와 $w_{22}$ 의 gradient 는 0 입니다. 0 인 입력은 $z$ 에 아무 영향을 주지 않았으니 그 weight 를 고칠 이유도 없습니다.

</details>

**확인 문제.** $z_3$ 의 gradient 는 위와 같은 $-0.2183$ 이고 $v_1$ 만 2 라면 $h_1$ 과 $z_1$ 의 gradient 는 얼마일까요?

<details><summary>답 보기</summary>

$h_1$ 의 gradient 는 $z_3$ 의 gradient 에 곱셈의 다른 입력 $v_1$ 을 곱한 값입니다.

$$
\frac{\partial \ell}{\partial h_1} = -0.2183 \times v_1 = -0.2183 \times 2 = -0.4366
$$

$z_1$ 의 gradient 는 여기에 sigmoid 의 기울기 $h_1(1 - h_1) = 0.7311 \times 0.2689 = 0.1966$ 을 곱한 값입니다.

$$
\frac{\partial \ell}{\partial z_1} = -0.4366 \times 0.1966 \approx -0.0858
$$

출력에 두 배로 곱해지는 hidden neuron 이라 gradient 도 두 배가 되었습니다.

</details>

<details><summary><b>심화: central difference 로 확인한 gradient</b></summary>

backward 로 구한 값이 맞는지는 central difference(숫자를 $+h$, $-h$ 로 바꿔 잰 두 결과의 차이를 $2h$ 로 나누는 방법)로 확인합니다. $w_{11}$ 만
$1 \pm 0.01$ 로 바꾸고 나머지는 그대로 둔 채 이 sample 의 오차 제곱을 다시 계산하면, $w_{11} = 1.01$ 에서는 0.195370 이고 $w_{11} = 0.99$
에서는 0.196229 입니다.

$$
\frac{0.195370 - 0.196229}{0.02} = \frac{-0.000859}{0.02} \approx -0.0430
$$

backward 의 $-0.0429$ 와 거의 같고, 남은 차이는 중간 값을 넷째 자리에서 반올림한 데서 생깁니다. 새 연산의 backward 규칙을 직접 만들었을 때 이렇게
확인하는데, PyTorch 의 `torch.autograd.gradcheck` 도 같은 방식으로 작은 차이로 잰 비율과 backward 결과를 비교합니다.

</details>

<details><summary><b>심화: 네 sample 의 평균 gradient 와 한 번의 update</b></summary>

$L$ 이 네 오차 제곱의 평균이므로 parameter 의 gradient 도 sample 마다 구한 gradient 의 평균입니다. 나머지 세 sample 도 같은 순서로 계산하면
중간 값은 아래와 같습니다.

| 입력 | 정답 | $\hat y$ | $2(\hat y - y)$ | $z_3$ 의 gradient | $z_1$ 의 gradient | $z_2$ 의 gradient |
| --- | --- | --- | --- | --- | --- | --- |
| $[0, 0]$ | 0 | 0.5575 | 1.1150 | 0.2751 | 0.0688 | $-0.0541$ |
| $[0, 1]$ | 1 | 0.5575 | $-0.8850$ | $-0.2183$ | $-0.0429$ | 0.0546 |
| $[1, 0]$ | 1 | 0.5575 | $-0.8850$ | $-0.2183$ | $-0.0429$ | 0.0546 |
| $[1, 1]$ | 0 | 0.5374 | 1.0748 | 0.2672 | 0.0281 | $-0.0525$ |

$[1, 1]$ 에서 $z_3$ 의 gradient 는 $1.0748 \times 0.5374 \times 0.4626 = 0.2672$ 이고, $z_1$ 의 gradient 는 $0.2672 \times v_1 \times
h_1(1 - h_1) = 0.2672 \times 1 \times 0.8808 \times 0.1192 = 0.0281$ 입니다. 여기에 입력이나 hidden 출력을 곱하면 sample 별 parameter gradient
가 나옵니다.

| 입력 | $w_{11}$ | $w_{12}$ | $b_1$ | $w_{21}$ | $w_{22}$ | $b_2$ | $v_1$ | $v_2$ | $b_3$ |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| $[0, 0]$ | 0 | 0 | 0.0688 | 0 | 0 | $-0.0541$ | 0.1376 | 0.0740 | 0.2751 |
| $[0, 1]$ | 0 | $-0.0429$ | $-0.0429$ | 0 | 0.0546 | 0.0546 | $-0.1596$ | $-0.1092$ | $-0.2183$ |
| $[1, 0]$ | $-0.0429$ | 0 | $-0.0429$ | 0.0546 | 0 | 0.0546 | $-0.1596$ | $-0.1092$ | $-0.2183$ |
| $[1, 1]$ | 0.0281 | 0.0281 | 0.0281 | $-0.0525$ | $-0.0525$ | $-0.0525$ | 0.2353 | 0.1953 | 0.2672 |
| 평균 | $-0.0037$ | $-0.0037$ | 0.0028 | 0.0005 | 0.0005 | 0.0007 | 0.0134 | 0.0127 | 0.0264 |

gradient 의 부호는 sample 마다 엇갈립니다. $b_3$ 의 gradient 는 정답이 0 인 sample 에서 양수(줄여야 함)이고, 정답이 1 인 sample 에서 음수(키워야
함)입니다. 평균은 양수인데, 정답의 평균은 0.5 이고 네 예측의 평균은 $(0.5575 \times 3 + 0.5374) \div 4 = 0.5525$ 로 조금 높기 때문입니다. $\eta = 1$
로 "지금 값 $-$ 평균 gradient" 를 계산해 고친 값은 아래와 같습니다.

| parameter | $w_{11}$ | $w_{12}$ | $b_1$ | $w_{21}$ | $w_{22}$ | $b_2$ | $v_1$ | $v_2$ | $b_3$ |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 지금 값 | 1 | 1 | 0 | 1 | 1 | $-1$ | 1 | $-1$ | 0 |
| 새 값 | 1.0037 | 1.0037 | $-0.0028$ | 0.9995 | 0.9995 | $-1.0007$ | 0.9866 | $-1.0127$ | $-0.0264$ |

새 값으로 forward 를 다시 하면 $[1, 1]$ 은 $z_1 = 1.0037 + 1.0037 - 0.0028 = 2.0046$, $h_1 = 0.8813$, $z_2 = 0.9995 + 0.9995 - 1.0007 =
0.9983$, $h_2 = 0.7307$, $z_3 = 0.9866 \times 0.8813 - 1.0127 \times 0.7307 - 0.0264 = 0.1031$, $\hat y = 0.5258$ 입니다.

| 입력 | 정답 | update 전 $\hat y$ | update 후 $\hat y$ | update 전 오차 제곱 | update 후 오차 제곱 |
| --- | --- | --- | --- | --- | --- |
| $[0, 0]$ | 0 | 0.5575 | 0.5483 | 0.3108 | 0.3006 |
| $[0, 1]$ | 1 | 0.5575 | 0.5471 | 0.1958 | 0.2051 |
| $[1, 0]$ | 1 | 0.5575 | 0.5471 | 0.1958 | 0.2051 |
| $[1, 1]$ | 0 | 0.5374 | 0.5258 | 0.2888 | 0.2765 |
| loss (평균) | | | | 0.2478 | 0.2468 |

![한 번의 update 전후 sample 별 오차 제곱. [0, 0] 0.3108 → 0.3006, [0, 1]·[1, 0] 0.1958 → 0.2051, [1, 1] 0.2888 → 0.2765, 평균 loss 0.2478 → 0.2468](figures/xor-step-loss.svg)

loss 는 0.2478 에서 0.2468 로 줄었지만 $[0, 1]$ 과 $[1, 0]$ 의 오차 제곱은 오히려 늘었습니다. gradient descent 는 네 sample 의 평균을 줄이는
방향으로 움직이므로, 한 step 에서 일부 sample 이 나빠지는 일은 흔합니다.

</details>

## 학습 결과

네 sample 로 forward 와 backward 를 하고 평균 gradient 로 아홉 parameter 를 고치는 step 을 $\eta = 1$ 로 2,000 번 되풀이했습니다.

| step | loss | $[0, 0]$ 의 $\hat y$ | $[0, 1]$, $[1, 0]$ 의 $\hat y$ | $[1, 1]$ 의 $\hat y$ |
| --- | --- | --- | --- | --- |
| 0 | 0.2478 | 0.558 | 0.558 | 0.537 |
| 100 | 0.2270 | 0.475 | 0.534 | 0.497 |
| 500 | 0.0258 | 0.158 | 0.844 | 0.173 |
| 2000 | 0.0020 | 0.048 | 0.957 | 0.045 |

![2,000 step 동안의 loss 곡선. 처음 100 step 은 0.25 근처에서 거의 평평하다가 200 ~ 500 step 사이에 급히 떨어진다. 1,000 step 에서는 0.0059 이고 2,000 step 에서는 0.0020 이다](figures/xor-loss.svg)

2,000 step 뒤에는 0.5 를 기준으로 네 입력을 모두 맞힙니다. 학습이 끝난 parameter 를 소수 둘째 자리까지 적으면 아래와 같습니다.

| neuron | weight | bias | 출력이 0.5 를 넘는 영역 |
| --- | --- | --- | --- |
| $h_1$ | $w_{11} = w_{12} = 5.64$ | $b_1 = -2.40$ | $x_1 + x_2 > 2.40 \div 5.64 \approx 0.43$ |
| $h_2$ | $w_{21} = w_{22} = 4.12$ | $b_2 = -6.33$ | $x_1 + x_2 > 6.33 \div 4.12 \approx 1.54$ |
| 출력 | $v_1 = 7.84$, $v_2 = -8.35$ | $b_3 = -3.61$ | $h_1$ 이 크고 $h_2$ 가 작을 때 |

$h_1$ 은 $x_1 + x_2 > 0.43$ 에서 켜지니 입력 중 하나라도 1 이면 켜지는 OR 에 가깝고, $h_2$ 는 $x_1 + x_2 > 1.54$ 에서 켜지니 둘 다 1 일
때만 켜지는 AND 에 가깝습니다. 출력은 $h_1$ 에 큰 양수 7.84 를 곱하고 $h_2$ 에 큰 음수 $-8.35$ 를 곱하므로 OR 이면서 AND 는 아닐 때 켜지는데,
이 조건이 XOR 입니다.

![학습된 network 가 출력 0.5 를 넘기는 영역. h₁ 의 경계 x₁ + x₂ ≈ 0.43 과 h₂ 의 경계 x₁ + x₂ ≈ 1.54 사이의 띠에 정답이 1 인 (0, 1), (1, 0) 이 들어 있다](figures/xor-learned.svg)

network 전체의 출력이 0.5 를 넘는 곳은 $x_1 + x_2$ 가 약 0.41 ~ 1.54 인 띠라서 두 hidden neuron 의 경계 0.43, 1.54 와 거의 겹칩니다.
$h_1$ 이 OR 를 맡고 $h_2$ 가 AND 를 맡도록 정해 준 사람은 없습니다. 두 hidden neuron 은 출력의 오차를 줄이는 gradient 를 따라 고쳐지다가 그
역할을 맡게 되었습니다.

<details><summary><b>심화: 학습된 network 에 [1, 1] 을 넣은 계산</b></summary>

$[1, 1]$ 을 넣으면 $h_1 = \sigma(5.64 \times 2 - 2.40) = \sigma(8.88) \approx 1.00$, $h_2 = \sigma(4.12 \times 2 - 6.33) = \sigma(1.91) \approx 0.87$ 입니다.

$$
z_3 \approx 7.84 \times 1.00 - 8.35 \times 0.87 - 3.61 = 7.84 - 7.26 - 3.61 = -3.03
$$

$z_3$ 이 음수라 $\hat y$ 는 0.5 보다 작고, 0 으로 예측해 XOR 의 정답 0 과 맞습니다. $h_2$ 가 켜진 만큼 큰 음수 $v_2$ 가 곱해져 출력을 끕니다.

</details>

## vanishing gradient

backward 에서 sigmoid 를 하나 지날 때마다 그 기울기가 gradient 에 곱해지는데, 이 기울기는 최대 0.25 라서 출력에서 멀어질수록 gradient 가
작아집니다. XOR network 의 입력 $[1, 0]$ 에서도 $z_3$ 의 gradient 는 $-0.2183$ 이었습니다. sigmoid 를 한 번 더 지나면서 $z_1$ 은
$\sigma'(1) = 0.7311 \times 0.2689 = 0.1966$ 이 곱해져 $-0.0429$ 가 되었고, $z_2$ 는 $\sigma'(0) = 0.5 \times 0.5 = 0.25$ 가 곱해져 0.0546
이 되어 둘 다 4 ~ 5 분의 1 로 줄었습니다.

학습 곡선이 처음 100 step 동안 거의 평평했던 데에도 이 곱셈이 한 원인입니다. step 0 의 평균 gradient 를 보면, 출력 쪽에서 가장 큰 $b_3$ 은 네 sample 의
값을 평균한 $(0.2751 - 0.2183 - 0.2183 + 0.2672) \div 4 = 0.0264$ 입니다. 그런데 hidden 쪽에서 가장 큰 $w_{11}$ 은
$(0 + 0 - 0.0429 + 0.0281) \div 4 = -0.0037$ 로 크기가 7 분의 1 에 그쳐서, hidden neuron 이 거의 움직이지 않습니다.

이 7 분의 1 에는 두 원인이 섞여 있습니다. sample 마다 $z_1$ 의 gradient 가 $z_3$ 의 gradient 보다 4 ~ 10 분의 1 로 작아진 것(sigmoid 기울기가 곱해진 결과)과,
sample 사이에 부호가 엇갈려 평균에서 일부 상쇄된 것입니다. hidden neuron 이 입력을 구별하기 시작한 200 ~ 500 step 사이에야 loss 가 빠르게 떨어졌습니다.

층이 많으면 이 곱이 쌓입니다. sigmoid 층 $n$ 개를 지난 gradient 에는 0.25 이하의 수가 $n$ 번 곱해지니, 가장 커도 처음의 $0.25^n$ 배입니다.

| sigmoid 층 수 | 1 | 2 | 3 | 5 | 10 |
| --- | --- | --- | --- | --- | --- |
| 곱해지는 값의 최댓값 $0.25^n$ | 0.25 | 0.0625 | 0.0156 | 0.00098 | 0.00000095 |

![sigmoid 층을 n 개 지날 때 gradient 에 곱해지는 sigmoid 기울기의 곱이 가질 수 있는 가장 큰 값. 1 층 0.25, 2 층 0.0625, 3 층 0.0156, 5 층 0.00098, 10 층 0.00000095 로, 층이 하나 늘 때마다 4 분의 1 이하로 준다](figures/vanishing-gradient.svg)

층이 다섯 개면 $0.25^5 = 0.00098$ 이라 입력에 가까운 층의 gradient 가 출력 쪽의 1000 분의 1 이하가 되고, 그 층은 거의 배우지 못합니다. 이렇게
입력 쪽으로 갈수록 gradient 가 사라지는 현상을 **vanishing gradient** 라고 합니다.

이 문제를 줄이는 방법 하나는 activation function 을 ReLU 로 바꾸는 것입니다. ReLU 는 입력이 음수면 0 을 출력하고 양수면 입력을 그대로 출력해서, 양수일 때
기울기가 1 입니다. 다른 하나는 입력을 출력에 그대로 더하는 연결을 두어 gradient 가 곱해지지 않고 지나가는 길을 만드는 것이고, 이 연결은
[ResNet](../resnet/README.md) 에서 다룹니다.

**확인 문제.** sigmoid 층 세 개를 거친 gradient 는 sigmoid 기울기의 곱만 따졌을 때 가장 커도 처음의 몇 배일까요? 세 층의 출력이 모두 0.9 라면 어떨까요?

<details><summary>답 보기</summary>

가장 클 때는 세 층 모두 기울기가 0.25 일 때라 $0.25 \times 0.25 \times 0.25 = 0.0156$ 배입니다. 출력이 0.9 이면 기울기는 $\sigma(1 - \sigma) =
0.9 \times 0.1 = 0.09$ 라서 $0.09 \times 0.09 \times 0.09 \approx 0.00073$ 배입니다. 출력이 1 에 붙을수록 gradient 가 더 빨리 사라집니다.

</details>

## 처음 숫자를 서로 다르게 두는 이유

perceptron 은 $w = [0, 0]$, $b = 0$ 에서 출발해도 잘 배웠지만, 두 층 network 를 모든 parameter 0 에서 출발시키면 이 XOR 문제에서는 gradient
아홉 개가 모두 0 이 되어 아무것도 배우지 못합니다(계산은 아래 심화).

0 이 아니어도 두 hidden neuron 이 똑같은 값에서 출발하면 문제가 생깁니다. 두 neuron 의
weight 가 모두 $[1, 1]$ 이고 bias 가 0 이며 출력 쪽이 $v_1 = v_2 = 1$, $b_3 = 0$ 이면, forward 값이 같고 backward 에서 받는 gradient 도 같습니다. 입력
$[1, 0]$ 에서는 $z_3$ 의 gradient $-0.0574$(계산은 아래 심화)에 $v = 1$ 과 $\sigma'(1) = 0.1966$ 을 곱한 $-0.0113$ 이 두 neuron 의 $z$ 에 똑같이 들어옵니다. 같은
양만큼 고쳐지니 다음 step 에도 같은 일이 되풀이됩니다. $v_1$ 과 $v_2$ 가 다르면 곱해지는 값이 달라 gradient 도 달라지므로 이 대칭은 깨집니다.

![두 hidden neuron 이 같은 weight [1, 1], bias 0 에서 출발하면 같은 gradient −0.0113 을 받아 같은 값으로 고쳐지고, 2,000 step 뒤에도 둘 다 weight 5.34, bias −0.38 이라 직선 하나밖에 긋지 못한다](figures/symmetry.svg)

2,000 step 뒤에도 두 neuron 은 모두 weight 5.34, bias $-0.38$ 로 똑같습니다. 예측은 $[0, 0]$ 이 0.069, $[0, 1]$·$[1, 0]$ 이 0.662, $[1, 1]$ 이
0.670 이라 $[1, 1]$ 을 틀리고(loss 0.1708), 20,000 step 을 학습해도 loss 는 0.167 근처에서 멈춥니다.

두 neuron 이 늘 같은 값을 출력하면 $z_3 = (v_1 + v_2)\,h + b_3$ 이라 $v_1 + v_2$ 배로 곱해지는 neuron 하나와 같습니다.
그래서 직선 하나밖에 긋지 못하고, perceptron 이 XOR 를 못 푼 것과 같은 이유로 풀지 못합니다.

그래서 parameter 는 서로 다른 작은 random 값으로 출발시킵니다. PyTorch 의 `nn.Linear` 는 기본으로 weight 와 bias 를 $-1/\sqrt{\text{입력 수}}$
와 $+1/\sqrt{\text{입력 수}}$ 사이에서 균등하게 뽑습니다. 입력이 2 개면 $\pm 1/\sqrt 2 \approx \pm 0.71$ 사이입니다.

<details><summary><b>심화: 모두 0 에서 출발한 network 와 같은 값에서 출발한 두 neuron 의 backward</b></summary>

모든 parameter 가 0 이면 $h_1 = h_2 = \sigma(0) = 0.5$ 이고 $\hat y = 0.5$ 입니다. 그래서 $z_3$ 의 gradient 는 정답이 0 인 sample 에서
$2 \times (0.5 - 0) \times 0.25 = 0.25$ 이고, 정답이 1 인 sample 에서는 $2 \times (0.5 - 1) \times 0.25 = -0.25$ 라서 넷을 평균하면 0 입니다.
출력 weight 의 gradient 도 여기에 $h = 0.5$ 를 곱해 평균하니 0 이고, hidden 쪽은 $v_1 = v_2 = 0$ 을 곱하니 처음부터 0 입니다.

두 hidden neuron 이 같은 값(weight $[1, 1]$, bias 0, $v_1 = v_2 = 1$)에서 출발하면 입력 $[1, 0]$ 에서 $z_1 = z_2 = 1$, $h_1 = h_2 = 0.7311$, $z_3 = 0.7311 + 0.7311 = 1.4622$, $\hat y = 0.8119$ 입니다. $\hat y$ 의 gradient 는
$2 \times (0.8119 - 1) = -0.3763$ 이고 $z_3$ 의 gradient 는 $-0.3763 \times 0.8119 \times 0.1881 \approx -0.0574$ 입니다.

| 값 | $h_1$ 쪽 | $h_2$ 쪽 |
| --- | --- | --- |
| hidden 출력의 gradient ($z_3$ 의 gradient $\times v$) | $-0.0574 \times 1 = -0.0574$ | $-0.0574 \times 1 = -0.0574$ |
| $z$ 의 gradient ($\times \sigma'(1) = 0.1966$) | $-0.0113$ | $-0.0113$ |
| 첫째 입력의 weight 의 gradient ($\times x_1 = 1$) | $-0.0113$ | $-0.0113$ |
| 출력 weight 의 gradient ($z_3$ 의 gradient $\times h$) | $-0.0420$ | $-0.0420$ |

두 열이 모든 줄에서 같습니다. 네 sample 을 평균해도 같고, 고친 뒤의 값도 같으므로 이 대칭은 학습이 끝날 때까지 깨지지 않습니다.

</details>

**확인 문제.** hidden neuron 이 4 개인 network 의 hidden weight 와 bias 를 모두 같은 값으로, 출력 weight 도 모두 같은 값으로 출발시켰습니다. 학습이 끝난 뒤 hidden layer 가 긋는
서로 다른 직선은 몇 개일까요?

<details><summary>답 보기</summary>

한 개입니다. 출력 weight 까지 같아서 네 neuron 이 늘 같은 gradient 를 받아 같은 값으로 남으므로 모두 같은 직선 하나를 긋습니다. 출력 weight 가 서로 다르면 hidden 이 받는 gradient 도 달라져 대칭이 깨집니다.

</details>

## PyTorch autograd

PyTorch 에서 이 강의의 계산을 맡는 부분이 autograd 입니다. `requires_grad=True` 로 만든 tensor(PyTorch 의 숫자 묶음)로 계산하면, PyTorch 는 연산마다
결과와 함께 그 연산의 backward 규칙을 담은 `grad_fn` 을 남깁니다. `L = (a * b + c) * f` 를 계산하면 `L.grad_fn` 은 `MulBackward0` 이고, 그 앞은
`AddBackward0` 이며, 다시 그 앞은 `MulBackward0` 입니다. 사용자가 직접 만든 tensor(leaf)에는 받은 gradient 를 `.grad` 에 더하는 `AccumulateGrad` 가
연결됩니다.

![PyTorch 가 L = (a × b + c) × f 를 계산하며 기록한 graph. L 의 grad_fn 인 MulBackward0 은 d = 4 와 f = −2 를 저장하고, AddBackward0 을 지나 a = 2 와 b = −3 을 저장한 MulBackward0 으로 이어진다. leaf 마다 붙은 AccumulateGrad 가 a.grad = 6, b.grad = −4, c.grad = −2, f.grad = 4 를 쌓는다](figures/autograd-graph.svg)

`L.backward()` 는 이 graph 를 거꾸로 따라가며 앞의 backward 표와 같은 계산을 해서, 실행하면 `a.grad`, `b.grad`, `c.grad`, `f.grad` 가 표와
같은 6, $-4$, $-2$, 4 로 나옵니다. 중간 값 $p$ 나 $d$ 의 `.grad` 는 따로 요청하지 않으면 남기지 않습니다.

| 강의의 개념 | PyTorch 에서의 모습 |
| --- | --- |
| local derivative 에 필요한 forward 값 | `MulBackward0` 은 두 입력을, `SigmoidBackward0` 은 출력을 저장합니다 |
| 여러 곳에 쓰인 값의 gradient 더하기 | `.grad` 에 덮어쓰지 않고 더합니다. `L = q + a` 의 `a.grad` 는 2 + 1 = 3 |
| forward 마다 새로 그리는 graph | 공식 문서에 따르면 graph 는 iteration(데이터 한 묶음으로 forward, backward, update 를 한 번 하는 단위)마다 처음부터 다시 만듭니다 |
| backward 뒤의 중간 값 | `backward()` 가 끝나면 저장한 값을 지웁니다. forward 를 다시 하지 않고 같은 graph 로 `backward()` 를 또 호출하면 오류가 납니다 |

로봇을 움직일 때는 backward 를 하지 않으니 graph 도 중간 값도 필요 없습니다. 그래서 LeRobot 의 ACT 구현은 행동을 고르는 `select_action` 함수에
`torch.no_grad()` 를 적용해, 그 안의 계산을 graph 에 기록하지 않습니다.

학습할 때 일부 parameter 를 고정하려면 그 parameter 에 `requires_grad_(False)` 를 적용합니다. 그러면 autograd 가 그 parameter 의 gradient 를 계산하지 않습니다.

> **오해** `backward()` 를 부르면 `.grad` 가 새 gradient 로 바뀝니다.
>
> **사실** `.grad` 는 길별 gradient 를 합치려고 늘 더해 쌓고, 이 규칙은 학습 step 사이에도 적용됩니다. `L = q + a` 를 forward 부터 다시 계산해 backward 를 한 번 더 부르면 `a.grad` 가 2 +
> 1 = 3 이 아니라 3 + 3 = 6 이 되므로, 학습 loop(forward, backward, update 를 되풀이하는 반복)는 매 step gradient 를 0 으로 지우고 시작합니다.

## 핵심 질문

답을 열기 전에 자기 말로 먼저 말해 봅니다.

backward 는 어디서 출발해 무엇을 곱하며 gradient 를 채우고, 여러 곳에 쓰인 값은 어떻게 처리할까요?

<details><summary>답 보기</summary>

$\frac{\partial L}{\partial L} = 1$ 에서 출발해 연산마다 local derivative(덧셈 1, 곱셈 다른 입력, sigmoid $\sigma(1 - \sigma)$)를 곱하며 topological
order 의 반대로 갑니다. $L = (a \times b + c) \times f$ 에서는 $\frac{\partial L}{\partial a} = (-2) \times 1 \times (-3) = 6$ 입니다. 여러 곳에 쓰인
값은 길별 gradient 를 더해서, $L = q + a$ 의 $a$ 는 2 + 1 = 3 을 받습니다.

</details>

reverse-mode 는 parameter 가 몇 개여도 왜 backward 한 번이면 되고, 그 대가는 무엇일까요?

<details><summary>답 보기</summary>

출력 하나에서 출발해 거슬러 가므로 parameter 가 9 개든 8천만 개든 backward 한 번에 모든 gradient 가 나옵니다. 그 대가로 forward 의 중간 값을
저장해야 합니다.

</details>

정답이 없는 hidden neuron 은 어떻게 gradient 를 받고, 학습이 끝나면 어떤 역할을 맡게 될까요?

<details><summary>답 보기</summary>

출력의 오차가 weight 를 거쳐 거꾸로 전해져서, 정답이 없는 hidden neuron 도 출력을 키울 때 오차가 변하는 비율을 gradient 로 받습니다. XOR network 에서는
2,000 step 뒤 두 hidden neuron 이 각각 OR 와 AND 의 역할을 맡았습니다.

</details>

vanishing gradient 는 왜 생기고, 같은 값에서 출발한 hidden neuron 은 왜 문제일까요?

<details><summary>답 보기</summary>

sigmoid 를 지날 때마다 0.25 이하의 기울기가 곱해져서 입력 쪽으로 갈수록 gradient 가 사라집니다. 같은 값에서 출발한 hidden neuron 은 늘 같은 gradient 를
받아 끝까지 같은 neuron 으로 남아서, neuron 이 둘이어도 직선 하나밖에 긋지 못합니다.

</details>

PyTorch autograd 는 무엇을 기록하고 `.grad` 에는 어떻게 쌓을까요?

<details><summary>답 보기</summary>

forward 중에 연산마다 `grad_fn` 과 backward 에 쓸 값을 기록해 graph 를 만들고, `backward()` 를 부르면 leaf 의 `.grad` 에 gradient 를 더해 쌓습니다.
그래서 학습 loop 는 매 step gradient 를 0 으로 지우고 시작합니다.

</details>

이 강의에서는 숫자 하나하나를 node 로 두고 계산했습니다. weight 가 수십만 개인 network 에서 같은 계산을 tensor 단위로 한꺼번에 하는 방법과, 매 step
gradient 를 지운 뒤 update 하는 학습 loop 는 다음 강의 [PyTorch Training Loop](../pytorch-mlp/README.md) 에서 다룹니다.

## 참고 자료

- Rumelhart, Hinton, Williams, [Learning representations by back-propagating errors](https://www.nature.com/articles/323533a0) (1986) — hidden
  unit 의 weight 를 오차를 거꾸로 전해 학습시킨 원 논문입니다. 네 쪽 분량입니다
- Baydin et al., [Automatic Differentiation in Machine Learning: a Survey](https://jmlr.org/papers/v18/17-468.html) (2018) — 3장에서 같은
  예제로 forward-mode 와 reverse-mode 를 나란히 계산하고, 3.2 절에서 두 방식의 계산량과 메모리를 비교합니다
- Andrej Karpathy, [The spelled-out intro to neural networks and backpropagation: building micrograd](https://www.youtube.com/watch?v=VMj-3S1tku0)
  — $L = (a \times b + c) \times f$ 같은 작은 graph 의 backward 를 손으로 채우고, 같은 계산을 작은 autograd 로 만드는 과정까지 보여 주는 영상입니다
- 3Blue1Brown, [Backpropagation, intuitively](https://www.youtube.com/watch?v=Ilg3gGewQ5U)·[Backpropagation calculus](https://www.youtube.com/watch?v=tIeHLnjs5U8)
  — gradient 가 층을 거슬러 가는 모습을 그림으로 보여 주는 두 영상입니다
- Stanford CS231n, [Backpropagation, Intuitions](https://cs231n.github.io/optimization-2/) — 덧셈·곱셈·max 연산이 gradient 를 어떻게 나누는지 정리한 강의 노트입니다
- Christopher Olah, [Calculus on Computational Graphs: Backpropagation](https://colah.github.io/posts/2015-08-Backprop/) — 여러 길의 gradient
  를 더하는 규칙과 forward-mode·reverse-mode 의 차이를 graph 그림으로 설명합니다
- PyTorch, [Autograd mechanics](https://docs.pytorch.org/docs/stable/notes/autograd.html) — forward 중에 graph 를 기록하는 방식, 저장하는
  중간 값, no-grad mode, `requires_grad` 로 parameter 를 고정하는 방법을 설명합니다
- PyTorch, [A Gentle Introduction to torch.autograd](https://docs.pytorch.org/tutorials/beginner/blitz/autograd_tutorial.html) — `grad_fn` 으로
  이어진 graph 와 `backward()` 를 짧은 코드로 보여 주는 tutorial 입니다
