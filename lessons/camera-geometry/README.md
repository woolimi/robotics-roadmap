---
id: camera-geometry
title: Camera Geometry
branch: grasping
requires: [transforms]
hours: 2
summary: pixel 과 3D 점을 잇는 pinhole model, intrinsics·extrinsics·lens distortion, checkerboard calibration 과 homography, ArUco marker pose, ROS 2 의 camera_info·image_proc 를 다룹니다.
papers:
  - title: "A Flexible New Technique for Camera Calibration"
    authors: Zhengyou Zhang
    year: 2000
    url: https://www.microsoft.com/en-us/research/publication/a-flexible-new-technique-for-camera-calibration/
  - title: "Multiple View Geometry in Computer Vision (2nd ed.)"
    authors: Richard Hartley, Andrew Zisserman
    year: 2004
    url: https://www.robots.ox.ac.uk/~vgg/hzbook/
  - title: "Automatic generation and detection of highly reliable fiducial markers under occlusion"
    authors: S. Garrido-Jurado, R. Muñoz-Salinas, F. J. Madrid-Cuevas, M. J. Marín-Jiménez
    year: 2014
    url: https://doi.org/10.1016/j.patcog.2014.01.005
  - title: "Infinitesimal Plane-Based Pose Estimation"
    authors: Toby Collins, Adrien Bartoli
    year: 2014
    url: https://doi.org/10.1007/s11263-014-0725-5
---

# Camera Geometry

```animation
camera-geometry-intro
```

ROS 2 에서 카메라 driver 를 켜면 사진 topic 옆에 `camera_info` 라는 topic 이 하나 더 나오고, 사진에서 컵을 찾는 detector 가 컵이
pixel $(370, 215)$ 에 있다고 알려 줍니다. 그런데 팔을 뻗으려면 로봇 base 에서 앞으로 몇 m, 옆으로 몇 m, 위로 몇 m 인지 숫자 세 개가
필요합니다. pixel 두 숫자에서 3D 위치 세 숫자를 얻으려면 카메라의 무엇을 알아야 하고, 모자란 숫자 하나는 어디서 채워야 할까요?

빛이 렌즈 중심 한 점을 지나 곧게 들어온다고 보는 pinhole model 로 계산하면, pixel 하나는 렌즈 중심에서 뻗은 방향 하나에 대응하고 그
방향은 focal length, principal point, lens distortion 계수로 정해집니다. 이 숫자는 Zhang(2000)의 checkerboard calibration 으로 구해
`camera_info` 에 담고, 사진에 없는 거리는 depth camera, stereo camera, 크기를 아는 marker 로 채웁니다.

## pixel 좌표와 camera frame

디지털 사진은 색이 하나씩 칠해진 작은 점이 바둑판처럼 늘어선 것이고, 이 점 하나를 pixel 이라고 합니다. 사진 속 위치는 왼쪽 위 pixel 을
$(0, 0)$ 으로 두고 오른쪽으로 $u$ pixel, 아래로 $v$ pixel 떨어진 자리를 $(u, v)$ 로 적고, 이를 pixel 좌표라고 합니다. 수학의 좌표평면과 달리 $v$ 는
아래로 갈수록 커집니다.

![640×480 사진의 pixel 좌표. 왼쪽 위가 (0, 0) 이고 u 는 오른쪽으로 갈수록 커지고 v 는 아래쪽으로 갈수록 커진다. 가운데 (320, 240) 과 점 (370, 215) 가 표시되어 있다](figures/image-pixels.svg)

3D 점이 어디에 찍히는지 계산하려면 그 점을 카메라에 붙인 frame 에서 재야 합니다. 원점은 렌즈 중심이고 $z$ 축은 카메라가 바라보는
앞쪽을 향하며, 이 $z$ 축을 optical axis 라고 합니다. $x$ 축은 사진의 오른쪽을 향하고 $y$ 축은 사진의 아래쪽을 향해서 pixel 의 $u$·$v$ 와 방향이
같고, 이렇게 맞춘 frame 을 camera optical frame 이라고 합니다.

이 frame 에서 점의 좌표는 $x$·$y$·$z$ 축을 따라 잰 거리를 대문자 $X$·$Y$·$Z$ 로 써서 $(X, Y, Z)$ 로 적습니다. 점 $(0.1, -0.05, 1.0)$ 은 앞으로 1 m,
오른쪽으로 0.1 m, 위로 0.05 m 떨어진 점입니다($y$ 축이 아래쪽이라 $Y$ 가 음수면 위쪽).

![camera frame. 렌즈 중심이 원점이고 축 방향은 z 앞·x 오른쪽·y 아래다. 점 (0.1, −0.05, 1.0) 은 앞으로 1 m, 오른쪽으로 0.1 m, 위로 0.05 m 떨어져 있다](figures/camera-frame.svg)

ROS 의 좌표 규약 REP 103 은 로봇 몸체 frame 을 $x$ 앞, $y$ 왼쪽, $z$ 위로 정해서, 카메라에는 이름 끝에 `_optical` 을 붙인 frame 을 따로
둡니다. RealSense 의 ROS 2 driver 도 `camera_link` 와 별개로 `camera_color_optical_frame` 을 내보냅니다. 투영으로 얻은 점을 `camera_link`
좌표로 잘못 읽으면 앞쪽 1 m 가 위쪽 1 m 로 바뀝니다.

## pinhole projection

pinhole model 은 렌즈를 작은 구멍 하나로 보고, 점과 구멍을 잇는 직선이 상이 맺히는 면(image plane)을 지나는 자리에 그 점이 찍힌다고
계산합니다. image plane 을 렌즈 중심에서 앞으로 1 m 인 곳에 두면, 앞으로 2 m, 오른쪽으로 0.4 m 인 점으로 그은 직선은 앞으로 1 m 를 갔을 때
오른쪽으로 0.2 m 를 지납니다. 두 직각삼각형이 닮아서 image plane 위의 자리는 "옆으로 간 거리 ÷ 앞으로 간 거리" 입니다.

![위에서 내려다본 pinhole model. 렌즈 중심에서 앞으로 2 m, 오른쪽 0.4 m 인 점으로 직선을 그으면 앞으로 1 m 인 image plane 에서는 오른쪽 0.2 m 를 지난다. 두 직각삼각형은 모양이 같고 크기만 2 배 다르다](figures/similar-triangles.svg)

이렇게 depth(카메라 앞쪽 거리) $Z$ 로 나눈 $x_n = X/Z$, $y_n = Y/Z$ 를 normalized coordinates 라고 합니다. 여기에 normalized coordinates 의
1 이 몇 pixel 인지 정하는 배율인 **focal length** $f$ 를 곱하고, optical axis 가 찍히는 pixel 인 **principal point** $(c_x, c_y)$ 를
더하면 pixel 좌표가 됩니다. 이 강의의 예시 카메라는 640×480 사진에 $f_x = f_y = 500$, $(c_x, c_y) = (320, 240)$ 으로 둡니다.

| 단계 | 점 $(0.1, -0.05, 1.0)$ | 점 $(-0.2, 0.1, 2.0)$ |
| --- | --- | --- |
| ① depth 로 나누기 | $(0.1, -0.05)$ | $(-0.1, 0.05)$ |
| ② $f = 500$ 곱하기 | $(50, -25)$ | $(-50, 25)$ |
| ③ $(320, 240)$ 더하기 | $(370, 215)$ | $(270, 265)$ |

![3D 점이 pixel 이 되는 세 단계. (0.1, −0.05, 1.0) 은 Z 로 나누기 → (0.1, −0.05), 500 곱하기 → (50, −25), (320, 240) 더하기 → (370, 215) 순서로 바뀐다. 아랫줄은 (−0.2, 0.1, 2.0) 이 (270, 265) 가 되는 같은 계산이다](figures/pixel-steps.svg)

세 단계를 모은 식이 pinhole model 의 투영(projection) 식입니다.

$$
u = f_x \frac{X}{Z} + c_x, \qquad v = f_y \frac{Y}{Z} + c_y
$$

