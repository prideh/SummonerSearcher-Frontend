import axios from 'axios';
import { useAuthStore } from '../store/authStore';
import { useErrorStore } from '../store/errorStore';

/**
 * Creates and configures an Axios instance for making API requests.
 * The baseURL is set from environment variables, pointing to the backend API.
 */
const apiClient = axios.create({
  baseURL: `${import.meta.env.VITE_API_BASE_URL}/api`,
  withCredentials: true,
});

/**
 * Request interceptor to automatically add the JWT Authorization header to every request.
 * It retrieves the token from the Zustand auth store.
 */
apiClient.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().token;
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

let refreshTokenPromise: Promise<string> | null = null;

const PROTECTED_ROUTE_PREFIXES = ['/settings', '/admin', '/two-factor-auth'];

const isProtectedRoute = (pathname: string): boolean =>
  PROTECTED_ROUTE_PREFIXES.some((prefix) => pathname.startsWith(prefix));

const isPublicRiotRequest = (url?: string): boolean =>
  Boolean(url && (url.includes('/riot/') || url.startsWith('riot/')));

/**
 * Response interceptor for global error handling.
 * Specifically, it listens for 429 (Too Many Requests) errors and displays a
 * prominent banner notification via the error store.
 * Also handles 401 Unauthorized errors with a single-flight token refresh.
 */
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Handle 429 Rate Limit
    if (error.response && error.response.status === 429) {
      useErrorStore.getState().setShowRateLimitError(true);
      return Promise.reject(error);
    }

    // Handle 401 Unauthorized (Token Expired)
    if (
      error.response &&
      error.response.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/login') &&
      !originalRequest.url?.includes('/auth/refresh-token')
    ) {
      originalRequest._retry = true;

      try {
        if (!refreshTokenPromise) {
          refreshTokenPromise = axios
            .post(
              `${import.meta.env.VITE_API_BASE_URL}/api/auth/refresh-token`,
              {},
              { withCredentials: true }
            )
            .then((res) => {
              const { jwt } = res.data;
              const auth = useAuthStore.getState();
              auth.login(jwt, auth.username || '', auth.is2faEnabled, auth.darkMode);
              return jwt as string;
            })
            .finally(() => {
              refreshTokenPromise = null;
            });
        }

        const jwt = await refreshTokenPromise;

        // Update the Authorization header for the original request
        originalRequest.headers = originalRequest.headers ?? {};
        originalRequest.headers['Authorization'] = `Bearer ${jwt}`;

        // Retry the original request
        return apiClient(originalRequest);
      } catch (refreshError) {
        const auth = useAuthStore.getState();
        const wasLoggedIn = auth.isLoggedIn || Boolean(auth.token);
        auth.clearSession();

        if (wasLoggedIn) {
          useErrorStore.getState().setSessionExpiredMessage('Your session expired. Please sign in again.');
          if (typeof window !== 'undefined' && isProtectedRoute(window.location.pathname)) {
            auth.openAuthModal('login');
          }
        }

        // If this was a public Riot endpoint failing only because of an expired Bearer header,
        // retry once anonymously so public profile/leaderboard browsing does not break or spin.
        if (isPublicRiotRequest(originalRequest.url)) {
          if (originalRequest.headers) {
            delete originalRequest.headers['Authorization'];
            delete originalRequest.headers['authorization'];
          }
          return apiClient(originalRequest);
        }

        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default apiClient;