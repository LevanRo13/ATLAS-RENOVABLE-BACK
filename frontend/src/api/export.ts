import { apiClient } from './client';

export interface ExportImagePayload {
  format: 'png' | 'pdf';
  title?: string;
  html?: string;
  width?: number;
  height?: number;
}

export const exportApi = {
  async downloadLayerGeoJson(id: string): Promise<Blob> {
    const { data } = await apiClient.get<Blob>(`/export/layer/${id}/geojson`, {
      responseType: 'blob',
    });
    return data;
  },

  async exportImage(payload: ExportImagePayload): Promise<Blob> {
    const { data } = await apiClient.post<Blob>('/export/image', payload, {
      responseType: 'blob',
      timeout: 60000,
    });
    return data;
  },
};

export function triggerBrowserDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
