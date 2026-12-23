import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import * as XLSX from 'xlsx';
import { PrismaService } from '../../prisma/prisma.service';
import { slugify } from '../layers/layers.service';
import type { UploadLayerDto } from './dto/upload-layer.dto';

interface GeoJsonFeature {
  type: 'Feature';
  geometry: {
    type: string;
    coordinates: unknown;
  } | null;
  properties: Record<string, unknown>;
}

interface GeoJsonCollection {
  type: 'FeatureCollection';
  features: GeoJsonFeature[];
}

const DEFAULT_MAX_FILE_SIZE = 50 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set(['.geojson', '.json', '.csv', '.xlsx', '.xls']);
const LAT_CANDIDATES = ['lat', 'latitude', 'latitud', 'y'];
const LON_CANDIDATES = ['lon', 'lng', 'longitude', 'longitud', 'x'];

@Injectable()
export class UploadService {
  constructor(private readonly prisma: PrismaService) {}

  async processUpload(
    file: Express.Multer.File | undefined,
    dto: UploadLayerDto,
    userId: string,
  ) {
    if (!file) {
      throw new BadRequestException('File is required');
    }

    const ext = path.extname(file.originalname).toLowerCase();
    const maxFileSize =
      Number(process.env.MAX_FILE_SIZE) || DEFAULT_MAX_FILE_SIZE;

    try {
      if (file.size > maxFileSize) {
        throw new BadRequestException(
          `File exceeds maximum allowed size (${maxFileSize} bytes)`,
        );
      }

      if (!ALLOWED_EXTENSIONS.has(ext)) {
        throw new BadRequestException(
          `Unsupported file extension "${ext}". Allowed: ${Array.from(ALLOWED_EXTENSIONS).join(', ')}`,
        );
      }

      const category = await this.prisma.category.findUnique({
        where: { id: dto.categoryId },
      });

      if (!category) {
        throw new NotFoundException(`Category "${dto.categoryId}" not found`);
      }

      const collection =
        ext === '.geojson' || ext === '.json'
          ? this.parseGeoJson(file.buffer)
          : this.parseTabularToGeoJson(file.buffer, dto.latColumn, dto.lonColumn);

      if (collection.features.length === 0) {
        throw new BadRequestException('No valid geographic features found');
      }

      const metadata = this.extractMetadata(collection);
      const uniqueSlug = await this.buildUniqueSlug(dto.name);
      const relativeDir = path.posix.join('data', 'layers', category.slug);
      const absoluteDir = path.resolve(process.cwd(), relativeDir);
      fs.mkdirSync(absoluteDir, { recursive: true });

      const relativeFilePath = path.posix.join(
        relativeDir,
        `${uniqueSlug}.geojson`,
      );
      const absoluteFilePath = path.resolve(process.cwd(), relativeFilePath);
      const content = JSON.stringify(collection);
      fs.writeFileSync(absoluteFilePath, content, 'utf-8');

      const layer = await this.prisma.layer.create({
        data: {
          name: dto.name.trim(),
          slug: uniqueSlug,
          description: dto.description,
          filePath: relativeFilePath,
          fileSize: Buffer.byteLength(content, 'utf-8'),
          featureCount: collection.features.length,
          categoryId: category.id,
          uploadedBy: userId,
          metadata: {
            create: {
              bbox: metadata.bbox ? JSON.stringify(metadata.bbox) : null,
              projection: 'EPSG:4326',
              geometryType: metadata.geometryType,
              source: dto.source ?? file.originalname,
              year: dto.year,
              attributes: JSON.stringify(metadata.attributes),
              stats: JSON.stringify(metadata.stats),
            },
          },
        },
        include: {
          category: true,
          metadata: true,
        },
      });

      await this.prisma.uploadLog.create({
        data: {
          userId,
          fileName: file.originalname,
          fileSize: file.size,
          fileType: ext.replace('.', ''),
          status: 'SUCCESS',
          featuresCount: collection.features.length,
          generatedLayerId: layer.id,
        },
      });

      return layer;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown upload error';

      await this.prisma.uploadLog.create({
        data: {
          userId,
          fileName: file.originalname,
          fileSize: file.size,
          fileType: ext.replace('.', '') || 'unknown',
          status: 'ERROR',
          errorMessage,
        },
      });

      throw error;
    }
  }

  async listLogs(limit = 50) {
    const numericLimit = Number.isFinite(limit) ? Math.trunc(limit) : 50;
    const safeLimit = Math.min(Math.max(numericLimit, 1), 200);
    return this.prisma.uploadLog.findMany({
      take: safeLimit,
      orderBy: { uploadedAt: 'desc' },
      include: {
        user: {
          select: { id: true, name: true, email: true, role: true },
        },
      },
    });
  }

  private parseGeoJson(buffer: Buffer): GeoJsonCollection {
    let parsed: unknown;
    try {
      parsed = JSON.parse(buffer.toString('utf-8'));
    } catch {
      throw new BadRequestException('Invalid JSON/GeoJSON file');
    }

    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      (parsed as { type?: unknown }).type !== 'FeatureCollection' ||
      !Array.isArray((parsed as { features?: unknown }).features)
    ) {
      throw new BadRequestException(
        'GeoJSON must be a valid FeatureCollection',
      );
    }

