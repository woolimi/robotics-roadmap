---
id: transformer
title: Transformer
branch: language
requires: [pytorch-mlp, tokenizer]
hours: 3
summary: token 들이 서로의 정보를 가져와 자기 vector 를 고치는 attention 과, 찾는 기준·표지·내용을 나눈 query·key·value, 순서를 넣는 positional encoding, multi-head, residual·LayerNorm 으로 쌓는 block, 그리고 ACT 의 encoder-decoder 를 다룹니다.
papers:
  - title: "Neural Machine Translation by Jointly Learning to Align and Translate"
    authors: Dzmitry Bahdanau, Kyunghyun Cho, Yoshua Bengio
    year: 2014
    url: https://arxiv.org/abs/1409.0473
  - title: "Layer Normalization"
    authors: Jimmy Lei Ba, Jamie Ryan Kiros, Geoffrey E. Hinton
    year: 2016
    url: https://arxiv.org/abs/1607.06450
  - title: "Attention Is All You Need"
    authors: Ashish Vaswani et al.
    year: 2017
    url: https://arxiv.org/abs/1706.03762
  - title: "On Layer Normalization in the Transformer Architecture"
    authors: Ruibin Xiong et al.
    year: 2020
    url: https://arxiv.org/abs/2002.04745
  - title: "Learning Fine-Grained Bimanual Manipulation with Low-Cost Hardware"
    authors: Tony Z. Zhao, Vikash Kumar, Sergey Levine, Chelsea Finn
    year: 2023
    url: https://arxiv.org/abs/2304.13705
---

# Transformer

```animation
transformer-intro
```

로봇 팔에게 "빨간 컵 집어" 라고 말하면, 모델에 들어가는 입력은 그 말 한 마디와 카메라 사진입니다. 말은 단어 단위로, 사진은 작은 구역
단위로 나뉘어 들어가는데, 이 단위 하나하나를 token 이라고 합니다.

그런데 token 하나만 봐서는 아무것도 정해지지 않습니다. "집어" 가 무엇을 집으라는 것인지는 "컵" 을 봐야 알고, 큐브가 찍힌 구역이 지금 집을 자리인지는
집게가 찍힌 구역을 함께 봐야 알 수 있습니다. token 마다 다른 token 을 봐야 뜻이 생깁니다.

어느 token 이 어느 token 을 봐야 하는지를 사람이 수백 개 token 마다 정해 줄 수는 없습니다. 그러면 모델은 필요한 token 을 어떻게 스스로 골라 모을까요?

token 마다 다른 모든 token 과 얼마나 관련 있는지 점수를 매기고, 점수가 높은 token 의 정보를 많이 가져와 자기 정보에 섞는 계산이 attention 입니다.
이 계산을 층으로 쌓은 구조가 2017 년 Vaswani 등이 발표한 Transformer 입니다.

ChatGPT 도, ALOHA 양팔 로봇이 사람의 시연을 보고 배우는 ACT 도 이 구조를 씁니다. ACT 는 카메라 사진과 관절 각도를 보고 다음 동작을 정하는 모델이고,
이런 모델을 policy 라고 합니다.

이제 "빨간 컵 집어" 세 단어와 ALOHA 의 사진 구역을 예로 그 계산을 끝까지 함께 따라가 봅시다. 단어가 세 개든 서른 개든 계산은 같으니, 짧은 예로 한 번 익혀 두면 됩니다.

## Transformer 이전의 방법

RNN 은 입력을 한 줄로 세워 차례로 읽기 때문에, 긴 입력에서는 앞쪽 정보가 흐려지고 입력이 길수록 계산 시간도 길어집니다.

2017 년까지 문장처럼 길이가 정해지지 않은 입력은 **RNN**(recurrent neural network)이 맡았습니다. RNN 은 token 을 앞에서부터 하나씩 읽으며, 크기가 정해진 vector 하나를 기억으로 삼아 읽을 때마다 고쳐 씁니다.

"빨간" 의 vector 로 기억 1 을 만듭니다. 기억 1 과 "컵" 의 vector 를 함께 network 에 넣어 기억 2 를 만들고, 기억 2 와 "집어" 로 기억 3 을 만듭니다. 마지막 기억 하나가 문장 전체를 대신합니다.

![위는 RNN 이 빨간, 컵, 집어 를 차례로 읽으며 크기가 정해진 기억 하나를 고쳐 쓰는 모습. 아래는 attention 에서 세 token 이 서로를 한 번에 보는 모습](figures/rnn-vs-attention.svg)

이 방식은 두 군데서 막힙니다. 첫째, 기억의 크기가 문장 길이와 상관없이 정해져 있어서 문장이 길수록 앞쪽 token 의 정보가 뒤에 들어온 정보에 덮입니다. 둘째, 기억 3 은 기억 2 가 나와야 계산할 수 있어서 token 100 개를 읽으려면 100 번을 차례로
계산해야 합니다.

ALOHA 의 카메라 4 대 사진은 구역이 모두 1,200 개입니다. 이를 한 줄로 세워 읽는다면 1,200 번째 구역을 읽을 때 첫 구역의 정보는 거의 남지 않고, GPU(수천 개의 계산을 동시에 하는 처리 장치)가 아무리 많아도 1,200 번을 차례로 기다려야 합니다.

2014 년 Bahdanau, Cho, Bengio 는 번역 모델이 단어를 하나 만들 때마다 입력 문장의 모든 위치를 다시 보고 필요한 위치에 큰 비중을 주어 정보를 모으게 했습니다. 이것이 attention 의 시작이었고, 이때는 RNN 옆에 붙인 보조 장치였습니다.

Vaswani 등은 차례로 읽는 RNN 을 아예 빼고 attention 만으로 모델을 만들었습니다(논문 제목 "Attention Is All You Need"). 위 그림의 아래쪽처럼 모든 token 이 다른 모든 token 을 한 번에 참고하므로 앞부분이 흐려지지 않고,
token 마다 하는 계산을 GPU 에서 동시에 할 수 있습니다.

attention 은 모든 token 이 서로의 정보를 한 번에 주고받으므로, RNN 의 두 가지 막힘이 없습니다.

## attention 이 해야 할 일

attention 이 할 일은 token 마다 다른 token 의 vector 를 알맞은 비율로 가져와 자기 vector 에 섞는 것입니다.

계산을 보기 전에 계산이 끝났을 때 무엇이 되어 있어야 하는지부터 정해 봅시다. 모델 안에서 token 하나는 숫자 몇 개짜리 vector 입니다. [BPE Tokenizer](../tokenizer/README.md) 에서 본 것처럼 모델 안에는 token 마다 숫자 묶음을 한 줄씩 적어 둔 표가 있어서, token 이 들어오면 그 줄을 꺼내 쓰는데, 이 표와 꺼낸 vector 를 **embedding** 이라고 합니다.

embedding 표의 숫자는 다른 weight 처럼 무작위 값에서 시작해 학습으로 정해집니다. 이 강의는 손으로 계산할 수 있게 사람이 정한 2차원 embedding 을 씁니다. 칸의 뜻도 사람이 붙인 것이고, 학습된 embedding 에는 이렇게 읽히는 칸이 따로 없습니다.

| token | embedding | 뜻 |
| --- | --- | --- |
| 빨간 | $[1, 0]$ | 첫째 칸이 색 |
| 컵 | $[0, 1]$ | 둘째 칸이 물체 |
| 집어 | $[1, -1]$ | 동작. 색 칸과 물체 칸에 해당하는 뜻이 없어서, 앞의 두 token 과 구별되게 정한 값 |

embedding 은 token 하나만 보고 꺼내므로 "집어" 는 어느 문장에서든 $[1, -1]$ 이고, 이 vector 에는 무엇을 집는지가 들어 있지 않습니다.

우리가 원하는 것은 "집어" 의 vector 에 "컵" 의 정보가 섞여 들어가 둘째 칸(물체)이 커지고, "컵" 의 vector 에는 "빨간" 과 "집어" 의 정보가 섞여 들어가는 것입니다. 그래야 뒤의 계산에서 "집어" 의 vector 만 보고도 무엇을 집는지 알 수 있습니다. ACT 의 사진 구역도 같습니다.

큐브가 찍힌 구역의 vector 가 집게가 찍힌 구역의 정보를 받아 "집게 바로 앞의 큐브" 가 되어야 합니다.

그러므로 attention 은 token 마다 **다른 token 들의 vector 를 알맞은 비율로 가져와 자기 vector 에 섞는 계산**이어야 합니다. 비율은 사람이
정하지 않고 token 쌍마다 매긴 점수에서 나와야 합니다.

attention 이 끝나면 token 의 vector 가 자기 뜻만 담은 embedding 에서 주변 token 의 정보가 섞인 vector 로 바뀌어 있어야 합니다.

