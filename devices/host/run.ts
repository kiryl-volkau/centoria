import { spawn } from 'node:child_process';

/** Only what the container command line itself needs. Nothing else from the operator's environment is passed on. */
export function dockerEnv(extra: Record<string, string> = {}): Record<string, string> {
  const env: Record<string, string> = {};
  for (const k of ['PATH', 'HOME', 'DOCKER_HOST', 'DOCKER_CONTEXT', 'DOCKER_CONFIG', 'DOCKER_CERT_PATH', 'DOCKER_TLS_VERIFY']) { const v = process.env[k]; if (v !== undefined) env[k] = v; }
  return { ...env, ...extra };
}

export interface Ran { code: number; out: string; err: string }

export function docker(args: string[], options: { env?: Record<string, string>; input?: string; timeout?: number } = {}): Promise<Ran> {
  return new Promise((resolve) => {
    const child = spawn('docker', args, { env: dockerEnv(options.env), stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    const t = setTimeout(() => child.kill('SIGKILL'), options.timeout ?? 60_000);
    child.stdout.on('data', (d: Buffer) => { if (out.length < 4_000_000) out += d.toString(); });
    child.stderr.on('data', (d: Buffer) => { err = (err + d.toString()).slice(-8000); });
    child.stdin.on('error', () => {});
    child.on('error', (e) => { clearTimeout(t); resolve({ code: 127, out, err: e.message }); });
    child.on('close', (code) => { clearTimeout(t); resolve({ code: code ?? 1, out, err }); });
    child.stdin.end(options.input);
  });
}
