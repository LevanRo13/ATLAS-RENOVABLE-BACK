# 🔐 **Seguridad - Atlas CLIOPE V2**

> Documento 9 de 12 — Extraído de `ARQUITECTURA_INFRAESTRUCTURA.md`

---

## **1. Autenticación JWT**

```typescript
// auth/jwt.strategy.ts
import { Strategy, ExtractJwt } from 'passport-jwt'

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: process.env.JWT_SECRET
    })
  }
  
  async validate(payload: any) {
    return { 
      userId: payload.sub, 
      email: payload.email, 
      role: payload.role 
    }
  }
}
```

---

## **2. Roles Guard**

```typescript
// guards/roles.guard.ts
@Injectable()
export class RolesGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.get<UserRole[]>(
      'roles', 
      context.getHandler()
    )
    
    if (!requiredRoles) return true
    
    const request = context.switchToHttp().getRequest()
    const user = request.user
    
    return requiredRoles.includes(user.role)
  }
}
```

---

## **3. Upload Validation**

```typescript
// upload/upload.service.ts
async validateFile(file: Express.Multer.File) {
  // Validar tamaño
  if (file.size > MAX_FILE_SIZE) {
    throw new BadRequestException('File too large')
  }
  
  // Validar extensión
  const ext = path.extname(file.originalname)
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    throw new BadRequestException('Invalid file type')
  }
  
  // Validar contenido (magic bytes)
  const buffer = file.buffer.slice(0, 4)
  // ... validación de magic bytes
}
```

---

📄 **Documento:** Seguridad  
🏗️ **Proyecto:** Atlas CLIOPE V2 - Energías Renovables de Mendoza  
📅 **Fecha original:** Noviembre 4, 2025