## 평균에서 attention 까지

attention 은 점수(dot product) → 비율(softmax) → 섞기(가중 평균) 세 단계이고, 모두 평균을 조금씩 고쳐 가면 얻을 수 있습니다.

다른 token 의 vector 를 가져오는 가장 단순한 방법은 문장의 vector 를 모두 평균하는 것입니다.

"집어" 의 새 vector 를 $([1, 0] + [0, 1] + [1, -1]) \div 3 = [0.667, 0]$ 으로 두면 "컵" 의 정보가 조금 들어옵니다.

그러나 세 token 이 모두 똑같은 $[0.667, 0]$ 이 되어 "집어" 와 "빨간" 을 구분할 수 없고, "컵" 의 둘째 칸 1 은 "집어" 의 $-1$ 과
상쇄되어 사라집니다.

우리가 원한 것은 "집어" 의 둘째 칸이 커지는 것이었는데 오히려 0 이 되어 버렸습니다.

모든 token 을 같은 비율로 섞지 말고 관련 있는 token 을 더 많이 섞으면 됩니다. 그러려면 token 쌍마다 얼마나 관련 있는지 나타내는 점수가 필요한데, 두 vector 의 같은 자리 칸끼리 곱해 모두 더한 **dot product** 를 씁니다.

두 vector 가 같은 칸에서 함께 크면 dot product 가 커지고, 한쪽이 양수인 칸에서 다른 쪽이 음수면 작아집니다. 칸이 성질 하나를 나타낸다면 dot product 는 두 token 이 같은 성질을 얼마나 함께 갖는지를 나타냅니다.

"집어" $[1, -1]$ 과 세 token 의 dot product 는 $[1, -1] \cdot [1, 0] = 1$, $[1, -1] \cdot [0, 1] = -1$, $[1, -1] \cdot [1, -1] = 2$ 입니다.

이 점수는 음수가 있고 합도 1 이 아니라서 그대로 비율로 쓸 수 없습니다.

그래서 점수마다 $e^{\text{점수}}$ 를 구해 양수로 바꾼 뒤 합으로 나누는 **softmax** 를 거칩니다. $e$ 는 2.718 로 정해진 수이고, $e^{\text{점수}}$ 는 $e$ 를 점수만큼 거듭제곱한 값이라 점수가 음수여도 양수이고 점수가 클수록
큽니다.

점수 $[1, -1, 2]$ 는 $e^{1} = 2.718$, $e^{-1} = 1 \div 2.718 = 0.368$, $e^{2} = 2.718 \times 2.718 = 7.389$ 가 되고, 합 10.475 로 나누면 $[0.259, 0.035, 0.705]$
입니다. 이 비율이 **attention weight** 입니다.

마지막으로 그 weight 로 세 vector 를 섞습니다.

첫째 칸은 $0.259 \times 1 + 0.035 \times 0 + 0.705 \times 1$ 이고 둘째 칸은 $0.259 \times 0 + 0.035 \times 1 + 0.705 \times (-1)$ 입니다. 반올림하기 전 weight 로 계산하면
새 vector 는 $[0.965, -0.670]$ 입니다.

이렇게 비율을 곱해 더한 값을 가중 평균이라고 합니다. attention 은 이 세 단계, 점수(dot product) → 비율(softmax) → 섞기(가중 평균)입니다.

```animation
transformer-attention-steps
```

![집어 [1, −1] 을 평균으로 고치면 [0.667, 0] 이 되어 컵의 정보가 사라지고, 점수로 정한 비율로 섞으면 비율에 따라 다른 vector 가 된다](figures/average-vs-attention.svg)

그런데 결과를 보면 "집어" 의 vector 에는 "컵" 이 3.5% 만 섞이고 자기 자신이 70.5% 나 섞였습니다. 자기 자신과의 dot product 는 $1 \times 1 + (-1) \times (-1)$ 처럼 칸마다 같은 수를 두 번 곱한 값이라 음수가 나올 수 없고, 다른
token 과의 점수보다 더 커지기 쉽습니다.

어느 token 이든 같은 일이 생기므로, 관련 있는 token 을 더 많이 섞는다는 방향은 맞지만 점수를 매기는 방법은 더 손봐야 합니다.

> **오해** 점수가 두 배면 weight 도 두 배입니다.
>
> **사실** softmax 는 점수끼리의 차이로 weight 를 정합니다. 점수 $[2, 1]$ 은 $e^{2} = 7.389$, $e^{1} = 2.718$ 이고 합 10.107 로 나누면 비 $2 : 1$ 인
> $[0.667, 0.333]$ 이 아니라 $[0.731, 0.269]$ 입니다. 점수 $[3, 2]$ 도 $e^{3} \div e^{2} = e^{1}$ 로 비가 같아서 weight 가 똑같이 $[0.731, 0.269]$ 입니다.

**확인 문제.** "컵" $[0, 1]$ 과 세 token 의 dot product 는 얼마일까요? 세 점수 가운데 어느 token 의 weight 가 가장 클까요?

<details><summary>답 보기</summary>

1. $[0, 1] \cdot [1, 0] = 0$, $[0, 1] \cdot [0, 1] = 1$, $[0, 1] \cdot [1, -1] = -1$ 이라서 점수는 $[0, 1, -1]$ 입니다
2. softmax 는 점수가 큰 쪽에 큰 weight 를 주므로 점수 1 인 "컵" 자기 자신의 weight 가 가장 큽니다

</details>

attention 은 token 쌍의 dot product 를 softmax 로 비율로 바꿔 vector 들을 섞는 계산이지만, embedding 을 그대로 쓰면 자기 자신이 가장 크게
나옵니다.

## query·key·value

찾는 기준(query), 보여 주는 표지(key), 넘겨주는 내용(value)을 다른 행렬로 만들면 token 이 자기 자신 대신 필요한 token 의 정보를 가져올 수 있습니다.

"집어" 가 자기 자신을 가장 많이 섞는 까닭은 vector 하나가 세 역할을 한꺼번에 맡기 때문입니다. 다른 token 을 찾는 기준, 다른 token 에 보여 주는 표지, 뽑혔을 때 넘겨주는 내용이 모두 같은 $[1, -1]$ 이라서 자기와 가장 잘 맞기 쉽습니다.

Transformer 는 token 의 vector $\mathbf{x}$ 에서 서로 다른 방법으로 vector 세 개를 만들어 세 역할을 나눕니다. vector 에서 새 vector 를 만드는 가장 단순한 계산이 행렬 곱입니다.

행렬은 숫자를 줄과 칸으로 늘어놓은 표이고, 행렬을 vector 에 곱하면 행렬의 줄마다 vector 와 dot product 를 구해 그 값들을 새 vector 로 쌓습니다.

예를 들어 줄이 $[0, 1]$ 과 $[1, 0]$ 인 행렬을 "집어" $[1, -1]$ 에 곱하면 $[0 \times 1 + 1 \times (-1),\; 1 \times 1 + 0 \times (-1)] = [-1, 1]$ 이 나옵니다. 두 칸이 맞바뀐 것입니다.

- $\mathbf{q} = W_Q\,\mathbf{x}$ 는 **query** 로, 이 token 이 다른 token 에서 찾는 것입니다
- $\mathbf{k} = W_K\,\mathbf{x}$ 는 **key** 로, 이 token 이 다른 token 의 query 와 맞춰 보라고 내놓는 표지입니다
- $\mathbf{v} = W_V\,\mathbf{x}$ 는 **value** 로, 이 token 이 뽑혔을 때 넘겨주는 내용입니다

점수는 자기 query 와 상대 key 의 dot product 로 매기고, 섞는 것은 value 입니다. embedding 하나로 점수를 매길 때는 자기 점수가 같은 수를 두 번 곱한 합(vector 길이의 제곱)이라 음수가 될 수 없는데,
다른 token 과의 점수는 음수가 될 수 있습니다. 이 예에서도 "집어" 의 자기 점수 2 가 "컵" 과의 점수 $-1$ 보다 큽니다.

query 와 key 를 다른 행렬로 만들면 자기 점수도 서로 다른 두 vector 의 dot product 라서 음수가 될 수 있고, 아래 예에서는 자기 점수가 $-2$, "컵" 과의 점수가 1 이 됩니다.
그래서 어느 token 을 볼지는 행렬이 정할 수 있게 됩니다.

세 행렬의 숫자는 모두 학습으로 정해집니다. "집어" 의 vector 에 "컵" 의 정보가 섞여야 loss 가 줄어든다면 gradient 가 "집어" 의 query 를 "컵" 의 key 와 잘 맞는 쪽으로 조금씩 옮깁니다.

