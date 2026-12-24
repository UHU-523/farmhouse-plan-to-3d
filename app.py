"""Local web server for 农房平面图转 3D (farmhouse-plan-to-3d).

Run:
    python app.py --open
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import threading
import webbrowser
from pathlib import Path
from time import monotonic, sleep
from urllib.request import ProxyHandler, build_opener

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / 'vendor'))
sys.path.insert(0, str(ROOT / 'src'))

from flask import Flask, jsonify, redirect, request, send_file, send_from_directory
from werkzeug.serving import make_server

from config import APP_NAME, APP_VERSION, load_config

WEB_DIR = ROOT / 'web'
SAMPLE_PLAN = ROOT / 'samples' / 'sample-plan.pdf'
DATA_DIR = ROOT / 'data'

try:
    SETTINGS = load_config()
except ValueError as _config_error:
    print(f'配置错误：{_config_error}', file=sys.stderr)
    raise SystemExit(2)

app = Flask(__name__, static_folder=str(WEB_DIR), static_url_path='')
app.config.update(MAX_CONTENT_LENGTH=int(SETTINGS['max_upload_mb']) * 1024 * 1024)

LOCAL_HOST = re.compile(r'(?:127\.0\.0\.1|localhost|\[::1\])(?::[0-9]{1,5})?', re.IGNORECASE)


@app.before_request
def local_only():
    """Refuse cross-site calls unless the user explicitly allows remote access."""
    if SETTINGS['allow_remote'] or SETTINGS.get('_effective_allow_remote'):
        return None
    host = request.environ.get('HTTP_HOST', '')
    if not LOCAL_HOST.fullmatch(host):
        return jsonify(error='仅接受本机地址访问。需要局域网共享时请设置 allow_remote=true。'), 400
    origin = request.headers.get('Origin')
    if origin and origin != request.host_url.rstrip('/'):
        return jsonify(error='请从本工具自身的页面调用接口。'), 403
    return None


@app.after_request
def secure_headers(response):
    response.headers['X-Content-Type-Options'] = 'nosniff'
    response.headers['Referrer-Policy'] = 'no-referrer'
    response.headers['Cache-Control'] = 'no-store' if request.path.startswith('/api/') else 'no-cache'
    response.headers['Content-Security-Policy'] = (
        "default-src 'self'; img-src 'self' data: blob:; "
        "script-src 'self'; style-src 'self' 'unsafe-inline'; "
        "connect-src 'self'; worker-src 'self' blob:; frame-src 'self' blob:; "
        "frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
    )
    return response


@app.errorhandler(413)
def too_large(_error):
    return jsonify(error=f'文件超过 {SETTINGS["max_upload_mb"]} MiB 上限，请压缩或拆分后重试。'), 413


@app.get('/')
def home():
    return send_from_directory(WEB_DIR, 'index.html')


@app.get('/3d')
@app.get('/3d.html')
def view3d_page():
    return redirect('/')


@app.get('/favicon.ico')
def favicon_ico():
    return '', 204


@app.get('/api/health')
def health():
    return jsonify(
        service=APP_NAME,
        version=APP_VERSION,
        features=['plan-pdf-to-3d', 'interactive-webgl', 'room-measure', 'plan-audit'],
        sample_available=SAMPLE_PLAN.is_file(),
        data_available=(DATA_DIR / '03_规则库' / '新街街道_v1.json').is_file(),
        max_upload_mb=SETTINGS['max_upload_mb'],
    )


@app.get('/api/sample')
def sample_plan():
    if not SAMPLE_PLAN.is_file():
        return jsonify(error='示例图纸不存在，请检查 samples/sample-plan.pdf。'), 404
    return send_file(SAMPLE_PLAN, mimetype='application/pdf', download_name='示例方案图集.pdf')


def _read_upload():
    upload = request.files.get('file')
    if upload is None or not upload.filename:
        return None, '请选择一份方案 PDF。', 400
    data = upload.read()
    if len(data) > app.config['MAX_CONTENT_LENGTH']:
        return None, f'文件超过 {SETTINGS["max_upload_mb"]} MiB 上限。', 413
    if not data:
        return None, 'PDF 文件为空。', 400
    return data, None, None


@app.post('/api/3d/parse')
def parse_3d_pdf():
    from pdf_site_parser import StaleSheetError, parse_pdf

    data, error, status = _read_upload()
    if error:
        return jsonify(error=error), status
    try:
        result = parse_pdf(data, preview_style=request.form.get('preview_style') or None)
        return jsonify(result)
    except StaleSheetError as exc:
        return jsonify(error=str(exc)), 422
    except (ValueError, OSError):
        return jsonify(error='图纸解析失败，请确认是工作台导出的方案图集 PDF。'), 422
    except Exception as exc:
        app.logger.info('PDF parse rejected (%s)', type(exc).__name__)
        return jsonify(error='图纸解析失败，请确认是工作台导出的方案图集 PDF。'), 422


@app.post('/api/3d/audit')
def audit_3d_pdf():
    from pdf_site_parser import StaleSheetError, audit_pdf

    data, error, status = _read_upload()
    if error:
        return jsonify(error=error), status
    model3d = None
    raw = request.form.get('model3d')
    if raw:
        try:
            model3d = json.loads(raw)
            if not isinstance(model3d, dict):
                raise ValueError
        except (TypeError, ValueError):
            return jsonify(error='模型量测数据格式错误，请重新生成 3D 后再审核。'), 422
    try:
        return jsonify(audit_pdf(data, model3d))
    except StaleSheetError as exc:
        return jsonify(error=str(exc)), 422
    except (ValueError, OSError):
        return jsonify(error='图纸审核失败，请确认是工作台导出的方案图集 PDF。'), 422
    except Exception as exc:
        app.logger.info('PDF audit rejected (%s)', type(exc).__name__)
        return jsonify(error='图纸审核失败，请确认是工作台导出的方案图集 PDF。'), 422


def _open_when_ready(url):
    opener = build_opener(ProxyHandler({}))
    deadline = monotonic() + 10
    while monotonic() < deadline:
        try:
            with opener.open(url + 'api/health', timeout=1) as response:
                payload = json.load(response)
                ready = payload.get('service') == APP_NAME and payload.get('version') == APP_VERSION
        except (OSError, ValueError):
            ready = False
        if ready:
            if not webbrowser.open(url):
                print(f'请将以下本机网址复制到浏览器：{url}', flush=True)
            return
        sleep(.15)
    print('网页尚未自动打开。请复制上方打印的网址到浏览器。', flush=True)


def check_dependencies():
    """Return a list of (label, ok, detail) diagnostics."""
    import importlib.util

    checks = []
    for label, module in (('flask', 'flask'), ('pymupdf', 'pymupdf'), ('shapely', 'shapely'),
                          ('pypdf', 'pypdf'), ('ezdxf', 'ezdxf'),
                          ('conceptdesign', 'conceptdesign'),
                          ('skeleton', 'py_straight_skeleton')):
        spec = importlib.util.find_spec(module)
        checks.append((label, spec is not None, '已安装' if spec else '未安装'))
    checks.append(('示例图纸', SAMPLE_PLAN.is_file(), str(SAMPLE_PLAN)))
    rules = DATA_DIR / '03_规则库' / '新街街道_v1.json'
    checks.append(('规则数据', rules.is_file(), str(rules)))
    return checks


def main():
    parser = argparse.ArgumentParser(description='农房平面图转 3D · 本地 Web 服务')
    parser.add_argument('--config', help='config.json 路径（默认读取项目根目录）')
    parser.add_argument('--host', help='监听地址：127.0.0.1 / 0.0.0.0 / ::1')
    parser.add_argument('--port', type=int, help='监听端口，0 表示自动分配')
    parser.add_argument('--open', dest='open_browser', action='store_true', default=None, help='启动后自动打开浏览器')
    parser.add_argument('--no-open', dest='open_browser', action='store_false', help='不自动打开浏览器')
    parser.add_argument('--check', action='store_true', help='检查依赖、数据与示例后退出')
    parser.add_argument('--version', action='version', version=f'%(prog)s {APP_VERSION}')
    args = parser.parse_args()

    try:
        settings = load_config(args.config)
    except ValueError as error:
        print(f'配置错误：{error}', file=sys.stderr)
        return 2
    if args.host is not None:
        settings['host'] = args.host
    if args.port is not None:
        settings['port'] = args.port
    if args.open_browser is not None:
        settings['open_browser'] = args.open_browser
    settings['_effective_allow_remote'] = bool(
        settings['allow_remote'] or settings['host'] not in ('127.0.0.1', 'localhost', '::1')
    )
    SETTINGS.clear()
    SETTINGS.update(settings)
    app.config['MAX_CONTENT_LENGTH'] = int(settings['max_upload_mb']) * 1024 * 1024

    if args.check:
        failed = False
        for label, ok, detail in check_dependencies():
            print(f'{"OK  " if ok else "FAIL"}  {label:<10} {detail}')
            failed = failed or not ok
        return 1 if failed else 0

    ports = [0] if settings['port'] == 0 else [*range(settings['port'], min(65536, settings['port'] + 10)), 0]
    server = None
    for port in ports:
        try:
            server = make_server(settings['host'], port, app, threaded=True)
            break
        except (OSError, SystemExit):
            continue
    if server is None:
        print('无法在本机启动服务，请检查端口占用或防火墙设置。', file=sys.stderr)
        return 1

    url_host = '[::1]' if settings['host'] == '::1' else ('127.0.0.1' if settings['host'] == '0.0.0.0' else settings['host'])
    url = f'http://{url_host}:{server.server_port}/'
    print(f'农房平面图转 3D · v{APP_VERSION}\nOpen: {url}\n按 Ctrl+C 停止本地服务。', flush=True)
    if settings['open_browser']:
        threading.Thread(target=_open_when_ready, args=(url,), daemon=True).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
