import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { config } from '../config.js';
import { AuthController, DoctorsController } from './auth.controller.js';
import { Form, FormSchema } from '../forms/schemas/form.schema.js';
import { AuthService } from './auth.service.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { User, UserSchema } from './user.schema.js';

@Global()
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: Form.name, schema: FormSchema },
    ]),
    JwtModule.registerAsync({
      useFactory: () => ({
        secret: config().jwtSecret,
        signOptions: { expiresIn: config().jwtExpiresIn as `${number}h` },
      }),
    }),
  ],
  controllers: [AuthController, DoctorsController],
  providers: [AuthService, JwtAuthGuard],
  exports: [AuthService, JwtAuthGuard, JwtModule, MongooseModule],
})
export class AuthModule {}
