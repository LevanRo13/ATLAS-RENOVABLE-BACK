import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { LayersModule } from './modules/layers/layers.module';
import { UploadModule } from './modules/upload/upload.module';
import { MapsModule } from './modules/maps/maps.module';
import { ExportModule } from './modules/export/export.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    LayersModule,
    UploadModule,
    MapsModule,
    ExportModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
