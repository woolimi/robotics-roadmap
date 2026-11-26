---
id: gpt
title: GPT-2
branch: language
requires: [transformer]
hours: 2
summary: 다음 token 을 맞히도록 학습하는 decoder-only Transformer 로, 정답이 들어 있는 text, cross-entropy, sampling, 크기와 scaling, 같은 생성 방식으로 행동 token 을 만드는 VLA 를 다룹니다.
papers:
  - title: "Using the Output Embedding to Improve Language Models"
    authors: Ofir Press, Lior Wolf
    year: 2016
    url: https://arxiv.org/abs/1608.05859
  - title: "Improving Language Understanding by Generative Pre-Training"
    authors: Alec Radford, Karthik Narasimhan, Tim Salimans, Ilya Sutskever
    year: 2018
    url: https://cdn.openai.com/research-covers/language-unsupervised/language_understanding_paper.pdf
  - title: "Language Models are Unsupervised Multitask Learners"
    authors: Alec Radford, Jeffrey Wu, Rewon Child, David Luan, Dario Amodei, Ilya Sutskever
    year: 2019
    url: https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf
  - title: "Scaling Laws for Neural Language Models"
    authors: Jared Kaplan, Sam McCandlish, Tom Henighan, Tom B. Brown, Benjamin Chess, Rewon Child, Scott Gray, Alec Radford, Jeffrey Wu, Dario Amodei
    year: 2020
    url: https://arxiv.org/abs/2001.08361
---

# GPT-2

```animation
gpt-intro
```

OpenVLA 는 카메라 영상과 지시문을 보고 로봇 팔의 움직임을 만드는 모델입니다. 논문의 구조 그림을 보면 한가운데에 Llama 2 7B 라는 language
model 이 있고, 이 language model 은 인터넷의 글을 읽으며 바로 다음에 올 조각 하나를 맞히는 연습만 했습니다. 다음 조각 하나를 맞힐 줄 아는
모델이 어떻게 긴 글을 쓰고 로봇의 움직임까지 만들게 될까요?

2019 년 OpenAI 가 발표한 GPT-2 는 Transformer 의 decoder 만 쌓은 모델로, 웹 문서 약 800 만 개(40 GB)에서 다음 token 맞히기만 배웠습니다.
글을 쓸 때는 맞힌 token 을 입력 끝에 붙여 다시 맞히기를 되풀이하는데, OpenVLA 도 같은 방식으로 로봇 행동 하나를 token 7 개로 하나씩
생성합니다. 이제 "빨간 컵 집어" 라는 지시문을 예로, 확률표를 만드는 일부터 글과 행동을 쓰는 일까지 함께 따라가 봅시다.

## 다음 token 의 확률표

[BPE Tokenizer](../tokenizer/README.md) 에서 본 tokenizer 는 text 를 token 이라는 조각으로 자르고, token 마다 vocabulary(쓸 수 있는 token 을
모두 모아 번호를 붙인 목록) 안의 번호를 붙입니다. 이 강의에서는 계산을 쉽게 하려고 단어 하나를 token 하나로 자릅니다.

로봇에게 내린 지시문 10 개가 모두 "빨간 컵" 으로 시작하고, 그 뒤에 온 token 을 세어 보니 아래와 같았다고 합시다.

| "빨간 컵" 다음 token | 나온 횟수 | 비율 |
| --- | --- | --- |
| 집어 | 6 | $6 \div 10 = 0.6$ |
| 놓아 | 2 | $2 \div 10 = 0.2$ |
| 밀어 | 1 | $1 \div 10 = 0.1$ |
| 던져 | 1 | $1 \div 10 = 0.1$ |

비율이 모두 0 과 1 사이이고 더하면 1 이라서 확률로 쓸 수 있습니다. "집어" 의 비율은 $p(\text{집어} \mid \text{빨간 컵}) = 0.6$ 으로 적고 "앞에
'빨간 컵' 이 주어졌을 때 다음 token 이 '집어' 일 확률은 0.6" 이라고 읽는데, 세로 막대 $\mid$ 가 " ~ 가 주어졌을 때" 를 뜻합니다. 앞에 나온
token 들을 보고 vocabulary 의 token 마다 다음에 올 확률을 매기는 모델을 **language model** 이라고 합니다. GPT-2 나 LLM(large language model,
아주 많은 text 로 학습한 큰 language model)이 계산하는 것도 이런 확률표 한 장입니다.

앞부분마다 횟수를 세어 두는 방법은 실제 글에 쓸 수 없습니다. GPT-2 의 vocabulary 에는 token 이 50,257 개 있어서 token 두 개짜리 앞부분만 해도
$50{,}257 \times 50{,}257 \approx 25$ 억 가지이고, 실제 글의 앞부분은 수백 token 이라 같은 앞부분이 데이터에 두 번 나오는 일이 드뭅니다.
그래서 확률표는 세어서 저장하지 않고 neural network 로 그때그때 계산합니다. network 는 앞부분을 읽고 vocabulary 의 token 마다 점수 하나를
계산하는데, 이 점수를 **logit** 이라고 합니다. logit 은 음수도 되고 1 보다 커도 되는 숫자라서 확률로 바로 쓸 수 없습니다.

logit 을 확률로 바꾸는 계산이 softmax 입니다. softmax 는 점수 $z$ 마다 $e^{z}$ 를 구하고($e \approx 2.718$ 이라 점수가 1 커질 때마다 약 2.7 배가 되어
큰 점수는 더 크게 벌어집니다), 그 합으로 나눠 모두 0 보다 크고 합이 1 인 확률로 만듭니다.

아래 logit 은 설명을 위해 정한 값이고, 나머지 token 은 빼고 네 후보만으로 계산합니다. 이 logit 네 개는 뒤의 학습과 생성 절에서도 씁니다.
표의 확률은 소수 셋째 자리까지 반올림해서 적었으므로 더하면 0.999 로 보이지만, 반올림하기 전의 합은 1 입니다.

| 후보 token | logit $z$ | $e^{z}$ | $e^{z} \div 12.124$ |
| --- | --- | --- | --- |
| 집어 | 2.0 | 7.389 | 0.609 |
| 놓아 | 1.0 | 2.718 | 0.224 |
| 밀어 | 0.5 | 1.649 | 0.136 |
| 던져 | $-1.0$ | 0.368 | 0.030 |
| 합 | | 12.124 | 1 |

![빨간 컵 다음에 올 token 의 확률표 예. 예로 든 지시문 10 개에서 센 집어 0.6, 놓아 0.2, 밀어 0.1, 던져 0.1 을 막대로 그렸고, 옆에 설명을 위해 정한 logit 으로 계산한 확률 0.609, 0.224, 0.136, 0.030 을 나란히 놓았다](figures/next-token-probs.svg)

세어 둔 표와 달리 network 는 처음 보는 앞부분에도 확률표를 계산합니다.

**확인 문제.** 지시문 20 개가 모두 "파란 공" 으로 시작하고 그 뒤에 "굴려" 가 12 번, "집어" 가 8 번 왔습니다. $p(\text{굴려} \mid \text{파란 공})$ 은 얼마일까요?

<details><summary>답 보기</summary>

$12 \div 20 = 0.6$ 입니다. "집어" 는 $8 \div 20 = 0.4$ 이고 둘을 더하면 1 입니다.

</details>

## 정답이 들어 있는 text

분류 모델을 학습시키려면 사진마다 사람이 "이것은 7" 같은 정답(label)을 달아야 하지만, 다음 token 맞히기는 정답이 text 안에 이미 들어 있습니다.
지시문 "빨간 컵 집어" 의 앞에는 글의 시작 표시 `<bos>` 를 붙이고 뒤에는 끝 표시 `<eos>` 를 붙여 token 5 개짜리 줄 "`<bos>` 빨간 컵 집어 `<eos>`" 를
만듭니다. 이 줄의 앞 4 개를 입력으로 쓰고 뒤 4 개를 정답으로 쓰면, 정답 줄은 입력 줄을 왼쪽으로 한 칸 민 것이 됩니다. GPT-2 는 두 자리 모두에
special token `<|endoftext|>` 하나를 쓰지만, 이 강의에서는 구분하기 쉽게 둘을 따로 적습니다.

| 위치 | 1 | 2 | 3 | 4 |
| --- | --- | --- | --- | --- |
| 입력 $x$ | `<bos>` | 빨간 | 컵 | 집어 |
| 정답 $y$ | 빨간 | 컵 | 집어 | `<eos>` |

위치 3 은 입력의 처음부터 자기 자리까지인 "`<bos>` 빨간 컵" 을 보고 "집어" 를 맞혀야 하고, 위치 1 은 `<bos>` 만 보고 "빨간" 을 맞혀야 합니다.
text 에서 길이가 $T + 1$ 인 조각을 잘라 내면 입력과 정답이 $T$ 개씩 생겨 문제도 $T$ 개 나옵니다.

![빨간 컵 집어 에서 만든 학습 문제. 입력 bos 빨간 컵 집어 를 왼쪽으로 한 칸 밀면 정답 빨간 컵 집어 eos 가 되고, 위치 3 은 bos 빨간 컵 만 보고 집어 를 맞힌다](figures/next-token.svg)

사람이 정답을 달지 않고 데이터 안에서 정답을 만들어 학습하는 방식을 **self-supervised learning** 이라고 하는데, 이 방식이면 인터넷의 어떤
글이든 학습 데이터로 쓸 수 있습니다. 2018 년의 GPT(GPT-1)는 출판되지 않은 책 7,000 권 남짓을 모은 BooksCorpus 로 학습했고, GPT-2 는 Reddit
에서 사람들이 추천한 링크를 따라가 모은 웹 문서 800 만 개 남짓, 40 GB 의 text(WebText)로 학습했습니다.

**확인 문제.** "`<bos>` 공 을 집어 `<eos>`" 는 token 5 개입니다. 문제는 몇 개 나오고, 마지막 문제의 입력과 정답은 무엇일까요?

<details><summary>답 보기</summary>

1. 길이 5 인 조각이라 $T + 1 = 5$, $T = 4$ 이고 문제는 4 개입니다
2. 입력 줄은 "`<bos>` 공 을 집어" 이고, 정답 줄은 한 칸 민 "공 을 집어 `<eos>`" 입니다
3. 마지막 문제는 "`<bos>` 공 을 집어" 를 보고 `<eos>` 를 맞히는 것입니다

