---
id: tokenizer
title: BPE Tokenizer
branch: language
requires: [linear-regression]
hours: 2
summary: text 를 token id 열로 바꾸는 BPE 의 학습·encode·decode, vocabulary 크기와 한국어의 token 수, 로봇 행동을 token 으로 바꾸는 256 bin 방식과 FAST 를 다룹니다.
papers:
  - title: "A New Algorithm for Data Compression"
    authors: Philip Gage
    year: 1994
    url: http://www.derczynski.com/papers/archive/BPE_Gage.pdf
  - title: "Neural Machine Translation of Rare Words with Subword Units"
    authors: Rico Sennrich, Barry Haddow, Alexandra Birch
    year: 2016
    url: https://arxiv.org/abs/1508.07909
  - title: "Language Models are Unsupervised Multitask Learners"
    authors: Alec Radford, Jeffrey Wu, Rewon Child, David Luan, Dario Amodei, Ilya Sutskever
    year: 2019
    url: https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf
  - title: "OpenVLA: An Open-Source Vision-Language-Action Model"
    authors: Moo Jin Kim et al.
    year: 2024
    url: https://arxiv.org/abs/2406.09246
  - title: "FAST: Efficient Action Tokenization for Vision-Language-Action Models"
    authors: Karl Pertsch et al.
    year: 2025
    url: https://arxiv.org/abs/2501.09747
---

# BPE Tokenizer

```animation
tokenizer-intro
```

로봇에게 "빨간 컵을 집어." 라고 지시하면, 지시를 읽는 language model(다음에 올 글자를 예측하는 식으로 글을 읽고 쓰는 모델)은 이 문장을 먼저 숫자 몇 개로 바꾼 뒤에 입력으로 씁니다.
GPT-2 의 규칙으로 바꾸면 영어 "Pick up the red cup." 은 숫자 6 개인데, 같은 뜻의 한국어 문장은 18 개가 됩니다. 같은 지시인데 한국어에는
왜 숫자가 세 배나 필요할까요?

문장을 숫자로 바꾸는 규칙은 학습 text 에서 자주 붙어 나오는 조각 쌍을 하나씩 합쳐 가며 만드는데, 이 방법이 BPE(byte pair encoding)입니다.
GPT-2 가 쓰는 조각 50,257 개 가운데 50,000 개가 이렇게 만들어졌고, 학습 text 에서 영어가 아닌 페이지를 걸러 냈던 만큼(논문 3.7 절) 영어 조각이 많이 생겼습니다. 같은
방법을 로봇 행동에도 써서, FAST 논문의 FAST tokenizer 는 두 팔 로봇이 1 초 동안 보내는 행동 숫자 700 개를 평균 53 개로 줄였습니다.

## 숫자 열로 바꾼 text

모델이 하는 일은 입력에 숫자를 곱하고 더하는 계산입니다. 직선 모델 $\hat y = wx + b$ 는 입력 $x$ 가 2 V 같은 숫자여야 계산할 수 있습니다.
문장을 읽고 로봇이 할 일을 정하는 큰 모델도 안에서는 곱하기와 더하기만 하므로, "빨간 컵" 이라는 글자를 그대로 넣을 수는 없습니다. 그래서
글자를 다루는 모델은 모두 첫 단계에서 문장을 숫자 열로 바꾸고, 계산이 끝나면 나온 숫자 열을 다시 글자로 되돌립니다. 사람이 읽는 글자로 된 데이터는
text 라고 부릅니다.

컴퓨터는 원래 글자마다 번호를 정해 두고 그 번호를 저장합니다. 이 약속을 문자 코드라고 하는데, 영어용 문자 코드 ASCII 에서는 "cat" 의
세 글자 c, a, t 가 각각 99, 97, 116 번이고 공백은 32 번입니다. 공백은 눈에 보이지 않아서 여기서는 ␣ 기호로 적습니다.

![문자 코드는 글자마다 정해 둔 번호다. "cat" 은 99, 97, 116 세 숫자로 저장된다](figures/char-codes.svg)

컴퓨터의 기억 장치는 0 부터 255 까지의 정수 하나를 담는 칸을 단위로 쓰는데, 이 칸이 **byte** 입니다. ASCII 번호는 모두 127 이하라서 영어
글자 하나는 byte 하나에 들어갑니다. 한글·한자·emoji 까지 합치면 글자는 256 가지보다 훨씬 많으므로, 세계의 글자에 번호를 붙인 Unicode 로
번호를 정하고 그 번호를 UTF-8 이라는 규칙으로 byte 1 ~ 4 개에 나눠 적습니다.

| 글자 | Unicode 번호 | UTF-8 byte | byte 수 |
| --- | --- | --- | --- |
| h | 104 | 104 | 1 |
| é | 233 | 195 169 | 2 |
| 안 | 50504 | 236 149 136 | 3 |
| 🙂 | 128578 | 240 159 153 130 | 4 |

![UTF-8 은 글자 하나를 byte 1 ~ 4개로 적는다. 첫 byte 의 크기를 보면 그 글자가 byte 몇 개짜리인지 알 수 있다](figures/utf8-bytes.svg)

한글 음절의 Unicode 번호는 44032 ~ 55203 사이이고, 이 범위의 번호는 UTF-8 에서 모두 3 byte 가 됩니다. 영어 글자가 1 byte 인 데 비해 한글은
한 글자에 3 byte 를 쓰므로, 한국어 문장은 글자 수가 적어도 byte 수는 같은 뜻의 영어 문장과 비슷해집니다. 어떤 text 든 UTF-8 로 바꾸면 0 ~
255 사이의 숫자 열이 되므로 tokenizer 는 이 byte 열에서 출발합니다.

<details><summary><b>심화: bit 와 byte, UTF-8 의 3 byte 계산</b></summary>

컴퓨터의 기억 장치는 켜짐(1)과 꺼짐(0)만 구분하는 작은 스위치로 되어 있고, 이 스위치 하나가 bit(binary digit)입니다. bit 8 개를 묶은 것이
byte 이고, 8 자리에는 왼쪽부터 128, 64, 32, 16, 8, 4, 2, 1 의 값이 정해져 있어서 켜진 자리의 값을 더한 수가 byte 의 값입니다. a 의 97 은
$64 + 32 + 1$ 이라서 세 자리를 켭니다. 모두 켜면 $128 + 64 + \dots + 1 = 255$ 이고, 경우의 수는 $2^8 = 256$ 가지입니다.

![byte 하나는 스위치 8개다. 켜진 자리의 값을 더한 수가 byte 의 값이고, 0 부터 255 까지 256 가지다](figures/byte-bits.svg)

UTF-8 byte 열에는 글자 사이의 구분 표시가 없지만, 첫 byte 의 크기로 글자의 길이를 알 수 있습니다.

| 첫 byte 범위 | 뜻 |
| --- | --- |
| 0 ~ 127 | 혼자 글자 하나 |
| 192 ~ 223 | 2 byte 글자의 시작 |
| 224 ~ 239 | 3 byte 글자의 시작 |
| 240 ~ 247 | 4 byte 글자의 시작 |
| 128 ~ 191 | 앞 글자에 이어지는 byte |

이어지는 byte 는 128 ~ 191 이라서 128 을 빼면 0 ~ 63 의 64 가지 수를 담습니다. 그래서 3 byte 글자는 Unicode 번호를 4096($64 \times 64$)
짜리 묶음 몇 개, 64 짜리 묶음 몇 개, 나머지로 나눕니다. 4096 짜리 묶음 수에는 224 를 더해 첫 byte 에 적고, 64 짜리 묶음 수와 마지막 나머지에는 각각 128 을 더해
뒤의 두 byte 에 적습니다. "안" 의 번호 50504 를 이렇게 나누면 아래와 같습니다.

| 단계 | 계산 | 결과 |
| --- | --- | --- |
| 4096 짜리 묶음 수 | $50504 \div 4096$ 의 몫 | 12 (나머지 1352) |
| 64 짜리 묶음 수 | $1352 \div 64$ 의 몫 | 21 (나머지 8) |
| 첫째 byte | $224 + 12$ | 236 |
| 둘째 byte | $128 + 21$ | 149 |
| 셋째 byte | $128 + 8$ | 136 |

