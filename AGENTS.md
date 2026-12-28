# 留一手 · StoneSide

用简体中文向项目负责人汇报。先确认分支、远端最新提交和工作区改动。每个云任务已有隔离工作区，直接使用现有仓库，除非用户明确要求，不建 Git worktree。先在开发分支验证。迁移验收前禁止合并到 main、发布正式站或写正式 D1。付费操作须先获得明确同意。

## 接手顺序

1. 读 README、[云端交接](docs/cloud.md)、与本次需求相关的 docs、最近提交和测试。Cloudflare 主站 v0.7.0 已发布，源码 a7c6884，main 标记 ca1b2b6。备用站仍为 v0.5.0。一次性发布授权已用完，双站自动发布未启用。Windows 离线版有独立版本序列。先核对当前 web/stage.js，别按旧目录名猜版本。
2. 同一工作区若有配套私有资料库，检查其最新交接、角色设定、决策和授权范围。区分历史试稿与已采用的设定。有冲突时说明差异。不要把私有文件、玩家信息、未获授权图片、完整棋谱、凭据或签名 URL 复制到公开仓库、日志或制品。公共构建始终能单独运行。
3. 仓库根目录执行 `bash ops/setup.sh`、`bash ops/check.sh`。本地静态试玩执行 `python3 ops/serve.py`，另一个终端执行 `python3 ops/verify.py out/cloud/site http://127.0.0.1:3000 preview`。只提供实际验证过的外部试玩地址。清楚区分浏览器模拟、真机、Windows 测试和正式站检查。
4. 每次修改记录行为、验收证据和剩余风险。技术决策写明动机、替代方案的限制和回滚方法。只在明确批准版本时更新版本号、更新说明、README、版本断言和相关清单。助手协议、来源或安装逻辑变化须重建并检查安装包。不要自动发布桌面 Release。

## 当前开发试玩

- 新版只发受保护的 `dev/cloud-migration` 预览。当前正式版为 v0.7.0「第一颗棋」。正式发布前需用户重新确认范围与版本。移除试玩标签前一起更新版本说明及译文。不要复用早期真人风格、同人造型和旧安装包截图。旧版记忆、续局和协议兼容仍需测试。
- 只开放第一章三课九练。下一章需项目负责人体验后确认。先读 [教学设计与复审](docs/school.md)。题目必须能按棋规验证正反例。课堂进度和棋谱分开。新增棋伴参考 [角色验收](docs/trio-art.md) 和 [男棋伴](docs/men.md)，人设、形象、动作各项由独立模拟玩家复审，8 分为本轮下限。
- 六人各 205 条预录普通话语音。沈砚、陆野、闻舟在原有 15 句试听基础上补齐 600 句。`assets/voice/pilots.json` 仅指定每人五句的快捷入口，八个分类须完整覆盖全套录音。本轮配音已完成，新增付费调用或多语配音需另获授权。文本词典位于 `assets/i18n/`。新文案、动态描述和读屏标签要同步五种文字，玩家署名、留言、SGF 内容不翻译。校验词典、切换与刷新、断网、缩小屏幕和真实播放。

## 模块与不可破坏的约定

- tools/build.py 拼接 web/stage.html、CSS、脚本和相对指纹资源。保持 GitHub Pages 的 /StoneSide/ 子路径可用。rules/ 处理棋规与轻量推理，web/play.js 负责对局、异步应手与撤销，board.js 负责绘制和手机恢复，review.js 与 sgf.js 处理复盘与导入导出。
- 19 路默认 Human SL 5D。web/human.js 预取并复用 Worker，human_worker.js 校验分块、缓存、激活 SIMD。rules/human/ 将策略权重转为 FP16。轻量 B10 校准、分析，9/13 路使用便携引擎。engine/helper.py 仅在玩家主动连接时桥接本机引擎，保持来源及本机管理权限边界。参阅 rules/human/README.md、RANKS.md。
- 开发版六位棋伴共享事件与规则。白汐 snow 重取势，双星 gem 爱脱先，大肥鱼 deep 重联络。沈砚 yan、陆野 ye、闻舟 zhou 分别复用前三种已校准棋风，剧情与棋册独立。六人备份用 album-3/4，兼容导入三人版 album-1/2。棋风只微调相近候选，保留关闭选项。段位表征历史选点分布，不能承诺平台实战胜率。棋册、落款和习惯按浏览器、站点、棋伴分开。留意旧角色续局与悔棋回退。
- reading.js、events.js、corner.js、joseki.js 识别棋形与局部手顺。命中只说明形状或顺序。baixi-core.js 与 baixi.js 综合搜索证据、段位概率、实际回应和语音时机。证据不足就跳过。回归见 docs/reading.md、docs/joseki.md 与 studio/baixi/README.md。
- 同行录见 docs/memory.md。archive.js 管理本站 IndexedDB，旧 games 数组只读，取消按盘数淘汰。keepsake.js 只从能追溯到实战手数的证据生成摘要。album.js 展示，transfer.js 与 suitcase.js 校验并迁移，souvenir.js 负责可离线翻阅的 HTML。勿自动上传玩家数据，勿用导入或假想变例填充成长记录。清空棋册必须保留原谱且不可在下次启动时复活旧记忆。覆盖旧版迁移、跨角色、配额、未完续局和备份恢复。
- 复盘棋形见 docs/reading-06.md 与 studio/chase、studio/tesuji、studio/life。chase.js 读连续打吃和短手筋，tesuji.js 检查边上连续落点和气数，variations.js 单独重放，life.js 保护可证活棋并支持手动核对。保留全局同形和历史，区分实战、推演和拿掉引征子的对照，局部结果不能替代全局评价。原谱缓存仅放 .proof，日常测试无需下载研究语料。网页版 index.html 必须小于 500000 字节。
- 调整棋评前读 studio/recheck/README.md。96 盘四轮搜索只说明结果的重复性。用 python3 -B studio/recheck/counts.py 复核逐手表，保持盲看题独立。玩家点名复核不计入自动抽查。实际得失、是否应开口、命名与变化是否合法须分开验证。
- 改台词先核对 docs/voice.md、docs/recordings.csv、assets/voice、tools/mandarin/readings.json 和 tools/mandarin/men.json。白汐补充对白在 baixi.json。保持事件编号、字幕、音频、情绪和校验值同步。先试听棋语和多音字，未经授权不调用付费合成。motion.js、portraits.js 驱动 Canvas 分层动作及口型，保留静态与减少动态选项。造型参考 docs/trio-art.md 和 legal/NOTICE.md。
- D1 仅接收反馈和匿名汇总。日常测试使用内存 SQLite。不得在预览开放正式数据写入，不执行生产 schema.sql，不把 D1 内容发到聊天。恢复正式版本按 docs/cloud.md。