</details>

## decoder-only 구조

[Transformer](../transformer/README.md) 의 번역 모델은 입력 문장을 한꺼번에 읽는 encoder 와 출력 문장을 한 token 씩 쓰는 decoder 로 되어
있었습니다. 두 쪽은 모두 Transformer block 을 쌓은 것이고, block 은 attention 과 FFN(feed-forward network)을 residual connection·LayerNorm 으로
묶은 한 단위입니다. decoder 의 block 에는 지금까지 쓴 token 끼리 참고하는 self-attention, encoder 의 출력을 들여다보는 cross-attention, token 마다
vector 를 가공하는 FFN 이 있었습니다.

language model 은 번역할 원문 같은 별도의 입력 없이 지금까지 쓴 text 만 보고 다음 token 을 정하므로 encoder 도, encoder 를 들여다보는 cross-attention
도 필요 없습니다. self-attention 과 FFN 만 남은 block 을 쌓은 구조를 **decoder-only Transformer** 라고 합니다. 이 구조의 self-attention 에는 뒤쪽 token 을
가리는 장치가 붙는데, 이를 masked self-attention 이라고 하며 causal mask 절에서 설명합니다.

2018 년 Radford 등은 이 구조에 많은 text 로 다음 token 맞히기를 학습시킨 모델을 GPT(Generative Pre-trained Transformer)라고 불렀습니다.
generative 는 글을 만들어 낸다는 뜻이고, pre-trained 는 특정한 일에 쓰기 전에 많은 데이터로 먼저 학습해 두었다는 뜻입니다. GPT-1 은 block 12 개를
쌓고 token 하나를 숫자 768 개로 나타내는 모델이었고, 2019 년의 GPT-2 는 구조를 조금 고치고 모델과 데이터를 키웠습니다.

| 항목 | 원래 Transformer (2017) | GPT-2 |
| --- | --- | --- |
| 구성 | encoder + decoder | decoder 만, cross-attention 없음 |
| 위치 정보 | sin·cos 식으로 계산한 위치 vector | 위치마다 한 행씩 두고 학습하는 표 |
| FFN 의 activation | ReLU (음수를 0 으로) | GELU (0 근처를 매끄럽게 휜 ReLU) |
| LayerNorm 위치 | attention·FFN 의 계산 뒤에 정규화 (Post-LN) | attention·FFN 의 계산 앞에 정규화 (Pre-LN), 마지막 block 뒤에 하나 더 |
| 출력 층 | 따로 둔 행렬 | 입력에서 쓴 token embedding 표를 출력에도 사용 |

위치 표를 학습하고 GELU 를 쓰는 것은 GPT-1 에서 바뀌었고, LayerNorm 을 attention·FFN 앞으로 옮기고 마지막에 하나 더 둔 것은 GPT-2 에서 바뀌었습니다. LayerNorm 을 앞에 두는 이유는 아래 심화에서 다룹니다.

![decoder-only GPT 의 구조. token id 를 token embedding 과 position embedding 으로 바꿔 더하고, LayerNorm → masked self-attention → 더하기, LayerNorm → FFN(GELU) → 더하기 로 된 block 을 12 번 거친 뒤, 마지막 LayerNorm 과 token embedding 표와의 dot product 로 logits 를 내고 softmax 로 확률표를 만든다](figures/gpt-architecture.svg)

위 그림은 GPT-2 의 가장 작은 모델에서 계산이 아래에서 위로 흐르는 모습입니다. token id 로 token embedding 표(50,257 행 × 768 열)에서 행
하나를 가져와 token 하나를 768 개 숫자의 vector 로 바꾸고, 위치마다 한 행씩 둔 position embedding 표(1,024 행 × 768 열)의 행을 더합니다. 같은
"빨간" 이라도 위치 2 에 오면 위치 2 의 행을 더하고 위치 3 에 오면 위치 3 의 행을 더하므로, 모델은 token 의 순서를 구분할 수 있습니다.

position embedding 표가 1,024 행이라 1,025 번째 token 에 더할 행이 없으므로, 모델이 한 번에 볼 수 있는 token 의 최대 개수인 **context length** 는
1,024 입니다.

점선 상자의 block 을 12 번 거치면 token 마다 768 개 숫자의 vector 가 나옵니다. 이 vector 를 마지막 LayerNorm 에 통과시킨 뒤 token embedding 표의
50,257 개 행과 각각 dot product 를 계산해 token 마다 logit 을 하나씩 얻습니다. dot product 는 두 vector 의 같은 자리 숫자끼리 곱해 모두 더한 값이라서,
행의 숫자가 vector 의 숫자와 함께 클수록 logit 이 커집니다.

이 logit 50,257 개를 softmax 에 넣으면 앞 절의 확률표가 됩니다. 입력에서 token 을 vector 로 바꾸던 표를 출력에도 다시 사용하는 이 방법을 weight tying 이라고
하며, 숫자 예는 심화에서 봅니다.

<details><summary><b>심화: Pre-LN block 과 GELU</b></summary>

GPT-2 의 block 은 아래 두 줄의 계산입니다. $\mathbf{x}$ 는 token 하나의 vector 이고, $\leftarrow$ 는 오른쪽 값으로 바꾼다는 뜻입니다. $\mathrm{LN}_1$ 과
$\mathrm{LN}_2$ 는 숫자를 따로 학습하는 LayerNorm 두 개이고, $\mathrm{Attn}$ 은 masked self-attention 입니다.

$$
\mathbf{x} \leftarrow \mathbf{x} + \mathrm{Attn}(\mathrm{LN}_1(\mathbf{x})), \qquad
\mathbf{x} \leftarrow \mathbf{x} + \mathrm{FFN}(\mathrm{LN}_2(\mathbf{x}))
$$

예를 들어 $\mathbf{x} = [1, 2]$ 이고 attention 출력이 $[0.5, -0.5]$ 면 첫 줄을 계산한 뒤 $\mathbf{x}$ 는 $[1.5, 1.5]$ 이고, FFN 출력이
$[-0.5, 1]$ 이면 둘째 줄을 계산한 뒤는 $[1, 2.5]$ 입니다. 이렇게 입력에 출력을 더하는 연결이 residual connection 입니다.

LayerNorm 은 attention 과 FFN 에 넣는 값에만 쓰고, 더하는 쪽의 $\mathbf{x}$ 는 그대로 둡니다. 그래서 Pre-LN 에서는 첫 block 의 입력에서 마지막 block 의
출력까지 더하기만으로 이어진 경로가 남습니다. 더하기는 gradient 를 줄이지 않고 그대로 넘기므로 층을 많이 쌓아도 앞 층까지 gradient 가 전해집니다.
다만 마지막 block 을 지난 vector 는 한 번도 정규화되지 않아서 GPT-2 는 맨 뒤에 LayerNorm 을 하나 더 둡니다.

GPT-2 의 저자들은 residual 경로에 값이 쌓이는 것을 고려해, residual 층이 $N$ 개일 때 residual 층의 처음 weight 를 $1/\sqrt{N}$ 배로 줄여 두었다고
적었습니다. 더하는 값 $N$ 개가 서로 무관하다고 어림하면 그 합의 크기는 $\sqrt{N}$ 배로 커지므로, $1/\sqrt{N}$ 을 곱하면 합의 크기가 층 수와 상관없이
비슷해집니다.

FFN 은 vector 를 4 배 길이(768 → 3,072)로 늘리고 activation 을 거친 뒤 원래 길이로 되돌립니다. GPT 가 쓰는 GELU(Gaussian Error Linear Unit)의
식은 아래와 같습니다.

$$
\mathrm{GELU}(x) = x \times \Phi(x)
$$

$\Phi(x)$ 는 평균 0, 표준편차 1 인 Gaussian 분포에서 값이 $x$ 이하일 확률입니다. $x$ 가 클수록 1 에 다가가고 작을수록 0 에 다가가며, $x = 0$
에서는 0.5 입니다. 그래서 큰 양수는 거의 그대로 통과하고, 큰 음수는 0 에 가까워지며, 0 근처의 값은 일부만 통과합니다.

| $x$ | $-2$ | $-1$ | $-0.5$ | $0$ | $0.5$ | $1$ | $2$ |
| --- | --- | --- | --- | --- | --- | --- | --- |
| $\Phi(x)$ | 0.023 | 0.159 | 0.309 | 0.5 | 0.691 | 0.841 | 0.977 |
| $\mathrm{GELU}(x)$ | $-0.046$ | $-0.159$ | $-0.154$ | 0 | 0.346 | 0.841 | 1.954 |
| $\mathrm{ReLU}(x)$ | 0 | 0 | 0 | 0 | 0.5 | 1 | 2 |

![GELU 와 ReLU 의 그래프. ReLU 는 0 에서 꺾이고 GELU 는 매끄럽게 휘며 x = −1 에서 −0.159, x = 1 에서 0.841 을 지난다](figures/gelu.svg)

ReLU 는 $x = 0$ 에서 갑자기 꺾이지만 GELU 는 매끄럽게 이어지고 작은 음수는 조금 음수인 채로 통과시킵니다. 두 곡선은 $x$ 가 2 보다 크거나 $-2$ 보다
작은 곳에서는 거의 겹칩니다. GPT-2 는 $\Phi$ 를 계산하기 쉬운 근삿값 식으로 바꿔 쓰는데, 위 표의 값과 소수 셋째 자리까지 거의 같습니다.

</details>

<details><summary><b>심화: weight tying</b></summary>

마지막 LayerNorm 을 지난 vector 를 $\mathbf{h}$ 라고 합시다. GPT-2 는 $\mathbf{h}$ 에서 logit 을 구할 때 행렬을 따로 두지 않고, token 마다 자기
token embedding 과 $\mathbf{h}$ 의 dot product 를 그 token 의 logit 으로 씁니다. dot product 는 두 vector 의 첫째 숫자끼리, 둘째 숫자끼리 곱해
모두 더한 값입니다. "빨간 컵" 의 마지막 위치에서 $\mathbf{h} = [2, 1]$ 이 나왔고 네 token 의 embedding 이 아래와 같다고 합시다(2차원으로 줄여
설명을 위해 정한 값입니다).