이름은 검색어(query)를 항목마다 붙은 key 와 맞춰 보고 맞는 항목의 value 를 알려 주는 데이터 검색에서 왔습니다. 검색은 가장 잘 맞는 항목 하나만 꺼내지만 attention 은 맞는 정도만큼 모든 value 를 섞습니다.

이 강의 예의 행렬은 학습된 값이 아니라 손으로 계산하기 쉽게 정한 값입니다. $W_Q$ 는 두 칸을 맞바꾸고(줄이 $[0, 1]$, $[1, 0]$), $W_K$ 는 vector 를 그대로 두며(줄이 $[1, 0]$, $[0, 1]$), $W_V$ 는 첫째 칸에 둘째 칸을 더합니다(줄이 $[1, 1]$, $[0, 1]$).

$W_Q$ 는 동사 token 이 물체 token 을 찾게 하는 행렬입니다. "집어" $[1, -1]$ 의 두 칸이 맞바뀐 query $[-1, 1]$ 은 첫째 칸(색)이 큰 key 에는 낮은 점수를 주고, 둘째 칸(물체)이 큰 key 에는 높은 점수를 줍니다. 둘째 칸이 큰 key 를 가진 token 은 "컵" 입니다.

| token | $\mathbf{x}$ | query | key | value |
| --- | --- | --- | --- | --- |
| 빨간 | $[1, 0]$ | $[0, 1]$ | $[1, 0]$ | $[1, 0]$ |
| 컵 | $[0, 1]$ | $[1, 0]$ | $[0, 1]$ | $[1, 1]$ |
| 집어 | $[1, -1]$ | $[-1, 1]$ | $[1, -1]$ | $[0, -1]$ |

![집어 의 query [−1, 1] 과 세 key 의 점수 −1, 1, −2 → weight 0.114, 0.844, 0.042 → value 의 가중 평균 [0.958, 0.802]](figures/attention.svg)

"집어" 의 query $[-1, 1]$ 과 세 key 의 점수는 $[-1, 1, -2]$ 이고 softmax 하면 $[0.114, 0.844, 0.042]$ 입니다.

자기 자신이 70.5% 나 섞이던 "집어" 에 이제 "컵" 이 84.4% 섞이고, 출력 $[0.958, 0.802]$ 는 대부분 "컵" 의 value $[1, 1]$ 로 채워집니다.

세 token 이 모두 같은 계산을 하면 점수는 query 3 개 × key 3 개의 표가 됩니다.

![빨간 컵 집어 의 3 × 3 점수 표와 행마다 softmax 한 weight 표. 색이 진할수록 weight 가 크다](figures/attention-matrix.svg)

행은 query 를 만든 token 이고 열은 key 를 만든 token 입니다.

"빨간" 의 weight 는 $[0.245, 0.665, 0.090]$ 이고, "컵" 의 weight 는 $[0.422, 0.155, 0.422]$ 이고, "집어" 의 weight 는 $[0.114, 0.844, 0.042]$ 입니다.
그래서 "빨간" 과 "집어" 는 둘 다 "컵" 에서 가장 많이 가져오고, "컵" 은 "빨간" 과 "집어" 에서 거의 반씩 가져옵니다.

세 token 모두 자기 자신보다 다른 token 에 더 큰 weight 를 줍니다. "빨간" 은 "컵" 을 꾸미는 말이고 "컵" 은 "집어" 의 대상이니 사람이 보기에도 맞는 방향입니다. 이렇게 query·key·value 를 모두 같은 token 묶음에서 만드는
attention 을 **self-attention** 이라고 합니다.

<details><summary><b>심화: 세 token 의 계산 표, 행렬 식, √d 로 나누는 이유</b></summary>

"집어" 의 query $[-1, 1]$ 로 한 계산을 칸마다 적으면 아래와 같습니다.

| 상대 token | key | 점수 | $e^{\text{점수}}$ | weight | value | weight × value |
| --- | --- | --- | --- | --- | --- | --- |
| 빨간 | $[1, 0]$ | $-1 + 0 = -1$ | 0.368 | 0.114 | $[1, 0]$ | $[0.114, 0]$ |
| 컵 | $[0, 1]$ | $0 + 1 = 1$ | 2.718 | 0.844 | $[1, 1]$ | $[0.844, 0.844]$ |
| 집어 | $[1, -1]$ | $-1 - 1 = -2$ | 0.135 | 0.042 | $[0, -1]$ | $[0, -0.042]$ |
| 합 | | | 3.221 | 1 | | $[0.958, 0.802]$ |

세 token 이 모두 같은 계산을 한 결과는 아래와 같습니다.

| query \ key | 빨간 | 컵 | 집어 | weight (행마다 softmax) | 출력 |
| --- | --- | --- | --- | --- | --- |
| 빨간 $[0, 1]$ | 0 | 1 | $-1$ | $[0.245, 0.665, 0.090]$ | $[0.910, 0.575]$ |
| 컵 $[1, 0]$ | 1 | 0 | 1 | $[0.422, 0.155, 0.422]$ | $[0.578, -0.267]$ |
| 집어 $[-1, 1]$ | $-1$ | 1 | $-2$ | $[0.114, 0.844, 0.042]$ | $[0.958, 0.802]$ |

query 를 한 행에 하나씩 쌓은 행렬을 $Q$, key 와 value 를 같은 방식으로 쌓은 행렬을 $K$, $V$ 라고 하면 계산 전체는 아래 식입니다.

$$
\mathrm{Attention}(Q, K, V) = \mathrm{softmax}\!\left(\frac{QK^\top}{\sqrt{d_k}}\right) V
$$

- $K^\top$ 은 $K$ 의 행과 열을 맞바꾼 행렬이고, $QK^\top$ 의 $i$ 행 $j$ 열은 $i$ 번째 query 와 $j$ 번째 key 의 dot product 라서 위 표의
  점수 칸과 같습니다
- softmax 는 행마다 따로 하므로 행마다 weight 의 합이 1 이고, 그 표에 $V$ 를 곱하면 출력 열이 나옵니다
- $d_k$ 는 query·key 의 차원입니다. dot product 는 칸 $d_k$ 개의 곱을 더한 값이라 차원이 크면 점수가 크게 퍼집니다. 논문 각주 4 는 query 와 key 의 칸이 서로 독립이고 평균 0, 분산 1(값이 평균에서 퍼진 정도의 제곱)이면
  dot product 의 분산이 $d_k$ 라고 설명합니다. 점수가 크게 퍼지면 softmax 가 한 token 에 거의 1 을 몰아주는데, 그 상태에서는 점수를 조금 바꿔도 weight 가 거의 변하지 않아 학습 신호인 gradient 가 0 에 가까워집니다.
  그래서 점수를 $\sqrt{d_k}$ 로 나눠 차원과 상관없이 점수의 크기를 1 근처에 둡니다

![점수 1, 0, −1 의 softmax 는 0.665, 0.245, 0.090 으로 고르게 퍼지지만, 8 배 한 8, 0, −8 은 0.99966 으로 한 token 에 몰리는 비교 막대그래프](figures/scaling.svg)

이 예는 $d_k = 2$ 라서 $\sqrt{2} \approx 1.414$ 로 나눕니다. "집어" 의 점수 $[-1, 1, -2]$ 를 나누면 $[-0.707, 0.707, -1.414]$ 이고 weight 는
$[0.178, 0.734, 0.088]$ 로 "컵" 이 여전히 가장 큽니다. 모든 점수를 같은 수로 나누므로 점수의 순서는 바뀌지 않아서, 앞의 손계산은 나누지 않은 점수로 했습니다.

</details>

**확인 문제.** query $[2, 1]$ 과 key $[1, 3]$ 의 점수는 얼마일까요? token 이 5 개인 문장의 점수 표에는 칸이 몇 개 있을까요?

<details><summary>답 보기</summary>

1. 점수는 $2 \times 1 + 1 \times 3 = 5$ 입니다
2. 점수 표는 query 5 개 × key 5 개라서 $5 \times 5 = 25$ 칸입니다

</details>

query·key·value 는 찾는 기준, 보여 주는 표지, 넘겨주는 내용을 다른 행렬로 만들어서, token 이 자기 자신 대신 필요한 token 의 정보를 가져오게 합니다.

## positional encoding

attention 은 token 의 순서를 모르므로, 위치마다 정한 vector 를 embedding 에 더해 순서를 알려 줍니다.

attention 의 점수는 vector 끼리의 dot product 라서 token 이 몇 번째에 있는지와 상관없고, 가중 평균은 더하는 순서를 바꿔도 같습니다. "빨간 컵 집어" 를 "집어 컵 빨간" 으로 섞어 넣어도 "집어" 의 출력은 똑같이 $[0.958, 0.802]$
입니다.

