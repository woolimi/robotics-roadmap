---
id: groot
title: GR00T N1
branch: vla
requires: [pi0]
hours: 2
summary: humanoid 조종 데이터가 88 시간뿐인 문제를 사람 영상·생성 영상·simulation 을 쌓은 data pyramid 로 다루는 GR00T N1 을 설명합니다. VLM(System 2)과 flow matching diffusion transformer(System 1)의 cross-attention 연결, 로봇별 encoder·decoder, action 없는 영상의 latent action, 결과와 N1.5 ~ N1.7 의 변화를 다룹니다.
papers:
  - title: "Latent Action Pretraining from Videos"
    authors: Seonghyeon Ye et al.
    year: 2024
    url: https://arxiv.org/abs/2410.11758
  - title: "DexMimicGen: Automated Data Generation for Bimanual Dexterous Manipulation via Imitation Learning"
    authors: Zhenyu Jiang et al.
    year: 2024
    url: https://arxiv.org/abs/2410.24185
  - title: "GR00T N1: An Open Foundation Model for Generalist Humanoid Robots"
    authors: NVIDIA
    year: 2025
    url: https://arxiv.org/abs/2503.14734
  - title: "DreamGen: Unlocking Generalization in Robot Learning through Video World Models"
    authors: Joel Jang et al.
    year: 2025
    url: https://arxiv.org/abs/2505.12705
---

# GR00T N1

```animation
groot-intro
```

팔 하나짜리 로봇은 조종기 하나로 시연을 모을 수 있습니다. 하지만 손가락이 달린 두 손에 허리와 목까지 움직이는 humanoid 는 사람이 손목에
tracker 를 차고 손에 장갑을 껴서 손 동작을 그대로 옮겨야 조종할 수 있습니다. 그래서 시연 한 건을 모으는 품이 훨씬 많이 듭니다. NVIDIA 가 Fourier GR-1 humanoid 를
이렇게 조종해 모은 데이터는 88 시간으로, π0 가 pretraining 에 쓴 로봇 데이터 약 10,000 시간의 100 분의 1 도 안 됩니다. 직접 조종한 데이터가
100 시간도 안 되는 humanoid 에게 처음 보는 물건을 그릇에 옮기는 일을 어떻게 가르칠 수 있을까요?

NVIDIA 가 2025 년에 공개한 GR00T N1 은 사람 영상, 영상 생성 모델이 만든 로봇 영상, simulation 기록을 실물 데이터 아래에 층층이 쌓아 한
모델로 함께 학습하는 VLA 입니다. 논문에 따르면 GR-1 실물 작업에서 시연을 10% 만 써서 post-training 한 GR00T N1 은 성공률 42.6% 로, 시연 전체로
학습한 Diffusion Policy 의 46.4% 에 3.8%p 차이로 따라붙었습니다. %p(퍼센트포인트)는 두 % 값을 뺀 차이를 나타내는 단위입니다. GR00T 는 이후 N1.5, N1.6, N1.7 로
개선됐습니다. Hugging Face 의 LeRobot 공식 문서에는 최신 N1.7 을 `groot` policy 로 불러 SO-101(관절 다섯 개와 집게가 달린 작은 로봇 팔)의 데이터로
fine-tuning 하는 방법이 실려 있습니다.

## humanoid 데이터와 data pyramid

글과 사진은 인터넷에 쌓여 있어서 언어 모델과 VLM(Vision-Language Model, 사진과 글을 함께 읽는 모델)은 그것을 모아 학습하지만,
humanoid 가 일한 기록은 인터넷에 없습니다. 로봇 데이터는 사람이 로봇을 조종(teleoperation)해 한 건씩 모아야 하는데, 저자들은 GR-1 을
조종하며 1 초에 20 번(20 Hz) 관절 명령과 머리 카메라 사진을 기록했습니다. 여러 연구실의 로봇 데이터를 모은 Open X-Embodiment 같은 공개 데이터도
있지만 로봇마다 관절 수·카메라 위치·제어 방식이 달라서 하나로 합치기 어렵습니다. 논문은 이렇게 서로 이어지지 않은 데이터를 "data islands" 라고 불렀습니다.

GR00T N1 은 성격이 다른 데이터를 세 층으로 나눠 함께 학습합니다. 아래로 갈수록 양이 많고 범용적이며, 위로 갈수록 양은 적지만 실제 로봇의 몸에 가깝습니다.
이 구성이 **data pyramid** 입니다.

- 바닥: VLM 이 미리 배운 인터넷 사진·글과 사람이 머리에 카메라를 달고 찍은 egocentric(1 인칭 시점) 영상. 물체를 다루는 넓은 경험을 담고 있지만
  로봇의 관절 값은 없습니다
- 가운데: simulation 으로 만든 로봇 기록과 영상 생성 모델이 만든 로봇 영상. 사람이 조종하지 않아도 GPU 시간만 들이면 늘어납니다
- 꼭대기: GR-1 을 직접 조종한 기록과 다른 로봇의 공개 데이터. 양은 적지만 실제 몸이 실제 세상에서 움직인 기록입니다

![GR00T N1 의 data pyramid. 바닥은 인터넷 데이터와 사람 영상이고, 가운데는 simulation 기록 78 만 개와 생성한 로봇 영상 827 시간이며, 꼭대기는 GR-1 조종 88 시간과 공개 로봇 데이터다](figures/data-pyramid.svg)

논문의 부록 표 7 에 적힌 pretraining 데이터의 시간을 층별로 더하면 아래와 같습니다.

| 층 | 데이터 | pretraining 에 쓴 시간 |
| --- | --- | --- |
| 꼭대기: 실물 로봇 | GR-1 조종 88.4 시간, AgiBot-Alpha 1,979.4 시간, DROID 428.3 시간 등 | 3,288.8 시간 |
| 가운데: 만든 데이터 | simulation 1,742.6 시간, 생성한 로봇 영상 827.3 시간 | 2,569.9 시간 |
| 바닥: 사람 영상 | Ego4D 2,144.7 시간 등 7 가지 | 2,517.0 시간 |
| 합 | | 8,375.7 시간 |

표의 시간은 꼭대기(3,288.8 시간)가 바닥(2,517.0 시간)보다 길어서 피라미드와 거꾸로 보입니다. 꼭대기에는 다른 로봇의 데이터가 섞여 있고
humanoid GR-1 의 데이터는 그중 88.4 시간뿐입니다.

피라미드가 말하는 양은 pretraining 에 쓴 시간이 아니라 인터넷 사진·글까지 더한 전체 양입니다. 바닥에는 표에 없는 VLM 이 미리 배운 인터넷 사진·글이 더 깔려 있어서,
그것까지 치면 아래로 갈수록 양이 많습니다.

**확인 문제.** GR-1 조종 데이터 88.4 시간을 20 Hz 로 기록했다면, 한 번 기록한 분량인 frame(관절 명령과 머리 카메라 사진 한 벌)은 모두 몇 개일까요? 논문의 표 7 은 이 데이터를 640 만(6.4M) frame 으로 적었습니다.

<details><summary>답 보기</summary>

1 시간은 3600 초이고, 1 초마다 frame 이 20 개입니다.

$$
88.4 \times 3600 \times 20 = 6{,}364{,}800
$$

답은 약 636 만 frame 으로, 표 7 의 6.4M 과 맞습니다. π0 의 약 10,000 시간과 비교하면 시간으로 88.4 시간은 약 113 분의 1 입니다($10{,}000 \div 88.4 \approx 113$).

</details>

## System 2 와 System 1

GR00T N1 도 π0 처럼 큰 VLM 과 action 을 만드는 작은 network 로 되어 있고, VLM 쪽을 System 2, action 쪽을 System 1 이라고
부릅니다.

- System 2 는 NVIDIA 의 VLM 인 Eagle-2 입니다. 카메라 사진과 지시문을 읽어 장면과 목표를 숫자 묶음으로 정리하고, NVIDIA L40 GPU 에서 1 초에
  10 번(10 Hz) 계산합니다
- System 1 은 flow matching 으로 학습한 **diffusion transformer** 입니다. VLM 이 정리한 숫자와 로봇의 지금 관절 상태를 보고 action 덩어리(action
  chunk)를 만드는데, 논문은 1 초에 120 번(120 Hz) action 을 만든다고 적었습니다