| token | token embedding | dot product 계산 | logit |
| --- | --- | --- | --- |
| 집어 | $[1, 0]$ | $2 \times 1 + 1 \times 0$ | 2.0 |
| 놓아 | $[0, 1]$ | $2 \times 0 + 1 \times 1$ | 1.0 |
| 밀어 | $[0.5, -0.5]$ | $2 \times 0.5 + 1 \times (-0.5)$ | 0.5 |
| 던져 | $[-0.5, 0]$ | $2 \times (-0.5) + 1 \times 0$ | $-1.0$ |

이 logit 이 앞에서 softmax 한 $[2.0, 1.0, 0.5, -1.0]$ 입니다. 입력의 embedding 표와 출력의 행렬을 같은 숫자로 묶어 쓰는 이 방법을 weight tying
이라고 하고, 2016 년 Press 와 Wolf 가 제안했습니다. GPT-2 논문에는 이 말이 없고, OpenAI 의 공개 구현이 입력 표 `wte` 를 출력에 다시 씁니다.

![weight tying 의 계산 예. 마지막 vector h = [2, 1] 을 token embedding 표의 네 행과 dot product 해 logits 2.0, 1.0, 0.5, −1.0 을 얻고, softmax 로 확률 0.609, 0.224, 0.136, 0.030 을 만든다](figures/weight-tying.svg)

dot product 는 두 vector 의 같은 자리 숫자가 함께 클수록 커져서, 출력에서는 embedding 이 $\mathbf{h}$ 와 닮은 token 일수록 높은 logit 이
나옵니다. 입력에서도 뜻이 비슷한 token 일수록 닮은 embedding 을 갖도록 학습되므로, 입력과 출력이 같은 숫자 표를 함께 써도 어긋나지 않습니다.

출력 행렬을 따로 두면 숫자가 $50{,}257 \times 768 = 38{,}597{,}376$ 개 더 필요합니다. 가장 작은 모델의 parameter 는 묶어 쓰면 124,439,808 개이고
따로 두면 163,037,184 개라서 묶어 쓰는 쪽이 약 24% 적습니다.

</details>

**확인 문제.** "컵" 의 token embedding 이 $[0, 1]$ 이고 위치 2 의 position embedding 이 $[0.2, -0.1]$ 입니다. "컵" 이 위치 2 에 오면 첫 block 에
들어가는 vector 는 무엇일까요? position embedding 표가 4 행이면 context length 는 얼마일까요?

<details><summary>답 보기</summary>

1. 두 vector 의 같은 자리 숫자끼리 더합니다: $[0 + 0.2,\ 1 + (-0.1)] = [0.2, 0.9]$
2. 위치 4 까지만 더할 행이 있으므로 context length 는 4 입니다

</details>

## causal mask 와 teacher forcing

"`<bos>` 빨간 컵 집어" 를 넣으면 모델은 위치 4 개에서 동시에 확률표를 계산합니다. 그런데 위치 3 이 맞혀야 할 "집어" 는 위치 4 의 입력으로 이미 들어와
있습니다. self-attention 이 모든 위치를 보게 두면 위치 3 은 정답을 그대로 베낄 수 있으므로, GPT 는 모든 block 의 self-attention 에서 위치마다
자기보다 뒤에 있는 token 을 보지 못하게 막습니다. 이 막음을 **causal mask** 라고 하고, mask 를 붙인 self-attention 을 masked self-attention 이라고 합니다.

causal 은 원인을 뜻하는 cause 에서 온 말로, 앞의 일만 뒤의 일에 영향을 주는 시간 순서를 지킨다는 뜻입니다. causal mask 는 softmax 전에 자기보다 뒤쪽
위치의 점수를 $-\infty$ 로 바꿉니다.

위치 3 의 query 와 네 위치의 key 로 구한 점수가 $[0, 1, 2, 3]$ 이라고 합시다(설명을 위해 정한 값입니다). 이 점수를 softmax 한 값이 attention
weight, 곧 위치 3 이 각 위치를 얼마나 참고할지의 비율입니다. mask 가 없으면 위치 3 은 정답이 들어 있는 위치 4 에 weight 의 64.4% 를 둡니다.

학습 때 이렇게 정답을 베끼면 loss 가 쉽게 내려가지만, 실제로 글을 쓸 때는 다음 token 이 아직 없어서 모델이 제대로 맞히지 못합니다. 그래서 위치 4 의
점수를 $-\infty$ 로 바꾸고, $e^{-\infty} = 0$ 이라 위치 4 의 weight 는 0 이 됩니다. 남은 세 위치의 weight 는 $e^{z}$ 를 합
$e^{0} + e^{1} + e^{2} = 11.107$ 로 나눈 0.090, 0.245, 0.665 입니다.

![bos 빨간 컵 집어 의 4 × 4 causal mask. 행은 query 위치, 열은 key 위치이고 대각선과 그 왼쪽만 열려 있다. 오른쪽은 예로 든 점수 0, 1, 2, 3 에서 위치 3 의 weight 를 mask 없을 때 0.032, 0.087, 0.237, 0.644 와 mask 후 0.090, 0.245, 0.665, 0 으로 비교한 막대](figures/causal-mask.svg)

causal mask 를 쓰면 위치 $t$ 의 출력은 위치 1 부터 $t$ 까지의 입력만으로 정해집니다. 첫 block 에서 위치 3 의 vector 는 위치 1, 2, 3 만 보고
고칩니다. 둘째 block 에서 위치 3 이 참고하는 vector 도 모두 위치 3 까지의 입력으로 만든 것이라, block 을 몇 번 쌓아도 이 성질은 그대로입니다.

그래서 "`<bos>` 빨간 컵 집어" 를 한 번 넣어 계산한 결과는 "`<bos>`", "`<bos>` 빨간", "`<bos>` 빨간 컵", "`<bos>` 빨간 컵 집어" 를 따로 넣어
마지막 위치의 확률표를 얻은 결과와 같습니다. 학습 때는 이렇게 정답 줄을 입력으로 한꺼번에 넣어 위치마다 다음 token 을 맞히게 하고, 이 방식을
**teacher forcing** 이라고 합니다. 모델의 예측이 틀려도 다음 위치의 입력에는 언제나 정답 token 이 들어가는데, 입력을 정답(teacher)으로 고정한다는
뜻의 이름입니다. 반대로 글을 쓸 때는 정답 줄이 없어서 모델이 직접 고른 token 이 다음 입력이 됩니다.

입력에서 출력까지 한 번 계산하는 것을 forward 라고 합니다. GPT-2 는 길이 1,024 인 조각 512 개를 한 묶음(batch)으로 학습했으므로 forward 한 번에 다음
token 맞히기 문제를 $1{,}024 \times 512 = 524{,}288$ 개 풉니다.

**확인 문제.** causal mask 를 쓴 모델에 길이 256 인 입력 하나를 넣으면 forward 한 번에 문제를 몇 개 풀까요? 위치 10 의 확률표는 위치 11 의
token 을 바꾸면 달라질까요?

<details><summary>답 보기</summary>

위치마다 하나씩 256 개를 풉니다. 위치 10 의 확률표는 위치 1 부터 10 까지의 입력에만 따라 정해지므로, 위치 11 이후의 token 을 바꿔도 그대로입니다.

</details>

## cross-entropy loss

학습은 정답 token 의 확률을 높이는 쪽으로 parameter(학습으로 정하는 숫자)를 고치는 일입니다. 위치마다 쓰는 loss 는 정답의 확률 $p$ 에서
$-\log p$ 를 계산한 값입니다. $\log p$ 는 $e$ 를 몇 제곱해야 $p$ 가 되는지를 나타내는 수이고, 마이너스를 붙여서 loss 가 0 이상이 되게 합니다.

| 정답의 확률 $p$ | 1 | 0.5 | 0.1 | 0.01 |
| --- | --- | --- | --- | --- |
| loss $-\log p$ | 0 | 0.693 | 2.303 | 4.605 |

정답에 확률 1 을 주면 loss 는 0 이고, 정답의 확률이 0 에 가까워질수록 loss 는 한없이 커집니다. 정답에 거의 확률을 주지 않은 모델에 큰 loss 를 주는
것입니다. 또 log 는 곱을 합으로 바꿔서, 위치마다 정답을 맞힐 확률의 곱($0.5 \times 0.8 = 0.4$)을 위치마다 loss 의 합($0.693 + 0.223 = 0.916 = -\log 0.4$)으로
다룰 수 있게 합니다.

이 loss 를 **cross-entropy** 라고 합니다. 이름은 정답의 분포와 모델이 계산한 분포가 얼마나 엇갈리는지 재는 양에서 왔고, 정답이 token 하나뿐이면 $-\log p$
가 됩니다.

"`<bos>` 빨간 컵 집어" 에서 모델이 위치마다 정답에 준 확률이 아래와 같다고 합시다. 위치 3 의 0.609 는 앞에서 계산한 확률표의 "집어" 이고,
나머지는 설명을 위해 정한 값입니다.

| 위치 | 보는 입력 | 정답 | 정답의 확률 $p$ | loss $-\log p$ |
| --- | --- | --- | --- | --- |
| 1 | `<bos>` | 빨간 | 0.5 | 0.693 |
| 2 | `<bos>` 빨간 | 컵 | 0.8 | 0.223 |
| 3 | `<bos>` 빨간 컵 | 집어 | 0.609 | 0.496 |
| 4 | `<bos>` 빨간 컵 집어 | `<eos>` | 0.9 | 0.105 |

네 loss 의 합은 $0.693 + 0.223 + 0.496 + 0.105 = 1.517$ 이고, 위치 수 4 로 나눈 평균 $1.517 \div 4 \approx 0.379$ 가 이 조각의 loss 입니다. 식으로는
아래와 같습니다.

$$
\mathcal{L} = -\frac{1}{T}\sum_{t=1}^{T} \log p(y_t \mid x_1, \dots, x_t)
$$

