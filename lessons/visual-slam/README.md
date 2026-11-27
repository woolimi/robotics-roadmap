---
id: visual-slam
title: Visual SLAM & VIO
branch: estimation
requires: [lidar-slam, camera-geometry]
hours: 2
summary: 카메라 사진만으로 자기 위치와 3D 지도를 함께 만드는 방법을 다룹니다. ORB feature, triangulation, keyframe 과 bundle adjustment, monocular scale, IMU 를 합친 VIO 를 봅니다.
papers:
  - title: "Bundle Adjustment — A Modern Synthesis"
    authors: Bill Triggs, Philip McLauchlan, Richard Hartley, Andrew Fitzgibbon
    year: 2000
    url: https://inria.hal.science/inria-00590128
  - title: "ORB: An efficient alternative to SIFT or SURF"
    authors: Ethan Rublee, Vincent Rabaud, Kurt Konolige, Gary Bradski
    year: 2011
    url: https://doi.org/10.1109/ICCV.2011.6126544
  - title: "ORB-SLAM: A Versatile and Accurate Monocular SLAM System"
    authors: Raúl Mur-Artal, J. M. M. Montiel, Juan D. Tardós
    year: 2015
    url: https://arxiv.org/abs/1502.00956
  - title: "VINS-Mono: A Robust and Versatile Monocular Visual-Inertial State Estimator"
    authors: Tong Qin, Peiliang Li, Shaojie Shen
    year: 2018
    url: https://arxiv.org/abs/1708.03852
  - title: "ORB-SLAM3: An Accurate Open-Source Library for Visual, Visual-Inertial and Multi-Map SLAM"
    authors: Carlos Campos, Richard Elvira, Juan J. Gómez Rodríguez, José M. M. Montiel, Juan D. Tardós
    year: 2021
    url: https://arxiv.org/abs/2007.11898
---

# Visual SLAM & VIO

```animation
visual-slam-intro
```

휴대폰 AR 앱으로 바닥을 몇 초 비추면 가상 의자를 바닥에 올려 둘 수 있고, 휴대폰을 들고 방을 한 바퀴 돌아도 의자는 처음 놓은 자리에
그대로 있습니다. [Camera Geometry](../camera-geometry/README.md) 에서 본 것처럼 사진 한 장에는 방향만 있고 거리가 없는데, 휴대폰은 자기가
몇 m 움직였고 바닥이 어디 있는지를 어떻게 알아낼까요?

휴대폰은 여러 장의 사진에서 같은 점을 찾고, 서로 다른 자리에서 본 그 점의 방향을 겹쳐 거리를 계산합니다. 이렇게 카메라로 자기 위치와
주변 지도를 함께 만드는 방법이 Visual SLAM 이고, 카메라에 IMU(가속도와 회전 속도를 재는 센서)를 더해 움직인 거리의 실제 크기까지 맞추는
방법이 VIO(visual-inertial odometry)입니다. Apple 의 ARKit 문서는 이 위치 추적을 VIO 로 한다고 설명합니다.

공개 라이브러리 ORB-SLAM3 는 논문 Table II 에서 stereo camera 와 IMU 로 드론 dataset EuRoC 의 위치를 sequence 평균 RMS ATE 0.035 m(약 3.5 cm, 10 회 실행 중앙값 기준)로
추정했습니다. RMS ATE 는 추정한 궤적과 정답 궤적의 위치 차이를 제곱해 평균 낸 뒤 제곱근을 씌운 값이라서, 큰 오차일수록 더 크게 반영됩니다.

이제 사진에서 같은 점을 찾아 짝짓는 일부터 함께 해 봅시다.

## Visual SLAM 의 구성

Visual SLAM 은 [LiDAR SLAM](../lidar-slam/README.md) 이 LiDAR scan 으로 하던 일을 카메라 사진으로 합니다. 사진에는 거리가 없으므로 지도는
계산으로 얻은 3D 점으로 만듭니다. 다시 찾기 쉬운 점(feature point)을 여러 사진에서 짝짓고, 두 자리 이상에서 본 방향으로 3D 위치를 계산한 점을
**map point** 라고 합니다. 지도는 map point 수천 개와 그 점들을 본 사진 가운데 골라 둔 몇 장(keyframe)의 pose 로 이루어집니다.

![Visual SLAM 의 세 thread 와 계산 시간](figures/vslam-pipeline.svg)

ORB-SLAM 은 이 일을 thread(한 프로그램 안에서 동시에 실행되는 작업 단위) 세 개로 나눕니다. tracking 은 사진마다 feature 를 map point
와 짝지어 카메라 pose 를 구하고, local mapping 은 keyframe 마다 새 map point 를 만들어 주변 keyframe 과 함께 다듬습니다.
loop closing 은 전에 왔던 곳을 찾아 쌓인 오차를 고칩니다. 세 일의 계산 시간이 서로 다르기 때문에 나눕니다. ORB-SLAM 저자들이 NewCollege
dataset(512 × 382 사진, 20 fps)에서 잰 값은 아래와 같습니다.

| 계산 | 실행 시점 | 걸린 시간 |
| --- | --- | --- |
| tracking 전체 | 사진마다 | 30.57 ms(중앙값) |
| local bundle adjustment | keyframe 마다 | 296.08 ms(중앙값) |
| loop 보정 | loop 를 찾았을 때 | 0.51 ~ 4.69 s(loop 6 번의 최소 ~ 최대) |

20 fps 카메라에서는 50 ms 마다 사진이 들어오므로 tracking 은 그 안에 끝나지만, local bundle adjustment 는 사진이 여섯 장쯤 지나가는 동안
계산해야 합니다($296 \div 50 \approx 5.9$). 무거운 계산은 keyframe 에만 하고, 그동안 tracking 은 지난번에 다듬어 둔 지도로 pose 를
구합니다.

## feature point 와 ORB

흰 벽의 pixel 은 옆 pixel 과 똑같이 생겨서 다음 사진에서 어느 것이 같은 pixel 인지 가릴 수 없고, 책상 모서리 같은 직선 위의 점도 직선을
따라 옮기면 똑같아 보입니다. 두 방향으로 밝기가 바뀌는 모서리 꼭짓점(corner)만 주변과 구별되므로, Visual SLAM 은 corner 를 feature point 로
씁니다.

