const base = new URL('../', import.meta.url).href;

export const assetUrl = path => `${base}${path}`;