$T$ 는 위치의 개수이고, $x_1, \dots, x_t$ 는 위치 1 부터 $t$ 까지의 입력이며, $y_t$ 는 위치 $t$ 의 정답입니다. $\sum$ 은 $t$ 를 1 부터 $T$ 까지
바꿔 가며 모두 더하라는 기호입니다.

![예로 든 위치 네 개의 정답 확률 0.5, 0.8, 0.609, 0.9 와 각 loss 0.693, 0.223, 0.496, 0.105 를 막대로 그린 그림. 네 loss 의 평균은 0.379 다](figures/position-loss.svg)

학습을 시작할 때의 loss 는 미리 어림할 수 있습니다. 처음 parameter 는 작은 무작위 숫자라 logit 이 거의 비슷하게 나오고, softmax 가 vocabulary 의
$V$ 개 token 에 거의 같은 확률 $1/V$ 를 주므로 첫 loss 는 $-\log(1/V) = \log V$ 근처입니다.

| vocabulary | $V$ | 정답 확률 $1/V$ | 처음 loss $\log V$ |
| --- | --- | --- | --- |
| 이 강의의 예 (`<bos>`, `<eos>`, 빨간, 컵, 집어, 놓아, 밀어, 던져) | 8 | 0.125 | 2.079 |
| Tiny Shakespeare 의 글자 | 65 | 0.0154 | 4.174 |
| GPT-2 의 BPE token | 50,257 | 0.0000199 | 10.825 |

Shakespeare 희곡 약 111 만 글자를 모은 Tiny Shakespeare 에는 서로 다른 글자가 65 개 있어서, 글자 하나를 token 하나로 쓰는 모델은 loss 4.17
근처에서 학습을 시작합니다. 첫 loss 가 이보다 훨씬 크면 처음 weight 가 너무 커서 몇몇 token 의 확률이 지나치게 커져 있다는 뜻입니다. 그래서
학습을 시작하기 전에 첫 loss 를 $\log V$ 와 비교해 모델을 제대로 만들었는지 확인합니다.

<details><summary><b>심화: logit 의 gradient, train loss 와 validation loss, tokenizer 가 다른 모델의 비교</b></summary>

logit 을 어느 쪽으로 고칠지는 gradient 로 정합니다. softmax 뒤에 cross-entropy 를 쓰면 logit 의 gradient 는 그 token 의 확률에서 정답 token 이면
1 을 빼고 아니면 0 을 뺀 값이 되고, 이 식이 나오는 계산은 [PyTorch MLP](../pytorch-mlp/README.md) 에서 봅니다. 그래서 위치 3 에서 집어·놓아·밀어·던져 의
gradient 는 $0.609 - 1 = -0.391$, $0.224$, $0.136$, $0.030$ 입니다. gradient 가 $-0.391$ 이면 "집어" 의 logit 을 올릴 때 loss 가 줄어들고, $0.224$ 이면
"놓아" 의 logit 을 올릴 때 loss 가 늘어납니다. gradient 의 반대 방향으로 고치므로 정답 "집어" 의 logit 은 올라가고 나머지는 내려갑니다.

공개 구현 nanoGPT 는 Tiny Shakespeare 의 앞 90% 를 학습에 쓰고(train set), 뒤 10% 는 학습에 쓰지 않고 loss 를 재는 데만 씁니다(validation set).
약 111 만 글자는 block 6 개짜리 모델에게도 작은 데이터라서, 오래 학습시키면 train loss 는 계속 내려가는데 validation loss 는 어느 순간부터
다시 올라갑니다. 모델이 일반적인 규칙을 배우지 않고 학습 text 자체를 외우기 시작했다는 신호이고, 이 현상을 overfitting 이라고 합니다. 그래서
validation loss 가 가장 낮았던 때의 parameter 를 저장해 두고 쓰는데, 예를 들어 1,000 step 마다 잰 validation loss 가 2.0, 1.6, 1.5, 1.55,
1.6 이면 세 번째인 3,000 step 의 parameter 를 씁니다.

nanoGPT 의 README 에 따르면 block 6 개, vector 384 차원, context length 256 인 글자 단위 GPT 는 Tiny Shakespeare 에서 validation loss 가 1.4697
까지 내려갑니다. 모든 위치에서 정답 글자에 같은 확률 $p$ 를 준다면 loss 는 $-\log p$ 이고, $e^{-1.4697} \approx 0.23$ 이라서 이 loss 는 정답 글자에 확률 0.23 을
주는 모델과 같습니다. 실제로는 위치마다 확률이 다르므로 0.23 은 확률의 평균이 아니라 loss 에서 거꾸로 구한 대표값이고, 글자 65 개가 모두 같은 확률일 때의
$1/65 \approx 0.0154$ 보다 훨씬 큽니다.

loss 는 token 하나당 평균이라서, token 을 자르는 단위가 다른 두 모델의 loss 는 숫자를 그대로 비교할 수 없습니다. 같은 300 byte 의 영어 text 를
두 모델이 읽는다고 합시다(영어 글자 하나는 1 byte 입니다).

| 모델 | token 수 | token 하나당 loss | 전체 loss | byte 하나당 loss |
| --- | --- | --- | --- | --- |
| 글자 단위 | 300 | 1.5 | $300 \times 1.5 = 450$ | $450 \div 300 = 1.5$ |
| BPE (token 하나에 3 byte) | 100 | 3.0 | $100 \times 3.0 = 300$ | $300 \div 300 = 1.0$ |

token 하나당 loss 만 보면 글자 단위 모델이 좋아 보이지만, BPE 모델은 한 번에 3 글자를 맞히므로 문제 하나가 더 어렵습니다. 같은 text 전체의
loss 를 byte 수로 나눈 byte 하나당 loss 로 바꾸면 BPE 모델이 1.0 으로 더 낮아서, token 을 자르는 단위가 다른 모델은 이 값으로 비교합니다.

</details>

**확인 문제.** token 3 개짜리 조각에서 정답의 확률이 0.5, 0.5, 1 이었습니다. 이 조각의 loss 는 얼마일까요? ($\log 0.5 = -0.693$)

<details><summary>답 보기</summary>

| 위치 | 정답 확률 | loss $-\log p$ |
| --- | --- | --- |
| 1 | 0.5 | 0.693 |
| 2 | 0.5 | 0.693 |
| 3 | 1 | $-\log 1 = 0$ |

합은 $0.693 + 0.693 + 0 = 1.386$ 이고, 위치 수 3 으로 나누면 $1.386 \div 3 \approx 0.462$ 입니다.

</details>

## learning rate schedule

learning rate $\eta$ (eta)는 gradient 를 보고 parameter 를 한 번에 얼마나 고칠지 정하는 수이고, parameter 를 한 번 고치는 단위를 step 이라고
합니다. GPT 는 learning rate 를 고정하지 않습니다. 처음 몇 step 동안은 0 근처에서 직선으로 올리는 **warmup** 을 거치고, 그 뒤에는 cosine 곡선을
따라 내리는 **cosine decay** 로 줄여 갑니다. GPT-1 을 학습할 때는 처음 2,000 step 동안 learning rate 를 최대값 0.00025 까지 직선으로 올린 뒤
cosine 곡선을 따라 0 까지 내렸습니다.

warmup 이 필요한 이유는 [Linear Regression](../linear-regression/README.md) 에서 본 $L = a w^2$ 로 볼 수 있습니다. $a$ 는 loss 가 얼마나 가파른지를 정하는
고정값이고, gradient 는 $2aw$ 라서 gradient descent 의 한 step 은 $w \leftarrow (1 - 2a\eta)\,w$ 입니다. 곱해지는 수 $1 - 2a\eta$ 의 크기가 1 보다 크면 $w$ 가
부호를 바꾸며 커져 발산합니다.

학습 초반의 loss 는 가파른 모양이고 조금 진행되면 완만한 모양이 된다고 가정하고, 두 모양을 따로 비교합니다. 가파른 모양은 $a = 5$, 완만한 모양은
$a = 1$ 로 둡니다.

| loss 모양 | $w = 1$ 일 때 gradient $2aw$ | $\eta = 0.3$ 일 때 곱해지는 수 | $\eta = 0.075$ 일 때 곱해지는 수 |
| --- | --- | --- | --- |
| 가파른 모양 $5w^2$ | 10 | $1 - 2 \times 5 \times 0.3 = -2$ → 발산 | $1 - 2 \times 5 \times 0.075 = 0.25$ → 수렴 |
| 완만한 모양 $w^2$ | 2 | $1 - 2 \times 1 \times 0.3 = 0.4$ → 수렴 | $1 - 2 \times 1 \times 0.075 = 0.85$ → 느리게 수렴 |

같은 $w = 1$ 에서 가파른 모양의 gradient 는 완만한 모양의 5 배라서, 같은 $\eta$ 로도 한 step 이 5 배 멀리 갑니다. 가파른 모양에서 $\eta = 0.3$ 으로 바로
시작하면 $w$ 가 $1 \to -2 \to 4 \to -8$ 로 커지며 발산합니다. 처음에는 0.075 로 작게 움직이다가 loss 가 완만한 곳에 들어선 뒤 0.3 으로 올리면 빠르면서도
안전합니다.

막 학습을 시작한 모델은 parameter 가 무작위라 loss 가 parameter 에 아주 민감하게 변하는 경우가 많습니다. warmup 이 필요한 둘째 이유는 parameter 를 고치는 방법인
**Adam** 입니다. Adam 은 gradient 를 gradient 의 평균 크기로 나눠서, gradient 가 크든 작든 한 step 에 움직이는 거리가 대략 $\eta$ 이하가 되게 하는
방법이고, 계산은 [PyTorch MLP](../pytorch-mlp/README.md) 에서 봅니다.

Adam 은 지난 gradient 들을 조금씩 섞은 평균(moving average)으로 gradient 의 방향과 크기를 가늠하는데, 학습을 막 시작했을 때는 섞을 gradient 가 몇 개뿐이라
이 평균을 믿기 어렵습니다.

학습 후반에는 parameter 가 loss 바닥 근처에 와 있습니다. mini-batch(데이터의 작은 묶음)마다 gradient 가 조금씩 달라서 parameter 는 바닥 주위를 이리저리
움직이고, Adam 에서는 한 step 의 크기가 $\eta$ 이하라서 이 움직임의 폭도 $\eta$ 에 비례합니다. learning rate 를 0.001 에서 0.0001 로 줄이면 폭도 대략 10 분의
1 이 되므로, 끝으로 갈수록 learning rate 를 줄여 바닥 가까이 머물게 합니다.

