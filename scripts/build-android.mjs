import { spawnSync } from 'node:child_process';

const input = process.env.GAM_API_ORIGIN;
let origin;
try {
  const url = new URL(input);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw new Error();
  origin = url.origin;
} catch {
  console.error('GAM_API_ORIGIN debe ser un origen HTTP(S), por ejemplo http://192.168.1.9:8081, sin ruta.');
  process.exit(1);
}
const allowHttp = process.env.GAM_ANDROID_ALLOW_HTTP === 'true';
if (origin.startsWith('http:') && !allowHttp) {
  console.error('HTTP solo se admite para desarrollo con GAM_ANDROID_ALLOW_HTTP=true y un APK debug.');
  process.exit(1);
}
for (const args of [
  ['ng', 'build', `--define=GAM_API_ORIGIN=${JSON.stringify(origin)}`],
  ['cap', 'sync', 'android'],
]) {
  const result = spawnSync('npx', args, { stdio: 'inherit', env: process.env });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