공개한 GR00T-N1-2B 모델은 parameter 가 모두 22 억(2.2B) 개이고 그중 13.4 억(1.34B) 개가 VLM 입니다. action 16 개짜리
덩어리 하나를 만드는 데 L40 GPU 에서 63.9 ms 가 걸렸습니다. 63.9 ms 는 덩어리 하나를 계산하는 시간이라 1 초에 약 15.6 덩어리, action 개수로는 약 250 개 분량입니다.
120 Hz 가 이 계산에서 나온 값인지 논문에 설명이 없으므로, VLM 의 10 Hz 보다 훨씬 빠르다는 뜻으로만 읽습니다. 로봇이 명령을 내보내는 제어 주기는 이와 별개이고
GR-1 은 20 Hz 입니다.

| 부분 | 하는 일 | parameter | 논문이 적은 주기 |
| --- | --- | --- | --- |
| System 2 (Eagle-2 VLM) | 사진·지시문 읽기 | 13.4 억 | 10 Hz |
| System 1 (diffusion transformer, 로봇별 encoder·decoder) | action 덩어리 만들기 | $22 - 13.4 = 8.6$ 억 | 120 Hz |

![GR00T N1 의 구조. 사진과 지시문이 Eagle-2 VLM 에 들어가고, 12 번째 층 출력 φ 를 diffusion transformer 가 cross-attention 으로 참조한다. 로봇 상태와 noise 섞인 action 은 로봇별 encoder 로 들어가고, 로봇별 decoder 가 속도 16 개를 만든다](figures/architecture.svg)

위 그림에서 파란 쪽은 System 2 이고 초록 쪽은 System 1 이며, 주황 상자는 로봇마다 따로 있는 부분입니다. 논문의 기호로 VLM 출력은 $\phi_t$ 이고,
로봇 상태는 $q_t$ 이며, noise 가 섞인 action 덩어리는 $A_t^\tau$ 입니다. $\tau$ 는 0 이면 noise 이고 1 이면 시연 action 인 섞임의 정도입니다.

System 2 와 System 1 이라는 이름은 심리학자 Daniel Kahneman 이 사람의 생각을 천천히 따져 보는 System 2 와 빠르게 반응하는 System 1 로 나눈 데서 왔습니다.

Eagle-2 는 [ViT](../vit/README.md) 계열의 image encoder SigLIP-2 와 작은 언어 모델 SmolLM2 를 이어 인터넷의 사진·글로 학습한 VLM 입니다.
GR00T N1 은 사진을 $224 \times 224$ 로 줄여 image encoder 에 넣습니다. 공개 구현의 image encoder 설정 파일에 patch 한 변이 14 pixel 로 적혀 있어서
$224 \div 14 = 16$ 이므로 token 은 $16 \times 16 = 256$ 개가 됩니다([ViT](../vit/README.md)에서 본 patch 로 자르는 계산입니다).
GR00T N1 은 여기에 이웃한 token 넷을 하나로 합치는 pixel shuffle 을 적용해 사진 한 장을 image token 64 개로 만듭니다.
π0 의 PaliGemma 는 사진 한 장을 token 256 개로 넘기므로, GR00T N1 은 그것의 4 분의 1 입니다.

언어 모델은 transformer 층을 여러 개 쌓은 구조라서 층을 하나 지날 때마다 새 숫자 묶음이 나오는데, GR00T N1 은 맨 마지막 층이 아니라 12 번째
층의 출력을 $\phi_t$ 로 씁니다. 논문에 따르면 이렇게 하자 추론이 빨라지고 성공률도 올랐습니다. 공개 구현은 모델을 불러올 때 12 번째 층 위를
잘라 내서 위 층은 계산하지도 메모리에 올리지도 않습니다.

> **오해** System 2 와 System 1 은 따로 학습한 두 모델입니다.
>
> **사실** 논문은 두 부분을 하나로 이어 end-to-end 로 함께 학습하고, 언어 모델의 weight 만 얼려 둡니다. action 의 loss 에서 나온 gradient 는 diffusion transformer 와 얼려 둔 언어 모델 층을
> 거쳐 image encoder 까지 전해져서 image encoder 의 weight 도 고칩니다.

<details><summary><b>심화: pixel shuffle 로 token 을 4 분의 1 로 줄이는 계산</b></summary>

pixel shuffle 은 이웃한 token 넷($2 \times 2$)을 하나로 합칩니다. 합친 token 은 네 token 의 숫자를 이어 붙여 길이가 네 배가 되므로, 숫자는 하나도
버리지 않으면서 token 의 개수만 4 분의 1 로 줄어듭니다. 아래 표의 token 하나의 숫자 수 1024 는 계산을 보이려고 정한 예입니다.

| 단계 | token 배치 | token 수 | token 하나의 숫자 수(예) |
| --- | --- | --- | --- |
| 합치기 전 | $16 \times 16$ | 256 | 1024 |
| $2 \times 2$ 씩 합친 뒤 | $8 \times 8$ | 64 | $4 \times 1024 = 4096$ |

![pixel shuffle 의 작은 예. 4×4 격자의 token 16 개를 2×2 씩 네 묶음으로 나누고, 묶음마다 token 네 개의 숫자 (a, b) 를 이어 붙여 길이 8 짜리 token 하나로 만든다. 결과는 2×2 격자의 token 4 개다](figures/pixel-shuffle.svg)

위 그림은 token 16 개를 4 개로 줄이는 작은 예인데, 숫자는 $16 \times 2 = 32$ 개에서 $4 \times 8 = 32$ 개로 그대로입니다. 언어 모델이 볼 token 이
줄면 attention 계산이 줄어 추론이 빨라집니다. 카메라 두 대의 사진을 넣으면 GR00T N1 은 $2 \times 64 = 128$ 개를 넘기고, 사진마다 token 256 개를 그대로 넘기는
방식은 $2 \times 256 = 512$ 개를 넘깁니다.

</details>

## cross-attention 으로 읽는 VLM 출력

[π0](../pi0/README.md) 는 사진·지시문 token 과 로봇 상태·action token 을 한 줄로 이어 같은 self-attention 에 넣고 attention mask 로 누가 누구를
볼지 정했습니다. 두 부분이 층마다 같은 attention 계산 안에서 만나므로 action expert 의 층 수가 VLM 과 같아야 했습니다.

GR00T N1 의 diffusion transformer 는 [Transformer](../transformer/README.md) 의 decoder 에서 본 cross-attention 으로 VLM 출력을 참조합니다. query 는
action·상태 token 에서 만들고 key 와 value 는 VLM 출력 $\phi_t$ 에서 만듭니다. diffusion transformer 는 아래 두 종류의 block 을 번갈아 쌓습니다.

- cross-attention block 에서는 action·상태 token 이 $\phi_t$ 를 보고 필요한 내용을 가져옵니다. VLM 쪽은 action 을 보지 않습니다
- self-attention block 에서는 로봇 상태 token 과 noise 가 섞인 action token 16 개가 token 끼리 참조해 덩어리 안의 action 들이 부드럽게 이어지게 합니다

| | π0 | GR00T N1 |
| --- | --- | --- |
| VLM 과 만나는 곳 | 같은 self-attention 층 안 | 따로 둔 cross-attention block |
| 참조하는 VLM 출력 | 층마다 그 층의 key·value | 12 번째 층 출력 $\phi_t$ 하나 |
| 두 부분의 층 수 | 같아야 함 | 맞출 필요 없음 |
| VLM 이 action 을 보는지 | attention mask 로 차단 | 참조 경로 없음 |

![π0 와 GR00T N1 의 연결 비교. π0 는 두 부분의 층이 같은 높이끼리 이어져 있고, GR00T N1 은 VLM 출력 φ 하나를 cross-attention block 마다 참조한다](figures/attention-compare.svg)

저자들은 이 방식이 VLM 과 action 모델의 구조를 서로 맞출 필요가 없어 둘을 바꿔 끼우기 쉽다고 적었고, 실제로 뒤의 N1.6 과 N1.7 은 VLM 을
다른 모델로 바꿨습니다.

noise 를 얼마나 걷어 냈는지를 나타내는 시각 $\tau$ 는 두 군데로 들어갑니다. 하나는 action encoder 로, π0 처럼 $\tau$ 를 noise 섞인 action 과 함께 입력으로 넣습니다.
다른 하나는 이미지 생성용 DiT(Diffusion Transformer)에서 가져온 **adaptive layer norm** 으로, 층마다 $\tau$ 로 숫자의 크기를 다시 조절합니다.
같은 값이라도 $\tau$ 에 따라 알맞은 속도가 달라서, 모든 층에서 noise 를 얼마나 걷어 낸 단계인지를 반영하게 합니다.

<details><summary><b>심화: adaptive layer norm 의 계산</b></summary>

