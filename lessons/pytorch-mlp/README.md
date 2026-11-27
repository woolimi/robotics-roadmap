---
id: pytorch-mlp
title: PyTorch Training Loop
branch: core
requires: [autograd]
hours: 2
summary: mini-batch 마다 forward·loss·backward·parameter 고치기를 되풀이하는 학습 loop 를 다룹니다. softmax cross-entropy, SGD·momentum·Adam, 입력 normalization, loss curve 와 early stopping, GPU memory, LeRobot 의 학습 기본값을 봅니다.
papers:
  - title: "A Stochastic Approximation Method"
    authors: Herbert Robbins, Sutton Monro
    year: 1951
    url: https://doi.org/10.1214/aoms/1177729586
  - title: "Adam: A Method for Stochastic Optimization"
    authors: Diederik P. Kingma, Jimmy Ba
    year: 2014
    url: https://arxiv.org/abs/1412.6980
  - title: "Delving Deep into Rectifiers: Surpassing Human-Level Performance on ImageNet Classification"
    authors: Kaiming He, Xiangyu Zhang, Shaoqing Ren, Jian Sun
    year: 2015
    url: https://arxiv.org/abs/1502.01852
  - title: "What Matters in Learning from Offline Human Demonstrations for Robot Manipulation"
    authors: Ajay Mandlekar et al.
    year: 2021
    url: https://arxiv.org/abs/2108.03298
---

# PyTorch Training Loop

```animation
pytorch-mlp-intro
```

PyTorch 는 neural network 를 만들고 학습하는 Python library 입니다. 로봇 팔이 시연을 따라 하도록 policy(카메라 사진과 관절 값을 보고 다음 행동을 정하는
network)를 학습시키는 Hugging Face 의 로봇 학습 library LeRobot 도 PyTorch 로 만들어져 있고, 기본 설정에서는 같은 계산을 100,000 번 되풀이합니다. 그 한 번에 GPU 는 무엇을 계산하고
있을까요?

한 번의 계산은 데이터 한 묶음을 network 에 넣어 예측을 얻는 forward 에서 시작합니다. 예측과 정답의 차이는 숫자 하나(loss)로 만들고, 그 숫자에서
거꾸로 parameter 마다 gradient 를 구합니다(backward). 마지막으로 optimizer(gradient 로 parameter 를 고치는 규칙)가 parameter 를 조금 고치면 한 번(step)이
끝납니다. 이 순서를 되풀이하는 학습 과정을 training loop 라고 부릅니다.

이 강의는 손글씨 숫자를 맞히는 작은 network 로 그 한 번을 직접 계산해 보고, 마지막에 LeRobot 의 기본값과 비교합니다.

## tensor 와 batch

이 강의의 예제는 손글씨 숫자 사진을 보고 0 ~ 9 중 어느 숫자인지 맞히는 network 입니다. 데이터는 가로·세로 28 pixel 인 흑백 사진을 모은 MNIST 로,
학습용 60,000 장과 시험용 10,000 장에 "이 사진은 7" 같은 정답(label)이 붙어 있습니다. 고를 수 있는 답 하나하나를 class 라고 하므로 class 는
10 개입니다. network 는 사진의 행을 차례로 이어 붙여 0 ~ 1 사이 밝기 숫자 $28 \times 28 = 784$ 개짜리 한 줄로 펴서(flatten) 입력으로 씁니다.

![4 × 4 이미지의 네 행을 이어 붙여 숫자 16 개짜리 한 줄로 펴는 flatten](figures/flatten.svg)

첫 층의 neuron 이 256 개면 사진 한 장을 첫 층에 넣는 데만 곱셈이 $784 \times 256 = 200{,}704$ 번 필요하고, 곱셈 하나마다 computational graph
에 node 를 만들면 node 를 기록하는 데 시간을 대부분 쓰게 됩니다. 그래서 PyTorch 는 이 곱셈 전체를 "행렬 곱 한 번" 이라는 node 하나로 기록하고,
backward 에서도 gradient 를 묶음째 구합니다. PyTorch 에서 gradient 를 자동으로 구하는 부분을 autograd 라고 부릅니다.

![곱셈 하나마다 node 를 둔 graph(200,704 개)와 같은 계산을 행렬 곱 node 하나로 기록한 graph](figures/value-vs-tensor.svg)

이렇게 숫자를 여러 방향(축)으로 늘어놓은 묶음을 **tensor** 라고 하고, 축마다 숫자가 몇 개인지 적은 것을 shape 라고 합니다. 펴 놓은 사진
한 장의 shape 는 $(784)$ 입니다.

사진 여러 장을 한 번에 계산하려고 쌓은 묶음은 batch 입니다. 100 장을 쌓으면 shape 가 $(100, 784)$ 이고, 첫 축은 몇 번째 사진인지를, 둘째 축은
사진 안의 몇 번째 pixel 인지를 가리킵니다.

## MLP 의 forward

같은 입력을 받는 neuron 여러 개를 나란히 둔 layer 는 행렬 곱 한 번으로 계산합니다. 입력 $(1, 0, 2)$ 와 $(2, 1, 0)$ 을 행으로 쌓은 $X$ 와,
neuron 두 개의 weight $(1, 2, -1)$ 과 $(0, 1, 1)$ 을 행으로 쌓은 $W$, bias $b = (0, 1)$ 로 계산하면 아래와 같습니다.

$$
H = X W^\top + b = \begin{bmatrix} 1 & 0 & 2 \\ 2 & 1 & 0 \end{bmatrix} \begin{bmatrix} 1 & 0 \\ 2 & 1 \\ -1 & 1 \end{bmatrix} + (0, 1)
= \begin{bmatrix} -1 & 3 \\ 4 & 2 \end{bmatrix}
$$

neuron 하나에는 입력 개수만큼 weight 가 있어서, PyTorch 의 Linear layer 는 neuron 마다 weight 를 한 행으로 쌓아 $(2, 3)$ 인 $W$ 로 저장합니다.
$X$ 도 $(2, 3)$ 이라 그대로는 곱할 수 없어서 $W$ 의 행과 열을 맞바꾼 transpose $W^\top$ 를 곱합니다. bias 는 neuron 마다 하나라서 $b = (0, 1)$ 의
0 은 $H$ 의 첫 열 모든 행에 더해지고, 1 은 둘째 열 모든 행에 더해집니다.

$H$ 의 1 행 1 열은 $1 \times 1 + 0 \times 2 + 2 \times (-1) + 0 = -1$ 이고, $H$ 의 행
하나가 입력 하나에 대한 출력입니다. 곱하고 더하기만 하는 이 layer 를 Linear layer 라고 부르는데, 입력이 $n_{\text{in}}$ 개이고 출력이
$n_{\text{out}}$ 개면 parameter 는 bias 까지 $n_{\text{out}} \times (n_{\text{in}} + 1)$ 개입니다.

![shape (2, 3) 인 X 에 W 의 transpose 를 곱하고 b 를 더해 shape (2, 2) 인 H 를 얻는 Linear layer](figures/linear-batch.svg)

layer 사이의 activation function 으로는 음수를 0 으로 바꾸고 0 이상은 그대로 두는 ReLU($\mathrm{relu}(z) = \max(0, z)$)를 많이 씁니다. $H$ 의
첫 행 $(-1, 3)$ 은 ReLU 를 지나 $(0, 3)$ 이 됩니다. ReLU 의 기울기는 음수 쪽에서 0 이고 양수 쪽에서 1 이라서, 기울기가 최대 0.25 인 sigmoid 와
달리 출력이 양수인 neuron 을 지나는 gradient 를 줄이지 않습니다.

![ReLU 의 그래프. 음수 쪽은 0 이고 양수 쪽은 기울기 1 인 직선이라 (−1, 3) 이 (0, 3) 이 된다](figures/relu.svg)

