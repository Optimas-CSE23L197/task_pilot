import { apiList, fail } from "./api";

const MASTER_ENDPOINTS = {
  users: "users.php",
  departments: "department.php",
  assets: "assets.php",
  rooms: "rooms.php",
  priorities: "priorities.php",
  complaints: "complaints.php",

  // Complaint-form location/SLA masters (confirmed APIs)
  sites: "sites.php",
  buildings: "buildings.php",
  floors: "floors.php",
  zones: "zone.php",
  slaPolicies: "sla_policies.php",
  categories: "complaint_categories.php",
};

// master = { code, name }   |   transaction = { intno, <entity>_name }
const MODULE_TYPE = {
  users: "master",
  departments: "master",
  assets: "master",
  rooms: "master",
  priorities: "master",
  complaints: "transaction",

  sites: "master",
  buildings: "master",
  floors: "master",
  zones: "master",
  slaPolicies: "master",
  categories: "master",
};

// Extra fields preserved on each option (parent codes, SLA timings)
const EXTRA_FIELDS = {
  buildings: ["sitecd", "site_name"],
  floors: ["sitecd", "site_name", "buildingcd", "building_name"],
  zones: [
    "sitecd",
    "site_name",
    "buildingcd",
    "building_name",
    "floorcd",
    "floor_name",
  ],
  rooms: ["sitecd", "buildingcd", "floorcd"],
  slaPolicies: [
    "categorycd",
    "category_name",
    "prioritycd",
    "priority_name",
    "departmentcd",
    "department_name",
    "sitecd",
    "site_name",
    "response_minutes",
    "resolution_minutes",
  ],
  categories: [
    "root_cause",
    "default_departmentcd",
    "default_department_name",
    "default_assignee_usercd",
    "default_assignee_name",
    "default_prioritycd",
    "default_priority_name",
    "required_skillcd",
    "required_skill_name",
  ],
};

// Optional per-kind label override (fixes duplicate names like "Ground Floor")
const KIND_LABEL = {
  buildings: (row) =>
    row.site_name ? `${row.name} — ${row.site_name}` : row.name,
  floors: (row) =>
    row.building_name ? `${row.name} — ${row.building_name}` : row.name,
  zones: (row) =>
    row.floor_name ? `${row.name} — ${row.floor_name}` : row.name,
};

const has = (v) => v !== undefined && v !== null && v !== "";

const isActive = (v) =>
  v === undefined ||
  v === null ||
  v === "Y" ||
  v === "y" ||
  v === 1 ||
  v === true ||
  v === "1";

const pick = (row, keys) => {
  for (const k of keys) {
    const v = row[k];
    if (has(v) && String(v) !== "0") return v;
  }
  return null;
};

const singular = (kind) =>
  ({
    users: "user",
    departments: "department",
    assets: "asset",
    rooms: "room",
    priorities: "priority",
    complaints: "complaint",
    tasks: "task",
  })[kind] ?? kind.replace(/s$/, "");

const composeLabel = (row, kind) => {
  if (kind === "complaints") {
    const no = row.complaint_no;
    const title = row.title ?? row.description;
    if (no && title) return `${no} — ${title}`;
    return no || title || null;
  }
  const noKey = Object.keys(row).find((k) => k.endsWith("_no"));
  return noKey ? row[noKey] : null;
};

const toOption = (row, kind) => {
  if (!row) return null;

  const type = MODULE_TYPE[kind];
  let id, name;

  if (type === "master") {
    id = pick(row, ["code", "intno", "id"]);
    const rawName = pick(row, ["name", "title", "user_name"]);
    name = KIND_LABEL[kind]?.(row) ?? rawName;

    const extras = {};
    for (const k of EXTRA_FIELDS[kind] ?? []) {
      if (has(row[k])) extras[k] = row[k];
    }

    if (!id) return null;
    return {
      id: String(id),
      name: has(name) ? String(name) : String(id),
      ...extras,
    };
  }

  id = pick(row, ["intno", "id"]);
  const exactName = pick(row, [`${singular(kind)}_name`]);
  const composed = composeLabel(row, kind);
  const generic = pick(row, ["name", "title"]);
  name = exactName ?? composed ?? generic;

  if (!id) return null;
  return {
    id: String(id),
    name: has(name) ? String(name) : String(id),
  };
};

const toOptions = (rows, kind) => {
  const seen = new Map();
  rows
    .filter((r) => r && isActive(r.activeyn))
    .forEach((r) => {
      const o = toOption(r, kind);
      if (o && !seen.has(o.id)) seen.set(o.id, o);
    });
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
};

const parseRows = (data) => {
  let d = data;
  if (typeof d === "string") {
    try {
      d = JSON.parse(d);
    } catch {
      return { error: "Server did not return valid JSON" };
    }
  }
  if (Array.isArray(d)) return { rows: d };
  if (d && typeof d === "object") {
    if (Array.isArray(d.data)) return { rows: d.data };
    if (Array.isArray(d.rows)) return { rows: d.rows };
  }
  return {
    error: (d && (d.message || d.error)) || "Unexpected response from server",
  };
};

async function fetchList(kind) {
  const res = await apiList(MASTER_ENDPOINTS[kind], { showall: "N" });
  if (!res.success) return res; // api.js already showed the toast

  const { rows, error } = parseRows(res.data);
  if (!rows)
    return { success: false, error: `${kind}: ${error}`, parseFailed: true };

  return { success: true, options: toOptions(rows, kind) };
}

export async function fetchMasterDataService() {
  const kinds = Object.keys(MASTER_ENDPOINTS);
  const results = await Promise.all(kinds.map(fetchList));

  const out = {
    users: null,
    departments: null,
    assets: null,
    rooms: null,
    priorities: null,
    complaints: null,
    sites: null,
    buildings: null,
    floors: null,
    zones: null,
    slaPolicies: null,
    categories: null,
    errors: [],
  };

  kinds.forEach((kind, i) => {
    const r = results[i];
    if (r.success) out[kind] = r.options;
    else if (!r.cancelled) out.errors.push(r.error || `Couldn't load ${kind}`);
  });

  // Request failures were already toasted by api.js (one per call).
  // Show ONE toast for responses that arrived but couldn't be read.
  const parseErrors = results.filter((r) => r.parseFailed).map((r) => r.error);
  if (parseErrors.length) fail(parseErrors[0]);

  return { success: out.errors.length === 0, ...out };
}
