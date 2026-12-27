# 棋伴配音

白汐、双星、大肥鱼各有 205 句预制普通话配音。沈砚、陆野、闻舟各有五句试音。共 630 条，全部为 AI 合成。游戏只播放内置 MP3，运行时不读取密钥。逐句模型、音色、时长和成品校验值见[配音清单](recordings.csv)。

- 白汐全套采用千问龙安灵心 Plus。0.6 重录了 106 句旧版 Marin，保留原有 99 句同音色录音和全部台词。基础台词在 `snow.json`，98 条补充在 `baixi.json`。
- 双星采用千问龙华，声音清亮轻快，带一点得意。大肥鱼采用千问龙安灵希，轻软慵懒，略带鼻音。两人的台词分别在 `gem.json` 和 `deep.json`，共用棋局事件编号，各自选择表演情绪和台词。
- 0.5 的定式对白每位棋伴 33 句，白汐用千问龙安灵心 Plus。双星和大肥鱼录音时使用 `qwen-audio-3.1-tts-flash`，MP3 单声道 24 kHz。[音色列表](https://help.aliyun.com/zh/model-studio/qwen-audio-tts-voice-list)按模型分组。先听问候、挂角、点三三和妙手，检查人名、棋语和情绪差别，再批量录制。

## 五句试听的边界

三位新棋伴共 615 条字幕，已录 15 条。录音角色和事件由 `assets/voice/pilots.json` 逐条指定。问候、互动、答对、重试、收藏分别是 `hello`、`tap2`、`right1`、`wrong1`、`bxKeep`。其余 600 条保留表情和完整字幕，停掉上句并关闭重听，不向不存在的 MP3 发请求。试听页只列有声条目。详见[角色试音](men.md)。

课堂在已录范围内轮换 `right1…3` 和 `wrong1…3`，试听角色只使用第一条。课程设置可单独静音，并遵循游戏静音、少说几句、语音音量和系统减少动态设置。文字语言与配音分开，切换语言不请求语音服务。新录音需再获明确授权。

## 播放与兼容性

Linux WebKit 26 直接播放部分 MP3 时返回 `NotSupportedError`，长音轨还可能在出错前卡住。一般浏览器先直接播放，在上述错误发生时才用临时对象地址重试一次。Linux 上对 MP3 支持只返回 `maybe` 的播放器先读取同一份站内文件，再用临时对象地址播放短句。背景曲较长，使用离线版的内嵌格式，避免在长文件末尾定位失败。离线内嵌的声音、浏览器拒绝自动播放和主动打断的请求都不重试。这个过程不改变录音，也不访问合成服务。

- 课堂和对局各用一个播放器。换人、切到纯字幕、关课或关掉语音时，取消该播放器的读取，释放临时地址。过期的请求不能抢走新一句的播放状态或把背景音乐提前调响。
- 音乐音量为零或全局静音时先不启动背景曲。手动暂停保留当前位置，调高语音音量也不自动续播。终曲用播放进度驱动棋盘，即使静音仍要计时。
- 云端本地试玩用 `python3 -B ops/serve.py`，支持 MP3 单段范围请求。仅返回整首音轨的服务器可能无法跳到终曲第 105 秒。在 Chromium 和 Linux WebKit 验证暂停、续播、切曲和跳转。用只接收测试浏览器输出的虚拟声卡验证六位棋伴共 12 条课堂反馈，课堂静音后输出归零。此项不代表真机外放体验。
- `node tests/voice-play.cjs` 覆盖解码失败、播放限制、被打断的下载和续播。`node tests/qin.cjs out/cloud/site` 检查初始设置和暂停。`cache/venv/bin/python -B tests/classroom.py out/cloud/site` 从手机宽度的首页换人、播放答题语音、退出和开局。真实设备复查时，也要试在第一句说到一半时换人。
- 回退这次兼容性处理时，成组还原 `web/stage.js`、`web/main.js` 和 `web/book.js` 的播放器调用。无需重新合成或改写存档。

## 改一句台词

1. 在 `assets/voice/角色ID.json` 中修改对应情绪和字幕。在 `tools/mandarin/readings.json`（新三人用 `tools/mandarin/men.json`）同步原句与逐字读音，更新对应五语词条。每个汉字和标点各占一项，空格分隔，轻声记为 5，儿化尾记为 r5。新音节在 `sound.json` 补音素。
2. 结合语境校对多音字，例如「还给我」用 huan2，「还在」用 hai2。「好棋」记 hao3 qi2，「好不好」记 hao3 bu5 hao3。围棋的「长一手」记 chang2，读作 cháng。「薄荷又长高了」记 zhang3。三声相连时，旧版离线合成脚本对前一个三声做变调。云端语音需要另行复听。
3. 在空的试音目录生成并听过后，把选定的成品放到 `assets/voice/角色ID/台词ID.mp3`。运行 `python -B tests/pronunciation.py` 和 `python -B tools/build.py`。构建时会校对字幕、注音长度和音频是否齐全。

## 白汐试音

执行 `python -B tools/baixi_voice.py hello goExtend` 查看离线计划。仅在获得费用授权后加 `--live`，读取北京百炼 HTTP 机密 `DASHSCOPE_API_KEY`，网域为 `dashscope.aliyuncs.com`。不要把密钥放入前端、命令参数或代码。只在制作环境调用，构建、验证、预览和发布均不需要它。

`--all` 选择基础台词中除 hello2 以外的 106 句。按情绪提供表演提示，用 hot_fix 校正人名、长、应、数等发音。已生成的文件会跳过。用量记录和 24 kHz 单声道 MP3 都留在 `out/voice/baixi/`。本地字符上限只用于限制批次，实际费用以服务账单为准。

本轮先录问候和棋语，再试听全部录音。对语速异常的三句重新试音，将选定 MP3 的增益按约 1.5 dB 一档调到接近 −21 LUFS，保留至少 3 dB 真峰值余量，解码确认采样数没有变化。选片后同步更新录音清单，`tests/pronunciation.py` 校验整套文件、角色、音色和 SHA-256。

## GPT 试音

默认的游戏和构建过程都不联网合成语音。下列工具仅供制作时使用，采用 [OpenAI Realtime API](https://developers.openai.com/api/docs/guides/realtime-conversations) 和内置声线。旧版试音工具使用独立的音色配置。

在源代码根目录执行以下命令可以离线查看试音计划。第二条只在明确指定 --live 时调用付费接口，需要安装 openai[realtime] 并在本机设置环境变量 OPENAI_API_KEY。不要在源码、配置或命令行参数中填写密钥。

```powershell
python -B tools/gpt_voice.py snow idle3 catch3
python -B tools/gpt_voice.py snow idle3 catch3 --live
```

每条请求只包含选定的台词及表演提示。试音文件保存在 out/gpt/角色ID，使用 24 kHz 单声道 WAV。已有文件会跳过。先听过完整句子，特别注意多音字和围棋术语。模型返回的文字和实际声音可能存在差异。发行时还需修剪首尾、校准响度，再转成 24 kHz 单声道 MP3。合成存在随机性，现有 MP3 可直接用于离线构建。

## 离线制作

在源码根目录安装 numpy、onnxruntime、lameenc。下载 [Kokoro 多语言 v1.1](https://k2-fsa.github.io/sherpa/onnx/tts/all/Chinese-English/kokoro-multi-lang-v1_1.html)，以下示例假定 model.onnx、voices.bin 和 tokens.txt 都在 model 目录下。

```powershell
python -B tools/speech.py model snow --keys idle3 catch3 --out out/audition --studio
```

脚本跳过已有文件。不指定 --out 时仅补齐 assets/voice 下缺失的文件。`--studio` 还需要 miniaudio 和 praat-parselmouth，按 contours.json 中标注的时间对个别字做音高修整。重写句子或更改声线、语速后，请先移除相关时间标注，复听后再决定是否重设。模型每次输出的波形可能略有差异。

## 可选的云端试音

[Gemini 语音合成](https://ai.google.dev/gemini-api/docs/speech-generation) 制作工具以白汐的四句台词为默认样本。先在本地预览任务，不访问网络。

```powershell
python -B tools/gemini_voice.py
python -B tools/gemini_voice.py --all
```

仅在明确添加 `--live` 时才发送请求。需要本机 FFmpeg 和通过环境变量 GEMINI_API_KEY 提供的有效密钥。每句会向 Google 发送台词、表演提示和部分读音提示，按账户可用额度和计费规则处理。请勿把密钥写入代码或提交仓库。

```powershell
python -B tools/gemini_voice.py snow --keys idle3 catch3 --live
```

成品单独存放在 out/gemini/音色/角色ID 下，已有文件会跳过。可用 --voice 更换单个角色的预选音色。脚本不会自动替换内置声音。云端注音属于表演提示，成品需要复听，尤其要注意吞字、语调和额外旁白。确认发行条件后再替换和重新构建。