![안 의 Unicode 번호 50504 를 4096 짜리, 64 짜리, 1 짜리 묶음으로 나눠 236, 149, 136 세 byte 로 적는 계산](figures/utf8-split.svg)

"가"(44032)는 $44032 \div 4096$ 의 몫이 10 이고 나머지가 3072 인데, $3072 \div 64 = 48$ 로 나누어떨어져서 byte 는 234, 176, 128 입니다.
"하"(54616)는 몫이 13 이고 나머지가 1368 입니다. $1368 \div 64$ 는 몫이 21 이고 나머지가 24 라서 byte 는 237, 149, 152 입니다.

</details>

**확인 문제.** "안h" 를 UTF-8 로 적으면 byte 가 몇 개일까요?

<details><summary>답 보기</summary>

1. "안" 은 한글 음절이라 3 byte(236, 149, 136)입니다
2. h 는 ASCII 번호 104 가 그대로 byte 하나입니다
3. 답: $3 + 1 = 4$ 개(236, 149, 136, 104)입니다

</details>

## token 과 vocabulary

UTF-8 byte 열을 그대로 모델에 넣을 수도 있지만, 모델이 읽는 단위를 byte 보다 크게 잡을 수도 있습니다. text 를 모델이 읽는 단위로 자른 조각
하나를 **token** 이라고 합니다. 쓸 수 있는 token 을 모두 모아 번호를 붙인 목록은 **vocabulary** 이고, vocabulary 안에서 token 에 붙은
번호는 **token id** 입니다. text 를 token id 열로 바꾸는 일은 encode 이고 token id 열을 text 로 되돌리는 일은 decode 인데, 이 두 일을 하는
프로그램이 tokenizer 입니다.

가장 단순한 vocabulary 는 byte 256 개를 그대로 token 으로 쓰고 byte 값을 token id 로 쓰는 것입니다. 이 vocabulary 로 "cat hat" 을 자르면
token 7 개 c, a, t, ␣, h, a, t 가 되고 id 열은 99, 97, 116, 32, 104, 97, 116 입니다. token 이 이어진 열을 sequence 라고 하고 그 안의 token
개수를 sequence 길이라고 하는데, "cat hat" 은 이 vocabulary 에서 sequence 길이가 7 입니다.

![tokenizer 의 일. text 를 token 으로 자르고 token 마다 vocabulary 의 번호(token id)를 붙인다(encode). decode 는 반대 방향이다](figures/tokenize-flow.svg)

encode 했다가 decode 하면 처음 text 가 그대로 나와야 합니다. 이 성질이 깨지면 모델이 쓴 답을 사람이 읽을 수 없기 때문입니다.

## 자르는 단위

token 을 얼마나 크게 잡느냐에 따라 vocabulary 크기와 sequence 길이가 반대로 움직입니다. 영어 단어 unbelievable 을 글자, 단어, subword
(단어보다 작고 글자보다 큰 조각) 단위로 자르면 아래와 같습니다.

| 단위 | unbelievable 을 자른 결과 | token 수 | vocabulary 크기 |
| --- | --- | --- | --- |
| 글자 | u n b e l i e v a b l e | 12 | 글자 종류 수 (영어는 100 개 안팎) |
| 단어 | unbelievable | 1 | 단어 종류 수 (수만 ~ 수십만) |
| subword | un bel iev able | 4 | 정하기 나름 (GPT-2 는 50,257) |

![unbelievable 을 글자·단어·subword 단위로 자른 결과. 단위가 작을수록 token 이 많아지고, 클수록 vocabulary 가 커진다](figures/unit-compare.svg)

글자 단위는 vocabulary 가 작은 대신 sequence 가 깁니다. 모델은 token 마다 계산을 하므로 token 이 많을수록 계산이 늘고, 모델이 한 번에 읽을
수 있는 token 수의 한도인 context 길이 안에 담는 내용도 줄어듭니다.

단어 단위는 sequence 가 짧지만 vocabulary 가 아주 커지고, vocabulary 에 없는 단어를 다루지 못합니다. 모델 안에는 token id 마다 학습해 둔 숫자 묶음(embedding)이 한 줄씩 들어 있어서, vocabulary 는 학습 전에 한 번 만들어 고정합니다.

단어 단위 vocabulary 는 보통 자주 나온 단어 수만 개만 담습니다. 그래서 오타 "unbelievabel" 이나 새로 생긴 말은 번호가 없어 "모르는 단어" 를 뜻하는 특별한 token `<unk>`(unknown) 하나로 바뀝니다. 서로 다른 모르는 단어가 모두 같은 `<unk>` 가 되므로, decode 해도 원래 단어를 되살릴 수 없습니다.

subword 단위에서는 자주 나오는 단어가 통째로 token 하나가 되고, 드문 단어는 자주 나오는 조각 몇 개로 나뉩니다. 위 표의 un, bel, iev, able
은 GPT-2 의 tokenizer 가 실제로 자른 결과이고, 오타 unbelievabel 도 un, bel, iev, abel 의 4 개로 잘려서 `<unk>` 가 생기지 않습니다.

GPT-2 는 subword 를 찾는 출발점으로 byte 256 개를 vocabulary 에 먼저 넣었습니다. GPT-2 논문에 따르면 Unicode 글자를 출발점으로 삼으면 기본
vocabulary 만 13만 개가 넘지만, byte 에서 시작하면 256 개로 충분합니다. 어떤 text 든 byte 열이 되므로 처음 보는 단어나 한글·emoji 가 나와도
최악의 경우 byte 하나하나가 token 이 될 뿐 `<unk>` 는 생기지 않습니다.

> **오해** token 은 단어와 같은 말입니다.
>
> **사실** token 은 tokenizer 가 정한 조각일 뿐입니다. unbelievable 은 단어 하나지만 GPT-2 에서는 token 4 개이고, 앞에 공백이 붙은 "␣unbelievable" 은 GPT-2 에서 token 1 개입니다.

**확인 문제.** "hello world"(공백 포함)를 글자 단위로 자르면 token 이 몇 개이고, 단어 단위로 자르면 몇 개일까요?

<details><summary>답 보기</summary>

| 단위 | 자른 결과 | token 수 |
| --- | --- | --- |
| 글자 | h, e, l, l, o, ␣, w, o, r, l, d | 11 |
| 단어 (공백을 경계로) | hello, world | 2 |

</details>

## BPE 학습

### 쌍과 merge

subword vocabulary 를 데이터에서 찾는 방법 가운데 하나가 BPE 입니다. BPE 는 원래 1994 년 Philip Gage 가 발표한 압축 방법인데, 파일에서
가장 자주 나오는 이웃한 byte 쌍을 쓰이지 않던 byte 하나로 바꾸기를 되풀이해 파일 크기를 줄였습니다. 2016 년 Sennrich 등이 같은 절차로 번역
모델의 subword vocabulary 를 만들었고, 2019 년 GPT-2 는 byte 에서 시작하는 BPE 를 tokenizer 로 썼습니다.

BPE 는 sequence 에서 바로 옆에 붙은 두 token 을 쌍으로 보고, 쌍마다 몇 번 나오는지(빈도)를 셉니다. "abab" 의 token a, b, a, b 에는 이웃한
자리가 세 군데라서 (a, b) 는 2 번 나오고 (b, a) 는 1 번 나옵니다. (a, b) 와 (b, a) 는 순서가 달라서 다른 쌍입니다. 학습은 byte vocabulary
에서 시작해 아래 세 단계를 정한 횟수만큼 되풀이합니다.

1. 지금 sequence 에서 쌍마다 빈도를 셉니다
2. 빈도가 가장 큰 쌍에 새 token id 를 붙입니다. 새 id 는 256, 257, 258, … 순서로 늘고, 새 token 은 두 token 을 이어 붙인 것입니다
3. sequence 에서 그 쌍이 나오는 자리를 모두 새 token 하나로 바꿉니다