pixel 단위의 $f$ 는 렌즈의 focal length(mm)를 pixel 하나의 크기(mm)로 나눈 값입니다. RealSense 문서가 D435 의 depth 오차를 계산할 때 넣은 값은
사진 가로 848 pixel 과 가로 시야각(HFOV) 90° 입니다. 시야각이 90° 면 사진 가장자리로 들어오는 빛은 정면에서 45° 기울어 있습니다. 45° 로 들어오는 빛은 옆으로 간 길이와
앞으로 간 길이가 같아서(옆 길이 ÷ 앞 길이 = 1) 가장자리의 normalized coordinates 는 1 입니다. 가운데에서 가장자리까지 $848 \div 2 = 424$ pixel 이
$f \times 1$ 이므로 $f = 424$ 입니다.

**확인 문제.** $f_x = f_y = 500$, $(c_x, c_y) = (320, 240)$ 인 카메라에서 camera frame 의 점 $(0.2, 0.1, 2.0)$ 은 어느 pixel 에 찍힐까요?

<details><summary>답 보기</summary>

1. depth 로 나누기: $(0.2 \div 2.0,\ 0.1 \div 2.0) = (0.1, 0.05)$
2. $f$ 곱하기: $(500 \times 0.1,\ 500 \times 0.05) = (50, 25)$
3. principal point 더하기: $(50 + 320,\ 25 + 240) = (370, 265)$

</details>

## intrinsics 와 camera_info

$f_x, f_y, c_x, c_y$ 는 렌즈와 센서가 정하는 카메라 자체의 숫자라 **intrinsics** 라고 부르고, 3×3 행렬 $K$ 하나에 모아 적습니다.

$$
K = \begin{bmatrix} f_x & 0 & c_x \\ 0 & f_y & c_y \\ 0 & 0 & 1 \end{bmatrix}, \qquad
s \begin{bmatrix} u \\ v \\ 1 \end{bmatrix} = K \begin{bmatrix} X \\ Y \\ Z \end{bmatrix}
$$

오른쪽 식은 $K$ 를 3D 점에 곱한 결과가 $(u, v, 1)$ 에 어떤 수 $s$ 를 곱한 것과 같다는 뜻이고, $s$ 는 그 점의 depth $Z$ 입니다. $K$ 를 점
$(-0.2, 0.1, 2.0)$ 에 곱하면 $(540, 530, 2.0)$ 이고, 셋째 숫자 2.0 으로 나누면 앞의 표와 같은 pixel $(270, 265)$ 가 나옵니다.

<details><summary><b>심화: K 의 곱셈을 한 줄씩</b></summary>

행렬에 vector 를 곱할 때는 행렬의 각 줄과 vector 의 숫자를 원소끼리 곱해 더합니다. 점 $(-0.2, 0.1, 2.0)$ 으로 계산하면 아래와 같습니다.

| $K$ 의 줄 | 원소끼리 곱해 더하기 | 결과 |
| --- | --- | --- |
| $(500, 0, 320)$ | $500 \times (-0.2) + 0 \times 0.1 + 320 \times 2.0$ | $540$ |
| $(0, 500, 240)$ | $0 \times (-0.2) + 500 \times 0.1 + 240 \times 2.0$ | $530$ |
| $(0, 0, 1)$ | $0 \times (-0.2) + 0 \times 0.1 + 1 \times 2.0$ | $2.0$ |

셋째 줄이 $Z$ 를 그대로 꺼내므로 $s = Z$ 입니다. $K$ 를 normalized coordinates 끝에 1 을 붙인 $(-0.1, 0.05, 1)$ 에 곱하면 $K$ 의 셋째 열에 있는 $c_x$, $c_y$ 가 1 과
곱해져 "principal point 더하기" 가 곱셈 안에 들어가고, 결과는 바로 $(270, 265, 1)$ 입니다. 일반적인 $K$ 에는 pixel 축이 기울어진 정도를 적는
skew 가 첫 줄 둘째 원소에 들어가고, 예시 카메라에서는 0 입니다.

</details>

ROS 2 의 `CameraInfo` 메시지는 이 숫자를 아래 항목에 담습니다.

| 항목 | 내용 | 예시 카메라 |
| --- | --- | --- |
| `width`, `height` | calibration 할 때의 사진 크기 | 640, 480 |
| `k` | $K$ 를 줄 순서로 펼친 9 개 | $[500, 0, 320, 0, 500, 240, 0, 0, 1]$ |
| `d` | 사진이 휜 정도를 적은 lens distortion 계수 | 5 개 |
| `p` | 왜곡을 보정한 사진에 쓰는 3×4 행렬 | $K$ 에 넷째 열을 붙인 모양(카메라 하나면 0, stereo 의 오른쪽 카메라는 baseline 이 들어감) |

RealSense 의 librealsense 는 같은 숫자를 `rs2_intrinsics` 구조체의 `fx`, `fy`, `ppx`, `ppy` 와 distortion 계수 5 개로 제공하고, ROS 2 driver 는
이 숫자를 `/camera/camera/color/camera_info` 로 내보냅니다.

> **오해** intrinsics 는 카메라마다 하나입니다.
>
> **사실** intrinsics 는 사진 크기마다 다릅니다. 같은 센서를 640×480 대신 1280×960 으로 읽으면 pixel 이 가로세로 두 배로 촘촘해져서 $f$ 는 1000, principal point 는 $(640, 480)$ 이
> 되므로, driver 의 해상도를 바꾸면 그 해상도의 `camera_info` 를 써야 합니다.

## 카메라 한 대로 알 수 없는 거리

점 $(0.1, -0.05, 1.0)$, $(0.2, -0.1, 2.0)$, $(0.3, -0.15, 3.0)$ 은 세 좌표를 모두 같은 배수로 키운 점입니다. depth 로 나누면 배수가 지워지므로
셋 다 normalized coordinates 가 $(0.1, -0.05)$ 이고 pixel $(370, 215)$ 에 찍힙니다. 이처럼 렌즈 중심에서 뻗은 직선 하나 위의 점은 거리와
상관없이 같은 pixel 에 찍힙니다. 그래서 pixel 로는 방향만 알 수 있고 거리는 알 수 없습니다.

![위에서 내려다본 그림. 렌즈 중심에서 뻗은 직선 하나 위에 1 m, 2 m, 3 m 거리의 세 점이 있고, 세 점 모두 image plane 의 같은 자리 x = 0.1(pixel u = 370)에 찍힌다](figures/same-ray.svg)

같은 이유로 사진 속 크기만으로는 물체가 작은지 멀리 있는지 가릴 수 없습니다. 물체의 위쪽 끝과 아래쪽 끝이 카메라에서 같은 거리 $Z$ 에 있다고 하면,
두 끝의 세로 pixel 은 $f Y_1 / Z + c_y$ 와 $f Y_2 / Z + c_y$ 입니다. 둘을 빼면 $c_y$ 가 지워지고 $Y_2 - Y_1$ 은 물체의 실제 높이이므로, 사진
속 높이는 $f \times \text{실제 높이} \div \text{거리}$ 가 됩니다. $f = 500$ 이면 1 m 앞의 10 cm 컵도 $500 \times 0.1 \div 1 = 50$ pixel 이고 2 m 앞의
20 cm 상자도 $500 \times 0.2 \div 2 = 50$ pixel 이라, 둘은 사진에서 같은 크기로 찍힙니다. 거꾸로 실제 크기를 알면 거리 $= f \times \text{실제 크기} \div \text{사진 속 크기}$ 로
구할 수 있고, 뒤에서 볼 ArUco marker 가 이 원리를 씁니다.

![1 m 앞의 10 cm 컵과 2 m 앞의 20 cm 상자를 같은 카메라로 찍으면 둘 다 사진에서 50 pixel 높이로 찍힌다](figures/size-distance.svg)

## depth 를 아는 경우의 back-projection

pixel 마다 depth 를 알면 투영의 세 단계를 거꾸로 밟아 3D 점을 되찾을 수 있고, 이 계산을 back-projection 이라고 합니다.

