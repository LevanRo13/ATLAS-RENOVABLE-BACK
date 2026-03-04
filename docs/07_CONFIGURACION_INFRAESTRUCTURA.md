# 🔧 **Configuración de Infraestructura - Atlas CLIOPE V2**

> Documento 7 de 12 — Extraído de `ARQUITECTURA_INFRAESTRUCTURA.md`

---

## **1. Setup del LXC Container**

```bash
# En tu Proxmox, crear LXC Ubuntu 22.04
pct create 100 local:vztmpl/ubuntu-22.04-standard_22.04-1_amd64.tar.zst \
  --hostname cliope-atlas \
  --cores 2 \
  --memory 2048 \
  --swap 512 \
  --rootfs local-lvm:8 \
  --net0 name=eth0,bridge=vmbr0,ip=dhcp

# Iniciar container
pct start 100

# Entrar al container
pct enter 100
```

---

## **2. Instalación de Dependencias**

```bash
# Actualizar sistema
apt update && apt upgrade -y

# Instalar Node.js 20 LTS
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt install -y nodejs

# Instalar PM2 globalmente
npm install -g pm2

# Instalar herramientas de build
apt install -y build-essential python3 git

# Para generación de PDFs (Puppeteer)
apt install -y \
  chromium-browser \
  libx11-xcb1 \
  libxcomposite1 \
  libxcursor1 \
  libxdamage1 \
  libxi6 \
  libxtst6 \
  libnss3 \
  libcups2 \
  libxss1 \
  libxrandr2 \
  libasound2 \
  libpangocairo-1.0-0 \
  libatk1.0-0 \
  libatk-bridge2.0-0 \
  libgtk-3-0

# Crear usuario para la app
useradd -m -s /bin/bash cliope
mkdir -p /opt/cliope
chown cliope:cliope /opt/cliope
```

---

## **3. Configuración de Nginx (en tu Proxy Reverso HA)**

```nginx
# /etc/nginx/sites-available/atlas.mendoza.gob.ar

upstream cliope_backend {
    server 10.0.0.100:3000;  # IP del LXC
}

server {
    listen 80;
    server_name atlas.mendoza.gob.ar;
    
    # Redirigir a HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name atlas.mendoza.gob.ar;
    
    # Certificados SSL (Let's Encrypt)
    ssl_certificate /etc/letsencrypt/live/atlas.mendoza.gob.ar/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/atlas.mendoza.gob.ar/privkey.pem;
    
    # Configuración SSL moderna
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_prefer_server_ciphers on;
    ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512;
    
    # Headers de seguridad
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "no-referrer-when-downgrade" always;
    
    # Límites de tamaño (para uploads)
    client_max_body_size 50M;
    
    # Timeouts
    proxy_connect_timeout 60s;
    proxy_send_timeout 60s;
    proxy_read_timeout 60s;
    
    # Logs
    access_log /var/log/nginx/cliope-access.log;
    error_log /var/log/nginx/cliope-error.log;
    
    # Proxy a NestJS
    location / {
        proxy_pass http://cliope_backend;
        proxy_http_version 1.1;
        
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        proxy_cache_bypass $http_upgrade;
    }
    
    # Cache para archivos estáticos
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
        proxy_pass http://cliope_backend;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
    
    # No cache para API
    location /api/ {
        proxy_pass http://cliope_backend;
        proxy_cache_bypass $http_upgrade;
        add_header Cache-Control "no-store, no-cache, must-revalidate";
    }
}
```

---

## **4. Deploy del Proyecto**

```bash
# Como usuario cliope
su - cliope
cd /opt/cliope

# Clonar proyecto (o subir archivos)
git clone https://github.com/tu-org/cliope-v2.git .

# Instalar dependencias backend
npm install

# Instalar dependencias frontend
cd frontend
npm install
npm run build  # Build de producción
cd ..

# Configurar variables de entorno
cp .env.example .env
nano .env
```

---

## **5. Variables de Entorno (.env)**

```bash
# .env

# Aplicación
NODE_ENV=production
PORT=3000
APP_URL=https://atlas.mendoza.gob.ar

# Base de datos
DATABASE_URL="file:./data/cliope.db"

# JWT
JWT_SECRET="tu-secret-super-seguro-aqui-cambiar"
JWT_EXPIRES_IN="7d"

# Uploads
MAX_FILE_SIZE=52428800  # 50MB en bytes
ALLOWED_EXTENSIONS=".xlsx,.xls,.csv,.geojson"

# Puppeteer (para export)
PUPPETEER_EXECUTABLE_PATH="/usr/bin/chromium-browser"

# Logs
LOG_LEVEL="info"

# Email (opcional - para notificaciones)
SMTP_HOST="smtp.mendoza.gob.ar"
SMTP_PORT=587
SMTP_USER=""
SMTP_PASS=""
ADMIN_EMAIL="admin@mendoza.gob.ar"
```

---

## **6. Inicialización de BD**

```bash
# Generar cliente Prisma
npx prisma generate

# Ejecutar migraciones
npx prisma migrate deploy

# Seed de datos iniciales
npm run seed
```

---

## **7. PM2 Ecosystem Config**

```javascript
// ecosystem.config.js

module.exports = {
  apps: [
    {
      name: 'cliope-atlas',
      script: 'dist/main.js',
      instances: 1,  // Con 2GB RAM, 1 instancia es suficiente
      exec_mode: 'cluster',
      
      // Auto-restart
      autorestart: true,
      watch: false,
      max_memory_restart: '1500M',
      
      // Logs
      error_file: '/opt/cliope/logs/error.log',
      out_file: '/opt/cliope/logs/out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      
      // Variáveis de entorno
      env: {
        NODE_ENV: 'production',
        PORT: 3000
      }
    }
  ]
}
```

---

## **8. Iniciar con PM2**

```bash
# Build del proyecto
npm run build

# Iniciar con PM2
pm2 start ecosystem.config.js

# Guardar configuración PM2
pm2 save

# Configurar PM2 para iniciar al boot
pm2 startup systemd -u cliope --hp /home/cliope

# Ver logs
pm2 logs cliope-atlas

# Monitoreo
pm2 monit
```

---

📄 **Documento:** Configuración de Infraestructura  
🏗️ **Proyecto:** Atlas CLIOPE V2 - Energías Renovables de Mendoza  
📅 **Fecha original:** Noviembre 4, 2025
