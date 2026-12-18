import Constants from "expo-constants";

// The live API is the default so the app works out of the box. To use a local API instead, create a
// file named .env in the mobile folder with:  EXPO_PUBLIC_API_URL=http://<your-pc-ip>:5000/api/v1
const DEFAULT_API = "https://procuredeskapi.onrender.com/api/v1";
const extra = (Constants.expoConfig?.extra ?? {}) as { apiUrl?: string };

export const API_URL = (process.env.EXPO_PUBLIC_API_URL || extra.apiUrl || DEFAULT_API).replace(/\/+$/, "");