| 단계 | pixel $(370, 215)$, depth 1.0 | pixel $(370, 215)$, depth 2.0 |
| --- | --- | --- |
| ① principal point 빼기 | $(50, -25)$ | $(50, -25)$ |
| ② $f = 500$ 으로 나누기 | $(0.1, -0.05)$ | $(0.1, -0.05)$ |
| ③ depth 곱하기 | $(0.1, -0.05, 1.0)$ | $(0.2, -0.1, 2.0)$ |

$$
X = \frac{(u - c_x)\,Z}{f_x}, \qquad Y = \frac{(v - c_y)\,Z}{f_y}
$$

②까지는 depth 와 상관없이 같은 방향이고, ③에서 depth 를 곱해야 점 하나로 정해집니다. RealSense 같은 depth camera 는 pixel 마다 거리를 재서
depth image 를 만듭니다. 다만 depth 카메라와 color 카메라는 서로 다른 자리에 놓인 렌즈라서, 같은 점이 두 사진에서 다른 pixel 에 찍힙니다.

ROS 2 driver 의 `align_depth.enable` 을 켜면 depth 를 color 카메라의 pixel 에 맞춘 `aligned_depth_to_color/image_raw` 가 나옵니다. color 사진에서
찾은 $(u, v)$ 의 depth 를 여기서 읽어 color 카메라의 intrinsics 로 back-projection 하면 됩니다(librealsense 의 `rs2_deproject_pixel_to_point`).
모든 pixel 에 이 계산을 하면 3D 점의 모음인 point cloud 가 됩니다(`depth_image_proc` 의 `point_cloud_xyz_node`).

**확인 문제.** 예시 카메라에서 pixel $(270, 265)$ 의 depth 가 4.0 m 라면 camera frame 의 3D 점은 무엇일까요?

<details><summary>답 보기</summary>

1. principal point 빼기: $(270 - 320,\ 265 - 240) = (-50, 25)$
2. $f$ 로 나누기: $(-50 \div 500,\ 25 \div 500) = (-0.1, 0.05)$
3. depth 곱하기: $(-0.1 \times 4.0,\ 0.05 \times 4.0,\ 4.0) = (-0.4, 0.2, 4.0)$

</details>

## stereo camera 와 depth 오차

카메라 두 대를 옆으로 나란히 놓은 것을 stereo camera 라고 하고, 두 카메라 사이의 거리를 baseline $b$ 라고 합니다. 같은 점이 두 사진에서
옆으로 밀려 찍힌 pixel 수가 disparity $d$ 인데, 가까운 점일수록 많이 밀립니다. 아래 표의 오른쪽 카메라는 왼쪽 카메라보다 0.1 m 오른쪽에 있어서
그 카메라에서 본 점의 $X$ 가 0.1 작습니다.

| 3D 점 (왼쪽 카메라 기준) | 왼쪽 $u$ | 오른쪽 $u$ | disparity |
| --- | --- | --- | --- |
| $(0.1, -0.05, 1.0)$ | $500 \times 0.1 \div 1 + 320 = 370$ | $500 \times 0 \div 1 + 320 = 320$ | 50 |
| $(0.2, -0.1, 2.0)$ | $500 \times 0.2 \div 2 + 320 = 370$ | $500 \times 0.1 \div 2 + 320 = 345$ | 25 |

![stereo camera. 왼쪽 사진에서는 두 점이 같은 pixel 370 에 찍히지만, 0.1 m 오른쪽에 놓인 카메라에서는 1 m 점이 320 에 찍히고 2 m 점이 345 에 찍혀 disparity 가 50 과 25 로 갈린다](figures/stereo.svg)

왼쪽 $u$ 에서 오른쪽 $u$ 를 빼면 $fX/Z - f(X - b)/Z = fb/Z$ 라서 depth 는 $Z = fb/d$ 입니다. 표의 첫 줄은 $500 \times 0.1 \div 50 = 1.0$ m 이고,
둘째 줄은 $500 \times 0.1 \div 25 = 2.0$ m 입니다.

ROS 2 에서는 이 baseline 을 오른쪽 카메라 `camera_info` 의 `p` 첫 줄 넷째 원소 $T_x$ 에 적습니다. 왼쪽 카메라 좌표의 점에 `p` 를 곱하면 $u = f_x X/Z + T_x/Z$ 이고,
오른쪽 카메라가 본 점의 가로 좌표는 $X - b$ 라서 $f_x (X - b)/Z = f_x X/Z - f_x b/Z$ 입니다. 그래서 $T_x = -f_x \times b$ 이고, 예시 카메라에서는 $-500 \times 0.1 = -50$ 입니다.

disparity 는 두 사진에서 같은 점을 찾아 구하므로 1 pixel 보다 작은 오차가 생기고, 먼 점일수록 $d$ 가 작아서 같은 오차라도 depth 가
크게 바뀝니다. RealSense 문서에 따르면 D435 의 baseline 은 50 mm 이고 depth 정밀도가 가장 좋은 해상도는 848×480 입니다. 같은 문서가 depth 오차 곡선을
그릴 때 넣은 값은 HFOV 90° 와 disparity 오차(subpixel) 0.08 pixel 이라, 앞에서 구한 $f = 424$ 와 함께 계산한 depth 오차는 아래와 같습니다.

| 거리 $Z$ | disparity $424 \times 0.05 \div Z$ | 0.08 pixel 틀렸을 때 depth 오차 |
| --- | --- | --- |
| 1 m | 21.2 | 약 4 mm |
| 2 m | 10.6 | 약 15 mm |
| 4 m | 5.3 | 약 60 mm |

![D435 의 값으로 계산한 stereo depth 오차. f = 424, baseline 50 mm, disparity 오차 0.08 pixel 을 넣으면 depth 오차가 1 m 에서 약 4 mm, 2 m 에서 약 15 mm, 4 m 에서 약 60 mm 로 거리의 제곱에 비례해 커진다](figures/stereo-depth-error.svg)

거리가 2 배가 되면 오차는 4 배가 되므로, 정밀하게 집으려면 카메라를 물체 가까이 두고 찍습니다.

<details><summary><b>심화: depth 오차가 거리의 제곱에 비례하는 이유</b></summary>

1 m 의 disparity 는 $424 \times 0.05 \div 1 = 21.2$ pixel 이고, 이것이 21.12 로 잡히면 depth 는 $21.2 \div 21.12 \approx 1.0038$ m 로 약 4 mm
틀립니다. 일반적으로 $Z = fb/d$ 에서 disparity 가 $\Delta d$ 만큼 작게 잡히면 depth 는 $fb/(d - \Delta d)$ 가 되고, 원래 depth 와의 차이는
$fb\,\Delta d / \bigl(d\,(d - \Delta d)\bigr)$ 입니다. $\Delta d$ 가 $d$ 보다 훨씬 작으면 $d - \Delta d \approx d$ 라서 차이는
$fb\,\Delta d / d^2$ 에 가깝고, 여기에 $d = fb/Z$ 를 넣으면 아래 식이 됩니다.

$$
\Delta Z \approx \frac{Z^2\,\Delta d}{f\,b}
$$

$Z = 2$ m 면 $4 \times 0.08 \div (424 \times 0.05) = 0.32 \div 21.2 \approx 0.0151$ m 로 표의 15 mm 와 같습니다. 식에서 $\Delta Z$ 는 $b$ 와 $f$ 에
반비례하므로, 다른 값이 같을 때 baseline 이 2 배면 오차는 절반입니다.

</details>

## extrinsics

물체의 위치는 보통 로봇 base 나 지도처럼 카메라 밖의 frame(world frame)에서 필요합니다. world frame 의 점 $p_w$ 를 rotation $R$ 과
translation $t$ 로 camera frame 의 점으로 바꿉니다.

$$
p_c = R\,p_w + t
$$

$R$ 이 identity matrix $I$ 이고 $t = (-0.1, 0, 1.0)$ 이면 world 의 점 $(0.2, -0.05, 0)$ 은 $(0.2 - 0.1,\ -0.05,\ 0 + 1.0) = (0.1, -0.05, 1.0)$ 이
되어 pixel $(370, 215)$ 에 찍힙니다. 이 $R$ 과 $t$ 를 **extrinsics** 라고 합니다. 카메라가 놓인 자리와 방향을, world 점을 camera 점으로 바꾸는 변환으로 적은 값입니다.