두 token 을 하나로 합치는 이 일을 **merge** 라고 합니다. merge 를 한 번 할 때마다 vocabulary 에는 token 이 하나 늘고, sequence 는 바뀐 자리
수만큼 짧아집니다. 그래서 몇 번 merge 할지는 원하는 vocabulary 크기로 정하는데, vocabulary 를 259 로 만들려면 $259 - 256 = 3$ 번 합니다.
Sennrich 논문에서도 merge 횟수는 이 알고리즘에서 사람이 정해 주는 유일한 설정값(hyperparameter)입니다.

### 손 계산

학습에 쓰는 text 묶음을 corpus 라고 하는데, corpus 가 "cat hat cat that" 한 줄이고 vocabulary 를 259 로 만든다고 해 봅시다. 처음에는 byte
하나가 token 하나라서 sequence 가 c a t ␣ h a t ␣ c a t ␣ t h a t 의 16 개입니다. 이웃한 자리 15 군데의 쌍을 세면 아래와 같습니다.

| 쌍 | 나오는 자리 | 빈도 |
| --- | --- | --- |
| (c, a) | **ca**t, **ca**t | 2 |
| (a, t) | c**at**, h**at**, c**at**, th**at** | 4 |
| (t, ␣) | ca**t␣**, ha**t␣**, ca**t␣** | 3 |
| (h, a) | **ha**t, t**ha**t | 2 |
| (␣, h), (␣, c), (␣, t), (t, h) | 각 한 자리 | 1 씩 |

![cat hat cat that 의 첫 회차 쌍 빈도. (a, t) 가 4번으로 가장 많다](figures/pair-count.svg)

빈도를 모두 더하면 $2 + 4 + 3 + 2 + 4 \times 1 = 15$ 로 이웃한 자리 수와 같습니다. 가장 많은 (a, t) 에 id 256 을 붙여 at 이라고 적고 네
자리를 바꾸면 c at ␣ h at ␣ c at ␣ t h at 의 $16 - 4 = 12$ 개가 됩니다. 바뀐 sequence 에서 다시 세면 (at, ␣) 가 3 번으로 가장 많고, 그다음
회차에는 (c, at␣) 가 2 번으로 가장 많습니다.

| 회차 | 고른 쌍 | 빈도 | 새 id | 새 token | sequence 길이 |
| --- | --- | --- | --- | --- | --- |
| 1 | (a, t) | 4 | 256 | at | 16 → 12 |
| 2 | (at, ␣) | 3 | 257 | at␣ | 12 → 9 |
| 3 | (c, at␣) | 2 | 258 | cat␣ | 9 → 7 |

![cat hat cat that 의 byte 16개가 merge 세 번으로 token 7개가 되는 과정](figures/bpe-merges.svg)

회차마다 앞 회차에서 만든 token 이 다음 회차의 쌍 안에 들어가 at, at␣, cat␣ 처럼 점점 긴 token 이
됩니다. 그림의 파란 칸은 그 회차에 새로 합쳐진 token 입니다. 학습이 끝나면 어떤 쌍을 어떤 순서로 합쳤는지 적은 merge 목록과, id 마다 어떤 byte 를 뜻하는지 적은 vocabulary 가 남습니다.

| 순서 | merge | 새 id | 새 token 의 byte |
| --- | --- | --- | --- |
| 1 | (97, 116) = (a, t) | 256 | 97 116 = at |
| 2 | (256, 32) = (at, ␣) | 257 | 97 116 32 = at␣ |
| 3 | (99, 257) = (c, at␣) | 258 | 99 97 116 32 = cat␣ |

vocabulary 는 byte 256 개(id 0 ~ 255)에 이 세 token 을 더한 259 개입니다. id 258 은 99 와 257 로 풀리고, 257 은 다시 256 과 32 로 풀리며,
256 은 97 과 116 으로 풀립니다. 이렇게 모든 token 은 결국 byte 몇 개가 됩니다.

<details><summary><b>심화: 2·3회차의 쌍 표, 빈도가 같은 쌍, 같은 글자가 이어지는 자리</b></summary>

2회차의 sequence c at ␣ h at ␣ c at ␣ t h at 에서는 at 이 token 하나라서 (c, a) 같은 쌍이 없어지고 (c, at) 처럼 새 token 이 든 쌍이
생깁니다.

| 2회차 쌍 | 빈도 | 3회차 쌍 | 빈도 |
| --- | --- | --- | --- |
| (c, at) | 2 | (c, at␣) | 2 |
| (at, ␣) | 3 | (at␣, h) | 1 |
| (␣, h) | 1 | (h, at␣) | 1 |
| (h, at) | 2 | (at␣, c) | 1 |
| (␣, c) | 1 | (at␣, t) | 1 |
| (␣, t) | 1 | (t, h) | 1 |
| (t, h) | 1 | (h, at) | 1 |

2회차의 마지막 at 은 뒤에 공백이 없어서 at␣ 가 되지 않고 그대로 남습니다.

빈도가 가장 큰 쌍이 둘 이상이면 어느 쪽을 고를지 규칙으로 미리 정해 둬야 같은 corpus 로 학습할 때마다 같은 결과가 나옵니다. 여기서는
text 앞쪽에서 먼저 나온 쌍을 고르는 규칙을 쓰는데, 구현마다 규칙은 달라도 하나로 정해져 있기만 하면 됩니다. corpus "banana bandana"(14
byte)로 해 보면 1회차에는 (a, n) 이 4 번으로 가장 많아 id 256 인 an 이 생깁니다. 2회차에는 (b, an) 과 (an, a) 가 똑같이 2 번이라 먼저 나온
(b, an) 을 골라 257 인 ban 을 만들고, 3회차에는 (an, a) 가 2 번으로 가장 많아 258 인 ana 를 만듭니다. 그러면 sequence 는 ban ana ␣ ban d
ana 의 6 개가 됩니다.

![banana bandana 의 byte 14개가 merge 세 번으로 token 6개가 되는 과정. 두 번째 회차에는 횟수가 같은 쌍이 둘이라 먼저 나온 쌍을 고른다](figures/banana-merges.svg)

같은 글자가 셋 이상 이어지면 줄어드는 token 수가 빈도보다 작습니다. "aaa" 에서 (a, a) 의 빈도는 2 입니다. 그런데 왼쪽부터 바꾸면 앞의 a a 가
256 이 되고 남은 a 는 짝이 없어서, 바뀌는 자리는 하나뿐입니다. 가운데 a 가 두 쌍에 함께 세어졌지만 한 번만 합쳐질 수 있기 때문입니다. 그래서
줄어드는 token 수는 빈도가 아니라 실제로 바뀐 자리 수입니다. "aaaa" 도 빈도는 3 이지만 aa aa 로 두 자리만 바뀝니다.

</details>

**확인 문제.** corpus "ab ab abc" 의 첫 회차에서 빈도가 가장 큰 쌍은 무엇일까요? merge 한 뒤 sequence 는 token 몇 개일까요?

<details><summary>답 보기</summary>

1. token 은 a b ␣ a b ␣ a b c 의 9 개입니다
2. 쌍은 (a, b) 3, (b, ␣) 2, (␣, a) 2, (b, c) 1 이라서 (a, b) 가 가장 많습니다
3. 세 자리를 256 하나로 바꾸면 $9 - 3 = 6$ 개(ab ␣ ab ␣ ab c)입니다

</details>

## encode 와 decode

### encode

학습이 끝나면 처음 보는 text 도 token 으로 바꿀 수 있어야 합니다. encode 는 text 를 UTF-8 byte 열로 바꾼 다음, merge 목록을 배운 순서대로
하나씩 적용합니다. 각 merge 는 그 쌍이 나오는 자리를 왼쪽부터 모두 바꾸고, 적용할 자리가 없으면 넘어갑니다. 아래는 앞에서 배운 merge 세 개로
학습 corpus 에 없던 "that cat" 을 encode 한 과정입니다.

