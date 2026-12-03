import { Injectable, PipeTransform } from '@nestjs/common';
import { isValidObjectId } from 'mongoose';
import { validationFailed } from './validation-errors.js';

@Injectable()
export class ParseObjectIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!/^[a-f0-9]{24}$/i.test(value) || !isValidObjectId(value)) {
      throw validationFailed({ id: ['Invalid id'] });
    }
    return value;
  }
}