$R$ 은 숫자가 9 개이지만 열이 서로 수직이고 길이가 1 이라는 조건 때문에, 회전 방향은 roll-pitch-yaw 처럼 각도 3 개로 정해집니다. 그래서 extrinsics 의
숫자는 rotation 3 개와 translation 3 개를 합쳐 6 개입니다.

> **오해** $t$ 는 world 에서 본 카메라의 위치입니다.
>
> **사실** $t$ 는 world 원점을 camera 좌표로 적은 값입니다. 위 예에서 $t = (-0.1, 0, 1.0)$ 이지만 카메라는 world 의 $(0.1, 0, -1.0)$ 에 있고, world 에서 본 카메라 위치는 $-R^\top t$ 입니다.

$R$ 옆에 $t$ 를 넷째 열로 붙인 3×4 행렬 $[R \mid t]$ 에, world 좌표 끝에 1 을 붙인 vector 를 곱하면 $R\,p_w + t$ 가 한 번에 계산됩니다.
여기에 $K$ 를 곱하면 world 의 점에서 pixel 까지를 식 하나로 쓸 수 있습니다.

$$
s \begin{bmatrix} u \\ v \\ 1 \end{bmatrix} = K\,[R \mid t] \begin{bmatrix} X_w \\ Y_w \\ Z_w \\ 1 \end{bmatrix}
$$

| 구분 | 담긴 숫자 | 바뀌는 때 | ROS 2 에서 담는 곳 |
| --- | --- | --- | --- |
| intrinsics $K$ | $f_x, f_y, c_x, c_y$ | 렌즈·해상도를 바꿀 때 | `camera_info` 의 `k` |
| extrinsics $[R \mid t]$ | rotation 3, translation 3 | 카메라를 옮기거나 돌릴 때 | tf2 의 transform(역변환 형태) |

tf2 에 넣는 transform 은 이 변환의 역변환입니다. `base_link` → `camera_color_optical_frame` transform 은 camera 좌표의 점을 base_link 좌표로 바꾸는
$T_{\text{base,cam}}$ 이고([Transforms](../transforms/README.md) 의 $T_{ab}$ 와 같은 방향), world 를 `base_link` 로 두면 $[R \mid t]$ 의 역변환입니다. 이 역변환의 rotation 은
$R^\top$, translation 은 base 에서 본 카메라 위치 $-R^\top t$ 입니다.

고정된 카메라면 이 transform 을 로봇 몸체의 모양을 적는 URDF 나 고정 transform 을 계속 내보내는 `static_transform_publisher` 에 적습니다. 카메라 장치 하나 안에도 extrinsics 가
있습니다. RealSense driver 의 README 에 실린 D435i 의 `extrinsics/depth_to_color` 예를 보면 depth 카메라가 color 카메라에서 오른쪽으로 약 0.0149 m 떨어져 있습니다.

<details><summary><b>심화: 카메라가 optical axis 둘레로 90° 돈 경우</b></summary>

$t = (0, 0, 2.0)$ 이고 $R$ 이 아래 행렬이면, world 의 점 $(0.1, -0.2, 0)$ 은 아래 순서로 pixel 이 됩니다.

$$
R = \begin{bmatrix} 0 & -1 & 0 \\ 1 & 0 & 0 \\ 0 & 0 & 1 \end{bmatrix}
$$

| 단계 | 계산 | 결과 |
| --- | --- | --- |
| $R\,p_w$ | $(0 \times 0.1 + (-1) \times (-0.2),\ 1 \times 0.1,\ 0)$ | $(0.2, 0.1, 0)$ |
| $t$ 더하기 | $(0.2, 0.1, 0) + (0, 0, 2.0)$ | $(0.2, 0.1, 2.0)$ |
| $K$ 곱하기 | $(500 \times 0.2 + 320 \times 2,\ 500 \times 0.1 + 240 \times 2,\ 2.0)$ | $(740, 530, 2.0)$ |
| 셋째 숫자로 나누기 | $(740 \div 2,\ 530 \div 2)$ | $(370, 265)$ |

![world 의 점에서 pixel 까지. world 점 (0.1, −0.2, 0) 이 extrinsics [R | t] 로 camera frame 의 (0.2, 0.1, 2.0) 이 되고, intrinsics K 를 곱하면 (740, 530, 2.0) 이 되며, depth 로 나누면 pixel (370, 265) 가 된다](figures/world-to-pixel.svg)

표의 앞 두 줄($R\,p_w$ 와 $t$ 더하기)은 카메라를 어디에 두었는지에 따라 바뀌고, 뒤 두 줄($K$ 곱하기와 나누기)은 카메라 자체에 따라 바뀝니다.

</details>

**확인 문제.** $R = I$, $t = (0, 0.1, 2.0)$ 일 때 world 의 점 $(0.2, -0.2, 0)$ 은 예시 카메라의 어느 pixel 에 찍힐까요?

<details><summary>답 보기</summary>

1. camera frame 으로: $p_c = (0.2,\ -0.2 + 0.1,\ 0 + 2.0) = (0.2, -0.1, 2.0)$
2. depth 로 나누기: $(0.1, -0.05)$
3. $f$ 곱하고 principal point 더하기: $(50 + 320,\ -25 + 240) = (370, 215)$

</details>

## lens distortion

실제 카메라는 유리 렌즈로 빛을 모으기 때문에 사진 가장자리로 갈수록 곧은 선이 휘어 찍힙니다. 이 어긋남을 lens distortion 이라고 합니다. 가장
큰 성분은 점을 중심 쪽으로 당기거나 바깥으로 미는 radial distortion 입니다. normalized coordinates 의 원점에서 점까지의 거리를
$r$($r^2 = x_n^2 + y_n^2$)이라 하면, 휘어진 자리 $(x_d, y_d)$ 는 원래 자리에 $r$ 에 따라 달라지는 배율을 곱한 곳입니다.

$$
x_d = x_n\,(1 + k_1 r^2 + k_2 r^4), \qquad y_d = y_n\,(1 + k_1 r^2 + k_2 r^4)
$$

$k_1$, $k_2$ 는 렌즈마다 다른 distortion 계수입니다. $k_1$ 이 음수면 가장자리가 안으로 오므라드는 barrel distortion 이고, 양수면 바깥으로
늘어나는 pincushion distortion 입니다. OpenCV 의 예제 checkerboard 사진 13 장으로 $k_1$, $k_2$ 만 쓰는 calibration 을 실행하면 $k_1 \approx -0.281$,
$k_2 \approx 0.078$ 이 나옵니다.

| 점 $(x_n, y_n)$ | $r^2$ | 배율 $1 + k_1 r^2 + k_2 r^4$ | $f = 500$ 카메라의 pixel (휘기 전 → 휜 뒤) |
| --- | --- | --- | --- |
| $(0.3, 0)$ | 0.09 | $1 - 0.0253 + 0.0006 \approx 0.975$ | $(470, 240) \to (466, 240)$ |
| $(0.6, 0.45)$ | 0.5625 | $1 - 0.1581 + 0.0247 \approx 0.867$ | $(620, 465) \to (580, 435)$ |

![OpenCV 예제 카메라의 radial distortion. 회색 곧은 격자가 파란 격자처럼 바깥쪽이 오므라들어 찍히는 barrel distortion 이고, 모서리 점 (0.6, 0.45) 는 중심 쪽으로 13% 당겨진다](figures/distortion.svg)

중심에 가까운 점은 2.5% 만 당겨지지만 모서리 근처 점은 13% 당겨져 50 pixel 어긋납니다. distortion 은 normalized coordinates 에 곱하는 배율이라
투영의 세 단계 가운데 depth 로 나눈 뒤, $f$ 를 곱하기 전에 들어갑니다.