LayerNorm 은 token 하나의 숫자들을 평균 0, 표준편차 1 로 맞춘 뒤 학습되는 두 숫자 $\gamma$(곱하는 수)와 $\beta$(더하는 수)로 다시 조절하는
층입니다. adaptive layer norm 은 $\gamma$ 와 $\beta$ 를 고정된 숫자로 두지 않고, $\tau$ 를 넣은 작은 network 가 그때그때 만듭니다.

$$
\mathrm{adaLN}(x, \tau) = \gamma(\tau) \times \mathrm{LN}(x) + \beta(\tau)
$$

$\mathrm{LN}(x)$ 는 LayerNorm 으로 맞춘 숫자이고, $\gamma(\tau)$ 와 $\beta(\tau)$ 는 $\tau$ 를 넣어 만든 $\gamma$ 와 $\beta$ 입니다. 맞춘 숫자가
$(1,\ -1)$ 일 때 작은 network 가 아래처럼 만들었다고 합시다. $\gamma$ 와 $\beta$ 의 값은 계산을 보이려고 정한 예입니다.

| $\tau$ | $\gamma$ | $\beta$ | $\gamma \times (1,\ -1) + \beta$ |
| --- | --- | --- | --- |
| 0.25 (noise 가 많다) | 1.5 | 0.2 | $(1.5 + 0.2,\ -1.5 + 0.2) = (1.7,\ -1.3)$ |
| 0.75 (거의 다 걷어 냈다) | 0.5 | $-0.1$ | $(0.5 - 0.1,\ -0.5 - 0.1) = (0.4,\ -0.6)$ |

같은 입력 $(1,\ -1)$ 이 $\tau$ 에 따라 다른 값이 되어 다음 계산으로 넘어갑니다. 숫자가 두 개일 때 평균 0, 표준편차 1 인 LayerNorm 의 결과는
$(1,\ -1)$ 이나 $(-1,\ 1)$ 입니다. $\gamma = 0.5$, $\beta = 1$ 이면 $(-1,\ 1)$ 은 $0.5 \times (-1,\ 1) + 1 = (0.5,\ 1.5)$ 가 됩니다.

![diffusion transformer 의 block 하나. τ 로 만든 γ 와 β 가 adaptive layer norm 마다 들어가고, 예로 든 LN 결과 (1, −1) 은 τ = 0.25 에서 (1.7, −1.3) 이 된다](figures/dit-block.svg)

</details>

**확인 문제.** cross-attention block 에서 action token 하나가 VLM token 세 개를 봅니다. attention weight 가 0.5, 0.3, 0.2 이고 value 가 6, 2, 1 이면
가져오는 값은 얼마일까요?

<details><summary>답 보기</summary>

weight 대로 value 를 섞습니다.

$$
0.5 \times 6 + 0.3 \times 2 + 0.2 \times 1 = 3 + 0.6 + 0.2 = 3.8
$$

답은 3.8 입니다. query 를 action token 에서 만들고 key 와 value 를 VLM 출력에서 만든다는 것만 self-attention 과 다르고 섞는 계산은 같습니다.

</details>

## 로봇마다 다른 encoder 와 decoder

로봇마다 상태와 action 의 숫자 개수가 다릅니다. SO-101 팔은 관절 5 개와 집게 하나라서 6 개이고, 두 팔과 두 손에 허리·목까지 움직이는 GR-1 은
훨씬 많습니다. transformer 는 모든 token 의 길이가 같아야 하므로 길이를 맞추는 방법이 필요합니다.

GR00T N1 은 로봇마다 작은 MLP 를 하나씩 둬서, 그 로봇의 숫자를 공통 길이의 token 으로 바꿉니다. 로봇마다 세 가지가 있습니다.

- state encoder: 로봇 상태를 token 으로 바꿉니다
- action encoder: noise 가 섞인 action 을 token 으로 바꿉니다
- action decoder: 마지막 출력을 그 로봇의 숫자로 되돌립니다

논문은 이것을 embodiment-specific(몸마다 따로 둔) encoder·decoder 라고 불렀습니다.

아래 표의 공통 길이 4 와 팔 둘 로봇의 숫자 14 개는 계산을 보이려고 정한 값입니다. encoder 가 층 하나짜리 Linear layer 라면 입력 수가 $n$ 일 때
parameter 는 입력 수 × 출력 수에 bias 4 개를 더한 $n \times 4 + 4$ 개입니다.

| 로봇 | 상태 숫자 수 | 자기 state encoder | encoder parameter | 나오는 token 길이 |
| --- | --- | --- | --- | --- |
| SO-101 (관절 5 + 집게 1) | 6 | Linear $6 \to 4$ | $6 \times 4 + 4 = 28$ | 4 |
| 팔 둘 로봇 (관절 12 + 집게 2, 예) | 14 | Linear $14 \to 4$ | $14 \times 4 + 4 = 60$ | 4 |

길이가 6 과 14 로 다른 숫자가 각자의 encoder 를 지나면 둘 다 길이 4 의 token 이 되어 같은 diffusion transformer 에 들어가고, 나올 때는 각자의
action decoder 가 다시 6 개 또는 14 개의 숫자로 되돌립니다.

![로봇마다 따로 둔 encoder 와 decoder. 예로 든 숫자 6 개와 14 개가 각자의 encoder 를 지나 길이 4 의 token 이 된다. 아래 상자는 π0 의 18 칸 방식과 GR00T N1 공개 구현의 로봇별 weight 를 비교한다](figures/embodiment-mlp.svg)

위 표의 Linear 는 길이 맞추기를 보이려는 예이고, 공개 구현은 입력 길이를 먼저 같게 맞춥니다. 상태는 64 칸까지, action 은 32 칸까지 0 으로 채운 뒤,
로봇 번호(embodiment id)마다 따로 둔 MLP weight 묶음 가운데 그 번호의 것으로 계산합니다. 예를 들어 위 표의 14 개짜리 상태는 0 을 50 개 덧붙여 64 칸이 되고,
그 번호의 weight 와 곱해 token 이 됩니다. loss 는 0 으로 채운 칸을 빼고 잽니다. 공개 구현에는 숫자의 범위를 로봇마다 맞추는 변환이 있고, 최솟값과 최댓값으로 맞추는 방식(min-max
normalization)도 그 선택지 가운데 하나입니다.

| | π0 | GR00T N1 공개 구현 |
| --- | --- | --- |
| 길이 맞추기 | 상태·action 모두 18 칸 (남는 칸은 0) | 상태 64 칸 · action 32 칸 (남는 칸은 0) |
| 칸에 곱하는 weight (MLP) | 모든 로봇이 같은 weight | 로봇 번호마다 다른 weight (최대 32 대) |
| 새 로봇 | 같은 weight 로 그대로 학습 | 비어 있는 번호의 weight 를 새로 학습 |

LeRobot 의 GR00T 문서는 SO-101 처럼 pretraining 에 없던 로봇에 `new_embodiment` 번호를 쓰도록 안내합니다.

> **오해** 로봇마다 encoder 가 따로 있으니 로봇마다 모델을 따로 학습합니다.
>
> **사실** 따로 있는 것은 입력과 출력 쪽의 작은 MLP 뿐이고, 22 억 parameter 의 대부분인 VLM 과 diffusion transformer 는 모든 로봇의 데이터로 함께 학습합니다.

**확인 문제.** 상태 숫자가 20 개인 로봇을 새로 붙입니다. 위 예처럼 공통 길이 4 의 Linear layer 하나로 state encoder 를 만들면 parameter 는 몇
개이고, π0 처럼 18 칸으로 맞추는 방법에서는 무엇이 문제일까요?

<details><summary>답 보기</summary>

① parameter 는 입력 수 × 출력 수 + bias 입니다.

$$
20 \times 4 + 4 = 84
$$

② 숫자 20 개는 18 칸에 들어가지 않습니다.

답은 84 개입니다. 18 칸 방식은 칸 수를 늘리고 다시 학습해야 하지만, GR00T N1 공개 구현의 상태 64 칸에는 20 개가 들어가고 빈 로봇 번호의 weight
만 새로 학습하면 됩니다.

</details>

## flow matching 으로 만드는 action chunk

GR00T N1 도 π0 처럼 [Flow Matching](../flow-matching/README.md) 으로 action 을 만듭니다. 아래 식에서 $A_t$ 는 시연의 action
덩어리이고, $\epsilon$ 은 noise 이며, $\tau$ 는 섞는 시각입니다. 세 식은 위에서부터 섞은 점, 학습의 loss, 만들 때의 Euler step 입니다.

$$
A_t^\tau = \tau\,A_t + (1 - \tau)\,\epsilon
$$

