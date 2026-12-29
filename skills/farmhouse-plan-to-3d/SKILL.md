---
name: farmhouse-plan-to-3d
description: 读取带模型的农房方案图集，按层导出房间净尺寸、面积 CSV，辅助 WebGL 浏览和 SketchUp 局部导入。
---

# 农房三维与房间表

使用已安装的 farmhouse-plan-to-3d 项目和对应的 Python 环境，传入绝对路径。Skill 单独复制到其他位置后，在脚本参数中添加 `--project` 指向可信项目根目录。脚本放在仓库原位时可自动定位。输入只取用户指定图纸，服务保持本地运行。扫描图片和普通打印 PDF 可能无法读取。用户要求试用时可采用项目的 samples/sample-plan.pdf，说明这是合成样例。

从用户指定的农房图集导出可核对的空间清单，或协助在本机打开 WebGL 模型。选择 3D 功能时在可信项目根目录运行 `python app.py --open`，从浏览器选择该图集并生成 3D。按楼层检查房间或指导 SketchUp 局部网格导入。

导出时用当前 Skill 目录下的脚本。示例为二层，省略 --floor 导出全部楼层。

```text
python -B -X utf8 scripts/run.py "方案.pdf" --floor 2 --out "二层.csv"
```

核对编号、数量与楼层，说明待核条目。宽与进深使用毫米，面积使用平方米。异形区标的是局部截线，缺少数据须留空。图页未绑定、缺少房间清单或楼层不存在时，报告原因，勿用估算补齐。
