#!/usr/bin/env bash
#
# DiUrdfViewer 一键部署脚本
# 支持 Ubuntu x64 与 aarch64（Jetson Thor）
#
# 功能：检查环境 → 安装依赖 → 配置 AI（DeepSeek）→ 生产构建 → 启动静态站点 + 同源 AI 代理
#
# 用法：
#   ./deploy.sh                              # 交互式输入 AI key，默认端口 8080
#   ./deploy.sh --api-key sk-xxx             # 命令行指定 key
#   API_KEY=sk-xxx ./deploy.sh               # 环境变量指定 key
#   ./deploy.sh --port 80 --host 0.0.0.0     # 自定义端口 / 监听地址
#   ./deploy.sh --skip-build                 # 已构建过（dist/ 存在），直接启动
#
set -euo pipefail

# ===================== 默认配置 =====================
PORT="${PORT:-8080}"
HOST="${HOST:-0.0.0.0}"
MODEL="${MODEL:-deepseek-v4-flash}"
API_KEY="${API_KEY:-}"
SKIP_BUILD="${SKIP_BUILD:-0}"
AI_UPSTREAM="https://api.deepseek.com"

usage() {
  cat <<'USAGE'
DiUrdfViewer 一键部署脚本

用法:
  ./deploy.sh [选项]

选项:
  --port PORT       生产服务监听端口（默认 8080，可用 PORT 环境变量覆盖）
  --host HOST       监听地址（默认 0.0.0.0，可用 HOST 环境变量覆盖）
  --api-key KEY     DeepSeek API key（默认交互输入，可用 API_KEY 环境变量覆盖）
  --model MODEL     模型名（默认 deepseek-v4-flash）
  --skip-build      跳过构建，直接启动已存在的 dist/
  -h, --help        显示本帮助

示例:
  ./deploy.sh --api-key sk-xxx --port 8080
  PORT=3000 API_KEY=sk-xxx ./deploy.sh --skip-build
USAGE
}

while [ $# -gt 0 ]; do
  case "$1" in
    --port)       PORT="$2"; shift 2 ;;
    --host)       HOST="$2"; shift 2 ;;
    --api-key)    API_KEY="$2"; shift 2 ;;
    --model)      MODEL="$2"; shift 2 ;;
    --skip-build) SKIP_BUILD=1; shift ;;
    -h|--help)    usage; exit 0 ;;
    *) echo "未知参数: $1" >&2; usage; exit 1 ;;
  esac
done

echo "==> DiUrdfViewer 一键部署开始"

# ===================== 1. 检查 Node / npm =====================
if ! command -v node >/dev/null 2>&1; then
  echo "!! 未检测到 Node.js（要求 >= 22.x）。请先安装：" >&2
  echo "   Ubuntu x64 / aarch64 推荐 NodeSource 或 nvm：" >&2
  echo "     curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -" >&2
  echo "     sudo apt-get install -y nodejs" >&2
  echo "   或： curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash" >&2
  exit 1
fi
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
if [ "$NODE_MAJOR" -lt 22 ]; then
  echo "!! Node 版本过低：$(node -v)（要求 >= 22.x）" >&2
  exit 1
fi
echo "   Node $(node -v) / npm $(npm -v) 就绪"

# ===================== 2. 安装依赖 =====================
if [ ! -d node_modules ] || [ ! -d node_modules/vite ]; then
  echo "==> 安装依赖（跳过浏览器回归用的 Chromium 下载）..."
  PUPPETEER_SKIP_DOWNLOAD=true PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install
else
  echo "==> node_modules 已存在，跳过安装（如需重装：rm -rf node_modules 后重跑）"
fi

# ===================== 3. 配置 AI（DeepSeek，BYOK） =====================
if [ -z "$API_KEY" ]; then
  printf "==> 请输入 DeepSeek API key（直接回车则跳过，AI 功能不可用）: "
  read -rs API_KEY || true
  echo ""
fi

if [ -n "$API_KEY" ]; then
  # 生产：base_url 用相对路径 /ai-proxy，由部署服务器同源代理到 DeepSeek。
  # 相对路径在运行时解析为页面同源，规避 OpenAI SDK 的 x-stainless CORS 拦截。
  cat > .env.local <<EOF
