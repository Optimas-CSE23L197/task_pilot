import { useToastStore } from "../store/toastStore";

export function useToast() {
  const showToast = useToastStore((s) => s.showToast);
  const hideToast = useToastStore((s) => s.hideToast);
  return { showToast, hideToast };
}