<details><summary><b>심화: ReLU 가 없는 두 층</b></summary>

입력 $x$ 를 받아 neuron 두 개가 $h_1 = x$, $h_2 = -x$ 를 출력하고 다음 layer 가 둘을 더한다고 해 봅시다.

| $x$ | $-2$ | $-1$ | 0 | 1 | 2 |
| --- | --- | --- | --- | --- | --- |
| ReLU 없이 $h_1 + h_2$ | 0 | 0 | 0 | 0 | 0 |
| $\mathrm{relu}(h_1) + \mathrm{relu}(h_2)$ | 2 | 1 | 0 | 1 | 2 |

이 예에서 ReLU 가 없으면 무엇을 넣어도 0 입니다. Linear layer 두 개를 이은 계산은 정리하면 Linear layer 하나와 같기 때문인데, 예를 들어
$h = 3x + 1$ 다음에 $y = 2h + 1$ 을 하면 $y = 6x + 3$ 하나로 정리됩니다. ReLU 를 넣으면 출력이 V 자로 꺾이고, neuron 이 많을수록 꺾이는 곳이
늘어 꺾인 직선을 이어 붙인 곡선을 만들 수 있습니다.

![ReLU 없이 이은 두 Linear layer 의 출력은 0 인 평평한 선이고, ReLU 를 넣으면 x = 0 에서 꺾인 V 자가 된다](figures/relu-collapse.svg)

</details>

이 강의에서 MNIST 에 쓰는 MLP(multi-layer perceptron)는 Linear 784 → 256, ReLU, Linear 256 → 10 순서로 계산합니다. 입력과 출력 사이에 있는 256 개
neuron 을 hidden neuron 이라고 부릅니다. 마지막 숫자 10 개는 class 마다 하나씩 붙는 점수이고, 확률로 바꾸기 전의 이 점수를 logits 라고 부릅니다.

| 단계 ($B$ 는 batch 크기) | shape | parameter 수 |
| --- | --- | --- |
| 펴진 입력 | $(B, 784)$ | |
| Linear 784 → 256, ReLU | $(B, 256)$ | $256 \times (784 + 1) = 200{,}960$ |
| Linear 256 → 10 | $(B, 10)$ | $10 \times (256 + 1) = 2{,}570$ |

![784 → 256 → 10 MLP 에서 shape 가 (B, 784), (B, 256), (B, 10) 으로 바뀌고 loss 숫자 하나가 되는 흐름](figures/mlp-shapes.svg)

parameter 는 모두 203,530 개입니다. 이 값들은 학습 전에 작은 random 값으로 정해 두는데, hidden neuron 들을 같은 값에서 출발시키면 모두 같은
gradient 가 되어 끝까지 같은 neuron 으로 남기 때문입니다.

<details><summary><b>심화: weight 의 처음 크기</b></summary>

입력 784 개가 모두 1 이고, weight 784 개는 부호를 동전 던지기로 정해 $\pm 1$ 로 둔 neuron 이 있다고 해 봅시다. 이 neuron 의 $z$ 를 여섯 번
뽑으면 38, $-2$, $-32$, 34, 14, $-36$ 이었습니다.

부호가 무작위인 숫자 $n$ 개를 더하면 일부가 서로 지워져 합의 크기가 대략 $\sqrt{n}$ 이 되므로, 여기서는 $\sqrt{784} = 28$ 안팎입니다.
다음 층도 같은 크기의 weight 와 입력 개수라면 입력이 이미 28 안팎이라 합이 또 28 배쯤 커지므로, 층을 쌓을수록 값이 28 배씩 불어나 loss 와
gradient 가 첫 step 부터 지나치게 커집니다.

| weight 크기 | 여섯 번 뽑은 $z$ | $z$ 의 크기 |
| --- | --- | --- |
| $\pm 1$ | 38, $-2$, $-32$, 34, 14, $-36$ | 약 28 |
| $\pm 0.05$ | 1.9, $-0.1$, $-1.6$, 1.7, 0.7, $-1.8$ | 약 1.4 |

![weight 가 ±1 이면 z 가 −28 ~ 28 로 흩어지고, ±0.05 면 −1.4 ~ 1.4 에 모인다](figures/init-scale.svg)

He 등(2015)은 ReLU network 에서 weight 를 표준편차 $\sqrt{2 / n_{\text{in}}}$ 인 Gaussian 에서 뽑으면 층을 지나도 값의 크기가 유지됨을
보였습니다. $n_{\text{in}} = 784$ 면 $\sqrt{2 / 784} \approx 0.0505$ 입니다. ReLU 는 neuron 의 절반쯤을 0 으로 만들어 값의 제곱 평균을 절반으로 줄입니다.
입력 $n_{\text{in}}$ 개에 weight 를 곱해 더한 합의 분산이 1 안팎이려면 weight 하나의 분산(표준편차의 제곱)이 $1 / n_{\text{in}}$ 이어야 하는데, ReLU 가 절반을 지우는 만큼을
되돌리려고 그 2 배인 $2 / n_{\text{in}}$ 로 잡고, 표준편차는 그 제곱근입니다. 이 He
초기화(initialization)는 입력이 1 안팎이라고 가정합니다.

</details>

**확인 문제.** 입력 784 개, hidden neuron 128 개, 출력 10 개인 MLP 의 parameter 는 모두 몇 개일까요?

<details><summary>답 보기</summary>

1. 첫 layer: $128 \times (784 + 1) = 100{,}480$
2. 둘째 layer: $10 \times (128 + 1) = 1{,}290$
3. 합: $100{,}480 + 1{,}290 = 101{,}770$ 개

</details>

## softmax 와 cross-entropy

logits 는 아무 크기나 될 수 있어서 확률로 읽기 어렵습니다. 그래서 점수마다 $e^{z}$ 를 구하고($e \approx 2.718$) 그 합으로 나눠, 모두 양수이고
더하면 1 인 확률로 바꿉니다. 이 계산이 **softmax** 입니다.

| class | 점수 $z$ | $e^{z}$ | 확률 $e^{z} \div$ 합 |
| --- | --- | --- | --- |
| 0 | 2.0 | 7.389 | $7.389 \div 11.213 = 0.659$ |
| 1 | 1.0 | 2.718 | $2.718 \div 11.213 = 0.242$ |
| 2 | 0.1 | 1.105 | $1.105 \div 11.213 = 0.099$ |

$$
p_j = \frac{e^{z_j}}{\sum_{k} e^{z_k}}
$$

$p_j$ 는 $j$ 번째 class 의 확률이고, 분모의 $\sum_k$ 는 모든 class 의 $e^{z_k}$ 를 더하라는 뜻입니다. softmax 라는 이름은 가장 큰 값만 남기는
max 를 부드럽게(soft) 만들었다는 뜻에서 왔습니다.

![점수 2.0, 1.0, 0.1 이 e^z 7.389, 2.718, 1.105 를 거쳐 합 11.213 으로 나뉘어 확률 0.659, 0.242, 0.099 가 된다](figures/softmax-flow.svg)

loss 는 정답 class 의 확률 $p_y$ 에 log 를 씌우고 부호를 바꾼 **cross-entropy** $L = -\log p_y$ 입니다. $\log p$ 는 $e$ 를 몇 제곱해야 $p$ 가
되는지를 나타내는 수입니다. $e^{-0.417} \approx 0.659$ 라서 $\log 0.659 = -0.417$ 이고, 정답이 class 0 이면 $L = 0.417$ 입니다. 확률은 1 을 넘지
않아 $\log p$ 가 0 이하이니, loss 는 0 이상이 됩니다.

![cross-entropy −log p 의 그래프. 정답 확률 0.844, 0.659, 0.333, 0.107 에서 loss 는 0.170, 0.417, 1.099, 2.240 이다](figures/cross-entropy-curve.svg)

