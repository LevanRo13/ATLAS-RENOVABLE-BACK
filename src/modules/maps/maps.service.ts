import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ROLES } from '../../common/constants/roles';
import type { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import type { CreateMapDto } from './dto/create-map.dto';
import type { UpdateMapDto } from './dto/update-map.dto';
import type { ImportMapDto } from './dto/import-map.dto';

@Injectable()
export class MapsService {
  constructor(private readonly prisma: PrismaService) {}

  async listMaps(user: AuthenticatedUser) {
    const isAdmin =
      user.role === ROLES.ADMIN || user.role === ROLES.SUPERADMIN;

    const maps = await this.prisma.savedMap.findMany({
      where: isAdmin ? undefined : { userId: user.userId },
      orderBy: { updatedAt: 'desc' },
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    return maps.map((map) => this.formatMap(map));
  }

  async getMap(id: string, user: AuthenticatedUser) {
    const map = await this.findAndAuthorize(id, user);
    return this.formatMap(map);
  }

  async createMap(dto: CreateMapDto, user: AuthenticatedUser) {
    const map = await this.prisma.savedMap.create({
      data: {
        userId: user.userId,
        name: dto.name.trim(),
        description: dto.description,
        config: JSON.stringify(dto.config),
        thumbnail: dto.thumbnail,
      },
    });

    return this.formatMap(map);
  }

  async updateMap(id: string, dto: UpdateMapDto, user: AuthenticatedUser) {
    await this.findAndAuthorize(id, user);

    const updated = await this.prisma.savedMap.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.config !== undefined
          ? { config: JSON.stringify(dto.config) }
          : {}),
        ...(dto.thumbnail !== undefined ? { thumbnail: dto.thumbnail } : {}),
      },
    });

    return this.formatMap(updated);
  }

  async deleteMap(id: string, user: AuthenticatedUser) {
    await this.findAndAuthorize(id, user);
    await this.prisma.savedMap.delete({ where: { id } });
    return { deleted: true, id };
  }

  async exportMap(id: string, user: AuthenticatedUser) {
    const map = await this.getMap(id, user);
    return {
      format: 'atlas-cliope-map',
      version: '1.0',
      exportedAt: new Date().toISOString(),
      name: map.name,
      description: map.description,
      config: map.config,
    };
  }

  async importMap(dto: ImportMapDto, user: AuthenticatedUser) {
    return this.createMap(
      {
        name: dto.name,
        description: dto.description,
        config: dto.config,
      },
      user,
    );
  }

  private async findAndAuthorize(id: string, user: AuthenticatedUser) {
    const map = await this.prisma.savedMap.findUnique({
      where: { id },
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    if (!map) {
      throw new NotFoundException(`Saved map "${id}" not found`);
    }

    const isAdmin =
      user.role === ROLES.ADMIN || user.role === ROLES.SUPERADMIN;

    if (!isAdmin && map.userId !== user.userId) {
      throw new ForbiddenException('You do not have access to this map');
    }

    return map;
  }

  private formatMap<T extends { config: string }>(
    map: T,
  ): Omit<T, 'config'> & { config: Record<string, unknown> } {
    let parsedConfig: Record<string, unknown> = {};
    try {
      parsedConfig = JSON.parse(map.config) as Record<string, unknown>;
    } catch {
      parsedConfig = {};
    }

    return {
      ...map,
      config: parsedConfig,
    };
  }
}
