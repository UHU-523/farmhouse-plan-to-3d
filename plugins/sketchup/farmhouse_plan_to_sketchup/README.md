# 农房平面图转 3D · SketchUp 扩展

在 SketchUp 中通过本机 `farmhouse-plan-to-3d` 服务读取农房方案图集 PDF，生成可编辑的墙体、门窗、屋面、院落和庭院几何。

## 先决条件

1. 下载并解压 [farmhouse-plan-to-3d 完整工具](https://github.com/UHU-523/farmhouse-plan-to-3d/releases/download/v1.1.0/farmhouse-plan-to-3d-v1.1.0.zip)。
2. 双击 `start.cmd` 启动本地 3D 服务（默认 `http://127.0.0.1:8770`）。
3. SketchUp 版本：建议 SketchUp 2021 或更新版本（扩展使用标准 Ruby API）。

> 效果图不在此扩展中生成。需要照片级效果图时，请使用配套的 [farmhouse-plan-to-render](https://github.com/UHU-523/farmhouse-plan-to-render)（Web / CLI）或 Blender 插件。

## 安装

1. 下载 [farmhouse-plan-to-sketchup-1.0.0.rbz](https://github.com/UHU-523/farmhouse-plan-to-3d/releases/download/v1.1.0/farmhouse-plan-to-sketchup-1.0.0.rbz)。
2. SketchUp 打开：`Extensions > Extension Manager`（旧版：`Window > Extension Manager`）。
3. 点击 **Install Extension**，选择 `.rbz` 文件，确认安装并启用 **农房平面图转 3D**。
4. 安装后在菜单栏 `Extensions > 农房平面图转 3D` 中找到命令。

## 使用

1. 保持 farmhouse-plan-to-3d 本地服务运行。
2. 打开 SketchUp，菜单：`Extensions > 农房平面图转 3D > 导入平面图 PDF...`。
3. 选择工作台导出的方案图集 PDF。
4. 在弹窗中选择建筑风貌（默认「原图风貌」）。
5. 等解析完成后，扩展会在当前模型中创建一个「农房 3D · 图纸名」组，并按楼层 / 屋顶 / 场地拆分子组，逐个构件创建面和材质。
6. 导入完成后会显示构件组数量与面数。
7. 可通过 `设置 3D 服务地址...` 修改默认服务地址（默认 `http://127.0.0.1:8770`）。

## 导入内容

- 实测网格中的墙体、门窗、屋面、楼梯、栏杆、庭院铺装与景观构件
- 按楼层分为「1 层」「2 层」「屋顶与檐口」「场地与庭院」子组
- 根据所选风貌自动赋予基础材质颜色（墙、屋面、木、石、玻璃、铜等）
- 每个构件组单独成组，便于隐藏、移动或替换材质
- 自动按图纸的 `angle` 修正朝向，单位转换为 SketchUp 内部英寸（显示为米）

### 当前版本的限制

- 这是**网格导入**，不是原生 SketchUp 墙体/门窗组件；导入后可以自由编辑面或替换为组件。
- 不包含程序化树冠；只导入实测网格与场地构件，庭院树木可在 SketchUp 中自行补充。
- 需要本机运行 Python 服务；扩展本身不打包 Python 依赖。
- 目前仅支持 `farmhouse-plan-to-3d` 服务返回的 `measured` 几何；旧版/外部 PDF 若没有实测模型会提示无法导入。
- 初次导入大型图集时 SketchUp 界面可能短暂停顿（创建面期间）。

## 验证状态

构建环境未安装 SketchUp，因此未做真实 SketchUp 启动与 Extension Manager 安装测试；已完成 Ruby 4.0.10 语法检查、SketchUp API 桩对象逻辑测试，并对运行中的 3D 服务实际完成了示例 PDF 的 `fetch_model`（127 个构件组）与 `build_scene`（26,348 个面）流程。首次在 SketchUp 中安装时如遇到兼容问题，请提交 issue 并附上 SketchUp 版本和报错日志。

## 故障排查

| 现象 | 处理 |
| --- | --- |
| 提示无法连接三维服务 | 先运行完整工具的 `start.cmd`；检查 `Extensions > 农房平面图转 3D > 设置 3D 服务地址...`，默认 8770。 |
| 选择文件后没有生成模型 | 确认选择的是工作台导出的方案图集 PDF；弹出错误时按提示处理。 |
| 导入的面很多、耗时较长 | 属于正常；可以先在较小图集上验证。 |
| 找不到菜单 | 打开 `Extension Manager` 确认扩展已启用；重启 SketchUp。 |

完整文档见主仓库 `README.md`、`docs/USAGE.md` 与在线页面。