OpenCV 와 `CameraInfo` 의 `plumb_bob` 모델은 여기에 두 가지를 더합니다. $r^6$ 에 곱하는 $k_3$ 와, 렌즈가 센서와 완전히 평행하지 않아 생기는 tangential distortion 의
계수 $t_1$, $t_2$ 입니다. 그래서 계수는 $(k_1, k_2, t_1, t_2, k_3)$ 5 개이고 이 순서로 `d` 에 적으며, OpenCV 도 같은 순서를 씁니다. 어안 렌즈에는 `equidistant` 모델이 따로 있습니다.
ROS 2 `image_proc` 의 rectify node 는 `image` 와 `camera_info` 로 왜곡을 보정한 `image_rect` 를 내보내고, 그 뒤의 계산은 distortion 없는 pinhole model 로 합니다.

> **오해** distortion 은 사진 전체를 조금 줄이는 것입니다.
>
> **사실** 배율이 $r$ 에 따라 달라서 가운데는 거의 그대로이고 가장자리만 크게 휩니다. 전체를 같은 비율로 줄이는 것은 $f$ 를 바꾸는 것과 같아서 곧은 선이 곧게 남습니다.

**확인 문제.** $k_1 = -0.1$, $k_2 = 0$ 인 렌즈에서 normalized 점 $(0.6, 0.8)$ 은 어디로 옮겨질까요?

<details><summary>답 보기</summary>

1. $r^2 = 0.6^2 + 0.8^2 = 0.36 + 0.64 = 1$
2. 배율: $1 + (-0.1) \times 1 = 0.9$
3. 휘어진 자리: $(0.6 \times 0.9,\ 0.8 \times 0.9) = (0.54, 0.72)$

$k_1$ 이 음수라 중심 쪽으로 당겨졌습니다.

</details>

## checkerboard calibration 과 reprojection error

intrinsics 와 distortion 계수는 제품마다 조금씩 달라서, 생김새를 정확히 아는 물체를 찍어 거꾸로 구합니다. 이 일을 camera calibration 이라고
하고, 흑백 정사각형이 번갈아 칠해진 checkerboard 를 많이 씁니다.

정사각형 한 변의 길이를 알면 안쪽 corner 마다 판에 붙인 frame(board frame)에서의 좌표를 알 수 있고, 판이 평평하니 모든 corner 의 $Z$ 는 0 입니다.

![checkerboard 와 board frame. 안쪽 corner 가 가로 9 개, 세로 6 개 있고, 원점은 왼쪽 위 corner 이고 모든 corner 의 Z 는 0 이다. 판을 여러 각도로 기울여 찍는다](figures/checkerboard.svg)

지금 추측한 카메라 숫자(intrinsics 와 distortion 계수)와 판의 자리(extrinsics)로 corner 를 투영한 pixel 과, 사진에서 찾은 corner 의
pixel 사이의 거리를 **reprojection error** 라고 합니다. 사진에서 $(373, 219)$ 에 찾은 corner 를 $(370, 215)$ 로 투영했다면 $\sqrt{3^2 + 4^2} = 5$ pixel 입니다.

![reprojection error. 사진에서 찾은 corner (373, 219) 와 지금 추측한 숫자로 투영한 자리 (370, 215) 사이의 거리가 5 pixel 이다](figures/reprojection.svg)

corner 가 많으면 거리를 제곱해 평균한 뒤 제곱근을 취한 RMS(root mean square)로 모읍니다. 거리가 1, 7 pixel 인 corner 두 개면
$\sqrt{(1 + 49) \div 2} = 5$ pixel 이라 그냥 평균한 4 보다 큽니다. 제곱을 거치면서 크게 틀린 corner 가 더 크게 반영되기 때문입니다. calibration 은
이 RMS 가 가장 작아지는 숫자를 찾는 문제이고, OpenCV 의 `calibrateCamera` 는 결과와 함께 이 RMS 도 구합니다. OpenCV 예제 사진(640×480,
13 장, 안쪽 corner 9×6)으로 distortion 모델만 바꿔 실행한 결과는 아래와 같습니다.

| distortion 모델 | $f_x$ | $(c_x, c_y)$ | RMS |
| --- | --- | --- | --- |
| 없음 | 557.5 | $(360.1, 235.5)$ | 1.555 pixel |
| $k_1, k_2$ | 536.5 | $(342.4, 234.3)$ | 0.418 pixel |
| 계수 5 개 | 536.1 | $(342.4, 235.5)$ | 0.409 pixel |

distortion 을 빼면 RMS 가 1.5 pixel 을 넘고 $f_x$ 도 약 4% 커집니다. 휘어진 사진을 distortion 없는 모델로 억지로 맞추다 보니 다른 숫자까지
틀어집니다. ROS 2 에서는 `camera_calibration` package 의 `cameracalibrator` node 를 판의 안쪽 corner 수(`--size 8x6`)와 정사각형 한 변의 길이(`--square 0.108`,
m)로 실행하고 판을 여러 자세로 보여 줍니다. 이 node 는 OpenCV 의 calibration 을 써서 기본으로 radial 계수 2 개를 구합니다.

<details><summary><b>심화: 미지수와 숫자 세기</b></summary>

안쪽 corner 가 9×6 인 판의 사진 한 장에는 corner 가 54 개 있어서 pixel 숫자 108 개가 나옵니다. 판을 찍을 때마다 자리와 각도가 달라 extrinsics 6 개가
사진마다 새로 생기므로, 13 장이면 intrinsics 4 개와 distortion 2 개를 더한 미지수 $6 + 13 \times 6 = 84$ 개를 숫자 $13 \times 108 = 1404$ 개로
맞춥니다. 7×5 판을 10 장 찍으면 숫자는 $35 \times 2 \times 10 = 700$ 개이고 미지수는 $6 + 10 \times 6 = 66$ 개입니다.

</details>

**확인 문제.** corner 세 개의 reprojection error 가 각각 0, 0, 3 pixel 이면 RMS 는 얼마일까요?

<details><summary>답 보기</summary>

1. 제곱: $0, 0, 9$
2. 평균: $9 \div 3 = 3$
3. 제곱근: $\sqrt{3} \approx 1.73$ pixel

그냥 평균한 거리 1 보다 큽니다.

</details>

## homography

RMS 를 줄이는 계산에는 시작할 추측이 필요하고, 그 추측을 만드는 첫 단계가 homography 입니다. checkerboard 의 corner 는 모두 $Z = 0$ 입니다. $R$ 의 세 열을 $r_1$, $r_2$, $r_3$ 라 하면
전체 투영식에서 $Z$ 에 곱해지는 것은 $r_3$ 이라, $Z = 0$ 이면 $r_3$ 이 결과에 영향을 주지 않습니다. 그 열을 지우면 3×3 행렬 하나로 판 위의 점 $(X, Y)$ 와 pixel 이 이어집니다.

$$
s \begin{bmatrix} u \\ v \\ 1 \end{bmatrix} = \underbrace{K\,[r_1\ r_2\ t]}_{H} \begin{bmatrix} X \\ Y \\ 1 \end{bmatrix}
$$

$r_1$, $r_2$ 는 $R$ 의 첫째·둘째 열이고, 평면 위의 점을 다른 평면(사진)의 점으로 옮기는 이 3×3 행렬 $H$ 를 homography 라고 합니다.

![homography. 기울어진 checkerboard 의 정사각형 네 꼭짓점이 사진에서는 사다리꼴로 찍힌다. 3×3 행렬 H 하나가 판 위의 점 (X, Y) 를 사진의 pixel (u, v) 로 옮긴다](figures/homography.svg)

판을 기울이면 $H$ 의 셋째 줄이 $(0, 0, 1)$ 이 아니게 되어 나누는 수 $s$ 가 점마다 달라지고, 정사각형이 사다리꼴로 찍힙니다. $H$ 의 모든
숫자에 같은 수를 곱해도 같은 pixel 이 나오므로 숫자 9 개 가운데 8 개만 정하면 됩니다. 점 하나가 $u$ 와 $v$ 의 식 두 개를 주므로 점은 최소
4 개 필요합니다. 바닥을 비추는 mobile robot 카메라도 바닥 위의 점이라면 같은 식이 성립합니다. $H$ 를 곱한 효과를 지우는 역행렬 $H^{-1}$ 을 $(u, v, 1)$ 에 곱하고
셋째 숫자로 나누면 pixel 이 바닥 좌표가 됩니다.

