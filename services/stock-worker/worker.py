"""Private single-job worker. All APIs are internal; logs contain fixed event codes only."""
import json
import os
from pathlib import Path
import re
import shutil
import signal
import subprocess
import sys
import tempfile
import time
import urllib.request
import urllib.error

METHODS = ('structure-scanner', 'trading-agents', 'stock-analysis')
API = os.getenv('STOCK_API_URL', 'http://api:8080/api/v1/stock').rstrip('/')
TOKEN = os.getenv('STOCK_WORKER_TOKEN', '')
MAX_REPORT = 512 * 1024


def call(path, body):
    data = json.dumps(body, ensure_ascii=False).encode('utf-8')
    request = urllib.request.Request(API + '/worker/' + path, data=data, method='POST', headers={
        'Authorization': 'Bearer ' + TOKEN, 'Content-Type': 'application/json'})
    # No redirects: never forward worker credentials outside the configured internal API.
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *args, **kwargs): return None
    with urllib.request.build_opener(NoRedirect).open(request, timeout=10) as response:
        return json.loads(response.read(8192)) if response.status != 204 else None


def methods():
    result = [m for m in METHODS if Path('/engines', m, '.venv/bin/python').is_file()]
    if not (os.getenv('STOCK_LLM_PROVIDER') and os.getenv('STOCK_LLM_MODEL') and os.getenv('STOCK_LLM_ENABLED') == 'true'):
        result = [m for m in result if m != 'trading-agents']
    return result


def capacity_available():
    try:
        mem = Path('/proc/meminfo').read_text()
        available = int(re.search(r'^MemAvailable:\s+(\d+)', mem, re.M)[1])
        return available >= 256 * 1024 and shutil.disk_usage('/tmp').free >= 32 * 1024 * 1024
    except (OSError, TypeError, ValueError):
        return False


def sanitize(report):
    for key, value in os.environ.items():
        if re.search(r'(KEY|TOKEN|SECRET|PASSWORD)', key) and len(value) >= 8:
            report = report.replace(value, '[已移除凭据]')
    return re.sub(r'(?i)([?&](?:api_key|apikey|token|key|signature)=)[^\s&)<]+', r'\1[已移除]', report)


def kill_tree(process):
    try: os.killpg(process.pid, signal.SIGKILL)
    except ProcessLookupError: pass
    process.wait()


def execute(job):
    if job.get('method') not in METHODS or not re.fullmatch(r'[0-9]{6}', job.get('ticker', '')):
        raise ValueError('invalid_job')
    lease = {'leaseToken': job['leaseToken']}
    with tempfile.TemporaryDirectory(prefix='stock-') as root:
        output = Path(root, 'result')
        env = dict(os.environ, HOME=root, XDG_CACHE_HOME=str(Path(root, 'cache')),
                   TRADINGAGENTS_RESULTS_DIR=str(Path(root, 'logs')),
                   TRADINGAGENTS_CACHE_DIR=str(Path(root, 'cache')))
        args = [sys.executable, '/app/engine_runner.py', '--method', job['method'], '--engine-dir',
                '/engines/' + job['method'], '--ticker', job['ticker'], '--date', job['date'],
                '--out', str(output), '--timeout', '950']
        process = subprocess.Popen(args, env=env, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                                   stderr=subprocess.DEVNULL, start_new_session=True)
        started = time.monotonic()
        error = None
        try:
            while process.poll() is None:
                if time.monotonic() - started > 900:
                    error = 'timeout'; break
                # A lost lease or unreachable API immediately stops paid work, never retries the model.
                call(job['id'] + '/heartbeat', lease)
                try: process.wait(timeout=15)
                except subprocess.TimeoutExpired: pass
        except Exception:
            kill_tree(process)
            print('lease_unavailable_job_stopped', flush=True)
            return
        finally:
            kill_tree(process)
        if error is None and process.returncode:
            error = 'out_of_memory' if process.returncode in (-9, 137) else 'engine_failed'
        report = None
        if error is None:
            manifest = output / 'result.json'
            file = output / 'report.md'
            if not manifest.is_file() or not file.is_file(): error = 'engine_failed'
            elif file.stat().st_size > MAX_REPORT: error = 'report_too_large'
            elif json.loads(manifest.read_text())['status'] != 'completed': error = 'engine_failed'
            else:
                report = sanitize(file.read_text(encoding='utf-8'))
                if not report.strip(): error = 'engine_failed'; report = None
        # Completion can be retried; running an analysis again cannot. An ambiguous result expires as failed.
        for attempt in range(3):
            try:
                call(job['id'] + '/complete', dict(lease, report=report, error=error))
                print('job_' + ('completed' if report else 'failed'), flush=True)
                break
            except urllib.error.HTTPError as exc:
                if exc.code == 409: break
            except Exception: pass
            time.sleep(2)


def main():
    if len(TOKEN) < 32:
        print('worker_token_missing', flush=True)
        return 2
    print('worker_started', flush=True)
    while True:
        try:
            job = call('claim', {'methods': methods(), 'capacityAvailable': capacity_available()})
            if job: execute(job)
        except Exception:
            print('worker_api_or_job_unavailable', flush=True)
        time.sleep(10)

if __name__ == '__main__':
    raise SystemExit(main())
