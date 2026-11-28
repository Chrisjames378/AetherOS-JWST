import { createServer } from 'node:http';

const mode = process.argv[2] === 'production' ? 'production' : 'development';
process.env.NODE_ENV = mode;

const { default: app } = await import('./server.ts');

if (mode === 'development') {
  const apiPort = Number(process.env.API_PORT || 3001);
  const apiServer = createServer(app);
  apiServer.listen(apiPort, '0.0.0.0', () => {
    console.log(`AetherOS API listening on http://0.0.0.0:${apiPort}`);
  });

  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({ appType: 'spa' });
  await vite.listen();
  console.log('AetherOS Vite frontend listening on http://0.0.0.0:3000');
} else {
  const port = Number(process.env.PORT || 3000);
  const server = createServer(app);
  server.listen(port, '0.0.0.0', () => {
    console.log(`AetherOS production server listening on http://0.0.0.0:${port}`);
  });
}
