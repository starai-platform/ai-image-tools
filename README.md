# 电商主图 AI 重构工具

使用自有实拍或授权素材批量制作产品图，支持五种出图预设、背景风格、视觉识别、比例与格式设置，以及批次续跑和历史恢复。

## 目录结构

```
img2img-skill/
├── raw_images/              ← 原图放这里（支持多层子文件夹）
├── output_main_webp/        ← 生成结果（自动按原目录结构保存）
├── skipped_human/           ← 被隔离的真人模特图
├── templates/
│   └── index_pro.html       ← Flask Web UI 前端
├── app_flask_pro_english.py ← Flask Web 服务
├── batch_product_main_cli.py← 命令行批处理工具
├── image_presets.py         ← 命令行与兼容接口的出图要求
├── workshop.py              ← 首页统一批次、素材和生成服务
├── static/                  ← 页面样式、提示词与识别逻辑
├── workshop_data/           ← 批次历史、识别缓存和素材快照
├── .env.local.example       ← 配置模板（复制为 .env.local 填入密钥）
├── start_web.bat            ← 一键启动 Web 界面
└── start_cli.bat            ← 一键启动命令行处理
```

---

## 第一步：配置密钥

复制配置模板，填入你的 API 信息：

```
.env.local.example → .env.local
```

编辑 `.env.local`：

```
OPENAI_API_KEY=sk-你的密钥
IMG2IMG_BASE_URL=https://你的中转站域名/v1
```

---

## 第二步：安装依赖

```bash
pip install flask flask-cors pillow openai requests -q
```

---

## 第三步：使用

### 方式 A：Web 界面（推荐）

双击 `start_web.bat`。工具会选择可用的本地端口，并在浏览器中打开本次启动的页面。地址也会显示在工具窗口里。

**操作流程：**
1. 在配置页填入 API Key 和 Base URL
2. 在首页选择图片、选择文件夹上传，或输入目录后点击「扫描」。本地启动还可点击「浏览目录」选择路径。支持中文文件名和目录。
3. 在同一首页选择标准出图、品牌棚拍、原图精修、场景重绘或完全自定义。设置背景、品牌原文和补充要求，按需开启智能装饰，并逐张确认识别结果。展开输出设置选择输出目录、比例、分辨率和格式。
4. 点击「试跑首张」，在首页的素材卡片或「成品预览」放大对比原图与结果。核对包装印刷后继续批量。任务监控、成品预览和处理日志共用同一批次。
5. 结果写入所选输出目录下的批次文件夹，保留素材子目录。试跑后可继续批量、重试失败或停止提交。通过左侧「批次历史」恢复记录，下载单张或整批 ZIP。修改出图设置后运行会创建新批次。