틀린 class 를 확신할수록 loss 가 큽니다. 점수가 $(0, 2, 0)$ 인데 정답이 class 0 이면 정답 확률이 0.107 이라 loss 는 2.240 입니다. batch 에서는
사진마다 loss 를 구한 뒤 평균을 냅니다.

> **오해** loss 가 0.417 이면 41.7% 틀렸습니다.
>
> **사실** cross-entropy 는 비율이 아니라 $-\log$ 값이라 1 을 넘을 수 있습니다. 맞힌 비율은 점수가 가장 큰 class 가 label 과 같은 사진의 비율인 accuracy 로 따로 잽니다.

점수 $z_j$ 의 gradient $\frac{\partial L}{\partial z_j}$ 는 autograd 에서 본 대로 $z_j$ 만 바꿀 때 $L$ 이 변하는 비율입니다. 정답 class 의 값만 1 이고
나머지는 0 인 vector 를 $\mathrm{onehot}(y)$ 로 쓰면, 이 비율은 확률 $p_j$ 에서 $\mathrm{onehot}(y)$ 의 $j$ 번째 값을 뺀 값입니다.

$$
\frac{\partial L}{\partial z_j} = p_j - \mathrm{onehot}(y)_j
$$

정답 class 의 확률은 1 로 가야 하니 목표값이 1 이라 $p - 1$ 이고, 나머지 class 의 확률은 0 으로 가야 하니 목표값이 0 이라 $p - 0$ 입니다.
정답 확률이 0.659 면 정답 점수의 gradient 는 $0.659 - 1 = -0.341$ 이고, 오답 확률 0.242 의 gradient 는 $0.242 - 0 = 0.242$ 입니다.

| class | 확률 $p_j$ | $\mathrm{onehot}(y)_j$ | gradient |
| --- | --- | --- | --- |
| 0 (정답) | 0.659 | 1 | $-0.341$ |
| 1 | 0.242 | 0 | $0.242$ |
| 2 | 0.099 | 0 | $0.099$ |

![확률 (0.659, 0.242, 0.099) 에서 one-hot (1, 0, 0) 을 뺀 gradient (−0.341, 0.242, 0.099)](figures/logit-gradient.svg)

gradient 의 반대 방향으로 고치면 gradient 가 음수인 정답 점수는 올라가고, 오답 가운데 확률이 가장 큰 class 1 의 점수가 가장 크게
내려갑니다. backward 는 이 gradient 에서 출발해 chain rule 로 두 Linear layer 의 parameter 까지 gradient 를 전합니다.

<details><summary><b>심화: gradient 의 숫자 검산과 overflow</b></summary>

점수 하나를 0.01 늘려 loss 가 변하는 비율을 재면 공식과 맞습니다. 처음 loss 는 0.41703 입니다.

| 늘린 점수 | 새 loss | 비율 (변화 ÷ 0.01) | $p_j - \mathrm{onehot}(y)_j$ |
| --- | --- | --- | --- |
| $z_0$: 2.0 → 2.01 | 0.41363 | $-0.340$ | $-0.341$ |
| $z_1$: 1.0 → 1.01 | 0.41946 | $+0.243$ | $0.242$ |
| $z_2$: 0.1 → 0.11 | 0.41802 | $+0.099$ | $0.099$ |

float32 는 숫자 하나를 bit 32 개에 저장하는 형식으로, 나타낼 수 있는 가장 큰 수가 약 $3.4 \times 10^{38}$ 입니다.
$e^{89} \approx 4.5 \times 10^{38}$ 이라서 점수가 89 를 넘으면 softmax 에서 inf 가 나오고, inf 를 inf 로 나눈 nan(숫자가 아님)이 loss 와
gradient 전체로 퍼집니다. softmax 는 모든 점수에서 같은 수를 빼도 분자와 분모가 같은 비율로 줄어 결과가 그대로라서, 가장 큰 점수를 먼저 빼면
overflow 가 생기지 않습니다. $(1002, 1001, 1000.1)$ 에서 1002 를 빼면 $(0, -1, -1.9)$ 이고 $e^{z}$ 의 합이 $1 + 0.368 + 0.150 = 1.517$ 이라
확률이 다시 0.659, 0.242, 0.099 입니다.

![점수 (1002, 1001, 1000.1) 을 그대로 넣으면 nan 이 되고, 1002 를 먼저 빼면 확률 0.659, 0.242, 0.099 가 나온다](figures/overflow.svg)

정답 확률이 $10^{-50}$ 처럼 작으면 float32 에서 0 이 되어 $\log 0$ 이 inf 가 되므로, 확률을 거치지 않고 점수에서 $-\log p_y$ 를 바로 계산하는 편이
안전합니다. $-\log p_y = -\log \frac{e^{z_y}}{\sum_k e^{z_k}} = -z_y + \log \sum_k e^{z_k}$ 로 풀어 쓰면 확률 없이 점수만으로 계산되기 때문입니다.
PyTorch 의 `cross_entropy` 가 확률이 아니라 logits 를 받는 것도 이 때문입니다.

</details>

**확인 문제.** 확률이 $(0.2, 0.7, 0.1)$ 이고 정답이 class 2 면 세 점수의 gradient 는 얼마일까요?

<details><summary>답 보기</summary>

1. 정답이 class 2 라서 onehot 은 $(0, 0, 1)$ 입니다
2. gradient 는 $(0.2 - 0, 0.7 - 0, 0.1 - 1) = (0.2, 0.7, -0.9)$ 입니다

정답 점수만 올라가고, 확률이 가장 큰 오답인 class 1 의 점수가 가장 크게 내려갑니다.

</details>

## mini-batch 와 epoch

gradient descent 를 그대로 하면 parameter 를 한 번 고칠 때마다 사진 60,000 장을 모두 계산해야 합니다. 그래서 데이터를 작은 묶음으로 나눠 묶음
하나의 평균 gradient 로 고치는데, 이 묶음이 **mini-batch** 입니다. parameter 를 한 번 고치는 단위를 step 이라 하고, 데이터 전체를 한 번씩 다
쓰는 단위를 epoch 라고 합니다. 60,000 장을 100 장씩 나누면 epoch 하나는 600 step 이 됩니다. epoch 마다 순서를 무작위로 섞어(shuffle) 같은 숫자의
사진만 모인 mini-batch 가 이어지지 않게 해 줍니다.

![사진 12 장을 epoch 마다 다시 섞어 4 장씩 세 mini-batch 로 나누는 모습](figures/minibatch-epoch.svg)

로봇 시연 데이터에서는 frame 하나가 sample 하나입니다. LeRobot 이 제공하는 양팔 로봇 ALOHA 의 시뮬레이션 데이터 `aloha_sim_transfer_cube_human` 은 50 Hz 로 녹화한
시연 50 개이고 frame 은 모두 20,000 개라서, 시연 하나가 400 frame(8 초)입니다. 기본 batch 크기 8 로는 epoch 하나가 $20{,}000 \div 8 = 2{,}500$
step 이고, 기본 학습 길이 100,000 step 은 $100{,}000 \div 2{,}500 = 40$ epoch 입니다.

mini-batch 의 gradient 는 전체 gradient 와 다릅니다. 예를 들어 sample 네 개의 gradient 가 $-4, -2, 1, 1$ 이면 전체 평균은 $-1$ 인데, 두 장씩
묶은 mini-batch 의 평균은 섞은 순서에 따라 $-1.5$ 와 $-0.5$ 가 되기도 하고 $-3$ 과 1 이 되기도 합니다. step 하나의 gradient 는 부호까지 바뀔
만큼 흔들리지만, parameter 를 고치지 않고 epoch 하나에 걸쳐 모아 평균하면 언제나 $-1$ 입니다(실제 학습은 step 마다 parameter 가 바뀌므로 대략 그 방향을 따릅니다).

