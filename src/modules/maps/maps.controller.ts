import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { MapsService } from './maps.service';
import { CreateMapDto } from './dto/create-map.dto';
import { UpdateMapDto } from './dto/update-map.dto';
import { ImportMapDto } from './dto/import-map.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { slugify } from '../layers/layers.service';

@Controller('maps')
@UseGuards(JwtAuthGuard)
export class MapsController {
  constructor(private readonly mapsService: MapsService) {}

  @Get()
  listMaps(@CurrentUser() user: AuthenticatedUser) {
    return this.mapsService.listMaps(user);
  }

  @Post()
  createMap(
    @Body() dto: CreateMapDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.mapsService.createMap(dto, user);
  }

  @Post('import')
  importMap(
    @Body() dto: ImportMapDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.mapsService.importMap(dto, user);
  }

  @Get(':id/export')
  async exportMap(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Res() res: Response,
  ) {
    const payload = await this.mapsService.exportMap(id, user);
    const fileName = `${slugify(payload.name) || 'atlas-map'}.atlas.json`;

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(JSON.stringify(payload, null, 2));
  }

  @Get(':id')
  getMap(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.mapsService.getMap(id, user);
  }

  @Patch(':id')
  updateMap(
    @Param('id') id: string,
    @Body() dto: UpdateMapDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.mapsService.updateMap(id, dto, user);
  }

  @Delete(':id')
  deleteMap(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.mapsService.deleteMap(id, user);
  }
}