글에서는 순서가 바뀌면 뜻이 바뀌는 문장이 많고, 사진에서는 위치를 모르면 문제가 더 큽니다. 위치 정보 없이 카메라 한 대의 구역 300 개를 넣으면 ACT 는 큐브가 사진의 왼쪽에 있는지 오른쪽에 있는지 알 수 없습니다.

Transformer 는 위치마다 vector 를 하나씩 정해 두고 token 의 embedding 에 그 위치의 vector 를 더합니다.

위치 번호 자체를 더하면 문장이 길수록 값이 한없이 커져서 1 근처인 embedding 을 덮어 버립니다. 값이 $-1$ 과 1 사이만 오르내리는 sin 과 cos 으로 위치 vector 를 만들면 이 문제가 없습니다.

Vaswani 등이 쓴 이 위치 vector 가 **positional encoding** 입니다. 0 부터 세는 위치 $pos$ 를 각도로 보고, 그 각도의 cos 과 sin 을 두 칸으로 쓴 $[\sin(pos), \cos(pos)]$ 가 2차원 positional encoding 입니다.
[Vectors & Matrices](../vectors-matrices/README.md) 에서 본 것처럼 cos 은 각도 방향으로 1 m 갈 때의 가로 성분이고 sin 은 세로 성분입니다.

각도의 단위는 radian 입니다. 반지름이 1 인 원에서 각도를 호의 길이로 재는 단위라서, 반원의 호 길이인 $\pi \approx 3.14$ radian 이 180° 이고 한 바퀴는 $2\pi \approx 6.28$ radian 이며 1 radian 은 약 57° 입니다. 값은 계산기로 구합니다.

위치가 1 늘 때마다 각도가 1 radian 씩 늘어 돌아가므로 위치마다 vector 가 다릅니다. 위치 0 은 $\sin 0 = 0$, $\cos 0 = 1$ 이고, 위치 2 는 각도가 약 115° 라서 $\sin 2 = 0.909$, $\cos 2 = -0.416$ 입니다.

두 칸을 쓰는 이유는 같은 각도의 가로·세로 성분을 함께 써야 각도 하나가 정해지기 때문입니다. cos 하나만 쓰면 1 radian 과 $2\pi - 1 \approx 5.28$ radian 이 둘 다 0.540 으로 같아서 구별되지 않지만, sin 은 각각 0.841 과 $-0.841$ 이라서 두 칸을 함께 보면 구별됩니다.

"집어" $[1, -1]$ 는 위치 0 에서는 $[1, -1] + [0, 1] = [1, 0]$ 이 되고 위치 2 에서는 $[1, -1] + [0.909, -0.416] = [1.909, -1.416]$ 이 되어, 같은 token 이라도 자리가 다르면 다른 vector 로 attention 에 들어갑니다.

![위치 pos 를 가로축에 두고 그린 sin(pos) 와 sin(pos / 100). 앞의 칸은 빠르게 오르내리고 뒤의 칸은 천천히 변한다](figures/positional-encoding.svg)

차원이 더 많으면 위 그림처럼 앞쪽 칸은 위치가 1 바뀔 때마다 크게 달라지고 뒤쪽 칸은 천천히 변해서, 둘을 함께 보면 위치마다 다른 숫자 조합이 나옵니다.

ACT 의 사진 구역은 몇째 줄 몇째 열인지 두 번호로 정해지므로, 줄 번호로 만든 sin·cos vector 와 열 번호로 만든 sin·cos vector 를 이어 붙여 위치 vector 로 쓰고, 이를 구역의 vector 에 더합니다.

<details><summary><b>심화: positional encoding 의 일반 식과 learned position embedding</b></summary>

$$
PE(pos, 2i) = \sin\!\left(\frac{pos}{10000^{2i / d_\text{model}}}\right), \qquad
PE(pos, 2i + 1) = \cos\!\left(\frac{pos}{10000^{2i / d_\text{model}}}\right)
$$

- $d_\text{model}$ 은 token vector 의 차원이고(원래 논문은 512), $pos$ 는 위치입니다
- $PE(pos, 2i)$ 는 위치 $pos$ 의 vector 에서 $2i$ 번째 칸의 값입니다. 칸도 0 부터 셉니다
- $i$ 는 칸 두 개를 한 쌍으로 묶었을 때 쌍의 번호입니다. 쌍마다 짝수 번째 칸($2i$)에는 sin 을 쓰고, 홀수 번째 칸($2i + 1$)에는 cos 을 씁니다

$d_\text{model} = 4$ 면 쌍이 $i = 0$ (칸 0, 1) 과 $i = 1$ (칸 2, 3) 두 개입니다. $i = 0$ 이면 분모가 $10000^{0} = 1$ 이고, $i = 1$ 이면 분모가
$10000^{2/4} = \sqrt{10000} = 100$ 이라서 vector 는 $[\sin(pos), \cos(pos), \sin(pos / 100), \cos(pos / 100)]$ 입니다.

| $pos$ | $\sin(pos)$ | $\cos(pos)$ | $\sin(pos / 100)$ | $\cos(pos / 100)$ |
| --- | --- | --- | --- | --- |
| 0 | 0.000 | 1.000 | 0.000 | 1.000 |
| 1 | 0.841 | 0.540 | 0.010 | 1.000 |
| 2 | 0.909 | $-0.416$ | 0.020 | 1.000 |
| 3 | 0.141 | $-0.990$ | 0.030 | 1.000 |

$d_\text{model} = 512$ 면 마지막 쌍의 분모가 $10000^{510/512} \approx 9647$ 이라서, 그 쌍의 각도가 한 바퀴($2\pi$) 도는 데 위치가 약 $2\pi \times 9647 \approx 60{,}600$ 개 필요합니다.
쌍마다 분모가 일정한 배수로 커지므로 칸별 주기는 $2\pi$ 에서 $10000 \cdot 2\pi$ 까지 차례로 길어집니다(논문 3.5 절). 저자들은 위치가 $k$ 만큼 떨어진 vector 가 원래 vector 에
($k$ 에만 따라 정해지는) 행렬 하나를 곱한 값이라서, 모델이 "몇 개 앞" 같은 상대 위치를 배우기 쉬울 것이라고 보고 이 식을 골랐습니다.

위치마다 한 행씩 두고 그 값을 학습하는 learned position embedding 도 있는데, Transformer 논문에서는 두 방식의 결과가 거의 같았습니다. GPT-2 는
learned position embedding 을 써서 위치 1,024 개의 행만 있으므로, 그보다 긴 입력에는 더할 vector 가 없습니다.

</details>

**확인 문제.** 2차원 positional encoding 에서 위치 0 의 vector 는 무엇일까요? 위치 번호를 그대로 더하지 않는 이유는 무엇일까요?

<details><summary>답 보기</summary>

1. $[\sin 0, \cos 0] = [0, 1]$ 입니다
2. 위치 번호는 문장이 길수록 한없이 커져서 1 근처인 embedding 의 숫자를 덮어 버리지만, sin 과 cos 은 언제나 $-1$ 과 1 사이에 있습니다

</details>

attention 은 token 의 순서를 모르므로, 위치마다 정한 sin·cos vector 를 embedding 에 더해 같은 token 도 자리마다 다른 vector 로 만듭니다.

## multi-head attention

head 마다 다른 행렬로 vector 를 더 작은 vector 로 바꿔 따로 attention 을 하면, token 하나가 여러 관계를 따로 가져올 수 있습니다.

앞의 점수 표에서 "컵" 의 weight 는 $[0.422, 0.155, 0.422]$ 였습니다. "컵" 은 "빨간" 과 "집어" 를 둘 다 참고해야 하는데, attention 한 번은 token 마다 weight 한 줄만 만들어서 두 token 에 weight 를 거의 반씩
나눠 줄 수밖에 없습니다.

weight 한 줄로는 "색은 빨간 에서, 대상은 집어 에서" 처럼 관계마다 따로 가져올 수 없습니다. 출력도 두 value 의 중간쯤 되는 vector 하나라서 어느 칸이 색에서 왔는지 구분할 수 없습니다.

**multi-head attention** 은 attention 을 한 번만 하지 않습니다. token 의 vector 전체에 head 마다 따로 둔 $W_Q$, $W_K$, $W_V$ 를 곱해 더 작은 차원의 query·key·value 를 만들고, 이 계산 하나를 head 라고 합니다.
head 마다 행렬이 다르므로 weight 도 다르게 나옵니다.

![손으로 정한 숫자의 예. 4차원 vector 를 2차원 head 두 개로 나누면 head 1 은 빨간 에 큰 weight 를 주고 head 2 는 집어 에 큰 weight 를 준다. 두 출력을 이어 붙인 뒤 W_O 를 곱한다](figures/multi-head.svg)