![예로 든 sample 별 gradient −4, −2, 1, 1 의 평균 −1 주위에 흩어진 mini-batch 평균 −1.5, −0.5, −3, 1](figures/batch-noise.svg)

무작위로 고른 일부 데이터의 gradient 로 하는 gradient descent 를 **SGD**(stochastic gradient descent)라고 합니다. SGD 는 parameter
$\theta$ 에서 learning rate $\eta$ 와 mini-batch gradient $g$ 의 곱을 빼서 $\theta \leftarrow \theta - \eta\, g$ 로 고칩니다. Robbins 와
Monro(1951)는 이렇게 흔들리는 값으로 parameter 를 고치기를 되풀이해도 답에 다가가는 조건을 처음 보였습니다.

**확인 문제.** 시연 frame 12,000 개를 batch 크기 8 로 학습하면 epoch 하나는 몇 step 이고, 30,000 step 은 몇 epoch 일까요?

<details><summary>답 보기</summary>

1. epoch 하나: $12{,}000 \div 8 = 1{,}500$ step
2. 30,000 step: $30{,}000 \div 1{,}500 = 20$ epoch

</details>

## optimizer

gradient 를 받아 parameter 를 고치는 규칙을 optimizer 라고 부릅니다. SGD 는 같은 방향의 gradient 가 이어져도 한 step 에 움직이는 거리가 늘지
않아 loss 가 가장 낮은 곳까지 가는 데 오래 걸리고, 부호가 번갈아 바뀌면 좌우로 흔들립니다. 원하는 동작은 같은 방향이 이어지면 점점 빨리 가고 번갈아 바뀌면 서로
상쇄해 흔들림을 줄이는 것입니다. **momentum** 은 지난 gradient 를 buffer $b$ 에 모아 그 방향으로 움직입니다.

$$
b \leftarrow \mu\, b + g, \qquad \theta \leftarrow \theta - \eta\, b
$$

$\mu$ 는 지난 buffer 를 남기는 비율로 흔히 0.9 로 두고, buffer 는 0 에서 시작합니다. gradient 가 매 step 1 이고 $\eta = 0.1$ 이면 아래와 같습니다.

| step | $b = 0.9 \times$ 지난 $b + 1$ | momentum 이 움직인 거리 | SGD 가 움직인 거리 |
| --- | --- | --- | --- |
| 1 | $0 + 1 = 1$ | 0.1 | 0.1 |
| 2 | $0.9 + 1 = 1.9$ | 0.19 | 0.1 |
| 3 | $1.71 + 1 = 2.71$ | 0.271 | 0.1 |
| 4 | $2.439 + 1 = 3.439$ | 0.3439 | 0.1 |

같은 방향이 이어지면 buffer 는 $1 \div (1 - 0.9) = 10$ 에 다가가 SGD 의 10 배 거리를 움직이게 됩니다. gradient 가 $+1, -1$ 로 번갈아 바뀌면
buffer 는 $1, -0.1, 0.91, -0.181$ 로 오르내려 크기가 1 을 넘지 않고, 방향이 바뀌는 만큼 서로 상쇄됩니다. PyTorch 의 `torch.optim.SGD` 에서 momentum 기본값은 0 입니다.

![gradient 가 매번 1 이면 buffer 가 1, 1.9, 2.71, 3.439 로 커지고, +1 과 −1 이 번갈아 오면 크기 1 을 넘지 않는다](figures/momentum.svg)

**Adam**(Kingma 와 Ba, 2014)은 parameter 마다 gradient 의 평균 $m$ 과 gradient 제곱의 평균 $v$ 를 두고, $m$ 을 $\sqrt{v}$ 로 나눈 값에
learning rate 를 곱해 뺍니다. 두 평균은 지난 평균과 새 값을 일정 비율로 섞는 moving average 이고 0 에서 시작합니다. Adam 이라는 이름은
adaptive moment estimation 의 줄임말입니다.

사람이 학습 전에 정하는 값을 hyperparameter 라고 하는데, Adam 의 hyperparameter 는 아래와 같습니다.

| hyperparameter | 뜻 | Adam 논문의 권장값(PyTorch 기본값과 같음) |
| --- | --- | --- |
| learning rate $\eta$ | 한 step 에 움직이는 거리의 기준 | 0.001 |
| $\beta_1$ | $m$ 이 지난 평균을 남기는 비율 | 0.9 |
| $\beta_2$ | $v$ 가 지난 평균을 남기는 비율 | 0.999 |
| $\epsilon$ | 0 으로 나누지 않게 분모에 더하는 수 | $10^{-8}$ |

첫 step 을 이 값으로 계산해 봅시다. gradient 가 $g$ 이면 $m = 0.9 \times 0 + 0.1\, g = 0.1\, g$ 이고 $v = 0.999 \times 0 + 0.001\, g^2 = 0.001\, g^2$
입니다. 0 에서 출발해 아직 작은 두 값을 $m$ 은 $1 - 0.9 = 0.1$ 로 나누고 $v$ 는 $1 - 0.999 = 0.001$ 로 나눠 크기를 바로잡는데, 이 나눗셈을 bias
correction 이라고 합니다. 바로잡은 값은 $\hat m = g$, $\hat v = g^2$ 이고 $\hat m \div \sqrt{\hat v} = g \div |g| = \pm 1$ 입니다.
그래서 $\epsilon$ 을 무시하면 gradient 가 0.02 든 200 이든 첫 step 은 정확히 $\eta$ 만큼 움직입니다. 바로잡지 않으면 $0.1\, g \div \sqrt{0.001\, g^2} \approx 3.16$ 이라 $\eta$ 의
3 배 넘게 움직입니다. 그 뒤로도 gradient 가 꾸준하면 $\eta$ 근처로 움직입니다.

![gradient 가 0.02, 2, 200 일 때 Adam 의 첫 step 은 모두 η 이고, bias correction 을 빼면 3.16η 다](figures/adam-steps.svg)

시연을 따라 하는 policy 인 ACT 와 Diffusion Policy 도 LeRobot 에서 Adam 계열 optimizer 를 쓰는데, 기본값은 아래와 같습니다. 표의 weight decay 는
step 마다 weight 를 0 쪽으로 조금씩 줄이는 설정이고, AdamW 는 Adam 으로 parameter 를 고친 뒤 weight 에서 이 줄이는 양을 따로 빼는 Adam 입니다. 줄이는 양을 gradient 에 섞으면
$m$, $v$ 를 거치며 크기가 달라지므로 분리한 것입니다. warmup 은 처음 몇 step 동안 learning rate 를 0 에서 서서히 올리는 것이고, cosine 감소는 learning rate 를
cosine 곡선 모양으로 줄이는 것입니다.

| policy | optimizer | learning rate | 그 밖의 설정 |
| --- | --- | --- | --- |
| ACT | AdamW | $10^{-5}$ | weight decay $10^{-4}$, learning rate 고정 |
| Diffusion Policy | Adam | $10^{-4}$ | $\beta_1 = 0.95$, weight decay $10^{-6}$, warmup 500 step 뒤 cosine 감소 |

ACT 의 learning rate $10^{-5}$ 는 Adam 기본값의 100 분의 1 로, ACT 논문의 hyperparameter 표와 같은 값입니다.

learning rate 를 step 에 따라 바꾸는 규칙을 learning rate schedule 이라고 합니다. Diffusion Policy 는 처음 500 step 동안 learning rate 를 0
에서 $10^{-4}$ 까지 직선으로 올리는 warmup 을 합니다. 그 뒤에는 cosine 곡선의 절반 모양으로 줄여 마지막 step 에 0 이 되게
하므로, 100,000 step 을 학습하면 250 step 과 50,250 step 에서 $5 \times 10^{-5}$ 입니다. learning rate 가 작아질수록 흔들리는 gradient 를 따라
parameter 가 움직이는 폭도 줄어듭니다.