![learning rate schedule 의 작은 예. step 1 ~ 4 는 0.00025 씩 직선으로 올라 0.001 에 닿고, step 4 ~ 8 은 cos 곡선을 따라 0.000868, 0.00055, 0.000232, 0.0001 로 내려간 뒤 0.0001 에 머문다](figures/lr-schedule.svg)

위 그림은 최대 0.001, 최소 0.0001, warmup 4 step 으로 정하고 decay 를 step 8 에서 끝낸 작은 예입니다. 줄어드는 폭은 decay 의 처음과 끝에서 작고
가운데서 큽니다. nanoGPT 의 Tiny Shakespeare 설정도 최대·최소값은 같고, warmup 은 100 step 이며 decay 는 step 5,000 에서 끝납니다.

> **오해** warmup 은 처음에 learning rate 가 작아 덜 배우는 구간일 뿐입니다.
>
> **사실** warmup 은 loss 가 가파른 초반에 큰 learning rate 가 일으키는 발산을 막고, 그 덕분에 나중에 큰 learning rate 를 쓸 수 있습니다.

이미 학습된 모델을 이어서 학습할 때는 warmup 이 꼭 필요하지 않을 수 있습니다. OpenVLA 의 저자들은 Llama 2 기반의 미리 학습된 모델을 이어서 학습하며
learning rate 를 0.00002 로 고정했고, warmup 을 넣어도 이득이 없었다고 보고했습니다.

<details><summary><b>심화: warmup·cosine decay 의 식과 AdamW</b></summary>

step 은 1 부터 셉니다. $\eta_{\max}$ 와 $\eta_{\min}$ 은 최대·최소 learning rate 이고, $W$ 는 warmup 의 step 수이며 $D$ 는 decay 가 끝나는 step 입니다.

$$
\eta_t = \eta_{\max} \times \frac{t}{W} \quad (t \le W), \qquad
\eta_t = \eta_{\min} + \frac{1}{2}\left(1 + \cos\left(\pi \times \frac{t - W}{D - W}\right)\right)(\eta_{\max} - \eta_{\min}) \quad (W \le t \le D)
$$

warmup 식은 최대 learning rate 에 warmup 구간을 지난 비율 $t/W$ 를 곱합니다. cosine 식의 $\frac{t - W}{D - W}$ 는 decay 구간을 지난 비율로 0 에서
1 까지 커집니다. 여기에 $\pi$ (반 바퀴, 180°)를 곱해 cos 에 넣으면 cos 가 1 에서 $-1$ 까지 내려가고, 예를 들어 지난 비율이 1/4 이면 $\cos(\pi/4) = 0.7071$
입니다. $\frac{1}{2}(1 + \cos)$ 는 그 값을 1 에서 0 까지의 비율로 바꾸어 $\frac{1}{2}(1 + 0.7071) = 0.8536$ 이 됩니다. step $D$ 가 지나면 $\eta_{\min}$ 을 그대로
씁니다. $\eta_{\max} = 0.001$, $\eta_{\min} = 0.0001$, $W = 4$, $D = 8$ 이면 최대와 최소의 차이는 0.0009 입니다.

| step $t$ | 계산 | $\eta_t$ |
| --- | --- | --- |
| 1 | $0.001 \times 1/4$ | 0.00025 |
| 2 | $0.001 \times 2/4$ | 0.0005 |
| 3 | $0.001 \times 3/4$ | 0.00075 |
| 4 | $0.001 \times 4/4$ | 0.001 |
| 5 | 지난 비율 1/4, $\frac{1}{2}(1 + \cos(\pi/4)) = 0.8536$, $0.0001 + 0.8536 \times 0.0009$ | 0.000868 |
| 6 | 지난 비율 2/4, $\frac{1}{2}(1 + \cos(\pi/2)) = 0.5$, $0.0001 + 0.5 \times 0.0009$ | 0.00055 |
| 7 | 지난 비율 3/4, $\frac{1}{2}(1 + \cos(3\pi/4)) = 0.1464$, $0.0001 + 0.1464 \times 0.0009$ | 0.000232 |
| 8 | 지난 비율 1, $\frac{1}{2}(1 + \cos\pi) = 0$ | 0.0001 |

nanoGPT 설정($W = 100$, $D = 5000$)에서는 decay 구간이 4,900 step 이라, 그 1/4 지점인 step 1,325, 절반인 step 2,550, 3/4 지점인 step 3,775 의
learning rate 가 위 표와 똑같이 0.000868, 0.00055, 0.000232 입니다. 구간의 길이가 달라도 지난 비율이 같으면 learning rate 도 같습니다.

GPT 를 학습시킬 때는 Adam 에 weight decay 를 따로 더한 AdamW 를 흔히 씁니다. weight decay 는 step 마다 parameter 를 자기 크기에 비례해 0 쪽으로
줄이는 계산이고, 식은 $\theta \leftarrow \theta - \eta \lambda \theta$ 입니다. $\theta$ 는 parameter 하나이고, $\lambda$ 는 얼마나 줄일지 정하는 수입니다.
$\theta = 2$, $\eta = 0.1$, $\lambda = 0.1$ 이면 $2 - 0.1 \times 0.1 \times 2 = 1.98$ 이 되고, 여기에 Adam 의 원래 update 를 반영합니다.

gradient 가 계속 키워 주지 않는 parameter 는 점점 0 에 가까워지므로 overfitting 이 줄어듭니다. 줄이는 몫을 gradient 에 먼저 더한 뒤 Adam 에 넣는 방법도 있지만,
Adam 은 위에서 본 대로 gradient 를 그 평균 크기로 나누므로, gradient 에 더한 줄이는 몫도 같은 수로 나뉩니다. 그래서 gradient 가 큰 parameter 는 줄이는 몫이 작아져 parameter 마다 줄어드는 정도가 달라집니다.
이 차이 때문에 2017 년 Loshchilov 와 Hutter 는 weight decay 를 Adam 의 update 와 따로 계산하는 AdamW 를 제안했습니다.

</details>

**확인 문제.** $\eta_{\max} = 0.002$, warmup 이 5 step 일 때 step 2 의 learning rate 는 얼마일까요? warmup 이 끝난 뒤 $\eta_{\min} = 0.0002$ 까지 cosine decay 로
내린다면 decay 구간의 딱 절반 지점의 learning rate 는 얼마일까요?

<details><summary>답 보기</summary>

1. warmup 은 최대값에 지난 비율을 곱합니다: $0.002 \times 2/5 = 0.0008$
2. 절반 지점은 cos 에 $\pi/2$ 가 들어가 $\frac{1}{2}(1 + 0) = 0.5$ 입니다
3. 최소값에 최대와 최소의 차이의 절반을 더합니다: $0.0002 + 0.5 \times (0.002 - 0.0002) = 0.0011$

</details>

## autoregressive 생성

학습을 마친 language model 로 글을 쓸 때는 token 을 하나씩 만듭니다. 사람이 처음 넣어 주는 앞부분인 prompt 를 넣어 마지막 위치의 확률표를
얻고, 그 표에서 고른 token 하나를 입력 끝에 붙여 다시 넣습니다. 이렇게 자기가 만든 출력을 다시 입력으로 쓰는 방식을 **autoregressive** 생성이라고
합니다. prompt "`<bos>` 빨간" 에서 매번 확률이 가장 큰 token 을 고르면 아래와 같습니다. 확률은 cross-entropy 절의 표에서 쓴 값입니다.

| 단계 | 넣는 입력 | 마지막 위치에서 확률이 가장 큰 token | 고른 token |
| --- | --- | --- | --- |
| 1 | `<bos>` 빨간 | 컵 (0.8) | 컵 |
| 2 | `<bos>` 빨간 컵 | 집어 (0.609) | 집어 |
| 3 | `<bos>` 빨간 컵 집어 | `<eos>` (0.9) | `<eos>` → 멈춤 |

![autoregressive 생성. bos 빨간 을 넣어 컵 을 고르고, bos 빨간 컵 을 넣어 집어 를 고르고, bos 빨간 컵 집어 를 넣어 eos 를 고른 뒤 멈춘다. 고른 token 이 다음 단계 입력의 끝에 붙는다](figures/generate-loop.svg)

모델은 위치마다 확률표를 계산하지만 생성에는 마지막 위치의 표만 쓰고, `<eos>` 가 나오거나 정해 둔 길이에 닿으면 생성을 멈춥니다. 학습 때는
forward 한 번에 위치 수만큼의 문제를 풀었지만, 생성은 앞에서 고른 token 이 있어야 다음 token 을 고를 수 있어서 token 하나마다 forward 를 한
번씩 차례로 해야 합니다. 100 token 을 쓰려면 forward 를 100 번 하고, 행동 하나가 token 7 개인 OpenVLA 는 행동 하나마다 forward 를 7 번 합니다.
입력이 context length 보다 길어지면 position embedding 표의 행이 모자라서, 가장 최근 token 을 context length 만큼만 남겨 넣습니다(GPT-2 는
1,024 개).

**확인 문제.** context length 가 3 인 모델로 token a, b, c, d, e 다음 token 을 고를 때 넣는 입력은 무엇일까요? 이 방식으로 token 50 개를 새로 쓰려면 forward 를
몇 번 해야 할까요?

<details><summary>답 보기</summary>

뒤의 3 개 c, d, e 를 넣습니다. forward 한 번으로 token 하나를 고르므로 50 번 해야 합니다.

</details>

## greedy decoding 과 sampling

매번 확률이 가장 큰 token 을 고르는 방식을 **greedy decoding** 이라고 합니다. greedy decoding 은 같은 prompt 에서 언제나 같은 결과가 나오지만,
긴 글에서 같은 앞부분이 다시 나오면 같은 token 을 골라 "공 집어 공 집어 …" 처럼 같은 구절을 끝없이 반복하기 쉽습니다.