위 그림은 이 절에서만 쓰는 작은 예로, "컵" 을 4차원 vector 로 두고 head 두 개가 각자의 행렬로 이 vector 를 2차원 query·key·value 로 바꿉니다. head 마다 따로 attention 을 하므로 weight 가 두 줄
나옵니다.

head 1 은 "빨간" 에 weight 0.576 을 주고, head 2 는 "집어" 에 0.576 을 줍니다. 두 출력을 이어 붙인 $[0.576, 0.212, 0.212, 0.576]$ 의 앞 두 칸은 head 1 이, 뒤 두 칸은 head 2 가 가져온 정보입니다.

마지막에는 행렬 $W_O$ 를 한 번 더 곱합니다. 이어 붙인 vector 는 head 마다 따로 가져온 정보를 나란히 놓은 것일 뿐이라서, $W_O$ 로 두 head 의 정보를 섞어 다음 층이 쓸 4차원 vector 하나로 만듭니다. 아래첨자 O 는 output 의 첫 글자입니다.

head 하나의 차원은 token vector 의 차원을 head 수로 나눈 값이므로 head 수 × head 차원은 언제나 원래 차원과 같고, head 를 늘려도 전체 계산량은 head 하나로 전체를 계산할 때와 비슷합니다.
ACT 는 512 차원 vector 를 head 8 개가 각각 64 차원으로 바꿉니다.

<details><summary><b>심화: head 두 개의 손계산, multi-head 식, head 수 비교</b></summary>

점수는 $\sqrt{d_k}$ 로 나누지 않은 값이고, 숫자는 손으로 정한 값입니다.

| head | "컵" 의 query | key (빨간, 컵, 집어) | 점수 | weight | value (빨간, 컵, 집어) | 출력 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | $[1, 0]$ | $[1, 0]$, $[0, 1]$, $[0, 1]$ | $[1, 0, 0]$ | $[0.576, 0.212, 0.212]$ | $[1, 0]$, $[0, 1]$, $[0, 0]$ | $[0.576, 0.212]$ |
| 2 | $[0, 1]$ | $[1, 0]$, $[1, 0]$, $[0, 1]$ | $[0, 0, 1]$ | $[0.212, 0.212, 0.576]$ | $[0, 0]$, $[1, 0]$, $[0, 1]$ | $[0.212, 0.576]$ |

weight 는 $e^{1} = 2.718$, $e^{0} = 1$, $e^{0} = 1$ 의 합 4.718 로 나눈 값이라 $2.718 \div 4.718 = 0.576$ 과 $1 \div 4.718 = 0.212$ 입니다.

$$
\mathrm{head}_i = \mathrm{Attention}(Q W_i^Q, K W_i^K, V W_i^V), \qquad
\mathrm{MultiHead}(Q, K, V) = \mathrm{Concat}(\mathrm{head}_1, \dots, \mathrm{head}_h)\,W^O
$$

$W_i^Q, W_i^K, W_i^V$ 는 $i$ 번째 head 의 행렬이고 각각 $d_\text{model}$ 차원 vector 를 $d_k = d_\text{model} / h$ 차원으로 바꿉니다. Concat 은 '이어 붙이다' 는 뜻의 concatenate 의 줄임말이고,
$W^O$ 는 이어 붙인 $h \cdot d_v$ 차원($d_v$ 는 head 하나의 value 차원으로, 여기서는 $d_k$ 와 같은 64)을 $d_\text{model}$ 차원으로 되돌립니다. 이 식은 token vector 를 행으로 쌓은 행렬에 오른쪽에서 행렬을 곱하는 논문의 표기를 따랐습니다.

Vaswani 등은 계산량을 같게 두고 head 수만 바꿔 가며 영어-독일어 번역의 BLEU 를 비교했습니다(논문 표 3 의 (A) 행). BLEU 는 모델이 번역한 문장이 사람의 번역과 겹치는 정도라서 클수록 좋고,
학습에 쓰지 않고 떼어 둔 번역 문장 모음(development set, 이 표에서는 newstest2013)으로 쟀습니다.

| head 수 $h$ | head 하나의 차원 $d_k$ | BLEU |
| --- | --- | --- |
| 1 | 512 | 24.9 |
| 8 | 64 | 25.8 |
| 16 | 32 | 25.8 |
| 32 | 16 | 25.4 |

head 를 하나만 쓰면 가장 좋은 설정(8 개와 16 개, 둘 다 25.8)보다 0.9 점 낮고, head 를 32 개로 나눠 head 하나가 16 차원으로 작아지면 25.4 로 다시 떨어집니다. GPT-2 의 가장 작은 모델은 768
차원을 head 12 개로 나누므로 ACT 와 같이 head 하나가 64 차원입니다.

</details>

**확인 문제.** 1024 차원 vector 로 head 16 개를 쓰면 head 하나의 차원은 얼마일까요? head 를 32 개로 늘리면 attention 의 전체 계산량은 어떻게 될까요?

<details><summary>답 보기</summary>

1. $1024 \div 16 = 64$ 차원입니다
2. head 32 개면 head 하나가 $1024 \div 32 = 32$ 차원으로 줄어서, head 수 × head 차원이 1024 로 그대로이고 전체 계산량도 비슷합니다

</details>

multi-head attention 은 head 마다 다른 행렬로 vector 를 작게 바꿔 따로 attention 을 하게 해서, token 하나가 여러 token 의 정보를 따로따로 가져옵니다.

## residual connection 과 LayerNorm

층을 깊게 쌓으면 gradient 가 앞 층까지 닿지 않으므로 입력을 출력에 더하는 residual connection 으로 막고, vector 의 크기는 LayerNorm 으로 맞춥니다.

attention 을 한 번 거친 "집어" 는 "컵" 의 정보를 얻었지만, "빨간 컵" 을 집는다는 것까지 알려면 "빨간" 의 정보가 섞인 "컵" 에서 한 번 더 가져와야 합니다. 그래서 attention 을 여러 층 쌓는데, 한 층의 출력이 다음 층의 입력이 됩니다.

층을 깊게 쌓으면 학습이 어려워집니다. 학습 때 weight 를 고치는 신호인 gradient 는 뒤 층에서 앞 층으로 거슬러 가며 층마다 어떤 비율이 곱해지는데, 그 비율이 0.1 이면 세 층을 거슬러 $0.1^3 = 0.001$ 로 줄어 앞 층은 거의 배우지 못합니다.

이 문제는 **residual connection** 이 막습니다. attention 처럼 층 안에서 한 단계를 맡는 계산을 sub-layer 라고 하는데, sub-layer 의 출력에
들어온 입력을 그대로 더해서 넘깁니다.

$$
\text{출력} = \mathbf{x} + \mathrm{Sublayer}(\mathbf{x})
$$

$\mathbf{x} = [1, 2]$ 이고 attention 의 출력이 $[0.5, -0.5]$ 면 넘기는 값은 $[1.5, 1.5]$ 입니다. sub-layer 가 0 에 가까운 값을 내도 입력이 그대로 다음 층으로 가므로 층을 많이 쌓아도 앞의 정보가 망가지지
않습니다.

gradient 도 살아남습니다. 입력 $x$ 를 1 늘리면 출력 $x + f(x)$ 의 두 항이 각각 늘고, 합의 변화율은 각 항의 변화율을 더한 값입니다. $x$ 항의 변화율은 1 이고 $f(x)$ 항의 변화율이 0.1 이라면 출력의 변화율은 $1 + 0.1 = 1.1$ 입니다.

[Derivatives](../derivatives/README.md) 의 chain rule 대로 층마다 변화율을 곱해 가므로, 곱해지는 비율이 0.1 이 아니라 1.1 이 되어 세 층을 거슬러 가면 $1.1^3 = 1.331$ 입니다. 덧셈 경로가 있으면 비율이 1 근처에 머물러 gradient 가 앞 층까지 닿습니다. 이 연결은 [ResNet](../resnet/README.md) 에서 먼저 쓰였습니다.

또 층마다 sub-layer 의 출력을 더해 가면 vector 의 숫자가 층을 지날수록 커지거나 token 마다 크기가 들쭉날쭉해질 수 있습니다. 이 문제는 **LayerNorm**(layer normalization)이 막습니다. 2016 년 Ba, Kiros, Hinton 이 제안한 이 계산은 token vector 하나 안의 숫자들에서 평균을 빼고 표준편차로 나눕니다.

표준편차는 숫자들이 평균에서 떨어진 정도를 대표하는 크기라서, 나누고 나면 어느 token 이든 평균 0, 크기 1 로 맞춰집니다. 다른 token 의 값은 보지 않고 token 하나의 칸만으로 계산합니다. $[1, 1, 1, 1]$ 처럼 숫자가 모두 같으면 표준편차가 0 이라 나눌 수 없으므로, 실제 계산은 분산(표준편차의 제곱)에 아주 작은 수 $\epsilon$ (PyTorch 의 기본값은 $10^{-5}$)을 더한 뒤 제곱근으로 나눕니다.