![Diffusion Policy 의 learning rate. 500 step 동안 0.0001 까지 오른 뒤 cosine 곡선으로 줄어 50,250 step 에 0.00005, 100,000 step 에 0 이 된다](figures/lr-schedule.svg)

<details><summary><b>심화: moving average 의 bias correction 과 Adam 의 식</b></summary>

$m \leftarrow 0.9\, m + 0.1\, g$ 에서 $g$ 가 매번 2 이고 $m$ 이 0 에서 시작하면 $m$ 은 0.2, 0.38, 0.542 로 천천히 올라갑니다. $m$ 이 0 에서
출발했기 때문입니다. 그래서 $m$ 을 $1 - 0.9^{t}$ 로 나눠 바로잡는데($t$ 는 지금까지 들어온 값의 개수), 위에서 첫 step 에 쓴 bias correction 의 일반형입니다.

| $t$ | $m$ | $1 - 0.9^{t}$ | $m \div (1 - 0.9^{t})$ |
| --- | --- | --- | --- |
| 1 | 0.2 | 0.1 | 2 |
| 2 | 0.38 | 0.19 | 2 |
| 3 | 0.542 | 0.271 | 2 |

![g 가 매번 2 일 때 m 은 0.2, 0.38, 0.542 로 천천히 오르지만 1 − 0.9^t 로 나눈 값은 처음부터 2 다](figures/moving-average.svg)

Adam 의 식은 아래와 같고, $\hat m$, $\hat v$ 가 bias correction 한 값입니다. 첫 step 은 $t = 1$ 이라 $1 - \beta^{1}$ 이 각각 0.1, 0.001 입니다.

$$
m \leftarrow \beta_1 m + (1 - \beta_1)\, g, \qquad v \leftarrow \beta_2 v + (1 - \beta_2)\, g^2
$$

$$
\hat m = \frac{m}{1 - \beta_1^{t}}, \qquad \hat v = \frac{v}{1 - \beta_2^{t}}, \qquad
\theta \leftarrow \theta - \eta\, \frac{\hat m}{\sqrt{\hat v} + \epsilon}
$$

$g = 2$ 로 첫 step 을 계산하면 $m = 0.2$, $v = 0.001 \times 4 = 0.004$, $\hat m = 0.2 \div 0.1 = 2$, $\hat v = 0.004 \div 0.001 = 4$ 라서
움직이는 거리는 $\eta \times 2 \div \sqrt{4} = \eta$ 입니다. bias correction 을 빼면 $\eta \times 0.2 \div \sqrt{0.004} \approx 3.16\eta$ 로,
첫 몇 step 을 의도보다 3 배 넘게 움직입니다.

</details>

<details><summary><b>심화: 세 optimizer 의 비교</b></summary>

loss $L = w^2$(gradient $2w$, 답 $w = 0$)을 $w = 5$ 에서 출발해 줄여 봅시다. 세 optimizer 모두 $\eta = 0.1$ 을 쓰고, momentum 은 $\mu = 0.9$ 로
두며 Adam 의 나머지 값은 기본값으로 둡니다. 오른쪽 세 열은 loss 를 $L = 0.01 w^2$ 로 바꿔 gradient 를 100 분의 1 로 줄인 경우입니다.

| step | SGD ($w^2$) | momentum | Adam | SGD ($0.01 w^2$) | momentum | Adam |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 4 | 4 | 4.9 | 4.99 | 4.99 | 4.9 |
| 2 | 3.2 | 2.3 | 4.8 | 4.98 | 4.971 | 4.8 |
| 5 | 1.638 | $-2.902$ | 4.5 | 4.950 | 4.869 | 4.5 |
| 20 | 0.058 | $-1.746$ | 3.06 | 4.804 | 3.863 | 3.06 |
| 60 | 0.000 | $-0.182$ | 0.48 | 4.434 | 1.475 | 0.48 |

$L = w^2$ 에서 SGD 는 매 step $w \leftarrow 0.8w$ 입니다. momentum 은 step 2 에서 buffer 가 $0.9 \times 10 + 8 = 17$ 이라 $w = 4 - 1.7 = 2.3$
으로 더 빨리 내려가지만, 0 을 지나쳐 흔들립니다. Adam 은 한 step 에 0.1 씩 움직여 가장 느립니다. loss 에 0.01 을 곱하면 SGD 는 60 step 뒤에도
4.43 에 머물지만 Adam 의 움직임은 그대로입니다.

![L = w² 와 L = 0.01w² 에서 SGD·momentum·Adam 이 60 step 동안 움직인 w. Adam 은 두 경우가 똑같다](figures/optimizer-compare.svg)

> **오해** Adam 이 SGD 보다 언제나 빠릅니다.
>
> **사실** $L = w^2$ 에서는 20 step 뒤 SGD 가 0.058, Adam 이 3.06 이었습니다. Adam 은 gradient 크기가 parameter 마다, 학습 시기마다 달라도 learning rate 하나로 학습할 수 있습니다.

</details>

**확인 문제.** Adam 의 첫 step 에서 gradient 가 $-4$ 이고 $\eta = 0.01$ 이면 parameter 는 어느 쪽으로 얼마나 움직일까요?

<details><summary>답 보기</summary>

1. $m = 0.1 \times (-4) = -0.4$, $v = 0.001 \times 16 = 0.016$
2. $\hat m = -0.4 \div 0.1 = -4$, $\hat v = 0.016 \div 0.001 = 16$, $\sqrt{\hat v} = 4$
3. 고친 값: $\theta - 0.01 \times (-4) \div 4 = \theta + 0.01$

gradient 가 음수라서 parameter 를 0.01 키웁니다.

</details>

## training loop

지금까지의 계산을 학습 순서대로 이으면 한 step 이 됩니다.

1. shuffle 한 데이터에서 다음 mini-batch(사진 100 장 `x` 와 label 100 개 `y`)를 꺼냅니다
2. network 를 `model` 이라 하면 `model(x)` 로 forward 하여 logits 를 계산합니다. autograd 는 어떤 tensor 가 어떤 연산으로 만들어졌는지 graph 로 기록합니다
3. `cross_entropy(logits, y)` 로 logits 와 label 의 cross-entropy 를 계산해 평균을 냅니다. 이 값이 `loss` 입니다
4. `optimizer.zero_grad()` 로 지난 step 에 parameter 마다 저장해 둔 gradient 를 0 으로 지웁니다
5. `loss.backward()` 로 graph 를 거꾸로 훑어 parameter 203,530 개의 gradient 를 채웁니다
6. `optimizer.step()` 으로 optimizer 가 저장된 gradient 를 읽어 parameter 를 고칩니다

![training loop 한 step 의 여섯 단계와, 그중 autograd 가 맡는 graph 기록과 backward](figures/training-loop.svg)

autograd 는 어느 쪽으로 고치면 loss 가 줄어드는지 계산하고, 실제로 얼마나 움직일지는 optimizer 가 정합니다.

4 단계에서 gradient 를 지우는 것은 autograd 가 새로 구한 gradient 를 parameter 에 저장된 값에 더하기 때문입니다. 한 값이 여러 곳에 쓰이면
경로마다 구한 gradient 를 더해야 하므로, PyTorch 는 gradient 를 더해 쌓도록 되어 있습니다. 예를 들어 $w = 1$, $\eta = 0.1$ 로 SGD 를 두 step 하는 동안 gradient 가 0.5,
0.3 이 나오면 아래와 같습니다.

