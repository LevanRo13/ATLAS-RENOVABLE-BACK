import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES, type UserRole } from '../constants/roles';
import { RolesGuard } from './roles.guard';

function createContext(user?: { role?: string }): ExecutionContext {
  return {
    getHandler: () => jest.fn(),
    getClass: () => class TestController {},
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  let reflector: jest.Mocked<Reflector>;
  let guard: RolesGuard;

  beforeEach(() => {
    reflector = {
      getAllAndOverride: jest.fn(),
    } as unknown as jest.Mocked<Reflector>;
    guard = new RolesGuard(reflector);
  });

  it('permite el acceso cuando la ruta no tiene decorador @Roles', () => {
    reflector.getAllAndOverride.mockReturnValue(undefined as unknown as UserRole[]);

    expect(guard.canActivate(createContext())).toBe(true);
  });

  it('permite el acceso cuando @Roles está vacío', () => {
    reflector.getAllAndOverride.mockReturnValue([]);

    expect(guard.canActivate(createContext())).toBe(true);
  });

  it('permite el acceso si el rol del usuario coincide con los requeridos', () => {
    reflector.getAllAndOverride.mockReturnValue([ROLES.SUPERADMIN, ROLES.ADMIN]);

    expect(guard.canActivate(createContext({ role: ROLES.ADMIN }))).toBe(true);
    expect(guard.canActivate(createContext({ role: ROLES.SUPERADMIN }))).toBe(
      true,
    );
  });

  it('rechaza el acceso si no hay usuario en la request', () => {
    reflector.getAllAndOverride.mockReturnValue([ROLES.ADMIN]);

    expect(guard.canActivate(createContext(undefined))).toBe(false);
  });

  it('rechaza el acceso si el usuario no tiene el rol requerido', () => {
    reflector.getAllAndOverride.mockReturnValue([ROLES.SUPERADMIN, ROLES.ADMIN]);

    expect(guard.canActivate(createContext({ role: ROLES.VIEWER }))).toBe(false);
  });
});
