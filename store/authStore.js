import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  clearGoogleCredentials,
  setGoogleCredentials,
} from "../service/google/googleAuth.service";

const normalizeCompany = (c = {}) => ({
  ...c,
  id: c.compcd ?? c.compCd ?? c.id ?? null,
  name: c.compnm ?? c.compname ?? c.name ?? "",
  gdclientid: c.gdclientid ?? null,
  gdclientsecret: c.gdclientsecret ?? null,
  gdrefreshtoken: c.gdrefreshtoken ?? null,
});

const normalizeUser = (u = {}, compCd = null) => {
  const usercd = u.usercd ?? u.userCd ?? u.empcode ?? u.id ?? null;
  const comp = u.compcd ?? u.compCd ?? compCd;

  return {
    ...u,
    id: usercd != null ? String(usercd) : null,
    usercd: usercd != null ? String(usercd) : null,
    compcd: comp != null ? String(comp) : null,
    name: u.usernm ?? u.name ?? u.username ?? u.empname ?? "",
    employeeId: u.employee_code ?? u.employeeId ?? "",
  };
};

export const useAuthStore = create(
  persist(
    (set, get) => ({
      company: null,
      user: null,
      hydrated: false,

      setCompany: (companyData) => {
        const normalized = normalizeCompany(companyData);

        set({ company: normalized });

        if (
          normalized.gdclientid &&
          normalized.gdclientsecret &&
          normalized.gdrefreshtoken
        ) {
          setGoogleCredentials({
            clientId: normalized.gdclientid,
            clientSecret: normalized.gdclientsecret,
            refreshToken: normalized.gdrefreshtoken,
          });
        }
      },
      loginUser: (userObj) =>
        set({ user: normalizeUser(userObj, get().company?.id ?? null) }),
      logout: () => {
        set({ user: null, company: null });
        clearGoogleCredentials();
      },
    }),
    {
      name: "taskpilot-auth",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ company: s.company, user: s.user }),
      onRehydrateStorage: () => (state) => {
        useAuthStore.setState({ hydrated: true });

        if (
          state?.company?.gdclientid &&
          state?.company?.gdclientsecret &&
          state?.company?.gdrefreshtoken
        ) {
          setGoogleCredentials({
            clientId: state.company.gdclientid,
            clientSecret: state.company.gdclientsecret,
            refreshToken: state.company.gdrefreshtoken,
          });
        }
      },
    },
  ),
);