$$
L = \big\lVert V_\theta(\phi_t,\ A_t^\tau,\ q_t) - (A_t - \epsilon) \big\rVert^2
$$

$$
A_t^{\tau + 1/K} = A_t^\tau + \frac{1}{K}\,V_\theta(\phi_t,\ A_t^\tau,\ q_t)
$$

첫 식은 시연 덩어리에 $\tau$ 를 곱한 값과 noise 에 $1 - \tau$ 를 곱한 값을 더한 점이라서, $\tau = 0$ 이면 noise 이고 $\tau = 1$ 이면 시연입니다. 둘째 식의 $V_\theta$ 는
weight 가 $\theta$ 인 diffusion transformer 가 출력한 속도이고, 이 속도와 정답 속도 $A_t - \epsilon$ 의 차이를 성분마다 제곱해 더한 값이 loss 입니다.
셋째 식은 지금 값에 속도의 $\frac{1}{K}$ 배를 더해 한 step 나아가는 Euler step 이고, $K$ 는 step 의 개수입니다.

| | π0 | GR00T N1 |
| --- | --- | --- |
| 덩어리 길이 $H$ | 50 | 16 |
| Euler step 수 | 10 (한 step 길이 0.1) | $K = 4$ (한 step 길이 $\frac{1}{4} = 0.25$) |
| 속도를 출력하는 부분 | action expert | diffusion transformer $V_\theta$ |
| 학습에서 $\tau$ 를 뽑는 분포 | noise 쪽을 더 자주 뽑는 beta 분포 | π0 와 같은 분포 |

논문에 따르면 $K = 4$ 로 실험한 모든 로봇에서 잘 동작했습니다.

<details><summary><b>심화: Euler 4 step 의 손 계산</b></summary>

덩어리의 숫자를 다 적을 수는 없으니 두 칸만 떼어 계산합니다. 첫째 칸은 step $t$ 의 관절 1 이고 둘째 칸은 step $t + 1$ 의 관절 1 입니다.
예로 든 시연 값은 $A = (1.0,\ -0.5)$ 이고, 뽑은 noise 는 $\epsilon = (-1.0,\ 0.5)$ 입니다. 학습이 잘 된 $V_\theta$ 가 정답 속도를 그대로 출력한다고 하면
속도는 $A - \epsilon = (1.0 - (-1.0),\ -0.5 - 0.5) = (2.0,\ -1.0)$ 이고, 한 step 의 길이가 0.25 라서 step 마다
$0.25 \times (2.0,\ -1.0) = (0.5,\ -0.25)$ 씩 움직입니다.

| step | $\tau$ | 지금 값 | 속도 $V$ | $0.25 \times V$ | 새 값 |
| --- | --- | --- | --- | --- | --- |
| 1 | 0 | $(-1.0,\ 0.5)$ | $(2.0,\ -1.0)$ | $(0.5,\ -0.25)$ | $(-0.5,\ 0.25)$ |
| 2 | 0.25 | $(-0.5,\ 0.25)$ | $(2.0,\ -1.0)$ | $(0.5,\ -0.25)$ | $(0,\ 0)$ |
| 3 | 0.5 | $(0,\ 0)$ | $(2.0,\ -1.0)$ | $(0.5,\ -0.25)$ | $(0.5,\ -0.25)$ |
| 4 | 0.75 | $(0.5,\ -0.25)$ | $(2.0,\ -1.0)$ | $(0.5,\ -0.25)$ | $(1.0,\ -0.5)$ |

4 step 뒤에 시연 값 $(1.0,\ -0.5)$ 에 정확히 닿습니다. 3 번째 step 이 시작할 때의 값 $(0,\ 0)$ 은 섞는 식에 $\tau = 0.5$ 를 넣은
$0.5 \times (1.0,\ -0.5) + 0.5 \times (-1.0,\ 0.5) = (0,\ 0)$ 과 같습니다.

![두 칸짜리 덩어리의 Euler 4 step. 가로축은 τ 이고, 예로 든 첫째 칸은 −1.0 에서 출발해 step 마다 0.5 씩 올라 1.0 에 닿고, 둘째 칸은 0.5 에서 출발해 0.25 씩 내려 −0.5 에 닿는다](figures/euler-4step.svg)

정답이 하나뿐인 이 예에서는 속도가 줄곧 같아서 4 step 으로도 정확히 닿았습니다. 정답이 여럿으로 갈리는 장면에서는 step 수가 너무 적으면 두 정답의
평균 쪽으로 끌릴 수 있지만, 저자들은 실험해 보고 4 step 이면 충분하다고 판단했습니다.

</details>

**확인 문제.** $\epsilon = (2.0,\ 0)$, $A = (0,\ 1.0)$ 이고 network 가 정답 속도를 출력합니다. Euler 4 step 중 2 step 뒤의 값은 얼마일까요?

<details><summary>답 보기</summary>

① 속도는 $A - \epsilon$ 입니다.

$$
(0 - 2.0,\ 1.0 - 0) = (-2.0,\ 1.0)
$$

② step 마다 $0.25 \times (-2.0,\ 1.0) = (-0.5,\ 0.25)$ 씩 움직입니다.

| step | 지금 값 | 더하는 양 | 새 값 |
| --- | --- | --- | --- |
| 1 | $(2.0,\ 0)$ | $(-0.5,\ 0.25)$ | $(1.5,\ 0.25)$ |
| 2 | $(1.5,\ 0.25)$ | $(-0.5,\ 0.25)$ | $(1.0,\ 0.5)$ |

답은 $(1.0,\ 0.5)$ 입니다. 섞는 식에 $\tau = 0.5$ 를 넣은 $0.5 \times (0,\ 1.0) + 0.5 \times (2.0,\ 0) = (1.0,\ 0.5)$ 와 같습니다.

</details>

## 덩어리 실행과 추론 시간

덩어리 길이 $H = 16$ 은 [ACT](../act/README.md) 에서 본 action chunking 을 따른 것으로, 로봇 step $t$ 에서 앞으로의 action 16 개
$A_t = [a_t,\ a_{t+1},\ \ldots,\ a_{t+15}]$ 를 한꺼번에 만듭니다. 이 16 개가 몇 초 분량인지는 로봇이 1 초에 명령을 몇 번 새로 보내는지에 달려 있습니다.

| 로봇의 제어 주기 | action 하나의 시간 | 덩어리 16 개 | 앞 8 개만 실행할 때 |
| --- | --- | --- | --- |
| 20 Hz | $1 \div 20 = 0.05$ 초 | $16 \times 0.05 = 0.8$ 초 | $8 \times 0.05 = 0.4$ 초 |
| 30 Hz | $1 \div 30 \approx 0.033$ 초 | $16 \div 30 \approx 0.53$ 초 | $8 \div 30 \approx 0.27$ 초 |

공개 구현은 덩어리의 앞부분만 실행한 뒤 새 사진으로 다음 덩어리를 만듭니다. N1.6 의 예시 명령은 16 개 가운데 8 개를 실행하고, 덩어리가 40 개로
늘어난 N1.7 의 예시 명령도 8 개를 실행합니다.

