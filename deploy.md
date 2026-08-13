# DiUrdfViewer 部署指南

> 适用平台：Ubuntu x64 / aarch64（Jetson Thor，tegra 内核）
> 支持模式：一键生产部署（推荐） + 开发模式（dev server + HMR）
> 最后更新：2026-08-13

## 平台支持结论（TL;DR）

| 平台 | 支持 | 说明 |
| --- | --- | --- |
| Ubuntu x64 | ✅ 完全支持 | 纯 JS / WASM 项目，无原生编译；esbuild 等有官方 linux-x64 二进制，**比 ARM64 更省心** |
| Ubuntu aarch64 / Jetson | ✅ 支持 | WASM 资产已预编译在 `public/`，架构无关；核心依赖纯 JS / WASM，无 node-gyp 编译 |

**一句话：可以一键部署到 Ubuntu x64。** 本项目没有任何需要按架构编译的原生依赖，`npm install` + `npm run build` + 一个静态服务器即可跑起来。

---

## 方式一：一键生产部署（推荐）

```bash
cd /path/to/diurdfviewer
./deploy.sh
```

脚本自动完成：检查 Node → 安装依赖 → 配置 AI → 生产构建 → 启动静态站点 + 同源 AI 代理。

### 参数

```bash
./deploy.sh --api-key sk-xxx --port 8080   # 指定 key + 端口
PORT=3000 API_KEY=sk-xxx ./deploy.sh       # 环境变量方式
./deploy.sh --skip-build                   # 已构建过，直接启动
```

| 参数 | 默认 | 说明 |
| --- | --- | --- |
| `--port` | `8080` | 监听端口（`PORT` 环境变量同义） |
| `--host` | `0.0.0.0` | 监听地址（局域网访问用 `0.0.0.0`） |
| `--api-key` | 交互输入 | DeepSeek API key（`API_KEY` 环境变量同义） |
| `--model` | `deepseek-v4-flash` | 模型名 |
| `--skip-build` | 关 | 跳过构建，复用 `dist/` |

### 访问

构建完成后访问 `http://<主机IP>:8080/`。局域网内其它设备用 `--host 0.0.0.0`。

### 为什么内置 AI 代理

DeepSeek 的 CORS 白名单只放行 `authorization,content-type`，但 OpenAI SDK 会自动附加 `x-stainless-*` 请求头——浏览器直连会被预检拦截（报 `x-stainless-timeout is not allowed`）。`deploy.sh` 内置了一个**同源代理**（`/ai-proxy` → `https://api.deepseek.com`），服务端转发无 CORS 限制。

> ⚠️ **BYOK 安全提示**：BYOK 模式下 key 会在构建时内联进前端 bundle，任何能访问页面的人都能提取到 key。**仅用于个人 / 可信内网自托管**。面向公网或多用户部署请改用托管模式（见下文「托管模式」）。

---

## 方式二：开发模式（本地调试）

```bash
cd /path/to/diurdfviewer
PUPPETEER_SKIP_DOWNLOAD=true PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install
npm run dev
```

默认监听 `127.0.0.1:3000`，浏览器打开 `http://127.0.0.1:3000/`。

- 仅本机 IPv4 回环，无局域网暴露；避免 `localhost` 在 Node 18+ 解析为 IPv6 导致连不上的问题
- 需要局域网访问：`URDF_STUDIO_DEV_HOST=0.0.0.0 npm run dev`

## 前置条件

| 依赖 | 要求 | 检查命令 |
| --- | --- | --- |
| Node.js | ≥ 22.x | `node -v` |
| npm | ≥ 10.x | `npm -v` |
| 磁盘 | ≥ 5GB（node_modules + 构建产物） | `df -h` |
| 内存 | ≥ 4GB（构建阶段） | `free -h` |
| 浏览器 | Chrome / Chromium / Firefox（WebGL2） | — |

> WASM 资产（collada / obj parser、USD Hydra）已预编译在 `public/`，架构无关，x64 / ARM64 均无需编译。

## 配置 AI（DeepSeek，BYOK）

AI 配置在 `.env.local`（已被 `.gitignore` 忽略，密钥不进 git）：

```bash
cat > .env.local <<'EOF'
VITE_OPENAI_API_KEY=sk-your-deepseek-key
VITE_OPENAI_BASE_URL=/ai-proxy
VITE_OPENAI_MODEL=deepseek-v4-flash
EOF
chmod 600 .env.local
```

- **`VITE_OPENAI_BASE_URL=/ai-proxy` 是相对路径**：运行时由 `resolveApiBaseUrl()` 解析为页面同源，dev（Vite 代理）和 prod（deploy.sh 代理）都能工作，无需写死端口。
- 换 provider：改 `VITE_OPENAI_BASE_URL` / `VITE_OPENAI_MODEL`，并同步 `deploy.sh` 里代理的 `AI_UPSTREAM`。

### 验证 API 连通性

```bash
curl -s -H "Authorization: Bearer sk-xxx" -H "Content-Type: application/json" \
  -d '{"model":"deepseek-v4-flash","messages":[{"role":"user","content":"OK"}],"max_tokens":20}' \
  https://api.deepseek.com/chat/completions
```

