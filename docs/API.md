# API 参考

服务默认监听 `http://127.0.0.1:8770`。所有接口使用本地同源访问，不需要 API Key；默认不发送 CORS 头，跨源请求会被拒绝。

## 接口一览

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/` | 3D 工作台页面 |
| GET | `/3d`、`/3d.html` | 重定向到 `/` |
| GET | `/api/health` | 健康检查与能力清单 |
| GET | `/api/sample` | 下载内置示例 PDF |
| POST | `/api/3d/parse` | 解析方案图集 PDF 并返回 3D 几何数据 |
| POST | `/api/3d/audit` | 核对 PDF 与前端量测模型 |
| GET | `/assets/*` | 前端静态资源 |

## GET `/api/health`

响应示例：

```json
{
  "service": "farmhouse-plan-to-3d",
  "version": "1.1.0",
  "features": ["plan-pdf-to-3d", "interactive-webgl", "room-measure", "plan-audit"],
  "sample_available": true,
  "data_available": true,
  "max_upload_mb": 16
}
```

## GET `/api/sample`

返回内置示例 PDF，`Content-Type: application/pdf`，下载名称为 `示例方案图集.pdf`。如果 `samples/sample-plan.pdf` 不存在，返回 404 JSON。

## POST `/api/3d/parse`

解析一份方案 PDF。请求为 `multipart/form-data`：

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `file` | 是 | PDF 文件 |
| `preview_style` | 否 | 试看风貌：`xinzhongshi`、`xinjie`、`zhedong`、`modern`、`minnan`、`huizhou`、`suzhou`、`european`。仅当图纸带完整风貌参数时生效。 |

成功返回 200 和解析结果。主要字段：

| 字段 | 说明 |
| --- | --- |
| `page_binding` | 是否通过 PDF 页证据绑定校验 |
| `measured` | 实测 3D 几何（`exact`、`meshes`、`origin`、`site_span`、`ridge`、`eave`、`stats`、`warnings` 等） |
| `room_schedule` | 逐层房间净尺寸清单 |
| `fields`（如 `floors`、`floor_height_m`、`ridge_m`、`eave_m`） | 从内嵌模型读取的方案信息 |
| `site`、`buildings`、`levels` | 院落、建筑、各层平面数据（旧版/图形模式下更常用） |
| `style_key`、`original_style`、`can_preview`、`style_preview` | 风貌信息 |
| `courtyard_wall` | 院墙推荐/绑定信息（如有） |

示例响应片段：

```json
{
  "page_binding": true,
  "floors": 2,
  "roof": "twin",
  "style_key": "suzhou",
  "can_preview": true,
  "measured": {
    "exact": true,
    "site_span": 17.0,
    "ridge": 7.9,
    "eave": 6.4,
    "meshes": []
  },
  "room_schedule": [[], []]
}
```

> `measured.meshes` 在真实响应中很大，上面只演示结构；请以完整响应为准。

可能的错误：

| HTTP | 触发条件 |
| --- | --- |
| 400 | 没有上传文件 / 文件为空 |
| 403 | 跨源调用（页面不是从本服务打开的） |
| 413 | 超过 `max_upload_mb` 限制 |
| 422 | 图纸解析失败、页与模型不一致、不支持的风貌试看 |

常见错误 JSON：

```json
{ "error": "图页与内嵌模型版本不一致，请从原方案重新导出完整图集后再建模。" }
```

### curl 示例

Windows 下请使用 `curl.exe`（PowerShell 的 `curl` 别名不是同一个程序）：

```powershell
curl.exe -s -F "file=@samples\sample-plan.pdf" http://127.0.0.1:8770/api/3d/parse
```

带风貌试看：

```powershell
curl.exe -s -F "file=@samples\sample-plan.pdf" -F "preview_style=huizhou" http://127.0.0.1:8770/api/3d/parse
```

## POST `/api/3d/audit`

把图纸与前端根据 3D 场景生成的量测模型进行核对。请求为 `multipart/form-data`：

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `file` | 是 | 方案 PDF |
| `model3d` | 否 | 前端生成的量测 JSON 字符串；`model3d` 应是对象而不是数组。省略时按无模型量测值处理，部分项会显示为待核。 |

成功返回 200 和核对结果。字段包括 `summary`、`checks`、`counts`、`scope`、`exact`、`parsed`。

`checks` 中的每一项通常包括：

```json
{
  "item": "…",
  "drawing": "图纸值",
  "ref": "模型值",
  "diff_m": 0.012,
  "ok": true,
  "level": 0,
  "frame": "Door1",
  "note": "备注"
}
```

错误码规则与 `/api/3d/parse` 相同；`model3d` 不是合法 JSON 对象时返回 422。

## 静态资源

- `/` 返回 `web/index.html`。
- `/assets/...` 返回前端 JS、CSS、Three.js、PDF.js、贴图等。
- `/favicon.ico` 返回 204；页面使用 `/favicon.svg`。

## 约定与限制

- 所有 POST 均为同步处理；`/api/3d/parse` 在典型图集上耗时约 1–2 秒。
- 单个 PDF 默认上限 16 MiB，可用 `max_upload_mb` 调整。
- 接口不会修改或保存原始 PDF；每次请求在内存中解析。
- 默认只接受 Host 为 `127.0.0.1` / `localhost` / `[::1]` 的请求；开启 `allow_remote` 或绑定非回环地址后才接受其他 Host。
- 不实现用户认证；切勿暴露到公网。
- 解析器期望输入是农房设计工作台导出的图集 PDF；其他 PDF 可能进入旧版/图形模式，字段不完整。
