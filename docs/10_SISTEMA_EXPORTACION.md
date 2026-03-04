# 📥 **Sistema de Exportación (Download de Mapas) - Atlas CLIOPE V2**

> Documento 10 de 12 — Extraído de `ARQUITECTURA_INFRAESTRUCTURA.md`

---

## **Export Controller**

```typescript
// export/export.controller.ts
import { Controller, Get, Param, Res, Query } from '@nestjs/common'
import { Response } from 'express'
import { ExportService } from './export.service'

@Controller('api/export')
export class ExportController {
  constructor(private exportService: ExportService) {}
  
  @Get('png/:mapId')
  async exportToPNG(
    @Param('mapId') mapId: string,
    @Query('width') width: number = 1920,
    @Query('height') height: number = 1080,
    @Res() res: Response
  ) {
    const buffer = await this.exportService.generatePNG(mapId, width, height)
    
    res.set({
      'Content-Type': 'image/png',
      'Content-Disposition': `attachment; filename="mapa-${mapId}.png"`,
      'Content-Length': buffer.length
    })
    
    res.send(buffer)
  }
  
  @Get('pdf/:mapId')
  async exportToPDF(
    @Param('mapId') mapId: string,
    @Res() res: Response
  ) {
    const buffer = await this.exportService.generatePDF(mapId)
    
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="mapa-${mapId}.pdf"`
    })
    
    res.send(buffer)
  }
}
```

---

## **PNG Generator (Puppeteer)**

```typescript
// export/generators/png.generator.ts
import puppeteer from 'puppeteer'

export class PNGGenerator {
  async generate(mapConfig: any, width: number, height: number): Promise<Buffer> {
    const browser = await puppeteer.launch({
      executablePath: process.env.PUPPETEER_EXECUTABLE_PATH,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    })
    
    const page = await browser.newPage()
    await page.setViewport({ width, height })
    
    // Renderizar HTML con mapa
    const html = this.buildMapHTML(mapConfig)
    await page.setContent(html)
    
    // Esperar a que el mapa cargue
    await page.waitForSelector('#map.loaded', { timeout: 10000 })
    
    // Capturar screenshot
    const screenshot = await page.screenshot({
      type: 'png',
      fullPage: false
    })
    
    await browser.close()
    
    return screenshot
  }
  
  private buildMapHTML(config: any): string {
    // Generar HTML estático con OpenLayers
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/ol@latest/ol.css">
        <script src="https://cdn.jsdelivr.net/npm/ol@latest/dist/ol.js"></script>
        <style>
          #map { width: 100%; height: 100vh; }
        </style>
      </head>
      <body>
        <div id="map"></div>
        <script>
          // Código para renderizar mapa con config
          ${this.generateMapScript(config)}
        </script>
      </body>
      </html>
    `
  }
}
```

---

📄 **Documento:** Sistema de Exportación  
🏗️ **Proyecto:** Atlas CLIOPE V2 - Energías Renovables de Mendoza  
📅 **Fecha original:** Noviembre 4, 2025
