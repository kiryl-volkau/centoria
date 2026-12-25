// Started by the host inside the container. Joins stdio to the control socket and holds no state.
import { connect } from 'node:net';
import { SOCKET } from './control.js';

const socket = connect(SOCKET);
socket.on('error', () => process.exit(4));
socket.on('close', () => process.exit(0));
process.stdin.on('end', () => process.exit(0));
process.stdout.on('error', () => process.exit(0));
process.stdin.pipe(socket);
socket.pipe(process.stdout);