预期 HTTP 200，JSON 含 `choices[0].message.content`。

> 注：`deepseek-v4-flash` 是推理模型，响应里会带 `reasoning_content`（思考过程），最终答案在 `content` 字段。

### 托管模式（生产多用户推荐）

设置 `VITE_AI_BACKEND_URL` 即切换托管模式：后端持有密钥、浏览器不接触 key。适合公网 / 多用户部署。详见 `docs/ai-features.md`。

---

## Ubuntu x64 一键部署可行性评估

**结论：完全可行，且比 ARM64/Jetson 更简单。**

| 维度 | x64 情况 |
| --- | --- |
| 原生编译 | 无。核心依赖纯 JS / WASM，无 node-gyp / C++ 编译步骤 |
| 二进制兼容 | esbuild、rollup 原生二进制均有官方 linux-x64 产物，`npm install` 自动解析 |
| WASM 资产 | 架构无关，预编译在 `public/`，x64 直接复用 |
| 浏览器回归工具 | Playwright / Puppeteer 的 linux-x64 浏览器下载比 ARM64 更快更稳（dev 模式可用 `*_SKIP_BROWSER_DOWNLOAD` 跳过） |
| GPU / WebGL2 | 服务端无需 GPU；3D 渲染在**客户端浏览器**，只要有 WebGL2 的浏览器即可（无 GPU 时浏览器可用 SwiftShader 软件渲染兜底） |
| 资源 | 构建峰值内存 ~4GB+，x64 桌面/服务器通常充裕 |

**唯一注意点**：`deploy.sh` 生产构建里 `npm run build` 会先跑 `generate:check`（校验 AI prompt 模板）+ `vite build` + `seo:prerender`（预渲染 zh 页面），首次构建约需数分钟，属正常。

---

## 验证

### 基础验证

| 验证项 | 通过条件 |
| --- | --- |
| 服务启动 | 日志输出 `✓ DiUrdfViewer 已启动: http://...` |
| HTTP 响应 | `curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:8080/` 返回 `200` |
| 隔离头 | 响应含 `Cross-Origin-Embedder-Policy: require-corp`（保证 WASM/USD 的 SharedArrayBuffer 可用） |
| UI 加载 | 顶栏 / 素材库 / 3D 视口 / 结构树 / 属性面板完整渲染 |
| 3D 渲染 | 视口可见网格地板与默认机器人，无 WebGL 报错 |

### AI 验证

打开 AI 面板发一条消息，能收到模型回复；或：

```bash
curl -s -X POST http://127.0.0.1:8080/ai-proxy/chat/completions \
  -H "Authorization: Bearer sk-xxx" -H "Content-Type: application/json" \
  -d '{"model":"deepseek-v4-flash","messages":[{"role":"user","content":"OK"}],"max_tokens":20}'
```

预期 HTTP 200 且 `server: openresty`（DeepSeek 回源）。

### WebGL 故障排查

3D 视口空白或 WebGL 报错时：

1. 浏览器开 `chrome://gpu`（Firefox `about:support`）确认 WebGL2 启用
2. Jetson 核显：确认 `nvidia-smi` / `tegrastats` 可见 GPU，浏览器用 GPU 加速
3. 软件渲染兜底：Chrome 加 `--use-gl=angle --use-angle=swiftshader`（慢，但能验证功能）

---

## 停止与清理

### 停止服务

- `deploy.sh` 前台运行：`Ctrl+C`
- 后台运行：`pkill -f deploy.sh`，或 `ss -ltnp | grep :8080` 找到 pid 后 `kill <pid>`

### 清理（释放空间）

```bash
rm -rf node_modules          # 重新安装约 40s
rm -rf node_modules/.vite    # Vite 缓存
npx playwright uninstall --all; rm -rf ~/.cache/ms-playwright  # 如安装过浏览器
```

---

## 常见问题

### Q: 访问 127.0.0.1:8080 连不上
服务没启动或端口被占。查 `ss -ltnp | grep :8080`。

### Q: AI 助手报 401 / 404
- 401：key 不对，检查 `.env.local` 的 `VITE_OPENAI_API_KEY`
- 404：模型名不对，确认 DeepSeek 控制台可用模型

### Q: AI 助手报 `x-stainless-timeout is not allowed`
浏览器直连被 CORS 拦了。改用 `/ai-proxy` 同源代理（`deploy.sh` 已内置，dev 模式走 Vite 代理）。

### Q: npm install 很慢
国内可临时切镜像：`npm config set registry https://registry.npmmirror.com`（装完切回官方源）。

### Q: patch-package 失败
`postinstall` 自动应用 `patches/monaco-editor+0.55.1.patch`。确认 `patches/` 目录存在、版本匹配 `0.55.1`。

---

## 相关文档

- `docs/ai-features.md` — AI 助手两种模式（BYOK / 托管）
- `docs/viewer.md` — 3D viewer / USD runtime
- `docs/file-io.md` — 导入导出格式与工作流
- `docs/architecture.md` — 架构边界与依赖方向
