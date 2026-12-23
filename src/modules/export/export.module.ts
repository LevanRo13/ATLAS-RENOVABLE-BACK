import { Module } from '@nestjs/common';
import { LayersModule } from '../layers/layers.module';
import { ExportController } from './export.controller';
import { ExportService } from './export.service';

@Module({
  imports: [LayersModule],
  controllers: [ExportController],
  providers: [ExportService],
  exports: [ExportService],
})
export class ExportModule {}
