import Constants from 'expo-constants';
import { Platform } from 'react-native';

const API_PORT = 5000;

/**
 * Host of the computer that serves the Expo bundle, for example "192.168.0.12".
 * Expo Go fills this in when the phone loads the project from that computer.
 */
const readPackagerHost = (): string | null => {
    const hostUri = Constants.expoConfig?.hostUri
        ?? Constants.expoGoConfig?.debuggerHost
        ?? null;
    if (!hostUri) return null;

    const host = hostUri.split(':')[0]?.trim();
    return host || null;
};

/**
 * API address for the current network. The phone uses the same computer
 * that runs Expo, so the LAN IP does not have to be typed into the source.
 */
export const getApiBaseUrl = (): string => {
    const host = readPackagerHost();
    if (host) return `http://${host}:${API_PORT}/api`;

    // Android emulator reaches the development computer through this alias.
    if (Platform.OS === 'android') return `http://10.0.2.2:${API_PORT}/api`;
    return `http://localhost:${API_PORT}/api`;
};
