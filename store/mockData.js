// store/mockData.js
import { mockEmployees, currentUser } from "../data/mockEmployees";
import { mockTasks } from "../data/mockTasks";
import { mockComplaints } from "../data/mockComplaints";

export const employeesById = Object.fromEntries(
  mockEmployees.map((e) => [e.id, e]),
);

export const getEmployeeName = (id) => {
  if (!id) return null;
  if (id === currentUser.id) return currentUser.name;
  return employeesById[id]?.name || id;
};

export const tasksSeed = mockTasks;
export const complaintsSeed = mockComplaints;
