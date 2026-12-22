# 留一手网页版与部署

## 0.3.0 白汐的棋册

首页可查看版本和更新说明。选中白汐后，可直接打开棋册，先读第一章再续弈。角色在开局前选择，盘中固定。新剧情和对局摘要只在本机记录。19 路人类棋风在白汐应手后用浏览器轻量模型复核，不向后台提交落点。对白与复核逻辑见 [白汐说明](../studio/baixi/README.md)。

## 0.2.3 手机落子确认

手机和微信内打开时，先点一个空交叉点。下方「确认落子」会亮起并显示坐标，例如 Q4。点按钮或再点一次原处落子，点其他空处改选。没选位置或等待对手时按钮不可用。点「更多」可悔棋、看提示，围棋对局还可以停一手。桌面保留原来的工具栏和确认偏好。

## 0.2.2 分享、统计与邮件提醒

首页点「分享」或对局中点「更多 → 分享给朋友」。可复制介绍和主站链接、只复制链接、扫码，或在支持的浏览器中使用系统分享。不会附上棋谱、当前网址参数或反馈内容。

### 每日汇总

进入 [Cloudflare D1](https://dash.cloudflare.com/?to=/:account/workers/d1) → **stoneside-feedback** → **Console**，运行下面的查询。按北京时间显示最近 30 个有记录的日期，两站合并，时长以分钟计。分站数据保存在 daily_usage 表中。

```sql
SELECT * FROM daily_summary ORDER BY 日期 DESC LIMIT 30;
```

- 打开次数按页面首次可见计数，刷新会重计，无法据此推算独立人数。开局数只计新对局第一颗子，包含电脑执黑、同屏双人和快棋。续局、棋题、复盘不计开局。
- 前台时长包含选棋伴和看棋盘的时间。对弈时长从第一手后算起，排除后台、弹窗、终局和复盘。前台停留可能包含挂机。平均前台分钟按当日总前台分钟除以当日打开次数估算。
- 约每三秒采样，前台每两分钟、切后台或离开页面时汇总发送。断网、系统强制关闭或拦截可能少计。按北京时间归入日期，依赖设备时钟。服务端只累加每日各站的四个计数，不写玩家标识、IP、棋谱或单次访问明细。本地预览不计入。
- 只接受两站的匿名增量，未验证访问者身份，数据供试用观察。历史版本没有上传时长。

### 反馈提醒

本机 Codex 定时任务按北京时间每日 08:00、20:00 调用 PowerShell 7 脚本 `tools/feedback-notice.ps1 -Action Check`，使用 Windows 当前用户加密保存的专用密钥查询已结束时段。接口只返回条数。任务通过 Gmail 按批次核对已发送邮件，仅有新增时提醒作者，邮件包含时段、条数与后台路径。发送成功后用 `-Action Sent -Batch 批次号` 确认。电脑关机或应用未运行时，下一次检查补查。没有反馈时自动推进检查时间。

首次在新设备配置才执行 `-Action Init`，在 D1 中执行生成的 `.proof/notice/register.sql` 登记密钥摘要，使用 `-Action Preview` 只读验证，并另行配置定时任务。不要提交 .proof 目录。撤销该设备时删除 notifier 表中对应的摘要并停用任务。

## 0.2.1 更新

开局时「我执」下方直接点选「对手棋力」。19 路浏览器对弈可选 1D～9D 或轻量版。对局中可以从「更多」换棋力。同屏双人没有电脑对手，因此隐藏棋力选项。

首页右上角和对局中的「更多」都有「反馈建议」。棋友可匿名提交，联系方式选填。提交前的草稿只在当前标签页内存里保留，刷新会丢失。反馈不附棋谱、设备信息或对弈时长。一个站点内累计前台对弈满 20 分钟后，桌面端在终局顶部或回首页时显示 GitHub 邀请，窄屏在首页显示。点击或关闭后在该浏览器的当前站点内不再提醒。

### 查看棋友反馈

登录 [Cloudflare D1 控制台](https://dash.cloudflare.com/?to=/:account/workers/d1)，选择 **stoneside-feedback**，打开 **Studio → feedback** 表。也可在 Console 运行下面的只读查询。时间按北京时间保存。

```sql
SELECT received_at, topic, message, contact, version
FROM feedback ORDER BY id DESC LIMIT 100;
```

主站和备用站都提交到主站的 /api/feedback。公网只接收留言，不提供读取接口。数据库另有去重请求编号。同一编号重试只写一条，所有访客合计每分钟最多新增 30 条。查看反馈需登录 Cloudflare，邮件只提醒新增条数。

## 第一次下棋

打开[Cloudflare 主站](https://stoneside.pages.dev/)或 [GitHub 备用站](https://davidding16.github.io/StoneSide/)，19 路默认选择 5D 人类棋风，支持 1D 至 9D。段位仅作选点参考。无需安装 KataGo，计算在浏览器的 Worker 中完成。9 路与 13 路沿用轻量引擎。首页不探测本机端口。语音、立绘、场景和配乐按使用情况加载。浏览器会缓存带内容指纹的资源，刷新时仍需联网打开站点。

从 preview.3 起，首页加载完成后等待 250 毫秒，如果当前是 19 路人类棋风，就通过独立 Worker 低优先级预下载约 60.7 MB 的棋力文件。选棋伴、段位时可以继续操作。切换到小棋盘、同屏、轻量引擎或本机助手会停止预下载。浏览器报告节省流量、2G 或更慢时，改在开局后加载。首页仅准备字节，开局才初始化 WASM，并接续已下载进度。人类棋风用户若只打开首页未开局，也可能下载整套模型。

常规连接尝试五路并发，慢连接或节流模式用三路。仅在至少两块快速完成且最后一两块仍显著落后时，允许额外并行请求。先通过完整性检查的结果生效，取消剩余请求。进度条显示已读取的数据量和耗时，随后在本机初始化。已完成的分块在支持 Cache Storage 的浏览器中保存。单个文件读取失败会自动再试两次。手动重试时只需补齐未缓存的部分。可以随时选「改用轻量版」，对局中从「更多 → 更换棋力」切回。下载速度按本次实际获取的文件大小估算。

需要本机深度搜索或区域归属分析时，点首页左上角「浏览器对弈」或开局里的「连接本机 KataGo」。旧版助手请先在本机页面退出，再从任一站下载并安装 0.2-preview.4 或更新版本，原有配置和缓存继续使用。Windows x64 用户下载并运行助手，在本机页面核对候选路径，点「测试并保存」。缺少文件时可以选择「补齐基础引擎」或「补齐人类棋风」。后者包含缺少的基础组件。若已有 GPU 版，可手选自己的可执行文件和网络。默认自动下载版需要 AVX2。

回到棋桌，点「连接助手」，允许浏览器访问本机，点「使用 KataGo」。再次使用时，已安装的助手可以通过「唤起助手」或 Windows 开始菜单打开。也可以直接运行解压目录的 helper/run.cmd，此方式无需注册协议。助手的本机设置页可以退出服务。若关闭服务后棋局暂停，重新启动助手并重试。

棋谱留在当前浏览器的站点存储里。不同端口、域名、浏览器各自保存，迁移请用 SGF。重开网站默认浏览器对弈，原棋力不可用时，续局会要求选择引擎或确认改用当前棋力。

## 构建与复测

用 Windows x64、Python 3.11 或更新版本、NumPy 和带 wasm-ld 的 LLVM clang，在项目根目录运行。每次发布使用新的空输出目录，防止把上次残留的文件打进网站或安装包。

```powershell
python -B tools/web_release.py --out out/web-0.2
python -B tests/web_release.py out/web-0.2
node tests/human_prefetch.cjs out/web-0.2/site
node tests/community.mjs out/web-0.2/site  # Node 24+
out\web-0.2\play.cmd
```

构建使用 tools/package.py 的固定 SHA-256 清单。默认缓存为 cache，可用 --cache 指定含 python.zip 与 nsis.zip 的目录，用 --models 指定含 g170b10.txt.gz 和 human.bin.gz 的目录。若官方模型源返回 403，可从已有的 0.11 整合版 engine 目录读取这些文件，构建会检查哈希。

| 产物 | 用途 |
| --- | --- |
| site/ | 只发布此目录的内容，包含 index.html、.nojekyll、音画、human/ 模型分块与计算引擎、许可、助手安装包和常规模型备用文件 |
| StoneSide-Web-0.2.zip | 与 site/ 等价。上传到需要目录结构的平台前先解压 |
| helper/ | 本机免安装助手，含嵌入式 Python。不要上传此目录 |
| play.cmd | 打开仅绑定到本机的预览站点，关闭窗口即可停止 |
| SHA256SUMS.txt | 部署压缩包和 Windows 安装程序的校验值 |

## 部署建议

主站使用 Cloudflare Pages 项目 stoneside，备用站使用 GitHub Pages 的 gh-pages 分支。两个站点独立发布。新构建站点约 137 MB，最大文件 14.47 MB。首页默认白汐时约 1.93 MB，首次人类棋风加载约 60.7 MB，单独选择轻量档约 8.09 MB，后续语音、音乐另计。助手安装程序约 9.38 MB。首次完整配置需要再下载约 120 MB，其中 KataGo 约 6 MB，常规模型约 14.5 MB，Human SL 约 99 MB。已有文件不必重复下载。

1. 从干净构建的 site/ 取全部内容，保留 .nojekyll。升级时保留仍在使用的旧版指纹文件，避免已打开的网页找不到资源。勿发布项目工作区、helper/ 或配置目录。
2. 将 site/ 内静态文件推到 GitHub 的 gh-pages 分支根目录。主站需同时部署反馈和匿名统计函数，按下方步骤发布。两个入口都要核对首页和助手安装包的哈希。
3. 先用浏览器独立开局，再下载助手，检查模型补齐、授权、19 路应手、区域归属和刷新续局。另在目标用户网络测试 GitHub 站点与 Releases 的实际下载速度。
4. 发新版本时重新生成静态文件。只更新角色、皮肤或语音时无需重新安装同协议的助手。变更助手来源、协议或安装逻辑时要更新助手。

GitHub Pages 的站点上限为 1 GB，月流量软限制 100 GB。按每次冷启动含对局下载 70 MB 估算，约 1400 次/月，缓存、配乐和下载安装会改变这个数字。GitHub Pages 对商业用途有限制。参见 [Pages 限制](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) 和 [发布设置](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)。

当前站点符合 [Cloudflare Pages](https://developers.cloudflare.com/pages/platform/limits/) 单文件 25 MiB 的限制。若改域名，须在 engine/helper.py 更新 ORIGINS 与备用模型地址并重新打包。大模型继续使用上游 [GitHub Releases](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases) 或另设下载源。需要跨设备同步、账号、在线匹配或云端代算时再按功能引入后端。

### Cloudflare 发布目录

把仓库 cloudflare/ 内的 wrangler.toml 和 functions/ 放入独立发布目录，与 site/ 同级。将 cloudflare/_routes.json 复制到该目录的 site/ 里。进入发布目录执行 `wrangler pages deploy ./site --project-name stoneside --branch main`。只上传静态 ZIP 会漏掉后台接口。数据库已创建，日常发版无需重建。新建独立项目时在自己的 D1 库执行 cloudflare/schema.sql，并替换 wrangler.toml 内的数据库 ID。仅对 /api/feedback、/api/feedback-count 和 /api/usage 调用 Pages Functions，模型及其他资源由静态站点分发。

## 本机边界

- 网页预览为 http://127.0.0.1:18767/，助手为 http://127.0.0.1:18766/，配置与下载缓存放在 %LOCALAPPDATA%\StoneSideWeb。卸载保留缓存和配置。预览版助手也会查找相邻的 0.11 整合版。
- 线上只允许 https://stoneside.pages.dev 和 https://davidding16.github.io 两个来源读取 /api/status、调用 /api/go。配置、发现、下载安装、退出只在助手本机页操作。来源按协议、主机和端口判断，同一 GitHub Pages 用户域下的其他项目也共享该来源。正式运营可为游戏分配独立域名。
- 常规模型官方源失效时，助手依次尝试本机预览站、Cloudflare 主站、GitHub 备用站的 g170b10.dat。所有下载都按固定 SHA-256 校验后使用。Human SL 与 CPU 包依赖官方 GitHub 下载，受限网络可手动选文件。
- 网站首次访问本机可能需要[浏览器确认](https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access)。未授权时仍可直接用浏览器下棋。


## 直连与分发

在 Windows 上用较新版 curl 和 PowerShell 直连公开站点。指定与发布内容逐字节相同的 site 目录，从 Git 导出时使用 `git -c core.autocrlf=false archive` 避免改写换行符。请先确认物理网卡名称和目标路由。每轮传输约 60 MB，失败重试另计。脚本禁用 curl 配置和代理，按顺序测首页、三张首屏图、Worker 和全部推理文件，每个文件分别建立连接并校验内容，不包含浏览器渲染。低于 1 字节/秒持续 38 秒时重试，单次请求最长 600 秒。仅当所有文件校验通过时才将该组用时计为完整下载。

```powershell
$wifi = (Get-NetIPAddress -InterfaceAlias WLAN -AddressFamily IPv4 -AddressState Preferred | Select-Object -First 1).IPAddress
python -B tools/pages_speed.py out/web-0.2/site out/github-speed.json --lanes 5 --interface $wifi --url 'https://davidding16.github.io/StoneSide/?v=0.2.3'
python -B tools/pages_speed.py out/web-0.2/site out/cloudflare-speed.json --lanes 5 --interface $wifi --url 'https://stoneside.pages.dev/?v=0.2.3'
```

- 两个站点分别从同源加载音画和模型。主站与备用站各自保存缓存和棋谱。切换站点时请先导出 SGF。Cloudflare 只授权正式域名，临时部署和其他 pages.dev 子域不能访问助手。
- 如果已有备案域名，优先实测国内对象存储与境内 CDN。如果没有备案域名，可对比香港等境外节点。参见[腾讯云 CDN 加速区域](https://cloud.tencent.com/document/product/228/3149)。
