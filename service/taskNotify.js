// service/taskNotify.js
// One place for the notification rules (tasks and complaints).
// Screens only call notifyTaskEvent() or notifyComplaintEvent().
import { notifyUsers, buildTaskBody } from "./notificationService";

// true  = on create / update the person who did it also gets a notification
//         (handy while testing alone on one phone)
// false = production: never notify yourself
const NOTIFY_SELF = true;

// true = print the step-by-step logs. Set to false before release.
const DEBUG = true;
const TAG = "[NOTIFY EVENT]";
const log = (...a) => DEBUG && console.log(TAG, ...a);

const titleOf = (event, noun) => {
  const Noun = noun.charAt(0).toUpperCase() + noun.slice(1);
  return {
    create: `New ${noun}`,
    update: `${Noun} updated`,
    assign: `${Noun} assigned to you`,
    start: `${Noun} started`,
    pause: `${Noun} paused`,
    end: `${Noun} completed`,
    chat: "New message",
    status: "Status updated",
    verify: `${Noun} verified & closed`,
  }[event];
};

// Status after the action (shown in the notification)
const STATUS_AFTER = {
  create: "Open",
  start: "In Progress",
  end: "Completed",
  verify: "Closed",
};

const prettyDate = (v) => {
  if (!v) return "";
  const d = new Date(String(v).replace(" ", "T"));
  return isNaN(d)
    ? String(v)
    : d.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};

const idsOf = (v) =>
  []
    .concat(v ?? [])
    .map(String)
    .filter((x) => x && x !== "0" && x !== "null" && x !== "undefined");

const unique = (list) => [...new Set(list)];

// "Task Intno: 32" / "Task No: TASK/26-27/000032" -> { intno: "32", no: "TASK/26-27/000032" }
export const parseSavedItem = (res) => {
  const text = typeof res === "string" ? res : JSON.stringify(res ?? {});
  const intno = text.match(/Intno:\s*(\d+)/i)?.[1] ?? null;
  const no =
    text.match(/(?:Task|Complaint)\s*No:\s*([^",\\\]]+)/i)?.[1]?.trim() ?? null;
  return { intno, no };
};

/**
 * type:  "T" task | "C" complaint
 * event: create | update | assign | start | pause | end | chat | status | verify
 * Never throws: a failed notification must not break the action.
 */
const notifyItemEvent = async ({
  type = "T",
  event,
  task: item,
  actorUsercd,
  compcd,
  note,
  statusText,
  assignedToName,
}) => {
  try {
    log("Started", { type, event, actorUsercd, compcd, intno: item?.intno });

    if (!item) {
      console.warn(TAG, "Aborted: item is missing");
      return;
    }

    const isC = type === "C";
    const actor = String(actorUsercd ?? "");

    // creator = the person who raised it, assigner = who assigned it (same person on most tasks)
    const creator = String(
      isC
        ? (item.assignedBy ?? item.createdBy ?? item.assignedByUserId ?? "")
        : (item.createdBy ?? item.assignedByUserId ?? ""),
    );
    const assigner = String(
      item.raw?.assigned_by_usercd ??
        item.assignedByUserId ??
        item.assignedBy ??
        creator ??
        "",
    );
    const assignees = idsOf(item.assignedTo);

    log("User resolution", {
      actor,
      creator,
      assigner,
      rawAssignedTo: item.assignedTo,
      assignees,
    });

    let to = [];
    switch (event) {
      case "create":
        // assigned users + the person who created it
        to = [...assignees, actor];
        break;
      case "update":
        // assigned users + creator + assigner (if there is one)
        to = [...assignees, creator, assigner];
        break;
      case "assign":
        to = assignees;
        break;
      case "start":
      case "pause":
      case "end":
      case "verify":
        to = idsOf(creator);
        break;
      case "chat":
      case "status":
        // creator wrote it -> assignee, otherwise -> creator
        to = actor === creator ? assignees : idsOf(creator);
        break;
      default:
        console.warn(TAG, "Unknown event:", event);
        return;
    }
    to = unique(idsOf(to));
    log("Resolved recipients:", to);

    if (!to.length) {
      console.warn(TAG, "Aborted: no recipients found");
      return;
    }

    const no = isC
      ? item.complaintNo || item.id || ""
      : item.taskNo || item.task_no || "";

    const selfAllowed =
      NOTIFY_SELF && (event === "create" || event === "update");

    const payload = {
      compcd,
      fromUsercd: selfAllowed ? undefined : actor, // undefined = don't skip the sender
      usercds: to,
      title: `${titleOf(event, isC ? "complaint" : "task")}${no ? ` · ${no}` : ""}`,
      body: buildTaskBody({
        createdAt: prettyDate(
          item.createdAt ?? item.createdOn ?? item.scheduledAt,
        ),
        status: (
          statusText ||
          STATUS_AFTER[event] ||
          item.status ||
          ""
        ).replace(/^\d+\.\s*/, ""),
        assignedTo: assignedToName || item.assignedToName,
        note,
      }),
      data: { type: isC ? "C" : "T", intno: item.intno ?? null },
    };

    log("Payload prepared", {
      compcd: payload.compcd,
      fromUsercd: payload.fromUsercd,
      usercds: payload.usercds,
      title: payload.title,
      data: payload.data,
    });

    const startTime = Date.now();
    const result = await notifyUsers(payload);
    log("notifyUsers returned:", result, `(${Date.now() - startTime}ms)`);
  } catch (e) {
    console.error(TAG, "FAILED:", e?.name, e?.message);
    console.error(TAG, e?.stack);
  }
};

export const notifyTaskEvent = (args) =>
  notifyItemEvent({ ...args, type: "T" });
export const notifyComplaintEvent = (args) =>
  notifyItemEvent({ ...args, type: "C" });