ORB(Oriented FAST and Rotated BRIEF)는 corner 를 찾는 FAST 와, 찾은 점 주변을 숫자로 요약하는 BRIEF 를 고쳐 묶은 방법입니다. FAST 는 후보
pixel 둘레의 원 위에 있는 16 개 pixel 을 보고, 가운데 pixel 보다 문턱 $t$ 이상 밝은 pixel 이 연속으로 9 개 이상 이어지거나 $t$ 이상 어두운
pixel 이 연속으로 9 개 이상 이어지면 corner 로 봅니다. ORB-SLAM3 코드가 쓰는 OpenCV 의 FAST 기본값이 이 "16 개 중 연속 9 개" 입니다.

$t$ 는 가운데 pixel 과 원 위 pixel 의 밝기 차에 대한 기준입니다. ORB-SLAM3 의 EuRoC 설정은 밝기 0 ~ 255 에서 $t = 20$ 으로 먼저 찾습니다.
사진을 격자로 나눈 칸(cell)마다 corner 를 5 개 이상 찾는 것이 목표인데, 하나도 잡히지 않은 칸에서만 $t = 7$ 로 낮춰 다시 찾습니다.

![ORB feature. 왼쪽은 FAST 의 16 pixel 원 검사이고, 오른쪽은 같은 점(16 bit 중 2 bit 차이)과 다른 점(9 bit 차이)의 descriptor 비교다](figures/vslam-orb.svg)

다른 사진에서 같은 점을 찾으려면 corner 마다 주변 모습을 **descriptor** 라는 숫자 묶음으로 요약해 둡니다. BRIEF 는 corner 주변에서 정해 둔
pixel 짝마다 앞 pixel 이 더 밝으면 1, 아니면 0 을 적는데, ORB-SLAM3 코드는 이 비교를 256 번 해서 descriptor 하나를 256 bit(32 byte)로
만듭니다. ORB 는 여기에 회전과 크기가 달라져도 같은 점을 알아보도록 고쳤습니다.

- 회전: corner 주변 밝기의 무게중심 쪽을 그 점의 방향으로 정하고 pixel 짝의 배치를 그 방향만큼 돌려 비교하므로, 카메라가 기울어도 같은
  점이면 같은 bit 열이 만들어집니다
- 크기: 사진을 여러 크기로 줄인 pyramid 의 각 장에서 corner 를 찾습니다. ORB-SLAM 은 1.2 배씩 줄인 8 장을 쓰는데, 가장 큰 장과 가장 작은
  장의 크기 차이가 $1.2^7 \approx 3.6$ 배라서 가까이서 본 점을 3 배 넘게 멀어진 뒤에도 찾을 수 있습니다

ORB 논문 초록에 따르면 ORB 는 SIFT 보다 100 배쯤(two orders of magnitude) 빠르면서 많은 상황에서 성능이 비슷합니다. ORB-SLAM
은 512 × 384 ~ 752 × 480 사진에서 한 장에 corner 를 1000 개 뽑는데, 사진을 앞에서 본 칸(cell)으로 나눠 칸마다 5 개 이상 찾게 해서 feature 가
사진 한쪽에 몰리지 않습니다.

## feature matching

두 descriptor 가 얼마나 다른지는 값이 다른 bit 의 개수로 재고, 이 개수를 **Hamming distance** 라고 합니다. 두 bit 열에 XOR(같으면 0,
다르면 1)을 하고 1 의 개수를 세면 되므로 CPU 명령 몇 개로 끝납니다. ORB-SLAM3 코드는 256 bit 가운데 50 bit 이하로 다를 때만 짝 후보로
인정합니다. 일부 검색에서는 100 bit 이하까지 허용합니다.

거리가 가장 가까운 후보만 고르면 어떻게 될까요? 바닥 타일이나 창문처럼 똑같은 무늬가 반복되는 곳에서 엉뚱한 짝이 생깁니다. 이를 막으려고
가장 가까운 후보의 거리가 두 번째 후보 거리의 일정 비율보다 작을 때만 짝으로 인정합니다. 이 검사가 ratio test 이고, ORB-SLAM3 코드의
생성자 기본값은 0.6 이지만 tracking 에서는 0.7, 초기화에서는 0.9 처럼 단계마다 다른 값을 넘깁니다. 아래 그림과 퀴즈의 0.6 은 예시값입니다.

![ratio test. 점 A 는 가장 가까운 후보가 20 bit, 두 번째가 60 bit 라 20 이 0.6 × 60 = 36 보다 작아서 짝으로 받는다. 반복 무늬 위의 점 B 는 40 bit 와 45 bit 라 40 이 0.6 × 45 = 27 보다 커서 버린다](figures/vslam-matching.svg)

ratio test 를 지나도 남는 틀린 짝(outlier)은 RANSAC 으로 거릅니다. 짝 몇 개를 무작위로 뽑아 두 사진 사이의 움직임을
계산하고 그 움직임과 맞는 짝이 가장 많은 경우를 고르는 방법으로, VINS-Mono 도 이렇게 합니다. tracking 중의 ORB-SLAM 은 사진
전체를 뒤지지 않고, 카메라가 직전 속도로 움직였다고 가정해 map point 가 찍힐 자리를 먼저 계산한 뒤 그 근처의 feature 만 비교합니다.

**확인 문제.** 어떤 점의 가장 가까운 후보가 30 bit, 두 번째 후보가 40 bit 입니다. ratio 0.6 이면 이 짝을 인정할까요?

<details><summary>답 보기</summary>

문턱은 $0.6 \times 40 = 24$ bit 입니다. 가장 가까운 후보 30 bit 가 24 보다 커서 인정하지 않습니다. 두 후보가 10 bit 밖에 차이 나지 않아
어느 쪽이 진짜 짝인지 확신할 수 없기 때문입니다.

</details>

## triangulation

짝지은 점 하나를 두 keyframe 에서 보면 카메라 중심마다 그 점 쪽으로 뻗은 직선이 하나씩 생기고, 두 직선이 만나는 곳이 점의 3D 위치입니다.
이렇게 방향 두 개로 위치를 구하는 계산을 **triangulation** 이라고 합니다. 카메라 한 대로 하는 Visual SLAM 에서는
[Camera Geometry](../camera-geometry/README.md) 에서 본 stereo camera 의 baseline 자리를 카메라가 움직인 거리가 대신합니다.

옆으로 나란히 움직인 경우에는 Camera Geometry 에서 본 식 $Z = f \times b \div d$ 를 씁니다. 여기서 $f$ 는 pixel 단위 focal length
이고 $b$ 는 두 keyframe 사이에서 카메라가 움직인 거리이며, $d$ 는 같은 점이 두 사진에서 밀려 찍힌 pixel 수(disparity)입니다. Camera Geometry
의 예와 같은 $f = 500$, $b = 0.1$ m 에서 feature 위치가 1 pixel 틀리면 depth 가 얼마나 틀리는지 함께 봅시다.

