# 闪封面 CoverFast

内容创作者封面生成器。在首页输入选题或上传参考图，即可生成小红书、短视频、公众号头图与视频缩略图封面，并配上可发布标题。

免费开始，无需登录。标题、徽章和平台尺寸仍由本地模板排版。可选的 fal.ai Qwen-Image 只生成无文字背景；未配置 `FAL_KEY`、超时、失败或供应商额度不足时自动回退到本地模板。会员与支付走模拟收银台，作品保存在浏览器 `localStorage`。

## 本地运行

```bash
npm install
npm run dev
```

默认开发端口为 **43127**。浏览器打开 [http://127.0.0.1:43127](http://127.0.0.1:43127)。

页头地球图标可切换 31 种语言；首次访问按 IP 国家选择默认语言（失败则简体中文）。阿拉伯语、希伯来语、乌尔都语、波斯语为 RTL。语言选择保存在 cookie 与 localStorage。

```bash
npm run build
npm start
```

## 站点

| 路径 | 说明 |
| --- | --- |
| `/` | 首页：Hero 生成卡、四平台卖点、灵感、FAQ、方案 |
| `/generate` | 完整工作台：改字、换风格、导出 PNG |
| `/explore` | 灵感广场，「用同款」 |
| `/assets` | 本地作品库 |
| `/pricing` | 免费 / 创作者 / 专业，年付 -30% |
| `/about` | 产品说明 |
| `/changelog` | 更新日志 |
| `/login` | 本地模拟登录 / 注册 |
| `/checkout` | 模拟支付，确认即写入会员与积分 |

## 积分

- 标准生成 10
- 高清生成 20
- 四平台批量 30

免费方案每月 80 积分、每日 3 次下载、导出带「闪封面」水印。创作者与专业会员去水印，并可批量导出。

## 背景生成

浏览器只请求 `POST /api/generations`，再轮询 `GET /api/generations/:id`。服务端 adapter 调用 fal.ai `fal-ai/qwen-image`，模型输出不含标题。现有 `CoverCanvas` / `renderCover` 继续叠加标题、副标题、徽章、安全区、品牌色和平台尺寸。同一张背景会在四平台导出时裁切复用，不会按平台各生成一次。

在 Vercel 项目 `coverfast` 配置环境变量 **`FAL_KEY`**（fal.ai API key）。不要把 key 写进仓库。没有该变量时，生成接口返回本地模板回退，页面仍可完成封面。

内容安全会拒绝明显不适合公开封面的主题。免费方案每小时最多 6 次模型请求，创作者 24 次，专业 48 次；超出后回退模板。积分仍按标准 10 / 高清 20 / 批量 30 从现有额度扣除，安全拒绝会退回积分。

## 技术

Next.js App Router、TypeScript、Tailwind CSS、shadcn/ui、next-intl。封面导出使用 Canvas。`LocalTemplateProvider` 负责文案与回退，`fal-ai/qwen-image` 只存在于服务端。`PaymentPort` 仍是模拟支付。
