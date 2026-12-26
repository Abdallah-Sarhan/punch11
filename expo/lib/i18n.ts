import type { RuleId, ShiftKind } from "./reminders";
import { useApp, type Lang } from "./store";

const ar = {
  tabs: { today: "اليوم", schedule: "الجدول", alerts: "التنبيهات" },
  addShift: "إضافة وردية",
  nextShift: "الوردية القادمة",
  nowShift: "ورديتك الآن",
  noNext: "لا توجد ورديات قادمة",
  noNextBody: "أضف ورديتك لتصلك تنبيهات البصمة في وقتها.",
  startsIn: (d: string) => `تبدأ بعد ${d}`,
  endsIn: (d: string) => `تنتهي بعد ${d}`,
  duration: (h: number, m: number) => (h ? `${h} س${m ? ` ${m} د` : ""}` : `${m} د`),
  todayAlerts: "تنبيهات اليوم",
  noAlertsToday: "لا تنبيهات اليوم.",
  upcoming: "القادم",
  off: "راحة",
  kind: { morning: "الوردية الصباحية", evening: "الوردية المسائية", night: "الوردية الليلية" } as Record<ShiftKind, string>,
  kindShort: { morning: "صباحي", evening: "مسائي", night: "ليلي" } as Record<ShiftKind, string>,
  rule: {
    reminder: "تذكير قبل الوردية",
    punchIn: "بصمة الحضور",
    middle: "بصمة منتصف الوردية",
    punchOut: "بصمة الانصراف",
  } as Record<RuleId, string>,
  ruleDetail: (id: RuleId, n: number) =>
    id === "middle"
      ? "عند منتصف الوردية"
      : id === "punchOut"
        ? n
          ? `قبل النهاية بـ ${n} دقيقة`
          : "عند نهاية الوردية"
        : n
          ? `قبل البداية بـ ${n} دقيقة`
          : "عند بداية الوردية",
  when: "متى أُنبَّه",
  timing: "التوقيت",
  minutes: (n: number) => `${n} د`,
  offsetLabel: { reminder: "التذكير قبل البداية", punchIn: "بصمة الحضور قبل البداية", punchOut: "بصمة الانصراف قبل النهاية" },
  tone: "نغمة التنبيه",
  toneAndroid: "اختر أي نغمة من نغمات هاتفك لتنبيهات Shiftly.",
  pickTone: "اختيار نغمة من الهاتف",
  toneIos: "يشغّل الآيفون نغمة التنبيهات المحددة في إعدادات الهاتف، ولا يسمح للتطبيقات باختيار نغمة أخرى من نغماته.",
  openSettings: "فتح إعدادات التنبيهات",
  toneWeb: "اختيار النغمة وتجربة التنبيه يتوفران بعد تثبيت التطبيق على الهاتف.",
  testAlert: "جرّب التنبيه الآن",
  testSent: "سيصلك تنبيه تجريبي خلال 5 ثوانٍ",
  testTitle: "تنبيه تجريبي من Shiftly",
  testBody: "هكذا ستصلك تنبيهات البصمة.",
  denied: "التنبيهات متوقفة لهذا التطبيق. فعّلها من إعدادات الهاتف.",
  settings: "الإعدادات",
  language: "اللغة",
  type: "نوع الوردية",
  date: "التاريخ",
  start: "البداية",
  end: "النهاية",
  save: "حفظ الوردية",
  saved: "أُضيفت الوردية",
  deleted: "حُذفت الوردية",
  undo: "تراجع",
  del: "حذف",
  sampleNote: "هذه ورديات للتجربة، ولا تُرسَل لها تنبيهات.",
  clearSamples: "امسحها",
  samplesCleared: "مُسحت ورديات التجربة",
  sampleTag: "مثال",
  emptyTitle: "لا توجد ورديات",
  emptyBody: "أضف ورديتك الأولى لتبدأ التنبيهات.",
  primerTitle: "تنبيهات البصمة",
  primerBody: "ينبّهك Shiftly قبل ورديتك وعند موعد بصمة الحضور والانصراف، بنغمة هاتفك.",
  notFound: "هذه الشاشة غير موجودة",
  goHome: "العودة إلى اليوم",
};