| 실제 depth | disparity $d$ | $d \pm 1$ pixel 일 때 depth | depth 오차 범위 |
| --- | --- | --- | --- |
| 2 m | $500 \times 0.1 \div 2 = 25$ | $50 \div 26 = 1.92$ ~ $50 \div 24 = 2.08$ m | 약 ±4 % |
| 10 m | $500 \times 0.1 \div 10 = 5$ | $50 \div 6 = 8.33$ ~ $50 \div 4 = 12.5$ m | −17 ~ +25 % |

![triangulation. 두 keyframe 에서 본 직선이 만나는 곳이 점의 위치이고, 먼 점일수록 1 pixel 오차가 만드는 depth 범위가 길다](figures/vslam-triangulation.svg)

같은 1 pixel 오차라도 10 m 앞의 점은 depth 가 8.33 ~ 12.5 m 로 크게 흔들립니다. 먼 점일수록 두 직선이 이루는 각도(parallax)가 작아서
두 직선이 거의 나란해지고, 나란한 두 직선의 교차점은 길게 늘어나기 때문입니다. 카메라가 제자리에서 돌기만 하면 $b = 0$ 이라 parallax 가
없어서 triangulation 을 할 수 없습니다.

실제 시스템은 parallax 가 충분할 때만 점을 만듭니다. ORB-SLAM 은 새 map point 를 확정하기 전에 두 카메라 앞에 있는지(depth 가 양수인지),
parallax 가 충분한지, 다시 투영한 오차가 작은지 확인합니다.

<details><summary><b>심화: 시스템별 parallax 기준</b></summary>

VINS-Mono 는 시작할 때 30 개 넘는 feature 가 이어서 추적되고 parallax 가 20 pixel 을 넘는 두 사진이 나올 때까지 기다립니다. 이때 parallax 는
gyroscope 로 알아낸 회전 때문에 생긴 pixel 이동을 뺀 값입니다. 카메라가 돌기만 해도 pixel 이 움직이지만 거리 정보는 얻을 수 없기 때문입니다.

ORB-SLAM3 는 야외 sequence 에서만 카메라로부터 20 m 넘게 떨어진 점을 버립니다. 논문에 따르면 하늘의 먼 점은 사진에서 거의 움직이지 않아
카메라 pose 에 drift 를 만들 수 있기 때문입니다.

</details>

**확인 문제.** $f = 500$ 인 카메라가 옆으로 0.2 m 움직이며 5 m 앞의 점을 봤습니다. disparity 는 몇 pixel 이고, 1 pixel 틀리면 depth 는 어디부터
어디까지 흔들릴까요?

<details><summary>답 보기</summary>

본문의 식 $Z = f \times b \div d$ 를 $d$ 에 대해 쓰면 $d = 500 \times 0.2 \div 5 = 20$ pixel 입니다. $f \times b = 100$ 이므로 $d = 21$ 이면
$100 \div 21 = 4.76$ m, $d = 19$ 이면 $100 \div 19 = 5.26$ m 라서 4.76 ~ 5.26 m 사이에서 흔들립니다.

</details>

## tracking 과 keyframe

tracking 은 지도가 있어야 시작할 수 있어서 처음 지도는 initialization 으로 따로 만듭니다. monocular 는 첫 사진을 기준으로 잡고 다음 사진들
가운데 parallax 가 충분히 생긴 한 장을 골라, 두 사진에서 짝지은 점을 triangulation 해 첫 map point 를 만듭니다. 짝지은 점만으로는 두 사진 사이의 카메라
움직임 후보가 여럿 나올 수 있습니다. ORB-SLAM 은 후보마다 점을 만들어 보고, 점이 두 카메라 앞에 있고 reprojection error 가 작은 후보가 하나로
뚜렷할 때만 시작하며, 그렇지 않으면 다음 사진을 기다립니다(논문 IV 절).

stereo camera 와 RGB-D camera 는 한 장만으로 시작합니다. 좌우 사진의 disparity 나 depth 센서로 depth 를 바로 알 수 있기 때문입니다.
ORB-SLAM3 코드는 monocular 에서 첫 사진의 corner 가 100 개를 넘고 두 사진의 짝이 100 개 이상일 때, stereo 와 RGB-D 에서 한 장의 corner 가
500 개를 넘을 때 초기화합니다.

지도가 생기면 새 사진의 카메라 pose 는 map point 의 3D 좌표와 이번 사진에서 짝지은 pixel 여러 쌍으로 구합니다. 3D 점들을
투영한 자리가 짝지은 pixel 에 가장 가까워지는 pose 를 찾는 이 문제를 PnP(Perspective-n-Point)라고 합니다.

투영한 자리와 실제로 찍힌 자리 사이의 거리가 **reprojection error** 로, Camera Geometry 에서 calibration 할 때 줄이던 오차와 같습니다. Camera
Geometry 의 카메라($f = 500$, principal point $(320, 240)$)에서 점 $(0.1, -0.05, 1.0)$ 은 pixel $(370, 215)$ 에 찍혔습니다. 지도에 이 점이
$(0.104, -0.052, 1.0)$ 으로 조금 틀리게 들어 있으면, 투영한 자리는 $(500 \times 0.104 + 320,\ 500 \times (-0.052) + 240) = (372, 214)$ 이고
reprojection error 는 $\sqrt{2^2 + 1^2} \approx 2.24$ pixel 입니다.

