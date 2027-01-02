/**
 * The test browser as a program of its own, so that it can have a box of its own (workspace/sandbox-linux.ts):
 * node browser-inside.mjs, with its settings as JSON on stdin. It says READY and serves until it is stopped.
 */
import { text } from 'node:stream/consumers';
import { chromium } from 'playwright';

const { port, path, program, args } = JSON.parse(await text(process.stdin));
const server = await chromium.launchServer({ headless: true, host: '127.0.0.1', port, wsPath: path, executablePath: program, args });
server.on('close', () => process.exit(0));
console.log('READY');