| 단계 | 적용한 merge | sequence | token 수 |
| --- | --- | --- | --- |
| 시작 | 없음 | t h a t ␣ c a t | 8 |
| 1 | (a, t) → 256 | t h at ␣ c at | 6 |
| 2 | (at, ␣) → 257 | t h at␣ c at | 5 |
| 3 | (c, at␣) → 258 | 바뀌는 자리 없음 | 5 |

![that cat 을 학습한 merge 세 개로 encode 하는 과정. 배운 순서대로 merge 를 적용해 byte 8개가 token 5개가 된다](figures/encode-steps.svg)

3 단계에서는 문장 끝의 cat 뒤에 공백이 없어서 c 다음에 at␣ 가 아니라 at 이 오므로 merge 3 이 적용되지 않습니다. 결과 id 열은 116, 104, 257,
99, 256 입니다.

merge 를 배운 순서와 다르게 적용하면 결과가 달라집니다. "cat␣" 을 배운 순서로 encode 하면 token 하나(cat␣)가 됩니다. 반대로 3 → 2 → 1 순서로
적용하면 merge 3 이 쓸 at␣ 도, merge 2 가 쓸 at 도 아직 없어서 merge 1 만 적용되고, 결과는 c at ␣ 의 3 개입니다.

"cat dog" 처럼 학습 corpus 에 없던 글자가 나와도 encode 는 실패하지 않습니다. d, o, g 가 든 merge 는 하나도 없으므로 그 byte 는 byte token
그대로 남고, 결과는 258, 100, 111, 103 입니다.

### decode

decode 는 id 마다 vocabulary 에서 byte 를 찾아 이어 붙인 뒤 UTF-8 규칙으로 글자로 읽습니다. 116, 104, 257, 99, 256 은 116 / 104 / 97 116 32
/ 99 / 97 116 으로 풀리고, 이어 붙인 byte 열 116 104 97 116 32 99 97 116 이 "that cat" 입니다.

byte 에서 시작하는 BPE 는 쌍을 byte 단위로 세기 때문에, 한 글자의 byte 가운데 일부만 합친 token 도 만듭니다. GPT-2 는 "하" 를 47991 과 246 두 token 으로 자르는데, 47991 은 "하" 의 세 byte 237, 149, 152 가운데 앞의 237, 149 만 담고 있고 246 은 나머지 byte 152 하나입니다.

앞에서는 byte 값을 그대로 id 로 쓴다고 했지만, GPT-2 는 byte 256 개에 다른 순서로 번호를 붙입니다. 글자로 보이는 byte 188 개(ASCII 33 ~ 126 등)에 id 0 ~ 187 을 먼저 주고, 나머지 68 개에 188 ~ 255 를 줍니다. byte 152 앞에는 나머지 byte 중 0 ~ 32 의 33 개와 127 ~ 151 의 25 개가 있어서 id 는 $188 + 33 + 25 = 246$ 입니다.

이 token 만 decode 하면 3 byte 글자가 끝나지 않아 "읽을 수 없는 글자" 를 뜻하는 � 가 나오고, 152 를 담은 다음 token 과 이어 붙여야 "하" 가 완성됩니다. language model 은 token 을 하나씩 이어서 출력하므로, 한국어 답을 token 이 나올 때마다 화면에 바로 보여 주는 프로그램은 잠깐 � 를 보였다가 다음 token 이 나온 뒤 글자를 고칩니다.

**확인 문제.** 같은 merge 세 개로 "chat" 을 encode 하면 token id 열은 무엇일까요? (c 는 99, h 는 104)

<details><summary>답 보기</summary>

1. byte 는 c h a t 입니다
2. merge 1 (a, t) 로 c h at 이 됩니다
3. at 뒤에 공백이 없어서 merge 2·3 은 적용되지 않습니다
4. 답: 99, 104, 256

</details>

## pre-tokenization 과 special token

### pre-tokenization

앞의 학습에서 만든 at␣ 와 cat␣ 는 단어의 끝 글자와 그 뒤의 공백이 한 token 으로 합쳐진 것입니다. GPT-2 논문에 따르면 byte 열에 BPE 를 그대로 쓰면 "dog."
"dog!" "dog?" 처럼 같은 dog 가 뒤의 문장부호마다 다른 token 이 되어 vocabulary 자리를 낭비합니다. 그래서 GPT-2 는 BPE 를 하기 전에 text 를
단어·숫자·기호 조각으로 먼저 나누고, merge 가 조각 경계를 넘지 못하게 했습니다. BPE 앞에서 하는 이 나누기가 **pre-tokenization** 입니다.

| 조각 종류 | 예 |
| --- | --- |
| 영어 축약 부분 | 's, 'll, 're |
| 앞의 공백 하나 + 이어지는 글자(한글 포함) | Hello, ␣world, 안녕 |
| 앞의 공백 하나 + 이어지는 숫자 | ␣123 |
| 앞의 공백 하나 + 이어지는 기호 | !!, ␣. |
| 그 밖의 공백 | 공백 여러 개, 줄바꿈 |

"dog. dog! dog?" 는 dog, ., ␣dog, !, ␣dog, ? 로 잘려 dog 와 문장부호가 서로 다른 조각이 됩니다. 공백은 대부분 다음 단어의 앞에 붙고 문장
가운데 단어는 거의 늘 앞에 공백이 붙은 조각으로 나오므로, GPT-2 의 vocabulary 에는 "␣unbelievable" 처럼 공백이 앞에 붙은 단어가 통째로
많습니다.

![pre-tokenization. cat hat cat that 을 단어 조각 넷으로 먼저 나누면 조각 경계를 넘는 쌍(빨강)은 세지 않는다](figures/pretokenize.svg)

pre-tokenization 을 하면 쌍은 조각 안에서만 셉니다. cat hat cat that 은 cat, ␣hat, ␣cat, ␣that 의 네 조각이 되고, 조각 사이에 걸친 (t, ␣) 3 번은 세지 않습니다.

학습은 이렇게 진행됩니다. 1회차에는 (a, t) 가 4 번으로 가장 많아 at 이 생깁니다. 2회차에는 (c, at) 과 (h, at) 이 2 번으로 같은데, 빈도가 같으면 text 에서 먼저 나온 쌍을 고르기로 해서 (c, at) 으로 cat 을 만듭니다. 3회차에는 (h, at) 이 2 번으로 가장 많아 hat 이 생깁니다. 결과가 at, cat, hat 이라서 단어 뒤에 공백을 붙인 token 이 생기지 않습니다.

다만 조각 경계를 넘는 merge 를 막는 만큼 압축은 조금 덜 됩니다. Tiny Shakespeare(Shakespeare 희곡을 모은 약 110만 byte 의 영어 text)의 앞
90% 로 학습하고 뒤 10% 로 재면, vocabulary 512 에서 token 하나에 담기는 평균 byte 는 pre-tokenization 없이 1.94 이고 pre-tokenization 을 하면 1.88 입니다.

<details><summary><b>심화: 같은 조각의 횟수를 곱해 세는 학습</b></summary>

pre-tokenization 을 하면 "␣the" 처럼 같은 조각이 corpus 에 수없이 되풀이되므로, 학습할 때는 조각마다 몇 번 나왔는지만 세어 두고 조각 안의
쌍 빈도에 그 횟수를 곱해 더합니다. Sennrich 논문도 단어마다 빈도를 곱해 세는 이 방식을 썼습니다. 아래는 단어 다섯 종류로 된 corpus 입니다.

| 조각 | hug | pug | pun | bun | hugs |
| --- | --- | --- | --- | --- | --- |
| 나온 횟수 | 10 | 5 | 12 | 4 | 5 |

| 쌍 | 들어 있는 조각 | 계산 | 빈도 |
| --- | --- | --- | --- |
| (h, u) | hug, hugs | $10 + 5$ | 15 |
| (u, g) | hug, pug, hugs | $10 + 5 + 5$ | 20 |
| (p, u) | pug, pun | $5 + 12$ | 17 |
| (u, n) | pun, bun | $12 + 4$ | 16 |
| (b, u) | bun | $4$ | 4 |
| (g, s) | hugs | $5$ | 5 |