    const features = (parsed as { features: unknown[] }).features.filter(
      (f): f is GeoJsonFeature =>
        typeof f === 'object' &&
        f !== null &&
        (f as { type?: unknown }).type === 'Feature',
    );

    return {
      type: 'FeatureCollection',
      features: features.map((f) => ({
        type: 'Feature',
        geometry: f.geometry ?? null,
        properties: f.properties ?? {},
      })),
    };
  }

  private parseTabularToGeoJson(
    buffer: Buffer,
    latColumn?: string,
    lonColumn?: string,
  ): GeoJsonCollection {
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      throw new BadRequestException('Spreadsheet contains no sheets');
    }

    const sheet = workbook.Sheets[firstSheetName];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
      defval: null,
    });

    if (rows.length === 0) {
      throw new BadRequestException('Spreadsheet contains no data rows');
    }

    const headers = Object.keys(rows[0]);
    const latKey = this.findColumn(headers, latColumn, LAT_CANDIDATES);
    const lonKey = this.findColumn(headers, lonColumn, LON_CANDIDATES);

    if (!latKey || !lonKey) {
      throw new BadRequestException(
        'Could not detect latitude/longitude columns. Provide latColumn and lonColumn.',
      );
    }

    const features: GeoJsonFeature[] = [];
    for (const row of rows) {
      const lat = this.toNumber(row[latKey]);
      const lon = this.toNumber(row[lonKey]);

      if (
        lat === null ||
        lon === null ||
        lat < -90 ||
        lat > 90 ||
        lon < -180 ||
        lon > 180
      ) {
        continue;
      }

      const properties: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(row)) {
        if (key === latKey || key === lonKey) continue;
        properties[key] = value;
      }

      features.push({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [lon, lat],
        },
        properties,
      });
    }

    return {
      type: 'FeatureCollection',
      features,
    };
  }

  private extractMetadata(collection: GeoJsonCollection) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let hasCoords = false;

    const geometryTypes = new Set<string>();
    const attributes: Record<string, string> = {};
    const numericAccumulators: Record<
      string,
      { min: number; max: number; sum: number; count: number }
    > = {};

    const visitCoords = (coords: unknown) => {
      if (!Array.isArray(coords)) return;
      if (
        coords.length >= 2 &&
        typeof coords[0] === 'number' &&
        typeof coords[1] === 'number'
      ) {
        const [x, y] = coords as [number, number];
        if (Number.isFinite(x) && Number.isFinite(y)) {
          hasCoords = true;
          minX = Math.min(minX, x);
          minY = Math.min(minY, y);
          maxX = Math.max(maxX, x);
          maxY = Math.max(maxY, y);
        }
        return;
      }
      for (const item of coords) {
        visitCoords(item);
      }
    };

    for (const feature of collection.features) {
      if (feature.geometry?.type) {
        geometryTypes.add(feature.geometry.type);
        visitCoords(feature.geometry.coordinates);
      }

      for (const [key, value] of Object.entries(feature.properties ?? {})) {
        if (value === null || value === undefined) continue;

        const valType = typeof value;
        if (!attributes[key]) {
          attributes[key] = valType;
        }

        if (typeof value === 'number' && Number.isFinite(value)) {
          const current = numericAccumulators[key] ?? {
            min: value,
            max: value,
            sum: 0,
            count: 0,
          };
          current.min = Math.min(current.min, value);
          current.max = Math.max(current.max, value);
          current.sum += value;
          current.count += 1;
          numericAccumulators[key] = current;
        }
      }
    }

    const stats: Record<
      string,
      { min: number; max: number; avg: number; count: number }
    > = {};
    for (const [key, acc] of Object.entries(numericAccumulators)) {
      stats[key] = {
        min: acc.min,
        max: acc.max,
        avg: Number((acc.sum / acc.count).toFixed(4)),
        count: acc.count,
      };
    }

    const geometryType =
      geometryTypes.size === 1
        ? Array.from(geometryTypes)[0]
        : geometryTypes.size > 1
          ? 'Mixed'
          : null;

    return {
      bbox: hasCoords ? [minX, minY, maxX, maxY] : null,
      geometryType,
      attributes,
      stats,
    };
  }

  private findColumn(
    headers: string[],
    explicit: string | undefined,
    candidates: string[],
  ): string | undefined {
    if (explicit) {
      const exact = headers.find(
        (h) => h.toLowerCase() === explicit.trim().toLowerCase(),
      );
      if (exact) return exact;
    }

    return headers.find((h) => candidates.includes(h.trim().toLowerCase()));
  }

  private toNumber(value: unknown): number | null {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value;
    }
    if (typeof value === 'string') {
      const normalized = value.trim().replace(',', '.');
      if (!normalized) return null;
      const parsed = Number(normalized);
      return Number.isFinite(parsed) ? parsed : null;
    }
    return null;
  }

  private async buildUniqueSlug(name: string): Promise<string> {
    const base = slugify(name) || `layer-${Date.now()}`;
    const existing = await this.prisma.layer.findUnique({
      where: { slug: base },
      select: { id: true },
    });

    if (!existing) {
      return base;
    }

    return `${base}-${Date.now().toString(36)}`;
  }
}
