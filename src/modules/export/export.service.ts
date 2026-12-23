import { Injectable } from '@nestjs/common';
import { LayersService } from '../layers/layers.service';
import type { ExportMapImageDto } from './dto/export-map-image.dto';

@Injectable()
export class ExportService {
  constructor(private readonly layersService: LayersService) {}

  async getLayerGeoJsonForDownload(idOrSlug: string) {
    return this.layersService.getLayerGeoJsonPath(idOrSlug);
  }

  async renderMapImage(dto: ExportMapImageDto): Promise<{
    buffer: Buffer;
    contentType: string;
    extension: string;
  }> {
    const puppeteer = await import('puppeteer');
    const width = dto.width ?? 1280;
    const height = dto.height ?? 720;
    const title = dto.title?.trim() || 'Atlas CLIOPE V2';

    const htmlContent =
      dto.html?.trim() ||
      `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <title>${this.escapeHtml(title)}</title>
    <style>
      body { font-family: Arial, sans-serif; margin: 24px; color: #1f2937; }
      h1 { font-size: 20px; margin: 0 0 8px; }
      p { font-size: 13px; color: #6b7280; }
    </style>
  </head>
  <body>
    <h1>${this.escapeHtml(title)}</h1>
    <p>Exportado desde Atlas CLIOPE V2 — ${new Date().toISOString()}</p>
  </body>
</html>`;

    const browser = await puppeteer.default.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
      ],
    });

    try {
      const page = await browser.newPage();
      await page.setViewport({ width, height, deviceScaleFactor: 1 });
      await page.setContent(htmlContent, { waitUntil: 'load', timeout: 15000 });

      if (dto.format === 'pdf') {
        const pdfBytes = await page.pdf({
          printBackground: true,
          landscape: width >= height,
          format: 'A4',
        });
        return {
          buffer: Buffer.from(pdfBytes),
          contentType: 'application/pdf',
          extension: 'pdf',
        };
      }

      const pngBytes = await page.screenshot({
        type: 'png',
        fullPage: false,
      });
      return {
        buffer: Buffer.from(pngBytes),
        contentType: 'image/png',
        extension: 'png',
      };
    } finally {
      await browser.close();
    }
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}
