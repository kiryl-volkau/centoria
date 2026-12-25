import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';

const FIRST_PORT = 1455;
const LAST_PORT = 1474;
export const CALLBACK_PATH = '/auth/callback';

export interface Loopback { redirectUri: string; close(): void }

/** `handle` returns undefined for a request that does not belong to the current attempt. */
export async function listenForCallback(handle: (query: URLSearchParams) => Promise<string | undefined>): Promise<Loopback> {
  let origin = '';
  const server = createServer((request, response) => {
    const reply = (status: number, sentence: string): void => {
      response.writeHead(status, {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
        'referrer-policy': 'no-referrer',
        'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'",
        connection: 'close',
      });
      response.end(`<!doctype html><meta charset="utf-8"><title>Centoria</title><body style="font:16px system-ui;margin:4rem auto;max-width:32rem"><p>${sentence}</p>`);
    };
    // The host check keeps a page on another name from reaching this listener through DNS.
    if (request.method !== 'GET' || request.headers.host !== origin.slice('http://'.length)) return reply(400, 'Not available.');
    const url = new URL(request.url ?? '/', origin);
    if (url.pathname !== CALLBACK_PATH) return reply(404, 'Not found.');
    handle(url.searchParams).then(
      (sentence) => (sentence === undefined ? reply(400, 'This sign-in is no longer current.') : reply(200, sentence)),
      () => reply(500, 'Sign-in could not be completed. Return to the Keeper page.'),
    );
  });
  server.requestTimeout = 10_000;
  for (let port = FIRST_PORT; ; port++) {
    try {
      await bind(server, port > LAST_PORT ? 0 : port);
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EADDRINUSE' || port > LAST_PORT) throw error;
    }
  }
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { redirectUri: origin + CALLBACK_PATH, close: () => { server.close(); } };
}

function bind(server: Server, port: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const failed = (error: Error): void => reject(error);
    server.once('error', failed);
    server.listen({ host: '127.0.0.1', port, exclusive: true }, () => {
      server.off('error', failed);
      server.unref();
      resolve();
    });
  });
}