> **오해** homography 는 아무 3D 점에나 쓸 수 있습니다.
>
> **사실** homography 는 평면 위의 점에만 맞습니다. 판에서 튀어나온 점은 $Z$ 가 0 이 아니라서 지운 셋째 열이 다시 필요합니다.

<details><summary><b>심화: 점 4 개로 H 를 구하는 DLT</b></summary>

앞의 extrinsics 예($R = I$, $t = (-0.1, 0, 1.0)$)로 $H$ 를 만들면 $r_1 = (1, 0, 0)$, $r_2 = (0, 1, 0)$ 이고 셋째 열은 $K t = (500 \times (-0.1) + 320,\ 240,\ 1) = (270, 240, 1)$ 이라
$H = [[500, 0, 270], [0, 500, 240], [0, 0, 1]]$ 이고, 판의 점 $(0.2, -0.05)$ 는 $(500 \times 0.2 + 270,\ 500 \times (-0.05) + 240) = (370, 215)$
에 찍힙니다.

pixel 은 $u = \dfrac{h_{11}X + h_{12}Y + h_{13}}{h_{31}X + h_{32}Y + h_{33}}$ 처럼 분수로 계산됩니다($h_{ij}$ 는 $H$ 의 $i$ 번째 줄 $j$ 번째 원소).
양쪽에 분모를 곱하면 나눗셈 없는 식이 됩니다.

$$
u\,(h_{31}X + h_{32}Y + h_{33}) = h_{11}X + h_{12}Y + h_{13}, \qquad
v\,(h_{31}X + h_{32}Y + h_{33}) = h_{21}X + h_{22}Y + h_{23}
$$

위 예로 확인하면 $u = 370$, $(X, Y) = (0.2, -0.05)$ 에서 왼쪽은 $370 \times 1 = 370$, 오른쪽은 $500 \times 0.2 + 270 = 370$ 입니다. 이 식은
$h_{ij}$ 의 일차식이라, 점이 4 개를 넘으면 어긋남의 제곱합이 가장 작은 해를 구할 수 있습니다. $h$ 가 전부 0 이어도 식이 성립하므로 $h$ 의 크기를 1 로 정하고, 이 해를 행렬 계산 한 번(SVD)으로 구합니다.
이 방법을 DLT(direct linear transform)라고 하고, Hartley & Zisserman 의 책 4장에서 자세히 설명합니다.

</details>

## Zhang 의 방법과 refinement

$H = K\,[r_1\ r_2\ t]$ 이므로 $H$ 의 첫째·둘째 열에서 $K$ 의 효과를 되돌리면 $r_1$, $r_2$ 가 나와야 합니다. rotation matrix 의 열은 돌아간
frame 의 축이라 두 열은 길이가 같고 서로 수직입니다. $K$ 를 잘못 추측하면 되돌린 두 열이 이 성질을 어기므로, 사진 한 장의 homography 에서
$K$ 를 정하는 식이 두 개 나옵니다. 이것이 Zhang(2000)의 방법입니다.

예를 들어 $f = 500$, $(c_x, c_y) = (320, 240)$ 인 카메라 앞 1 m 에 판이 놓이고 세로축 둘레로 약 37° 기울었다고 해 봅시다. 37° 방향으로 1 만큼 나아갔을 때의 앞 성분(cos)은 약 0.8, 옆 성분(sin)은 약 0.6 이라
$r_1 = (0.8, 0, -0.6)$, $r_2 = (0, 1, 0)$, $t = (0, 0, 1)$ 이고, $H = K\,[r_1\ r_2\ t] = [[208, 0, 320], [-144, 500, 240], [-0.6, 0, 1]]$ 입니다.
이 $H$ 만 보고 $f$ 는 모르지만 principal point 는 안다고 합시다.

$K$ 의 효과를 되돌리는 것이 역행렬 $K^{-1}$ 이고, 이 $K$ 에서는 열 $(a, b, w)$ 를 $\left(\frac{a - c_x w}{f}, \frac{b - c_y w}{f}, w\right)$ 로 바꿉니다.
$K$ 가 $f$ 를 곱하고 $c$ 를 더했으니 되돌릴 때는 $c$ 를 빼고 $f$ 로 나눕니다. $f$ 를 400, 500, 600 으로
추측해 첫째 열 $(208, -144, -0.6)$ 과 둘째 열 $(0, 500, 0)$ 을 되돌리면 아래와 같습니다.

| 추측한 $f$ | 되돌린 첫째 열 | 길이 | 되돌린 둘째 열 | 길이 |
| --- | --- | --- | --- | --- |
| 400 | $(1.0, 0, -0.6)$ | 1.166 | $(0, 1.25, 0)$ | 1.25 |
| 500 | $(0.8, 0, -0.6)$ | 1 | $(0, 1, 0)$ | 1 |
| 600 | $(0.667, 0, -0.6)$ | 0.897 | $(0, 0.833, 0)$ | 0.833 |

![기울여 찍은 판의 homography 에서 f 를 400, 500, 600 으로 추측해 되돌린 두 축. f = 500 일 때만 두 축의 길이가 같고, 정면으로 찍은 판에서는 f 를 무엇으로 추측해도 길이가 같아 단서가 되지 않는다](figures/zhang-lengths.svg)

$f = 500$ 일 때만 두 길이가 같습니다. 판을 정면으로 들고 찍은 사진은 두 열이 $(500, 0, 0)$, $(0, 500, 0)$ 이라 어떤 $f$ 로 되돌려도 길이가 같아서
단서가 되지 않습니다. 일반적인 $K$ 는 pixel 축이 기울어진 정도인 skew 까지 숫자가 5 개라 서로 다르게 기울인 사진이 최소 3 장 필요합니다(skew
를 0 으로 두면 2 장). 논문은 판을 평행하게 옮기기만 해서 찍은 사진으로는 새 식이 생기지 않는다는 것도 증명합니다.

논문의 simulation 에서는 판을 45° 안팎으로 기울였을 때 결과가 가장 좋았습니다. 사진 3 장으로 100 번씩 시도했을 때 5° 만 기울인 경우는 판이 정면과 거의 평행해 $K$ 를 정할 수 없는 상태(degenerate)라서 시도의 40% 가 실패했습니다.

이렇게 반복 계산 없이 식으로 바로 푼 답을 closed-form 답이라고 합니다. 이 답은 lens distortion 을 빼고 계산했고, 최소로 만든 값도 pixel 거리가
아니라 식을 풀기 쉬운 모양으로 바꾼 뒤의 어긋남입니다. 그래서 이 답을 시작점으로 삼아 distortion 까지 넣은 투영으로 reprojection error 의 제곱합을
다시 줄입니다. 이 단계를 refinement 라고 합니다. 이때는 숫자를 오차가 줄어드는 쪽으로 조금씩 반복해 고치는 Levenberg-Marquardt 방법을 씁니다.

![calibration 의 전체 흐름. checkerboard 사진에서 corner 를 찾고, 사진마다 homography 를 구해 Zhang 의 방법으로 K 와 사진별 extrinsics 를 얻은 뒤, 이를 첫 추측으로 refinement 해 K, k1, k2, 사진별 extrinsics 와 RMS 를 낸다](figures/calibration-pipeline.svg)

논문의 실제 실험(640×480 카메라, corner 256 개인 판, 사진 5 장)에서는 refinement 로 숫자가 크게 바뀌었습니다.

| 값 | closed-form 으로 얻은 시작값(논문 Table 1 의 initial) | refinement 뒤 |
| --- | --- | --- |
| $f_x$ (논문의 기호 $\alpha$) | 877.16 | 832.50 |
| $k_1$ | 0.136 | −0.228 |
| RMS | 0.881 pixel | 0.335 pixel |

closed-form 단계에서 distortion 이 없다고 보고 $K$ 를 구한 뒤 $k_1$ 을 따로 맞춘 시작값은 부호가 반대로 나왔고, 모든 숫자를 함께 고치는
refinement 에서야 barrel distortion 인 $-0.228$ 이 나왔습니다.

