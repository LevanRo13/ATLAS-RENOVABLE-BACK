import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../../prisma/prisma.service';
import type { CreateCategoryDto } from './dto/create-category.dto';
import type { CreateLayerDto } from './dto/create-layer.dto';
import type { UpdateLayerDto } from './dto/update-layer.dto';
import type { QueryLayersDto } from './dto/query-layers.dto';

export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

@Injectable()
export class LayersService {
  private readonly dataRoot = path.resolve(process.cwd(), 'data');

  constructor(private readonly prisma: PrismaService) {}

  async listCategories() {
    return this.prisma.category.findMany({
      orderBy: [{ order: 'asc' }, { name: 'asc' }],
      include: {
        _count: {
          select: { layers: true },
        },
      },
    });
  }

  async createCategory(dto: CreateCategoryDto) {
    const slug = slugify(dto.slug || dto.name);
    if (!slug) {
      throw new BadRequestException('Invalid category name/slug');
    }

    const existing = await this.prisma.category.findFirst({
      where: {
        OR: [{ name: dto.name.trim() }, { slug }],
      },
    });

    if (existing) {
      throw new ConflictException(
        'A category with that name or slug already exists',
      );
    }

    return this.prisma.category.create({
      data: {
        name: dto.name.trim(),
        slug,
        icon: dto.icon,
        color: dto.color,
        order: dto.order ?? 0,
      },
    });
  }

  async listLayers(query: QueryLayersDto = {}) {
    const where: Record<string, unknown> = {};

    if (query.categoryId) {
      where.categoryId = query.categoryId;
    }

    if (query.categorySlug) {
      where.category = { slug: query.categorySlug };
    }

    if (typeof query.visible === 'boolean') {
      where.visible = query.visible;
    }

    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { name: { contains: term } },
        { description: { contains: term } },
        { slug: { contains: term.toLowerCase() } },
      ];
    }

    return this.prisma.layer.findMany({
      where,
      orderBy: [{ zIndex: 'asc' }, { name: 'asc' }],
      include: {
        category: true,
        metadata: true,
      },
    });
  }

  async getLayer(idOrSlug: string) {
    const layer = await this.prisma.layer.findFirst({
      where: {
        OR: [{ id: idOrSlug }, { slug: idOrSlug }],
      },
      include: {
        category: true,
        metadata: true,
      },
    });

    if (!layer) {
      throw new NotFoundException(`Layer "${idOrSlug}" not found`);
    }

    return layer;
  }

  async createLayer(dto: CreateLayerDto, uploadedBy?: string) {
    const category = await this.prisma.category.findUnique({
      where: { id: dto.categoryId },
    });

    if (!category) {
      throw new NotFoundException(`Category "${dto.categoryId}" not found`);
    }

    const baseSlug = slugify(dto.slug || dto.name);
    if (!baseSlug) {
      throw new BadRequestException('Invalid layer name/slug');
    }

    const existing = await this.prisma.layer.findUnique({
      where: { slug: baseSlug },
    });

    if (existing) {
      throw new ConflictException(`Layer slug "${baseSlug}" already exists`);
    }

    const safeFilePath = this.normalizeAndValidateDataPath(dto.filePath);

    return this.prisma.layer.create({
      data: {
        name: dto.name.trim(),
        slug: baseSlug,
        description: dto.description,
        categoryId: dto.categoryId,
        filePath: safeFilePath,
        fileSize: dto.fileSize,
        featureCount: dto.featureCount ?? 0,
        visible: dto.visible ?? false,
        opacity: dto.opacity ?? 1.0,
        zIndex: dto.zIndex ?? 1,
        styleType: dto.styleType ?? 'graduated',
        colorScheme: dto.colorScheme ?? 'YlOrRd',
        uploadedBy,
      },
      include: {
        category: true,
        metadata: true,
      },
    });
  }

  async updateLayer(id: string, dto: UpdateLayerDto) {
    await this.getLayer(id);

    if (dto.categoryId) {
      const category = await this.prisma.category.findUnique({
        where: { id: dto.categoryId },
      });
      if (!category) {
        throw new NotFoundException(`Category "${dto.categoryId}" not found`);
      }
    }

    return this.prisma.layer.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId } : {}),
        ...(dto.visible !== undefined ? { visible: dto.visible } : {}),
        ...(dto.opacity !== undefined ? { opacity: dto.opacity } : {}),
        ...(dto.zIndex !== undefined ? { zIndex: dto.zIndex } : {}),
        ...(dto.styleType !== undefined ? { styleType: dto.styleType } : {}),
        ...(dto.colorScheme !== undefined
          ? { colorScheme: dto.colorScheme }
          : {}),
      },
      include: {
        category: true,
        metadata: true,
      },
    });
  }

  async deleteLayer(id: string, removeFile = false) {
    const layer = await this.getLayer(id);

    await this.prisma.layer.delete({ where: { id: layer.id } });

    if (removeFile) {
      const resolved = this.resolveLayerFile(layer.filePath);
      if (fs.existsSync(resolved)) {
        fs.unlinkSync(resolved);
      }
    }

    return { deleted: true, id: layer.id };
  }

  async getLayerMetadata(idOrSlug: string) {
    const layer = await this.getLayer(idOrSlug);
    if (!layer.metadata) {
      return {
        layerId: layer.id,
        attributes: {},
        stats: null,
        bbox: null,
        projection: 'EPSG:4326',
        geometryType: null,
      };
    }

    return {
      ...layer.metadata,
      attributes: this.safeParseJson(layer.metadata.attributes, {}),
      stats: layer.metadata.stats
        ? this.safeParseJson(layer.metadata.stats, null)
        : null,
      bbox: layer.metadata.bbox
        ? this.safeParseJson(layer.metadata.bbox, null)
        : null,
    };
  }

  async getLayerGeoJsonPath(idOrSlug: string): Promise<{
    absolutePath: string;
    fileName: string;
    layerId: string;
  }> {
    const layer = await this.getLayer(idOrSlug);
    const absolutePath = this.resolveLayerFile(layer.filePath);

    if (!fs.existsSync(absolutePath)) {
      throw new NotFoundException(
        `GeoJSON file for layer "${layer.slug}" is missing on disk`,
      );
    }

    return {
      absolutePath,
      fileName: `${layer.slug}.geojson`,
      layerId: layer.id,
    };
  }

  resolveLayerFile(filePath: string): string {
    const normalized = this.normalizeAndValidateDataPath(filePath);
    return path.resolve(process.cwd(), normalized);
  }

  normalizeAndValidateDataPath(filePath: string): string {
    const cleaned = filePath.replace(/\\/g, '/').replace(/^\/+/, '');
    const absolute = path.resolve(process.cwd(), cleaned);

    if (!absolute.startsWith(this.dataRoot + path.sep)) {
      throw new BadRequestException(
        'Layer file path must reside inside the data directory',
      );
    }

    return cleaned;
  }

  private safeParseJson<T>(raw: string, fallback: T): T {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }
}
