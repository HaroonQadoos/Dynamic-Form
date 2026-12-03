import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import { config, loadEnvFile } from './config.js';

loadEnvFile();
const app = configureApp(await NestFactory.create<NestExpressApplication>(AppModule));
await app.listen(config().port);
console.log(`API on http://localhost:${config().port} (docs at /docs)`);