<details><summary><b>심화: f 를 식으로 풀기와 사진별 extrinsics 꺼내기</b></summary>

되돌린 첫째 열의 길이 제곱은 $(400/f)^2 + 0.36$ 이고, 둘째 열의 길이 제곱은 $(500/f)^2$ 입니다. 둘을 같게 놓고 정리합니다.

$$
\frac{160000}{f^2} + 0.36 = \frac{250000}{f^2} \;\Rightarrow\; 0.36 = \frac{90000}{f^2} \;\Rightarrow\; f^2 = 250000,\ f = 500
$$

$H$ 에 어떤 수가 곱해져 있는지 모르기 때문에, 조건은 길이가 1 이라는 것이 아니라 두 길이가 같다는 것입니다. $K$ 를 알면 사진마다
extrinsics 를 꺼낼 수 있습니다. 사진에서 구한 homography 가 위의 $H$ 에 2 가 곱해진 $2H$ 라고 해도 결과는 같습니다.

| 단계 | 계산 | 결과 |
| --- | --- | --- |
| 첫째 열 되돌리기 | $K^{-1}(416, -288, -1.2)$ | $(1.6, 0, -1.2)$ |
| 곱해진 수 $\lambda$ | $\sqrt{1.6^2 + 1.2^2} = \sqrt{4}$ | $\lambda = 2$ |
| $r_1$ | $(1.6, 0, -1.2) \div 2$ | $(0.8, 0, -0.6)$ |
| $r_2$ | $K^{-1}(0, 1000, 0) \div 2$ | $(0, 1, 0)$ |
| $t$ | $K^{-1}(640, 480, 2) \div 2 = (0, 0, 2) \div 2$ | $(0, 0, 1)$ |

$K^{-1}$ 은 $K$ 를 곱한 효과를 지우는 역행렬입니다. 남은 $r_3$ 은 $r_1$ 과 $r_2$ 에 모두 수직인 길이 1 의 vector 이고, 두 vector 에 수직인 vector 를 만드는 곱셈인 cross product 로
$r_1 \times r_2 = (0.6, 0, 0.8)$ 입니다. $\lambda$ 의 부호는 판이 카메라 앞에 오도록 $t$ 의 셋째 숫자가 양수가 되게 고릅니다.

</details>

**확인 문제.** 사진 한 장의 homography 에서 $K$ 를 정하는 식은 몇 개 나오고, skew 까지 숫자 5 개를 구하려면 사진이 최소 몇 장 필요할까요?

<details><summary>답 보기</summary>

"되돌린 두 열의 길이가 같다" 와 "두 열이 수직이다" 두 개입니다. 5 개를 구하려면 식이 5 개 이상 있어야 하므로 $2 \times 3 = 6 \ge 5$ 인 세 장이
필요하고, 두 장이면 식이 4 개라 모자랍니다.

</details>

## ArUco marker 와 물체 pose

물체의 pose(위치와 방향)를 사진 한 장으로 구하려면 빠진 거리를 채워야 하고, 크기를 정확히 아는 표식을 붙이면 됩니다. ArUco marker 는 검은
테두리 안에 흑백 정사각형 무늬로 번호(ID)를 적은 표식입니다. Garrido-Jurado 등(2014)은 서로 잘못 읽히지 않도록 무늬를 충분히 다르게 만든
marker 묶음(dictionary)을 만드는 방법을 발표했습니다. OpenCV 의 `DICT_6X6_250` 은 6×6 무늬 marker 250 개짜리 dictionary 입니다.

detector 는 사진에서 marker 를 찾아 ID 와 네 꼭짓점의 pixel 을 알려 줍니다. 정면을 보는 한 변 0.05 m marker 가 예시 카메라에서 한 변 50 pixel 로 찍혔고 중심이
pixel $(370, 215)$ 라면 위치는 아래처럼 구합니다.

| 단계 | 계산 | 결과 |
| --- | --- | --- |
| 거리 = $f$ × 실제 크기 ÷ 사진 속 크기 | $500 \times 0.05 \div 50$ | $Z = 0.5$ m |
| back-projection 의 $X$ | $(370 - 320) \times 0.5 \div 500$ | $X = 0.05$ m |
| back-projection 의 $Y$ | $(215 - 240) \times 0.5 \div 500$ | $Y = -0.025$ m |

marker 가 기울면 정사각형이 사다리꼴로 찍혀 한 변의 길이를 하나로 정할 수 없습니다. marker 중심을 원점으로 두고 marker 평면을
$Z = 0$ 으로 두면, 한 변이 $a$ 인 네 꼭짓점의 3D 좌표는 $(\pm a/2, \pm a/2, 0)$ 입니다. 이 3D 좌표 4 개와 pixel 4 개에서 카메라에 대한 marker 의 pose 를 구하는 문제를
PnP(Perspective-n-Point)라고 합니다.

marker 는 평면이라 앞의 homography 와 같은 구조입니다. 꼭짓점 4 개로 $H$ 를 구하고, 이 경우에는 $K$ 를 이미 알므로 $K^{-1}H$ 의 열에서 $r_1$, $r_2$, $t$ 를 꺼낼 수 있습니다(앞 심화의 표와 같은 계산).
OpenCV 의 ArUco tutorial 에서는 이 문제를 `solvePnP` 로 풉니다. `solvePnP` 의 flag 인 `SOLVEPNP_IPPE_SQUARE` 는 평면 위의 점으로 pose 를 구하는
Collins & Bartoli(2014)의 IPPE 를 정사각형 marker 의 꼭짓점 4 개에 맞춘 방식입니다.

![로봇 base 위의 카메라와 책상 위의 marker. 카메라는 base 에서 (0.3, 0, 0.5) 에 아래를 보고 달려 있고, camera frame 에서 (0.05, −0.025, 0.5) 인 marker 가 base frame 에서는 (0.35, 0.025, 0) 이다](figures/marker-pose.svg)

로봇이 쓰려면 base frame 에서의 위치가 필요하므로 base 에서 본 카메라의 pose 를 곱합니다.

$$
T_{\text{base,marker}} = T_{\text{base,cam}}\,T_{\text{cam,marker}}
$$

$T_{\text{base,cam}}$ 은 앞에서 본 extrinsics 의 역변환이고, tf2 의 `base_link` → `camera_color_optical_frame` transform 입니다. 카메라가 base 의 $(0.3, 0, 0.5)$ 에서 수직 아래를 보면 축은 아래처럼
대응합니다.

- 카메라의 $x$ (사진 오른쪽) = base 의 $+x$
- 카메라의 $y$ (사진 아래쪽) = base 의 $-y$
- 카메라의 $z$ (카메라 앞쪽) = base 의 $-z$

그래서 camera 좌표 $(0.05, -0.025, 0.5)$ 는 base 의 축으로 $(0.05, 0.025, -0.5)$ 이고, 여기에 카메라 위치를 더한 $(0.35, 0.025, 0)$ 이
책상 위의 marker 위치입니다. 이 카메라의 extrinsics 로 적으면 $R = \mathrm{diag}(1, -1, -1)$, $t = (-0.3, 0, 0.5)$ 이고, $-R^\top t = (0.3, 0, 0.5)$ 가 base 에서 본 카메라 위치입니다.

marker 를 찾았든 depth 로 3D 점을 구했든, camera optical frame 의 점을 얻은 뒤에는 같은 길을 따릅니다. 지금까지 본 ROS 2 의 흐름은 아래와 같습니다.

1. driver 가 `image_raw` 와 `camera_info` 를 내보냅니다.
2. `image_proc` 의 rectify node 가 왜곡을 보정한 `image_rect` 를 만듭니다.
3. detector 가 찾은 pixel 에 aligned depth 를 넣어 back-projection 하면 optical frame 의 3D 점이 나옵니다.
4. tf2 가 그 점을 `base_link` 좌표로 바꿉니다.

