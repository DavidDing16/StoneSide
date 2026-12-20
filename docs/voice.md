# 棋伴配音

安装包中的台词均为 AI 合成。游戏只播放内置 MP3，离线可用，运行时不读取密钥。本版使用 OpenAI GPT-Realtime 2.1 制作主要配音。部分句子采用 GPT-4o mini TTS 的 2025-12-15 快照。每位棋伴都有独立的表演提示。各句模型、音色和成品校验值见 [配音清单](recordings.csv)。人工抽听和独立中文识别用于筛查错音。早期试音的 Kokoro 录音用于发音参考。

## 改一句台词

1. 在 `assets/voice/角色ID.json` 中修改对应情绪和字幕。在 `tools/mandarin/readings.json` 中同步原句与逐字读音。每个汉字和标点各占一项，空格分隔，轻声记为 5，儿化尾记为 r5。新音节在 `sound.json` 补音素。
2. 结合语境校对多音字，例如「还给我」用 huan2，「还在」用 hai2。「好棋」记 hao3 qi2，「好不好」记 hao3 bu5 hao3。围棋的「长一手」记 chang2，读作 cháng。「薄荷又长高了」记 zhang3。三声相连时，旧版离线合成脚本对前一个三声做变调。云端语音需要另行复听。
3. 在空的试音目录生成并听过后，把选定的成品放到 `assets/voice/角色ID/台词ID.mp3`。运行 `python -B tests/pronunciation.py` 和 `python -B tools/build.py`。构建时会校对字幕、注音长度和音频是否齐全。

## GPT 试音

默认的游戏和构建过程都不联网合成语音。下列工具仅供制作时使用，采用 [OpenAI Realtime API](https://developers.openai.com/api/docs/guides/realtime-conversations) 和内置声线。八位棋伴共用五种音色，语速、语气和情绪按角色和局面区分。

| 内置声音 | 模拟镜头 | 漫画 |
| --- | --- | --- |
| Marin | 小眠 | 白汐、克劳德 |
| Alloy | 阿遥 | — |
| Sage | 知秋 | 沧沫 |
| Coral | — | 双星 |
| Shimmer | 晚晴 | — |

在源代码根目录执行以下命令可以离线查看试音计划。第二条只在明确指定 --live 时调用付费接口，需要安装 openai[realtime] 并在本机设置环境变量 OPENAI_API_KEY。不要在源码、配置或命令行参数中填写密钥。

```powershell
python -B tools/gpt_voice.py mian idle3 catch3
python -B tools/gpt_voice.py mian idle3 catch3 --live
```

每条请求只包含选定的台词及表演提示。试音文件保存在 out/gpt/角色ID，使用 24 kHz 单声道 WAV。已有文件会跳过。先听过完整句子，特别注意多音字和围棋术语。模型返回的文字和实际声音可能存在差异。发行时还需修剪首尾、校准响度，再转成 24 kHz 单声道 MP3。合成存在随机性，现有 MP3 可直接用于离线构建。

## 离线制作

在源码根目录安装 numpy、onnxruntime、lameenc。下载 [Kokoro 多语言 v1.1](https://k2-fsa.github.io/sherpa/onnx/tts/all/Chinese-English/kokoro-multi-lang-v1_1.html)，以下示例假定 model.onnx、voices.bin 和 tokens.txt 都在 model 目录下。

```powershell
python -B tools/speech.py model mian --keys idle3 catch3 --out out/audition --studio
```

脚本跳过已有文件。不指定 --out 时仅补齐 assets/voice 下缺失的文件。`--studio` 还需要 miniaudio 和 praat-parselmouth，按 contours.json 中标注的时间对个别字做音高修整。重写句子或更改声线、语速后，请先移除相关时间标注，复听后再决定是否重设。模型每次输出的波形可能略有差异。

## 可选的云端试音

[Gemini 语音合成](https://ai.google.dev/gemini-api/docs/speech-generation) 制作工具以小眠的四句台词为默认样本。先在本地预览任务，不访问网络。

```powershell
python -B tools/gemini_voice.py
python -B tools/gemini_voice.py --all
```

仅在明确添加 `--live` 时才发送请求。需要本机 FFmpeg 和通过环境变量 GEMINI_API_KEY 提供的有效密钥。每句会向 Google 发送台词、表演提示和部分读音提示，按账户可用额度和计费规则处理。请勿把密钥写入代码或提交仓库。

```powershell
python -B tools/gemini_voice.py mian --keys idle3 catch3 --live
```

成品单独存放在 out/gemini/音色/角色ID 下，已有文件会跳过。可用 --voice 更换单个角色的预选音色。脚本不会自动替换内置声音。云端注音属于表演提示，成品需要复听，尤其要注意吞字、语调和额外旁白。确认发行条件后再替换和重新构建。