확률표의 확률대로 token 을 뽑는 방법을 **sampling** 이라고 합니다. 확률을 차례로 더한 누적 확률로 0 ~ 1 을 구간으로 나눠 두고, 0 이상 1 미만의
random number 하나를 뽑아 그 수가 떨어진 구간의 token 을 고릅니다. "빨간 컵" 의 확률표로 나눈 구간은 집어 0 ~ 0.609, 놓아 0.609 ~ 0.834, 밀어
0.834 ~ 0.970, 던져 0.970 ~ 1 이라서, random number 가 0.75 면 놓아 를 고릅니다. sampling 은 같은 prompt 에서도 매번 다른 글을 쓰지만 확률이 낮은
token 도 가끔 뽑힙니다.

확률 3% 짜리 token 이 100 번의 선택 동안 한 번도 뽑히지 않을 확률은 $0.97^{100} \approx 0.048$ 이라서, 긴 글에는 95% 가
넘는 확률로 이런 token 이 한 번은 뽑힙니다.

greedy decoding 과 sampling 의 중간을 고르는 방법으로는 temperature 와 top-k 가 있습니다. **temperature** $\tau$ (tau)를 쓰면 softmax 전에 logit 을
$\tau$ 로 나누고, **top-k** 를 쓰면 logit 이 큰 $k$ 개만 남기고 나머지 logit 을 $-\infty$ 로 바꾼 뒤 softmax 합니다. 같은 logit
$[2.0, 1.0, 0.5, -1.0]$ 에서 만든 확률표는 아래와 같습니다.

| 설정 | softmax 에 넣는 logit | 확률 (집어, 놓아, 밀어, 던져) | random number 0.75 일 때 |
| --- | --- | --- | --- |
| $\tau = 1$ | $2.0, 1.0, 0.5, -1.0$ | 0.609, 0.224, 0.136, 0.030 | 놓아 |
| $\tau = 0.5$ | $4.0, 2.0, 1.0, -2.0$ | 0.842, 0.114, 0.042, 0.002 | 집어 |
| $\tau = 2$ | $1.0, 0.5, 0.25, -0.5$ | 0.434, 0.263, 0.205, 0.097 | 밀어 |
| top-k, $k = 2$ | $2.0, 1.0, -\infty, -\infty$ | 0.731, 0.269, 0, 0 | 놓아 |

![예로 든 logits 2.0, 1.0, 0.5, −1.0 에서 만든 네 확률표를 0 에서 1 까지의 막대로 나란히 그린 그림. random number 0.75 의 세로선이 τ = 1 에서는 놓아, τ = 0.5 에서는 집어, τ = 2 에서는 밀어, top-2 에서는 놓아 구간에 떨어진다](figures/sampling-compare.svg)

softmax 의 비율은 logit 의 크기가 아니라 logit 끼리의 차이로 정해집니다. $\tau = 0.5$ 로 나눠 차이가 두 배가 되면 가장 큰 token 의 확률이 0.842 로 커지고,
$\tau = 2$ 로 나누면 차이가 절반으로 줄어 네 token 의 확률이 0.434, 0.263, 0.205, 0.097 로 고르게 퍼집니다.

$\tau$ 를 0 에 가깝게 줄이면 가장 큰 token 의 확률이 1 에 다가가 greedy decoding 과 같아지고, $\tau = 0.25$ 에서 이미 "집어" 의 확률이 0.980 입니다.
top-k 를 쓰면 상위 $k$ 개 밖의 token 은 아예 뽑히지 않아 확률이 낮은 token 이 뽑힐 수 없고, $k = 1$ 이면 greedy decoding 과 같습니다.

GPT-2 논문에 실린 생성 예시는 $k = 40$ 인 top-k sampling 으로 만들었습니다. 요약 실험에서는 같은 말이 반복되는 것을 줄이려고 greedy decoding 대신
$k = 2$ 를 썼습니다. OpenVLA 의 공식 예제에서는 sampling 을 끄는 설정(`do_sample=False`)으로 greedy decoding 을 써서 action token 을 고릅니다. 이렇게
하면 같은 장면과 지시문에서 언제나 같은 행동이 나와서 로봇 실험을 똑같이 다시 해 볼 수 있습니다.

> **오해** temperature 를 바꾸면 가장 그럴듯한 token 이 바뀝니다.
>
> **사실** 같은 양수로 나누면 logit 의 크기 순서는 그대로입니다. 위 표의 세 temperature 모두 집어 > 놓아 > 밀어 > 던져 이므로 greedy decoding 의 결과도 같고,
> temperature 는 순서가 아니라 확률이 큰 token 에 모이는 정도만 바꿉니다.

**확인 문제.** logit 이 $[1, 0]$ 이고 $\tau = 0.5$ 입니다. 두 token 의 확률은 얼마일까요? ($e^{2} \approx 7.389$)

<details><summary>답 보기</summary>

1. logit 을 $\tau$ 로 나눕니다: $[1 \div 0.5,\ 0 \div 0.5] = [2, 0]$
2. $e^{z}$ 는 7.389 와 1 이고 합은 8.389 입니다
3. 확률은 $7.389 \div 8.389 = 0.881$, $1 \div 8.389 = 0.119$ 입니다

$\tau = 1$ 일 때의 $[0.731, 0.269]$ 보다 첫 token 의 확률이 더 커졌습니다.

</details>

## GPT-2 의 크기

GPT-2 논문에서는 같은 구조로 크기만 다른 모델 네 개를 학습시켰습니다. 네 모델 모두 vocabulary 는 50,257 개이고 context length 는 1,024 이며,
block 수와 token vector 의 차원 $d_\text{model}$ 만 다릅니다.

| 모델 | block 수 | $d_\text{model}$ | 논문 표 2 의 parameter 수 | 공개된 weight 로 센 parameter 수 |
| --- | --- | --- | --- | --- |
| 가장 작은 모델 | 12 | 768 | 117M | 124,439,808 (124M) |
| 중간 | 24 | 1,024 | 345M | 354,823,168 (355M) |
| 큰 모델 | 36 | 1,280 | 762M | 774,030,080 (774M) |
| 가장 큰 모델 | 48 | 1,600 | 1,542M | 1,557,611,200 (1,558M) |

M 은 million(백만)이라서 124M 은 약 1 억 2,400 만 개이고, 가장 큰 모델은 약 15 억 개라 1.5B(billion, 10 억)로 부릅니다. 논문 표 2 의 117M·345M·762M·1542M 은
OpenAI 가 GPT-2 저장소의 README 에서 논문의 parameter 수에 오류가 있었다고 밝힌 숫자이고, 공개된 weight 로 직접 센 값이 124M·355M·774M·1,558M 입니다.
가장 작은 모델은 공개된 weight 로 센 숫자를 따라 흔히 GPT-2 124M 이라고 부르고, 이 강의도 124M 을 씁니다.

![GPT-2 가장 작은 모델의 parameter 124,439,808 개를 나눈 막대. block 12 개 85,054,464 개, token embedding 표 38,597,376 개, position embedding 표 786,432 개이고, block 하나는 attention 2,362,368 개와 FFN 4,722,432 개, LayerNorm 3,072 개로 되어 있다](figures/param-breakdown.svg)

가장 작은 모델의 parameter 는 block 12 개가 약 68% 를 차지하고 token embedding 표가 약 31% 를 차지합니다. block 하나의 parameter 는 attention
행렬의 $4d^2$ 개와 FFN 행렬의 $8d^2$ 개를 더한 약 $12d^2$ 개라서($d$ 는 $d_\text{model}$), $d$ 가 두 배가 되면 block 하나의 parameter 는 네 배가
됩니다.

parameter 하나를 float32(숫자 하나를 4 byte 에 담는 방식)로 저장하면 가장 작은 모델은 $124{,}439{,}808 \times 4 \approx 5$ 억 byte, 약 500 MB 이고,
가장 큰 모델은 약 6.2 GB 입니다. token 하나를 만들 때마다 이 숫자들이 거의 모두 곱셈에 한 번씩 쓰이므로, 모델이 클수록 메모리도 많이 들고 token
하나를 만드는 시간도 길어집니다.

parameter 가 약 70 억 개인 OpenVLA 를 bfloat16(숫자 하나를 2 byte 에 담는 방식, float32 의 절반 크기)으로 올리면 weight 만 $7 \times 10^9 \times 2 = 14 \times 10^9$ byte
이므로 약 14 GB 입니다. 논문에는 GPU 메모리가 15 GB 필요하다고 적혀 있고, 1 GB 의 차이는 논문에 설명이 없습니다. weight 말고도 입력과 계산 중간값을
둘 메모리가 필요하므로 weight 크기보다 조금 커진 것으로 보입니다.

<details><summary><b>심화: GPT-2 124M 의 parameter 세기</b></summary>

block 하나의 parameter 는 대부분 행렬의 숫자입니다. $d_\text{model}$ 을 $d$ 로 줄여 쓰면, attention 은 query·key·value 를 만드는 행렬 셋과 head 출력을
섞는 행렬 하나가 모두 $d \times d$ 라서 $4d^2$ 개이고, FFN 은 $d$ 를 $4d$ 로 늘리는 행렬과 되돌리는 행렬이라서 $8d^2$ 개입니다. 그래서 block 하나는
약 $12d^2$ 개이고, $d = 768$ 이면 $12 \times 768^2 = 7{,}077{,}888$ 개에 bias 와 LayerNorm 의 숫자 9,984 개가 붙습니다.

| 부분 | 계산 | parameter 수 |
| --- | --- | --- |
| token embedding 표 | $50{,}257 \times 768$ | 38,597,376 |
| position embedding 표 | $1{,}024 \times 768$ | 786,432 |
| block 하나 | $12 \times 768^2 + 13 \times 768 = 7{,}077{,}888 + 9{,}984$ | 7,087,872 |
| block 12 개 | $12 \times 7{,}087{,}872$ | 85,054,464 |
| 마지막 LayerNorm | $2 \times 768$ | 1,536 |
| 출력 층 | 입력의 token embedding 표를 출력에도 사용 | 0 |
| 합 | | 124,439,808 |

