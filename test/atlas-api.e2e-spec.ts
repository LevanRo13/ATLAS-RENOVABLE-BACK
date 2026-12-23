import { createClient } from '@libsql/client';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { ROLES } from '../src/common/constants/roles';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { ExportService } from '../src/modules/export/export.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Atlas CLIOPE V2 API (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let exportService: ExportService;
  let tempDir: string;
  let tempDbPath: string;
  let originalDbUrl: string | undefined;
  let originalJwtSecret: string | undefined;

  const createdCategorySlugs: string[] = [];

  const adminEmail = 'admin-e2e@cliope.test';
  const viewerEmail = 'viewer-e2e@cliope.test';
  const password = 'Password123!';

  let adminToken: string;
  let viewerToken: string;

  beforeAll(async () => {
    originalDbUrl = process.env.DATABASE_URL;
    originalJwtSecret = process.env.JWT_SECRET;

    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-cliope-e2e-'));
    tempDbPath = path.join(tempDir, 'test.db');
    const dbUrl = `file:${tempDbPath.replace(/\\/g, '/')}`;

    const migrationSql = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'prisma/migrations/20260304032030_init/migration.sql',
      ),
      'utf-8',
    );

    const client = createClient({ url: dbUrl });
    await client.executeMultiple(migrationSql);
    client.close();

    process.env.DATABASE_URL = dbUrl;
    // Mantener el mismo JWT_SECRET que leyó AuthModule al importarse para evitar
    // desincronización entre JwtModule.register() (import time) y JwtStrategy (init time).

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());

    await app.init();

    prisma = app.get<PrismaService>(PrismaService);
    exportService = app.get<ExportService>(ExportService);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }

    for (const slug of createdCategorySlugs) {
      const layerDir = path.resolve(process.cwd(), 'data', 'layers', slug);
      if (fs.existsSync(layerDir)) {
        fs.rmSync(layerDir, { recursive: true, force: true });
      }
    }

    if (tempDir && fs.existsSync(tempDir)) {
      try {
        fs.rmSync(tempDir, {
          recursive: true,
          force: true,
          maxRetries: 5,
          retryDelay: 150,
        });
      } catch {
        // En Windows, libSQL puede mantener el archivo SQLite bloqueado unos ms al cerrar.
      }
    }

    if (originalDbUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDbUrl;
    }

    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
  });

  describe('Pipeline global (ValidationPipe y HttpExceptionFilter)', () => {
    it('rechaza propiedades no permitidas con formato de error estandarizado', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: 'test@cliope.test',
          password: 'password123',
          campoExtra: 'no-permitido',
        })
        .expect(400);

      expect(res.body).toEqual(
        expect.objectContaining({
          statusCode: 400,
          path: '/api/auth/login',
          timestamp: expect.any(String),
          message: expect.anything(),
        }),
      );
    });
  });

  describe('Flujo de autenticación', () => {
    it('permite registro → login → GET /api/auth/me → logout', async () => {
      const registerRes = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          email: viewerEmail,
          name: 'Viewer E2E',
          password,
        })
        .expect(201);

      expect(registerRes.body.user.role).toBe(ROLES.VIEWER);
      expect(registerRes.body.user).not.toHaveProperty('passwordHash');
      expect(registerRes.body.accessToken).toBeDefined();

      // Workaround QA: esperar >1s entre register y login porque AuthService no
      // incluye un `jti` único en el JWT y Session.token es @unique (ver reporte).
      await new Promise((resolve) => setTimeout(resolve, 1100));

      const loginRes = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: viewerEmail,
          password,
        })
        .expect(200);

      viewerToken = loginRes.body.accessToken;
      expect(viewerToken).toBeDefined();

      const meRes = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${viewerToken}`)
        .expect(200);

      expect(meRes.body.email).toBe(viewerEmail);
      expect(meRes.body).not.toHaveProperty('passwordHash');

      const logoutRes = await request(app.getHttpServer())
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${viewerToken}`)
        .expect(200);

      expect(logoutRes.body).toEqual({ loggedOut: true });

      // El token revocado por logout ya no debe ser válido.
      await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${viewerToken}`)
        .expect(401);

      // Re-login para obtener una sesión activa para los tests siguientes.
      const reloginRes = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: viewerEmail, password })
        .expect(200);

      viewerToken = reloginRes.body.accessToken;
    });

    it('promueve un usuario de prueba a ADMIN para flujos protegidos', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          email: adminEmail,
          name: 'Admin E2E',
          password,
        })
        .expect(201);

      await prisma.user.update({
        where: { email: adminEmail },
        data: { role: ROLES.ADMIN },
      });

      const loginRes = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: adminEmail, password })
        .expect(200);

      adminToken = loginRes.body.accessToken;
      expect(loginRes.body.user.role).toBe(ROLES.ADMIN);
    });
  });

  describe('Protección por roles', () => {
    it('VIEWER recibe 403 en POST /api/layers, POST /api/upload y GET /api/upload/logs', async () => {
      await request(app.getHttpServer())
        .post('/api/layers')
        .set('Authorization', `Bearer ${viewerToken}`)
        .send({
          name: 'Capa No Autorizada',
          categoryId: 'cat-fake',
          filePath: 'data/layers/fake.geojson',
        })
        .expect(403);

      await request(app.getHttpServer())
        .post('/api/upload')
        .set('Authorization', `Bearer ${viewerToken}`)
        .field('name', 'Upload No Autorizado')
        .field('categoryId', 'cat-fake')
        .attach(
          'file',
          Buffer.from(
            JSON.stringify({ type: 'FeatureCollection', features: [] }),
          ),
          'test.geojson',
        )
        .expect(403);

      await request(app.getHttpServer())
        .get('/api/upload/logs')
        .set('Authorization', `Bearer ${viewerToken}`)
        .expect(403);
    });
  });

  describe('Flujo de categorías, upload y capas', () => {
    it('sube GeoJSON y CSV, los lista, descarga GeoJSON y elimina con removeFile=true', async () => {
      const catSlug = `e2e-solar-${Date.now()}`;
      createdCategorySlugs.push(catSlug);

      const categoryRes = await request(app.getHttpServer())
        .post('/api/layers/categories')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: `Categoría ${catSlug}`, slug: catSlug })
        .expect(201);

      const categoryId = categoryRes.body.id;

      // Upload GeoJSON
      const geojsonPayload = {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [-68.84, -32.89] },
            properties: { nombre: 'Mendoza E2E', potencia: 25 },
          },
        ],
      };

      const uploadGeoRes = await request(app.getHttpServer())
        .post('/api/upload')
        .set('Authorization', `Bearer ${adminToken}`)
        .field('name', 'Capa GeoJSON E2E')
        .field('categoryId', categoryId)
        .attach(
          'file',
          Buffer.from(JSON.stringify(geojsonPayload), 'utf-8'),
          'e2e.geojson',
        )
        .expect(201);

      const geoLayerId = uploadGeoRes.body.id;
      const geoLayerPath = path.resolve(process.cwd(), uploadGeoRes.body.filePath);
      expect(fs.existsSync(geoLayerPath)).toBe(true);

      // Upload CSV
      const csvContent =
        'nombre,latitud,longitud,potencia\nPunto A,-32.8,-68.8,10\nPunto B,-33.0,-68.9,30\n';

      const uploadCsvRes = await request(app.getHttpServer())
        .post('/api/upload')
        .set('Authorization', `Bearer ${adminToken}`)
        .field('name', 'Capa CSV E2E')
        .field('categoryId', categoryId)
        .attach('file', Buffer.from(csvContent, 'utf-8'), 'e2e.csv')
        .expect(201);

      const csvLayerId = uploadCsvRes.body.id;
      const csvLayerPath = path.resolve(process.cwd(), uploadCsvRes.body.filePath);
      expect(uploadCsvRes.body.featureCount).toBe(2);
      expect(fs.existsSync(csvLayerPath)).toBe(true);

      // Listado
      const listRes = await request(app.getHttpServer())
        .get('/api/layers')
        .query({ categoryId })
        .expect(200);

      expect(listRes.body).toHaveLength(2);

      // Descarga GeoJSON
      const downloadRes = await request(app.getHttpServer())
        .get(`/api/layers/${geoLayerId}/geojson`)
        .expect(200);

      expect(downloadRes.headers['content-type']).toContain('application/geo+json');
      const downloadedBody = JSON.parse(downloadRes.text);
      expect(downloadedBody.type).toBe('FeatureCollection');
      expect(downloadedBody.features).toHaveLength(1);

      // Logs visibles para ADMIN
      const logsRes = await request(app.getHttpServer())
        .get('/api/upload/logs')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(logsRes.body.length).toBeGreaterThanOrEqual(2);

      // Eliminar capas con removeFile=true
      await request(app.getHttpServer())
        .delete(`/api/layers/${geoLayerId}?removeFile=true`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      await request(app.getHttpServer())
        .delete(`/api/layers/${csvLayerId}?removeFile=true`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(fs.existsSync(geoLayerPath)).toBe(false);
      expect(fs.existsSync(csvLayerPath)).toBe(false);
    });
  });

  describe('Flujo de mapas guardados', () => {
    it('crea un mapa, lo exporta, lo reimporta y elimina ambos', async () => {
      const createRes = await request(app.getHttpServer())
        .post('/api/maps')
        .set('Authorization', `Bearer ${viewerToken}`)
        .send({
          name: 'Mapa E2E Mendoza',
          description: 'Mapa de prueba',
          config: { center: [-32.89, -68.84], zoom: 9, layers: ['solar'] },
        })
        .expect(201);

      const mapId = createRes.body.id;

      const exportRes = await request(app.getHttpServer())
        .get(`/api/maps/${mapId}/export`)
        .set('Authorization', `Bearer ${viewerToken}`)
        .expect(200);

      const exported = JSON.parse(exportRes.text);
      expect(exported.format).toBe('atlas-cliope-map');
      expect(exported.version).toBe('1.0');
      expect(exported.name).toBe('Mapa E2E Mendoza');

      // Nota QA: el endpoint export incluye `format` y `exportedAt`, pero ImportMapDto
      // con forbidNonWhitelisted=true solo acepta version, name, description y config.
      const importRes = await request(app.getHttpServer())
        .post('/api/maps/import')
        .set('Authorization', `Bearer ${viewerToken}`)
        .send({
          version: exported.version,
          name: `${exported.name} (Importado)`,
          description: exported.description,
          config: exported.config,
        })
        .expect(201);

      const importedId = importRes.body.id;
      expect(importedId).not.toBe(mapId);

      await request(app.getHttpServer())
        .delete(`/api/maps/${mapId}`)
        .set('Authorization', `Bearer ${viewerToken}`)
        .expect(200);

      await request(app.getHttpServer())
        .delete(`/api/maps/${importedId}`)
        .set('Authorization', `Bearer ${viewerToken}`)
        .expect(200);
    });
  });

  describe('Exportación de imagen (Puppeteer mockeado)', () => {
    it('POST /api/export/image devuelve PNG mockeado sin requerir Chromium', async () => {
      const fakePng = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
      const renderSpy = jest
        .spyOn(exportService, 'renderMapImage')
        .mockResolvedValue({
          buffer: fakePng,
          contentType: 'image/png',
          extension: 'png',
        });

      const res = await request(app.getHttpServer())
        .post('/api/export/image')
        .set('Authorization', `Bearer ${viewerToken}`)
        .send({
          format: 'png',
          title: 'Mapa Exportado',
          width: 800,
          height: 600,
        })
        .expect(201);

      expect(renderSpy).toHaveBeenCalledTimes(1);
      expect(res.headers['content-type']).toContain('image/png');
      expect(res.headers['content-disposition']).toContain('mapa-exportado.png');
      expect(Buffer.isBuffer(res.body) ? res.body : Buffer.from(res.body)).toEqual(
        fakePng,
      );

      renderSpy.mockRestore();
    });
  });
});
