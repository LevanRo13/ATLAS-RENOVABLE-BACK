import { apiClient } from './client';
import type { AtlasExportPayload, MapConfig, SavedMap } from '../types';

export interface CreateMapPayload {
  name: string;
  description?: string;
  config: MapConfig;
  thumbnail?: string;
}

export interface UpdateMapPayload {
  name?: string;
  description?: string;
  config?: MapConfig;
  thumbnail?: string;
}

export const mapsApi = {
  async listMaps(): Promise<SavedMap[]> {
    const { data } = await apiClient.get<SavedMap[]>('/maps');
    return data;
  },

  async getMap(id: string): Promise<SavedMap> {
    const { data } = await apiClient.get<SavedMap>(`/maps/${id}`);
    return data;
  },

  async createMap(payload: CreateMapPayload): Promise<SavedMap> {
    const { data } = await apiClient.post<SavedMap>('/maps', payload);
    return data;
  },

  async updateMap(id: string, payload: UpdateMapPayload): Promise<SavedMap> {
    const { data } = await apiClient.patch<SavedMap>(`/maps/${id}`, payload);
    return data;
  },

  async deleteMap(id: string): Promise<{ deleted: boolean; id: string }> {
    const { data } = await apiClient.delete<{ deleted: boolean; id: string }>(`/maps/${id}`);
    return data;
  },

  async exportMap(id: string): Promise<Blob> {
    const { data } = await apiClient.get<Blob>(`/maps/${id}/export`, {
      responseType: 'blob',
    });
    return data;
  },

  async importMap(payload: AtlasExportPayload): Promise<SavedMap> {
    const { data } = await apiClient.post<SavedMap>('/maps/import', payload);
    return data;
  },
};