| step | 이번 gradient | 지울 때 새 $w$ | 지우지 않을 때 쓰는 값 | 지우지 않을 때 새 $w$ |
| --- | --- | --- | --- | --- |
| 1 | 0.5 | $1 - 0.1 \times 0.5 = 0.95$ | 0.5 | 0.95 |
| 2 | 0.3 | $0.95 - 0.1 \times 0.3 = 0.92$ | $0.5 + 0.3 = 0.8$ | $0.95 - 0.1 \times 0.8 = 0.87$ |

![gradient 를 지우면 step 2 의 w 가 0.92, 지우지 않으면 0.5 + 0.3 = 0.8 이 쌓여 0.87 이 된다](figures/grad-accumulate.svg)

LeRobot 의 학습 함수는 backward 다음에 gradient clipping, parameter 고치기, gradient 지우기, learning rate 갱신 순서로 진행합니다. 다음 backward 앞이기만 하면
gradient 는 어디서 지워도 되므로, 위의 여섯 단계와 같은 loop 입니다.

gradient clipping 은 5 단계와 6 단계 사이에 끼우는 선택 단계로, 모든 gradient 를 한 줄로 이은 vector 의 길이가 정한 값을 넘지 않게 줄입니다.
길이는 값마다 제곱해 더한 값의 제곱근이고 LeRobot 기본값은 10 입니다. gradient 가 $(30, 40)$ 이면 길이가 $\sqrt{900 + 1600} = 50$ 이라서
$10 \div 50 = 0.2$ 를 곱해 $(6, 8)$ 로 줄입니다. 방향은 두고 크기만 줄이므로, 값이 유난히 큰 sample 때문에 gradient 가 커진 step 에서도 parameter 가
크게 바뀌지 않습니다.

**확인 문제.** 아래 중 autograd 가 하는 일을 모두 골라 봅시다. (가) 데이터를 섞는다 (나) forward 중에 graph 를 기록한다 (다) parameter 마다
gradient 를 계산한다 (라) parameter 에서 $\eta \times$ gradient 를 뺀다

<details><summary>답 보기</summary>

(나)와 (다)입니다. (가)는 mini-batch 를 꺼내는 단계에서 하는 일이고, (라)는 optimizer 가 하는 일입니다.

</details>

## 입력 normalization

로봇 policy 의 입력에는 단위가 다른 값이 섞입니다. 관절 각도는 radian 으로 $-3$ 에서 $3$ 사이인데 집게 벌림을 mm 로 재면 0 에서 80 사이입니다.
weight 의 처음 크기는 입력이 1 안팎이라고 보고 정하므로 40 mm 같은 입력은 첫 층의 $z$ 를 수십 배로 키웁니다. 또 $z = w_1 x_1 + w_2 x_2$ 에서
weight 의 gradient 는 $z$ 의 gradient 에 입력을 곱한 값이라, 큰 입력에 붙은 weight 의 gradient 가 큽니다. 아래 예에서 집게 벌림은 40 mm 이고
관절 각도는 0.5 rad 이며, $z$ 의 gradient 는 0.1 입니다.

| 입력 | 그대로 | weight 의 gradient | standardization | weight 의 gradient |
| --- | --- | --- | --- | --- |
| 집게 (평균 20 mm, 표준편차 25 mm) | 40 | $0.1 \times 40 = 4$ | $(40 - 20) \div 25 = 0.8$ | 0.08 |
| 관절 (평균 0.2 rad, 표준편차 0.5 rad) | 0.5 | $0.1 \times 0.5 = 0.05$ | $(0.5 - 0.2) \div 0.5 = 0.6$ | 0.06 |

그대로 넣으면 두 gradient 가 80 배 차이 납니다. learning rate 를 큰 쪽에 맞추면 작은 쪽 weight 는 거의 움직이지 않고, 작은 쪽에 맞추면 큰 쪽
weight 가 loss 를 점점 키우는 발산을 일으킬 만큼 크게 움직입니다. 그래서 SGD 의 learning rate 하나를 두 weight 에 함께 맞추기 어렵습니다. 입력마다 평균을 빼고 표준편차(값이
평균에서 흩어진 정도)로 나누는 standardization 을 하면 두 값이 모두 1 안팎이 됩니다. Adam 을 쓰면 gradient 크기 차이는 덜 문제가 되지만, $z$
가 커지는 문제는 그대로 남습니다.

LeRobot 은 dataset 의 통계 파일에 값마다 평균·표준편차·최솟값·최댓값을 적어 두고 이 값으로 입력을 바꿉니다. ACT 는 사진·관절 상태·action(policy 가 정하는 다음 관절 목표값)을
모두 standardization 으로 바꾸고, Diffusion Policy 는 관절 상태와 action 을 최솟값이 $-1$ 이고 최댓값이 $1$ 이 되게 옮기는 min-max 방식을
씁니다. policy 가 출력한 action 도 normalization 된 값이라 로봇에 보내기 전에 같은 통계로 되돌려야 하므로, LeRobot 은 통계를 checkpoint(학습 도중
parameter 를 저장한 파일)와 함께 저장합니다.

ALOHA 시뮬레이션 데이터의 관절 상태(observation.state) 통계를 보면, 상자를 옮기는 동안 왼팔 허리 관절은 거의 돌지 않고 오른 손목 회전 관절은 크게 돕니다.

| 관절 | 평균 (rad) | 표준편차 (rad) | 최솟값 → standardization | 최댓값 → standardization |
| --- | --- | --- | --- | --- |
| 왼팔 허리 | $-0.0074$ | 0.0122 | $-0.0741 \to -5.47$ | $0.0403 \to 3.91$ |
| 오른 손목 회전 | $-0.2348$ | 0.5299 | $-1.3615 \to -2.13$ | $1.2217 \to 2.75$ |

![ALOHA 의 두 관절 범위. radian 으로는 왼팔 허리 −0.074 ~ 0.040, 오른 손목 회전 −1.36 ~ 1.22 이고, standardization 뒤에는 −5.47 ~ 3.91, −2.13 ~ 2.75 다](figures/normalization.svg)

standardization 뒤에는 움직이는 범위(최댓값 − 최솟값)가 $0.114$ rad 와 $2.58$ rad 로 약 23 배 차이 나던 두 관절이 비슷한 범위로 모입니다. 다만 거의 움직이지 않는 왼팔 허리의 값은 오히려 $-5.47$
까지 커집니다. 표준편차 0.0122 로 나누면 0.0122 rad(0.7°)만 움직여도 1 이 되기 때문입니다. Physical Intelligence 가 공개한 로봇 policy 학습 코드 openpi 의 README 문제 해결 표에 따르면, 학습 loss 가
발산할 때는 통계 파일에 표준편차나 범위가 너무 작게 잡힌 값이 없는지 확인해야 합니다.

**확인 문제.** 평균 0.2 rad, 표준편차 0.5 rad 인 관절이 $-0.3$ rad 이면 standardization 한 값은 얼마일까요?

<details><summary>답 보기</summary>

$(-0.3 - 0.2) \div 0.5 = -0.5 \div 0.5 = -1$ 입니다. 평균보다 표준편차 하나만큼 작다는 뜻입니다.

</details>

## loss curve 와 early stopping

처음 보는 데이터에서의 성능은 학습에 쓰지 않은 데이터로만 잴 수 있습니다. [Linear Regression](../linear-regression/README.md) 에서 네 점을 모두
지난 곡선도 train loss 는 0 이었지만 새 측정에서는 크게 틀렸습니다. neural network 학습에서는 데이터를 셋으로 나눕니다. train set 으로는 parameter
를 고치고, validation set 으로는 학습 중간중간 성능을 재서 설정과 멈출 시점을 고르며, test set 은 모든 선택이 끝난 뒤 한 번만 잽니다.
validation set 으로 여러 설정을 비교해 가장 좋은 설정을 고르면 우연히 점수가 잘 나온 설정이 뽑혀 그 성능이 실제보다 좋게 보입니다. 그래서
test set 을 따로 둡니다.

