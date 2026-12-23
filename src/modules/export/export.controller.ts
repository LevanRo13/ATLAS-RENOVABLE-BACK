import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import * as fs from 'fs';
import type { Response } from 'express';
import { ExportService } from './export.service';
import { ExportMapImageDto } from './dto/export-map-image.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { slugify } from '../layers/layers.service';

@Controller('export')
export class ExportController {
  constructor(private readonly exportService: ExportService) {}

  @Get('layer/:id/geojson')
  async downloadLayerGeoJson(
    @Param('id') id: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { absolutePath, fileName } =
      await this.exportService.getLayerGeoJsonForDownload(id);

    res.setHeader('Content-Type', 'application/geo+json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);

    const stream = fs.createReadStream(absolutePath);
    return new StreamableFile(stream);
  }

  @UseGuards(JwtAuthGuard)
  @Post('image')
  async exportImage(
    @Body() dto: ExportMapImageDto,
    @Res() res: Response,
  ) {
    const { buffer, contentType, extension } =
      await this.exportService.renderMapImage(dto);
    const baseName = slugify(dto.title || 'atlas-map') || 'atlas-map';

    res.setHeader('Content-Type', contentType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${baseName}.${extension}"`,
    );
    res.send(buffer);
  }
}
