import AsyncStorage from "@react-native-async-storage/async-storage";
import type { BackupKey } from "./backup";
import { useSyncExternalStore } from "react";

import {
  DEFAULT_WAKE,
  builtinTemplates,
  dateKey,
  noPunches,
  punchesFor,
  resetTemplate as resetToDefault,
  type CustomAlarm,
  type DayPlan,
  type DayPlans,
  type Leave,
  type Punch,
  type PunchEvent,
  type PunchId,
  type Reminder,
  type ShiftKind,
  type ShiftTemplate,
  type WakeSettings,
} from "./plan";

export type Lang = "ar" | "en";

/** Who the person is at work, and where their duty clock runs. Kept on the phone only. */
export interface Profile {
  name: string;
  /** The job, for example a nurse. */
  role: string;
  hospital: string;
  /** The ward or unit inside the hospital. */
  unit: string;
  /** The name printed on the duty roster, when it differs from `name`. */
  rosterName: string;
  staffNumber: string;
  /** The country the duty schedule belongs to. */
  country: string;
  /** The IANA time zone of the hospital, when it differs from the phone's. */
  timeZone: string;
}

/** The phone's own time zone, as the fallback for the work time zone. */
function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  } catch {
    return "";
  }
}

export function defaultProfile(): Profile {
  return {
    name: "",
    role: "",
    hospital: "",
    unit: "",
    rosterName: "",
    staffNumber: "",
    country: "",
    timeZone: deviceTimeZone(),
  };
}

interface Prefs {
  /** The two-minute countdown before a punch, on the lock screen and in the app. */
  countdowns: boolean;
  /** The hospital's own attendance app, opened from a punch alert. */
  attendanceUrl: string;
}

interface State {
  /** False until the saved state has been read; screens draw with the defaults meanwhile. */
  ready: boolean;
  lang: Lang;
  /** The saved shift times the planner draws on. */
  templates: ShiftTemplate[];
  /** One entry per planned day. */
  plans: DayPlans;
  /** Optional second (extra) shift on the same day. */
  extraPlans: DayPlans;
  wake: WakeSettings;
  reminders: Reminder[];
  leaves: Leave[];
  /** Annual leave the person is entitled to, in days. */
  leaveAllowance: number;
  /** Punches already confirmed or missed, newest first. */
  history: PunchEvent[];
  prefs: Prefs;
  profile: Profile;
  /** When the person asked for a test alert to arrive. */
  testAt: number | null;
}

const KEY = "shiftly.state.v2";
const LEGACY_KEY = "shiftly.state.v1";

const DEFAULTS: State = {
  ready: false,
  lang: "ar",
  templates: builtinTemplates(),
  plans: {},
  extraPlans: {},
  wake: DEFAULT_WAKE,
  reminders: [],
  leaves: [],
  leaveAllowance: 30,
  history: [],
  prefs: { countdowns: true, attendanceUrl: "" },
  profile: defaultProfile(),
  testAt: null,
};

let state: State = DEFAULTS;
const listeners = new Set<() => void>();

function persist() {
  const { ready, testAt, ...saved } = state;
  AsyncStorage.setItem(KEY, JSON.stringify(saved)).catch(() => {});
}

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
  if (state.ready) persist();
}

/** Old builds saved a flat list of shifts; keep the ones the person added as planner days. */
function migrateLegacy(saved: { shifts?: unknown; lang?: unknown }): Partial<State> {
  const lang = saved.lang === "en" ? "en" : "ar";
  const shifts = Array.isArray(saved.shifts) ? (saved.shifts as { kind?: ShiftKind; start?: number; sample?: boolean }[]) : [];
  const plans: DayPlans = {};
  for (const shift of shifts) {
    if (shift.sample || typeof shift.start !== "number" || !shift.kind) continue;
    const template = builtinTemplates().find((t) => t.kind === shift.kind);
    if (!template) continue;
    plans[dateKey(shift.start)] = { templateId: template.id };
  }
  return { lang, plans };
}

AsyncStorage.getItem(KEY)
  .then(async (raw) => {
    if (raw) {
      const saved = JSON.parse(raw) as Partial<State>;
      set({
        ready: true,
        lang: saved.lang === "en" ? "en" : "ar",
        templates: Array.isArray(saved.templates) && saved.templates.length ? saved.templates : builtinTemplates(),
        plans: saved.plans ?? {},
        extraPlans: saved.extraPlans ?? {},
        wake: { ...DEFAULT_WAKE, ...saved.wake },
        reminders: saved.reminders ?? [],
        leaves: saved.leaves ?? [],
        leaveAllowance: typeof saved.leaveAllowance === "number" ? saved.leaveAllowance : 30,
        history: saved.history ?? [],
        prefs: { ...DEFAULTS.prefs, ...saved.prefs },
        profile: { ...DEFAULTS.profile, ...saved.profile },
      });
      return;
    }
    const legacy = await AsyncStorage.getItem(LEGACY_KEY);
    set({ ready: true, ...(legacy ? migrateLegacy(JSON.parse(legacy)) : {}) });
  })
  .catch(() => set({ ready: true }));

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function useApp(): State {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  );
}

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

function replaceTemplate(template: ShiftTemplate) {
  const exists = state.templates.some((t) => t.id === template.id);
  return {
    templates: exists
      ? state.templates.map((t) => (t.id === template.id ? template : t))
      : [...state.templates, template],
  };
}

