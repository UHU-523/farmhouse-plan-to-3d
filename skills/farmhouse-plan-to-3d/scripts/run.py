"""Run with the Python environment of the trusted standalone application."""
import argparse
from pathlib import Path
import sys

parser = argparse.ArgumentParser(description=__doc__)
here = Path(__file__).resolve()
pointer = here.parents[1] / '.local-project'
default = Path(pointer.read_text('utf-8').strip()) if pointer.exists() else here.parents[3]
parser.add_argument('--project', type=Path, default=default, help='Trusted application directory')
parser.add_argument('pdf', type=Path)
parser.add_argument('--out', required=True, type=Path)
import csv
parser.add_argument('--floor', type=int, help='1-based floor number, default all')
args = parser.parse_args()
root = args.project.resolve()
if not (root / 'web/assets/room-csv.js').is_file():
    parser.error('请用 --project 指向已安装的 farmhouse-plan-to-3d 1.2.0 或更新版本')
sys.path[:0] = [str(root/'src'), str(root/'vendor')]
from pdf_site_parser import parse_pdf

if not args.pdf.is_file() or args.out.suffix.lower() != '.csv':
    parser.error('需要现有 PDF 和新的 .csv 输出文件名')
try:
    plan = parse_pdf(args.pdf.read_bytes())
except (ValueError, RuntimeError, OSError) as exc:
    parser.error(str(exc))
floors = plan.get('room_schedule') or []
if not (plan.get('page_binding') and plan.get('measured', {}).get('exact') and any(floors)):
    parser.error('图页绑定或逐房数据不足，无法可靠导出')
if args.floor is not None and not 1 <= args.floor <= len(floors):
    parser.error(f'楼层应在 1 至 {len(floors)} 之间')
rows = floors[args.floor-1] if args.floor is not None else [r for floor in floors for r in floor]
if not rows:
    parser.error('所选楼层无房间')

def text(v):
    s = str(v or '').replace('\n',' ').replace('\r',' ').replace('\t',' ')
    return "'" + s if s.lstrip().startswith(tuple('=+-@＝＋－＠')) else s

args.out.parent.mkdir(exist_ok=True, parents=True)
if args.out.exists():
    parser.error('输出已存在，请指定新文件')
with args.out.open('x', encoding='utf-8-sig', newline='') as out:
    w = csv.writer(out, quoting=csv.QUOTE_ALL)
    w.writerow(['楼层','空间编号','名称','类型','宽 (mm)','进深 (mm)','面积 (m²)','量测口径','平面图','详图'])
    for r in rows:
        note = {'rect':'矩形净尺寸','chord':'局部截线，轮廓面积'}.get(r['kind'],'待复核')
        dims = [r[k] for k in ('width_mm','depth_mm','area_m2')] if note != '待复核' else ['']*3
        w.writerow([r['floor']+1,'R'+r['id'],text(r['name']),'附属区' if r['auxiliary'] else '房间',
                    *dims,note,text(r['plan']),text(r['sheet'])])
print(f"{len(rows)} 个空间，待复核 {sum(r['kind']=='pending' for r in rows)} 个", args.out.resolve())
