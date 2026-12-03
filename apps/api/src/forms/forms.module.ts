import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Invite, InviteSchema } from '../submissions/invite.schema.js';
import { Submission, SubmissionSchema } from '../submissions/submission.schema.js';
import { AdminFormsController } from './admin-forms.controller.js';
import { FormsService } from './forms.service.js';
import { PublicFormsController } from './public-forms.controller.js';
import { FormVersion, FormVersionSchema } from './schemas/form-version.schema.js';
import { Form, FormSchema } from './schemas/form.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Form.name, schema: FormSchema },
      { name: FormVersion.name, schema: FormVersionSchema },
      { name: Submission.name, schema: SubmissionSchema },
      { name: Invite.name, schema: InviteSchema },
    ]),
  ],
  controllers: [AdminFormsController, PublicFormsController],
  providers: [FormsService],
  exports: [FormsService, MongooseModule],
})
export class FormsModule {}
