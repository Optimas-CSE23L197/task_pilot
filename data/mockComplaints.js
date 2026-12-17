// data/mockComplaints.js
const now = new Date();
const d = (n) => new Date(now.getTime() + n * 86400000).toISOString();

export const mockComplaints = [
  {
    id: "CMP-2001",
    title: "AC not working in Block C",
    description: "Cooling failure across three cabins since Monday.",
    category: "Facilities",
    reportedBy: "e2",
    assignedTo: "e1",
    priority: "High",
    status: "In Progress",
    createdAt: d(-2),
    attachments: [],
    remarks: [],
    timeline: [],
  },
];