![MNIST 를 train 50,000 장, validation 10,000 장, test 10,000 장으로 나눈 예](figures/data-split.svg)

epoch 마다 train loss 와 validation loss 를 그린 그래프를 loss curve 라고 합니다. 예를 들어 곡선 $y = \sin 3x$ 위의 12 점에
표준편차 0.4 인 noise 를 섞어 train set 으로 쓰고, 같은 곡선에서 따로 뽑은 60 점을 validation set 으로 써서 한 번 학습한 결과입니다(noise 가 무작위라 다시 돌리면 숫자는 조금 달라집니다). network 는 입력 1 개 → 32 → 32
→ 출력 1 개인 ReLU MLP 이고, Adam($\eta = 0.005$)으로 오차 제곱의 평균인 MSE 를 줄였습니다. 12 점을 mini-batch 하나에 모두 넣었으므로 epoch
하나가 step 하나입니다.

| epoch | 0 | 20 | 50 | 111 | 200 | 500 | 1000 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| train loss | 1.512 | 0.685 | 0.574 | 0.313 | 0.101 | 0.022 | 0.010 |
| validation loss | 1.213 | 0.401 | 0.306 | 0.208 | 0.306 | 0.321 | 0.353 |

![train loss 는 0.010 까지 줄고 validation loss 는 epoch 111 의 0.208 에서 다시 올라 0.353 이 되는 loss curve, 그리고 epoch 111 과 1000 의 network 가 그린 곡선](figures/overfit-epochs.svg)

처음에 validation loss 가 더 낮은 것은 이 12 점의 noise 가 우연히 컸기 때문입니다. train loss 는 끝까지 줄지만 validation loss 는 epoch 111 의
0.208 이 가장 낮고, 그 뒤로는 network 가 그리는 곡선이 12 점의 noise 까지 따라 휘면서 다시 오릅니다. 학습을 오래 할수록 생기는 overfitting 이
loss curve 에는 이렇게 나타납니다.

그래서 validation loss 가 가장 낮았던 시점의 parameter 를 저장해 두고, validation loss 가 한동안 더 내려가지 않으면 학습을 멈추는데, 이
방법이 **early stopping** 입니다. ACT 논문에서도 validation loss 가 가장 낮은 policy 를 골라 로봇에서 실행했습니다. LeRobot 에서는 validation 으로
떼어 둘 시연 비율의 기본값이 0 이라서, 따로 설정하지 않으면 validation loss 없이 20,000 step 마다 checkpoint 만 남깁니다.

다만 로봇 policy 에서는 validation loss 가 가장 낮은 checkpoint 가 가장 잘 움직인다는 보장이 없습니다. robomimic 논문(Mandlekar 등, 2021)은
시뮬레이션에서 checkpoint 마다 50 번씩 실행해 성공률을 쟀습니다. 데이터의 30% 를 validation 으로 뗀 Square(네모난 너트를 막대에 끼우는 작업, 사람 시연 데이터)에서
관절 상태만 입력으로 받는 BC-RNN 의 경우, 가장 좋은 checkpoint 의 성공률은 80.7% 였지만 validation loss 가 가장 낮은 checkpoint 는 2.7% 에 그쳤습니다(seed 3 개 평균, 부록 G). validation loss 는 epoch 100 ~ 300 에 가장 낮았고,
성공률이 가장 높은 시점은 그보다 훨씬 뒤였습니다. 그래서 로봇 학습에서는 checkpoint 를 실제로 실행해 성공률로 고르는 일이 많고, LeRobot 도
시뮬레이션 환경이 있으면 20,000 step 마다 policy 를 실행해 성공률을 잽니다.

**확인 문제.** epoch 별 validation loss 가 0.9, 0.6, 0.5, 0.55, 0.6, 0.7 이었습니다(epoch 는 1 부터 셉니다). 어느 epoch 의 parameter 를 쓰는 것이
좋을까요?

<details><summary>답 보기</summary>

validation loss 가 가장 낮은 0.5 인 epoch 3 입니다. 그 뒤로 오르는 것은 overfitting 이 시작됐다는 신호입니다.

</details>

## GPU memory

학습하는 동안 GPU memory 에는 parameter 와 그 gradient, optimizer 가 parameter 마다 저장하는 값, 그리고 forward 의 중간값 가운데 backward 에
다시 쓰려고 저장한 activation 이 올라갑니다. float32 숫자 하나는 4 byte 이고 Adam 으로 학습하면 parameter 마다 parameter·gradient·$m$·$v$ 네
숫자를 저장하므로, parameter 하나에 $4 \times 4 = 16$ byte 가 듭니다.

| network | parameter | parameter·gradient·$m$·$v$ (float32) |
| --- | --- | --- |
| 이 강의의 MNIST MLP | 203,530 | $203{,}530 \times 16 \approx 3.3$ MB |
| ACT | 약 8,000 만 | $8 \times 10^{7} \times 16 = 1.28$ GB |
| π0(로봇용 대형 policy) | 약 33 억 | $3.3 \times 10^{9} \times 16 = 52.8$ GB |

ACT 논문은 11 GB 짜리 RTX 2080 Ti 한 장에서 batch 크기 8 로 5 시간쯤 학습시켰으므로 나머지 memory 는 카메라 사진 같은 입력과 activation 이 차지합니다. π0 는 이 네
숫자만으로 24 GB 짜리 RTX 4090 을 넘습니다. openpi README 에 따르면 parameter 전체를 학습하는 full fine-tuning 에는 70 GB 넘게 필요합니다. 원래
weight 는 고정하고 덧붙인 작은 행렬만 학습하는 LoRA 는 gradient 와 $m$, $v$ 도 그 행렬 몫만 저장하므로 필요한 memory 가 22.5 GB 남짓으로
줄어듭니다. 원래 weight(float32 로 약 $3.3 \times 10^{9} \times 4 = 13.2$ GB)는 그대로 올려 두고 activation 도 필요해서 그만큼은 남습니다.

![parameter·gradient·m·v 의 memory. ACT 는 1.28 GB, π0 는 52.8 GB 로 RTX 2080 Ti(11 GB), RTX 4090(24 GB), A100(80 GB) 과 비교한다](figures/gpu-memory.svg)

activation 은 sample 마다 저장되므로 batch 크기에 비례해 늘어납니다. batch 크기를 지키면서 memory 를 줄이려면 gradient accumulation 을 쓰는데,
autograd 가 gradient 를 더해 쌓는 성질을 이용해 작은 mini-batch 여러 개를 backward 한 뒤 parameter 를 한 번만 고치는 방법입니다. 앞에서 예로
든 sample 별 gradient $-4, -2, 1, 1$ 의 batch 4 를 두 장씩 나누면 아래와 같습니다.

| 방법 | 한 번에 올리는 sample | 쌓인 gradient |
| --- | --- | --- |
| batch 4 한 번 | 4 장 | $(-4 - 2 + 1 + 1) \div 4 = -1$ |
| batch 2 두 번, 각 loss 를 2 로 나눔 | 2 장 | $\{-4, -2\}$ 평균 $-3$, $\{1, 1\}$ 평균 1 → $-3 \div 2 + 1 \div 2 = -1$ |

backward 는 gradient 를 더해 쌓으므로 loss 를 그대로 두면 평균의 합 $-3 + 1 = -2$ 가 되어 batch 4 의 평균 $-1$ 의 2 배가 됩니다. 그래서 두 번의 loss 를 각각 2 로 나눠 평균을 맞춥니다.

memory 에는 두 장 분량의 activation 만 올라가지만, step 하나에 forward 와 backward 를 두 번 해야 해서 시간이 더 듭니다. LeRobot 의 학습
설정에도 gradient accumulation 항목이 있습니다.

