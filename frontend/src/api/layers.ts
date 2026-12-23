import { apiClient } from './client';
import type {
  Category,
  CreateCategoryPayload,
  GeoJsonFeatureCollection,
  Layer,
  LayerMetadata,
  UpdateLayerPayload,
} from '../types';

export interface LayersQuery {
  categoryId?: string;
  categorySlug?: string;
  visible?: boolean;
  search?: string;
}

export const layersApi = {
  async listCategories(): Promise<Category[]> {
    const { data } = await apiClient.get<Category[]>('/layers/categories');
    return data;
  },

  async createCategory(payload: CreateCategoryPayload): Promise<Category> {
    const { data } = await apiClient.post<Category>('/layers/categories', payload);
    return data;
  },

  async listLayers(query?: LayersQuery): Promise<Layer[]> {
    const { data } = await apiClient.get<Layer[]>('/layers', { params: query });
    return data;
  },

  async getLayer(id: string): Promise<Layer> {
    const { data } = await apiClient.get<Layer>(`/layers/${id}`);
    return data;
  },

  async getLayerMetadata(id: string, signal?: AbortSignal): Promise<LayerMetadata> {
    const { data } = await apiClient.get<LayerMetadata>(`/layers/${id}/metadata`, { signal });
    return data;
  },

  async getLayerGeoJson(id: string, signal?: AbortSignal): Promise<GeoJsonFeatureCollection> {
    const { data } = await apiClient.get<GeoJsonFeatureCollection>(`/layers/${id}/geojson`, {
      signal,
    });
    return data;
  },

  async updateLayer(id: string, payload: UpdateLayerPayload): Promise<Layer> {
    const { data } = await apiClient.patch<Layer>(`/layers/${id}`, payload);
    return data;
  },

  async deleteLayer(id: string, removeFile = true): Promise<{ deleted: boolean; id: string }> {
    const { data } = await apiClient.delete<{ deleted: boolean; id: string }>(`/layers/${id}`, {
      params: { removeFile: removeFile ? 'true' : 'false' },
    });
    return data;
  },
};