const en: typeof ar = {
  tabs: { today: "Today", schedule: "Schedule", alerts: "Alerts" },
  addShift: "Add shift",
  nextShift: "Next shift",
  nowShift: "Your shift now",
  noNext: "No upcoming shifts",
  noNextBody: "Add your shift to get punch alerts on time.",
  startsIn: (d) => `Starts in ${d}`,
  endsIn: (d) => `Ends in ${d}`,
  duration: (h, m) => (h ? `${h} h${m ? ` ${m} min` : ""}` : `${m} min`),
  todayAlerts: "Today's alerts",
  noAlertsToday: "No alerts today.",
  upcoming: "Coming up",
  off: "Off",
  kind: { morning: "Morning shift", evening: "Evening shift", night: "Night shift" },
  kindShort: { morning: "Morning", evening: "Evening", night: "Night" },
  rule: { reminder: "Shift reminder", punchIn: "Punch in", middle: "Mid-shift punch", punchOut: "Punch out" },
  ruleDetail: (id, n) =>
    id === "middle"
      ? "At the middle of the shift"
      : id === "punchOut"
        ? n
          ? `${n} min before the end`
          : "At the end of the shift"
        : n
          ? `${n} min before the start`
          : "At the start of the shift",
  when: "When to alert me",
  timing: "Timing",
  minutes: (n) => `${n} min`,
  offsetLabel: { reminder: "Reminder before start", punchIn: "Punch in before start", punchOut: "Punch out before end" },
  tone: "Alert tone",
  toneAndroid: "Pick any of your phone's tones for Shiftly alerts.",
  pickTone: "Choose a tone from the phone",
  toneIos: "iPhone plays the alert tone set in the phone's settings and does not let apps pick another of its tones.",
  openSettings: "Open notification settings",
  toneWeb: "Choosing a tone and testing the alert are available once the app is installed on a phone.",
  testAlert: "Try the alert now",
  testSent: "A test alert arrives in 5 seconds",
  testTitle: "Test alert from Shiftly",
  testBody: "This is how punch alerts will reach you.",
  denied: "Notifications are off for this app. Turn them on in the phone's settings.",
  settings: "Settings",
  language: "Language",
  type: "Shift type",
  date: "Date",
  start: "Start",
  end: "End",
  save: "Save shift",
  saved: "Shift added",
  deleted: "Shift deleted",
  undo: "Undo",
  del: "Delete",
  sampleNote: "These are example shifts; no alerts are sent for them.",
  clearSamples: "Clear them",
  samplesCleared: "Example shifts cleared",
  sampleTag: "Example",
  emptyTitle: "No shifts",
  emptyBody: "Add your first shift to start the alerts.",
  primerTitle: "Punch alerts",
  primerBody: "Shiftly alerts you before your shift and when it is time to punch in and out, with your phone's tone.",
  notFound: "This screen doesn't exist",
  goHome: "Back to Today",
};

const dict = { ar, en };

export function useT() {
  const { lang } = useApp();
  const rtl = lang === "ar";
  return { t: dict[lang], lang, rtl, dir: (rtl ? "rtl" : "ltr") as "rtl" | "ltr" };
}

const locale = (lang: Lang) => (lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB");
const two = (n: number) => String(n).padStart(2, "0");

/** 24-hour wall-clock time in Latin digits, as a punch clock stamps it. */
export function clock(t: number): string {
  const d = new Date(t);
  return `${two(d.getHours())}:${two(d.getMinutes())}`;
}

export const span = (start: number, end: number) => `${clock(start)} – ${clock(end)}`;
export const weekday = (t: number, lang: Lang) => new Date(t).toLocaleDateString(locale(lang), { weekday: "short" });
export const longDate = (t: number, lang: Lang) =>
  new Date(t).toLocaleDateString(locale(lang), { weekday: "long", day: "numeric", month: "long" });
