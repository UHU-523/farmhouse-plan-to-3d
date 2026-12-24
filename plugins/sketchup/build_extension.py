"""Build the installable SketchUp extension (.rbz).

Usage: python plugins/sketchup/build_extension.py [output_dir]
"""
from pathlib import Path
import sys
import zipfile

HERE = Path(__file__).resolve().parent
LOADER = HERE / "farmhouse_plan_to_sketchup.rb"
FOLDER = HERE / "farmhouse_plan_to_sketchup"
VERSION = "1.0.0"


def build(output_dir=None):
    output_dir = Path(output_dir) if output_dir else HERE / "dist"
    output_dir.mkdir(parents=True, exist_ok=True)
    archive = output_dir / f"farmhouse-plan-to-sketchup-{VERSION}.rbz"
    with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.write(LOADER, LOADER.name)
        for path in sorted(FOLDER.rglob("*")):
            if path.is_file() and "__pycache__" not in path.parts:
                zf.write(path, path.relative_to(HERE))
    return archive


if __name__ == "__main__":
    print(build(sys.argv[1] if len(sys.argv) > 1 else None))
