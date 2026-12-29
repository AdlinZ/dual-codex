<p align="center"><img src="app/dual.svg" width="80" alt="Dual Codex"></p>
<h1 align="center">Dual Codex</h1>
<p align="center">多个 Codex 账号，一个启动窗口。查看今日用量和七天趋势，随时导出一张海报。</p>
<p align="center"><strong>v0.3.0</strong> · Windows x64 · MIT · <a href="https://adlinz.github.io/dual-codex/">产品主页</a> · <a href="docs/releases/v0.3.0.md">版本说明</a> · <a href="https://github.com/AdlinZ/dual-codex/releases/latest">下载正式版</a></p>

<p align="center">
  <img src="site/home.png" width="315" alt="首页显示今日用量、两个账号和近七天趋势">
  &nbsp;
  <img src="site/export.png" width="315" alt="按账号和时间预览海报">
</p>
<p align="center"><sub>截图来自应用实机运行，使用模拟会话。账号数量不限于两个。</sub></p>

## 开始使用

先安装 Windows 版 Codex 桌面客户端。Dual Codex 是独立的第三方启动器，与 OpenAI 无隶属关系。

1. 下载 [Windows x64 便携包](https://github.com/AdlinZ/dual-codex/releases/download/v0.3.0/DualCodex-v0.3.0-windows-x64.zip)。[正式发布页](https://github.com/AdlinZ/dual-codex/releases/tag/v0.3.0) 提供 SHA-256 校验文件。
2. 解压 `DualCodex-v0.3.0-windows-x64.zip`。保留同目录下的 DLL 和 resources 文件夹。
3. 运行 `DualCodex.exe`，点击账号右侧的 **打开**。首次使用新账号时，在 Codex 窗口内完成登录。

**从 Dual Codex Day 升级**　新版沿用旧账号目录，建议先备份并关闭旧启动器。新版重新编号为 v0.3.0，按版本号排序低于旧版 v0.24.0。旧版的安装程序、CLI、VS Code、托盘和 Docker 等说明见 [v0.24.0 归档](https://github.com/AdlinZ/dual-codex/tree/v0.24.0)。请选择对应版本，避免覆盖旧安装目录。

## 添加账号

点右上角的文件图标，选择 **打开配置文件**。首次打开已有的默认账号会自动显示。把新名称加入文件中已有的 `clients` 数组，保存后列表自动更新。

```toml
clients = ["工作", "个人"]
```

- 新名称会创建独立的 Codex 主目录和桌面数据目录。名称长度为 1 到 40 个字符，不能重复。
- 列出的账号按顺序置顶。移除名称只取消置顶，已有账号和数据仍保留。改成另一个新名称会新增账号。
- 要交给 AI 处理，可点 **复制给 AI 的配置说明**，粘贴到能操作本机文件的助手，再说“新增一个叫工作室的客户端，保留现在的账号”。说明含本地路径，发送前请检查。
- **打开客户端设置** 可分别编辑每个客户端的 `config.toml`。不要把密码、登录文件或 API 密钥粘贴给 AI。

## 使用统计与海报

首页先显示缓存，在后台读取本地会话。右上角刷新按钮可手动更新。悬停或点击趋势柱可看单日用量。共用同一目录的账号在首页合计一次。

点击图片按钮，选择用量海报、周报或月报。可按账号、模型、项目筛选，查看历史周期，点击预览放大，最后保存为 **1200 × 1600 PNG**。[查看模拟海报](site/poster.png)

默认隐藏账号、项目名和任务编号。日期、模型和统计量仍可见。费用按内置 API 单价估算，只计算已匹配的模型，不能据此判断订阅余额或实际账单。

## 数据放在哪里

| 内容 | Windows 默认位置 |
| --- | --- |
| 客户端清单 | `%LOCALAPPDATA%\dual-codex-day\profiles\dual-codex.toml` |
| 账号注册表及独立目录 | `%LOCALAPPDATA%\dual-codex-day\profiles\` |
| 默认会话 | `%USERPROFILE%\.codex\sessions` 和 `archived_sessions` |
| 本地统计索引与界面缓存 | `%APPDATA%\Dual Codex Day Lite\` |

统计使用本地 SQLite。首次生成历史海报可能需要等待索引完成。索引可能包含项目名和路径，请勿上传账号目录、会话日志或缓存。启动器不代办登录，不会自动发送海报或 AI 配置说明。

## 本地开发

在 Windows x64 上使用 Node.js 24 和 npm。首次启动或构建会获取锁定版本的 Electron 运行时。

```powershell
npm ci
npm start
npm test
npm run test:desktop
npm run dist:win
```

- `npm test` 验证会话索引、用量、账号配置和价格计算。
- `npm run test:desktop` 使用单独的临时目录生成模拟日志，检查界面和文件导出。截图写入 `dist/preview/`。
- `npm run dist:win` 生成 `dist/DualCodex/`、便携 ZIP 和 SHA-256 校验文件。当前 Windows 构建未签名。

[更新日志](CHANGELOG.md) · [MIT 许可](LICENSE)
