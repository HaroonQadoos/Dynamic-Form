import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ApiExceptionFilter } from './common/api-exception.filter.js';
import { classValidatorExceptionFactory } from './common/validation-errors.js';
import { config } from './config.js';

/** Everything main.ts and the e2e tests both need, so tests run the real HTTP stack. */
export const configureApp = (app: NestExpressApplication) => {
  const cfg = config();
  app.useBodyParser('json', { limit: cfg.bodyLimit });
  if (cfg.trustProxy) app.set('trust proxy', 1);
  app.enableCors({ origin: cfg.corsOrigins });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true, exceptionFactory: classValidatorExceptionFactory }));
  app.useGlobalFilters(new ApiExceptionFilter());
  app.disable('x-powered-by');
  app.use((req: { path: string }, res: { setHeader(k: string, v: string): void }, next: () => void) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    // JSON API: nothing to run or embed. Swagger UI needs its own scripts, so /docs is left alone.
    if (!req.path.startsWith('/docs')) res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    next();
  });
  if (cfg.docs) {
    const docs = new DocumentBuilder().setTitle('Dynamic Form API').setVersion('1.0').addBearerAuth().build();
    SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, docs));
  }
  return app;
};
