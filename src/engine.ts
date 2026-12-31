import type { SimApi } from "./types";

let cached: SimApi | null = null;
let pending: Promise<SimApi> | null = null;

type EngineHost = {
  __sim?: SimApi;
  onmessage: unknown;
  postMessage: (m: unknown) => void;
};

async function loadEngine(): Promise<SimApi> {
  const url = `${import.meta.env.BASE_URL}engine.js`;
  const response = await fetch(url);
  if (!response.ok) throw new Error("Simulator failed to start");
  const ENGINE_SOURCE = await response.text();
  const self: EngineHost = { onmessage: null, postMessage() {} };
  const load = new Function("self", ENGINE_SOURCE);
  load(self);
  if (!self.__sim) throw new Error("Simulator failed to start");
  cached = self.__sim;
  return cached;
}

export function boot(): Promise<SimApi> {
  if (cached) return Promise.resolve(cached);
  if (!pending) pending = loadEngine();
  return pending;
}

export function bootSync(): SimApi | null {
  return cached;
}