export const app = {
  setLang: (lang: Lang) => set({ lang }),

  // The roster
  setPlan: (day: Date | string, plan: DayPlan | null) => {
    const key = typeof day === "string" ? day : dateKey(day);
    const plans = { ...state.plans };
    if (plan) plans[key] = plan;
    else delete plans[key];
    set({ plans });
  },
  /** Adds, edits, or removes a second (extra/over) shift on the same day. */
  setExtraPlan: (day: Date | string, plan: DayPlan | null) => {
    const key = typeof day === "string" ? day : dateKey(day);
    const extraPlans = { ...state.extraPlans };
    if (plan) extraPlans[key] = plan;
    else delete extraPlans[key];
    set({ extraPlans });
  },

  // Saved shift times
  addTemplate: (input: { name: string; kind: ShiftKind; start: number; end: number }): string => {
    const template: ShiftTemplate = {
      id: `custom-${newId()}`,
      name: input.name.trim() || null,
      kind: input.kind,
      start: input.start,
      end: input.end,
      punches: punchesFor(input.kind),
      builtin: false,
    };
    set(replaceTemplate(template));
    return template.id;
  },
  setTemplateName: (id: string, name: string) => {
    const template = state.templates.find((t) => t.id === id);
    if (template) set(replaceTemplate({ ...template, name: name.trim() || null }));
  },
  setTemplateHours: (id: string, start: number, end: number) => {
    const template = state.templates.find((t) => t.id === id);
    if (template) set(replaceTemplate({ ...template, start, end }));
  },
  setPunch: (id: string, punch: PunchId, patch: Partial<Punch>) => {
    const template = state.templates.find((t) => t.id === id);
    if (!template) return;
    set(replaceTemplate({ ...template, punches: { ...template.punches, [punch]: { ...template.punches[punch], ...patch } } }));
  },
  resetTemplate: (id: string) => {
    const template = state.templates.find((t) => t.id === id);
    if (!template) return;
    if (template.builtin) {
      set(replaceTemplate(resetToDefault(template)));
      return;
    }
    // A shift the person added has no factory hours: keep its hours, drop its punches.
    set(replaceTemplate({ ...template, punches: noPunches() }));
  },
  removeTemplate: (id: string) => {
    const template = state.templates.find((t) => t.id === id);
    if (!template || template.builtin) return;
    const plans: DayPlans = {};
    for (const [key, plan] of Object.entries(state.plans)) {
      if (plan.templateId !== id) plans[key] = plan;
    }
    const extraPlans: DayPlans = {};
    for (const [key, plan] of Object.entries(state.extraPlans)) {
      if (plan.templateId !== id) extraPlans[key] = plan;
    }
    set({ templates: state.templates.filter((t) => t.id !== id), plans, extraPlans });
  },

  // Wake-up alarms
  setWake: (patch: Partial<WakeSettings>) => set({ wake: { ...state.wake, ...patch } }),
  addAlarm: (alarm: Omit<CustomAlarm, "id">) =>
    set({ wake: { ...state.wake, customs: [...state.wake.customs, { ...alarm, id: newId() }] } }),
  removeAlarm: (id: string) =>
    set({ wake: { ...state.wake, customs: state.wake.customs.filter((a) => a.id !== id) } }),

  // Everyday reminders
  addReminder: (reminder: Omit<Reminder, "id">): string => {
    const id = newId();
    set({ reminders: [...state.reminders, { ...reminder, id }] });
    return id;
  },
  updateReminder: (id: string, patch: Partial<Reminder>) =>
    set({ reminders: state.reminders.map((r) => (r.id === id ? { ...r, ...patch } : r)) }),
  removeReminder: (id: string) => set({ reminders: state.reminders.filter((r) => r.id !== id) }),

  // Leave
  addLeave: (leave: Omit<Leave, "id">) => set({ leaves: [...state.leaves, { ...leave, id: newId() }] }),
  removeLeave: (id: string) => set({ leaves: state.leaves.filter((l) => l.id !== id) }),
  setLeaveAllowance: (leaveAllowance: number) => set({ leaveAllowance }),

  // Punch history
  logPunch: (event: Omit<PunchEvent, "id">) => {
    if (state.history.some((e) => e.punch === event.punch && e.at === event.at)) return;
    set({ history: [{ ...event, id: newId() }, ...state.history].slice(0, 200) });
  },
  confirmPunch: (id: string) =>
    set({ history: state.history.map((e) => (e.id === id ? { ...e, status: "confirmed" } : e)) }),

  // The person and their work time zone
  setProfile: (patch: Partial<Profile>) => set({ profile: { ...state.profile, ...patch } }),

  /** Puts back a backup read from text, replacing what is on the phone now. */
  restore: (data: Partial<Record<BackupKey, unknown>>) => {
    set({ ...DEFAULTS, ...(data as Partial<State>), ready: true });
  },

  /** Throws away everything the person entered and starts from the defaults again. */
  erase: () => {
    AsyncStorage.removeItem(KEY).catch(() => {});
    AsyncStorage.removeItem(LEGACY_KEY).catch(() => {});
    set({ ...DEFAULTS, ready: true });
  },

  // Settings
  setPref: (patch: Partial<Prefs>) => set({ prefs: { ...state.prefs, ...patch } }),
  requestTest: (seconds: number) => set({ testAt: Date.now() + seconds * 1000 }),
};

export type { PunchEvent, Reminder };