block 하나의 $13d$ 는 attention 의 bias $4d$(query·key·value 의 $3d$ 와 출력 행렬의 $d$), FFN 의 bias $5d$(늘리는 쪽 $4d$ 와 되돌리는 쪽 $d$),
LayerNorm 두 개의 $4d$ 를 더한 것입니다. $d = 4$ 로 작게 세어 보면 attention 의 행렬은 $4 \times 16 = 64$ 개이고 FFN 의 행렬은 $8 \times 16 = 128$
개라서, 합은 $192 = 12 \times 4^2$ 개입니다.

</details>

**확인 문제.** parameter 가 354,823,168 개인 중간 모델을 float32 로 저장하면 약 몇 GB 일까요? (1 GB = byte 10 억 개)

<details><summary>답 보기</summary>

parameter 하나가 4 byte 라서 $354{,}823{,}168 \times 4 = 1{,}419{,}292{,}672$ byte 이고, 10 억으로 나누면 약 1.4 GB 입니다.

</details>

## scaling

학습에 쓰는 text 에서 잰 loss 를 train loss 라고 하고, 학습에 쓰지 않고 따로 떼어 둔 text 에서 잰 loss 를 validation loss 라고 합니다. 모델이 학습 text 를
외우기 시작하면 train loss 만 내려가고 validation loss 는 오르는데, 이를 overfit 이라고 합니다. 반대로 validation loss 가 아직 내려가는 중이라 더 배울
여지가 남은 상태를 underfit 이라고 합니다.

GPT-2 의 저자들은 WebText 의 5% 를 따로 떼어 둔 text 에서 네 모델 모두 underfit 이었고 학습 시간을 늘리면 그 값이 계속 좋아졌다고 보고했습니다. OpenAI 가
공개한 네 모델의 validation loss 를 nanoGPT 로 OpenWebText(WebText 를 다시 구성한 공개 데이터)에서 재면 아래와 같고, 모델이 클수록 loss 가 낮습니다.

| 모델 | embedding 표를 뺀 parameter 수 | validation loss |
| --- | --- | --- |
| 124M | 85,056,000 | 3.12 |
| 355M | 302,311,424 | 2.84 |
| 774M | 708,390,400 | 2.67 |
| 1.5B | 1,475,561,600 | 2.54 |

2020 년 Kaplan 등은 Transformer language model 을 여러 크기로 학습시켜, 데이터가 충분하면 loss 가 parameter 수 $N$ 을 거듭제곱한 식 $N^{-0.076}$ 을 따라
줄어든다고 보고했습니다. 이 관계를 **scaling law** 라고 합니다. 여기서 parameter 수는 token embedding 표와 position embedding 표를 뺀 숫자입니다. Kaplan 등이 두 표를
포함한 전체 수로 그리면 층 수에 따라 점이 갈라져 경향이 흐려지지만, 뺀 수로 그리면 층 수가 달라도 하나의 선을 따른다고 보고했기 때문입니다.

parameter 수가 두 배가 될 때마다 loss 에 $2^{-0.076} \approx 0.95$ 를 곱합니다. 예를 들어 loss 가 3.0 인 모델의 parameter 를 두 배로 키우면 약 $3.0 \times 0.95 = 2.85$ 가
되고, 다시 두 배로 키우면 약 $2.85 \times 0.95 = 2.71$ 이 됩니다. 이 관계는 Kaplan 등이 시험한 가장 작은 모델과 가장 큰 모델의 parameter 수가 100 만 배 넘게 차이 나는 범위에서
성립했고, parameter 수가 같으면 층 수나 vector 길이 같은 모양이 달라도 loss 는 거의 바뀌지 않았습니다.

124M 모델의 3.12 에서 출발해 이 비율로 계산하면, 355M 모델은 embedding 표를 뺀 parameter 가 $302 \div 85 \approx 3.55$ 배라서
$3.12 \times 3.55^{-0.076} \approx 2.83$ 입니다. 같은 식으로 774M 모델은 2.66 이고 1.5B 모델은 2.51 이라서, 잰 값 2.84, 2.67, 2.54 와 가깝습니다.
Kaplan 등이 쓴 데이터는 OpenWebText 와 달라서, 이 계산에는 loss 의 절댓값 대신 줄어드는 비율만 썼습니다.

![GPT-2 네 모델의 크기와 loss. embedding 표를 뺀 parameter 수를 log 눈금 가로축에 놓으면 124M 모델 3.12, 355M 모델 2.84, 774M 모델 2.67, 1.5B 모델 2.54 가 parameter 가 2 배가 될 때마다 loss 에 0.95 를 곱하는 점선 곡선 근처에 놓인다](figures/scaling.svg)

위 그림은 가로축을 log 눈금(같은 간격이 같은 배수)으로 그려서, 거듭제곱 꼴의 관계가 곧은 선에 가깝게 보입니다.

RT-2 와 OpenVLA 는 바탕 모델이 GPT-2 와 같은 language model 이라서, 모델의 크기와 미리 학습한 데이터가 로봇의 성공률도 바꾸는지 볼 수 있습니다. 아래 숫자는 거듭제곱 관계를 잰 것이 아니라, 같은 크기에서 미리 학습한 데이터의 유무를, 그리고 같은 데이터에서 크기를 바꿔 본 것입니다. RT-2 논문에서 처음 보는 물체·배경·환경으로 잰 평균 성공률은 5B
구조를 처음부터 로봇 데이터로만 학습하면 9% 였습니다. 인터넷 데이터로 미리 학습한 5B 모델을 인터넷 데이터와 로봇 데이터를 섞어 이어서 학습(co-fine-tuning)하면 44% 였고, 같은 방법으로 55B 모델을
학습하면 63% 였습니다(로봇 데이터로만 이어서 학습하면 5B 는 42%, 55B 는 52%).

<details><summary><b>심화: Kaplan 의 식</b></summary>

Kaplan 등의 식 (1.1) 은 데이터가 충분히 많을 때의 test loss 를 embedding 표를 뺀 parameter 수 $N$ 의 함수로 나타냅니다.

$$
L(N) = \left(\frac{N_c}{N}\right)^{\alpha_N}, \qquad \alpha_N \approx 0.076, \quad N_c \approx 8.8 \times 10^{13}
$$

$N$ 을 $k$ 배로 키우면 $L$ 은 $k^{-\alpha_N}$ 배가 됩니다. $k = 2$ 면 $2^{-0.076} = 0.949$ 이고, $k = 10$ 이면 $10^{-0.076} = 0.839$ 입니다. 논문에
따르면 $N_c$ 의 값은 vocabulary 와 tokenizer 에 따라 달라서 그 자체로는 뜻이 없습니다. 데이터 양 $D$(early stopping 을 쓴 큰 모델 기준)와 최적으로 배분한 계산량 $C_{\min}$ 으로도 같은 꼴의 식이 성립했고,
지수는 각각 0.095 와 0.050 이었습니다.

</details>

**확인 문제.** scaling law 의 지수가 0.076 일 때, embedding 표를 뺀 parameter 수를 4 배로 키우면 loss 는 몇 배가 될까요? ($4^{-0.076} \approx 0.90$)

<details><summary>답 보기</summary>

4 배는 2 배를 두 번 한 것이라 loss 는 $0.949 \times 0.949 \approx 0.90$ 배가 되고, 식으로 계산한 $4^{-0.076} \approx 0.90$ 과 같습니다. loss 가
3.0 이었다면 약 2.7 이 됩니다.

</details>

## language model 위의 VLA

이미지와 지시문을 보고 로봇 행동을 만드는 모델을 VLA(Vision-Language-Action model)라고 합니다. RT-2(2023)와 OpenVLA(2024)는 GPT-2 와 같은 다음
token 생성을 그대로 씁니다. language model 은 vocabulary 의 token 을 고를 수만 있어서 1.7 cm 같은 연속된 값(소수)을 직접 말하지 못합니다.

그래서 행동을 이루는 값 하나하나(OpenVLA 는 손끝의 $x$·$y$·$z$ 이동 3 개, 회전 3 개, 집게 1 개로 모두 7 개)의 범위를 구간(bin) 256 개로 나누고,
bin 하나를 language model 의 token 하나에 짝짓습니다. 카메라 영상은 image encoder 가 vector 묶음으로 바꿔 지시문 token 앞에 넣습니다.

| 항목 | RT-2 | OpenVLA |
| --- | --- | --- |
| 바탕 모델 | PaLI-X (5B, 55B), PaLM-E (12B) | Llama 2 7B + DINOv2·SigLIP image encoder |
| 행동 하나의 token 수 | 8 개 (행동을 계속할지 끝낼지 나타내는 종료 token 1, 손끝 위치·회전 변화 6, 집게 1) | 7 개 (손끝 위치·회전 변화 6, 집게 1) |
| action token 으로 쓰는 token | PaLI-X 는 bin 번호와 같은 숫자의 token 을 쓰고, PaLM-E 는 가장 덜 쓰이는 token 256 개를 action token 으로 대신 씁니다 | Llama tokenizer 에서 가장 덜 쓰이는 token 256 개(vocabulary 의 마지막 256 개)를 action token 으로 대신 씁니다 |
| 학습 데이터 | 로봇 데이터와 인터넷 데이터를 섞어 이어서 학습 | Open X-Embodiment 의 로봇 시연 97 만 개 |
| 1초에 만드는 행동 수 (Hz) | 55B 는 cloud 의 TPU 에서 1 ~ 3 Hz(1초에 1 ~ 3 번)이고, 5B 는 약 5 Hz | RTX 4090 한 장에서 약 6 Hz(1초에 약 6 번) |

"대신 쓴다" 는 말은 그 token 번호에 원래 붙어 있던 글자 조각의 뜻을 버리고 bin 번호의 뜻을 새로 준다는 뜻입니다. 

RT-2 논문은 PaLM-E 에서 이렇게 바꾼 token 이 가장 덜 쓰이는 256 개(least frequently used tokens)라고 적었고, OpenVLA 도 같은 방법을 따랐습니다. 거의 나오지 않는 token 을 골라야 일반 text 를 다루는 능력이 덜 상합니다.

학습 방법도 language model 과 같아서, 이미지와 지시문 뒤에 사람이 시연한 행동의 action token 을 정답으로 붙이고 cross-entropy 로 맞히게 합니다.
이때 OpenVLA 는 action token 위치에서만 loss 를 계산합니다.

