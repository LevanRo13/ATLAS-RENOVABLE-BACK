import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as fs from 'fs';
import * as XLSX from 'xlsx';
import { PrismaService } from '../../prisma/prisma.service';
import { UploadService } from './upload.service';

jest.mock('fs', () => {
  const actual = jest.requireActual<typeof import('fs')>('fs');
  return {
    ...actual,
    mkdirSync: jest.fn(),
    writeFileSync: jest.fn(),
  };
});

function makeFile(
  originalname: string,
  content: Buffer | string,
  size?: number,
): Express.Multer.File {
  const buffer = Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf-8');
  return {
    originalname,
    buffer,
    size: size ?? buffer.length,
    fieldname: 'file',
    encoding: '7bit',
    mimetype: 'application/octet-stream',
    stream: undefined as never,
    destination: '',
    filename: '',
    path: '',
  };
}

describe('UploadService', () => {
  let service: UploadService;
  const originalMaxFileSize = process.env.MAX_FILE_SIZE;

  const prismaMock = {
    category: {
      findUnique: jest.fn(),
    },
    layer: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    uploadLog: {
      create: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    delete process.env.MAX_FILE_SIZE;

    (fs.mkdirSync as jest.Mock).mockImplementation(() => undefined);
    (fs.writeFileSync as jest.Mock).mockImplementation(() => undefined);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UploadService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = module.get<UploadService>(UploadService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    if (originalMaxFileSize === undefined) {
      delete process.env.MAX_FILE_SIZE;
    } else {
      process.env.MAX_FILE_SIZE = originalMaxFileSize;
    }
  });

  it('rechaza cuando el archivo está ausente', async () => {
    await expect(
      service.processUpload(
        undefined,
        { name: 'Sin archivo', categoryId: 'cat-1' },
        'user-1',
      ),
    ).rejects.toThrow(BadRequestException);

    expect(prismaMock.uploadLog.create).not.toHaveBeenCalled();
  });

  it('rechaza extensión no permitida y registra UploadLog en ERROR', async () => {
    const file = makeFile('script.exe', 'binary-data');

    await expect(
      service.processUpload(
        file,
        { name: 'No válido', categoryId: 'cat-1' },
        'user-1',
      ),
    ).rejects.toThrow(BadRequestException);

    expect(prismaMock.uploadLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'user-1',
        fileName: 'script.exe',
        fileType: 'exe',
        status: 'ERROR',
      }),
    });
  });

  it('rechaza archivo que supera MAX_FILE_SIZE y registra UploadLog en ERROR', async () => {
    process.env.MAX_FILE_SIZE = '100';
    const file = makeFile('grande.geojson', '{"type":"FeatureCollection","features":[]}', 101);

    await expect(
      service.processUpload(
        file,
        { name: 'Grande', categoryId: 'cat-1' },
        'user-1',
      ),
    ).rejects.toThrow(BadRequestException);

    expect(prismaMock.uploadLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        fileName: 'grande.geojson',
        status: 'ERROR',
      }),
    });
  });

  it('rechaza JSON inválido y registra UploadLog en ERROR', async () => {
    prismaMock.category.findUnique.mockResolvedValue({
      id: 'cat-1',
      slug: 'solar',
    });
    const file = makeFile('roto.geojson', '{invalido');

    await expect(
      service.processUpload(
        file,
        { name: 'JSON Roto', categoryId: 'cat-1' },
        'user-1',
      ),
    ).rejects.toThrow(BadRequestException);

    expect(prismaMock.uploadLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        status: 'ERROR',
        errorMessage: 'Invalid JSON/GeoJSON file',
      }),
    });
  });

  it('rechaza GeoJSON que no es FeatureCollection y registra ERROR', async () => {
    prismaMock.category.findUnique.mockResolvedValue({
      id: 'cat-1',
      slug: 'solar',
    });
    const file = makeFile(
      'feature-suelto.geojson',
      JSON.stringify({ type: 'Feature', geometry: null, properties: {} }),
    );

    await expect(
      service.processUpload(
        file,
        { name: 'No FeatureCollection', categoryId: 'cat-1' },
        'user-1',
      ),
    ).rejects.toThrow(BadRequestException);

    expect(prismaMock.uploadLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        status: 'ERROR',
        errorMessage: 'GeoJSON must be a valid FeatureCollection',
      }),
    });
  });

  it('lanza NotFoundException si la categoría no existe y registra ERROR', async () => {
    prismaMock.category.findUnique.mockResolvedValue(null);
    const file = makeFile(
      'ok.geojson',
      JSON.stringify({ type: 'FeatureCollection', features: [] }),
    );

    await expect(
      service.processUpload(
        file,
        { name: 'Sin cat', categoryId: 'cat-missing' },
        'user-1',
      ),
    ).rejects.toThrow(NotFoundException);

    expect(prismaMock.uploadLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        status: 'ERROR',
      }),
    });
  });

  it('procesa .geojson válido, crea capa con metadata y registra UploadLog en SUCCESS', async () => {
    prismaMock.category.findUnique.mockResolvedValue({
      id: 'cat-1',
      slug: 'solar',
    });
    prismaMock.layer.findUnique.mockResolvedValue(null);
    prismaMock.layer.create.mockResolvedValue({
      id: 'layer-10',
      slug: 'estaciones-solares',
      featureCount: 2,
    });

    const geojson = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [-68.8, -32.9] },
          properties: { nombre: 'Mendoza', potencia: 10 },
        },
        {
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [-69.0, -33.1] },
          properties: { nombre: 'Luján', potencia: 20 },
        },
      ],
    };
    const file = makeFile('estaciones.geojson', JSON.stringify(geojson));

    const result = await service.processUpload(
      file,
      { name: 'Estaciones Solares', categoryId: 'cat-1', year: 2026 },
      'user-admin',
    );

    expect(result.id).toBe('layer-10');
    expect(fs.writeFileSync).toHaveBeenCalledTimes(1);

    const layerCreate = prismaMock.layer.create.mock.calls[0][0];
    expect(layerCreate.data.featureCount).toBe(2);
    expect(JSON.parse(layerCreate.data.metadata.create.bbox)).toEqual([
      -69.0, -33.1, -68.8, -32.9,
    ]);
    expect(JSON.parse(layerCreate.data.metadata.create.attributes)).toEqual({
      nombre: 'string',
      potencia: 'number',
    });
    expect(JSON.parse(layerCreate.data.metadata.create.stats)).toEqual({
      potencia: { min: 10, max: 20, avg: 15, count: 2 },
    });

    expect(prismaMock.uploadLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'user-admin',
        fileName: 'estaciones.geojson',
        fileType: 'geojson',
        status: 'SUCCESS',
        featuresCount: 2,
        generatedLayerId: 'layer-10',
      }),
    });
  });

  it('convierte CSV con columnas en español (latitud/longitud) a GeoJSON Point y calcula stats', async () => {
    prismaMock.category.findUnique.mockResolvedValue({
      id: 'cat-1',
      slug: 'solar',
    });
    prismaMock.layer.findUnique.mockResolvedValue(null);
    prismaMock.layer.create.mockResolvedValue({
      id: 'layer-csv',
      slug: 'parques-csv',
      featureCount: 2,
    });

    const csv = [
      'nombre,latitud,longitud,potencia',
      'Parque Norte,-32.5,-68.5,12',
      'Parque Sur,-33.5,-69.5,18',
      'Fila Inválida,999,-68.0,50',
    ].join('\n');
    const file = makeFile('parques.csv', csv);

    await service.processUpload(
      file,
      { name: 'Parques CSV', categoryId: 'cat-1' },
      'user-admin',
    );

    const writtenContent = (fs.writeFileSync as jest.Mock).mock.calls[0][1] as string;
    const parsed = JSON.parse(writtenContent);

    expect(parsed.type).toBe('FeatureCollection');
    expect(parsed.features).toHaveLength(2);
    expect(parsed.features[0]).toEqual({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [-68.5, -32.5] },
      properties: { nombre: 'Parque Norte', potencia: 12 },
    });

    const layerCreate = prismaMock.layer.create.mock.calls[0][0];
    expect(JSON.parse(layerCreate.data.metadata.create.bbox)).toEqual([
      -69.5, -33.5, -68.5, -32.5,
    ]);
    expect(JSON.parse(layerCreate.data.metadata.create.stats)).toEqual({
      potencia: { min: 12, max: 18, avg: 15, count: 2 },
    });
    expect(prismaMock.uploadLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        fileType: 'csv',
        status: 'SUCCESS',
        featuresCount: 2,
      }),
    });
  });

  it('convierte XLSX con columnas lat/lon a GeoJSON Point y calcula bbox/stats', async () => {
    prismaMock.category.findUnique.mockResolvedValue({
      id: 'cat-2',
      slug: 'eolica',
    });
    prismaMock.layer.findUnique.mockResolvedValue(null);
    prismaMock.layer.create.mockResolvedValue({
      id: 'layer-xlsx',
      slug: 'molinos-xlsx',
      featureCount: 2,
    });

    const worksheet = XLSX.utils.json_to_sheet([
      { estacion: 'A', lat: -32.1, lon: -68.2, viento: 8 },
      { estacion: 'B', lat: -32.9, lon: -68.8, viento: 12 },
    ]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Datos');
    const xlsxBuffer = XLSX.write(workbook, {
      type: 'buffer',
      bookType: 'xlsx',
    }) as Buffer;

    const file = makeFile('molinos.xlsx', xlsxBuffer);

    await service.processUpload(
      file,
      { name: 'Molinos XLSX', categoryId: 'cat-2' },
      'user-admin',
    );

    const layerCreate = prismaMock.layer.create.mock.calls[0][0];
    expect(layerCreate.data.featureCount).toBe(2);
    expect(JSON.parse(layerCreate.data.metadata.create.bbox)).toEqual([
      -68.8, -32.9, -68.2, -32.1,
    ]);
    expect(JSON.parse(layerCreate.data.metadata.create.attributes)).toEqual({
      estacion: 'string',
      viento: 'number',
    });
    expect(JSON.parse(layerCreate.data.metadata.create.stats)).toEqual({
      viento: { min: 8, max: 12, avg: 10, count: 2 },
    });
    expect(prismaMock.uploadLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        fileType: 'xlsx',
        status: 'SUCCESS',
        featuresCount: 2,
      }),
    });
  });
});
