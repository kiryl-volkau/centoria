#!/bin/sh
# Waits for the settings that the host writes to the volume, then runs the code host.
set -eu
umask 077
ini=/var/lib/gitea/conf/app.ini
mkdir -p /var/lib/gitea/conf /var/lib/gitea/custom /var/lib/gitea/git /tmp/gitea
# The pages of the code host tell the time since each change on a calendar of their own.
mkdir -p /var/lib/gitea/custom/templates/custom
echo '<style>relative-time,absolute-date,footer{display:none!important}</style>' > /var/lib/gitea/custom/templates/custom/header.tmpl
while [ ! -s "$ini" ]; do sleep 1; done
exec /usr/local/bin/gitea -c "$ini" web
