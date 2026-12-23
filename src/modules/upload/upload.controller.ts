import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { UploadService } from './upload.service';
import { UploadLayerDto } from './dto/upload-layer.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { ROLES } from '../../common/constants/roles';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../common/decorators/current-user.decorator';

@Controller('upload')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(ROLES.SUPERADMIN, ROLES.ADMIN)
export class UploadController {
  constructor(private readonly uploadService: UploadService) {}

  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: {
        fileSize: 50 * 1024 * 1024,
      },
    }),
  )
  uploadLayer(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UploadLayerDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.uploadService.processUpload(file, dto, user.userId);
  }

  @Get('logs')
  listLogs(@Query('limit') limit?: string) {
    const parsed = limit !== undefined ? Number(limit) : 50;
    return this.uploadService.listLogs(
      Number.isFinite(parsed) ? parsed : 50,
    );
  }
}
