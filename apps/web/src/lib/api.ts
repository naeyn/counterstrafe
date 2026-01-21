import type {
  ApiResponse,
  Demo,
  DemoListResponse,
  UploadResponse,
  ParsedDemoResponse,
} from '@counterstrafe/shared';

const API_BASE = '/api';

async function fetchApi<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      ...options?.headers,
    },
  });

  const data: ApiResponse<T> = await response.json();

  if (!data.success) {
    throw new Error(data.error || 'API request failed');
  }

  return data.data as T;
}

export async function getDemos(): Promise<DemoListResponse> {
  return fetchApi<DemoListResponse>('/demos');
}

export async function getDemo(id: string): Promise<Demo> {
  return fetchApi<Demo>(`/demos/${id}`);
}

export async function getParsedDemo(id: string): Promise<ParsedDemoResponse> {
  return fetchApi<ParsedDemoResponse>(`/demos/${id}/parsed`);
}

export async function uploadDemo(
  file: File,
  onProgress?: (progress: number) => void
): Promise<UploadResponse> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable && onProgress) {
        const progress = Math.round((event.loaded / event.total) * 100);
        onProgress(progress);
      }
    });

    xhr.addEventListener('load', () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        const response: ApiResponse<UploadResponse> = JSON.parse(xhr.responseText);
        if (response.success) {
          resolve(response.data!);
        } else {
          reject(new Error(response.error || 'Upload failed'));
        }
      } else {
        reject(new Error(`Upload failed with status ${xhr.status}`));
      }
    });

    xhr.addEventListener('error', () => {
      reject(new Error('Upload failed'));
    });

    const formData = new FormData();
    formData.append('file', file);

    xhr.open('POST', `${API_BASE}/demos/upload`);
    xhr.send(formData);
  });
}

export async function deleteDemo(id: string): Promise<void> {
  await fetchApi<{ deleted: boolean }>(`/demos/${id}`, {
    method: 'DELETE',
  });
}

export async function reparseDemo(id: string): Promise<void> {
  await fetchApi<{ status: string }>(`/demos/${id}/reparse`, {
    method: 'POST',
  });
}
