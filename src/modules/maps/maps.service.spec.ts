import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { ROLES } from '../../common/constants/roles';
import type { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { MapsService } from './maps.service';

describe('MapsService', () => {
  let service: MapsService;

  const viewerA: AuthenticatedUser = {
    userId: 'user-a',
    email: 'a@cliope.test',
    name: 'Viewer A',
    role: ROLES.VIEWER,
  };
  const viewerB: AuthenticatedUser = {
    userId: 'user-b',
    email: 'b@cliope.test',
    name: 'Viewer B',
    role: ROLES.VIEWER,
  };
  const adminUser: AuthenticatedUser = {
    userId: 'admin-1',
    email: 'admin@cliope.test',
    name: 'Admin',
    role: ROLES.ADMIN,
  };
  const superAdminUser: AuthenticatedUser = {
    userId: 'super-1',
    email: 'super@cliope.test',
    name: 'Super Admin',
    role: ROLES.SUPERADMIN,
  };

  const prismaMock = {
    savedMap: {
      findMany: jest.fn(),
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
        MapsService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = module.get<MapsService>(MapsService);
  });

  describe('ownership y control de acceso', () => {
    const mapOwnedByA = {
      id: 'map-1',
      userId: 'user-a',
      name: 'Mapa de A',
      description: 'Desc',
      config: '{"center":[-32.89,-68.84],"zoom":8}',
      thumbnail: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    it('impide a VIEWER leer un mapa ajeno (ForbiddenException)', async () => {
      prismaMock.savedMap.findUnique.mockResolvedValue(mapOwnedByA);

      await expect(service.getMap('map-1', viewerB)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('impide a VIEWER editar un mapa ajeno (ForbiddenException)', async () => {
      prismaMock.savedMap.findUnique.mockResolvedValue(mapOwnedByA);

      await expect(
        service.updateMap('map-1', { name: 'Hack' }, viewerB),
      ).rejects.toThrow(ForbiddenException);
      expect(prismaMock.savedMap.update).not.toHaveBeenCalled();
    });

    it('impide a VIEWER borrar un mapa ajeno (ForbiddenException)', async () => {
      prismaMock.savedMap.findUnique.mockResolvedValue(mapOwnedByA);

      await expect(service.deleteMap('map-1', viewerB)).rejects.toThrow(
        ForbiddenException,
      );
      expect(prismaMock.savedMap.delete).not.toHaveBeenCalled();
    });

    it('permite a VIEWER acceder a su propio mapa', async () => {
      prismaMock.savedMap.findUnique.mockResolvedValue(mapOwnedByA);

      const result = await service.getMap('map-1', viewerA);

      expect(result.name).toBe('Mapa de A');
      expect(result.config).toEqual({ center: [-32.89, -68.84], zoom: 8 });
    });

    it('permite a ADMIN y SUPERADMIN acceder a mapas de otros usuarios', async () => {
      prismaMock.savedMap.findUnique.mockResolvedValue(mapOwnedByA);

      const byAdmin = await service.getMap('map-1', adminUser);
      const bySuperAdmin = await service.getMap('map-1', superAdminUser);

      expect(byAdmin.id).toBe('map-1');
      expect(bySuperAdmin.id).toBe('map-1');
    });

    it('listMaps filtra por userId para VIEWER y lista todo para ADMIN', async () => {
      prismaMock.savedMap.findMany.mockResolvedValue([]);

      await service.listMaps(viewerA);
      expect(prismaMock.savedMap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { userId: 'user-a' } }),
      );

      await service.listMaps(adminUser);
      expect(prismaMock.savedMap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: undefined }),
      );
    });

    it('lanza NotFoundException cuando el mapa no existe', async () => {
      prismaMock.savedMap.findUnique.mockResolvedValue(null);

      await expect(service.getMap('missing', viewerA)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('exportMap e importMap', () => {
    it('exportMap devuelve formato atlas-cliope-map versión 1.0', async () => {
      prismaMock.savedMap.findUnique.mockResolvedValue({
        id: 'map-1',
        userId: 'user-a',
        name: 'Mapa Solar',
        description: 'Configuración solar',
        config: '{"zoom":9,"layers":["solar"]}',
        thumbnail: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const exported = await service.exportMap('map-1', viewerA);

      expect(exported).toEqual({
        format: 'atlas-cliope-map',
        version: '1.0',
        exportedAt: expect.any(String),
        name: 'Mapa Solar',
        description: 'Configuración solar',
        config: { zoom: 9, layers: ['solar'] },
      });
    });

    it('importMap crea el mapa correctamente para el usuario autenticado', async () => {
      prismaMock.savedMap.create.mockResolvedValue({
        id: 'map-imported',
        userId: 'user-a',
        name: 'Mapa Importado',
        description: 'Desde JSON',
        config: '{"zoom":10,"layers":["eolica"]}',
        thumbnail: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await service.importMap(
        {
          version: '1.0',
          name: ' Mapa Importado ',
          description: 'Desde JSON',
          config: { zoom: 10, layers: ['eolica'] },
        },
        viewerA,
      );

      expect(prismaMock.savedMap.create).toHaveBeenCalledWith({
        data: {
          userId: 'user-a',
          name: 'Mapa Importado',
          description: 'Desde JSON',
          config: JSON.stringify({ zoom: 10, layers: ['eolica'] }),
          thumbnail: undefined,
        },
      });
      expect(result.id).toBe('map-imported');
      expect(result.config).toEqual({ zoom: 10, layers: ['eolica'] });
    });
  });
});
