import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { FormsModule } from '../forms/forms.module.js';
import { AdminSubmissionsController } from './admin-submissions.controller.js';
import { AdminInvitesController, PublicInvitesController } from './invites.controller.js';
import { PublicSubmissionsController } from './public-submissions.controller.js';
import { SubmissionsService } from './submissions.service.js';
import { Upload, UploadSchema } from './upload.schema.js';
import { AdminUploadsController, PublicUploadsController } from './uploads.controller.js';
import { UploadsService } from './uploads.service.js';

@Module({
  imports: [FormsModule, MongooseModule.forFeature([{ name: Upload.name, schema: UploadSchema }])],
  controllers: [
    AdminSubmissionsController,
    PublicSubmissionsController,
    AdminInvitesController,
    PublicInvitesController,
    PublicUploadsController,
    AdminUploadsController,
  ],
  providers: [SubmissionsService, UploadsService],
})
export class SubmissionsModule {}
