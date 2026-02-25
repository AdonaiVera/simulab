import type { SimulabApi } from "../preload/index";

declare global {
  interface Window {
    colmena: SimulabApi;
  }
}
