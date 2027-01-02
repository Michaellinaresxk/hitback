const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');
const http = require('node:http');

// El cliente real de Socket.IO contra un servidor que corta la conexión a mitad de la petición.
// El servidor vive en el repositorio vecino; sin él no hay con qué probarlo.
const findServer = () => {
  try {
    return require(require.resolve('socket.io', { paths: [path.join(__dirname, '../../server')] })).Server;
  } catch {
    return null;
  }
};
const Server = findServer();

const loadClient = (url) => {
  const source = fs.readFileSync(path.join(__dirname, '../services/realtime/realtimeClient.ts'), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true } });
  const module = { exports: {} };
  const load = (name) => (name === '@/constants/Api' ? { getApiBaseUrl: () => url } : require(name));
  new Function('module', 'exports', 'require', outputText)(module, module.exports, load);
  return module.exports;
};

test('una acción del GM termina aunque se corte la conexión, y la siguiente funciona', { skip: !Server }, async () => {
  const server = http.createServer();
  const io = new Server(server);
  let requests = 0;
  io.on('connection', (socket) => socket.on('gm:next_round', (_payload, ack) => {
    requests += 1;
    if (requests === 1) socket.conn.close();
    else ack({ success: true });
  }));
  await new Promise((resolve) => { server.listen(0, resolve); });
  const client = loadClient(`http://localhost:${server.address().port}`);
  const socket = client.getRealtimeSocket();

  try {
    assert.equal((await client.requestRealtime('gm:next_round')).success, false, 'sin conexión avisa enseguida');
    await new Promise((resolve) => { socket.once('connect', resolve); });
    assert.equal((await client.requestRealtime('gm:next_round')).success, false, 'el corte también termina la espera');
    await new Promise((resolve) => { socket.once('connect', resolve); });
    assert.equal((await client.requestRealtime('gm:next_round')).success, true);
  } finally {
    client.disconnectRealtimeSocket();
    await new Promise((resolve) => { io.close(resolve); });
  }
});
