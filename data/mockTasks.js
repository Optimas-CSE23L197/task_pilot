// data/mockTasks.js
const now = new Date();
const d = (n) => new Date(now.getTime() + n * 86400000).toISOString();

export const mockTasks = [
  {
    id: "TSK-1001",
    title: "Prepare Q4 operations report",
    description:
      "Compile quarterly operational metrics and submit to leadership.",
    category: "Reporting",
    createdBy: "u1",
    assignedTo: "e3",
    priority: "High",
    status: "In Progress",
    startDate: d(-3),
    dueDate: d(2),
    createdAt: d(-5),
    attachments: [],
    remarks: [],
    timeline: [],
  },
];
