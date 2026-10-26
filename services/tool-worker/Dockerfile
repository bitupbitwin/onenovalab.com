FROM python:3.11.17-slim-trixie
WORKDIR /worker
RUN apt-get update && apt-get install -y --no-install-recommends libstdc++6 libgomp1 \
    && rm -rf /var/lib/apt/lists/*
COPY services/tool-worker/requirements.txt services/tool-worker/requirements.lock.txt ./
RUN pip install --no-cache-dir -r requirements.lock.txt
ADD https://github.com/WyattBlue/auto-editor/releases/download/31.7.2/auto-editor-linux-x86_64 /usr/local/bin/auto-editor
RUN echo "3da1ff7fb0dbc9057527d5776310e4b0a680004814a7bbb60db2f8c37c45269a  /usr/local/bin/auto-editor" | sha256sum -c - \
    && chmod 0555 /usr/local/bin/auto-editor \
    && /usr/local/bin/auto-editor --version \
    && useradd --uid 10002 --no-create-home toolworker
COPY services/tool-worker/server.py services/tool-worker/convert_document.py ./
COPY integrations/licenses/auto-editor.txt integrations/licenses/auto-editor-third-party.txt /usr/local/share/licenses/auto-editor/
USER toolworker
EXPOSE 8097
HEALTHCHECK --interval=30s --timeout=5s CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8097/health',timeout=3)" || exit 1
CMD ["python", "-u", "server.py", "--host", "0.0.0.0", "--port", "8097"]
