// Settings of the code host. Written to its volume through stdin, never into an image or an environment.
import { createHash } from 'node:crypto';
import type { IslandRecord, Secrets } from './registry.ts';
import { docker } from './run.ts';

function settings(title: string, s: Secrets): string {
  const name = title.replace(/[\r\n]/g, ' ').trim() || 'code';
  return `APP_NAME = ${name}
RUN_USER = git
RUN_MODE = prod
WORK_PATH = /var/lib/gitea

[server]
PROTOCOL = http
HTTP_ADDR = 0.0.0.0
HTTP_PORT = 80
DOMAIN = code.local
ROOT_URL = http://code.local/
PUBLIC_URL_DETECTION = never
LOCAL_ROOT_URL = http://127.0.0.1:80/
APP_DATA_PATH = /var/lib/gitea/data
DISABLE_SSH = true
LFS_START_SERVER = false
OFFLINE_MODE = true
LANDING_PAGE = explore

[database]
DB_TYPE = sqlite3
PATH = /var/lib/gitea/data/gitea.db

[repository]
ROOT = /var/lib/gitea/repos
DEFAULT_BRANCH = main
DEFAULT_PRIVATE = public
ENABLE_PUSH_CREATE_USER = true
DEFAULT_PUSH_CREATE_PRIVATE = false
MAX_CREATION_LIMIT = 100
DISABLE_MIGRATIONS = true
DISABLED_REPO_UNITS = repo.ext_issues,repo.ext_wiki,repo.packages,repo.actions

[mirror]
ENABLED = false

[security]
INSTALL_LOCK = true
SECRET_KEY = ${s.codeSecret}
INTERNAL_TOKEN = ${s.codeToken}
REVERSE_PROXY_AUTHENTICATION_USER = ${s.codeHeader}
DISABLE_GIT_HOOKS = true
DISABLE_WEBHOOKS = true
IMPORT_LOCAL_PATHS = false
DISABLE_QUERY_AUTH_TOKEN = true

[service]
DISABLE_REGISTRATION = true
REQUIRE_SIGNIN_VIEW = false
ENABLE_REVERSE_PROXY_AUTHENTICATION = true
ENABLE_REVERSE_PROXY_AUTHENTICATION_API = true
ENABLE_REVERSE_PROXY_AUTO_REGISTRATION = false
ENABLE_PASSWORD_SIGNIN_FORM = false
ENABLE_BASIC_AUTHENTICATION = false
ENABLE_PASSKEY_AUTHENTICATION = false
ENABLE_NOTIFY_MAIL = false
ENABLE_USER_HEATMAP = false
ENABLE_TIMETRACKING = false
DEFAULT_KEEP_EMAIL_PRIVATE = false
NO_REPLY_ADDRESS = code.local

[admin]
USER_DISABLED_FEATURES = deletion,manage_ssh_keys,manage_gpg_keys,manage_mfa,manage_credentials

[mailer]
ENABLED = false

[openid]
ENABLE_OPENID_SIGNIN = false
ENABLE_OPENID_SIGNUP = false

[oauth2]
ENABLED = false
JWT_SECRET = ${s.codeJwt}

[federation]
ENABLED = false

[actions]
ENABLED = false

[packages]
ENABLED = false

[picture]
DISABLE_GRAVATAR = true
ENABLE_FEDERATED_AVATAR = false

[indexer]
ISSUE_INDEXER_TYPE = db
REPO_INDEXER_ENABLED = false

[session]
PROVIDER = file

[ui]
FEED_MAX_COMMIT_NUM = 50

[ui.meta]
AUTHOR = ${name}
DESCRIPTION = ${name}
KEYWORDS = ${name}

[i18n]
LANGS = en-US
NAMES = English

[time]
DEFAULT_UI_LOCATION = UTC

[api]
ENABLE_SWAGGER = false

[metrics]
ENABLED = false

[cron.update_checker]
ENABLED = false

[other]
SHOW_FOOTER_VERSION = false
SHOW_FOOTER_TEMPLATE_LOAD_TIME = false
SHOW_FOOTER_POWERED_BY = false
ENABLE_FEED = false
ENABLE_SITEMAP = false

[log]
MODE = console
LEVEL = Warn
`;
}

/** Delivers the settings, waits until the service answers and makes sure the service account exists. */
export async function settleCode(island: IslandRecord, secrets: Secrets, title: string): Promise<boolean> {
  const container = `${island.prefix}-code`;
  const text = settings(title, secrets);
  const mark = createHash('sha256').update(text).digest('hex');
  const inside = (script: string, input?: string, timeout = 60_000) => docker(['exec', '-i', container, 'sh', '-c', script], { ...(input === undefined ? {} : { input }), timeout });
  const now = await inside('cat /var/lib/gitea/conf/mark 2>/dev/null; true');
  if (now.code !== 0) return false;
  if (now.out.trim() !== mark) {
    const had = now.out.trim() !== '';
    const put = await inside(`umask 077; mkdir -p /var/lib/gitea/conf && cat > /var/lib/gitea/conf/app.new && mv /var/lib/gitea/conf/app.new /var/lib/gitea/conf/app.ini && printf %s ${mark} > /var/lib/gitea/conf/mark`, text);
    if (put.code !== 0) return false;
    if (had) await docker(['restart', '-t', '10', container], { timeout: 60_000 });
  }
  for (let i = 0; i < 60; i++) {
    const up = await inside('curl -fsS -m 3 -o /dev/null http://127.0.0.1:80/api/healthz', undefined, 10_000);
    if (up.code === 0) {
      // The password is thrown away: the account is only used through the private header.
      await inside('gitea -c "$GITEA_APP_INI" admin user create --admin --username steward --email steward@code.local --random-password --must-change-password=false >/dev/null 2>&1; true');
      return true;
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  return false;
}
