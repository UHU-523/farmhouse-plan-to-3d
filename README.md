# 农房平面图转 3D

**把农房方案图集 PDF 自动重建为可旋转、可切换风貌、可逐房量测的整院 3D。**

[![License: MIT](https://img.shields.io/badge/license-MIT-17584a.svg)](LICENSE)
[![Python](https://img.shields.io/badge/python-3.10%2B-2b7c66.svg)](requirements.txt)
[![WebGL](https://img.shields.io/badge/Three.js-r170-2b7c66.svg)](web/assets/vendor/three.module.js)

本仓库从**农房设计工作台 V19** 中把「平面图转 3D」功能单独拆出：保留 PDF 解析、实测模型重建、WebGL 三维场景、房间量测和图纸核对，移除了方案生成、审图、方案展板等页面，以及不属于本功能的 Blender 渲染入口。独立部署，配置、示例、测试和文档都在仓库内。

> 只看效果图？照片级 Blender Cycles 渲染在配套仓库：[farmhouse-plan-to-render](https://github.com/UHU-523/farmhouse-plan-to-render)。
>
> 在线介绍与下载页：[uhu-523.github.io/farmhouse-plan-to-3d](https://uhu-523.github.io/farmhouse-plan-to-3d/)。

![农房平面图转 3D 工作台](docs/screenshots/workspace.png)

## 功能

- **PDF → 3D 整院重建**：读取图集内嵌模型，重建院落、院墙、各层墙体、门窗、楼梯、屋顶与庭院景观。
- **图纸页绑定校验**：校验 PDF 页面与内嵌模型是否一致，避免用到过期/混版图纸。
- **8 种建筑风貌**：新中式、江南、浙东、现代、闽南、徽派、苏式园林、欧式；带完整风貌参数的图集可实时重算屋面、门廊与檐口。
- **院墙控制**：白墙/围栏两种形式，0.6–2.6 m 高度调节。
- **查看看法**：爆炸图、半透明不透明度、逐层/整院查看、家具开关、PDF 页底图、用地红线叠加。
- **尺寸与房间**：总尺寸、逐层详细尺寸、门窗/楼梯标注；带房间清单的图集可逐房显示净尺寸与面积。
- **图纸核对**：图纸值与 3D 模型量测值逐项比对，支持只看差异、构件定位。
- **光影与氛围**：太阳高度/方位、曝光、Bloom、室内暖光、SSAO 精美渲染。
- **导出**：当前机位高清 PNG（含房间标注开关状态）。
- **完全离线**：本地解析、本地 Three.js 渲染，不需要 API Key、不需要 Blender、不上传云端。

![房间尺寸与面积模式（示例图纸，1 层）](docs/screenshots/room-measure.png)

## 快速开始

### 环境要求

| 项 | 要求 |
| --- | --- |
| 操作系统 | Windows 10/11（主要支持），macOS/Linux 可用 Python 方式运行 |
| Python | 64 位 3.10+，推荐 3.12（已在 3.12.7 测试） |
| 浏览器 | 支持 WebGL2 与 ES Modules 的 Edge / Chrome / Firefox |
| 其他 | 无需 Blender、GPU 或云端 API Key |

### 一键启动（Windows）

1. 安装 Python 3.12（勾选 **Add python.exe to PATH**）。
2. 双击 `start.cmd`。
3. 首次运行会在仓库内创建 `.venv` 并安装依赖；完成后自动打开浏览器。

### 一键启动（macOS / Linux）

```bash
chmod +x start.sh
./start.sh
```

### 手动启动

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe app.py --open
```

```bash
# macOS / Linux
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python app.py --open
```

默认打开 `http://127.0.0.1:8770/`；端口被占用时会自动尝试后 10 个端口，以终端打印的地址为准。

### 检查环境

```powershell
.\.venv\Scripts\python.exe app.py --check
```

### 先看示例

页面左侧点击**「载入示例图纸」**，或打开：

```text
http://127.0.0.1:8770/?sample=1
```

示例来自 `samples/sample-plan.pdf`（合成测试方案，2 层、21 个房间、带房间清单），无需准备 PDF 即可验证整套流程。

## 使用方法

1. **选择 PDF**：点击「选择文件」，或在页面上载入示例。
2. **生成 3D**：点击「生成 3D 效果图」；徽标显示「图页匹配 · 尺寸随图锁定」表示图页与内嵌模型已校验。
3. **调整查看**：切换建筑风格、院墙、爆炸图、尺寸标注与光影；鼠标左键旋转、右键平移、滚轮缩放。
4. **房间量测**：打开顶部「房间尺寸与面积」开关，选择楼层，点击房间条目定位。
5. **核对图纸**：点击「核对图纸与 3D 模型」，只看差异或定位构件。
6. **导出**：点击「导出高清图」保存当前机位 PNG。

界面控制项逐一说明、兼容范围和故障排查见 **[docs/USAGE.md](docs/USAGE.md)**。

### 输入 PDF 兼容性

- **推荐**：农房设计工作台导出的方案图集 PDF（含内嵌模型、页绑定数据和房间清单）。可得到精确的实测几何与房间量测。
- **兼容**：旧版或外部纯图形 PDF 会退回到 PDF 矢量几何推断，可能缺少房间、精确尺寸或门窗信息；请在界面中核对后再使用。
- 单个 PDF 默认上限 16 MiB，可用 `max_upload_mb` 调大。
- 本工具是**方案阶段可视化与核对工具**，不是施工图审查或报建成果；重要尺寸以正式审批图纸为准。

## SketchUp 插件

在 SketchUp 里直接把方案图集 PDF 重建为可编辑的 3D 农房与庭院。

- 下载安装包：[farmhouse-plan-to-sketchup-1.0.0.rbz](https://github.com/UHU-523/farmhouse-plan-to-3d/releases/download/v1.1.0/farmhouse-plan-to-sketchup-1.0.0.rbz)
- 在线介绍与下载页：[uhu-523.github.io/farmhouse-plan-to-3d](https://uhu-523.github.io/farmhouse-plan-to-3d/)
- 插件详细说明：[plugins/sketchup/farmhouse_plan_to_sketchup/README.md](plugins/sketchup/farmhouse_plan_to_sketchup/README.md)

### 安装

1. 先按下文启动本机 3D 服务（`start.cmd` 或 `python app.py`）。
2. 下载上面的 `.rbz`，**不要解压**。
3. SketchUp：`Extensions > Extension Manager` → **Install Extension** → 选择该 `.rbz`，启用 **农房平面图转 3D**。
4. 菜单 `Extensions > 农房平面图转 3D > 导入平面图 PDF...`，选择 PDF 和建筑风貌。

### 功能与限制

- 通过 `/api/3d/parse` 读取实测几何，生成按楼层 / 屋顶 / 场地组织的原生面、组和基础材质。
- 每个构件组单独成组，便于隐藏或编辑；支持 8 种风貌。
- 需要 SketchUp 2021 或更新版本（标准 Ruby API）；本机未安装 SketchUp 时无法做真实安装测试，插件已通过 Ruby 语法检查与 SketchUp API 桩对象逻辑测试。
- 目前只导入实测网格与场地构件，不含程序化树冠。
- 照片级效果图请使用配套的 [farmhouse-plan-to-render](https://github.com/UHU-523/farmhouse-plan-to-render) 或 Blender 插件。

## 配置

配置模板：[config.example.json](config.example.json)。复制为 `config.json` 后按需修改（该文件已加入 `.gitignore`）：

```json
{
  "host": "127.0.0.1",
  "port": 8770,
  "open_browser": true,
  "allow_remote": false,
  "max_upload_mb": 16
}
```

| 配置项 | 默认 | 说明 |
| --- | --- | --- |
| `host` | `127.0.0.1` | 监听地址；局域网共享设 `0.0.0.0` |
| `port` | `8770` | 端口；0 为自动分配 |
| `open_browser` | `true` | 启动后是否打开浏览器 |
| `allow_remote` | `false` | 是否允许非本机访问；仅可信网络启用 |
| `max_upload_mb` | `16` | 上传 PDF 大小上限（1–512） |

环境变量：`PLAN3D_HOST`、`PLAN3D_PORT`、`PLAN3D_OPEN_BROWSER`、`PLAN3D_ALLOW_REMOTE`、`PLAN3D_MAX_UPLOAD_MB`、`PLAN3D_CONFIG`。优先级：默认值 → `config.json` → 环境变量 → 命令行参数。

命令行参数：`--config`、`--host`、`--port`、`--open` / `--no-open`、`--check`、`--version`。

完整说明与局域网共享注意事项见 **[docs/CONFIGURATION.md](docs/CONFIGURATION.md)**。

## API

页面与后端同源通信。主要接口：

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/health` | 健康检查与能力清单 |
| GET | `/api/sample` | 下载示例 PDF |
| POST | `/api/3d/parse` | 解析 PDF 返回 3D 几何；可选 `preview_style` |
| POST | `/api/3d/audit` | 核对 PDF 与前端量测模型 |

```powershell
curl.exe -s -F "file=@samples\sample-plan.pdf" http://127.0.0.1:8770/api/3d/parse
```

请求字段、响应结构和错误码见 **[docs/API.md](docs/API.md)**。

## 项目结构

```text
farmhouse-plan-to-3d/
├─ app.py                     Flask 本地服务与命令行入口
├─ config.py                  配置加载与校验
├─ config.example.json        配置模板
├─ requirements.txt           依赖（支持版本范围）
├─ requirements-lock.txt      实际测试版本
├─ start.cmd / start.sh       一键启动脚本
├─ src/                       PDF 解析、实测模型生成及规则模块
│  ├─ pdf_site_parser.py      图集 PDF 解析器
│  ├─ sheet_binding.py        页绑定哈希校验（独立最小依赖）
│  ├─ scheme_scene.py         实测几何网格生成
│  └─ assets/administrative/  行政区划快照及许可
├─ vendor/                    conceptdesign、py_straight_skeleton 及许可
├─ data/                      解析时读取的规则与区域参考数据
├─ web/                       前端页面与资源
│  ├─ index.html              3D 工作台
│  ├─ assets/3d.js            Three.js 场景与交互
│  ├─ assets/room-overlay.js  房间尺寸标注
│  └─ assets/vendor/          Three.js r170、PDF.js、贴图
├─ docs/                      使用、配置与 API 文档
├─ plugins/sketchup/           SketchUp 扩展源码、安装说明与构建脚本
├─ samples/                   示例 PDF
└─ tests/                     unittest 冒烟测试
```

### 技术链路

```text
方案图集 PDF
   │  POST /api/3d/parse
   ▼
pdf_site_parser.py  ──读取内嵌 farmhouse-scheme-v1 模型──▶  页证据哈希校验
   │
   ▼
scheme_scene.py（实测 XYZ 网格、门窗、院落、屋顶）
   │  JSON
   ▼
web/assets/3d.js（Three.js r170 / WebGL2）
   │
   ▼
交互场景 · 房间量测 · 图纸核对 · PNG 导出
```

- PDF 解析依赖 PyMuPDF、Shapely、pypdf、ezdxf 以及仓库内附带的 `conceptdesign`、`py_straight_skeleton`（均带许可证）。
- 旧版/纯图形 PDF 走 `pdf_site_parser.py` 的图形推断分支。
- 房间量测需要 `page_binding=true`、`measured.exact=true`，且 `room_schedule` 非空。

## 开发与测试

```powershell
# 安装开发依赖后
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

测试覆盖：

- 示例 PDF 解析、页绑定、实测模型、房间清单；
- 风格试看重算几何；
- `/api/health`、`/api/sample`、`/api/3d/parse`、`/api/3d/audit` 的基础行为；
- 无效 PDF 和缺文件错误。

当前基线（Windows 11 / Python 3.12.7 / Flask 3.0.3 / PyMuPDF 1.28.2 / Shapely 2.2.0）12 项测试全部通过。

## 隐私与安全

- PDF 只在单次请求中解析于内存，不落盘；不调用任何外部网络服务。
- 服务默认只接受本机回环地址与同源请求，并设置了 CSP、`nosniff`、`frame-ancestors 'none'` 等响应头。
- 无鉴权。如将 `host` 改为 `0.0.0.0` 或在可信网络中开启共享，请自行评估访问范围，不要暴露公网。

## 常见问题

**为什么解析提示失败？**  
优先确认是工作台导出的图集 PDF，且未加密、不是扫描图片。解析器期望 `farmhouse-scheme-v1` 内嵌模型或至少清晰的矢量图形。

**风格切换后体块没有变化？**  
该 PDF 没有完整风貌参数（`can_preview=false`），只能切换材质观感。

**房间尺寸开关是灰的？**  
图纸缺少绑定的 `room_schedule` 房间清单；旧图/外部图会这样。新版工作台带房间量测的图集可正常使用。

**为什么没有 AI 渲染按钮？**  
独立版聚焦 3D 交互查看与核对；照片级效果图在 [farmhouse-plan-to-render](https://github.com/UHU-523/farmhouse-plan-to-render)。

**端口被占用怎么办？**  
应用会自动尝试后 10 个端口，或修改 `config.json` 的 `port` / 使用 `--port`。

## 第三方组件与许可

本项目代码以 MIT 许可发布，详见 [LICENSE](LICENSE)。主要第三方组件：

- **Three.js r170** — MIT
- **PDF.js** — Apache-2.0
- **conceptdesign** — MIT
- **py_straight_skeleton** — BSD-3-Clause
- **Poly Haven 材质贴图**（Bricks059、Plaster007、Tiles074）— CC0
- **行政区划数据** — CC BY 4.0 / CC0，来源与许可文件在 `src/assets/administrative/`
- Python 依赖 Flask、PyMuPDF、Shapely、pypdf、ezdxf 分别遵循其各自许可（安装依赖不代表本仓库重新授权这些组件）

完整表述见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

## 更新记录

见 [CHANGELOG.md](CHANGELOG.md)。

## English summary

**Farmhouse Plan → 3D** turns a farmhouse plan-atlas PDF into an interactive WebGL 3D courtyard and house. It parses the embedded model, verifies page binding, rebuilds walls/openings/roof/landscape, supports eight regional styles, exploded floor views, on-demand room dimensions, drawing-vs-model audit and PNG export. Everything runs locally with Python + Flask + Three.js; no Blender, external API keys or cloud services are required. A SketchUp extension is included for native geometry import. See [docs/USAGE.md](docs/USAGE.md), [docs/CONFIGURATION.md](docs/CONFIGURATION.md) and [docs/API.md](docs/API.md).
