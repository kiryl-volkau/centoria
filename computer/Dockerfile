FROM debian:13-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends bash git python3 python3-flask python3-requests nodejs curl jq sqlite3 less procps ca-certificates \
    w3m tmux tree file zip unzip make \
 && rm -rf /var/lib/apt/lists/*
COPY bin /opt/world
RUN chmod 755 /opt/world /opt/world/world-cli && chmod 644 /opt/world/help.txt \
 && for c in help hub feed mail library; do ln -s /opt/world/world-cli /usr/local/bin/$c; done \
 && chmod 755 /opt/world/apps-cli /opt/world/yard && for c in deploy apps; do ln -s /opt/world/apps-cli /usr/local/bin/$c; done \
 && git config --system init.defaultBranch main && git config --system push.autoSetupRemote true \
 && git config --system url.http://hub:3000/.insteadOf git@hub: \
 && git config --system --add url.http://hub:3000/.insteadOf hub:3000/ \
 && echo 'enable -n help' > /etc/world.bash
# BASH_ENV makes "help" the world's command instead of the bash builtin.
ENV BASH_ENV=/etc/world.bash LANG=C.UTF-8 PAGER=cat GIT_PAGER=cat GIT_TERMINAL_PROMPT=0
CMD ["sleep", "infinity"]