보통의 LLM 은 같은 데이터를 한두 번만 보고 학습을 마칩니다(데이터 전체를 한 바퀴 학습하는 것을 epoch 이라고 합니다). OpenVLA 는 학습 데이터의 action token
정확도가 95% 를 넘을 때까지 실제 로봇 성능이 계속 올라서 27 epoch 를 학습했고, 학습에는 A100 GPU 64 장으로 14 일이 걸렸습니다.

![OpenVLA 의 action token 생성. 카메라 영상은 DINOv2·SigLIP 과 projector 를 거쳐 Llama 2 7B 에 들어가고, 지시문은 token 으로 바뀌어 들어간다. 모델은 위치 변화 3 개, 회전 변화 3 개, 집게 1 개의 action token 7 개를 forward 7 번으로 하나씩 고른다. 각 token 은 256 개 bin 중 하나를 가리키고, 연속된 값으로 되돌려 로봇 팔에 보낸다. RTX 4090 한 장에서 1초에 약 6 번 행동을 만든다](figures/action-tokens.svg)

action token 도 [autoregressive 생성](#autoregressive-생성) 에서처럼 고른 token 을 다음 forward 의 입력 끝에 붙여 하나씩 생성합니다. 행동 하나는 token 7 개라서
70 억 개 parameter 의 forward 를 7 번 하고, 그래서 1초에 6 번 정도밖에 행동을 만들지 못합니다.

모델이 느려지면 로봇의 움직임이 학습 때와 달라질 수 있습니다. OpenVLA 논문은 weight 를 8-bit(숫자 하나를 1 byte 에 담는 방식, bfloat16 의 절반 크기)로 줄인
모델을 실험했습니다. 이 모델은 메모리가 줄지만 줄이는 계산 때문에 오히려 느려져서 A5000 GPU 에서 1초에 1.2 번(1.2 Hz)만 행동을 만들었고, 성공률이 크게
떨어졌습니다. 시연 데이터는 1초에 5 번 명령하는 5 Hz 제어로 모았으므로 명령 사이의 간격이 0.2 초(1 ÷ 5)에서 약 0.83 초(1 ÷ 1.2)로 늘어났고, 논문은 이 속도
차이가 시연 때와 로봇의 움직임(system dynamics)을 크게 바꿨다고 설명합니다. 저자들은 8-bit 모델의 token 정확도가 bfloat16 모델과 비슷해서, 성능이 떨어진
원인을 속도로 보았습니다.

행동을 bin 으로 자를 때 잃는 정밀도, 1초에 만드는 행동 수의 한계, action token 대신 별도의 출력 층을 붙이는 방식은 [RT-2 → OpenVLA](../vla-tokens/README.md)
에서 다룹니다.

**확인 문제.** 0 ~ 8 cm 의 집게 벌림을 1 cm 씩 bin 8 개(bin 0 ~ bin 7)로 나눈다고 합시다. 5.6 cm 는 몇 번 bin 이고, 그 bin 을 가운데 값으로 되돌리면
몇 cm 가 될까요?

<details><summary>답 보기</summary>

1. 5.6 은 5 이상 6 미만이라 bin 5 입니다
2. bin 5 의 가운데 값은 $(5 + 6) \div 2 = 5.5$ cm 입니다
3. 원래 값과 0.1 cm 차이가 나는데, 이 차이가 bin 으로 나눌 때 생기는 오차입니다

</details>

## 핵심 질문

답을 열기 전에 자기 말로 먼저 말해 봅니다.

다음 token 맞히기는 사람이 정답을 달지 않은 text 로 어떻게 학습하고, loss 는 어떻게 구할까요?

<details><summary>답 보기</summary>

정답은 입력을 한 칸 민 것이라 text 안에 이미 들어 있습니다(self-supervised learning). "`<bos>` 빨간 컵 집어" 에서는 위치마다 정답 확률의 $-\log$ 를
구해 평균하는데, 예에서는 0.693, 0.223, 0.496, 0.105 의 평균 0.379 입니다. 학습 전의 loss 는 $\log V$ 근처이고, vocabulary 가 50,257 개인 GPT-2 는
약 10.8 입니다.

</details>

decoder-only 구조에서 causal mask 는 무엇을 가능하게 할까요?

<details><summary>답 보기</summary>

GPT 는 Transformer 에서 encoder 와 cross-attention 을 뺀 구조입니다. causal mask 로 자기보다 뒤의 token 을 가리면 위치 $t$ 의 출력이 위치 1 부터 $t$ 까지의
입력만으로 정해져서, forward 한 번에 위치 수만큼의 문제를 풉니다. 정답이 입력 안에 있어도 베낄 수 없습니다.

</details>

글을 쓸 때 token 은 어떻게 고르고, greedy decoding·temperature·top-k 는 어떻게 다를까요?

<details><summary>답 보기</summary>

마지막 위치의 확률표에서 token 하나를 골라 입력 끝에 붙이고 다시 넣기를 되풀이합니다(autoregressive). greedy decoding 은 언제나 가장 큰 확률을 고르고,
temperature 는 logit 을 $\tau$ 로 나눠 확률이 모이는 정도를 바꾸며, top-k 는 상위 $k$ 개만 남깁니다. 예의 logit $[2.0, 1.0, 0.5, -1.0]$ 은
$\tau = 0.5$ 에서 확률 0.842 가 "집어" 에 모이고 $\tau = 2$ 에서 0.434 로 퍼집니다.

</details>

GPT-2 의 크기와 scaling law 에서 무엇을 알 수 있을까요?

<details><summary>답 보기</summary>

GPT-2 는 block 을 12 ~ 48 개 쌓은 parameter 124M ~ 1.5B 의 네 모델입니다. scaling law 에 따르면 embedding 표를 뺀 parameter 수가 두 배가 될 때마다
loss 가 약 0.95 배가 됩니다.

</details>

RT-2 와 OpenVLA 는 language model 을 어떻게 로봇 행동에 쓸까요?

<details><summary>답 보기</summary>

연속된 행동 값을 값마다 bin 256 개로 나눠 bin 하나를 token 하나에 짝짓고, 지시문 뒤에 행동 token 을 하나씩 생성합니다. OpenVLA 는 행동 하나를 token 7 개로
만들어 forward 를 7 번 하고, 그래서 RTX 4090 한 장에서 1초에 약 6 번 행동을 만듭니다.

</details>

GPT-2 는 text 만 읽는 모델이라 카메라 영상을 보지 못합니다. 사진과 설명 글을 같은 숫자 공간에 놓아 서로 맞춰 보는 모델은 [CLIP](../clip/README.md) 에서 다루고,
language model 에 image encoder 와 action token 을 더해 만든 VLA 의 구조와 약점은 [RT-2 → OpenVLA](../vla-tokens/README.md) 에서 다룹니다.

## 참고 자료

- Alec Radford 등, [Language Models are Unsupervised Multitask Learners](https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf) —
  GPT-2 논문. 2.1절(WebText), 2.3절과 표 2(LayerNorm 위치, 네 가지 모델 크기), 3.6절($k = 2$ 를 쓴 요약 실험)
- Alec Radford 등, [Improving Language Understanding by Generative Pre-Training](https://cdn.openai.com/research-covers/language-unsupervised/language_understanding_paper.pdf) —
  GPT-1 논문. 4.1절의 학습하는 position embedding, GELU, warmup 2,000 step, cosine schedule
- Ofir Press, Lior Wolf, [Using the Output Embedding to Improve Language Models](https://arxiv.org/abs/1608.05859) — 입력 embedding 과 출력 행렬을
  묶는 weight tying 을 제안한 논문
- OpenAI [gpt-2 공개 구현](https://github.com/openai/gpt-2/blob/master/src/model.py) — 입력 embedding `wte` 를 출력 logit 계산에 다시 쓰는 weight tying
- Ilya Loshchilov, Frank Hutter, [Decoupled Weight Decay Regularization](https://arxiv.org/abs/1711.05101) — Adam 에서 L2 regularization 과
  weight decay 가 다르다는 점과 AdamW
- Dan Hendrycks, Kevin Gimpel, [Gaussian Error Linear Units (GELUs)](https://arxiv.org/abs/1606.08415) — GELU 의 정의와 ReLU 와의 비교
- Jared Kaplan 등, [Scaling Laws for Neural Language Models](https://arxiv.org/abs/2001.08361) — 1.2절(parameter 수·데이터 양·계산량에 따른
  loss 의 거듭제곱 식), 2.1절(model size 의 정의), 3.2절(embedding parameter 를 뺀 수와 loss 의 관계)
- Anthony Brohan 등, [RT-2](https://arxiv.org/abs/2307.15818) — 3.2절(행동을 token 으로 바꾸는 방법과 가장 덜 쓰이는 token 256 개), 3.3절(실행 주기),
  표 8(모델 크기와 학습 방법에 따른 성공률)
- Moo Jin Kim 등, [OpenVLA](https://arxiv.org/abs/2406.09246) — 3.2절(Llama tokenizer 의 token 256 개를 대신 쓰는 방법), 3.4 ~ 3.5절(학습
  epoch·learning rate·메모리·실행 주기), 5.4절(8-bit·4-bit quantization 실험)
- [karpathy/nanoGPT](https://github.com/karpathy/nanoGPT) — README 의 Tiny Shakespeare 결과(validation loss 1.4697)와 GPT-2 네 모델의 OpenWebText loss 표
- Andrej Karpathy, [Let's build GPT: from scratch, in code, spelled out.](https://www.youtube.com/watch?v=kCc8FmEb1nY) — Tiny Shakespeare 로 글자 단위 GPT 를
  만들어 학습시키는 영상. 입력을 한 칸 밀어 정답을 만드는 대목과 causal mask 대목이 이 강의의 앞 절들과 같은 내용
- Andrej Karpathy, [Let's reproduce GPT-2 (124M)](https://www.youtube.com/watch?v=l8pRSuU81PU) — GPT-2 124M 을 다시 학습시키며 parameter 수, weight tying,
  AdamW, warmup 과 cosine decay 를 다루는 영상
- Jay Alammar, [The Illustrated GPT-2](https://jalammar.github.io/illustrated-gpt2/) — decoder-only 구조와 한 token 씩의 생성을 그림으로 따라가는 글
