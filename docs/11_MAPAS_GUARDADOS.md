# 💾 **Sistema de Mapas Guardados - Atlas CLIOPE V2**

> Documento 11 de 12 — Extraído de `ARQUITECTURA_INFRAESTRUCTURA.md`

---

## **Save Map Component (Frontend)**

```typescript
// frontend/src/components/User/SaveMapDialog.tsx
import React from 'react'
import { useMap } from '@/hooks/useMap'
import { useLayers } from '@/hooks/useLayers'
import { mapService } from '@/services/map.service'

export const SaveMapDialog: React.FC = () => {
  const { map } = useMap()
  const { activeLayers, filters, labels } = useLayers()
  
  const handleSave = async (name: string, description: string) => {
    // Capturar configuración actual
    const config = {
      layers: Array.from(activeLayers.keys()),
      filters: filters.getAll(),
      labels: labels.getConfig(),
      center: map.getView().getCenter(),
      zoom: map.getView().getZoom()
    }
    
    // Generar thumbnail (captura pequeña)
    const canvas = map.getViewport().querySelector('canvas')
    const thumbnail = canvas.toDataURL('image/png')
    
    // Guardar en backend
    await mapService.saveMap({
      name,
      description,
      config,
      thumbnail
    })
  }
  
  return (
    // ... UI del diálogo
  )
}
```

---

## **Maps Service (Backend)**

```typescript
// maps/maps.service.ts
@Injectable()
export class MapsService {
  constructor(private prisma: PrismaService) {}
  
  async saveMap(userId: string, dto: SaveMapDto) {
    // Guardar en BD
    const savedMap = await this.prisma.savedMap.create({
      data: {
        userId,
        name: dto.name,
        description: dto.description,
        config: JSON.stringify(dto.config)
      }
    })
    
    // Guardar thumbnail si existe
    if (dto.thumbnail) {
      const thumbnailPath = await this.saveThumbnail(
        savedMap.id, 
        dto.thumbnail
      )
      
      await this.prisma.savedMap.update({
        where: { id: savedMap.id },
        data: { thumbnail: thumbnailPath }
      })
    }
    
    return savedMap
  }
  
  async getUserMaps(userId: string) {
    return this.prisma.savedMap.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' }
    })
  }
  
  async loadMap(mapId: string) {
    const map = await this.prisma.savedMap.findUnique({
      where: { id: mapId }
    })
    
    return {
      ...map,
      config: JSON.parse(map.config)
    }
  }
  
  private async saveThumbnail(mapId: string, base64: string): Promise<string> {
    const buffer = Buffer.from(base64.split(',')[1], 'base64')
    const filename = `${mapId}.png`
    const filepath = path.join('data/exports/thumbnails', filename)
    
    await fs.promises.writeFile(filepath, buffer)
    
    return `exports/thumbnails/${filename}`
  }
}
```

---

📄 **Documento:** Mapas Guardados  
🏗️ **Proyecto:** Atlas CLIOPE V2 - Energías Renovables de Mendoza  
📅 **Fecha original:** Noviembre 4, 2025