ORB-SLAM3 는 카메라만 쓸 때 오차가 작은 짝(inlier)이 30 개보다 적으면 tracking 이 실패했다고 보고(IMU 를 함께 쓰면 문턱이 달라집니다),
사진을 지도 속 keyframe 과 비교해 위치를 다시 찾습니다([loop closure 와 place recognition](#loop-closure-와-place-recognition)).

20 fps 카메라를 단 로봇이 0.5 m/s 로 움직이면 사진 사이에 $0.5 \div 20 = 0.025$ m 밖에 움직이지 않아서 이웃한 사진은 거의 같은 장면이고
parallax 도 작습니다. 장면이 충분히 바뀐 사진만 keyframe 으로 지도에 남깁니다.

ORB-SLAM 은 지금 사진과 map point 를 가장 많이 함께 보는 keyframe 을 기준 keyframe 으로 삼습니다. 지금 사진이 map point 를 50 개 이상 추적하면서
그 수가 기준 keyframe 이 추적한 수의 90 % 보다 적으면 장면이 바뀐 것으로 보고 keyframe 을 추가합니다.

추가하려면 조건이 둘 더 맞아야 합니다. 위치를 다시 찾은 뒤 20 장이 지나야 하고, local mapping 이 쉬고 있거나 마지막 keyframe 뒤로 20 장이
지나야 합니다.

keyframe 을 늘리면 빠른 회전에서 tracking 이 덜 끊기지만 bundle adjustment 의 계산량이 늘어납니다. ORB-SLAM 은 keyframe 을 일단 자주
넣고, map point 의 90 % 를 다른 keyframe 세 장 이상이 이미 보는 keyframe 은 나중에 지웁니다.

## bundle adjustment

triangulation 으로 만든 map point 와 PnP 로 구한 pose 에는 각각 오차가 있고, 하나를 고정한 채 다른 하나를 구하면 그 오차가
그대로 다음 계산에 넘어갑니다. **bundle adjustment**(BA)는 여러 keyframe 의 pose 와 그 keyframe 들이 본 map point 의 위치를 한꺼번에 움직여,
모든 관측의 reprojection error 를 더한 값이 가장 작아지도록 다듬습니다. Triggs 등의 정리 논문에 따르면 이름은 3D 점마다 나와 카메라
중심들로 모이는 빛줄기 다발(bundle)을 점과 카메라 위치에 맞춰 함께 조정(adjust)한다는 뜻에서 왔습니다.

![bundle adjustment. 한 관측에서 찍힌 pixel (370, 215) 와 투영한 pixel (372, 214) 사이의 2.24 pixel 이 reprojection error 다](figures/vslam-ba.svg)

모든 keyframe 과 map point 를 매번 다듬으면 지도가 커질수록 계산량이 계속 늘어납니다. ORB-SLAM 의 local BA 는 새 keyframe 과, 그것과
map point 를 함께 보는 keyframe 들(covisible keyframe), 그 keyframe 들이 본 map point 만 움직입니다. 그 점들을 보지만 새 keyframe 과 연결되지
않은 keyframe 은 식에 넣되 고정합니다.

이 계산은 keyframe 마다 약 300 ms 가 걸립니다. ORB-SLAM 은 Levenberg-Marquardt 방법(오차가 줄어드는 쪽으로 값을 조금씩 고치는 일을
반복하는 최적화 방법)으로 풀고, 오차가 지나치게 큰 관측은 중간에 outlier 로 빼냅니다.

지도 전체를 옮기거나 돌려도 reprojection error 는 변하지 않으므로 BA 는 처음 keyframe 의 위치와 회전을 고정해 원점과 방향으로 삼습니다. 그런데
카메라 한 대로 만든 지도는 전체를 같은 비율로 키워도 오차가 그대로라서, 원점과 방향을 고정해도 지도의 크기는 정해지지 않습니다. 이렇게 오차를
바꾸지 않는 움직임(옮기기 3, 돌리기 3, 키우기 1)은 아래 심화의 gauge freedom 입니다.

<details><summary><b>심화: bundle adjustment 의 식과 계산량</b></summary>

keyframe $i$ 의 pose 를 $T_i$, map point $j$ 의 위치를 $X_j$, keyframe $i$ 에서 점 $j$ 가 찍힌 pixel 을 $u_{ij}$ 라고 하면 BA 는 아래 값을
가장 작게 만드는 $T_i$ 와 $X_j$ 를 찾습니다.

$$
C = \sum_{(i,j)} \rho\left( \left\| u_{ij} - \pi(T_i, X_j) \right\|^2 \right)
$$

- $\sum_{(i,j)}$ 는 keyframe $i$ 가 점 $j$ 를 본 모든 관측에 대해 오른쪽 값을 더한다는 기호입니다
- $\|\cdot\|$ 는 vector 의 길이이므로 $\|u_{ij} - \pi(T_i, X_j)\|^2$ 은 reprojection error 의 제곱입니다
- $\pi(T_i, X_j)$ 는 점 $X_j$ 를 pose $T_i$ 의 카메라로 투영한 pixel 입니다
- $\rho$ 는 오차가 큰 관측의 영향을 줄이는 robust cost 입니다. ORB-SLAM 이 쓰는 Huber 함수는 오차가 작을 때는 제곱으로, 클 때는 1차로만
  늘어나서 틀린 짝 하나의 큰 오차가 결과 전체를 흔들지 못합니다
- ORB-SLAM 은 각 관측의 오차를 그 feature 를 찾은 pyramid 층의 크기로 나눠서, 작은 사진에서 찾은 덜 정확한 feature 를 덜 믿습니다

본문 BA 그림의 관측 하나로 기호를 맞춰 보면 아래와 같습니다.

| 이 예의 값 | 기호로 쓴 값 |
| --- | --- |
| keyframe 에서 찍힌 pixel $(370, 215)$ | $u_{ij}$ |
| 지도의 점을 투영한 pixel $(372, 214)$ | $\pi(T_i, X_j)$ |
| 둘의 차이 $(370 - 372,\ 215 - 214) = (-2, 1)$ | $u_{ij} - \pi(T_i, X_j)$ |
| 차이 길이의 제곱 $(-2)^2 + 1^2 = 5$ | $\|u_{ij} - \pi(T_i, X_j)\|^2$ |
| 관측이 이것 하나뿐이고 오차가 작아 $\rho$ 가 제곱을 그대로 둘 때의 합 5 | $C$ |

keyframe 10 장과 map point 1000 개를 다듬는다고 해 봅시다. pose 하나는 위치 3 개와 회전 3 개로 숫자 6 개이고 점 하나는 숫자 3 개라서, 모르는
값은 $10 \times 6 + 1000 \times 3 = 6060$ 개입니다. 점마다 keyframe 4 장에 찍혔다면 관측은 4000 개이고, 관측 하나가 pixel 오차 $u, v$ 두 개를
주므로 식은 8000 개입니다. 투영식에 나눗셈이 들어 있어 식이 직선이 아니므로, 모르는 값 6060 개를 식 8000 개로 푸는 이 문제를
non-linear least squares(오차의 제곱합을 가장 작게 만드는 값을 찾되 식이 직선이 아닌 문제)라고 부릅니다.

이 문제는 지금 값에서 식을 직선으로 근사해 값을 조금 고치는 일을 반복해 풉니다. 이 반복법이 Gauss-Newton 이고, Levenberg-Marquardt 는 한
번에 고치는 폭을 조절해 더 안정적으로 만든 방법입니다. 반복마다 6060 × 6060 크기의 연립방정식이 나오지만, 관측 하나는 pose 하나(6 개)와
점 하나(3 개)에만 걸려 있어서 행렬 대부분이 0 입니다.

점 1000 개의 값 3000 개를 먼저 없애는(소거) 방법이 Schur complement 입니다. 이렇게 하면 keyframe 10 장의 값 60 개만 남은 60 × 60
연립방정식을 풀면 되고, 점은 그 결과로 하나씩 따로 계산합니다. 점 하나가 걸린 식에는 다른 점이 들어 있지 않아 점마다 3 × 3 크기로 따로
없앨 수 있어서, map point 가 keyframe 보다 훨씬 많은 Visual SLAM 에서도 BA 를 실시간으로 할 수 있습니다.

지도 전체를 옮기고(3), 돌리고(3), 같은 비율로 키워도(1) $C$ 는 바뀌지 않습니다. 값이 달라져도 $C$ 가 같은 이 $3 + 3 + 1 = 7$ 개의 자유도를
Triggs 등은 gauge freedom 이라고 부릅니다. 이 7 개는 사진으로 정할 수 없어서 첫 keyframe 을 고정하는 식으로 기준을 따로 정해야 하고,
카메라 한 대로는 크기 1 개를 정할 방법이 없어서 크기는 임의로 둡니다.

</details>

## monocular scale ambiguity

카메라 한 대(monocular)로 만든 지도에서는 카메라가 움직인 거리와 점까지의 거리를 같은 비율로 키워도 사진이 변하지 않아서, 지도의 크기를 알 수
없습니다. Camera Geometry 의 카메라($f = 500$, principal point 의 가로 pixel $c_x = 320$)로 찍은 아래 두 경우를 비교해 봅시다. 카메라가 옆으로
움직이면 점의 가로 위치 $X$ 가 움직인 만큼 줄어든 것으로 계산합니다.

| 경우 | 카메라 이동 | 점의 위치 | 첫 사진의 $u$ | 두 번째 사진의 $u$ |
| --- | --- | --- | --- | --- |
| 작은 세계 | 옆으로 0.5 m | $(0.2, 0, 2)$ | $500 \times 0.2 \div 2 + 320 = 370$ | $500 \times (0.2 - 0.5) \div 2 + 320 = 245$ |
| 2 배 큰 세계 | 옆으로 1.0 m | $(0.4, 0, 4)$ | $500 \times 0.4 \div 4 + 320 = 370$ | $500 \times (0.4 - 1.0) \div 4 + 320 = 245$ |

![monocular scale ambiguity. 두 경우의 점이 두 사진에서 똑같이 pixel 370 과 245 에 찍힌다](figures/vslam-scale.svg)

두 경우의 사진이 pixel 하나까지 똑같아서 사진만 보는 SLAM 은 둘을 가릴 수 없습니다. monocular SLAM 은 길이 하나를 임의로 1 로 정하고 지도를
그 단위로 만듭니다. ORB-SLAM3 코드는 카메라만 쓸 때 initialization 으로 만든 map point 의 depth 중앙값을 1 로 두고, VINS-Mono 도 시작할 때
scale 을 임의로 정합니다.

새 map point 는 이전 점들로 구한 pose 에서 triangulation 하므로 오차가 쌓이고, 오래 움직이면 지도의 단위가 조금씩 바뀝니다. 이것이 scale
drift 입니다.

ORB-SLAM 은 monocular 지도가 위치 3 개, 회전 3 개, scale 1 개를 합한 7 자유도로 어긋날 수 있다고 보고, loop 를 닫을 때 이 7 개를 모두 고칩니다.
scale 까지 포함한 이 변환을 similarity transform(Sim(3))이라고 합니다. ORB-SLAM3 는 EuRoC 평가에서도 monocular 결과를 정답 궤적에 scale 까지
맞춘 뒤 오차를 잽니다.

scale 을 알려면 실제 길이 정보가 하나 더 있어야 하는데, 두 카메라의 간격을 아는 stereo camera, pixel 마다 거리를 재는 RGB-D
camera, 다음 절의 IMU 가 그 정보를 줍니다.

## VIO

IMU(inertial measurement unit)는 가속도(m/s²)를 재는 accelerometer 와 각속도(rad/s)를 재는 gyroscope 를 묶은 센서입니다. 가속도는 처음부터
m 와 s 라는 실제 단위로 재므로 카메라가 모르는 scale 을 IMU 로 정할 수 있습니다. 사진만으로 사진 사이의 움직임을 이어 붙여 pose 를 구하는
방법이 visual odometry 이고, 여기에 IMU 측정을 합쳐 pose 를 구하는 방법이 **VIO** 입니다.

accelerometer 는 이동 가속도만 재지 않고 중력 9.81 m/s² 도 항상 함께 잽니다. 센서가 평평하게 놓여 있으면 가만히 있어도 위쪽으로 9.81 m/s²
를 재고, 기울어 있으면 그 9.81 이 기운 만큼 다른 축으로 나뉘어 들어옵니다.

센서가 기운 정도는 roll(앞뒤 축을 중심으로 옆으로 기운 각), pitch(좌우 축을 중심으로 앞뒤로 숙인 각), yaw(위아래 축을 중심으로 돈 각)로
나타냅니다. roll 과 pitch 를 알면 중력이 어느 방향인지 알 수 있으므로 측정값에서 중력 성분을 빼고, 남은 값을 이동 가속도로 씁니다. roll 과 pitch 는 멈춰 있을 때
중력 방향으로 처음 정하고, 그 뒤로는 gyroscope(회전 속도를 재는 센서)로 회전을 이어 가며 갱신합니다.

예를 들어 평평한 센서가 앞쪽으로 1 m/s² 가속하면 앞쪽 1 m/s² 와 위쪽 9.81 m/s² 를 잽니다. 위쪽 9.81 은 중력이므로 빼면 앞쪽 1 m/s² 가 남습니다.

움직인 거리는 가속도를 두 번 더해 구합니다. 멈춰 있던 카메라가 1 초 동안 1 m/s² 로 가속하면 속도가 0 에서 1 m/s 까지 고르게 늘어나서
평균 속도는 $(0 + 1) \div 2 = 0.5$ m/s 이고, 1 초 동안 $0.5 \times 1 = 0.5$ m 움직입니다. 가속도 $a$ 와 시간 $t$ 로 쓰면 평균 속도 $\frac12 a t$
에 시간 $t$ 를 곱한 $\frac12 a t^2$ 입니다.

같은 1 초 동안 monocular SLAM 이 구한 이동 거리가 2.0 단위라면 지도의 1 단위는 $0.5 \div 2.0 = 0.25$ m 입니다. 실제 VIO 는 이 비교를 IMU
측정 수백 개와 pose 여러 개로 한꺼번에 하는데, ORB-SLAM3 저자들은 2 초 만에 scale 오차 5 %, 15 초 뒤 1 % 를 보고했습니다.

반대로 가속이 없으면 scale 을 정할 수 없습니다. 일정한 속도로만 움직이면 중력을 뺀 값이 0 이라 accelerometer 가 잴 것이 없고, 지도를 2 배로 키우고
속도도 2 배로 잡아도 카메라와 IMU 측정이 모두 그대로 맞습니다. VINS-Mono 저자들도 같은 이유로 멈춘 상태에서는 시작할 수 없다고 설명합니다.
VIO 는 카메라를 움직여 가속을 주며 시작합니다.

![VIO 의 측정 주기와 preintegration](figures/vslam-vio.svg)

IMU 는 빠르게 움직일 때 끊기는 tracking 도 이어 줍니다. EuRoC dataset 의 드론은 카메라가 20 Hz, IMU 가 200 Hz 라서 사진 두 장 사이에 IMU 측정이
10 개 들어옵니다. 카메라가 빨리 돌아 사진이 번지거나 feature 가 화면 밖으로 나가도 gyroscope 로 그사이 얼마나 돌았는지 알 수 있으므로, map
point 가 다음 사진의 어디쯤 찍힐지 예측해 그 근처에서 다시 짝을 찾습니다.

ORB-SLAM3 의 visual-inertial 모드는 IMU 초기화 뒤 추적한 map point 가 15 개보다 적어지면 사진으로는 위치를 잃은 상태로 봅니다. 그 뒤 5 초 동안은 IMU 로
pose 를 이어 가며 다시 짝을 찾고, 5 초 안에 찾지 못하면 새 지도를 시작합니다.

IMU 측정에는 bias(가만히 놓아도 일정하게 더해지는 치우침)가 섞여 있어서, 그대로 적분하면 오차가 쌓입니다. [Kalman Filter](../kalman-filter/README.md)
의 표처럼 0.01 m/s² 의 가속도 bias 는 60 초면 18 m 의 위치 오차를 만들지만, 5 초라면 $\frac12 \times 0.01 \times 5^2 = 0.125$ m 입니다. 사진으로
위치를 다시 찾을 때까지 5 초 동안 이어 붙이기에는 충분합니다.

bias 는 센서마다, 시간에 따라 조금씩 달라서 미리 재 둔 값을 계속 쓸 수 없습니다. VIO 는 bias 도 모르는 값으로 두고 카메라 관측에 맞춰 함께
추정해 측정값에서 뺍니다. 카메라는 오차가 천천히 쌓이고 IMU 는 짧은 시간에만 정확하므로, 5 초 안팎의 짧은 구간은 IMU 를 믿고 그보다 긴
시간은 카메라를 믿으며 둘을 합칩니다.

VIO 계산에는 아래 요소가 들어갑니다.

- preintegration: BA 가 pose 를 고칠 때마다 사진 사이의 IMU 측정을 처음부터 다시 적분하면 계산이 너무 많습니다. 그래서 두 keyframe 사이의 IMU
  측정(EuRoC 에서는 사진 사이마다 10 개)을 앞 keyframe 기준의 상대 움직임(위치 변화·속도 변화·회전) 하나로 미리 적분해 묶어 두고, BA 에서는 이
  묶음을 식 하나로 씁니다
- tightly coupled: VINS-Mono 와 ORB-SLAM3 는 둘 다 preintegration 을 쓰고, feature 관측과 IMU 측정을 한 최적화에 함께 넣습니다. 반대로 loosely
  coupled 는 사진만으로 visual odometry 결과를 먼저 따로 계산하고, 그 pose 를 IMU 와 Kalman filter 로 섞습니다. 따로 계산하면 feature 가 몇 개
  안 남아 visual odometry 가 pose 를 구하지 못할 때 남은 관측까지 버려지지만, 함께 넣으면 그 관측도 그대로 쓸 수 있습니다. 대신 계산은 더
  많습니다
- 관측 가능한 자유도: accelerometer 는 늘 중력을 재므로 중력 방향에서 roll 과 pitch 를 구할 수 있어 drift 없이 정해지고, x, y, z 위치와 중력축
  둘레의 회전(yaw) 4 개만 천천히 어긋납니다. 그래서 VINS-Mono 는 loop 를 닫을 때 이 4 개만 고치는 4-DoF pose graph 를 씁니다. 구조는 LiDAR
  SLAM 의 pose graph 와 같습니다
- 설정값: camera 와 IMU 사이의 상대 pose(extrinsics)와 시간 동기가 틀리면 오류 메시지 없이 틀린 추정이 나옵니다. IMU noise 크기는 Isaac ROS
  Visual SLAM 의 `gyro_noise_density`, `accel_noise_density` 같은 parameter 로 넣는데, Kalman filter 의 $Q$·$R$ 처럼 데이터시트 값에서 출발합니다

> **오해** IMU 를 붙이면 위치 drift 가 사라집니다.
>
> **사실** IMU 는 scale 과 roll·pitch 를 정해 주고 사진이 잠깐 끊긴 구간을 이어 주지만, x·y·z 위치와 yaw 의 오차는 VIO 에서도 천천히 쌓입니다. 이 drift 는 전에 온 곳을 다시 알아보는 loop closure 로 고칩니다.

**확인 문제.** 멈춰 있던 카메라가 2 초 동안 0.5 m/s² (중력을 뺀 값)로 일정하게 가속했고, 같은 시간 동안 monocular SLAM 이 구한 이동 거리는
4 단위입니다. 지도의 1 단위는 몇 m 일까요?

<details><summary>답 보기</summary>

IMU 로 구한 이동 거리는 $\frac12 \times 0.5 \times 2^2 = 1$ m 입니다. 같은 이동이 SLAM 지도에서는 4 단위이므로 1 단위는 $1 \div 4 = 0.25$ m 입니다.

</details>

## loop closure 와 place recognition

Visual SLAM 도 [LiDAR SLAM](../lidar-slam/README.md) 처럼 전에 왔던 곳을 다시 알아보면 loop closure 로 쌓인 오차를 고칩니다. 알아본 뒤에는
LiDAR SLAM 의 pose graph 처럼 keyframe 의 pose 를 edge 로 이어 고리의 어긋남을 모든 edge 에 나눠 고칩니다.

전에 본 장소인지 사진으로 판단하는 일을 place recognition 이라고 하고, ORB-SLAM, VINS-Mono, ORB-SLAM3 는 모두 bag of words 라이브러리
DBoW2 를 씁니다. DBoW2 는 많은 사진에서 모은 binary descriptor(ORB-SLAM 계열은 ORB, VINS-Mono 는 BRIEF)를 비슷한 것끼리 묶어 "단어" 로
정해 둡니다.

사진 한 장은 단어마다 나온 횟수를 센 목록으로 바꿔 지도 속 keyframe 들의 목록과 빠르게 비교합니다. 목록이 비슷한 후보가 나오면 두 사진의
feature 를 짝지어 한 pose 로 설명되는지(짝 대부분이 그 pose 에서 서로 맞는지) 확인하고, 맞을 때만 loop 로 인정합니다.

위치를 잃었을 때 다시 찾는 relocalization 도 같은 방식입니다. ORB-SLAM3 는 여기에 여러 지도를 함께 관리하는 Atlas 를 더해, 위치를 다시 찾지
못하면 새 지도를 시작했다가 예전 장소를 다시 보면 두 지도를 합칩니다.

## ORB-SLAM3 와 VINS-Mono

아래 표의 정확도는 ORB-SLAM3 논문 Table II 의 EuRoC RMS ATE(absolute trajectory error)입니다.

| 항목 | ORB-SLAM3 (2021) | VINS-Mono (2018) |
| --- | --- | --- |
| 센서 | monocular·stereo·RGB-D camera, IMU 를 쓰거나 쓰지 않는 구성, pinhole·fisheye 렌즈 | monocular camera + IMU |
| feature 짝짓기 | ORB descriptor 를 비교해 짝짓습니다 | Shi-Tomasi corner(가로·세로 두 방향 모두 밝기가 크게 바뀌는 점을 고르는 검출법)를 KLT optical flow 로 다음 사진까지 따라갑니다. 사진마다 100 ~ 300 개를 유지합니다 |
| 최적화 | keyframe 과 covisible keyframe 의 local BA 를 하고, 필요하면 IMU 항을 함께 넣습니다 | 최근 keyframe 몇 장의 sliding window 안에서 feature 와 IMU 를 함께 최적화합니다 |
| loop closure | DBoW2 기반 place recognition, Atlas 의 여러 지도 병합 | DBoW2 + 4-DoF pose graph |
| EuRoC monocular + IMU 평균 RMS ATE | 0.043 m | 0.110 m |

KLT optical flow 는 feature 주변의 작은 밝기 무늬를 조금씩 밀어 보며 다음 사진에서 어디로 옮겨 갔는지 찾는 방법이라, descriptor 를 비교할
필요가 없어 계산이 가볍습니다. VINS-Mono 의 값은 ORB-SLAM3 저자들이 그 코드를 기본 설정으로 실행해서 얻었습니다.

저자들은 그 차이(약 $0.110 \div 0.043 \approx 2.6$ 배)가 ORB-SLAM3 가 오래전에 본 keyframe 의 map point 도 BA 에 다시 쓰기 때문이라고
설명합니다. sliding window 안의 최근 keyframe 만 최적화하면, loop 로 알아보기 전에는 같은 곳을 다시 지나도 그 전 관측을 쓸 수 없습니다.

ROS 2 로봇에서는 NVIDIA 의 Isaac ROS Visual SLAM package 가 stereo camera 로 이 계산을 GPU 로 하고, `tracking_mode` 를 1 로 두면 IMU 를
합친 VIO 로 동작합니다.

ROS 2 의 node 는 기능 하나를 맡아 실행되는 프로그램이고, tf 는 frame 사이의 위치 관계를 알리는 정보입니다. 이 package 의 node 는 기본 설정에서
`odom` → `base_link` tf 를 직접 발행합니다. `base_link` 의 부모 frame 은 하나만 있을 수 있으므로, `robot_localization` 으로 바퀴 odometry 와
합칠 때는 `publish_odom_to_base_tf` 를 꺼서 이 tf 를 한 node 만 발행하게 합니다.

## 실패 상황

Visual SLAM 은 corner 를 찾아 짝지어야 동작하므로 corner 가 사라지면 실패합니다. ARKit 문서도 카메라가 빈 벽을
비출 때, 장면이 너무 어두울 때, 너무 빠르게 움직이거나 흔들릴 때 추적 품질이 떨어진다고 설명합니다.

| 상황 | 일어나는 일 | 숫자 |
| --- | --- | --- |
| 흰 벽, 무늬 없는 바닥 | FAST 가 corner 를 거의 찾지 못해 짝 수가 줄어듭니다 | ORB-SLAM3 는 카메라만 쓸 때 inlier 가 30 개 미만이면 tracking 실패로 봅니다 |
| 빠른 회전 | 셔터가 열린 동안 상이 옆으로 번져 corner 가 뭉개집니다 | 노출 시간을 10 ms 로 가정하면 90°/s 에서 약 7 pixel 번집니다(아래 계산) |
| 어두운 곳 | 밝기 차가 FAST 문턱 아래로 떨어집니다 | 밝기 차 40 인 corner 가 30 % 로 어두워지면 $40 \times 0.3 = 12$ 라서 문턱 20 에서는 빠지고 7 에서만 잡힙니다 |
| 먼 점만 보이는 야외 | 가까운 feature 가 모자라 scale 과 가속도 bias 가 어긋납니다 | ORB-SLAM3 의 visual-inertial 결과도 TUM-VI 의 일부 긴 야외 sequence 에서는 10 ~ 70 m 수준의 오차였습니다 |

motion blur 의 길이는 셔터가 열린 시간(노출 시간) $t_e$ 동안 카메라가 돈 각도로 정해집니다. 각속도 $\omega$ 로 돌면 사진 가운데의 점은
$f \times \omega \times t_e$ pixel 만큼 번집니다. EuRoC 카메라의 focal length 는 ORB-SLAM3 설정 파일에 $f_x = 458.654$ pixel 로 적혀 있습니다.
노출 시간은 조명에 따라 달라서, 10 ms(0.01 s)로 가정하고 회전 속도별로 계산해 봅시다.

| 회전 속도 | 계산 | 번진 길이 |
| --- | --- | --- |
| 30°/s (0.52 rad/s) | $458.654 \times 0.52 \times 0.01$ | 약 2.4 pixel |
| 90°/s (1.57 rad/s) | $458.654 \times 1.57 \times 0.01$ | 약 7.2 pixel |
| 180°/s (3.14 rad/s) | $458.654 \times 3.14 \times 0.01$ | 약 14.4 pixel |

FAST 가 보는 16 pixel 원은 반지름 3 pixel 이라 지름이 7 pixel 정도라서, 상이 그만큼 번지면 원 위의 밝기 차가 고르게 뭉개져 corner 로 잡히기 어렵습니다.
빠르게 도는 로봇에서 tracking 이 끊기는 것도 이 때문입니다.

![EuRoC V203 에서 ORB-SLAM3 의 센서 구성별 RMS ATE. monocular 실패, stereo 0.521 m, monocular + IMU 0.027 m, stereo + IMU 0.024 m](figures/vslam-v203.svg)

IMU 를 합치면 이런 순간을 넘길 수 있습니다. ORB-SLAM3 저자들이 가장 어렵다고 꼽은 EuRoC V203 에서(Table II) monocular 는 끝까지
추적하지 못했고 stereo 는 오차가 0.521 m 였지만, IMU 를 합친 두 구성은 2 ~ 3 cm 로 추정했습니다. TUM-VI dataset 에서 어두운 원통형
미끄럼틀을 내려가는 구간처럼 feature 가 거의 없는 곳도 visual-inertial 모드는 끝까지 처리했습니다.
로봇에 카메라를 붙일 때는 흰 벽이나 바닥만 보지 않게 방향을 정하고, 빠르게 도는 로봇이면 노출 시간을 짧게 잡고 IMU 를 함께 씁니다.

**확인 문제.** $f = 500$ pixel 인 카메라를 단 로봇이 60°/s 로 돌고, 노출 시간은 20 ms 입니다. 사진 가운데의 점은 몇 pixel 번질까요?

<details><summary>답 보기</summary>

60° 는 $60 \times \pi \div 180 \approx 1.05$ rad 이므로 각속도는 1.05 rad/s 입니다. 본문의 식 $f \times \omega \times t_e$ 에 넣으면
$500 \times 1.05 \times 0.02 \approx 10.5$ pixel 입니다. FAST 가 보는 원의 지름(약 7 pixel)보다 길어서 corner 를 찾기 어렵습니다.

</details>

## 핵심 질문

답을 열기 전에 자기 말로 먼저 말해 봅니다.

Visual SLAM 은 사진에서 어떻게 map point 를 만들고, 먼 점과 가까운 점 가운데 어느 쪽이 더 정확할까요?

<details><summary>답 보기</summary>

사진마다 ORB feature 를 찾아 Hamming distance 와 ratio test 로 짝짓고, 두 keyframe 에서 본 방향으로 map point 를 triangulation 합니다. 1 pixel
오차가 2 m 앞에서는 ±4 % 지만 10 m 앞에서는 −17 ~ +25 % 라서, 가까운 점일수록 정확합니다.

</details>

tracking 과 bundle adjustment 는 각각 무엇을 하고, 왜 계산 주기가 다를까요?

<details><summary>답 보기</summary>

tracking 은 사진마다 map point 를 투영해 reprojection error 가 작은 pose 를 구하고(ORB-SLAM 에서 약 30 ms), 장면이 바뀐 사진만 keyframe 으로
남깁니다. bundle adjustment 는 keyframe 의 pose 와 map point 를 함께 다듬는 무거운 계산이라(약 300 ms) keyframe 에만 합니다.

</details>

카메라 한 대로는 왜 지도의 실제 크기를 알 수 없고, IMU 는 이를 어떻게 풀까요?

<details><summary>답 보기</summary>

0.5 m 움직이며 2 m 앞을 본 경우와 1 m 움직이며 4 m 앞을 본 경우가 똑같이 찍혀서 사진만으로는 둘을 가릴 수 없습니다. IMU 가 잰 가속도에서 중력을 빼고
이동 거리를 m 단위로 구하면 scale 을 정할 수 있고(ORB-SLAM3 는 2 초에 5 %), 사진이 번지거나 feature 가 사라진 몇 초 동안 pose 를 이어
갑니다.

</details>

Visual SLAM 으로는 로봇이 지도 위 어디 있는지 알 수 있지만 어느 길로 갈지는 정할 수 없고, 듬성듬성한 map point 는 그대로 장애물 지도로
쓸 수도 없습니다. [Path Planning](../path-planning/README.md) 에서는 지도를 장애물
비용 지도(costmap)로 바꾸고 그 위에서 경로를 찾는 방법을 다룹니다.

## 참고 자료

- Campos 외, [ORB-SLAM3](https://arxiv.org/abs/2007.11898) (2021) — thread 구성(III 절), IMU 초기화와 tracking 을 잃었을 때의 처리(V 절),
  EuRoC 센서 구성별 결과(Table II)
- Mur-Artal 외, [ORB-SLAM](https://arxiv.org/abs/1502.00956) (2015) — 지도 initialization(IV 절), ORB 추출 설정(1000 개, 8 층, 1.2 배), keyframe
  조건(V-E 절), local BA, Table I 의 thread 별 계산 시간
- Qin 외, [VINS-Mono](https://arxiv.org/abs/1708.03852) (2018) — KLT 기반 front-end, IMU preintegration, scale 을 알려면 가속이 필요한 이유,
  4-DoF pose graph
- Rublee 외, [ORB: An efficient alternative to SIFT or SURF](https://doi.org/10.1109/ICCV.2011.6126544) (2011) — ORB 의 원 논문. SIFT 대비 속도는 초록, 방향 계산과 pyramid 는 OpenCV [ORB tutorial](https://github.com/opencv/opencv/blob/4.x/doc/py_tutorials/py_feature2d/py_orb/py_orb.markdown),
  16 pixel 원 검사는 OpenCV [FAST tutorial](https://github.com/opencv/opencv/blob/4.x/doc/py_tutorials/py_feature2d/py_fast/py_fast.markdown)
- Triggs 외, [Bundle Adjustment — A Modern Synthesis](https://inria.hal.science/inria-00590128) (2000) — cost function, sparse 한 연립방정식
  풀이, gauge freedom, 1 절의 이름 유래
- [ORB-SLAM3 source code](https://github.com/UZ-SLAMLab/ORB_SLAM3) — `src/Tracking.cc` 의 inlier 문턱(30·50·15), 초기화 시작 조건과 처음 지도의
  depth 정규화, `src/ORBextractor.cc` 의 256 bit descriptor 와 FAST 문턱 전환, `src/ORBmatcher.cc` 의 Hamming 문턱(50·100)과 ratio,
  `Examples/Monocular/EuRoC.yaml` 의 ORB·카메라 설정
- Apple, [Understanding World Tracking](https://developer.apple.com/documentation/arkit/understanding-world-tracking) — ARKit 의 VIO 위치 추적과,
  빈 벽·어둠·빠른 움직임에서 추적이 나빠진다는 주의 사항
- NVIDIA, [Isaac ROS Visual SLAM](https://github.com/NVIDIA-ISAAC-ROS/isaac_ros_visual_slam) — ROS 2 의 stereo VIO package. README 와
  `isaac_ros_cuvslam/src/visual_slam_node.cpp` 의 parameter 기본값