![[1, 1, 5, 5] 와 [10, 10, 50, 50] 이 각각 평균을 빼고 표준편차로 나눠 똑같이 [−1, −1, 1, 1] 이 되는 모습](figures/layer-norm.svg)

$[1, 1, 5, 5]$ 는 평균이 3 이고 평균을 뺀 $[-2, -2, 2, 2]$ 의 표준편차가 2 라서 $[-1, -1, 1, 1]$ 이 되고, 10 배인 $[10, 10, 50, 50]$ 도 같은 $[-1, -1, 1, 1]$ 이 됩니다.

맞춘 뒤에는 칸마다 학습되는 $\gamma$(gamma)를 곱하고 $\beta$(beta)를 더합니다. 맞추기만 하면 어느 칸이든 같은 크기로 고정되는데, $\gamma$ 와 $\beta$ 는 정규화를 되돌리려는 것이 아니라 어떤 칸이 얼마나 커야 하는지를 학습이 고르게 하려는 것입니다. 처음에는 $\gamma = 1$, $\beta = 0$ 이라 정규화한 값 그대로입니다.

<details><summary><b>심화: LayerNorm 의 손계산과 Post-LN·Pre-LN</b></summary>

| 단계 | $\mathbf{x} = [1, 1, 5, 5]$ | $\mathbf{x} = [10, 10, 50, 50]$ |
| --- | --- | --- |
| 평균 $\mu$ | $(1 + 1 + 5 + 5) \div 4 = 3$ | 30 |
| 평균을 뺀 값 | $[-2, -2, 2, 2]$ | $[-20, -20, 20, 20]$ |
| 표준편차 $\sigma$ | $\sqrt{(4 + 4 + 4 + 4) \div 4} = 2$ | $\sqrt{400} = 20$ |
| $\sigma$ 로 나눈 값 | $[-1, -1, 1, 1]$ | $[-1, -1, 1, 1]$ |

$\gamma = 2$, $\beta = 0.5$ 면 $[-1, -1, 1, 1]$ 이 $[-1.5, -1.5, 2.5, 2.5]$ 가 됩니다.

LayerNorm 은 더한 뒤에 놓을 수도 있고 sub-layer 앞에 놓을 수도 있습니다. 원래 논문처럼 더한 뒤에 정규화하는
$\mathrm{LayerNorm}(\mathbf{x} + \mathrm{Sublayer}(\mathbf{x}))$ 를 Post-LN 이라고 하고, sub-layer 에 넣기 전에 정규화하는
$\mathbf{x} + \mathrm{Sublayer}(\mathrm{LayerNorm}(\mathbf{x}))$ 를 Pre-LN 이라고 합니다.

학습 초기에 learning rate 를 0 에 가깝게 시작해 처음 몇천 step 동안 서서히 키우는 방법을 warm-up 이라고 하고, 원래 논문도 처음 4,000 step 동안 warm-up 을 했습니다.
2020 년 Xiong 등은 Post-LN 에서는 학습 초기에 출력 쪽 층의 gradient 가 커서 처음부터 큰 learning rate 를 쓰면 학습이 불안정해지므로 warm-up 이 필요하고,
Pre-LN 은 warm-up 없이도 비슷한 성능에 이른다고 보고했습니다. GPT-2 는 Pre-LN 을 쓰는 반면, LeRobot 의 ACT 는 기본값(`pre_norm: False`)대로면 Post-LN 입니다.

</details>

**확인 문제.** $[2, 2, 6, 6]$ 에 LayerNorm 을 하면 어떤 값이 나올까요? ($\gamma = 1$, $\beta = 0$) 입력이 $[2, 0]$ 이고 sub-layer 출력이 $[-1, 3]$ 이면
residual connection 을 거친 값은 무엇일까요?

<details><summary>답 보기</summary>

1. 평균은 $(2 + 2 + 6 + 6) \div 4 = 4$ 이고 평균을 뺀 값은 $[-2, -2, 2, 2]$ 입니다
2. 표준편차는 $\sqrt{(4 + 4 + 4 + 4) \div 4} = 2$ 라서 LayerNorm 결과는 $[-1, -1, 1, 1]$ 입니다
3. residual connection 은 입력과 sub-layer 출력을 칸마다 더해 $[2 + (-1), 0 + 3] = [1, 3]$ 입니다

</details>

residual connection 은 입력을 출력에 더해 깊게 쌓아도 앞의 정보와 gradient 가 살아 있게 하고, LayerNorm 은 vector 하나의 크기를 층마다
다시 맞춥니다.

## Transformer block

attention 과 FFN 을 residual connection·LayerNorm 으로 묶은 것이 Transformer block 이고, 입출력 모양이 같아 거듭 쌓습니다.

attention 의 출력은 value 들의 가중 평균이라, 모은 정보를 섞기만 하고 가공하지는 않습니다. "집어" 가 "컵" 의 value 를 받아 온 것까지가 attention 이고, 그 섞인 vector 에서 새 값을 만드는 계산은 따로 필요합니다.

그래서 attention 뒤에 **FFN**(feed-forward network)을 둡니다.

FFN 은 [PyTorch 와 MLP](../pytorch-mlp/README.md) 에서 본 작은 MLP 로, token 마다 따로 계산합니다. 계산은 vector 를 행렬 $W_1$ 로 더 긴 vector 로 늘리고, 음수를 0 으로 바꾸는 ReLU 를 지난 뒤, 행렬
$W_2$ 로 원래 길이로 되돌립니다.

늘린 칸 하나하나는 입력 칸들의 서로 다른 조합이고, ReLU 가 그 가운데 양수인 것만 남깁니다. 아래 그림의 셋째 칸은 $x_1 - x_2$ 라서 첫째 칸이 둘째 칸보다 클 때만 값이 남고 아니면 0 이 됩니다. 이렇게 켜졌다 꺼지는 칸은 단순한 가중 평균으로 만들기 어려워서, 모은 정보를 가공하는 일을 FFN 이 맡습니다. 행렬은 모든 token 이 같은 것을 씁니다.

![FFN 이 x = [1, 2] 를 W_1 로 [1, 2, −1, 1] 로 늘리고, ReLU 로 [1, 2, 0, 1] 로 바꾸고, W_2 로 [1, 3] 으로 되돌리는 흐름](figures/ffn.svg)

위 그림에서 보듯 FFN 계산에는 다른 token 의 vector 가 들어오지 않습니다. ACT 는 512 차원을 3,200 차원까지 늘렸다가 되돌립니다.

지금까지 본 계산을 아래 순서로 이은 묶음이 **Transformer block** 입니다.

1. multi-head self-attention → residual connection → LayerNorm
2. FFN → residual connection → LayerNorm

![encoder layer 의 구조. self-attention 과 FFN 마다 입력을 옆으로 돌려 더하는 residual connection 과 LayerNorm 이 붙는다](figures/encoder-layer.svg)

위 그림에서 옆으로 돌아가는 화살표는 residual connection 을 나타내고, ⊕ 표시는 입력과 출력을 더하는 곳입니다. block 의 입력과 출력은 token 수도 같고 vector 의
차원도 같아서 같은 block 을 여러 번 쌓을 수 있습니다. ACT 는 encoder 에 block 4 개를 쌓습니다.

<details><summary><b>심화: FFN 의 손계산과 block 하나의 parameter 수</b></summary>

손으로 정한 행렬로 $\mathbf{x} = [1, 2]$ 를 4차원으로 늘렸다가 되돌리는 예입니다. 더하는 bias 는 0 으로 둡니다.

$$
W_1 = \begin{bmatrix} 1 & 0 \\ 0 & 1 \\ 1 & -1 \\ -1 & 1 \end{bmatrix}, \qquad
W_2 = \begin{bmatrix} 1 & 0 & 1 & 0 \\ 0 & 1 & 0 & 1 \end{bmatrix}
$$

| 단계 | 계산 | 결과 |
| --- | --- | --- |
| $W_1\mathbf{x}$ | $1$, $2$, $1 - 2$, $-1 + 2$ | $[1, 2, -1, 1]$ |
| ReLU | 음수 $-1$ 만 0 으로 | $[1, 2, 0, 1]$ |
| $W_2$ 곱하기 | $1 + 0$, $2 + 1$ | $[1, 3]$ |

ReLU 가 없으면 $W_2(W_1\mathbf{x})$ 는 행렬 하나 $W_2 W_1$ 을 곱한 것과 같아서 둘로 나눈 의미가 없습니다.

