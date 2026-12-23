import { apiClient } from './client';
import type { Layer, UploadLayerPayload, UploadLog } from '../types';

export const uploadApi = {
  async uploadLayer(
    payload: UploadLayerPayload,
    onProgress?: (percent: number) => void,
  ): Promise<Layer> {
    const formData = new FormData();
    formData.append('file', payload.file);
    formData.append('name', payload.name);
    formData.append('categoryId', payload.categoryId);

    if (payload.description?.trim()) {
      formData.append('description', payload.description.trim());
    }
    if (payload.source?.trim()) {
      formData.append('source', payload.source.trim());
    }
    if (payload.year !== undefined && Number.isFinite(payload.year)) {
      formData.append('year', String(payload.year));
    }
    if (payload.latColumn?.trim()) {
      formData.append('latColumn', payload.latColumn.trim());
    }
    if (payload.lonColumn?.trim()) {
      formData.append('lonColumn', payload.lonColumn.trim());
    }

    const { data } = await apiClient.post<Layer>('/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (event) => {
        if (onProgress && event.total) {
          onProgress(Math.round((event.loaded * 100) / event.total));
        }
      },
    });
    return data;
  },

  async listLogs(limit = 50): Promise<UploadLog[]> {
    const { data } = await apiClient.get<UploadLog[]>('/upload/logs', {
      params: { limit },
    });
    return data;
  },
};
