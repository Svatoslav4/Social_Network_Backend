import { Module } from '@nestjs/common';
import { UploadsController } from './updloads.controller.js';

@Module({ controllers: [UploadsController] })
export class UploadsModule {}