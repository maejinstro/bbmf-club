import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Request, Response, NextFunction } from 'express';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { extname, join } from 'node:path';

export async function mountFrontend(app: NestExpressApplication, directory = fileURLToPath(new URL('../../../frontend/dist/club-web-app-f/browser/', import.meta.url))) {
  const index = join(directory, 'index.html');
  if (!existsSync(index)) throw new Error('Frontend compile introuvable. Compiler Angular avant le demarrage.');
  app.useStaticAssets(directory, { index: false });
  // Only frontend URLs reach this handler; API URLs continue to Nest.
  app.use( (req: Request, res: Response, next: NextFunction) => {
    if (!['GET', 'HEAD'].includes(req.method) || /^\/api(?:\/|$)/.test(req.path) || extname(req.path) || !req.accepts('html')) { next(); return; }
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(index);
  });
}
