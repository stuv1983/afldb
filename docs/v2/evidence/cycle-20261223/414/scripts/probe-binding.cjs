// Stream T (ISSUE-414 N-1): what process.binding('crypto') exposes on this major, without any guard.
process.noDeprecation = false;
const b = process.binding('crypto');
const internal = b;
console.log('node', process.version);
console.log('binding typeof setEngine', typeof b.setEngine);
const d = Object.getOwnPropertyDescriptor(b, 'setEngine');
console.log('descriptor', d && { writable: d.writable, configurable: d.configurable, enumerable: d.enumerable });
console.log('same object twice', process.binding('crypto') === b);
const tls = require('node:tls');
const proto = Object.getPrototypeOf(tls.createSecureContext({}).context);
console.log('SecureContext proto shared', b.SecureContext && b.SecureContext.prototype === proto);
try { b.setEngine('/nonexistent/engine.so', 0xFFFF); console.log('setEngine returned (no throw)'); }
catch (e) { console.log('setEngine threw', e.code, String(e.message).slice(0, 120)); }
const r = b.setEngine('/nonexistent/engine.so', 0xFFFF);
console.log('setEngine return value', r);
console.log('process.binding descriptor', JSON.stringify(Object.getOwnPropertyDescriptor(process, 'binding'), (k, v) => typeof v === 'function' ? v.name : v));
for (const n of ['crypto', 'tls_wrap', 'fs', 'buffer']) { try { process.binding(n); console.log('binding ok', n); } catch (e) { console.log('binding refused', n, e.message); } }
try { console.log('_linkedBinding crypto', typeof process._linkedBinding('crypto')); } catch (e) { console.log('_linkedBinding crypto refused', e.message.slice(0, 80)); }
