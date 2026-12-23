import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../prisma/prisma.service';
import { ROLES } from '../../common/constants/roles';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;

  const prismaMock = {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    session: {
      create: jest.fn(),
      deleteMany: jest.fn(),
    },
  };

  const jwtServiceMock = {
    signAsync: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: JwtService, useValue: jwtServiceMock },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  describe('register', () => {
    it('registra un usuario con rol VIEWER, sin passwordHash y crea sesión', async () => {
      const createdAt = new Date('2026-01-01T00:00:00.000Z');
      prismaMock.user.findUnique.mockResolvedValue(null);
      prismaMock.user.create.mockResolvedValue({
        id: 'user-1',
        email: 'nuevo@cliope.test',
        name: 'Usuario Nuevo',
        role: ROLES.VIEWER,
        createdAt,
      });
      jwtServiceMock.signAsync.mockResolvedValue('jwt-token-123');
      prismaMock.session.create.mockResolvedValue({ id: 'session-1' });

      const result = await service.register({
        email: '  Nuevo@Cliope.Test ',
        name: '  Usuario Nuevo  ',
        password: 'password123',
      });

      expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'nuevo@cliope.test' },
      });

      const createArgs = prismaMock.user.create.mock.calls[0][0];
      expect(createArgs.data.email).toBe('nuevo@cliope.test');
      expect(createArgs.data.name).toBe('Usuario Nuevo');
      expect(createArgs.data.role).toBe(ROLES.VIEWER);
      expect(createArgs.data.passwordHash).toBeDefined();
      expect(createArgs.data.passwordHash).not.toBe('password123');
      expect(createArgs.select).not.toHaveProperty('passwordHash');

      expect(await bcrypt.compare('password123', createArgs.data.passwordHash)).toBe(
        true,
      );

      expect(jwtServiceMock.signAsync).toHaveBeenCalledWith({
        sub: 'user-1',
        email: 'nuevo@cliope.test',
        role: ROLES.VIEWER,
        jti: expect.any(String),
      });
      expect(prismaMock.session.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 'user-1',
            token: 'jwt-token-123',
            expiresAt: expect.any(Date),
          }),
        }),
      );

      expect(result.accessToken).toBe('jwt-token-123');
      expect(result.user).toEqual({
        id: 'user-1',
        email: 'nuevo@cliope.test',
        name: 'Usuario Nuevo',
        role: ROLES.VIEWER,
        createdAt,
      });
      expect(result.user).not.toHaveProperty('passwordHash');
    });

    it('lanza ConflictException si el email ya está registrado', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        id: 'existing-1',
        email: 'duplicado@cliope.test',
      });

      await expect(
        service.register({
          email: 'duplicado@cliope.test',
          name: 'Duplicado',
          password: 'password123',
        }),
      ).rejects.toThrow(ConflictException);

      expect(prismaMock.user.create).not.toHaveBeenCalled();
      expect(prismaMock.session.create).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    it('inicia sesión correctamente con credenciales válidas y no expone passwordHash', async () => {
      const passwordHash = await bcrypt.hash('secreto123', 4);
      const createdAt = new Date('2026-01-01T00:00:00.000Z');
      prismaMock.user.findUnique.mockResolvedValue({
        id: 'user-2',
        email: 'admin@cliope.test',
        name: 'Admin',
        role: ROLES.ADMIN,
        passwordHash,
        createdAt,
      });
      jwtServiceMock.signAsync.mockResolvedValue('jwt-login-token');
      prismaMock.session.create.mockResolvedValue({ id: 'session-2' });

      const result = await service.login({
        email: '  ADMIN@CLIOPE.TEST ',
        password: 'secreto123',
      });

      expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'admin@cliope.test' },
      });
      expect(prismaMock.session.create).toHaveBeenCalledTimes(1);
      expect(result).toEqual({
        accessToken: 'jwt-login-token',
        user: {
          id: 'user-2',
          email: 'admin@cliope.test',
          name: 'Admin',
          role: ROLES.ADMIN,
          createdAt,
        },
      });
      expect(result.user).not.toHaveProperty('passwordHash');
    });

    it('lanza UnauthorizedException si el email no existe', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null);

      await expect(
        service.login({
          email: 'noexiste@cliope.test',
          password: 'password123',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('lanza UnauthorizedException si la contraseña no coincide', async () => {
      const passwordHash = await bcrypt.hash('correcta123', 4);
      prismaMock.user.findUnique.mockResolvedValue({
        id: 'user-3',
        email: 'user@cliope.test',
        name: 'User',
        role: ROLES.VIEWER,
        passwordHash,
        createdAt: new Date(),
      });

      await expect(
        service.login({
          email: 'user@cliope.test',
          password: 'incorrecta',
        }),
      ).rejects.toThrow(UnauthorizedException);

      expect(prismaMock.session.create).not.toHaveBeenCalled();
    });
  });

  describe('logout', () => {
    it('elimina la sesión asociada al token', async () => {
      prismaMock.session.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.logout('token-activo');

      expect(prismaMock.session.deleteMany).toHaveBeenCalledWith({
        where: { token: 'token-activo' },
      });
      expect(result).toEqual({ loggedOut: true });
    });

    it('devuelve loggedOut sin consultar la base si el token está vacío', async () => {
      const result = await service.logout('');

      expect(prismaMock.session.deleteMany).not.toHaveBeenCalled();
      expect(result).toEqual({ loggedOut: true });
    });
  });

  describe('getProfile', () => {
    it('devuelve el perfil del usuario sin passwordHash', async () => {
      const profile = {
        id: 'user-1',
        email: 'user@cliope.test',
        name: 'User',
        role: ROLES.VIEWER,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      prismaMock.user.findUnique.mockResolvedValue(profile);

      const result = await service.getProfile('user-1');

      const queryArgs = prismaMock.user.findUnique.mock.calls[0][0];
      expect(queryArgs.where).toEqual({ id: 'user-1' });
      expect(queryArgs.select).not.toHaveProperty('passwordHash');
      expect(result).toEqual(profile);
      expect(result).not.toHaveProperty('passwordHash');
    });

    it('lanza UnauthorizedException si el usuario no existe', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null);

      await expect(service.getProfile('missing-id')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });
});
