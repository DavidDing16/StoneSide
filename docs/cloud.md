# 云端开发与发布交接

Cloudflare 主站已发布 v0.7.0，GitHub Pages 备用站仍为 v0.5.0。迁移分支 `dev/cloud-migration`，正式分支 `main`。验收前只允许静态预览。仓库管理者可直接说「在开发分支做这个改动，跑桌面、手机和真实 Human SL 测试，给我独立试玩地址，先不发布」。验收后再指明批准的提交和版本。

## 0.7.0 主站发布记录

2026-12-28 08:14:11 北京时间，Cloudflare [正式主站](https://stoneside.pages.dev/)发布 v0.7.0「第一颗棋」，部署 [540876f9](https://540876f9.stoneside.pages.dev/)。备用站 gh-pages 保持 fd94134bcae815feebff6dbcc5526c764447da7a，未开启长期自动发布，未修改密钥、权限、数据库或研究内容。本次单站授权已用完。

- 功能基线 894abf67fc10ca4784ba8d83f1d1004a4e17d929，版本提交 a7c68842df5065811ca5a0db4c88d6651bc6a1dc，仅调整版本、说明、五语标题及断言。main 标记 ca1b2b65f987d1383197bb50e85b7a348062c6a6，源码树同为 d08bdfdf82584bd176111f31728ea2e7676c34b7。标记提交跳过双站流程。
- [构建 52192492353](https://github.com/DavidDing16/StoneSide/actions/runs/52192492353) 网页、Windows、[试玩](https://26d57021.stoneside.pages.dev/)通过，备用任务跳过。web 18008452883 的 SHA-256 为 8994d48af55cbe6eb8c31d4e9d8bfb5a893e0a9e12a658321178ad0859cbd22f，helper 18009301049 为 58a4b25a0655f99a91bddbaa6f903f50317e3cc5b8573bcdeef99883482b75e5。
- [一次发布 52193289177](https://github.com/DavidDing16/StoneSide/actions/runs/52193289177/job/161397817440) 入口提交 cf0d00e53bc4f4f1ce756fb31f1541327e83754b，已移除。复核压缩包，按同次 Windows 助手覆盖基础副本，核对全部 1343 个文件。按排序后的相对路径、零字节与文件摘要计算的目录 SHA-256 为 6b47bc1247377fc84a62709d93472b6e25bc5d543c44b7566e787bfdc1d44730。沿用原生产 FEEDBACK 绑定。
- 发布前核对主站 v0.6.0、项目与上次成功生产部署。发布后由 Actions 对正式域名执行 ops/verify.py，入口、代表性音画、界面与翻译、模型、助手校验通过，三个 API 只做 GET 405 检查。隔离 Chromium 拦截所有写请求后打开首页版本说明，桌面 1366×900 与模拟触屏 390×844 均在 Human SL 5D 下 Q16 后应 D4。试听三位新增录音，课堂覆盖六人 12 条真实反馈、取消开局、九路一吃棋和旧十九路存档。未在真机、微信中验收，未测试正式库写入。
- 本地全套检查通过。另用 b560d94 的 transfer.js 导出隔离的 album-1/2，新版导入后棋谱、待数棋、收藏、旧三册一致，新三册为空。旧版拒绝六人版备份。回滚前提醒玩家先保留新版备份和浏览器数据。在 stoneside 的 Production 部署中核对 716b601e-f086-4cf4-8869-1bf85dda141e 后执行 Rollback，不回滚 D1。

## 六人和第一章

- 六位棋伴、三课九练、五种文字已随 0.7.0 发布。见 [课堂设计](school.md)、[人物评审](trio-art.md)、[棋伴配音](men.md)、[备份兼容](memory.md)。只推送受保护的试玩分支。不得将试听验收视为正式发布许可。
- `tools/build.py` 在网页包内生成 `assets/ui/` 和 `assets/i18n/` 的指纹样式与脚本，保持入口小于 500000 字节。网页端把界面所用的 FullGo 棋规和学棋程序放在同一份 lessons 脚本，早于主程序执行。保留内嵌 `#short`，对局的 Worker 仍从中读取一吃棋引擎。离线包内嵌两种引擎。构建中必须核对预制音频清单。重用旧目录时须确保无过期指纹文件，发布用 `ops/web.py` 的干净目录。
- `ops/check.sh` 包含三课规则穷举、触屏和键盘、六位课堂语音、备份版本和多语切换测试。部署后可运行 `cache/venv/bin/python -B tests/classroom.py out/cloud/site https://dev-cloud-migration.stoneside.pages.dev/` 复核课堂和一吃棋。此检查禁用所有写请求，不能接受主站地址。

## 0.6.0 主站发布记录

2026-12-27 UTC，负责人验收后指定只更新 Cloudflare。main 快进到 `b560d94`，[主分支测试](https://github.com/DavidDing16/StoneSide/actions/runs/52081923548)通过。按本次单独授权，使用受保护的试玩环境在 GitHub 内完成[一次性部署](https://github.com/DavidDing16/StoneSide/actions/runs/52082335589)，临时工作流已移除。未启用双站自动发布，本次授权不延续。后续自动发布须另行配置正式环境。

- 已验收制品来自运行 `51989003079`。先解压 web，再用同次 Windows helper 替换旧助手。复核两个压缩包及最终目录的 685 个文件。Pages Functions 取自上述 main 提交，沿用正式 FEEDBACK 绑定，未执行数据库迁移。
- Cloudflare 部署 `716b601e`。发布后校验正式首页、资源、模型、助手和三个接口的 GET 405。拦截写入后，Chromium 桌面与手机尺寸实测 Human SL 5D 分别应 D16 和 D4。未向正式库提交测试反馈。
- 如需回滚，在 stoneside 的 Production 部署中核对上一个成功版本 `b3a04f10-750a-4844-bf2c-7764fdc69524` 后操作。降级前提醒玩家备份新版棋册。备用站仍指向 gh-pages 的 `fd94134`。

## 日常流程

在 StoneSide 仓库根目录使用 Python 3.12、Node 24、curl、Chromium 或 Chrome 和中文字体。无需运行数据库或 Windows 服务，也无需语音密钥。

```bash
bash ops/setup.sh
bash ops/check.sh
python3 -B ops/serve.py
# 另一个终端
python3 ops/verify.py out/cloud/site http://127.0.0.1:3000 preview
```

- 安装脚本在 cache/venv 下配置 NumPy、Pillow、Playwright 和 Zig 提供的 Clang、WASM 链接器。工具链限于虚拟环境。非默认浏览器用 STONESIDE_BROWSER 指定。网站目录 out/cloud/site，每次构建替换生成目录，别在 out/cloud 存手稿。开发服务只提供静态站，端口 3000，限制联网请求到同源。
- tools/package.py 固定上游 Human SL 校验值。ops/web.py 从已发布的 gh-pages 提交 fd94134 取回普通模型和已有助手，按 SHA-256 核验。模型源有时拒绝下载，因此固定了镜像版本。Linux 每次从原始 Human SL 生成两个 WASM 内核、Worker 和 13 个分块，共 52,584,194 字节权重。发布作业用本次 Windows 构建的助手替换旧副本。变更助手后更新开发用固定来源和摘要。对外复验时用对应 Actions 运行的 web 制品，并以同次 helper 制品覆盖旧助手。不同 CPU 的 FP16 转换实测有极少字节舍入差异，比较发布完整性必须使用同次制品及其清单。
- ops/check.sh 运行 tests 下所有 cjs、mjs，Python 引擎、发音和模拟语音测试，手机棋盘丢失、强制改色、续局、立绘、棋册、定式 UI 以及研究单元测试。受管浏览器不允许 file 协议，ops/offline.py 只在加载单文件时放行本机 HTML，随后恢复离线并执行原立绘测试。ops/play.py 在两种屏幕冷启动 5D，落 Q16，核查真实应手、两色和棋盘边界，保存截图。抽样应手不固定。浏览器模拟不能覆盖真机内存和微信内核。
- 迁移分支的[固定试玩地址](https://dev-cloud-migration.stoneside.pages.dev/)随通过的可信预览更新。用同一浏览器和地址验收，避免因换域名误以为棋册消失。v0.6 的 tests/album-ui.py 还覆盖旧存档、收藏与留言、离线纪念册、迁移、同局多窗口、存储受限、点名复核和连续播放。studio/life/ui.py 在四种视口验证死子核对。真实棋谱研究可选复跑，不在 CI 中下载。见[玩家数据约定](memory.md)及[研究与回归入口](reading-06.md)。
- Linux 的 engine_test.py 跳过原生运行时。Windows Runner 执行 tools/web_release.py、tests/web_release.py 和离线通知测试。可信迁移分支推送或手动运行还执行 tools/package.py 和带 out/StoneSide 的原生测试。网页、截图和 Windows 助手从 [Actions](https://github.com/DavidDing16/StoneSide/actions) 对应成功记录的 Artifacts 下载。历史桌面版仍从 Releases 下载。不要把网页压缩包的旧文件名当作版本。
- 加载过程中连续 12 秒没有进展就会出现重试按钮，此时模型线程仍可能在启动。ops/play.py 以实际就绪或线程终止为准，最多等 120 秒。测试超时不改游戏内的等待或重试逻辑。studio/recheck/counts.py 用标准库检查公开的 96 行实战表，不运行大模型。
- 本地没有发布凭据。Cloudflare Functions 的反馈、匿名统计和受限数量查询用内存 SQLite 或模拟请求验证。生产 FEEDBACK 绑定沿用 stoneside-feedback。禁止在已有库运行初始化、清理或测试写入。

## 一次性配置试玩

1. 在 [Cloudflare 控制台](https://dash.cloudflare.com/) 选已有账户，进入 Workers & Pages → stoneside。确认正式分支 main、正式域名 stoneside.pages.dev。复制 Account ID。已有项目若启用了 Git 自动部署，先核对分支规则，避免与 Actions 重复发布。不要新建站点。
2. 打开 [API Tokens](https://dash.cloudflare.com/profile/api-tokens)，点 Create Token → Create Custom Token → Get started。权限仅 Account → Cloudflare Pages → Edit，Account Resources 只选已有账户。设有效期，继续并创建。无需 D1 编辑、DNS 权限或 Global API Key。Pages 编辑权限可影响同一账户正式部署，必须保护可信分支。不要把值发给任何聊天或粘贴到代码。
3. 在 [GitHub Environments](https://github.com/DavidDing16/StoneSide/settings/environments) 点 New environment，创建 `stoneside-preview`。Deployment branches and tags 选 Selected branches and tags，仅添加 Branch `dev/cloud-migration`。确认只有可信人员能向此分支推送。多人协作时用分支规则限制写入，或开启 Required reviewers 并审阅工作流及部署脚本。Environment secrets → Add environment secret 分别保存 `CLOUDFLARE_ACCOUNT_ID` 和 `CLOUDFLARE_API_TOKEN`。不要作为所有分支可读的仓库密钥。
4. 在 [Actions Variables](https://github.com/DavidDing16/StoneSide/settings/variables/actions) 点 New repository variable，把 `STONESIDE_PREVIEW` 设为 `true`。保留正式开关未设置。让 Codex 推送新的可信提交触发预览。首次合并前 GitHub 未必显示手动运行按钮。Actions 摘要给出本次唯一链接，复用同一项目，分支别名为 dev-cloud-migration。只有远端探测通过才交付链接。

工作流固定 GitHub 官方 Actions 的完整提交号，注释记录对应发行版本。升级时核对上游签名、输入输出、Node 运行时和产物格式，先在可信开发分支跑到 Windows 与手机预览通过。网页和助手都来自同一次运行。

普通推送及 pull_request 仅运行无部署凭据的构建测试。工作流不使用 pull_request_target，不签出外部 PR 代码执行特权操作。部署仅接受同一次运行的制品。预览只上传静态文件，不打包 Functions 和 D1 配置。响应头 connect-src 限同源，阻止正式反馈和统计请求。试玩页会在打开反馈时说明当前不发送数据，分享按钮只复制当前的 Cloudflare 试玩地址，不展示主站二维码。主站与备用站仍分享主站。预览会阻止连接 Windows 本机助手。独立地址可能公开可见，不放隐私资料。

## 验收通过后才启用正式发布

- 核准目标提交、版本和变更说明，核对主站最近成功部署及备用站来源。保留原 gh-pages 分支。创建 stoneside-production 环境，仅允许 main，使用独立的 Pages Token 和相同两个环境密钥名。限制 main 推送，要求 PR 评审，特别检查 .github/workflows、ops 和 Functions。
- 在 [Pages](https://github.com/DavidDing16/StoneSide/settings/pages) 将 Source 从 gh-pages 分支改为 GitHub Actions，同时确保 github-pages 环境允许 main。域名和项目路径保持不变。只有验收后才把仓库变量 STONESIDE_PRODUCTION 设为 true。合并到 main 触发发布。工作流先检查已有项目、生产分支与 FEEDBACK 的实际 ID，在临时目录填入 wrangler.toml，包含 functions/ 和 _routes.json。主站验证通过后才发布备用站。
- 两站按构建产物比对版本、首页、代表性音画、全部模型分块和内核、普通模型与助手。主站另用 GET 检查三个仅允许写入或鉴权的接口返回 405，不写入 D1。这不能证明数据库写入可用。失败会标红，不自动重试部署或改库。
- 回滚先关闭 STONESIDE_PRODUCTION，停止后续发布。在 Cloudflare 的 stoneside → Deployments 选择上一成功的 Production 版本，菜单 Rollback to this deployment。备用站可在 Actions 重跑上一成功版本的 backup 作业（制品有效且开关允许时），首次迁移可恢复原 gh-pages 来源。长期恢复用 git revert 针对错误提交创建修复 PR，经双端验证、授权后重新开启正式部署并合并。不要重写历史或回滚 D1 数据。保留每次版本、源 SHA、部署 ID 与验证结果。

## 历史与资料边界

0.1/0.11 以 Windows 离线包和八位棋伴为主，0.2 将网页与可选本机助手分离。0.3 引入浏览器 Human SL、白汐棋册和后台复核，随后修正挂角、失误时机、手机棋盘恢复与深色改色。0.5 共享三人读棋框架，加入 40 条局部变化和 20 个节点。四角按对称识别，习惯以此前各盘为基准。识别、概率和实际损失分开判断，避免把偏离定式直接当作错棋。0.6 引入可携带的个人棋册、独立变例棋盘和终局人工核对。旧总盘数保留，但无法重建已淘汰的棋谱。回退版本时不要丢弃新版浏览器数据库。详情见 [开发规则](../AGENTS.md)。

网页构建不依赖旧电脑。历史研究工具引用的 .proof/replay03/results.json 可由 sample.json 和 studio/replay/run.cjs 生成。重建样本还需要 CWI 棋谱、野狐分卷与 7z，详见 studio/replay/README.md。复刻特定旧实验时再寻找当时的匿名样本、白汐失误校准 games.json、手工审读批注和试音记录。studio/replay 文档的旧基线 fc2028d 在本次主分支历史中不可解析。只将确实留存且有权保存的材料放入私有资料库。

浏览器存档、未导出棋谱和独有批注按设备保留。旧 Windows 反馈数量定时提醒依赖本机计划任务和 DPAPI，网站的收集功能独立运行。迁移提醒需重新注册专用授权并核对游标，不上传旧密钥文件。任何付费试音、第三方素材再分发或新增服务另行确认。
