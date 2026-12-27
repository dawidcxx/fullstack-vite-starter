import { getConfig } from "fullstack-vite-glue/client";

function getViteConfig(key: `VITE_${string}`): string {
  const value = getConfig(key);
  if (!value) {
    throw new Error(`Missing runtime config: ${key}`);
  }
  return value;
}

export const configService = {
  get(key: `VITE_${string}`): string {
    return getViteConfig(key);
  },
};