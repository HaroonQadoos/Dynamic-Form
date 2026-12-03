import { Global, Module } from '@nestjs/common';
import { FormEngineService } from './form-engine.service.js';

@Global()
@Module({ providers: [FormEngineService], exports: [FormEngineService] })
export class FormEngineModule {}
