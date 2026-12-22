# 《留一手》19 路浏览器 Human SL 实验

2026-12-21，基于 0.2 预览版。打开本地预览目录里的「留一手·人类棋风.html」，选「摆一盘棋」，默认 19 路、5D。对局中从「更多」切换段位。棋桌右下显示模型计算时间。首页「人类棋风」可查看含加载与通信的时间。

## 实现

- 将 KataGo 的 b18c384nbt-humanv0 策略网络转为 52,584,194 字节的半精度权重，浏览器内展开并用单线程 WebAssembly SIMD 计算。仅支持 19 路 7.5 贴目、1D 至 9D。浏览器不需要安装引擎、启动助手、调用 WebGPU 或上传棋局。
- 玩家每手落子后，Worker 重放棋局，计算指定段位的落点分布。1D 至 7D 沿用[原有校正](../../RANKS.md)，8D 和 9D 保留模型分布。可选角色偏好，最后按概率抽样。没有定时让棋、按胜率回调难度或先选最强招再插入恶手的逻辑。仍会出现自然的漏算。
- 轻量 B10 负责校正、停着和形势分析。没有移植完整 KataGo 树搜索。小棋盘继续使用便携引擎。本实验有独立存档，未修改 0.2 发布内容。
- 静态版第一次使用 Human SL 才获取模型，另需约 8.1 MB 基础引擎脚本。仅 52.6 MB 权重按 50 Mbps 估算需 8.4 秒，未测公网速度。Human SL 的 WASM 线性内存为 422.4 MiB，整页还要容纳基础引擎、语音、图像和浏览器开销。单文件含素材和内嵌权重，共约 156 MB，不宜作为网页首页。

## 实测

Ryzen 7 H 255，Windows，Chrome 159.0.8154.112，单 Worker。预热 3 手后，测量 540 个野狐局面和 16 次开局、跨段位等对照。每次都从历史手顺重建盘面。单位为毫秒。

| 项目 | 平均 | 中位 | 95 分位 | 最慢 |
| --- | ---: | ---: | ---: | ---: |
| 仅 Human SL，含输入和概率处理 | 248 | 245 | 290 | 533 |
| 加上 B10 校正、抽样和 Worker 通信 | 272 | 270 | 318 | 564 |

浏览器断网打开单文件后，从点击到首个应手显示约 2.48 秒，随后三手 0.93 至 0.95 秒，界面保留了落子节奏。测试覆盖 5D、4D、6D、9D 切换，返回续局，以及 13 路切回 19 路。断网单文件未发出 HTTP 请求。本地 HTTP 静态版首个应手约 1.56 秒，权重只请求一次。两种方式均无页面报错。

普通 SIMD 路径单独测 24 手，中位约 328 毫秒。Chrome 对页面施加 CPU 降速时 Worker 受影响不稳定，所以另在页面主线程调用同一算法，18 个局面、开启白汐偏好，各档先预热 2 手。正常、2 倍降速、4 倍降速中位分别为 239、753、1667 毫秒。模拟用于观察等待量级，真实设备只有一台。

## 移植精度与选点

固定朝向，原生 KataGo 1.19.0 的 humanPolicy 与浏览器原始策略在 556 次中有 555 次首选点一致。唯一分歧的两个点原生概率为 25.236% 与 25.257%。各局面总变差距离均值 0.00033，最大 0.0186。抽样后的应手会变化。

[野狐历史样本与抽样方法](../../RANKS.md)中每个段位留出的最后 180 个局面，2015 至 2019 年资料，合计 540 个不同局面。每局只看一步，以布局至中盘为主。固定相同朝向、关闭角色偏好，比较各策略给真人实战下一手分配的平均概率。原生与浏览器 Human SL 均应用同样的段位校正。旧版「棋友」保留原候选截断及温度。

| 野狐样本 | 0.2 棋友 | 浏览器 Human SL | 原生 Human SL |
| --- | ---: | ---: | ---: |
| 4 段 | 26.02% | 46.08% | 46.10% |
| 5 段 | 24.43% | 44.38% | 44.38% |
| 6 段 | 27.09% | 47.04% | 47.03% |
| 合并 | 25.85% | 45.83% | 45.84% |

合并负对数概率均值分别为 2.8864、1.3622、1.3619 nat，概率下限 1e-8。原始 Human SL 概率最高的落点与真人相同的有 312/540。上述数据衡量单手选点。样本可能与上游训练数据有交集，尚未测试完整对局胜率、收官表现和当下野狐段位对应关系。[KataGo 的段位设定](https://github.com/lightvector/KataGo/blob/v1.19.0/cpp/neuralnet/sgfmetadata.cpp#L218-L236)使用 KGS 来源标记。参考[官方 Human SL 指南](https://github.com/lightvector/KataGo/blob/v1.19.0/docs/Analysis_Engine.md#human-sl-analysis-guide)与[模型许可](../../legal/HumanSL.txt)。

## 复测

从 StoneSide 根目录运行。构建需 Python、NumPy、含 wasm-ld 的 clang 及现有游戏素材。原生对照需 Windows、原配引擎和抽样数据。浏览器测试用 Python Playwright 和 Chrome，可执行文件由 STONESIDE_BROWSER 指定。比较脚本需 Node.js。原始棋谱和构建产物保留在仓库外。

```powershell
$lab = '../制作室/HumanSL实验'
$game = '../本地预览/HumanSL/留一手·人类棋风.html'
$env:STONESIDE_BROWSER = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
python -B rules/human/build.py '../制作室/本机/human.bin.gz' "$lab/site"
python -B rules/human/preview.py "$lab/site" $game
python -B rules/human/play_test.py $lab $game
python -B rules/human/reference.py '../制作室/本机' '../制作室/发布工具/fox' $lab
python -B rules/human/bench.py $lab
node rules/human/compare.cjs $lab
python -B rules/human/slow.py $lab
```

实验目录中 chrome.json 存逐手耗时，comparison.json 存选点对照，slow.json 存降速结果。bench.html 和 kernels.h 仅用于实验。