VITE_OPENAI_API_KEY=$API_KEY
VITE_OPENAI_BASE_URL=/ai-proxy
VITE_OPENAI_MODEL=$MODEL
EOF
  chmod 600 .env.local
  echo "   已写入 .env.local（密钥已被 .gitignore 忽略，不进 git）"
else
  echo "!! 未提供 API key，AI 助手功能将不可用（其余功能正常）"
fi

# ===================== 4. 生产构建 =====================
if [ "$SKIP_BUILD" = "1" ] && [ -d dist ]; then
  echo "==> --skip-build：跳过构建，复用现有 dist/"
else
  echo "==> 生产构建（generate:check + vite build + SEO prerender）..."
  npm run build
fi

if [ ! -f dist/index.html ]; then
  echo "!! 构建产物缺失 dist/index.html，构建可能失败" >&2
  exit 1
fi

# ===================== 5. 启动静态站点 + AI 代理 =====================
echo "==> 启动生产服务：http://${HOST}:${PORT}/  （Ctrl+C 停止）"
echo "   AI 代理：/ai-proxy -> ${AI_UPSTREAM}"

DIURDF_PORT="$PORT" DIURDF_HOST="$HOST" DIURDF_UPSTREAM="$AI_UPSTREAM" DIURDF_DIST="$(pwd)/dist" node - <<'NODE'
'use strict';
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const PORT = parseInt(process.env.DIURDF_PORT || '8080', 10);
const HOST = process.env.DIURDF_HOST || '0.0.0.0';
const DIST = process.env.DIURDF_DIST || path.resolve('dist');
const UPSTREAM = process.env.DIURDF_UPSTREAM || 'https://api.deepseek.com';
const PROXY_PREFIX = '/ai-proxy';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.wasm': 'application/wasm',
  '.hdr': 'application/octet-stream',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.usd': 'application/octet-stream',
  '.usda': 'text/plain',
  '.usdc': 'application/octet-stream',
  '.urdf': 'application/xml',
  '.xml': 'application/xml',
};

// 隔离头：与 public/_headers 一致，保证 SharedArrayBuffer（WASM/USD）可用
function applyIsolationHeaders(res, pathname) {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (pathname === '/index.html' || pathname === '/') {
    res.setHeader('Cache-Control', 'no-cache');
  } else if (/^\/(assets|fonts|logos|usd\/bindings)\//.test(pathname)) {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  }
}

// 同源代理：/ai-proxy/* -> https://api.deepseek.com/*（服务端转发，无 CORS）
function proxyAi(req, res) {
  const target = UPSTREAM.replace(/\/+$/, '') + req.url.slice(PROXY_PREFIX.length) || '/';
  const parsed = new URL(target);
  const headers = { ...req.headers };
  delete headers.host;
  delete headers['content-length'];
  const upstream = https.request(
    { hostname: parsed.hostname, port: parsed.port || 443, path: parsed.pathname + parsed.search, method: req.method, headers },
    (upRes) => {
      res.writeHead(upRes.statusCode || 502, upRes.headers);
      upRes.pipe(res);
    },
  );
  upstream.on('error', (err) => {
    res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: { message: 'AI upstream error: ' + err.message } }));
  });
  req.pipe(upstream);
}

function serveStatic(req, res, pathname) {
  let filePath = path.join(DIST, path.normalize(pathname));
  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  }
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    filePath = path.join(DIST, 'index.html'); // SPA 回退
  }
  const ext = path.extname(filePath).toLowerCase();
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Internal Server Error');
      return;
    }
    applyIsolationHeaders(res, pathname);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  let pathname;
  try {
    pathname = new URL(req.url, 'http://localhost').pathname;
  } catch {
    res.writeHead(400);
    res.end('Bad Request');
    return;
  }
  if (pathname === PROXY_PREFIX || pathname.startsWith(PROXY_PREFIX + '/')) {
    proxyAi(req, res);
    return;
  }
  serveStatic(req, res, pathname);
});

server.listen(PORT, HOST, () => {
  console.log('');
  console.log('  ✓ DiUrdfViewer 已启动: http://' + HOST + ':' + PORT + '/');
  console.log('  ✓ AI 代理: ' + PROXY_PREFIX + ' -> ' + UPSTREAM);
  console.log('');
});
NODE
