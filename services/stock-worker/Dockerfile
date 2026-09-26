FROM python:3.12-slim-bookworm@sha256:392307d22300de8b5986851a12d9176dfc0fc073e65bf6523ebd7dcbeb23564e
ENV PYTHONUNBUFFERED=1 PYTHONUTF8=1 PYTHONDONTWRITEBYTECODE=1 OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 HOME=/tmp/home XDG_CACHE_HOME=/tmp/cache
WORKDIR /app
COPY services/stock-worker/engines /engines
COPY services/stock-worker/requirements-*.lock.txt /app/
RUN python -m venv /engines/structure-scanner/.venv \
 && python -m venv /engines/stock-analysis/.venv \
 && /engines/stock-analysis/.venv/bin/pip install --no-cache-dir -c /app/requirements-analysis.lock.txt /engines/stock-analysis \
 && python -m venv /engines/trading-agents/.venv \
 && /engines/trading-agents/.venv/bin/pip install --no-cache-dir -c /app/requirements-trading.lock.txt /engines/trading-agents \
 && /engines/stock-analysis/.venv/bin/pip list --format=freeze > /engines/stock-analysis/installed-versions.txt \
 && /engines/trading-agents/.venv/bin/pip list --format=freeze > /engines/trading-agents/installed-versions.txt
COPY scripts/stock/engine_runner.py /app/engine_runner.py
COPY services/stock-worker/worker.py /app/worker.py
USER 10001:10001
CMD ["python", "/app/worker.py"]
