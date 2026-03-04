import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaLibSql } from '@prisma/adapter-libsql';
import * as bcrypt from 'bcrypt';

const adapter = new PrismaLibSql({
  url: process.env.DATABASE_URL || 'file:./dev.db',
});
const prisma = new PrismaClient({ adapter });

async function main() {
  // Crear usuario admin
  const adminPassword = await bcrypt.hash('admin123', 10);
  await prisma.user.upsert({
    where: { email: 'admin@mendoza.gob.ar' },
    update: {},
    create: {
      email: 'admin@mendoza.gob.ar',
      name: 'Administrador',
      passwordHash: adminPassword,
      role: 'ADMIN',
    },
  });

  // Crear categorías
  const categories = [
    {
      name: 'Energía Solar',
      slug: 'energia-solar',
      icon: '☀️',
      color: '#FFA500',
      order: 1,
    },
    {
      name: 'Biomasa',
      slug: 'biomasa',
      icon: '🌿',
      color: '#4CAF50',
      order: 2,
    },
    {
      name: 'Energía Eólica',
      slug: 'energia-eolica',
      icon: '💨',
      color: '#2196F3',
      order: 3,
    },
    {
      name: 'Geotermia',
      slug: 'geotermia',
      icon: '🌋',
      color: '#FF5722',
      order: 4,
    },
    {
      name: 'Hidroenergía',
      slug: 'hidroenergia',
      icon: '💧',
      color: '#00BCD4',
      order: 5,
    },
  ];

  for (const cat of categories) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {},
      create: cat,
    });
  }

  console.log('✅ Seed completado');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
