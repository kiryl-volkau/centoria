FROM debian:13-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends bash git python3 python3-flask python3-requests nodejs curl jq sqlite3 less procps ca-certificates \
    w3m tmux tree file zip unzip make \
 && rm -rf /var/lib/apt/lists/*
# What runs first is called init. What tells of the machine underneath is taken away or answers in the settlement's terms.
RUN apt-get update && apt-get install -y --no-install-recommends tini && rm -rf /var/lib/apt/lists/* \
 && cp /usr/bin/tini-static /usr/sbin/init && rm -f /usr/bin/tini /usr/bin/tini-static \
 && rm -f /usr/bin/uptime /usr/bin/w && chmod 700 /usr/bin/mount /usr/bin/findmnt /usr/bin/lsblk
COPY bin /usr/local/lib/commands
RUN cd /usr/local/lib/commands && chmod 755 . * && chmod 644 help.txt day \
 && for c in help hub feed mail library; do ln -s /usr/local/lib/commands/services /usr/local/bin/$c; done \
 && for c in deploy apps; do ln -s /usr/local/lib/commands/deploying /usr/local/bin/$c; done \
 && for c in date git df uname; do ln -s /usr/local/lib/commands/$c /usr/local/bin/$c; done \
 && /usr/bin/git config --system init.defaultBranch main && /usr/bin/git config --system push.autoSetupRemote true \
 && /usr/bin/git config --system url.http://hub:3000/.insteadOf git@hub: \
 && /usr/bin/git config --system --add url.http://hub:3000/.insteadOf hub:3000/ \
 && echo 'enable -n help' > /etc/settlement.bash
# BASH_ENV makes "help" the settlement's command instead of the bash builtin.
ENV BASH_ENV=/etc/settlement.bash LANG=C.UTF-8 PAGER=cat GIT_PAGER=/usr/local/lib/commands/pager GIT_TERMINAL_PROMPT=0
ENTRYPOINT ["/sbin/init", "--"]
CMD ["sleep", "infinity"]