block 하나의 parameter 수는 행렬의 칸 수에 bias 개수를 더해 직접 셀 수 있고, 아래는 bias 를 두는 구현의 값입니다. $d_\text{model} = 512$ 일 때 $W_Q, W_K, W_V, W_O$ 는 각각
숫자가 $512 \times 512$ 개이고 bias 가 512 개입니다. 원래 논문은 FFN 을 512 의 4 배인 2,048 차원으로 늘렸고 encoder 와 decoder 에 각각 block
6 개를 쌓았습니다.

| 구성 요소 | 원래 논문의 차원 ($d_\text{ff} = 2048$) | ACT ($d_\text{ff} = 3200$) |
| --- | --- | --- |
| attention ($4 \times (512 \times 512 + 512)$) | 1,050,624 | 1,050,624 |
| FFN ($512 \times d_\text{ff} + d_\text{ff} + d_\text{ff} \times 512 + 512$) | 2,099,712 | 3,280,512 |
| LayerNorm 두 개 ($2 \times 2 \times 512$) | 2,048 | 2,048 |
| 합 | 3,152,384 | 4,333,184 |

block 하나의 parameter 가운데 FFN 이 원래 논문에서는 약 3 분의 2 를 차지하고, ACT 에서는 약 4 분의 3 을 차지합니다. head 수는 이 표에 들어가지
않는데, head 를 몇 개로 나누든 $W_Q$ 전체의 크기는 $512 \times 512$ 로 같기 때문입니다. GPT-2 의 가장 작은 모델은 768 차원 block 12 개를
쌓습니다.

</details>

**확인 문제.** block 의 입력이 token 1,202 개 × 512 차원이면 출력은 몇 개 × 몇 차원일까요? FFN 이 "집어" 를 계산할 때 "컵" 의 vector 를 쓸까요?

<details><summary>답 보기</summary>

1. block 은 token 수와 차원을 바꾸지 않으므로 출력도 1,202 개 × 512 차원입니다. 그래서 같은 block 을 거듭 쌓을 수 있습니다
2. 쓰지 않습니다. token 사이의 정보 이동은 attention 이 맡고, FFN 은 token 하나의 vector 만 가공합니다

</details>

Transformer block 은 token 사이에서 정보를 옮기는 attention 과 token 안에서 가공하는 FFN 을 residual connection 과 LayerNorm 으로 묶은
것이고, 입출력 모양이 같아 거듭 쌓습니다.

## ACT 의 encoder 와 decoder

ACT 는 encoder 가 token 1,202 개를 읽고 decoder 가 질문 100 개로 그 결과를 읽어, 앞으로 100 step 의 action 을 한 번에 출력합니다.

step 은 로봇이 관측을 읽고 명령을 한 번 내리는 한 순간이고, action 은 그 순간 관절에 내리는 목표값입니다. ACT 의 로봇은 관절이 14 개라서 action 하나는 숫자 14 개이고, 100 step 분의 action 을 묶은 $100 \times 14$ 숫자표를 action chunk 라고 합니다.

ACT 가 읽는 token 1,202 개는 사진 구역 1,200 개, 관절 token 1 개, $z$ token 1 개입니다. 카메라 4 대가 각각 구역 300 개를 만들어 $4 \times 300 = 1{,}200$ 개이고, 관절 각도 14 개는 한 시각에 함께 읽은 한 묶음이라 token 하나가 됩니다.

$z$ 는 학습할 때 시연의 정답 action 을 보고 CVAE(시연마다 다른 움직임의 차이를 숫자 몇 개에 담는 학습 방법)가 만드는 숫자 32 개로, 같은 작업이라도 빠르게 하는지 높게 드는지 같은 차이를 담습니다. 로봇을 실행할 때는 CVAE 를 쓰지 않고 $z$ 를 0 으로 둡니다.

block 은 token 수를 바꾸지 않으므로, token 1,202 개를 넣으면 서로의 정보가 섞인 vector 1,202 개가 나옵니다. 그런데 ACT 가 만들어야 하는 것은 앞으로 100 step 의 관절 목표값, 즉 vector 100 개입니다.

그래서 모델을 둘로 나눕니다. 입력 token 1,202 개를 읽어 정보가 섞인 vector 1,202 개를 만드는 쪽이 **encoder** 이고, 따로 둔 token 100 개로 encoder 의 vector 들을 참고해 출력 100 개를 만드는 쪽이
**decoder** 입니다.

decoder 에 넣는 token 100 개는 사진이나 관절에서 만든 것이 아니라 모델 안에 저장해 둔 vector 100 개입니다. 값은 처음에는 무작위이고 학습으로 정해지며, 학습이 끝난 뒤에는 입력과 상관없이 늘 같은 값입니다(논문은 fixed position embedding 이라 적었고, 공개 코드에서는 학습되는 embedding 표입니다).

$i$ 번째 vector 는 "$i$ 번째 step 의 action 은 무엇입니까" 라고 묻는 질문 역할을 하고, 답은 encoder 가 읽은 사진과 관절에서 옵니다.

decoder 의 token 100 개는 encoder 쪽 정보를 가져와야 하므로, decoder 의 block 에는 self-attention 과 FFN 사이에 attention 이 하나 더 있습니다. 이 attention 을 **cross-attention** 이라고 합니다.

cross-attention 의 계산 방법은 self-attention 과 똑같지만 query 는 decoder 의 token 100 개에서 만들고 key 와 value 는 encoder 의 출력 1,202 개에서 만듭니다. decoder 의 token 마다 encoder 의 vector 1,202 개와 점수를 매겨 비율대로 가져옵니다.

질문 vector 는 늘 같아도 사진이 바뀌면 encoder 출력의 key 가 바뀌어 점수가 달라지고 가져오는 구역이 달라지므로, 사진에 맞는 action 이 나옵니다. 질문 100 개를 한꺼번에 넣으므로 100 step 이 동시에 나오고, 논문 본문에 따르면 추론 시간은 RTX 2080 Ti 한 장에서 약 0.01 초입니다.

![ACT 의 Transformer. token 1,202 개가 encoder 4 층을 지나고, decoder 는 query 100 개로 encoder 출력을 읽은 뒤 linear layer 로 100 × 14 관절 목표값을 만든다](figures/act-transformer.svg)

| 부분 | 입력 | 하는 일 | 출력 |
| --- | --- | --- | --- |
| encoder (block 4 개) | 카메라 4 대 × 구역 300 개 = 사진 구역 1,200 개, 관절 token 1 개, $z$ token 1 개 (합 1,202 개) | self-attention 으로 카메라 시점, 관절 각도, $z$ 의 정보를 합칩니다 | 512 차원 vector 1,202 개 |
| decoder | step 마다 하나인 저장된 query vector 100 개 | cross-attention 으로 encoder 출력을 key·value 로 읽습니다 | 512 차원 vector 100 개 |
| 출력 head | vector 100 개 | 숫자 512 개를 관절 목표값 14 개로 바꿉니다(공개 코드에서는 linear layer 하나) | $100 \times 14$ action chunk |

사진 구역은 사진 전용 network 인 ResNet(사진의 작은 영역마다 특징을 숫자 512 개로 뽑는 network)이 480 × 640 사진의 가로세로를 32 분의 1 로 줄인 $15 \times 20 = 300$ 개이고, 구역마다 ResNet 이 만든
숫자 512 개를 linear layer 로 한 번 더 바꿔 token 으로 씁니다. 관절 각도 14 개와 $z$ 32 개도 각각 linear layer 를 거쳐 512 차원 token 하나가 됩니다.

attention 계산에는 vector 의 출처가 들어가지 않으므로 사진 token 이든 관절 token 이든 $z$ token 이든 계산은 같습니다.

attention 은 모든 token 쌍의 점수를 매기므로 점수 표의 칸 수가 token 수의 제곱입니다.

공개 코드의 시뮬레이션 설정처럼 카메라가 1 대면 token 이 302 개라 점수 표가 $302 \times 302 = 91{,}204$ 칸이고, 카메라가 4 대인 실제 ALOHA 에서는 $1{,}202 \times 1{,}202 = 1{,}444{,}804$ 칸입니다. token
수가 약 4 배이므로 칸 수는 $4 \times 4 = 16$ 배입니다.

카메라를 늘리거나 해상도를 높이면 token 수가 늘어난 비율의 제곱만큼 attention 계산이 늘어납니다.

<details><summary><b>심화: ACT 의 층 수와 decoder 의 첫째 층</b></summary>

ACT 논문의 표 III 에 따르면 encoder 는 4 층이고 decoder 는 7 층이며, token vector 의 차원은 512 이고 head 는 8 개이며 FFN 은 3,200 차원입니다.
논문 본문(IV-C 절)에 따르면 저자들은 parameter 가 약 8,000 만 개인 이 모델을 RTX 2080 Ti 한 장으로 5 시간쯤 학습했습니다.

