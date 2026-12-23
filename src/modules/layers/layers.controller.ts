import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import * as fs from 'fs';
import type { Response } from 'express';
import { LayersService } from './layers.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { CreateLayerDto } from './dto/create-layer.dto';
import { UpdateLayerDto } from './dto/update-layer.dto';
import { QueryLayersDto } from './dto/query-layers.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { ROLES } from '../../common/constants/roles';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../common/decorators/current-user.decorator';

@Controller('layers')
export class LayersController {
  constructor(private readonly layersService: LayersService) {}

  @Get('categories')
  listCategories() {
    return this.layersService.listCategories();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(ROLES.SUPERADMIN, ROLES.ADMIN)
  @Post('categories')
  createCategory(@Body() dto: CreateCategoryDto) {
    return this.layersService.createCategory(dto);
  }

  @Get()
  listLayers(@Query() query: QueryLayersDto) {
    return this.layersService.listLayers(query);
  }

  @Get(':id/metadata')
  getLayerMetadata(@Param('id') id: string) {
    return this.layersService.getLayerMetadata(id);
  }

  @Get(':id/geojson')
  async getLayerGeoJson(
    @Param('id') id: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { absolutePath, fileName } =
      await this.layersService.getLayerGeoJsonPath(id);

    res.setHeader('Content-Type', 'application/geo+json; charset=utf-8');
    res.setHeader('Content-Disposition', `inline; filename="${fileName}"`);

    const stream = fs.createReadStream(absolutePath);
    return new StreamableFile(stream);
  }

  @Get(':id')
  getLayer(@Param('id') id: string) {
    return this.layersService.getLayer(id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(ROLES.SUPERADMIN, ROLES.ADMIN)
  @Post()
  createLayer(
    @Body() dto: CreateLayerDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.layersService.createLayer(dto, user.userId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(ROLES.SUPERADMIN, ROLES.ADMIN)
  @Patch(':id')
  updateLayer(@Param('id') id: string, @Body() dto: UpdateLayerDto) {
    return this.layersService.updateLayer(id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(ROLES.SUPERADMIN, ROLES.ADMIN)
  @Delete(':id')
  deleteLayer(
    @Param('id') id: string,
    @Query('removeFile') removeFile?: string,
  ) {
    return this.layersService.deleteLayer(id, removeFile === 'true');
  }
}