重绘和移除文件元数据均无法替代素材授权。Google Ads 将电子烟列为禁止投放的产品示例，Google Merchant Center 也在危险产品政策中列出电子烟。[Google Ads 烟草政策](https://support.google.com/adspolicy/answer/16489929) · [Google Merchant Center 危险产品政策](https://support.google.com/merchants/answer/6150004)

### 方式 B：命令行

双击 `start_cli.bat`，或手动运行：

```bash
# 基础用法
python batch_product_main_cli.py --input ./raw_images

# 自定义输出目录
python batch_product_main_cli.py --input ./raw_images --output ./output_main_webp

# 增加并发（3-5 推荐）
python batch_product_main_cli.py --input ./raw_images --max-workers 5

# 仅预览，不处理
python batch_product_main_cli.py --input ./raw_images --dry-run

# 品牌棚拍，输入目录使用自有实拍或授权包装图
python batch_product_main_cli.py --input ./raw_images --preset packaging --brand-text "品牌 型号" --custom-requirements "低饱和暖灰背景，柔和侧光，产品与包装错位摆放"
```

---

## 核心功能

### 工作台功能

启动后直接在首页使用完整工作台。源素材、出图设置、任务监控、成品预览和批次历史共用同一批次与 API 设置。功能从 `D:\wwwroot\zyg-dyyai\dyyai-DYUBatch` 的图片工坊迁入，提示词、文件名主题识别和视觉识别解析逻辑沿用该项目 2026-12-01 的版本。

- 支持本机图片多选、文件夹上传、拖入图片和输入服务器目录。素材会生成内容指纹并保存快照，损坏图片显示导入提示。
- 五种预设包含标准出图、品牌棚拍、原图精修、场景重绘和完全自定义。八种背景包含石台、纯白、柔灰、暖调、深色、纯色、彩渐变和自然台面，点击缩略图可预览并确认。支持自选背景颜色、木纹或石材台面、桌面/家居/户外场景。
- 智能装饰将视觉识别和文件名主题合并，支持轻量、适中、丰富三档。可逐张修改产品描述和装饰元素并确认，也可清空装饰。启用真人跳过时共用同一轮视觉识别。不确定的识别结果需要人工确认。
- 支持跟随原图和十种固定比例，1K/2K/4K、WebP/PNG/JPG、质量设置及保留中文原文件名。同名输出自动加序号。最终尺寸会对齐至 16 的倍数，并限制在 3840 边长和约 829 万像素内。模型和 API 渠道须支持提交的尺寸。
- 支持单张试跑后继续批量、失败图片重试、单张重试和停止提交。停止时已提交的图片继续完成，剩余图片可继续处理。生成请求关闭 SDK 自动重试，避免响应不确定时重复提交。
- 支持状态筛选、原图/成品放大对比、单张下载和整批 ZIP 下载。批次、设置和素材快照保存在 `workshop_data/`，可从批次历史恢复。浏览器保留当前草稿。服务中断时未确认的图片显示失败说明，重试前请检查上游记录。

图片工坊复用本项目的 API Key、Base URL 和模型配置，通过 OpenAI 兼容的图片编辑与视觉识别接口工作。批次记录不保存 API Key。输出写入首页设置的输出目录，按批次及原子目录保存。真人图片复制到设置的隔离目录。原项目 Electron 的本地输出目录操作在网页中通过单张下载和 ZIP 下载提供。

**图片分类处理**

工具会自动识别图片类型并分别处理：
- `single_product`：单品图（带水果/冰块装饰）→ 删除装饰，重建产品
- `poster_spec`：规格海报 → 删除文字信息，只保留产品
- `human_model`：真人模特图 → 隔离到 `skipped_human/`，不处理
- `universal`：混合类型 → 通用处理

**口味感知重构**

从文件名自动识别口味，生成对应视觉风格的图片：

| 文件名包含 | 识别口味 | 视觉效果 |
|-----------|---------|---------|
| strawberry / strawberry-ice | Strawberry Ice | 粉红色调 + 冰晶效果 |
| blueberry / mint / blueberry-mint | Blueberry Mint | 蓝绿色调 + 薄荷清爽 |
| grape / grape-ice | Grape Ice | 深紫色调 + 冷艳光泽 |
| watermelon | Watermelon | 红绿色调 + 多汁夏日感 |
| lemon | Lemon | 金黄色调 + 阳光感 |
| mango | Mango | 橙金色调 + 热带感 |
| mint / menthol | Mint | 青绿色调 + 提神感 |

未识别到口味时使用通用提示词处理。

**输出规格**

- 格式：WebP（彻底清除 EXIF/IPTC 元数据）
- 尺寸：1024×1024（1:1 正方形，电商主图标准）
- 质量：85（文件小、画质佳）
- 文件名：纯英文，无中文字符

**目录结构保留**

```
raw_images/IGET/BAR-PRO/strawberry-ice-01.png
        ↓
output_main_webp/IGET/BAR-PRO/strawberry-ice-01.webp
```

---

## 成本参考

按本次使用的 API 渠道估算，重绘约 **￥0.04 / 张**。以下为重绘费用，分类费用按所用模型另计。

| 图片数量 | 预估重绘费用 |
|---------|-------------|
| 50 张 | 约 ￥2 |
| 100 张 | 约 ￥4 |
| 500 张 | 约 ￥20 |

实测开启 **10 并发** 后，批量重绘速度比预期快。整批耗时以实际运行结果为准，会随 API 响应速度和限流情况变化。

---

## 常见问题

**Q: 处理中途中断怎么办？**
重新运行即可，已生成的文件会自动跳过（断点续传）。

**Q: 某张图被风控拦截怎么办？**
日志中会标记 `BLOCKED`，该图跳过不影响其他图片。

**Q: 如何提高处理速度？**
可通过 `--max-workers` 提高并发数。遇到 API 限流时，适当调低并发数。

**Q: 真人模特图是否可以处理？**
默认隔离到 `skipped_human/`。如需处理，在命令行加 `--no-skip-human`，但成功率较低。