(u, g) 가 20 으로 가장 커서 id 256 인 ug 가 생깁니다. 2회차에는 pug 의 u 가 ug 안으로 들어가서, (p, u) 는 pun 에서만 나오므로 12 로 줄어듭니다.
이때 가장 큰 쌍은 16 인 (u, n) 이라서 257 인 un 이 생기고, 3회차에는 (h, ug) 가 15 로 가장 커서 258 인 hug 가 생깁니다.

| 회차 | 고른 쌍 | 빈도 | corpus 전체 token 수 |
| --- | --- | --- | --- |
| 시작 | | | $3 \times 10 + 3 \times 5 + 3 \times 12 + 3 \times 4 + 4 \times 5 = 113$ |
| 1 | (u, g) | 20 | $113 - 20 = 93$ |
| 2 | (u, n) | 16 | $93 - 16 = 77$ |
| 3 | (h, ug) | 15 | $77 - 15 = 62$ |

이 예에는 같은 글자가 이어지는 자리가 없어서 빈도만큼 token 이 줄어듭니다.

</details>

### special token

GPT-2 의 학습 데이터에는 문서 여러 개가 이어 붙어 있어서, GPT-2 는 문서와 문서 사이에 `<|endoftext|>` 라는 표시를 넣었습니다. 이처럼 text
에서 배우지 않고 미리 정해 vocabulary 에 넣어 두는 token 을 **special token** 이라고 합니다. `<|endoftext|>` 를 보통 text 처럼 다루면
pre-tokenization 이 `<|`, endoftext, `|>` 같은 여러 조각으로 잘라 버리므로, encode 는 조각내기 전에 special token 을 먼저 떼어 내고 그 자리를
정해 둔 id 하나로 바꿉니다.

![encode 의 세 단계: special token 분리, GPT-2 정규식으로 조각내기, 조각마다 byte 에 merge 를 적용해 id 로 바꾸기](figures/encode-pipeline.svg)

예를 들어 "Hello world's" 는 pre-tokenization 으로 Hello, ␣world, 's 세 조각이 되고, 조각마다 merge 를 적용하면 id 15496, 995, 338 이 됩니다. `<|endoftext|>` 는 merge 를 거치지 않고 id 50256 하나가 됩니다.

GPT-2 의 vocabulary 크기 $V$ 는 처음 넣은 byte 256 개, merge 횟수 $M$, special token 개수 $S$ 의 합입니다.

$$
V = 256 + M + S
$$

GPT-2 는 merge 를 50,000 번 했고 special token 이 하나라서 $256 + 50000 + 1 = 50257$ 이며, 마지막 번호 50256 이 `<|endoftext|>` 입니다.

**확인 문제.** special token 2 개를 두고 vocabulary 크기를 1000 으로 만들려면 merge 를 몇 번 해야 할까요?

<details><summary>답 보기</summary>

$1000 = 256 + M + 2$ 에서 $M = 1000 - 256 - 2 = 742$ 번입니다.

</details>

## vocabulary 크기

### bytes per token

tokenizer 가 text 를 얼마나 짧은 sequence 로 만드는지는 token 하나에 평균 몇 byte 가 담기는지로 잽니다. text 의 UTF-8 byte 수를 encode 한
token 수로 나눈 값이 **bytes per token** 이고, 클수록 같은 text 가 짧은 sequence 가 됩니다. 앞의 cat hat cat that 은 16 byte 가 token 7 개가
되었으므로 $16 \div 7 \approx 2.29$ 입니다.

merge 를 많이 할수록 긴 token 이 생겨 bytes per token 이 커집니다. 다만 vocabulary 가 커지면 모델이 학습할 숫자도 늘어납니다.

모델은 token id 마다 숫자 768 개(GPT-2 의 가장 작은 모델 기준)를 학습해 두는데, 이 숫자를 id 순서대로 모은 표가 embedding 표입니다. 다음 token 을 고를 때는 vocabulary 의 모든 token 에 점수를 하나씩 계산해 가장 큰 것을 고릅니다. 그래서 vocabulary 가 커지면 표도 커지고 점수 계산도 늘어납니다.

아래 표의 앞 세 행은 GPT-2 의 pre-tokenization 을 쓴 BPE 를 Tiny Shakespeare 의 앞 90% 로 학습하고, 학습에 쓰지 않은 뒤 10% 에서 잰 값입니다. merge 는 학습 text 에 맞춰 만들어지므로, 학습 text 로 재면 실제로 쓸 때보다 좋게 나옵니다. 마지막 행은 GPT-2 가 원래 쓰는 tokenizer 로 같은 뒤 10% 를 잰 값입니다.

| vocabulary 크기 | merge 횟수 | bytes per token | embedding 표의 숫자 (vocabulary × 768) |
| --- | --- | --- | --- |
| 256 (byte 만) | 0 | 1.00 | 약 20만 |
| 512 | 256 | 1.88 | 약 39만 |
| 1024 | 768 | 2.26 | 약 79만 |
| GPT-2 의 50,257 | 50,000 | 3.09 | 약 3,860만 |

![vocabulary 크기를 키울 때 맞바꾸는 두 양. 왼쪽은 bytes per token, 오른쪽은 embedding 표의 숫자 개수](figures/compression.svg)

vocabulary 를 키우면 sequence 는 짧아지지만 embedding 표와 점수 계산이 함께 커집니다. GPT-2 의 가장 작은 모델은 이 표에만 숫자가 $50{,}257 \times 768 = 38{,}597{,}376$ 개 들어가고, 이는 모델 전체 parameter 124,439,808 개의 약 31% 입니다.

또 드물게 나오는 token 은 학습 데이터에서 볼 기회가 적어 잘 배우지 못합니다. GPT-4 의 tokenizer(cl100k_base)는 vocabulary 가 약 10만 개이고 GPT-4o 의 tokenizer(o200k_base)는 약 20만 개라서, 둘 다 GPT-2 보다 큽니다.

### 한국어 text 의 token 수

같은 뜻의 문장도 언어와 tokenizer 에 따라 token 수가 크게 다릅니다. 아래 표는 tiktoken 라이브러리로 센 값입니다.

| 문장 | UTF-8 byte | GPT-2 | GPT-4 | GPT-4o |
| --- | --- | --- | --- | --- |
| Pick up the red cup. | 20 | 6 | 6 | 6 |
| 빨간 컵을 집어. | 21 | 18 | 11 | 9 |
| The cat wore a hat. | 19 | 6 | 6 | 6 |
| 고양이가 모자를 썼다. | 30 | 26 | 13 | 9 |

![같은 뜻의 영어·한국어 문장이 tokenizer 마다 쓰는 token 수](figures/korean-tokens.svg)

"빨간 컵을 집어." 는 글자 수가 영어 문장의 절반도 안 되지만 한글 한 글자가 3 byte 라서 byte 수는 21 대 20 으로 비슷합니다. 그런데 GPT-2 에서 token 은 18 대 6 입니다.

GPT-2 의 학습 text 는 영어가 아닌 페이지를 걸러 낸 것이라(논문 3.7 절) merge 50,000 개 가운데 한국어 byte 쌍을 합친 merge 가 적었을 것이고, 실제로 한국어 byte 는 대부분 합쳐지지 못한 채 byte 하나가 token 하나로 남습니다.

vocabulary 가 크고 한국어를 더 많이 넣어 학습한 tokenizer 는 한국어 쌍을 merge 로 더 많이 배우므로, "고양이가 모자를 썼다." 의 token 이 26 → 13 → 9 로 줄어듭니다. 영어 문장은 세 tokenizer 모두 6 개인데, 이미 단어와 마침표가 하나씩 token 이 되어 있기 때문입니다.

token 이 많으면 같은 지시를 처리하는 데 계산이 더 들고, context 길이 안에 담을 수 있는 지시와 대화도 줄어듭니다. 그래서 한국어 지시를 따르는
로봇에 language model 을 붙일 때는 그 tokenizer 가 한국어 문장을 token 몇 개로 자르는지 먼저 세어 보면 좋습니다.

