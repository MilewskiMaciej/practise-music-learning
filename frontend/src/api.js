export const BASE_PATH = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');

export const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export function apiUrl(path) {
  if (!path) return API_BASE;
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path
}`;
  return `${API_BASE
}${normalized
}`;
}

export function appPath(routePath) {
  const normalized = routePath.startsWith('/') ? routePath : `/${routePath
}`;
  if (!BASE_PATH) return normalized;
  return normalized === '/' ? `${BASE_PATH
}/` : `${BASE_PATH
}${normalized
}`;
}
