# 配置说明

本文说明 `farmhouse-plan-to-3d` 的全部运行配置。配置只影响本地服务，不涉及云端 API Key。

## 1. 配置文件位置与优先级

应用按以下优先级读取配置（后者覆盖前者）：

1. 内置默认值（见下表）
2. 项目根目录的 `config.json`（可用 `PLAN3D_CONFIG` 环境变量或 `--config` 指定其他路径）
3. `PLAN3D_*` 环境变量
4. 命令行参数（`--host` / `--port` / `--open` / `--no-open`）

`config.json` 必须是合法 JSON；遇到无法解析或超出范围的值时，服务会打印明确原因并退出。请从模板开始：

```powershell
Copy-Item config.example.json config.json
notepad config.json
```

`config.json` 已加入 `.gitignore`，不会被提交。

## 2. 配置项

| 键 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `host` | string | `127.0.0.1` | 监听地址。本机使用保持 `127.0.0.1`；局域网共享可设为 `0.0.0.0`。 |
| `port` | integer | `8770` | 监听端口，范围 0–65535；`0` 表示自动分配。固定端口被占用时会顺序尝试后 10 个端口。 |
| `open_browser` | boolean | `true` | 启动后是否自动打开默认浏览器。 |
| `allow_remote` | boolean | `false` | 是否允许非本机 Host / 跨源访问。仅在确认网络环境可信时打开。 |
| `max_upload_mb` | integer | `16` | 单份上传 PDF 的大小上限，范围 1–512 MiB。 |

### Host 校验与局域网访问

默认只接受 Host 为 `127.0.0.1`、`localhost`、`[::1]` 的请求，并拒绝跨源调用。若把 `host` 设为 `0.0.0.0` 或 `::1` 以外的地址，应用会自动放开 Host 校验以便局域网访问；建议同时在 `config.json` 中显式设置 `"allow_remote": true`，方便审阅与审计。

> 这是一个**无登录、无权限**的本地工具。开启局域网访问后，同网段设备可以打开页面并调用 `/api/*`。请只在可信网络中使用，不要直接暴露到公网。

### 上传限制

- 默认 16 MiB，对应 `Flask` 的 `MAX_CONTENT_LENGTH`。
- 超限请求返回 `413`，API 响应为 JSON 错误；浏览器页面会显示失败原因。
- 修改后需要重启服务。

## 3. 环境变量

| 环境变量 | 对应配置 |
| --- | --- |
| `PLAN3D_CONFIG` | 配置文件路径 |
| `PLAN3D_HOST` | `host` |
| `PLAN3D_PORT` | `port` |
| `PLAN3D_OPEN_BROWSER` | `open_browser`（`1/true/yes/on` 或 `0/false/no/off`） |
| `PLAN3D_ALLOW_REMOTE` | `allow_remote` |
| `PLAN3D_MAX_UPLOAD_MB` | `max_upload_mb` |

PowerShell 示例：

```powershell
$env:PLAN3D_PORT = '8780'
$env:PLAN3D_MAX_UPLOAD_MB = '32'
.\.venv\Scripts\python.exe app.py --open
```

## 4. 命令行参数

```text
python app.py [--config PATH] [--host HOST] [--port PORT]
              [--open | --no-open] [--check] [--version]
```

| 参数 | 说明 |
| --- | --- |
| `--config PATH` | 指定 `config.json` 路径 |
| `--host HOST` | 覆盖监听地址 |
| `--port PORT` | 覆盖端口；`0` 为自动分配 |
| `--open` | 启动后打开浏览器 |
| `--no-open` | 启动后不打开浏览器 |
| `--check` | 检查 Python 模块、vendor 模块、示例图纸与规则数据后退出，不启动服务 |
| `--version` | 打印版本号 |

`--check` 使用的模块路径与应用启动一致，适合安装后快速排查缺少的依赖。

## 5. 数据目录

| 路径 | 说明 |
| --- | --- |
| `data/03_规则库/新街街道_v1.json` | 解析器模块导入时读取的规则数据 |
| `data/01_规范法规与数据/` | 来源索引、属地资料与案例索引（解析器上下文） |
| `data/02_地块与现场/.../首版_区域参考/` | 区域气象 / 地形参考数据 |
| `src/assets/administrative/` | 行政区划快照与来源许可 |

这些文件是解析核心在导入和运行时的依赖，请保留目录结构和文件名。若缺失，服务能启动，但解析请求会失败。

## 6. 运行示例

### 本机默认

```json
{
  "host": "127.0.0.1",
  "port": 8770,
  "open_browser": true,
  "allow_remote": false,
  "max_upload_mb": 16
}
```

### 局域网共享（请确认网络可信）

```json
{
  "host": "0.0.0.0",
  "port": 8770,
  "open_browser": true,
  "allow_remote": true,
  "max_upload_mb": 32
}
```

### 自定义端口

```powershell
.\.venv\Scripts\python.exe app.py --port 9000 --no-open
```

## 7. 环境变量生效范围

- 环境变量只在启动进程及其子进程内生效；修改后重新运行 `start.cmd` 或 `python app.py`。
- 浏览器端没有需要配置的环境变量；页面通过同源接口连接本地服务。
- `start.cmd` 和 `start.sh` 会创建一个项目内的 `.venv`，不会修改系统 Python 或全局 `site-packages`。
