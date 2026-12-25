# All packages are installed here. A running container has no way out of its own network.

FROM mcr.microsoft.com/playwright:v1.62.1-noble@sha256:dcc5531e97840b9b5e794f2814476b21571c5124a3fca2267d73041f56e7580e AS base
RUN rm -f /etc/dpkg/dpkg.cfg.d/excludes \
 && apt-get update \
 && apt-get install -y --no-install-recommends python3-numpy python3-pil python3-flask python3-requests sqlite3 nano vim-tiny less python3-doc \
 && ln -s /usr/bin/vim.tiny /usr/local/bin/vim \
 && rm -rf /var/lib/apt/lists/* /ms-playwright/firefox-* /ms-playwright/webkit-* /ms-playwright/chromium_headless_shell-* /etc/update-motd.d /etc/legal
COPY package.json /opt/desk/package.json
COPY site/package.json /opt/site/package.json
# The packages in /node_modules are found from every folder, at the desk and in a published release.
RUN cd /opt/desk && PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install --omit=dev --no-audit --no-fund \
 && cd /opt/site && npm install --omit=dev --no-audit --no-fund \
 && mv /opt/site/node_modules /node_modules && rm -rf /opt/site /root/.npm \
 && mkdir -p "$(npm prefix -g)/etc" \
 && printf 'offline=true\naudit=false\nfund=false\nupdate-notifier=false\n' > "$(npm prefix -g)/etc/npmrc"
COPY common /opt/desk/common
RUN chmod 0711 /opt/desk && chmod -R go-rwx /opt/desk/common /opt/desk/package.json

FROM base AS desk
RUN mkdir -p /opt/docs/node && cd /opt/docs/node \
 && from="https://nodejs.org/dist/$(node --version)/docs/api" && wget -q "$from/index.html" \
 && grep -oE 'href="[a-z0-9_]+\.html' index.html | cut -d'"' -f2 | sort -u | grep -vE '^(all|index)\.html$' | sed "s#^#$from/#" | wget -q -i - \
 && mkdir -p assets && for f in $(grep -ohE '(href|src)="assets/[A-Za-z0-9._-]+' index.html | cut -d'"' -f2 | sort -u); do wget -q -O "$f" "$from/$f"; done \
 && test "$(ls /opt/docs/node | wc -l)" -gt 40 \
 && cp -rL "$(dirname "$(find /usr/share/doc -path '*html/library/index.html' | head -1)")/.." /opt/docs/python \
 && test -s /opt/docs/python/index.html \
 && printf '<!doctype html><meta charset="utf-8"><title>docs</title><p><a href="/python/">python3</a></p><p><a href="/node/">node</a></p>' > /opt/docs/index.html \
 && chmod -R a+rX /opt/docs
COPY desk/pty.py desk/shellrc desk/open-browser /opt/desk/
COPY desk/bench desk/tune /usr/local/bin/
COPY desk/gitconfig /etc/gitconfig
COPY desk/main.js desk/browser.js desk/gate.js desk/pages.js desk/terminal.js /opt/desk/agent/
RUN chmod 0755 /usr/local/bin/bench /usr/local/bin/tune /opt/desk/open-browser && chmod 0644 /opt/desk/pty.py /opt/desk/shellrc /etc/gitconfig \
 && chmod -R go-rwx /opt/desk/agent \
 && ln -s "$(ls -d /ms-playwright/chromium-*/chrome-linux*/chrome | head -1)" /opt/desk/engine && test -x /opt/desk/engine \
 && userdel -r pwuser; userdel -r ubuntu; rm -rf /home/* /root/.bash* /etc/motd \
 && mkdir -p /opt/desk/base /var/lib/desk && cp /etc/passwd /etc/group /opt/desk/base/ && chmod 0700 /opt/desk/base /var/lib/desk \
 && /opt/desk/engine --version && node --check /opt/desk/agent/main.js && python3 -m py_compile /opt/desk/pty.py && rm -rf /opt/desk/__pycache__
# Accounts are kept by the agent. The rest of the system stays read-only.
RUN ln -sf /run/names/passwd /etc/passwd && ln -sf /run/names/group /etc/group
CMD ["node", "/opt/desk/agent/main.js"]

FROM base AS apps
COPY apps/main.js apps/runner.js apps/site.js /opt/desk/agent/
RUN chmod -R go-rwx /opt/desk/agent && rm -rf /etc/motd && mkdir -p /data \
 && node --check /opt/desk/agent/main.js && node --check /opt/desk/agent/runner.js
CMD ["node", "/opt/desk/agent/main.js"]

FROM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS hall
COPY common /opt/desk/common
COPY hall /opt/desk/agent
RUN printf '{"type":"module"}' > /opt/desk/package.json && mkdir -p /data && chown node:node /data && chmod 0700 /data && node --check /opt/desk/agent/main.js
USER 1000:1000
ENTRYPOINT []
CMD ["node", "/opt/desk/agent/main.js"]

FROM gitea/gitea:28.5-rootless@sha256:90653821ae0010ec43d8cc186521dc4a967f24c48b28cece3200468e5409da06 AS code
COPY --chmod=0755 code/entry.sh /usr/local/bin/entry.sh
ENV GITEA_APP_INI=/var/lib/gitea/conf/app.ini
ENTRYPOINT ["/usr/bin/dumb-init", "--", "/usr/local/bin/entry.sh"]
CMD []
