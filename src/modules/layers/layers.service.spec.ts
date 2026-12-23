import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../../prisma/prisma.service';
import { LayersService, slugify } from './layers.service';

jest.mock('fs', () => {
  const actual = jest.requireActual<typeof import('fs')>('fs');
  return {
    ...actual,
    existsSync: jest.fn(),
    unlinkSync: jest.fn(),
  };
});

describe('slugify', () => {
  it('convierte acentos, espacios y caracteres especiales en slug', () => {
    expect(slugify('Energía Solar — Mendoza 2026!')).toBe(
      'energia-solar-mendoza-2026',
    );
    expect(slugify('  Áreas   Protegidas / Río Atuel  ')).toBe(
      'areas-protegidas-rio-atuel',
    );
    expect(slugify('***')).toBe('');
  });
});

describe('LayersService', () => {
  let service: LayersService;

  const prismaMock = {
    category: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    layer: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LayersService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = module.get<LayersService>(LayersService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('normalizeAndValidateDataPath', () => {
    it('acepta rutas relativas válidas dentro de data/', () => {
      expect(
        service.normalizeAndValidateDataPath('data/layers/solar/parques.geojson'),
      ).toBe('data/layers/solar/parques.geojson');
      expect(
        service.normalizeAndValidateDataPath('data\\layers\\eolica\\sitios.geojson'),
      ).toBe('data/layers/eolica/sitios.geojson');
    });

    it('bloquea intentos de path traversal fuera de data/', () => {
      expect(() =>
        service.normalizeAndValidateDataPath('../../.env'),
      ).toThrow(BadRequestException);
      expect(() =>
        service.normalizeAndValidateDataPath('data/../.env'),
      ).toThrow(BadRequestException);
      expect(() =>
        service.normalizeAndValidateDataPath('data-other/secret.geojson'),
      ).toThrow(BadRequestException);
    });

    it('bloquea rutas absolutas fuera de data/', () => {
      const outsidePath =
        process.platform === 'win32'
          ? 'C:\\Windows\\System32\\drivers\\etc\\hosts'
          : '/etc/passwd';

      expect(() => service.normalizeAndValidateDataPath(outsidePath)).toThrow(
        BadRequestException,
      );
    });
  });

  describe('categorías', () => {
    it('lista categorías ordenadas', async () => {
      prismaMock.category.findMany.mockResolvedValue([
        { id: 'cat-1', name: 'Solar', slug: 'solar', _count: { layers: 2 } },
      ]);

      const result = await service.listCategories();

      expect(result).toHaveLength(1);
      expect(prismaMock.category.findMany).toHaveBeenCalled();
    });

    it('crea categoría generando slug automáticamente', async () => {
      prismaMock.category.findFirst.mockResolvedValue(null);
      prismaMock.category.create.mockResolvedValue({
        id: 'cat-1',
        name: 'Energía Eólica',
        slug: 'energia-eolica',
        order: 1,
      });

      const result = await service.createCategory({
        name: ' Energía Eólica ',
        order: 1,
      });

      expect(prismaMock.category.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          name: 'Energía Eólica',
          slug: 'energia-eolica',
          order: 1,
        }),
      });
      expect(result.slug).toBe('energia-eolica');
    });

    it('lanza ConflictException si ya existe categoría con mismo nombre o slug', async () => {
      prismaMock.category.findFirst.mockResolvedValue({
        id: 'cat-existing',
        name: 'Solar',
        slug: 'solar',
      });

      await expect(service.createCategory({ name: 'Solar' })).rejects.toThrow(
        ConflictException,
      );
      expect(prismaMock.category.create).not.toHaveBeenCalled();
    });
  });

  describe('capas CRUD', () => {
    it('crea una capa válida dentro de una categoría existente', async () => {
      prismaMock.category.findUnique.mockResolvedValue({
        id: 'cat-1',
        slug: 'solar',
      });
      prismaMock.layer.findUnique.mockResolvedValue(null);
      prismaMock.layer.create.mockResolvedValue({
        id: 'layer-1',
        name: 'Radiación Solar',
        slug: 'radiacion-solar',
        filePath: 'data/layers/solar/radiacion.geojson',
      });

      const result = await service.createLayer(
        {
          name: 'Radiación Solar',
          categoryId: 'cat-1',
          filePath: 'data/layers/solar/radiacion.geojson',
        },
        'user-admin',
      );

      expect(prismaMock.layer.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            name: 'Radiación Solar',
            slug: 'radiacion-solar',
            categoryId: 'cat-1',
            filePath: 'data/layers/solar/radiacion.geojson',
            uploadedBy: 'user-admin',
          }),
        }),
      );
      expect(result.id).toBe('layer-1');
    });

    it('lanza NotFoundException al crear capa con categoría inexistente', async () => {
      prismaMock.category.findUnique.mockResolvedValue(null);

      await expect(
        service.createLayer({
          name: 'Capa',
          categoryId: 'missing-cat',
          filePath: 'data/layers/test.geojson',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('lanza ConflictException si el slug de capa ya existe', async () => {
      prismaMock.category.findUnique.mockResolvedValue({ id: 'cat-1' });
      prismaMock.layer.findUnique.mockResolvedValue({
        id: 'layer-existing',
        slug: 'radiacion-solar',
      });

      await expect(
        service.createLayer({
          name: 'Radiación Solar',
          categoryId: 'cat-1',
          filePath: 'data/layers/solar/radiacion.geojson',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('lanza NotFoundException si la capa no existe en getLayer', async () => {
      prismaMock.layer.findFirst.mockResolvedValue(null);

      await expect(service.getLayer('inexistente')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('actualiza una capa existente', async () => {
      prismaMock.layer.findFirst.mockResolvedValue({
        id: 'layer-1',
        slug: 'capa-1',
      });
      prismaMock.layer.update.mockResolvedValue({
        id: 'layer-1',
        name: 'Capa Actualizada',
        visible: true,
      });

      const result = await service.updateLayer('layer-1', {
        name: ' Capa Actualizada ',
        visible: true,
      });

      expect(prismaMock.layer.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'layer-1' },
          data: { name: 'Capa Actualizada', visible: true },
        }),
      );
      expect(result.name).toBe('Capa Actualizada');
    });

    it('elimina una capa y borra su archivo en disco cuando removeFile=true', async () => {
      prismaMock.layer.findFirst.mockResolvedValue({
        id: 'layer-1',
        slug: 'capa-1',
        filePath: 'data/layers/solar/capa-1.geojson',
      });
      prismaMock.layer.delete.mockResolvedValue({ id: 'layer-1' });
      const existsSpy = (fs.existsSync as jest.Mock).mockReturnValue(true);
      const unlinkSpy = (fs.unlinkSync as jest.Mock).mockImplementation(() => {});

      const result = await service.deleteLayer('layer-1', true);

      expect(prismaMock.layer.delete).toHaveBeenCalledWith({
        where: { id: 'layer-1' },
      });
      expect(existsSpy).toHaveBeenCalledWith(
        path.resolve(process.cwd(), 'data/layers/solar/capa-1.geojson'),
      );
      expect(unlinkSpy).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ deleted: true, id: 'layer-1' });
    });
  });

  describe('getLayerMetadata', () => {
    it('parsea attributes, stats y bbox cuando son JSON válido', async () => {
      prismaMock.layer.findFirst.mockResolvedValue({
        id: 'layer-1',
        slug: 'capa-1',
        metadata: {
          layerId: 'layer-1',
          attributes: '{"potencia":"number","nombre":"string"}',
          stats: '{"potencia":{"min":10,"max":50,"avg":30,"count":2}}',
          bbox: '[-69,-33,-68,-32]',
          projection: 'EPSG:4326',
          geometryType: 'Point',
        },
      });

      const result = await service.getLayerMetadata('layer-1');

      expect(result.attributes).toEqual({
        potencia: 'number',
        nombre: 'string',
      });
      expect(result.stats).toEqual({
        potencia: { min: 10, max: 50, avg: 30, count: 2 },
      });
      expect(result.bbox).toEqual([-69, -33, -68, -32]);
    });

    it('devuelve fallbacks seguros cuando el JSON almacenado es inválido', async () => {
      prismaMock.layer.findFirst.mockResolvedValue({
        id: 'layer-1',
        slug: 'capa-1',
        metadata: {
          layerId: 'layer-1',
          attributes: '{json-invalido',
          stats: 'no-es-json',
          bbox: '[1,2,',
          projection: 'EPSG:4326',
          geometryType: 'Point',
        },
      });

      const result = await service.getLayerMetadata('layer-1');

      expect(result.attributes).toEqual({});
      expect(result.stats).toBeNull();
      expect(result.bbox).toBeNull();
    });

    it('devuelve metadata por defecto cuando la capa no tiene registro de metadata', async () => {
      prismaMock.layer.findFirst.mockResolvedValue({
        id: 'layer-2',
        slug: 'sin-meta',
        metadata: null,
      });

      const result = await service.getLayerMetadata('layer-2');

      expect(result).toEqual({
        layerId: 'layer-2',
        attributes: {},
        stats: null,
        bbox: null,
        projection: 'EPSG:4326',
        geometryType: null,
      });
    });
  });
});
