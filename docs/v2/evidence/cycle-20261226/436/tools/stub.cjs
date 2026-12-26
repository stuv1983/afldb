// as vitest.config.mts does: `server-only` is a stub outside a React Server Component
const Module = require('node:module');
const { join } = require('node:path');
const real = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  return request === 'server-only' ? join(__dirname, 'empty.cjs') : real.call(this, request, ...rest);
};
