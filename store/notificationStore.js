import { create } from "zustand";
import { mockNotifications } from "../data/mockNotifications";

const uid = () => `n-${Date.now()}-${Math.floor(Math.random() * 9999)}`;

export const useNotificationStore = create((set, get) => ({
  items: mockNotifications,

  unreadCount: () => get().items.filter((n) => !n.read).length,

  push: ({ to, from, title, body, entityType, entityId }) =>
    set((s) => ({
      items: [
        {
          id: uid(),
          to,
          from,
          title,
          body,
          entityType, // 'task' | 'complaint'
          entityId,
          read: false,
          createdAt: new Date().toISOString(),
        },
        ...s.items,
      ],
    })),

  markRead: (id) =>
    set((s) => ({
      items: s.items.map((n) => (n.id === id ? { ...n, read: true } : n)),
    })),

  markAllRead: (userId) =>
    set((s) => ({
      items: s.items.map((n) => (n.to === userId ? { ...n, read: true } : n)),
    })),

  forUser: (userId) => get().items.filter((n) => n.to === userId),
}));