공개 코드에서는 decoder 7 층을 모두 계산한 뒤 마지막 층이 아니라 첫째 층의 출력을 action 에 씁니다. 그래서 2 ~ 7 층의 결과는 action 에 쓰이지
않고 gradient 도 닿지 않아 학습으로 고쳐지지 않습니다. LeRobot 은 이 동작에 맞춰 decoder 층 1 개를 기본값으로 둡니다. 원인이 된 코드는
[ACT](../act/README.md) 에서 다룹니다.

원래 Transformer 의 decoder 는 번역문을 한 token 씩 만들고, 만든 token 을 다시 입력으로 넣어 다음 token 을 만듭니다. 학습할 때는 정답 번역문 전체가 입력으로 들어오므로, 앞쪽 token 이 뒤쪽 정답을 미리 보지 못하게 attention 점수를 가리는 causal mask 가 필요합니다.
ACT 의 decoder 는 query 100 개를 한꺼번에 넣어 100 step 을 동시에 만들어서 앞의 출력을 다시 넣을 일이 없고, 저자가 공개한 코드도 causal mask 를 쓰지 않습니다. causal mask 는 [GPT-2](../gpt/README.md) 에서 다룹니다.

</details>

**확인 문제.** 카메라 2 대에서 480 × 640 사진을 쓰는 ACT 의 encoder token 은 몇 개이고, 점수 표는 몇 칸일까요? action chunk 를 50 step 으로
줄이면 decoder 의 query 는 몇 개가 될까요?

<details><summary>답 보기</summary>

1. 카메라마다 구역이 $15 \times 20 = 300$ 개라서 사진 token 은 $2 \times 300 = 600$ 개이고, 관절 token 1 개와 $z$ token 1 개를 더해
   602 개입니다
2. 점수 표는 $602 \times 602 = 362{,}404$ 칸입니다
3. query 는 step 마다 하나라서 50 개입니다

</details>

ACT 는 encoder 가 사진·관절 token 1,202 개를 읽고, decoder 가 step 마다 하나인 query 100 개로 encoder 출력을 cross-attention 으로 읽어
100 step 의 관절 목표값을 한 번에 출력합니다.

## 핵심 질문

답을 열기 전에 자기 말로 먼저 말해 봅니다.

Transformer 전의 RNN 은 긴 입력에서 왜 막혔고, attention 은 무엇이 다른가요?

<details><summary>답 보기</summary>

RNN 은 입력을 한 줄로 세워 차례로 읽으며 크기가 정해진 기억 하나를 고쳐 씁니다. 그래서 길면 앞을 잊고, token 수만큼 차례로 기다려야 합니다.
attention 은 모든 token 이 서로의 정보를 한 번에 주고받고, 관련 있는 token 의 정보를 많이 가져와 자기 vector 를 고칩니다.

</details>

attention 은 어떤 세 단계로 다른 token 의 정보를 가져올까요?

<details><summary>답 보기</summary>

점수(query 와 key 의 dot product) → 비율(softmax) → 섞기(value 의 가중 평균)입니다.

</details>

query·key·value 로 역할을 나누면 무엇이 달라질까요?

<details><summary>답 보기</summary>

embedding 하나로 점수를 매기면 자기 점수가 같은 수를 두 번 곱한 합이라 "집어" 는 자기 자신에게 70.5% 를 줍니다. 찾는 기준(query)·보여 주는
표지(key)·넘겨주는 내용(value)을 다른 행렬로 만들면 어느 token 을 볼지 행렬이 정할 수 있고, 예시에서는 "컵" 에서 84.4% 를 가져옵니다.

</details>

attention 만 쌓으면 어떤 문제가 생기고, positional encoding·multi-head·residual connection·LayerNorm·FFN 은 각각 무엇을 막을까요?

<details><summary>답 보기</summary>

- 순서를 모른다 → positional encoding 이 위치마다 정한 sin·cos vector 를 더합니다
- 관계를 하나만 본다 → multi-head 가 head 마다 다른 행렬로 vector 를 작게 바꿔 따로 attention 을 하고, 관계를 head 별로 봅니다
- 깊어지면 앞의 정보가 사라지고 gradient 가 줄어든다 → residual connection 이 입력을 출력에 더합니다
- 층을 지날수록 vector 의 크기가 들쭉날쭉해진다 → LayerNorm 이 token 마다 평균 0, 크기 1 로 맞춥니다
- attention 은 value 들 사이의 값만 만든다 → FFN 이 token 마다 새 vector 를 만듭니다

이 부품으로 묶은 block 은 입출력 모양이 같아 거듭 쌓습니다.

</details>

ACT 는 사진과 관절 각도를 어떻게 100 step 의 action 으로 바꿀까요?

<details><summary>답 보기</summary>

encoder block 4 개가 사진 구역 1,200 개 + 관절 token 1 개 + $z$ token 1 개(시연마다 다른 움직임의 차이를 담은 숫자로, 실행할 때는 0) = token 1,202 개를 읽고, decoder 가 저장해 둔 질문 vector 100 개("$i$ 번째 step 의 action 은 무엇인가")로 encoder 출력을 cross-attention 으로 읽어 100 step 의 관절 목표값을 한 번에 출력합니다.

</details>

decoder 만 쌓은 Transformer 를 다음 token 맞히기로 학습시키고 글을 생성하는 방법과 그때 필요한 causal mask 는 [GPT-2](../gpt/README.md)
에서 다루고, 사진을 구역으로 잘라 token 으로 만들어 encoder 에 넣는 방법은 [ViT](../vit/README.md) 에서 다룹니다.

로봇 쪽에서는 [RT-1](../rt1/README.md) 이 action 의 숫자마다 값의 범위를 256 구간으로 나눠 구간 번호를 token 으로 바꾼 뒤 Transformer 로 고르고, [ACT](../act/README.md) 는 action chunk(여러 step 의 action 묶음)와
CVAE(시연마다 다른 움직임의 차이를 $z$ 에 담는 학습 방법)를 Transformer encoder-decoder 에 붙입니다. 두 모델 모두 이 강의의 구조를 그대로 씁니다.

## 참고 자료

- Ashish Vaswani 등, [Attention Is All You Need](https://arxiv.org/abs/1706.03762) — Transformer 를 제안한 논문. 그림 1 의 전체 구조, 3.2 절의 scaled dot-product attention 과 multi-head(√d_k 의 이유는 각주 4), 3.5 절의 positional encoding, 표 3 의 head 수 비교
- Tony Z. Zhao 등, [Learning Fine-Grained Bimanual Manipulation with Low-Cost Hardware](https://arxiv.org/abs/2304.13705) — ACT 논문.
  4 절의 encoder·decoder 설명과 표 III 의 층 수, [ACT 의 encoder 와 decoder](#act-의-encoder-와-decoder) 절의 근거
- LeRobot, [ACT 설정 파일](https://github.com/huggingface/lerobot/blob/main/src/lerobot/policies/act/configuration_act.py) — 차원·head·층
  수·`pre_norm` 의 기본값과 decoder 층 수에 붙은 주석
- Dzmitry Bahdanau 등, [Neural Machine Translation by Jointly Learning to Align and Translate](https://arxiv.org/abs/1409.0473) — 번역
  모델에 attention 을 처음 넣은 논문. 3 절의 weight 계산과 그림 3 의 단어 대응
- Jimmy Lei Ba 등, [Layer Normalization](https://arxiv.org/abs/1607.06450) — LayerNorm 을 제안한 논문. 3 절의 식
- Ruibin Xiong 등, [On Layer Normalization in the Transformer Architecture](https://arxiv.org/abs/2002.04745) — Post-LN 과 Pre-LN 을
  비교하고 Pre-LN 이 warm-up 없이 학습되는 이유를 다룬 논문
- 3Blue1Brown, [Attention in transformers, step-by-step](https://www.youtube.com/watch?v=eMlx5fFNoYc) — 같은 단어가 문맥마다 다른
  vector 로 고쳐지는 모습을 그림으로 보이는 영상. attention 이 해야 할 일을 계산보다 먼저 보이는 구성
- Jay Alammar, [The Illustrated Transformer](https://jalammar.github.io/illustrated-transformer/) — query·key·value 와 multi-head 를
  그림으로 한 단계씩 따라가는 글
- Andrej Karpathy, [Let's build GPT: from scratch, in code, spelled out.](https://www.youtube.com/watch?v=kCc8FmEb1nY) — 과거 평균에서
  self-attention 까지 단순한 버전부터 쌓아 가며 multi-head·residual·LayerNorm 을 만드는 영상
- [paper2video 논문 해설 영상](https://www.youtube.com/watch?v=3ssRTdtPejs) — 이 강의의 논문을 영상으로 푼 해설