**확인 문제.** "안녕" 은 6 byte 이고 GPT-2 에서 token 6 개, "hello" 는 5 byte 이고 token 1 개입니다. 각각 bytes per token 은 얼마일까요?

<details><summary>답 보기</summary>

| 문장 | 계산 | bytes per token |
| --- | --- | --- |
| 안녕 | $6 \div 6$ | 1 |
| hello | $5 \div 1$ | 5 |

"안녕" 의 1 은 merge 가 하나도 적용되지 않은 byte vocabulary 와 같은 값입니다.

</details>

## 문맥에 따른 token 의 뜻

뒤의 강의들에서 token 이라는 말은 세 가지 대상을 가리킵니다. 셋 모두 모델이 한 번에 하나씩 읽거나 출력하는 단위이지만, 무엇에서 왔는지와 번호가
있는지가 다릅니다.

![token 의 세 가지 쓰임. text token 은 vocabulary 번호이고, image patch token 은 이미지 조각의 숫자 묶음이며, action token 은 로봇 움직임 값을 칸 번호로 바꾼 것이다](figures/token-meanings.svg)

- text token 은 앞에서 다룬 token 으로, text 를 자른 조각이고 vocabulary 안의 정수 번호 하나로 나타냅니다. GPT-2 에서 "␣cat" 은 3797 번입니다
- image patch token 은 사진을 자른 조각입니다. 이미지를 읽는 모델 [ViT](../vit/README.md) 는 가로세로 224 pixel 인 사진을 16×16 pixel
  조각(patch)으로 잘라 $14 \times 14 = 196$ 개의 token 을 만듭니다. text 는 글자라서 번호를 붙여야 숫자가 되지만, 사진은 처음부터 pixel
  마다 빨강·초록·파랑의 밝기가 숫자로 적혀 있어서 번호로 바꿀 필요가 없습니다. 그래서 조각 안 pixel 의 숫자 $16 \times 16 \times 3 = 768$ 개를
  한 줄로 묶은 vector 가 곧바로 모델에 들어갑니다
- action token 은 로봇 움직임 값의 범위를 나눈 구간(bin)의 번호를 vocabulary 의 token 에 짝지은 것입니다

## action token

사진과 지시문을 보고 로봇 행동을 만드는 모델을 VLA(Vision-Language-Action model)라고 합니다. RT-2 와 OpenVLA 같은 VLA 는 사진과 글을 함께 읽는 language model 인 VLM(vision-language model)을 고쳐 만들었는데, 이 모델은 답을 만들 때 vocabulary 의 token 가운데 하나를 고를 수만 있고 "집게를 3.4 cm 벌린다" 의 3.4 같은 실수를 직접 출력하지 못합니다.

그래서 움직임 값의 범위를 구간(**bin**)으로 나누고, bin 번호마다 vocabulary 의 token 하나를 짝지어 둡니다. 예를 들어 0 ~ 8 cm 를 1 cm 씩 8 개 bin(bin 0 ~ bin 7)으로 나누면 3.4 cm 는 3 이상 4 미만이라 bin 3 입니다. 모델이 bin 3 에 짝지은 token 을 출력하면 그 bin 의 가운데 값인 3.5 cm 로 되돌려 로봇에 보냅니다.

로봇은 일정한 간격(step)마다 행동을 보내고, 아래 표의 행동 숫자는 한 step 에 보내는 숫자의 개수입니다. 표의 모델들은 종료 신호나 모드 같은 discrete 값을 뺀 나머지 값 하나의 범위를 256 개 bin 으로 나눕니다.

| 모델 | 행동 숫자 | bin | bin 번호를 나타내는 방법 |
| --- | --- | --- | --- |
| RT-1 (2022) | 11 개 (팔 7, 이동 base 3, 모드 1) | 256 | vocabulary 를 쓰지 않고, 숫자마다 256 개 bin 가운데 하나의 번호를 직접 고릅니다 |
| RT-2 (2023) | 8 개 (손끝 위치·회전 변화 6, 집게 1, 종료 신호 1) | 256 | backbone(바탕이 되는 language model)마다 다릅니다. PaLI-X 판은 정수 token 을 그대로 쓰고, PaLM-E 판은 가장 드물게 쓰이는 token 256 개를 덮어씁니다 |
| OpenVLA (2024) | 7 개 (손끝 위치·회전 변화 6, 집게 1) | 256 | Llama 2 tokenizer 에서 가장 드물게 쓰이는 token 256 개를 덮어씁니다 |

RT-2 는 VLM 인 PaLI-X 와 PaLM-E 를 각각 고쳐 만들었고, 이 두 모델이 RT-2 의 두 가지 backbone 입니다. RT-2 논문에 따르면 PaLI-X 의 vocabulary 에는 1000 까지의 정수가 각각 token 하나로 들어 있어서, bin 번호를 같은 숫자의 token 으로 씁니다. PaLM-E 에는 이런 token 이 없습니다.

OpenVLA 는 Meta 가 공개한 language model Llama 2 를 바탕으로 만든 VLA 입니다. PaLM-E 판 RT-2 와 OpenVLA 는 action 용 token 256 개를 새로 더하는 대신, vocabulary 에 이미 있는 token 가운데 거의 쓰이지 않는 256 개의 자리를 action 용으로 다시 씁니다. 이를 덮어쓴다고 합니다.

OpenVLA 논문에 따르면 Llama 2 의 tokenizer 가 fine-tuning 때 새로 더할 수 있게 비워 둔 special token 은 100 개뿐이라 256 개에 모자랐습니다. 드물게 쓰이는 token 은 지시문에 거의 나오지 않으므로, action 용으로 바꿔도 지시문을 읽는 데 쓰는 token 은 그대로 남습니다.

OpenVLA 는 bin 을 나눌 범위도 학습 데이터 action 의 최솟값 ~ 최댓값이 아니라 1st ~ 99th quantile 로 잡았습니다. 값을 작은 것부터 늘어놓았을 때 아래에서 1% 위치의 값이 1st quantile 이고 99% 위치의 값이 99th quantile 입니다.

범위를 256 개 bin 으로 똑같이 나누므로 bin 하나의 폭은 범위 ÷ 256 입니다. 예를 들어 값이 대부분 0 ~ 8 cm 인데 가끔 80 cm 가 나오면, 최댓값까지 범위를 잡을 때 폭이 $80 \div 256 \approx 0.31$ cm 가 되어 0 ~ 8 cm 가 bin 26 개 안팎에 몰립니다. 범위를 8 cm 로 잡으면 폭은 $8 \div 256 \approx 0.031$ cm 입니다.

bin 이 vocabulary 의 어느 token 에 대응하는지와 action token 을 하나씩 출력하는 과정은 [RT-2 → OpenVLA](../vla-tokens/README.md) 에서 다룹니다.

이 방식은 행동 숫자 하나가 token 하나입니다. 여러 step 의 행동을 묶어 한 번에 보내는 것을 action chunk 라고 하는데, 숫자 7 개를 10 step 묶은 chunk 는 token 이 $7 \times 10 = 70$ 개입니다. 일반적으로 token 수는 행동 숫자 개수 × step 수입니다.

**확인 문제.** 0 ~ 8 cm 를 1 cm 씩 8 개 bin 으로 나눌 때 6.7 cm 는 몇 번 bin 이고, 그 bin 을 되돌리면 몇 cm 가 될까요?

<details><summary>답 보기</summary>

1. 6.7 은 6 이상 7 미만이라 bin 6 입니다
2. bin 6 의 가운데 값은 $(6 + 7) \div 2 = 6.5$ cm 입니다
3. 0.2 cm 의 차이는 bin 으로 나눌 때 생기는 오차입니다

</details>

## FAST tokenizer

### 높은 주파수에서 늘어나는 token

