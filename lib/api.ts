import config from './config';

function resolveAdminProxyUrl(endpoint: string, method: string, baseUrl: string): string {
  const upperMethod = method.toUpperCase();
  const isPublicUserAuthEndpoint =
    endpoint === '/api/users/forgot-password' ||
    endpoint === '/api/users/reset-password';

  const isPublicVariantStockEndpoint = endpoint === '/api/variants/check-stock';

  const isAdminMutatingEndpoint =
    !isPublicUserAuthEndpoint &&
    !isPublicVariantStockEndpoint &&
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(upperMethod) &&
    (endpoint.startsWith('/api/products') ||
      endpoint.startsWith('/api/images') ||
      endpoint.startsWith('/api/variants') ||
      endpoint.startsWith('/api/categories') ||
      endpoint.startsWith('/api/merchants') ||
      endpoint.startsWith('/api/users') ||
      endpoint.startsWith('/api/shipping-config') ||
      endpoint.startsWith('/api/bulk-upload'));

  if (typeof window !== 'undefined') {
    if (endpoint.startsWith('/api/admin')) {
      return endpoint;
    }
    if (endpoint === '/api/main-image') {
      return '/api/admin/main-image';
    }
    if (endpoint === '/api/model-assets') {
      return '/api/admin/model-assets';
    }
    if (endpoint === '/api/customer-images') {
      return '/api/customer-images';
    }
    if (isAdminMutatingEndpoint) {
      return `/api/admin${endpoint.replace('/api', '')}`;
    }
    return `${baseUrl}${endpoint}`;
  }

  return `${baseUrl}${endpoint}`;
}

export const apiClient = {
  baseUrl: config.apiBaseUrl,

  async request(endpoint: string, options: RequestInit = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const url = resolveAdminProxyUrl(endpoint, method, this.baseUrl);

    const defaultHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    const customHeaders = (options.headers as Record<string, string>) || {};
    const mergedHeaders = {
      ...defaultHeaders,
      ...customHeaders,
    };

    return fetch(url, {
      credentials: 'same-origin',
      ...options,
      headers: mergedHeaders,
    });
  },

  async uploadFormData<T = { message?: string; url?: string; key?: string; imageID?: string }>(
    endpoint: string,
    formData: FormData,
    options: RequestInit = {}
  ): Promise<T> {
    const method = (options.method || 'POST').toUpperCase();
    const url = resolveAdminProxyUrl(endpoint, method, this.baseUrl);

    // Do NOT set Content-Type manually so browser/runtime generates multipart/form-data boundary
    const customHeaders = { ...((options.headers as Record<string, string>) || {}) };
    delete customHeaders['Content-Type'];
    delete customHeaders['content-type'];

    const res = await fetch(url, {
      credentials: 'same-origin',
      ...options,
      method,
      headers: customHeaders,
      body: formData,
    });

    const contentType = res.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const data = isJson ? await res.json() : await res.text();

    if (!res.ok) {
      const errorMessage =
        (typeof data === 'object' && data && (data.error || data.details || data.message)) ||
        (typeof data === 'string' && data) ||
        `Upload failed with status ${res.status}`;
      throw new Error(errorMessage);
    }

    return (typeof data === 'object' && data !== null ? data : { message: String(data) }) as T;
  },

  // Convenience methods
  get: (endpoint: string, options?: RequestInit) =>
    apiClient.request(endpoint, { ...options, method: 'GET' }),

  post: (endpoint: string, data?: any, options?: RequestInit) =>
    apiClient.request(endpoint, {
      ...options,
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    }),

  put: (endpoint: string, data?: any, options?: RequestInit) =>
    apiClient.request(endpoint, {
      ...options,
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    }),

  patch: (endpoint: string, data?: any, options?: RequestInit) =>
    apiClient.request(endpoint, {
      ...options,
      method: 'PATCH',
      body: data ? JSON.stringify(data) : undefined,
    }),

  delete: (endpoint: string, options?: RequestInit) =>
    apiClient.request(endpoint, { ...options, method: 'DELETE' }),
};

export default apiClient;
