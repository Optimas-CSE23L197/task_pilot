import { create } from "zustand";
import { fetchMasterDataService } from "../service/masterService";
import { getSessionCredentials } from "../service/api";

const EMPTY_LISTS = {
  users: [],
  departments: [],
  assets: [],
  rooms: [],
  priorities: [],
  complaints: [],
  sites: [],
  buildings: [],
  floors: [],
  zones: [],
  slaPolicies: [],
  categories: [],
};

export const useMasterStore = create((set, get) => ({
  ...EMPTY_LISTS,
  loadedFor: null,
  isLoading: false,
  error: null,

  fetchMaster: async ({ force = false } = {}) => {
    const { compCd } = getSessionCredentials();
    const key = String(compCd);

    if (get().isLoading) return;
    if (!force && get().loadedFor === key) return;

    if (get().loadedFor && get().loadedFor !== key) {
      set({ ...EMPTY_LISTS });
    }

    set({ isLoading: true, error: null });

    let res;
    try {
      res = await fetchMasterDataService();
    } catch (e) {
      set({
        isLoading: false,
        error: e?.message ?? "Failed to load master data",
      });
      return;
    }

    set((s) => ({
      users: res.users ?? s.users,
      departments: res.departments ?? s.departments,
      assets: res.assets ?? s.assets,
      rooms: res.rooms ?? s.rooms,
      priorities: res.priorities ?? s.priorities,
      complaints: res.complaints ?? s.complaints,

      sites: res.sites ?? s.sites,
      buildings: res.buildings ?? s.buildings,
      floors: res.floors ?? s.floors,
      zones: res.zones ?? s.zones,
      slaPolicies: res.slaPolicies ?? s.slaPolicies,
      categories: res.categories ?? s.categories,

      loadedFor: res.success ? key : null,
      isLoading: false,
      error:
        Array.isArray(res?.errors) && res.errors.length
          ? res.errors.join("\n")
          : null,
    }));
  },

  reset: () =>
    set({
      ...EMPTY_LISTS,
      loadedFor: null,
      isLoading: false,
      error: null,
    }),
}));