로봇이 1 초에 행동을 보내는 횟수를 주파수라고 하고 Hz 로 적습니다(50 Hz 는 1 초에 50 번). 주파수가 높을수록 값마다 bin 하나를 쓰는 방식에서는 token 이 늘어납니다.
FAST 논문에서는 1 초 분량 action chunk 의 평균 token 수를 dataset 마다 비교했습니다.

| dataset | 행동 차원 | 주파수 | 값마다 bin 하나 | FAST | 압축 비율 |
| --- | --- | --- | --- | --- | --- |
| BridgeV2 | 7 | 5 Hz | 35 | 20 | 1.75 |
| DROID | 7 | 15 Hz | 105 | 29 | 3.6 |
| Bussing | 7 | 20 Hz | 140 | 28 | 5.0 |
| Shirt Fold | 14 | 50 Hz | 700 | 53 | 13.2 |

![1 초 분량 action chunk 의 평균 token 수. 값마다 bin 하나를 쓰는 방식은 차원 수 × 주파수로 늘고, FAST 는 20 ~ 53 개다](figures/action-token-count.svg)

주파수가 높으면 token 이 많아질 뿐 아니라 이웃한 step 의 값이 거의 같아져서, 다음 token 이 바로 앞 token 과 같은 bin 일 때가 많습니다. 이 모델들은 token 을 하나씩 이어서 만들면서 매번 앞의 token 들을 보고 다음 token 을 맞히는 방식(autoregressive)으로 학습하므로, 앞 token 과 거의 같은 token 은 맞히기가 너무 쉽습니다.

FAST 저자들은 무작위 점 네 개를 지나는 곡선을 값마다 bin 하나로 바꿔 예측하게 했고, 같은 곡선을 25 개에서 800 개 값까지 촘촘히 나눠 찍어 가며 비교했습니다. 값이 촘촘할수록 예측 오차가 가파르게 커졌고, 가장 촘촘할 때는 모델이 첫 값만 계속 출력했습니다.

저자들은 앞 token 을 알면 다음 token 이 거의 정해져서 token 하나가 새로 알려 주는 내용이 0 에 가까워지고, 그만큼 학습 신호가 약해지기 때문이라고 설명합니다.

### DCT

FAST(Frequency-space Action Sequence Tokenization)는 action chunk 를 먼저 DCT(discrete cosine transform)로 바꿉니다. DCT 는 값 $N$ 개로 된 움직임을 '전체 평균', '처음은 크고 끝은 작은 모양', 그다음으로 점점 더 빨리 오르내리는 모양 같은 $N$ 개 모양의 합으로 나누고, 모양마다 얼마나 들어 있는지를 계수 $N$ 개로 적는 변환입니다.

앞쪽 계수는 천천히 변하는 성분을 나타내고 뒤쪽 계수일수록 빨리 변하는 성분을 나타냅니다. 로봇 팔의 움직임은 부드러워서 천천히 변하는 앞의 몇 계수만 크고 나머지는 0 에 가깝습니다.

예를 들어 관절 하나가 8 step 동안 0.10 에서 0.48 로 부드럽게 오른다고 해 봅시다. 아래 표의 DCT 계수와 반올림 결과는 이 예로 든 값으로 계산했습니다.

| 단계 | 값 8 개 |
| --- | --- |
| 관절 값 | 0.10, 0.12, 0.16, 0.22, 0.30, 0.38, 0.44, 0.48 |
| DCT 계수 | 0.778, −0.388, 0.032, 0.003, 0.000, −0.003, 0.002, 0.000 |
| × 10 후 반올림 | 8, −4, 0, 0, 0, 0, 0, 0 |

![관절 하나의 8 step 예로 계산한 FAST 의 세 단계. DCT 계수는 앞의 두 값만 크고, 10 을 곱해 반올림하면 8, −4 와 0 여섯 개가 된다. BPE 는 이어진 0 같은 자주 나오는 묶음을 token 하나로 합친다](figures/fast-pipeline.svg)

첫 계수 0.778 은 값 8 개의 평균 $2.2 \div 8 = 0.275$ 에 $\sqrt 8 \approx 2.83$ 을 곱한 값입니다($0.275 \times 2.83 \approx 0.778$). 둘째 계수 −0.388 이 음수인 까닭은 값은 끝으로 갈수록 커지는데 이 모양은 끝이 작아서, 둘을 곱해 더한 합이 음수가 되기 때문입니다.

계수에 10 을 곱해 반올림하면 정수 8 개 가운데 6 개가 0 입니다. FAST 논문은 dataset 마다 따로 만든 tokenizer 에서 이 곱하는 수(scale)를 모두 10 으로 두었습니다. scale 이 클수록 원래 값을 더 정확히 되살리지만 0 이 아닌 계수도 늘어납니다.

거꾸로 8, −4, 0, … 을 10 으로 나눠 DCT 를 되돌리면 0.087, 0.117, 0.172, 0.244, 0.322, 0.394, 0.449, 0.479 가 나오는데, 원래 값과 가장 많이 다른 곳도 차이가 약 0.024 입니다.

<details><summary><b>심화: DCT 계수의 계산</b></summary>

각 계수는 '그 모양의 높이 8 개' 를 관절 값 8 개에 하나씩 곱해 모두 더한 뒤, 상수 하나를 곱한 값입니다. 첫 모양('전체 평균')은 높이가 모두 1 이라서, 값을 모두 더한 $0.10 + 0.12 + \dots + 0.48 = 2.2$ 에 상수 $\sqrt{1/8} \approx 0.3536$ 을 곱하면 $c_0 \approx 0.778$ 입니다. 평균 0.275 에 $\sqrt 8$ 을 곱한 값과 같습니다.

둘째 모양('처음은 크고 끝은 작은 모양')의 높이는 0.981, 0.831, 0.556, 0.195, −0.195, −0.556, −0.831, −0.981 이고, 관절 값에 곱한 값은 아래와 같습니다.

| $n$ | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 관절 값 × 높이 | 0.098 | 0.100 | 0.089 | 0.043 | −0.059 | −0.211 | −0.366 | −0.471 |

합은 $-0.777$ 이고 상수 $\sqrt{2/8} = 0.5$ 를 곱하면 $c_1 \approx -0.388$ 입니다. 값이 끝으로 갈수록 커지므로, 처음이 + 이고 끝이 − 인 모양과 곱한 합은 음수가 됩니다. 셋째 이후의 모양은 + 와 − 가 고르게 섞여 있어서, 부드러운 곡선과 곱한 값이 서로 지워져 합이 0 에 가깝습니다.

이 계산을 기호로 쓰면 아래와 같습니다. FAST 의 공개 코드가 쓰는 DCT(scipy 의 `norm="ortho"`)는 값 $x_0, \dots, x_{N-1}$ 에서 계수 $c_k$ 를 이렇게 구합니다.

$$
c_k = s_k \sum_{n=0}^{N-1} x_n \cos\!\left(\frac{\pi (2n + 1) k}{2N}\right), \qquad s_0 = \sqrt{1/N}, \quad s_k = \sqrt{2/N} \ (k \ge 1)
$$

$\sum$ 은 $n = 0$ 부터 $N - 1$ 까지 더한다는 뜻이고, $\cos$ 은 $k$ 번째 모양의 높이를 만드는 함수입니다. $k$ 가 클수록 높이가 $n$ 에 따라 빨리 바뀌어 짧게 오르내리는 모양이 됩니다.

</details>

### BPE 로 하는 압축

DCT 와 반올림을 거친 정수는 0 이 많지만 개수는 원래와 같습니다. FAST 는 차원마다 구한 계수를 한 줄로 늘어놓는데, 천천히 변하는 성분의 계수가 모든 차원에서 먼저 오도록 차원을 번갈아 놓습니다. 예를 들어 관절 2 개의 계수가 각각 a1 a2 a3 와 b1 b2 b3 이면 a1 b1 a2 b2 a3 b3 순서입니다. 논문에 따르면 움직임의 전체 모양을 정하는 계수를 먼저 예측하게 해야 로봇이 더 안정적으로 움직였습니다.

