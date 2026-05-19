# SSE Server

基于 Node.js + Express 的 Server-Sent Events 服务，支持动态频道、REST API 推送、文件上传和内置 Web 聊天室。

## 功能特性

- 动态频道管理：任意频道名，订阅时自动创建
- SSE 实时推送：支持 `connected`、`message`、`ping` 事件
- REST API 发布：通过 `/api/publish` 向指定频道推送消息
- 内置聊天室：支持房间名、昵称、密码、本地草稿和消息数量配置
- 消息去重：消息带唯一 ID，重连时不会重复显示最新消息
- 可选加密：有密码时消息内容在浏览器端 AES-GCM 加密
- 文件/图片发送：文件先上传到服务端，消息只广播文件 URL
- 图片预览：图片消息可直接预览，点击查看大图
- 访问日志：默认写入 `logs/access-YYYY-MM-DD.log`

## 快速开始

```bash
npm install
npm start
```

`package.json` 中的启动脚本默认监听：

```text
http://localhost:8000
```

访问根路径即可打开聊天室：

```text
http://localhost:8000/
```

## 聊天室

静态文件位于 `www/`：

- `www/index.html`
- `www/chat.css`
- `www/chat.js`

聊天室能力：

- 聊天室名、密码、昵称、最多消息数保存到 `localStorage`
- 消息输入草稿保存到 `localStorage`
- 连接成功后自动隐藏连接设置，断开或连接失败时自动显示
- 顶部上传按钮适配移动端文件选择
- 桌面端支持拖拽文件到聊天区域发送
- 剪切板按钮可发送剪切板图片/文件或文字
- 图片可点击打开大图预览
- 普通文件只显示文件卡片和下载按钮

注意：密码会加密聊天消息内容和附件元信息，但上传到 `/uploads` 的文件本体当前不是端到端加密。

## API 文档

### SSE 订阅

```http
GET /sse/:channel
```

示例：

```bash
curl -N http://localhost:8000/sse/news
```

事件：

| 事件名 | 说明 |
| --- | --- |
| connected | 连接成功，包含频道名和连接 ID |
| message | 通过 `/api/publish` 广播的业务消息 |
| ping | 心跳事件，每 30 秒发送一次 |

### 发布消息

```http
POST /api/publish
Content-Type: application/json
```

请求体：

```json
{
  "channel": "news",
  "event": "message",
  "data": {
    "id": "message-id",
    "sender": "Alice",
    "createdAt": 1779180000000,
    "encrypted": false,
    "plainText": "Hello"
  }
}
```

响应：

```json
{
  "success": true,
  "recipients": 2
}
```

如果频道不存在或没有订阅者，会返回：

```json
{
  "error": "Channel not found or has no subscribers"
}
```

### 上传文件

```http
POST /api/upload
Content-Type: <file mime>
X-File-Name: <url-encoded filename>
```

请求体为文件原始二进制。

示例：

```bash
curl -X POST http://localhost:8000/api/upload \
  -H "Content-Type: image/png" \
  -H "X-File-Name: demo.png" \
  --data-binary @demo.png
```

响应：

```json
{
  "name": "demo.png",
  "type": "image/png",
  "size": 1024,
  "url": "/uploads/1779180000000-uuid-demo.png"
}
```

上传文件保存在 `uploads/`，并通过 `/uploads/*` 对外提供访问。

### 创建频道

```http
POST /api/channels
Content-Type: application/json
```

```json
{
  "name": "news"
}
```

### 删除频道

```http
DELETE /api/channels/:name
```

### 列出频道

```http
GET /api/channels
```

### 获取统计

```http
GET /api/stats
```

## 环境变量

| 环境变量 | 默认值 | 说明 |
| --- | --- | --- |
| PORT | 3000 | 服务端口，`npm start` 脚本里设置为 8000 |
| ALLOWED_ORIGINS | `*` | CORS 允许来源，多个用逗号分隔 |
| BODY_LIMIT | `25mb` | JSON/urlencoded 请求体限制 |
| UPLOAD_DIR | `uploads/` | 上传文件保存目录 |
| UPLOAD_LIMIT | `25mb` | 单个上传请求大小限制 |
| LOG_DIR | `logs/` | 日志目录 |
| ACCESS_LOG_FILE | `access.log` | 访问日志文件名基准 |
| LOG_LEVEL | `info` | 日志级别 |
| SSE_MESSAGE_LOGGING | `false` | 是否记录每条发布消息 |

## 部署示例

### PM2

```bash
pm2 start npm --name sse-server -- start
pm2 save
```

### Caddy 反代

```caddyfile
sse.0x88.name {
    reverse_proxy 127.0.0.1:8000
}
```

## 测试

```bash
npm test
```
