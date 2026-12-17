import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

const STORAGE_KEY_API_URL = '@proga_api_gateway_url';

export const DEFAULT_PRODUCTION_API_URL = 'https://proga-api.duckdns.org/api/v1';
export const DEFAULT_PRODUCTION_WS_URL = 'wss://proga-api.duckdns.org/ws-proga/websocket';

const normalizeUrl = (url?: string | null): string => {
  if (!url) return '';
  return url.trim().replace(/\/+$/, '');
};

export const getConfiguredProductionApiUrl = (): string => {
  const fromEnv = normalizeUrl(process.env.EXPO_PUBLIC_API_GATEWAY_URL);
  if (fromEnv && !fromEnv.includes('yourdomain.com') && !fromEnv.includes('<')) {
    return fromEnv;
  }
  const fromExtra = normalizeUrl((Constants.expoConfig?.extra as any)?.apiGatewayUrl);
  if (fromExtra && !fromExtra.includes('yourdomain.com') && !fromExtra.includes('<')) {
    return fromExtra;
  }
  return DEFAULT_PRODUCTION_API_URL;
};

export const getDefaultApiUrl = (): string => {
  return getConfiguredProductionApiUrl();
};

export const getWsUrlFromApiUrl = (apiUrl: string): string => {
  const configuredWs = normalizeUrl(process.env.EXPO_PUBLIC_WS_URL);
  if (
    configuredWs &&
    !configuredWs.includes('yourdomain.com') &&
    !configuredWs.includes('<')
  ) {
    return configuredWs;
  }

  const clean = normalizeUrl(apiUrl);
  const isHttps = /^https:\/\//i.test(clean);
  const match = clean.match(/^https?:\/\/([^/]+)/i);
  const authority = match ? match[1] : '';

  if (!authority) {
    return DEFAULT_PRODUCTION_WS_URL;
  }

  if (isHttps) {
    return `wss://${authority}/ws-proga/websocket`;
  }

  const hostOnly = authority.split(':')[0] || 'localhost';
  return `ws://${hostOnly}:8082/ws-proga/websocket`;
};

export const configService = {
  getApiUrl: async (): Promise<string> => {
    try {
      const savedUrl = await AsyncStorage.getItem(STORAGE_KEY_API_URL);
      if (savedUrl && savedUrl.trim()) {
        return normalizeUrl(savedUrl);
      }
    } catch (e) {
      console.error('Error reading API URL from storage:', e);
    }
    return getDefaultApiUrl();
  },

  setApiUrl: async (url: string): Promise<void> => {
    try {
      const formatted = normalizeUrl(url);
      await AsyncStorage.setItem(STORAGE_KEY_API_URL, formatted);
    } catch (e) {
      console.error('Error saving API URL to storage:', e);
    }
  },

  resetApiUrl: async (): Promise<string> => {
    const defaultUrl = getDefaultApiUrl();
    await AsyncStorage.setItem(STORAGE_KEY_API_URL, defaultUrl);
    return defaultUrl;
  },

  getWsUrlFromApiUrl,
};
