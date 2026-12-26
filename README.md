# 留一手 · StoneSide

**和一位会读棋的棋伴，安静地下完一盘围棋。**

[在线试玩](https://stoneside.pages.dev/) · [备用入口](https://davidding16.github.io/StoneSide/) · [网页版与部署](docs/web-0.2.md) · [下载 Windows 版](https://github.com/DavidDing16/StoneSide/releases/latest) · [对弈与复盘](#对弈与复盘) · [三位棋伴](#今夜和谁下棋) · [从源码构建](#从源码构建)

![19 路实战，白汐执白。第 46 手，白 Q9。](docs/match.png)

*19 路实战 · 白汐执白 · 4D · 第 46 手，白 Q9。*

从开局到收官，棋盘旁的她会看着局势变化。你抓住她的失误，她会懊恼。你在激战中突然脱先，她也许会追问一句。点 **看解读**，可以回看刚才两手的落点，比较实战与 KataGo 的推荐。

## 0.5.0 网页版 · 角上见

白汐、双星和大肥鱼会认出 40 条局部变化和 20 个中途招法。19 路对弈时，她们会记住你爱下的定式，偶尔聊起你的老习惯，或者发现你换了招。记忆按棋伴保存在当前浏览器，点开各自的棋册就能查看。主站和备用站分别保存。

三位棋伴各新增 33 条定式语音。在「偏好设置 → 留声簿 → 定式」可以直接试听。人类棋风下，只有段位模型、常规搜索和实际应手后的形势都支持时，棋伴才会对走出已知变化的招法提出疑问。详见[定式识别与记忆](docs/joseki.md)。

棋伴夸你时会先看棋盘再抬眼，妙手时眼中会闪过一点亮光，连着几手好棋会点两次头。关闭动态立绘时使用静态表情。

当前源码提供白汐、双星和大肥鱼三位棋伴。双星在天台上找星星，大肥鱼在海边的小茶铺等你。点「换棋伴」可以试听、试动作。每个人的棋册、落款、留一手与重逢进度都单独保存在这台设备上。旧版棋伴的未完对局由当前棋伴接续。

## 0.3.5 网页版 · 手机棋色修复

部分手机浏览器强制改色时，白棋标记可能变黑。现在棋子单独保留黑白原色，状态栏也为读屏软件标明双方棋色。

白汐在 19 路人类棋风和本地 KataGo 对局中会随局面调整节奏。占角时她很快就落子，遇到复杂变化会看一会儿棋盘，有时闭目推演，再抬手落子。想下快棋，可以在偏好设置里打开「白汐快速应手」。

浏览器人类棋风模式会利用白汐思考的时间提前复核局面，等实际应手落下再评价，快棋中也更容易听到她的回应。

第 21 手起，白汐会表扬好棋、妙手和连续好棋。她自己走坏被你抓住时，也会有点懊恼。失误提醒按所选棋力兼顾胜率和目数。

修复部分手机浏览器在对局中丢失网格和棋子的问题，切回前台会重绘当前棋局。

白汐多了六句短问话。当常规 KataGo 复核到明显损失，她会停下正在说的话，轻声问一句。

开局问候后，白汐会更快回应挂角、守角和点三三。中盘增加扳、长、提子和解围时的回应。喜欢安静对弈时可在偏好设置中打开「少说几句」。

首页选中白汐，点「我的棋谱」旁的「白汐的棋册」，就能读第一章。和她下完一盘围棋后，选一手存进棋册，第二天还有新的故事。进度和落款保存在当前浏览器，主站与备用站分别记录。

白汐的棋册包含三幅剧情插画、65 句白汐配音和古琴风格配乐《留白》。19 路人类棋风仍由 Human SL 选点。从第 9 手起，轻量 KataGo 在后台抽查落子，终局复盘可回看前三候选和值得再摆的棋。快棋或搜索不足的局面会跳过。首页底部可点版本号查看更新说明。

打开网页即可与棋伴对弈，19 路默认使用浏览器 Human SL 人类棋风。需要本机深度搜索或区域归属分析时，可选装 Windows 本机助手连接自己的 KataGo。旧版助手请先退出，再下载安装 0.2-preview.4 或更新版本以连接主站。开局可直接点选对手段位。0.2.3 手机对局点选交叉点后，点棋盘下方的「确认落子」，悔棋和提示在「更多」中。首页与对局「更多」里可以提交反馈。对弈由静态站点提供，反馈通过 Cloudflare Pages Functions 写入专用 D1 数据库。[使用说明、构建命令和部署方案](docs/web-0.2.md)

网页版版本号与 Windows 离线版独立。Windows 版下载链接指向已发布的离线版。

StoneSide runs in a browser with an optional Windows companion for native KataGo. Play against KataGo with eight voiced characters, review SGF games and explore variations. The interface and dialogue are in Simplified Chinese.

离线免安装版解压后运行 `run.cmd`。

## 开始一局

此前发布的两种 Windows 版本都有八位棋伴、中文配音和运行环境。使用 64 位 Windows，无需账号或 API 密钥，可以离线对弈。

| 选哪个 | 下载 | 第一次打开 |
| --- | --- | --- |
| 想装好就下 | [整合安装版 EXE](https://github.com/DavidDing16/StoneSide/releases/latest/download/StoneSide-Setup-x64.exe) | 含 KataGo、常规模型和 Human SL。CPU 需支持 AVX2，无需独立显卡。 |
| 已经有 KataGo | [自备引擎版 ZIP](https://github.com/DavidDing16/StoneSide/releases/latest/download/StoneSide-Client-x64.zip) | 完整解压后运行 `run.cmd`，选择自己的 KataGo 程序和常规模型。 |

自备引擎版首次启动会在 PATH 和常用围棋软件目录查找候选文件，不做全盘扫描。核对来源和完整路径后点「测试并保存」，新程序才会运行。如果没有找到，点「选择」手动指定。只装常规模型时可全力搜索、分析和复盘。再选 Human SL 人类模型即可使用段位与棋伴棋风。整合版也能在「KataGo 设置」更换引擎。两版分别保存配置。

浏览器会打开本机棋桌。在「摆一盘棋」的对手下拉框选棋伴，也可以选同屏双人。默认 **19 路、执黑**，有 Human SL 时默认 **4D**。下完后关闭本机服务窗口。棋谱留在当前浏览器，重要对局建议从「我的棋谱」导出 SGF。

[全部下载与校验值](https://github.com/DavidDing16/StoneSide/releases/latest) 里另有整合免安装版 `StoneSide-portable-x64.zip`（解压后运行 `run.cmd`）和 MSI。

[开局设置](docs/setup.jpg) · [场景与偏好](docs/settings.jpg) · [棋力测量方法](RANKS.md)

## 对弈与复盘

- **局部判断**　在实战或复盘的分析面板点选一串棋，查看气数、区域归属和判断分歧。碰上劫争、双活或复杂对杀，可以直接摆变化验证。
- **读棋**　识别部分长、扳、刺、小飞、一间跳和两类星位定式开头。接触战中还会留意贸然脱先、过度纠缠和局部死活的变化。[识别条件和局限](docs/reading.md)
- **复盘**　导入普通无让子 SGF 的首局主线，逐手回放、摆变化、比较候选点，或用「找转折」回到失误前。接手后原谱保留。
- **棋力**　9、13、19 路，中国数子，黑贴 7.5 目。配齐两种模型有 13 档选择，含 10K、5K、1K、1D 至 9D 和全力搜索。19 路段位参照野狐历史棋谱的选点分布，未经过平台实战定段。
- **自己的引擎**　可调整线程与搜索次数。使用支持分析模式的 KataGo，推荐与整合版相同的 1.19.0。GPU 版需要相应运行环境。

## 今夜和谁下棋

![白汐、双星和大肥鱼](docs/three-companions.png)

三位棋伴共有 **615 条预制普通话配音**。白汐重取势，双星爱脱先，大肥鱼先联络。棋风只在相近候选间轻调，可以在偏好设置里关掉。全力档使用常规搜索的首选点。

「换棋伴」里可以试动作，关闭动态立绘后可以看静态表情。三人共用读棋、好棋评价和应手节奏，各有不同的反应。详见[动作与口型](docs/reading.md#三位棋伴的动态立绘)和[配音清单](docs/recordings.csv)。

还可以同屏双人对弈、玩一吃棋、在「我的棋谱」里复盘。默认配乐是古琴风格的《留白》。首页偏好设置中的「留声簿」可试听四首配乐，也可以用黑白棋子弹琴。

## 从源码构建

下载源码并在项目根目录使用 Python 3.11 或更新版本。复用仓库里的音画和网页引擎，无需安装 Python 第三方库。

```powershell
# 轻量版，双击 out/留一手.html 即可下棋
python -B tools/build.py

# Windows x64 桌面版，同时生成整合版和自备引擎版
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
python -B tests/discovery.py
python -B tests/engine_test.py out/StoneSide
# 可选，需要 Playwright 和 Chromium
python -B tests/portraits.py out/StoneSide/留一手.html
```

- `web/` 是棋桌、立绘和对白逻辑，`engine/` 是本机服务与选点策略，`rules/` 是棋规和轻量搜索。
- [配音说明](docs/voice.md) 与 [录音清单](docs/recordings.csv) 记录模型、音色、时长和校验值。制作语音是可选流程，构建游戏无需调用付费接口。
- 如需重建轻量引擎，将 `cache/g170b10.txt.gz` 复制到 `rules/full`，在该目录运行 `python build.py --test`。需要 NumPy、Node.js 和带 wasm-ld 的 LLVM clang。短题用 `node rules/puzzles/build.cjs` 重建。
- 默认地址为 `http://127.0.0.1:18764/`。浏览器保留偏好和最近 64 份棋谱。本机引擎配置和日志在 `%LOCALAPPDATA%\OneMove`。卸载保留这些用户数据。升级前请先关闭旧的本机服务窗口。

</details>

## 许可与致谢

感谢 [KataGo](https://github.com/lightvector/KataGo) 和 [Human SL](legal/HumanSL.txt)。本项目与棋力平台和模型提供方没有隶属关系。

自写代码使用 [MIT 许可](LICENSE)，保留版权和许可声明即可修改、再分发和商用。项目作者对随附原创台词、音乐、美术与音频享有的可授权权利也按 MIT 提供。角色立绘和语音使用 AI 工具制作。双星和大肥鱼为依据参考图改绘的非官方同人形象，第三方名称、原设和造型的权利不在 MIT 授权范围内。引擎、模型、采样和其他第三方组件各自适用原许可，见[组件与素材说明](legal/NOTICE.md)。
