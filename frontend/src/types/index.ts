export type UserRole = 'SUPERADMIN' | 'ADMIN' | 'VIEWER';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  color: string | null;
  order: number;
  _count?: {
    layers: number;
  };
}

export interface NumericAttributeStat {
  min: number;
  max: number;
  avg: number;
  count: number;
}

export interface LayerMetadataRaw {
  id: string;
  layerId: string;
  bbox: string | null;
  projection: string;
  geometryType: string | null;
  source: string | null;
  sourceUrl: string | null;
  year: number | null;
  attributes: string;
  stats: string | null;
}

export interface LayerMetadata {
  id?: string;
  layerId: string;
  bbox: [number, number, number, number] | null;
  projection: string;
  geometryType: string | null;
  source?: string | null;
  sourceUrl?: string | null;
  year?: number | null;
  attributes: Record<string, string>;
  stats: Record<string, NumericAttributeStat> | null;
}

export interface Layer {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  filePath: string;
  fileSize: number | null;
  featureCount: number;
  categoryId: string;
  category: Category;
  visible: boolean;
  opacity: number;
  zIndex: number;
  styleType: string;
  colorScheme: string;
  metadata?: LayerMetadataRaw | null;
  createdAt: string;
  updatedAt: string;
  uploadedBy: string | null;
}

export interface UpdateLayerPayload {
  name?: string;
  description?: string;
  categoryId?: string;
  visible?: boolean;
  opacity?: number;
  zIndex?: number;
  styleType?: string;
  colorScheme?: string;
}

export interface CreateCategoryPayload {
  name: string;
  slug?: string;
  icon?: string;
  color?: string;
  order?: number;
}

export interface UploadLayerPayload {
  file: File;
  name: string;
  categoryId: string;
  description?: string;
  source?: string;
  year?: number;
  latColumn?: string;
  lonColumn?: string;
}

export interface UploadLog {
  id: string;
  userId: string;
  user?: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
  fileName: string;
  fileSize: number;
  fileType: string;
  status: 'SUCCESS' | 'ERROR' | string;
  errorMessage: string | null;
  featuresCount: number | null;
  generatedLayerId: string | null;
  uploadedAt: string;
}

export type BaseMapId = 'satellite' | 'osm' | 'relief';

export type SolarMetric = 'maximo' | 'promedio' | 'acumulado';

export interface AttributeFilterRange {
  min: number;
  max: number;
}

export type LayerAttributeFilters = Record<string, AttributeFilterRange>;

export interface MapLayerState {
  id: string;
  visible: boolean;
  opacity: number;
  zIndex?: number;
  filters?: LayerAttributeFilters;
}

export interface MapConfig {
  center: [number, number]; // [lon, lat] EPSG:4326
  zoom: number;
  baseMap: BaseMapId;
  activeMonth: number | null; // 1-12 or null ("Anual")
  metric: SolarMetric;
  layers: MapLayerState[];
}

export interface SavedMap {
  id: string;
  userId: string;
  user?: {
    id: string;
    name: string;
    email: string;
  };
  name: string;
  description: string | null;
  config: MapConfig;
  thumbnail: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AtlasExportPayload {
  format?: string;
  version?: string;
  exportedAt?: string;
  name: string;
  description?: string | null;
  config: MapConfig;
}

export interface GeoJsonGeometry {
  type: string;
  coordinates: unknown;
}

export interface GeoJsonFeature {
  type: 'Feature';
  geometry: GeoJsonGeometry | null;
  properties: Record<string, unknown>;
}

export interface GeoJsonFeatureCollection {
  type: 'FeatureCollection';
  features: GeoJsonFeature[];
}

export interface InspectedFeature {
  layerId: string;
  layerName: string;
  categoryName: string;
  color: string;
  geometryType: string;
  properties: Record<string, unknown>;
  coordinate?: [number, number];
}
