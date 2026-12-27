# 组件与素材

- [KataGo 1.19.0](https://github.com/lightvector/KataGo/releases/tag/v1.19.0) 沿用官方 Windows Eigen AVX2 分发包，包含原始 DLL、示例、README 和 [LICENSE](KataGo.txt)。其他依赖见 [上游源码及第三方许可](https://github.com/lightvector/KataGo/tree/v1.19.0/cpp/external)。未修改引擎二进制。
- [g170 b10c128-s1141046784-d204142634](https://media.katagotraining.org/uploaded/networks/models/kata1/kata1-b10c128-s1141046784-d204142634.txt.gz) 属于 [g170 许可例外](https://katagotraining.org/network_license/)，使用 CC0。便携引擎内嵌了重排及量化后的权重。Human SL 使用 [b18c384nbt-humanv0](https://github.com/lightvector/KataGo/releases/tag/v1.15.0)，附 [神经网络许可证](HumanSL.txt)。
- [Python 3.13.12](https://www.python.org/downloads/release/python-31312/) 采用 Windows x64 嵌入式分发，调整了模块搜索目录。参见 [Python 许可](Python.txt)。安装程序由 [NSIS 3.11](https://nsis.sourceforge.io/) 构建，参见 [NSIS 许可说明](NSIS.txt)。下载链接及构建包哈希见源码中的 tools/package.py。
- 本开发版的白汐、双星、大肥鱼、沈砚、陆野、闻舟均为虚构成年棋伴。角色画面使用 OpenAI 图像生成工具制作，动作由项目编写的 Canvas 2D 程序驱动。双星、大肥鱼的立绘、静态表情、剧情插画与课堂形象在本分支按新设定制作。历史版本中的真人风格立绘、参考图改绘形象及其可能涉及的第三方权利不属于本版新增授权。历史制品沿用原有声明。
- 对白由项目编写，普通话语音由[阿里云百炼千问](https://help.aliyun.com/zh/model-studio/qwen-audio-tts-voice-list)预先合成。白汐、双星、大肥鱼分别使用龙安灵心、龙华和龙安灵希。沈砚、陆野、闻舟分别使用龙津、龙安洋和龙小诚。实际模型、音色、时长与哈希见源码 `docs/recordings.csv`。运行时不需要合成服务，玩家输入不会用于合成。
- 前版校音参考与可选离线制作使用 [Kokoro-82M-v1.1-zh](https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh) 、ONNX Runtime 和 [sherpa-onnx 的多语言模型包](https://k2-fsa.github.io/sherpa/onnx/tts/all/Chinese-English/kokoro-multi-lang-v1_1.html) 离线合成。部分字音经 Praat 调整。游戏运行时只使用合成结果，不附带语音模型或合成工具。
- 《留白》《晚风》《劫》《月光》与棋盘交互音乐为项目创作。《留白》使用 tools/qin.py 原创合成弦音，不含外部录音。其他配乐使用的 CC0 采样见 [来源、许可与 SHA-256](samples.csv)。角色、图像及声音均不表示第三方认可本项目。
- [历史棋谱来源](https://github.com/featurecat/go-dataset) 仅用于统计选点。公开包不含原始数据。