![ROS 2 카메라 데이터의 흐름. driver 가 image_raw 와 camera_info 를 내고, image_proc 의 rectify node 가 왜곡을 편 image_rect 를 만든다. detector 가 찾은 pixel (370, 215) 에 aligned depth 1.0 m 를 넣어 back-projection 하면 optical frame 의 (0.1, −0.05, 1.0) 이 되고, tf2 가 base_link 좌표로 옮긴다](figures/ros-camera-pipeline.svg)

marker 꼭짓점의 pixel 은 1 pixel 쯤 틀릴 수 있습니다. 같은 1 pixel 이 좌우 위치와 거리에 주는 영향은 크게 다릅니다.

| 틀린 값 | 원래 계산 | 1 pixel 틀린 계산 | 위치 오차 |
| --- | --- | --- | --- |
| 중심의 $u$ 가 370 → 371 | $50 \times 0.5 \div 500 = 0.05$ | $51 \times 0.5 \div 500 = 0.051$ | 1 mm |
| 한 변이 50 → 49 pixel | $500 \times 0.05 \div 50 = 0.5$ | $500 \times 0.05 \div 49 \approx 0.510$ | 약 1 cm |

한 변 50 pixel 이 1 pixel(2%) 틀리면 거리도 같은 비율인 2% 가 틀려서, 거리 오차가 좌우 오차 $Z \div f = 0.5 \div 500 = 0.001$ m 의
10 배입니다. marker 가 작거나 멀수록 이 차이가 커지므로, 정밀하게 집으려면 큰 marker 나 여러 marker 를 배열한 board 를 쓰거나 카메라를 가까이 가져갑니다.

**확인 문제.** 한 변 0.04 m 인 marker 가 $f = 500$ 인 카메라 사진에서 한 변 20 pixel 로 찍혔습니다. 거리는 얼마이고, 한 변이 1 pixel 틀려
19 pixel 로 찍혔다면 거리는 얼마로 계산될까요?

<details><summary>답 보기</summary>

1. 20 pixel: $500 \times 0.04 \div 20 = 1$ m
2. 19 pixel: $500 \times 0.04 \div 19 \approx 1.053$ m

약 5 cm 틀립니다. 사진 속 한 변이 20 pixel 로 짧아서 1 pixel 이 5% 에 해당하기 때문입니다.

</details>

## 핵심 질문

답을 열기 전에 자기 말로 먼저 말해 봅니다.

사진 한 장으로는 왜 물체까지의 거리를 알 수 없고, 3D 점은 어떤 세 단계로 pixel 이 될까요?

<details><summary>답 보기</summary>

camera optical frame 의 점을 depth 로 나누고, focal length 를 곱하고, principal point 를 더하면 pixel 을 얻습니다($u = f_x X/Z + c_x$). 렌즈 중심에서 뻗은
같은 직선 위의 점은 같은 pixel 에 찍히므로 pixel 로는 방향만 알 수 있습니다. 예를 들어 $(0.1, -0.05, 1.0)$ 과 $(0.2, -0.1, 2.0)$ 은 모두 pixel $(370, 215)$ 입니다.

</details>

빠진 거리는 어디서 채울까요?

<details><summary>답 보기</summary>

depth camera 는 pixel 마다 거리를 재고, stereo camera 는 disparity 로 $Z = fb/d$ 를 구하며(오차는 $Z^2$ 에 비례합니다), 크기를 아는 marker 는 사진 속 크기에서
$f \times$ 실제 크기 $\div$ 사진 속 크기 로 거리를 구합니다. 거리를 알면 투영을 거꾸로 밟는 back-projection 으로 3D 점을 얻습니다.

</details>

intrinsics 와 extrinsics 는 각각 무엇이고 ROS 2 의 어디에 담길까요?

<details><summary>답 보기</summary>

intrinsics $K$ 와 distortion 계수는 렌즈와 센서가 정하는 카메라 자체의 숫자라 해상도마다 달라지고, `camera_info` 의 `k`·`d` 에 담깁니다. extrinsics $[R \mid t]$ 는
카메라가 놓인 자리라서 카메라를 옮기거나 돌릴 때 바뀌고, tf2 에는 그 역변환을 transform 으로 넣습니다.

</details>

calibration 은 어떤 순서로 카메라 숫자를 구할까요?

<details><summary>답 보기</summary>

기울인 checkerboard 사진마다 homography 를 구하고, 되돌린 rotation 의 두 열이 길이가 같고 수직이라는 조건으로 $K$ 의 첫 추측을 얻습니다(Zhang 의 방법). 그 뒤
distortion 까지 넣어 reprojection error 를 줄입니다. distortion 을 빼면 OpenCV 예제의 RMS 가 0.42 에서 1.56 pixel 로 커집니다.

</details>

크기를 아는 ArUco marker 로 물체의 pose 를 구하면 오차는 어느 방향으로 커질까요?

<details><summary>답 보기</summary>

marker 의 네 꼭짓점 pixel 을 PnP 로 풀면 pose 가 나옵니다. 꼭짓점이 1 pixel 틀리면 좌우 위치는 약 1 mm 틀리지만 거리는 약 1 cm 틀려서, 오차는 거리 방향으로 더 큽니다.
marker 가 작거나 멀수록 이 차이가 커집니다.

</details>

물체의 3D 위치로 잡기 자세를 정하고 IK 와 경로 계획으로 물체를 옮기는 과정은 [Classical Pick & Place](../classical-pick/README.md) 에서
다룹니다. 카메라가 로봇 손목이나 base 의 어디에 달렸는지를 로봇을 움직여 계산하는 방법은
[Hand-Eye Calibration](../hand-eye-calibration/README.md) 에 나오고, 움직이는 카메라의 여러 사진에서 같은 점을 찾아 자기 위치와 지도를
함께 만드는 방법은 [Visual SLAM & VIO](../visual-slam/README.md) 에서 설명합니다.

## 참고 자료

- OpenCV tutorial [Camera Calibration](https://github.com/opencv/opencv/blob/4.x/doc/py_tutorials/py_calib3d/py_calibration/py_calibration.markdown)
  — 예제 사진으로 `calibrateCamera` 를 실행하고 휜 사진을 펴는 과정
- OpenCV tutorial [Detection of ArUco Markers](https://github.com/opencv/opencv/blob/4.x/doc/tutorials/objdetect/aruco_detection/aruco_detection.markdown)
  — dictionary, 꼭짓점 검출, `solvePnP` 로 marker pose 를 구하는 과정
- ROS 2 [sensor_msgs/CameraInfo](https://github.com/ros2/common_interfaces/blob/rolling/sensor_msgs/msg/CameraInfo.msg) — `k`·`d`·`p` 항목과
  optical frame 의 축을 주석으로 설명한 메시지 정의
- ROS 2 image_pipeline 의 [camera_calibration](https://github.com/ros-perception/image_pipeline/blob/rolling/camera_calibration/doc/index.rst) 과
  [image_proc](https://github.com/ros-perception/image_pipeline/blob/rolling/image_proc/doc/components.rst) 문서 — `cameracalibrator` 옵션과 rectify
  node 의 topic
- RealSense, [Tuning depth cameras for best performance](https://dev.realsenseai.com/?p=41439) — D415·D435 의 baseline, 권장 해상도, depth 오차
- Zhengyou Zhang, [A Flexible New Technique for Camera Calibration](https://www.microsoft.com/en-us/research/publication/a-flexible-new-technique-for-camera-calibration/)
  (2000) — closed-form 풀이, 필요한 사진 수, 실제 카메라 실험의 Table 1
- Hartley & Zisserman, [Multiple View Geometry in Computer Vision](https://www.robots.ox.ac.uk/~vgg/hzbook/) — 6장 camera model, 4장 homography
  와 DLT
- Garrido-Jurado 외, [Automatic generation and detection of highly reliable fiducial markers under occlusion](https://doi.org/10.1016/j.patcog.2014.01.005)
  (2014) — ArUco dictionary 를 만들고 찾는 방법
- Collins & Bartoli, [Infinitesimal Plane-Based Pose Estimation](https://doi.org/10.1007/s11263-014-0725-5) (2014) — OpenCV 의
  `SOLVEPNP_IPPE_SQUARE` 가 쓰는 평면 pose 추정
