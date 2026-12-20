# 留一手 · StoneSide

**和一位会读棋的棋伴，安静地下完一盘围棋。**

[下载 Windows 版](https://github.com/DavidDing16/StoneSide/releases/latest) · [看一盘棋](#右上角的三颗白子还活着吗) · [八位棋伴](#今夜和谁下棋) · [从源码构建](#从源码构建)

![白汐执黑，应在 R18。右上角的三颗白子只剩两气。](docs/match.jpg)

右上还在交战，你忽然把黑子放在了天元。小眠看了看棋盘，忍不住问了一句。

> 哎呀，这里你也敢脱先？

换成克劳德，她会说「这里还敢脱先？胆子可真大。」

她们有时也会安静地跟着你去别处。只有当 KataGo 的候选着、实战目差和棋伴下一手都指向同一个局部时，才可能听到这句提醒。想知道她为什么这么说，点 **看解读** 就能核对落点和估计损失。

StoneSide is a free, offline Go companion for Windows. Play against KataGo, review SGF games, and explore life and death with eight voiced characters. The interface and dialogue are in Simplified Chinese.

## 开始一局

1. 从 [Releases](https://github.com/DavidDing16/StoneSide/releases/latest) 下载 **StoneSide-Setup-x64.exe**。免安装版选 **StoneSide-portable-x64.zip**，完整解压后运行 `run.cmd`。另提供 MSI，三种任选一种。
2. 浏览器会打开本机棋桌。首次默认为 **19 路、执黑、4D**。在「摆一盘棋」的对手下拉框选棋伴，也可以选同屏双人。
3. 下完后关闭本机服务窗口。棋谱留在当前浏览器，重要对局建议从「我的棋谱」导出 SGF。

桌面版需要 64 位 Windows 和支持 AVX2 的 CPU。自带 Python、KataGo、常规模型、Human SL 人类模型和中文配音，无需独立显卡、账号或 API 密钥。对局和语音播放均可离线进行。

[开局设置](docs/setup.jpg) · [场景与偏好](docs/settings.jpg) · [棋力测量方法](RANKS.md)

## 右上角的三颗白子还活着吗？

在「我的棋谱 → 导入 SGF」打开 [黑围白练习](docs/examples/ownership.sgf)。停在第 21 手，选择「分析 → 详看 → 点选一块棋看死活」，点右上角 **R17** 的白子。

![实机复盘。三颗白子仍在盘上，所在点却全部偏黑。](docs/ownership.jpg)

白棋还有两口气。判断这串棋能否活下来，要看三颗白子**各自所在的点**最终倾向归谁。图中三个点都偏黑，平均归属 +0.88，棋桌提示「很可能已死」。归属值不等于死亡概率。遇到劫争、双活或变化复杂的局部，可以回到复盘点「试下」，亲自摆一遍。

再试试 [右上脱先练习](docs/examples/tenuki.sgf)。在第 8 手选「接手 → 全力搜索 → 我执黑」，先走一次 K10，再回到原谱换走 S15。看看对手去了哪里，两次的目差又有多大。两份棋谱均随桌面版放在 `docs/examples`。

- **读棋**　识别部分长、扳、刺、小飞、一间跳和两类星位定式开头。接触战中还会留意贸然脱先、过度纠缠和局部死活的变化。[识别条件和局限](docs/reading.md)
- **复盘**　导入普通无让子 SGF 的首局主线，逐手回放、摆变化、比较候选点，或用「找转折」回到失误前。接手后原谱保留。
- **棋力**　9、13、19 路，中国数子，黑贴 7.5 目。内置 13 档选择，含 10K、5K、1K、1D 至 9D 和全力搜索。19 路段位参照野狐历史棋谱的选点分布，未经过平台实战定段。
- **自己的引擎**　在「KataGo 设置」里更换可信的本机程序和两份模型，调整线程与搜索次数，测试后保存。GPU 版需要相应运行环境。

## 今夜和谁下棋

![克劳德与深圳湾公园](docs/cover.jpg)

| 漫画 | 模拟镜头 |
| --- | --- |
| ![白汐、克劳德、双星、沧沫](docs/drawn.jpg) | ![小眠、阿遥、知秋、晚晴](docs/companions.jpg) |
| 白汐重取势，克劳德先补强，双星爱脱先，沧沫先联络。 | 小眠爱缠斗，阿遥四处出击，知秋求厚势，晚晴抢大场。 |

八位虚构棋伴共有 **870 条预制普通话配音**。她们的棋风只在相近候选间轻调，可以在偏好设置里关掉。全力档直接使用常规搜索的首选点。

在「换棋伴 → 漫画」选择白汐，点「试动作」看她执子、眨眼，随声音调整口型。模拟镜头使用预制的写实表情图，不会访问摄像头。想听她们怎么评价同一手棋，打开「留声簿 → 听她说话 → 棋招」。

除了慢棋，还有同屏双人、一吃棋、枕边六局、十八道短题，以及一张可以用黑白棋子弹奏的琴。八处背景和三首配乐可自由切换。

## 从源码构建

下载源码并在项目根目录使用 Python 3.11 或更新版本。复用仓库里的音画和网页引擎，无需安装 Python 第三方库。

```powershell
# 轻量版，双击 out/留一手.html 即可下棋
python -B tools/build.py

# Windows x64 桌面版，含原生 KataGo
python -B tools/package.py
```

桌面版首次构建会按 [依赖清单](tools/package.py) 下载构建工具、运行库和权重并核对 SHA-256。缓存齐备后可以离线重建。在 `out/StoneSide` 里运行 `run.cmd`。需要 MSI 时加 `--msi`。轻量网页使用内置搜索，原生段位、区域归属、棋风和引擎配置需要桌面版。

<details>
<summary>测试、目录和数据位置</summary>

```powershell
node tests/reading.cjs
node tests/cues.cjs
node tests/styles.cjs
python -B tests/pronunciation.py
python -B tests/gpt_voice_test.py
python -B tests/engine_test.py out/StoneSide
```

- `web/` 是棋桌、立绘和对白逻辑，`engine/` 是本机服务与选点策略，`rules/` 是棋规和轻量搜索。
- [配音说明](docs/voice.md) 与 [录音清单](docs/recordings.csv) 记录模型、音色、时长和校验值。制作语音是可选流程，构建游戏无需调用付费接口。
- 如需重建轻量引擎，将 `cache/g170b10.txt.gz` 复制到 `rules/full`，在该目录运行 `python build.py --test`。需要 NumPy、Node.js 和带 wasm-ld 的 LLVM clang。短题用 `node rules/puzzles/build.cjs` 重建。
- 默认地址为 `http://127.0.0.1:18764/`。浏览器保留偏好和最近 64 份棋谱。本机引擎配置和日志在 `%LOCALAPPDATA%\OneMove`。卸载保留这些用户数据。升级前请先关闭旧的本机服务窗口。

</details>

## 许可与致谢

感谢 [KataGo](https://github.com/lightvector/KataGo) 和 [Human SL](legal/HumanSL.txt)。本项目与棋力平台和模型提供方没有隶属关系。

自写代码使用 [MIT 许可](LICENSE)，保留版权和许可声明即可修改、再分发和商用。项目作者对随附原创台词、音乐、美术与音频享有的可授权权利也按 MIT 提供。角色立绘和语音使用 AI 工具制作。克劳德为非官方同人形象，第三方名称和造型权利不在 MIT 授权范围内。引擎、模型、采样和其他第三方组件各自适用原许可，见[组件与素材说明](legal/NOTICE.md)。