**확인 문제.** parameter 가 10 억 개인 network 를 float32 Adam 으로 학습하면 parameter·gradient·$m$·$v$ 에만 memory 가 얼마나 들까요?

<details><summary>답 보기</summary>

1. parameter 하나에 4 byte 숫자 네 개라서 16 byte
2. $10^{9} \times 16 = 1.6 \times 10^{10}$ byte, 16 GB

activation 은 따로 더 듭니다.

</details>

## 핵심 질문

답을 열기 전에 자기 말로 먼저 말해 봅니다.

training loop 의 한 step 에서는 무엇을 계산하고, frame 20,000 개를 batch 8 로 100,000 step 학습하면 몇 epoch 일까요?

<details><summary>답 보기</summary>

mini-batch 를 꺼내 forward 로 logits 를 구하고, loss 를 계산하고, backward 로 gradient 를 채운 뒤, optimizer 가 parameter 를 고치는 것이 한 step 입니다.
20,000 ÷ 8 = 2,500 step 이 epoch 하나이므로 100,000 step 은 40 epoch 입니다.

</details>

cross-entropy 의 loss 와 점수의 gradient 는 어떻게 구할까요?

<details><summary>답 보기</summary>

softmax 로 점수를 확률로 바꾸고, 정답 class 의 확률 $p_y$ 에 대해 loss 는 $-\log p_y$ 입니다. 점수의 gradient 는 확률에서 one-hot 정답을 뺀 값이라서,
정답 점수는 올라가고 확률이 가장 큰 오답의 점수가 가장 크게 내려갑니다.

</details>

SGD, momentum, Adam 은 gradient 로 parameter 를 어떻게 다르게 고칠까요?

<details><summary>답 보기</summary>

SGD 는 gradient 에 learning rate 를 곱해 뺍니다. momentum 은 지난 gradient 를 buffer 에 모아 같은 방향이 이어지면 SGD 의 10 배 가까이 움직입니다.
Adam 은 gradient 를 그 크기로 나눠서 gradient 가 0.02 든 200 이든 첫 step 에 learning rate 만큼 움직입니다. 기본값은 learning rate 0.001,
$\beta_1$ 0.9, $\beta_2$ 0.999, $\epsilon$ $10^{-8}$ 이고, LeRobot 의 ACT 는 AdamW 에 learning rate $10^{-5}$ 를 씁니다.

</details>

입력은 왜 normalization 하고, 로봇 policy 에서 validation loss 는 어디까지 믿을 수 있을까요?

<details><summary>답 보기</summary>

단위가 다른 입력이 섞이면 weight 의 gradient 크기가 크게 달라지고(앞의 예에서는 80 배) 첫 층의 $z$ 도 커지므로, 입력마다 통계로 크기를 맞추고 그 통계를 checkpoint 와 함께 둡니다.
validation loss 가 다시 오르면 overfitting 이지만, 로봇 policy 는 validation loss 가 가장 낮은 checkpoint 의 성공률이 2.7% 에 그친 사례가 있어서 성공률로도 확인해야 합니다.

</details>

학습 중 GPU memory 에는 무엇이 올라가고, 모자라면 어떻게 할까요?

<details><summary>답 보기</summary>

Adam 으로 학습하면 parameter 하나마다 parameter·gradient·$m$·$v$ 가 16 byte 를 차지하고, 여기에 batch 크기에 비례하는 activation 이 더해집니다.
모자라면 batch 를 줄이되 작은 mini-batch 여러 개의 gradient 를 쌓았다가 parameter 를 한 번 고치는 gradient accumulation 으로 같은 batch 크기를 지킵니다.

</details>

이 강의의 MLP 는 사진을 784 개 숫자로 펴서 받기 때문에 어느 pixel 이 어느 pixel 옆에 있었는지를 쓰지 못합니다. 입력 길이도 정해져 있어서
길이가 제각각인 문장이나 시간에 따라 이어지는 센서 값을 다루지 못합니다. 다음으로 볼 network 는 가까운 pixel 끼리 묶어 계산하는
[CNN](../cnn/README.md), 입력 조각들이 서로를 참고하게 하는 [Transformer](../transformer/README.md), 데이터를 숫자 몇 개로 압축했다가
되살리는 [VAE](../vae/README.md) 입니다. 시연을 따라 하도록 policy 를 학습시키는 [Behavior Cloning](../behavior-cloning/README.md) 과 reward 를
보고 행동을 고치는 [Policy Gradient](../policy-gradient/README.md), [DQN → SAC](../off-policy/README.md) 도 모두 이 강의의 training loop 를
그대로 씁니다.

## 참고 자료

- Robbins, Monro, [A Stochastic Approximation Method](https://doi.org/10.1214/aoms/1177729586) (1951) — 흔들리는 값으로 parameter 를 고치기를 되풀이해도 답에
  다가가는 조건을 처음 보인, SGD 의 바탕이 된 논문
- Kingma, Ba, [Adam: A Method for Stochastic Optimization](https://arxiv.org/abs/1412.6980) (2014) — Algorithm 1 의 식과 기본값, 3절의
  bias correction
- He et al., [Delving Deep into Rectifiers](https://arxiv.org/abs/1502.01852) (2015) — 2.2절의 ReLU network weight 표준편차 $\sqrt{2/n}$ 유도
- Mandlekar et al., [What Matters in Learning from Offline Human Demonstrations for Robot Manipulation](https://arxiv.org/abs/2108.03298)
  (2021) — 4.5절과 부록 G 의 validation loss 와 성공률 비교
- Zhao et al., [Learning Fine-Grained Bimanual Manipulation with Low-Cost Hardware](https://arxiv.org/abs/2304.13705) (2023) — 4절의 parameter 수와 학습 시간, 부록 D Table III 의 learning rate 와
  batch 크기
- PyTorch 문서, [SGD](https://docs.pytorch.org/docs/stable/generated/torch.optim.SGD.html)·[Adam](https://docs.pytorch.org/docs/stable/generated/torch.optim.Adam.html)·[AdamW](https://docs.pytorch.org/docs/stable/generated/torch.optim.AdamW.html)·[cross_entropy](https://docs.pytorch.org/docs/stable/generated/torch.nn.functional.cross_entropy.html)·[clip_grad_norm_](https://docs.pytorch.org/docs/stable/generated/torch.nn.utils.clip_grad_norm_.html)
  — optimizer 기본값과 algorithm 상자, logits 를 받는 cross-entropy, gradient 전체의 길이를 자르는 방식
- LeRobot 소스, [train.py](https://github.com/huggingface/lerobot/blob/main/src/lerobot/configs/train.py)·[optimizers.py](https://github.com/huggingface/lerobot/blob/main/src/lerobot/optim/optimizers.py)·[ACT 설정](https://github.com/huggingface/lerobot/blob/main/src/lerobot/policies/act/configuration_act.py)·[Diffusion Policy 설정](https://github.com/huggingface/lerobot/blob/main/src/lerobot/policies/diffusion/configuration_diffusion.py)·[normalize_processor.py](https://github.com/huggingface/lerobot/blob/main/src/lerobot/processor/normalize_processor.py)
  — batch 크기·step 수·checkpoint 주기, optimizer 와 gradient clipping 기본값, policy 별 normalization 방식
- Physical Intelligence, [openpi](https://github.com/Physical-Intelligence/openpi) — README 의 GPU memory 표와, loss 가 발산할 때 통계 파일을
  확인하라는 문제 해결 표
- PyTorch tutorial, [What is torch.nn really?](https://docs.pytorch.org/tutorials/beginner/nn_tutorial.html) — 이 강의의 여섯 단계를 MNIST
  학습 코드로 짜 가는 글
