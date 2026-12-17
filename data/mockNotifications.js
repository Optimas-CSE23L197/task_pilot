const d = (mins) => new Date(Date.now() - mins * 60000).toISOString();

export const mockNotifications = [
  {
    id: "n-1",
    to: "u1",
    from: "e3",
    title: "Task completed",
    body: 'Rohan marked "Prepare Q4 operations report" as completed — awaiting your review.',
    entityType: "task",
    entityId: "TSK-1001",
    read: false,
    createdAt: d(30),
  },
  {
    id: "n-2",
    to: "u1",
    from: "e1",
    title: "Complaint in progress",
    body: 'Aarav started working on "AC not working in Block C".',
    entityType: "complaint",
    entityId: "CMP-2001",
    read: false,
    createdAt: d(120),
  },
  {
    id: "n-3",
    to: "e3",
    from: "u1",
    title: "New task assigned",
    body: 'You have been assigned "Prepare Q4 operations report".',
    entityType: "task",
    entityId: "TSK-1001",
    read: true,
    createdAt: d(240),
  },
];
