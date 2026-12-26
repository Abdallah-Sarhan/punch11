import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import { DEFAULT_RULES, sampleShifts, type Rule, type RuleId, type Rules, type Shift } from "./reminders";

export type Lang = "ar" | "en";

interface State {
  /** False until the saved state has been read; screens draw with the defaults meanwhile. */
  ready: boolean;
  lang: Lang;
  shifts: Shift[];
  rules: Rules;
  /** When the person asked for a test alert to arrive. */
  testAt: number | null;
}

const KEY = "shiftly.state.v1";

let state: State = { ready: false, lang: "ar", shifts: [], rules: DEFAULT_RULES, testAt: null };
const listeners = new Set<() => void>();

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
  if (!state.ready) return;
  const { lang, shifts, rules } = state;
  AsyncStorage.setItem(KEY, JSON.stringify({ lang, shifts, rules })).catch(() => {});
}

AsyncStorage.getItem(KEY)
  .then((raw) => {
    const saved = raw ? (JSON.parse(raw) as Partial<State>) : null;
    if (!saved) return set({ ready: true, shifts: sampleShifts(Date.now()) });
    set({
      ready: true,
      lang: saved.lang === "en" ? "en" : "ar",
      shifts: Array.isArray(saved.shifts) ? saved.shifts : [],
      rules: { ...DEFAULT_RULES, ...saved.rules },
    });
  })
  .catch(() => set({ ready: true, shifts: sampleShifts(Date.now()) }));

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

export const app = {
  setLang: (lang: Lang) => set({ lang }),
  addShift: (shift: Omit<Shift, "id">) => set({ shifts: [...state.shifts, { ...shift, id: newId() }] }),
  removeShift: (id: string) => set({ shifts: state.shifts.filter((s) => s.id !== id) }),
  restoreShifts: (shifts: Shift[]) => set({ shifts: [...state.shifts, ...shifts.filter((s) => !state.shifts.some((x) => x.id === s.id))] }),
  clearSamples: () => set({ shifts: state.shifts.filter((s) => !s.sample) }),
  setRule: (id: RuleId, patch: Partial<Rule>) => set({ rules: { ...state.rules, [id]: { ...state.rules[id], ...patch } } }),
  requestTest: (seconds: number) => set({ testAt: Date.now() + seconds * 1000 }),
};
