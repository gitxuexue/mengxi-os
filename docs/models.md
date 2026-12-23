# 28 modern educational models / 二十八个现代教学模型

All models are explicit bounded mathematical illustrations associated with classical-text themes. They are not physical reconstructions, medical guidance, structural specifications, or evidence of historical measurements. Inputs are illustrative unless specifically identified. Python and JavaScript computations are independently implemented and cross-checked at default and boundary values.

| Model | Source anchor | Formula | Scope |
|---|---|---|---|
| 活版印刷：重复利用 | MX309 | `T = t_set + n × t_copy` | 比较排版一次后重复印刷的理想耗时；速度参数为教学假设。 |
| 指南针磁偏角 | MX440 | `磁航向 = (真航向 − D) mod 360°` | 移动地理航向和磁偏角；磁偏角取东偏为正的约定。 |
| 小孔成像 | MX045 | `h′ = −h × v/u` | 以相似三角形展示中央小孔的倒像，忽略衍射。 |
| 月相演示 | MX131 | `f = (1 − cos(2πd/29.53059))/2` | 用朔望周期上的相位角估计明亮面积占比。 |
| 隙积：层层计数 | MX302 | `S = Σk² = n(n+1)(2n+1)/6` | 正方形层堆叠数目的现代离散示例。 |
| 圆弓形面积 | MX303 | `A = r²(θ − sinθ)/2` | 用现代圆弓面积解析式观察参数变化，不是沈括近似式的实测。 |
| 材料的密度 | MX424 | `ρ = m/V` | 用质量与体积比认识不同材料；数值不代表古代石油实测。 |
| 侵蚀的时间尺度 | MX436 | `d = kt` | 常速线性侵蚀作为量级思想实验，现实受岩性、水流等诸多因素影响。 |
| 理想闸室水量 | MX214 | `h = (A₁h₁ + A₂h₂)/(A₁+A₂)` | 等底面积、无泄漏的两闸室静态混合模型，不是水工设计。 |
| 重心与支撑 | MX314 | `θ = arctan(b/2h)` | 刚体简化教学模型，展示重心投影接近支撑边缘的几何关系，不用于施工。 |
| 理想弦的基频 | MX547 | `f₁ = √(T/μ)/(2L)` | 均匀张紧弦的基频模型；网页会合成现代示意音。 |
| 光强与距离 | MX332, MX045 | `E = I/r²` | 点光源逆平方示意，真实镜面过程另有曲面与反射条件。 |
| 太阳黄经与节气 | MX556 | `δ = arcsin(sin ε × sin λ)` | 用现代黄经作节气示意：0°春分，每15°一节气。 |
| 极星的视运动 | MX128 | `x=r cosθ, y=r sinθ` | 以天极为中心画小圆；相位为观测时间的简化示意。 |
| 月潮周期 | MX554 | `h = a cos(2πt/12.42)` | 用单一半日潮成分演示潮位周期；不可用于实际潮汐预测。 |
| 水滴折射角 | MX360 | `r = asin(sin i/n)` | 用斯涅尔定律演示空气入水的折射角，不是真实虹的完整光路。 |
| 统计基线：增长率 | MX190 | `g=(C/B − 1)×100%` | 同一结果可随比较基期有不同增长率；数字仅为教学示例。 |
| 透视与视觉尺度 | MX284 | `h′=fH/Z` | 理想针孔透视的投影高度，用于比较近大远小。 |
| 五度相生的音高 | MX083, MX547 | `f=f₀(3/2)ⁿ / 2ᵏ` | 用纯五度3:2反复转换并折回同一八度，非宋代乐曲复原。 |
| 相近音高的拍频 | MX547 | `fbeat=\|f₁−f₂\|` | 两个正弦音近频叠加的包络。 |
| 立竿测影 | MX128, MX556 | `s=h/tan α` | 理想水平面，太阳高度已知时估计影长。 |
| 截锥体体积 | MX302 | `V=πh(r₁²+r₁r₂+r₂²)/3` | 连续几何模型用于和离散堆积区别。 |
| 衡量与杠杆平衡 | MX043 | `m₂=m₁ l₁/l₂` | 理想天平静力矩平衡，说明一般度量的比例关系。 |
| 河渠流量量级 | MX214 | `Q=A v` | 均匀截面下截面积乘平均速度，只作物理量教学示意、非工程规划。 |
| 围棋盘面组合 | MX306 | `N=3^(n²)` | 三种状态的格点组合上界，不是合法围棋局面数；另有任意精度整数展示。 |
| 书院茶点登记 | MX206（生活算术扩展） | `R=g×s; B=stock−R` | 民间聚会定量茶点及余量核算。 |
| 十二气历均值年 | MX556 | `Y=365.2422; M=Y/12` | 公历转教学近似历：以 2000-02-04 为立春锚点，均分十二个节气月；采用 UTC+08:00 公历日期，不宣称现代真实节气时刻。 |
| 水运仪象台 | MX129, MX151（苏颂科技扩展） | `T=V/q; ticks=floor(tq/V)` | 等流量水斗周期的示意，不是古代实际仪器参数。 |

## Twelve-Qi calendar convention

The workshop, Python SDK, calendar MCP resource and daily badges use the same mean solar-year model and Gregorian civil date. The public resource's “today” is the UTC+08:00 date. Real solar-term intervals do not always contain 30 or 31 civil days: a mean-month model therefore intentionally does not claim precise astronomical term instants. The inverse interface returns matching civil dates under this model.