아래 계산은 [π0](../pi0/README.md#chunk-실행과-비동기-추론) 에서 본 비동기 추론을 가정합니다. 앞부분을 실행하는 동안 다음 덩어리를 동시에 계산하므로,
실행하는 개수가 적을수록 새 사진을 자주 보지만 실행하는 시간 안에 다음 덩어리의 계산이 끝나야 로봇이 멈추지 않습니다.

N1.6(parameter 30 억 개)의 공개 구현 설명에는 denoising 4 step, 카메라 한 대, torch.compile(PyTorch 의 계산 최적화 기능)로 가속한 조건에서 덩어리 하나를 만드는 시간이 기기별로 적혀 있습니다.
앞의 63.9 ms 는 N1(22 억 개)을 L40 에서 잰 값이라서 모델과 GPU 가 달라 이 표와 직접 비교하지 않습니다.

| 기기 | VLM 계산 | action 계산 | 전체 |
| --- | --- | --- | --- |
| H100 | 23 ms | 11 ms | 38 ms |
| RTX 4090 | 25 ms | 17 ms | 44 ms |
| Jetson AGX Thor (로봇에 싣는 컴퓨터) | 39 ms | 61 ms | 105 ms |

전체 시간에는 데이터를 준비하는 몇 ms 가 더 들어 있습니다. 30 Hz 로봇이 앞 8 개를 실행하는 약 267 ms 동안 Thor 는 105 ms 만에 다음 덩어리를 끝내지만,
앞 2 개만 실행하면 $2 \div 30 \approx 67$ ms 안에 끝나지 않습니다.

![30 Hz 로봇의 시간표. 앞 8 개를 실행하면 Thor 의 105 ms 계산이 제때 끝나고, 앞 2 개만 실행하면 로봇이 38 ms 기다린다](figures/chunk-timing.svg)

**확인 문제.** RTX 4090(덩어리 하나에 44 ms)으로 20 Hz 로봇을 움직이며, 실행하는 동안 다음 덩어리를 계산합니다. 덩어리마다 몇 개까지 줄여
실행해도 계산이 제때 끝날까요?

<details><summary>답 보기</summary>

① 20 Hz 에서 action 하나는 $1000 \div 20 = 50$ ms 입니다.

② 실행하는 시간이 44 ms 보다 길어야 합니다.

③ 하나만 실행해도 $1 \times 50 = 50$ ms 로 44 ms 보다 깁니다.

action 하나만 실행하고 다시 만들어도 계산이 제때 끝납니다. 같은 기기라도 30 Hz 로봇에서는 하나가 약 33 ms 라서 둘 이상($2 \times 1000 \div 30 \approx 67$ ms)을
실행해야 합니다.

</details>

## action 이 없는 데이터

flow matching 의 loss 는 정답 action 덩어리 $A_t$ 가 있어야 계산되는데, data pyramid 의 바닥인 사람 영상과 가운데의 생성 영상에는 관절 값이
적혀 있지 않습니다. GR00T N1 은 두 가지 방법으로 영상에 action 과 비슷한 숫자를 붙여 정답으로 씁니다.

### latent action

첫째 방법은 LAPA(Latent Action Pretraining) 연구에서 가져온 **latent action** 입니다. latent 는 '겉으로 드러나지 않은' 이라는 뜻인데, 여기서는
사람이 정한 관절 값이 아니라 모델이 영상에서 찾은 숫자를 가리킵니다. latent action 은 영상의 두 장면으로 학습한 autoencoder 에서 나옵니다.

- encoder 는 지금 장면 $x_t$ 와 $H$ step 뒤의 장면 $x_{t+H}$ 를 함께 보고 숫자 묶음 $z_t$ 를 만듭니다
- decoder 는 지금 장면 $x_t$ 와 $z_t$ 만 보고 $H$ step 뒤의 장면 $x_{t+H}$ 를 되살립니다

$H$ 는 두 장면 사이의 간격으로 정해 둔 step 수이며, 논문은 이 간격에도 덩어리 길이와 같은 기호 $H$ 를 씁니다.

decoder 에는 지금 장면이 이미 들어가므로, 학습하면 $z_t$ 에는 두 장면 사이의 움직임이 담깁니다. 다만 $z_t$ 에 제한이 없으면 encoder
가 미래 장면 전체를 $z_t$ 에 담아 넘길 수도 있어서, [VAE](../vae/README.md) 를 바꾼 VQ-VAE(vector quantized VAE)로 $z_t$ 가 가질 수 있는 값을
제한합니다. VQ-VAE 는 미리 정한 개수의 vector 를 담은 표인 codebook 을 두고, encoder 가 만든 숫자 묶음을 codebook 에서 가장 가까운 vector 로 바꿔
decoder 에 넘깁니다.

![latent action 을 만드는 VQ-VAE. encoder 가 낸 예로 든 e = (0.8, 0.3) 이 가장 가까운 codebook vector c₁ = (1, 0) 으로 바뀌어 decoder 로 간다](figures/latent-action.svg)

위 그림의 예에서 encoder 가 $e = (0.8,\ 0.3)$ 을 만들면, codebook 의 세 vector 가운데 거리가 0.13 으로 가장 가까운 $c_1 = (1,\ 0)$ 이 decoder 에
전달됩니다. decoder 에는 이렇게 정해진 vector 만 들어가므로, encoder 는 장면 전체가 아니라 복원에 필요한 움직임 요약만 $e$ 에 담게 됩니다. codebook 은 학습 때
$z_t$ 를 제한하는 역할을 합니다.

학습이 끝나면 encoder 만 떼어 쓰는데, 영상의 두 장면을 넣고 codebook 으로 바꾸기 전의 연속 값 $e$ 를 그 구간의 latent action 으로 삼습니다. 저자들은
이 값을 flow matching 의 정답으로 썼는데, 정답이 codebook 의 vector 개수로 한정되지 않게 하려는 것으로 보입니다.
저자들은 사람 영상과 로봇 영상을 모두 섞어 VQ-VAE 를 학습했습니다. 논문의 그림 4 에는 사람과 로봇 8 가지 몸이 "오른팔을 왼쪽으로" 움직이는
장면이 비슷한 latent action 으로 묶인 예가 있습니다.

<details><summary><b>심화: codebook 에서 가장 가까운 vector 찾기</b></summary>

가까운 정도는 성분마다 차이를 제곱해 더한 값으로 잽니다. 아래 codebook vector 와 그 뜻은 계산을 보이려고 정한 예입니다.

| codebook vector | 뜻(예) | $e = (0.8,\ 0.3)$ 과의 거리 |
| --- | --- | --- |
| $c_1 = (1,\ 0)$ | 손이 오른쪽으로 | $(0.8 - 1)^2 + (0.3 - 0)^2 = 0.04 + 0.09 = 0.13$ |
| $c_2 = (-1,\ 0)$ | 손이 왼쪽으로 | $(0.8 + 1)^2 + (0.3 - 0)^2 = 3.24 + 0.09 = 3.33$ |
| $c_3 = (0,\ 1)$ | 손이 위로 | $(0.8 - 0)^2 + (0.3 - 1)^2 = 0.64 + 0.49 = 1.13$ |

encoder 가 $e = (-0.6,\ 0.6)$ 을 만들면 $c_1$ 까지의 거리는 $(-1.6)^2 + 0.6^2 = 2.92$ 이고, $c_2$ 까지는 $0.4^2 + 0.6^2 = 0.52$ 이며,
$c_3$ 까지도 $0.6^2 + (-0.4)^2 = 0.52$ 입니다. 이렇게 거리가 같으면 실제 구현은 정해 둔 규칙(예: 먼저 나온 번호)으로 하나를 고릅니다.

</details>

GR00T N1 은 latent action 을 flow matching 의 정답 $A_t$ 처럼 쓰되, "LAPA" 라는 몸 하나로 취급해 자기 encoder·decoder 를 따로 둡니다. latent
action 은 영상의 움직임을 요약한 숫자일 뿐 어느 로봇의 관절 값도 아니라서, 실제 로봇의 action 은 그 로봇의 데이터로 학습한 decoder 가 출력합니다.

### inverse dynamics model

둘째 방법은 실물 로봇 데이터로 학습한 **inverse dynamics model**(IDM)입니다. 지금 상태와 action 을 보고 다음 상태를 맞히는 모델을 dynamics
model 이라고 하는데, IDM 은 반대로 지금 장면과 나중 장면을 보고 그사이의 action 을 맞힙니다. 논문 부록에 따르면 저자들은 System 1 과 같은
diffusion transformer 에 SigLIP-2 image encoder 를 붙인 IDM 을 flow matching 으로 학습했습니다. 실물 데이터에는 장면과 action 이 함께 있어
IDM 에 정답을 줄 수 있습니다. 학습한 IDM 을 action 이 없는 영상에 적용하면 두 장면 사이에 들어갈 그럴듯한 action 이 나오는데, 이것을 pseudo-action
이라고 합니다.

| | latent action | IDM pseudo-action |
| --- | --- | --- |
| 학습에 필요한 것 | 영상만 | 장면과 action 이 함께 있는 로봇 데이터 |
| 나오는 숫자 | 어느 로봇의 action 도 아닌 움직임 요약 | 그 로봇의 action 형식 |
| 붙이는 데이터 | 사람 영상, 생성 영상, 로봇 영상 | 생성한 로봇 영상 |

저자들은 RoboCasa simulation 에서 두 방법을 비교했습니다. 작업마다 시연이 30 개일 때는 latent action 이 조금 나았고, 100 개와 300 개로 늘면 IDM
이 더 나았습니다. 저자들은 IDM 을 학습할 로봇 데이터가 많을수록 pseudo-action 이 실제 action 에 가까워지기 때문이라고 설명했습니다.

**확인 문제.** 사람이 컵을 옮기는 영상에 GR-1 로봇 데이터로 학습한 IDM 을 적용하면 어떤 문제가 생길 수 있을까요?

<details><summary>답 보기</summary>

IDM 이 학습 때 본 것은 GR-1 의 몸이 찍힌 장면과 그 action 뿐이라서, 사람 손이 찍힌 장면에는 엉뚱한 action 을 출력할 수 있습니다.
GR00T N1 도 사람 영상에는 latent action 만 붙이고, IDM 은 로봇이 찍힌 생성 영상에 썼습니다.

</details>

## 만든 데이터

### neural trajectory 와 DreamGen

data pyramid 의 가운데 층을 이루는 데이터 하나는 영상 생성 모델로 만든 로봇 영상이고, 논문은 이것을 **neural trajectory**(neural network 가 만든
기록)라고 불렀습니다. 저자들은 사진 한 장과 지시문으로 그다음 영상을 만드는 image-to-video 모델을 GR-1 조종 데이터 88 시간으로 fine-tuning
한 뒤, 기록의 첫 장면과 새 지시문을 넣어 실제로 찍지 않은 경우의 영상을 만들었습니다. 논문 부록에 따르면 영상 모델로는 WAN2.1-I2V-14B 를 LoRA 로
fine-tuning 해서 썼습니다. LoRA 는 원래 weight $W$ 를 그대로 두고 작은 행렬의 곱 $BA$ 만 더해 학습하는 방법입니다([VLA Tokens](../vla-tokens/README.md#새-로봇-fine-tuning-과-lora)).

| 단계 | 하는 일 |
| --- | --- |
| ① 지시문 늘리기 | multimodal LLM 의 첫 장면 물체 찾기, 물리적으로 가능한 "pick up {물체} from {A} to {B}" 조합 생성 |
| ② 영상 만들기 | fine-tuning 한 image-to-video 모델의 첫 장면·새 지시문 기반 영상 생성 |
| ③ 걸러 내기 | multimodal LLM 의 영상 속 8 장 판정(지시문대로 했는지)과 맞지 않는 영상 제거 |
| ④ action 붙이기 | 남은 영상에 latent action 과 IDM pseudo-action 부여 |

![neural trajectory 를 만드는 과정. GR-1 조종 88 시간으로 fine-tuning 한 영상 모델이 영상 827 시간을 만들고, 걸러 낸 뒤 action 을 붙인다](figures/neural-trajectory.svg)

생성 영상 827 시간을 만드는 데는 영상 1 초마다 L40 GPU 로 2 분씩 걸려서 모두 약 10 만 5 천 GPU 시간이 들었고, 저자들은 L40 3,600 장으로
약 1.5 일에 만들었습니다.

같은 연구진은 이 과정을 따로 정리한 DreamGen 을 2025 년 5 월에 발표했습니다. DreamGen 은 영상 모델 fine-tuning → 영상 생성 →
pseudo-action 붙이기 → policy 학습의 4 단계로 이루어집니다. DreamGen 논문에 따르면 pick-and-place 시연만으로 학습한
GR00T N1 은 새 동작 14 가지의 평균 성공률이 11.2% 였고, 처음 보는 환경의 작업 13 가지에서는 0% 였습니다. DreamGen 이 만든 영상으로 학습하자
각각 43.2% 와 28.5% 가 됐습니다. SO-100 팔의 작업 둘에서는 작업마다 실물 시연 10 ~ 13 개에 생성 영상을 더하자 평균 성공률이 21% 에서 45.5% 로
올랐습니다.

**확인 문제.** 827 시간은 88 시간의 몇 배일까요? 영상 1 초에 GPU 2 분이 걸린다면, 영상 827 시간을 만드는 데는 GPU 몇 시간이 걸릴까요?

<details><summary>답 보기</summary>

① 배수는 $827 \div 88 \approx 9.4$ 입니다.

② 영상 1 시간은 3600 초이고 1 초마다 2 분입니다.

$$
3600 \times 2 = 7200 \text{ 분} = 120 \text{ 시간}
$$

③ 827 시간이면 $827 \times 120 = 99{,}240$ GPU 시간입니다.

답은 약 9.4 배이고, 약 10 만 GPU 시간입니다. 논문이 적은 약 10 만 5 천 시간과 크기가 비슷합니다.

</details>

### DexMimicGen 으로 늘린 simulation 시연

가운데 층의 다른 하나는 simulation 기록입니다. 저자들은 DexMimicGen 으로 사람이 simulation 안에서 조종한 시연 수십 개를 수십만 개로 늘렸습니다.

1. 사람의 시연을 물체 하나씩을 다루는 작은 구간("사과를 집는다", "접시 위에 놓는다")으로 나눕니다
2. 새 환경에서 물체가 놓인 위치에 맞춰 구간을 옮깁니다. 손끝과 물체의 상대 위치는 그대로 두므로, 사과가 10 cm 오른쪽에 있으면 집는 동작 전체가
   10 cm 오른쪽으로 옮겨 갑니다
3. 지금 자세에서 옮긴 구간의 시작까지는 그 사이를 이어 주는 움직임을 끼워 넣습니다
4. simulation 에서 끝까지 실행해 작업에 성공한 기록만 남깁니다

![DexMimicGen 이 시연을 늘리는 과정. 예로 든 새 장면에서 사과가 10 cm 오른쪽에 있어 집는 구간 전체를 10 cm 옮기고, 성공한 기록만 남긴다](figures/dexmimicgen.svg)

DexMimicGen 의 저자들은 사람 시연 60 개로 기록 21,000 개를 만들었습니다. GR00T N1 의 저자들은 pretraining 과 post-training 용을 합쳐 simulation
기록 78 만 개를 11 시간 만에 만들었는데, 논문에 따르면 사람이 조종했다면 6,500 시간, 쉬지 않고 9 개월이 걸렸을 양입니다. pretraining 용으로는 출발
그릇과 도착 그릇 종류의 조합 54 가지마다 10,000 개씩 54 만 개를 만들었습니다.

## pretraining 과 post-training

pretraining 에서는 data pyramid 의 세 층을 모두 섞어 flow matching loss 로 학습하는데, 데이터마다 정답으로 쓰는 값이 다릅니다.

| 데이터 | flow matching 의 정답 |
| --- | --- |
| 사람 영상 | latent action |
| GR-1·Open X-Embodiment 같은 로봇 데이터 | 실제 action 과 latent action 둘 다 |
| 생성한 로봇 영상 | latent action 과 IDM pseudo-action |
| simulation 기록 | 실제 action |

post-training 은 로봇 하나의 데이터로 합니다. 논문의 부록 표 6 에 따르면 두 단계는 대부분의 설정이 같고, post-training 에서는 한 step 에 묶는
예시 수(batch size)와 step 수가 훨씬 작습니다.

| | pretraining | post-training |
| --- | --- | --- |
| 데이터 | 세 층을 모두 섞음 | 로봇 하나 |
| batch size | 16,384 | 128 또는 1,024 |
| step 수 | 200,000 | 20,000 ~ 60,000 |
| 얼려 두는 부분 | VLM 의 언어 모델 | VLM 의 언어 모델 |

post-training 의 batch size 는 기본이 1,024 이고, 작업 수가 적어 데이터가 모자란 DexMimicGen 양팔 simulation 실험(DexMG)에서만 128 로 줄였습니다.
둘 다 GPU 여러 장을 합친 전체 batch size 입니다.

pretraining 에는 H100 GPU 를 최대 1,024 장까지 써서 GPU 5 만 시간쯤 들었지만, post-training 은 GPU 한 장(A6000)으로도 할 수 있습니다.
저자들에 따르면 GPU 한 장에서 batch size 는, 로봇별 encoder·decoder 와 diffusion transformer 만 학습하면 최대 200 이고 image encoder 까지 학습하면 최대 16 이었습니다.

<details><summary><b>심화: 물체 위치를 맞히는 보조 loss</b></summary>

부록에 따르면 학습에는 flow matching loss 말고 loss 가 하나 더 있습니다. 물체 검출 모델 OWL-v2 로 지시문이 가리키는 물체의 상자를 frame 마다
표시하고, 상자 가운데의 좌표를 사진의 가로·세로 길이로 나눠 0 ~ 1 사이의 정답 $x_{gt}$ 로 둡니다. VLM 출력 위에 붙인 Linear layer 는 이 좌표를
$x_{pred}$ 로 맞히고, 전체 loss 는 두 loss 를 더한 값입니다.

$$
L_{det} = \lVert x_{pred} - x_{gt} \rVert^2, \qquad L = L_{fm} + L_{det}
$$

예를 들어 $640 \times 480$ 사진에서 컵 상자의 가운데가 $(320,\ 120)$ 이면 정답은 $(320 \div 640,\ 120 \div 480) = (0.5,\ 0.25)$ 입니다. 지시문이
"컵" 을 말할 때 VLM 출력이 컵의 위치를 담도록 학습시키는 loss 입니다.

</details>

**확인 문제.** pretraining 한 step 에 예시 16,384 개, 모두 200,000 step 이면 학습에 쓴 예시는 모두 몇 개일까요? 같은 예시가 여러 번 쓰여도 따로 셉니다.

<details><summary>답 보기</summary>

$$
16{,}384 \times 200{,}000 = 3{,}276{,}800{,}000
$$

답은 약 33 억 개입니다.

</details>

## 결과

저자들은 GR-1 실물 작업에서 GR00T N1 과, pretraining 없이 그 작업 데이터로만 처음부터 학습한 [Diffusion Policy](../diffusion-policy/README.md)
를 비교했습니다. 데이터는 작업마다 모은 시연 전체를 쓴 경우와 그중 10% 만 쓴 경우로 나눴고, 작업은 물건을 그릇에 옮기기, 물건을 서랍·상자에 넣고
닫기, 공장 물건 다루기, 두 로봇의 협동 네 종류입니다.

| 모델 | 데이터 10% | 데이터 전체 |
| --- | --- | --- |
| Diffusion Policy | 10.2% | 46.4% |
| GR00T-N1-2B | 42.6% | 76.8% |

![GR-1 실물 작업의 평균 성공률. 데이터 10% 일 때 Diffusion Policy 는 10.2% 를 냈고 GR00T N1 은 42.6% 를 냈다. 데이터 전체일 때는 46.4% 와 76.8% 다](figures/real-results.svg)

위 표는 논문 표 3 의 네 종류 작업 평균입니다. GR00T N1 은 데이터 10% 만으로 42.6% 를 기록해서, 데이터 전체를 쓴 Diffusion Policy 의 46.4% 와
$46.4 - 42.6 = 3.8$%p 차이밖에 나지 않았습니다. simulation 벤치마크 세 곳(RoboCasa, 양팔 작업 묶음 DexMG, GR-1 tabletop)에서도 작업마다 시연
100 개로 학습했을 때, 세 곳의 작업 57 개를 합친 평균 성공률은 Diffusion Policy 가 33.4% 이고 GR00T N1 은 45.0% 였습니다. 저자들은 post-training 데이터가 아주 많아지면
pretraining 의 효과가 줄어드는 것이 자연스럽다고도 적었습니다.

실물 시연의 10% 만 쓰는 post-training 에 생성 영상을 1 : 1 로 섞자 GR-1 실물 작업 8 가지의 평균 성공률이 5.8%p 올랐습니다.

<details><summary><b>심화: pretraining 만 마친 모델과 생성 영상의 효과</b></summary>

post-training 없이 pretraining 만 마친 모델도 GR-1 에서 왼손으로 집어 오른손에 건네야 하는 작업에서 성공률이 76.6%(15 번 중 11.5 번)였고,
처음 보는 물체를 처음 보는 그릇에 넣는 작업에서는 73.3%(15 번 중 11 번)였습니다. 물체를 집었지만 그릇에 넣지 못하면 0.5 번으로 셌습니다.

생성 영상을 post-training 에 섞은 효과는 아래와 같습니다. RoboCasa 에서는 latent action 과 IDM pseudo-action 을 모두 써 봤고, 실물에서는 IDM
pseudo-action 만 썼습니다.

| 실험 | 작업당 실물 시연 | 성공률이 오른 폭(평균) |
| --- | --- | --- |
| RoboCasa | 30 개 | 4.2%p |
| RoboCasa | 100 개 | 8.8%p |
| RoboCasa | 300 개 | 6.8%p |
| GR-1 실물 8 가지 | 시연의 10% | 5.8%p |

</details>

post-training 을 하면 pretraining 에서 배운 행동이 사라지기도 합니다. 저자들은 "빨간 사과를 집어 바구니에 넣어라" 를 시키면서 사과를 일부러
왼손 쪽에 두었습니다. pretraining 만 마친 모델은 움직임이 덜 매끄러워도 왼손으로 사과를 집어 오른손에 건넨 뒤 바구니에 넣었습니다. 반면 같은 작업으로
post-training 한 모델은 이 상황에서 실패했는데, post-training 데이터에서는 모두 오른손만 써서 손을 바꿔 건네는 장면이 없었기 때문입니다.

**확인 문제.** 데이터 10% 에서 전체로 늘렸을 때 성공률이 오른 폭은 두 모델이 각각 몇 %p 일까요?

<details><summary>답 보기</summary>

| 모델 | 전체 − 10% |
| --- | --- |
| Diffusion Policy | $46.4 - 10.2 = 36.2$%p |
| GR00T-N1-2B | $76.8 - 42.6 = 34.2$%p |

오른 폭은 비슷하지만 GR00T N1 은 출발점(10% 의 42.6%)이 이미 훨씬 높습니다. pretraining 의 효과는 데이터가 적을 때 크게 보입니다.

</details>

## N1.5 이후의 변화

NVIDIA 는 GR00T N1 뒤에 N1.5, N1.6, N1.7 을 차례로 공개했습니다. VLM 과 flow matching diffusion transformer, 로봇별 encoder·decoder 라는 큰 틀은
그대로 두고 부분마다 바꿨습니다.

N1.5 연구 페이지에 따르면 N1.5 의 VLM 은 Eagle 2.5 에서 출발해 사진 속에서 지시문이 가리키는 물체를 찾는 능력(grounding)을 더 학습한
모델이고, pretraining 과 fine-tuning 내내 얼려 둡니다. image encoder 와 언어 모델 사이의 MLP 연결부는 단순하게 바꾸고 layer normalization 을 더했습니다.
pretraining 데이터에는 DreamGen 의 neural trajectory 를 넣었습니다.

flow matching loss 에는 FLARE loss 를 더했습니다. 모델의 내부 숫자가 미래 장면의 embedding(장면을 요약한 숫자 묶음)과 가까워지도록 맞추는 loss 이고,
저자들은 이 loss 가 policy 성능을 높이고 사람의 영상에서 직접 배울 수 있게 해 준다고 적었습니다.

실물 GR-1 에서는 과일 두 개 중 지시한 하나를 접시에 옮기는 작업으로 N1 과 비교했습니다. 목표 과일은 왼손 쪽과 오른손 쪽에 절반씩 놓았습니다.
지시문대로 움직이는 비율(language following)은 N1 의 46.6% 에서 93.3% 로, 전체 성공률은 43.3% 에서 83.0% 로 올랐습니다.
이 값은 이 작업 하나의 결과라서, 앞에서 본 네 종류 작업의 평균(42.6%, 76.8%)과는 작업과 설정이 달라 같은 줄에 놓고 비교하지 않습니다.

N1.6 의 공개 구현 설명에 따르면 VLM 은 NVIDIA 내부의 Cosmos-Reason-2B 변형으로 바뀌었고, diffusion transformer 는
N1.5 의 16 층에서 32 층으로 커졌습니다. N1.5 에는 VLM 출력 뒤에 transformer 4 층짜리 연결부가 있었는데 N1.6 은 이를 없애고, 대신
pretraining 동안 VLM 의 맨 위 4 층을 학습하도록 풀었습니다. 이 연결부는 위의 image encoder 와 언어 모델 사이의 MLP 연결부와는 다른 부분입니다.

또 대부분의 로봇에서 관절 각도나 손끝 위치의 절댓값 대신 지금 상태에서의 차이(state-relative action)로 덩어리를 만듭니다. 예를 들어 지금 30° 인 관절을 32° 로
보내는 경우와 지금 50° 인 관절을 52° 로 보내는 경우는 같은 움직임입니다. 절댓값으로는 32° 와 52° 라는 다른 숫자가 되지만, state-relative 로는 둘 다 $+2°$ 가 됩니다.

![절댓값 action 과 state-relative action 의 비교. 예로 든 30° → 32° 와 50° → 52° 는 절댓값으로 32 와 52 이고, state-relative 로는 둘 다 +2 다](figures/relative-action.svg)

같은 움직임이 같은 숫자로 나타나므로, 자세가 조금 다른 상황에서 배운 움직임을 옮겨 쓰기 쉽습니다.

N1.7 의 공개 구현 설명(main branch 의 README)에 따르면 VLM 은 Qwen3-VL 구조의 Cosmos-Reason2-2B 로 바뀌었고 덩어리 길이는 40 으로 늘었습니다.
손끝(end-effector, EEF)의 위치와 방향도 지금
자세에서의 차이로 적는 relative EEF action 을 로봇과 사람에 같은 형식으로 쓰고, 사람 영상 dataset 인 EgoScale 2 만 시간을 pretraining 에 넣었습니다.
같은 형식이라서 사람 영상에서 배운 것을 로봇 제어에 옮겨 쓸 수 있습니다.

| 버전 | VLM | diffusion transformer | 덩어리 길이 | 바뀐 점 |
| --- | --- | --- | --- | --- |
| N1 | Eagle-2, 12 번째 층 출력 | 16 층 | 16 | data pyramid, latent action, 로봇별 MLP |
| N1.5 | Eagle 2.5 에서 출발, 얼림 | 16 층 | 16 | FLARE loss, image encoder–언어 모델 연결부 단순화 |
| N1.6 | Cosmos-Reason-2B 변형, 맨 위 4 층 학습 | 32 층 | 16 | state-relative action, VLM 뒤 4 층 연결부 제거 |
| N1.7 | Cosmos-Reason2-2B | 16 층 | 40 | relative EEF action, 사람 영상 2 만 시간 |

![GR00T 버전별 변화. N1, N1.5, N1.6, N1.7 을 차례로 놓고 칸마다 VLM, diffusion transformer 층 수, 덩어리 길이, 주요 변화를 적었다](figures/versions.svg)

**확인 문제.** 30 Hz 로봇에서 덩어리 길이가 16 에서 40 으로 늘면, 덩어리 하나가 덮는 시간은 몇 초에서 몇 초가 될까요?

<details><summary>답 보기</summary>

$16 \div 30 \approx 0.53$ 초에서 $40 \div 30 \approx 1.33$ 초가 됩니다. 덩어리 전체를 다 실행하지 않고 앞부분만 실행하는 것은 그대로입니다.

</details>

## 핵심 질문

답을 열기 전에 자기 말로 먼저 말해 봅니다.

humanoid 조종 데이터가 모자란 이유는 무엇이고, data pyramid 의 세 층은 각각 무엇을 주고 무엇이 모자랄까요?

<details><summary>답 보기</summary>

humanoid 조종 데이터는 사람이 한 건씩 모아야 해서 적습니다(GR-1 88 시간). GR00T N1 은 사람 영상(바닥), simulation 과 생성 영상(가운데),
실물 로봇 데이터(꼭대기)를 data pyramid 로 쌓아 한 모델로 학습합니다. 바닥은 양이 많지만 관절 값이 없고, 가운데는 GPU 시간으로 늘릴 수 있지만 만든
데이터이며, 꼭대기는 실제 몸의 기록이지만 양이 적습니다.

</details>

System 2 와 System 1 은 각각 무엇을 맡고, π0 와는 어떻게 이어 붙이는 방식이 다를까요?

<details><summary>답 보기</summary>

Eagle-2 VLM(System 2, 13.4 억)이 사진과 지시문을 읽고, 그 12 번째 층 출력을 diffusion transformer(System 1)가 cross-attention 으로 참조해 action 을 만듭니다.
π0 는 두 부분이 같은 self-attention 층 안에서 만나 층 수를 맞춰야 하지만, GR00T N1 은 따로 둔 cross-attention block 으로 참조해서 맞출 필요가 없습니다. 숫자 개수가
다른 로봇은 로봇마다 따로 둔 encoder·decoder 가 공통 길이의 token 으로 바꿉니다.

</details>

flow matching 으로 action chunk 를 어떻게 만들고, 덩어리를 실행하는 동안 다음 덩어리 계산은 제때 끝날까요?

<details><summary>답 보기</summary>

noise 에서 출발해 속도의 $\frac{1}{4}$ 배씩 4 step 을 더해 action 16 개를 만들고, 학습할 때의 정답 속도는 $A_t - \epsilon$ 입니다. 덩어리의 앞부분만 실행하는 동안 다음
덩어리를 계산하는데, 30 Hz 로봇이 앞 8 개(약 267 ms)를 실행하면 Thor 의 105 ms 계산이 끝나지만 앞 2 개(약 67 ms)만 실행하면 끝나지 않습니다.

</details>

action 이 없는 영상에는 정답을 어떻게 붙일까요?

<details><summary>답 보기</summary>

두 방법이 있습니다. VQ-VAE 로 두 장면 사이의 움직임을 요약한 latent action 은 영상만 있으면 만들 수 있지만 어느 로봇의 관절 값도 아닙니다. 실물 로봇 데이터로 학습한 IDM 은
두 장면 사이의 action 을 짐작한 pseudo-action 을 붙이는데, 그 로봇이 찍힌 생성 영상에 씁니다.

</details>

결과표에서 pretraining 은 적은 데이터에 어떤 도움을 주고, 어떤 한계가 있을까요?

<details><summary>답 보기</summary>

GR-1 실물 작업에서 데이터 10% 의 GR00T N1(42.6%)이 데이터 전체의 Diffusion Policy(46.4%)에 가까웠습니다. 다만 post-training 데이터에 없는 행동(손 바꿔 건네기)은
post-training 뒤에 사라질 수 있습니다.

</details>

GR00T 도 π0 처럼 시연과 만든 데이터를 따라 하도록 학습하므로, 직접 시도해 받은 reward 로 더 나아지지는 않습니다. 성공 여부를 reward 로 삼아
VLA 를 더 학습하는 방법은 [VLA + RL](../vla-rl/README.md) 에서 다룹니다. neural trajectory 를 만든 영상 생성 모델은 다음 장면을
예측하는 모델입니다. 이런 모델을 데이터 생성뿐 아니라 행동을 고르는 planning 에도 쓰는 방법은 [World Model](../world-model/README.md) 에서 다룹니다.

## 참고 자료

- NVIDIA, [GR00T N1: An Open Foundation Model for Generalist Humanoid Robots](https://arxiv.org/abs/2503.14734) (2025) — 구조와 flow matching 식(2.1 절),
  latent action·neural trajectory·simulation 기록(2.2 절), 학습 설정과 단일 GPU fine-tuning 의 batch size(2.3 절), 결과(4.4 절의 표 2·3), 학습 hyperparameter(부록 D 의 표 6),
  데이터별 시간(표 7)
- S. Ye 외, [Latent Action Pretraining from Videos](https://arxiv.org/abs/2410.11758) (2024) — 두 장면 사이의 움직임을 VQ-VAE 로 latent action 으로 만드는 LAPA
- Z. Jiang 외, [DexMimicGen](https://arxiv.org/abs/2410.24185) (2024) — 사람 시연 60 개를 물체별 구간으로 나눠 옮겨 21,000 개로 늘린 방법
- J. Jang 외, [DreamGen](https://arxiv.org/abs/2505.12705) (2025) — 영상 생성 모델로 neural trajectory 를 만드는 4 단계와 새 동작·새 환경 실험
- NVIDIA GEAR, [GR00T N1.5](https://research.nvidia.com/labs/gear/gr00t-n1_5/) — 얼린 VLM, 단순화한 연결부, FLARE, language following 46.6% → 93.3% 의 실물 결과
- NVIDIA, [Isaac-GR00T](https://github.com/NVIDIA/Isaac-GR00T) — 공식 구현. main 의 README 에 나온 N1.7 변화(층 수 32 → 16, 덩어리 길이 40, EgoScale 2 만 시간),
  [n1d6 branch](https://github.com/NVIDIA/Isaac-GR00T/tree/n1d6) 의 README 에 나온 N1.6 변화(N1.5 의 16 층, 4 층 연결부 제거)와 기기별 추론 시간,
  [n1-release](https://github.com/NVIDIA/Isaac-GR00T/tree/n1-release) 의 `flow_matching_action_head.py` 에 있는 로봇별 weight 와 정답 속도 계산
- NVIDIA, [GR00T-N1-2B 설정 파일](https://huggingface.co/nvidia/GR00T-N1-2B/blob/main/config.json) — diffusion transformer 16 층(`num_layers`)
- NVIDIA, [Isaac-GR00T 의 image encoder 설정](https://github.com/NVIDIA/Isaac-GR00T/blob/n1-release/gr00t/model/backbone/eagle2_hg_model/config.json) — patch 14 pixel, 입력 224, pixel shuffle 비율 0.5; 같은 branch 의 `gr00t/data/transform/state_action.py` 에 normalization 방식 선택지
- Hugging Face, [LeRobot GR00T 문서](https://github.com/huggingface/lerobot/blob/main/docs/source/groot.mdx) — GR00T N1.7 을 `groot` policy 로 불러 SO-101 데이터로 fine-tuning 하는 명령
- [paper2video 논문 해설 영상](https://www.youtube.com/watch?v=Vg3Vtl-9yO8) — 이 강의의 논문을 풀어 설명한 영상
