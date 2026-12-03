import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './auth/auth.module.js';
import { config } from './config.js';
import { FormEngineModule } from './form-engine/form-engine.module.js';
import { FormsModule } from './forms/forms.module.js';
import { SubmissionsModule } from './submissions/submissions.module.js';

@Module({
  imports: [
    MongooseModule.forRootAsync({ useFactory: () => ({ uri: config().mongoUri }) }),
    // Only routes with @UseGuards(ThrottlerGuard) are limited (login, public submit, uploads, invite checks).
    ThrottlerModule.forRootAsync({ useFactory: () => [{ ttl: 60_000, limit: config().submitRateLimit }] }),
    AuthModule,
    FormEngineModule,
    FormsModule,
    SubmissionsModule,
  ],
})
export class AppModule {}
