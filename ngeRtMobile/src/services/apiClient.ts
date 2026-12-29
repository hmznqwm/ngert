import { Platform } from 'react-native';

const defaultHost = Platform.OS === 'android' ? 'http://10.0.2.2:8080' : 'http://127.0.0.1:8080';

export const apiBaseUrl = process.env.EXPO_PUBLIC_API_URL || defaultHost;

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });

  const json = await response.json();
  if (!response.ok) {
    const detail = Array.isArray(json?.errors) ? json.errors.join(', ') : json?.message;
    throw new Error(detail || 'Permintaan ke server gagal');
  }

  return json as T;
}