그다음 정수 하나하나를 기호로 보고 BPE 를 학습합니다. text 의 BPE 는 byte 256 개에서 시작하지만 여기서는 나올 수 있는 정수 값들이 처음 vocabulary 가 됩니다. BPE 는 길게 이어진 0 과 자주 함께 나오는 계수 조합을 token 하나로 합칩니다. FAST 논문은 dataset 마다 따로 만든 tokenizer 에서 BPE vocabulary 크기를 1024 로 두었습니다.

반올림은 원래 값을 정확히 되살리지 못하지만 DCT, 차원 번갈아 놓기, BPE 는 모두 되돌릴 수 있어서, 모델이 만든 token 에서 행동을 빠르게 다시 계산할 수 있습니다.

앞의 표에서 보듯 FAST 는 주파수와 관계없이 1 초 분량 chunk 마다 팔 하나(7 차원)를 token 30 개 안팎으로 나타냈습니다.

π0 는 Physical Intelligence 가 만든 로봇 policy(관측을 보고 행동을 정하는 모델)이고, 사진과 글을 함께 읽는 VLM 인 PaliGemma 를 바탕으로 합니다. FAST 를 π0 에 붙인 π0-FAST 는 FAST 의 token 을 VLM 의 vocabulary 에서 가장 드물게 쓰이는 token 자리에 덮어쓰고, 다음 token 을 맞히는 방식으로 학습했습니다.

FAST 논문에 따르면 π0-FAST 는 잡음에서 시작해 조금씩 고쳐 가며 행동을 만드는 원래 π0 와 비슷한 성능을 내면서, 학습에 든 GPU 시간은 π0 의 5 분의 1 이었습니다. 다만 실행할 때는 token 30 ~ 60 개를 하나씩 출력해야 해서 느립니다. 저자들이 NVIDIA RTX 4090 에서 잰 시간은 1 초 분량 chunk 하나에 π0 가 100 ms 안쪽이고 π0-FAST 가 약 750 ms 입니다. π0 가 행동을 만드는 방식은 [π0](../pi0/README.md) 에서 다룹니다.

BPE 를 dataset 마다 다시 학습하는 수고를 덜려고, FAST 저자들은 팔 하나·두 팔·이동 로봇의 1 초 분량 action chunk 약 100만 개로 학습한 범용
tokenizer FAST+ 도 공개했습니다. Hugging Face 에 공개된 FAST+ 설정 파일에서는 scale 이 10 이고 vocabulary 크기가 2048 입니다.

**확인 문제.** 두 팔 로봇(14 차원)이 1 초에 50 번 행동을 보냅니다. 1 초 분량 chunk 를 값마다 bin 하나로 바꾸면 token 이 몇 개이고, FAST 가 팔
하나에 30 개 안팎을 쓴다면 대략 몇 개일까요?

<details><summary>답 보기</summary>

1. 값마다 bin 하나면 $14 \times 50 = 700$ 개입니다
2. FAST 는 팔 둘이라 $30 \times 2 = 60$ 개 안팎입니다. FAST 논문 Table I 의 Shirt Fold 평균은 53 개입니다

</details>

## 핵심 질문

답을 열기 전에 자기 말로 먼저 말해 봅니다.

language model 에 text 를 넣기 전에 tokenizer 가 먼저 필요한 이유는 무엇이고, 자르는 단위는 무엇을 맞바꿀까요?

<details><summary>답 보기</summary>

language model 은 숫자만 계산하므로 tokenizer 가 text 를 token id 열로 바꿉니다. 자르는 단위가 클수록 sequence 는 짧아지고 vocabulary 는
커집니다. byte 256 개에서 시작하는 subword 방식은 `<unk>` 없이 어떤 text 든 encode 합니다.

</details>

BPE 는 vocabulary 를 어떻게 만들고, 만든 뒤에는 text 를 어떻게 token 으로 바꿀까요?

<details><summary>답 보기</summary>

가장 자주 나오는 쌍을 새 token 으로 merge 하기를 되풀이해 vocabulary 를 만듭니다(cat hat cat that 은 16 → 12 → 9 → 7). encode 는 배운
merge 를 배운 순서대로 적용합니다.

</details>

vocabulary 를 키우면 무엇이 좋아지고 무엇이 나빠지며, GPT-2 의 tokenizer 에서 한국어 지시는 왜 영어보다 token 이 많이 들까요?

<details><summary>답 보기</summary>

vocabulary 를 키우면 bytes per token 은 커지지만 embedding 표도 커집니다. 한국어를 적게 배운 GPT-2 의 tokenizer 에서는 한국어 byte 쌍을
합친 merge 가 적어서, 같은 지시에 영어보다 token 이 세 배 듭니다.

</details>

RT-2·OpenVLA 의 256 bin 방식과 FAST 는 로봇 행동을 token 으로 바꾸는 방법이 어떻게 다를까요?

<details><summary>답 보기</summary>

RT-2·OpenVLA 는 행동 값을 256 개 bin 으로 나눠 bin 마다 vocabulary 의 token 하나를 짝지어 냅니다. FAST 는 action chunk 를 DCT 로 바꿔
반올림한 뒤 BPE 로 압축하는데, FAST 논문에서 50 Hz 두 팔 행동 700 개를 평균 53 개의 token 으로 줄였습니다.

</details>

tokenizer 는 text 를 id 열로 바꾸고 되돌릴 뿐이라서 id 번호 자체에는 뜻이 없습니다. 모델 안에서 id 하나하나를 숫자 묶음(embedding)으로 바꾸고,
문장 속 다른 token 을 함께 참고하며 뜻을 정하는 계산은 [Transformer](../transformer/README.md) 에서 다룹니다.

## 참고 자료

- Andrej Karpathy, [Let's build the GPT Tokenizer](https://www.youtube.com/watch?v=zduSFxRajkE) — BPE 학습, encode·decode, GPT-2 의
  pre-tokenization, special token 을 처음부터 만들어 보이는 영상
- Philip Gage, [A New Algorithm for Data Compression](http://www.derczynski.com/papers/archive/BPE_Gage.pdf) (1994) — 가장 자주 나오는
  byte 쌍을 쓰이지 않는 byte 로 바꾸는 원래의 BPE 압축, Theory 절
- Rico Sennrich 외, [Neural Machine Translation of Rare Words with Subword Units](https://arxiv.org/abs/1508.07909) (2016) — BPE 로
  subword vocabulary 를 만드는 과정과 짧은 Python 구현이 있는 3.2절
- Alec Radford 외, [Language Models are Unsupervised Multitask Learners](https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf) (2019) —
  byte 단위 BPE 와 "dog." "dog!" 예를 든 pre-tokenization 을 설명하는 2.2절 Input Representation, 영어가 아닌 페이지를 걸러 냈다는 3.7절
- Anthony Brohan 외, [RT-1: Robotics Transformer for Real-World Control at Scale](https://arxiv.org/abs/2212.06817) (2022) — 행동 11 차원(팔 7, base 3, 모드 1)과 256 bin
- Hugging Face LLM Course, [Byte-Pair Encoding tokenization](https://huggingface.co/learn/llm-course/chapter6/5) — 심화의 hug·pug corpus
  로 쌍을 세고 합치는 과정을 따라가는 예제
- [tiktokenizer](https://tiktokenizer.vercel.app/) — text 를 넣으면 GPT 계열 tokenizer 가 자른 token 경계와 id 를 보여 주는 웹 도구,
  한국어와 영어 지시문의 token 수 비교용
- Moo Jin Kim 외, [OpenVLA](https://arxiv.org/abs/2406.09246) (2024) — action 을 256 개 bin 으로 나누고 Llama tokenizer 의
  드문 token 을 덮어쓰는 이유를 설명하는 3.2절
- Karl Pertsch 외, [FAST: Efficient Action Tokenization for Vision-Language-Action Models](https://arxiv.org/abs/2501.09747) (2025) —
  Table I 의 token 수 비교, 5장의 DCT + BPE 절차, 직접 encode 해 볼 수 있는 [공개 tokenizer](https://huggingface.co/physical-intelligence/fast)
