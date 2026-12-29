import type React from "react";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type Language = "ar" | "en";

const STORAGE_KEY = "shiftly.language";

type Dict = Record<string, string>;

const en: Dict = {
  "app.name": "Shiftly",
  "app.tagline": "Snap your work schedule. Never miss a punch again.",

  "common.loading": "Loading…",
  "common.retry": "Try again",
  "common.save": "Save changes",
  "common.saving": "Saving…",
  "common.cancel": "Cancel",
  "common.continue": "Continue",
  "common.comingSoon": "Coming soon",
  "common.error": "Something went wrong",
  "common.errorBody": "We couldn't load this right now. Please try again.",
  "common.required": "This field is required",
  "common.language": "Language",
  "common.arabic": "العربية",
  "common.english": "English",

  "landing.getStarted": "Get started",
  "landing.haveAccount": "I already have an account",
  "landing.f1": "Upload a photo of the schedule",
  "landing.f2": "Confirm your own shifts",
  "landing.f3": "Get punch-in reminders",

  "auth.login": "Log in",
  "auth.signup": "Sign up",
  "auth.welcomeBack": "Welcome back",
  "auth.welcomeBackBody": "Log in to see your upcoming shifts.",
  "auth.createAccount": "Create your account",
  "auth.createAccountBody": "It takes less than a minute.",
  "auth.fullName": "Full name",
  "auth.email": "Email",
  "auth.password": "Password",
  "auth.confirmPassword": "Confirm password",
  "auth.forgot": "Forgot your password?",
  "auth.noAccount": "New here? Create an account",
  "auth.hasAccount": "Already registered? Log in",
  "auth.passwordShort": "Password must be at least 8 characters",
  "auth.passwordMismatch": "Passwords do not match",
  "auth.emailInvalid": "Enter a valid email address",
  "auth.logout": "Log out",
  "auth.loggedOut": "You are logged out",

  "forgot.title": "Reset your password",
  "forgot.body": "Enter your email and we'll send you a reset link.",
  "forgot.send": "Send reset link",
  "forgot.sent": "Check your inbox for the reset link.",
  "forgot.back": "Back to log in",

  "reset.title": "Choose a new password",
  "reset.body": "Enter a new password for your account.",
  "reset.newPassword": "New password",
  "reset.submit": "Update password",
  "reset.done": "Password updated. You can use it now.",
  "reset.invalid": "This reset link is invalid or has expired.",

  "verify.title": "Confirm your email",
  "verify.body": "We sent a confirmation link to {email}. Open it to activate your account.",
  "verify.resend": "Resend the email",
  "verify.resent": "Confirmation email sent again.",
  "verify.check": "I've confirmed — continue",
  "verify.notYet": "Not confirmed yet. Please open the link in your email.",

  "onboarding.title": "Let's set up your profile",
  "onboarding.body": "We use this to show times correctly and talk to you in your language.",
  "onboarding.timezone": "Time zone",
  "onboarding.detected": "Detected automatically",
  "onboarding.finish": "Finish setup",
  "onboarding.saved": "Profile saved",

  "nav.home": "Home",
  "nav.schedule": "My Schedule",
  "nav.upload": "Upload",
  "nav.settings": "Settings",

  "greeting.morning": "Good morning",
  "greeting.afternoon": "Good afternoon",
  "greeting.evening": "Good evening",
  "greeting.night": "Good night",
  "home.today": "Here's your day at a glance.",
  "home.nextShift": "Next shift",
  "home.todayReminders": "Today's Reminders",
  "home.noRemindersToday": "No reminders scheduled for today.",
  "home.colleaguesToday": "Working With You Today",
  "home.noColleaguesToday": "No shared shift info found for today.",
  "home.emptyTitle": "No schedule uploaded yet",
  "home.emptyBody": "Upload a photo of your work schedule and we'll pick out your shifts.",
  "home.uploadCta": "Upload schedule",
  "home.quickActions": "Quick actions",
  "home.addManual": "Add shift manually",
  "home.remindersTitle": "Punch reminders",
  "home.remindersBody": "Reminders switch on once your first shifts are confirmed.",

  "schedule.title": "My Schedule",
  "schedule.body": "Your confirmed shifts will appear here in a calendar and list view.",
  "upload.title": "Upload Schedule",
  "upload.body": "Snap a photo of your schedule or choose a file to extract your shifts automatically.",
  "upload.takePhoto": "Take a photo",
  "upload.chooseFile": "Choose a file",
  "upload.preview": "Preview",
  "upload.remove": "Remove",
  "upload.confirm": "Upload",
  "upload.uploading": "Uploading…",
  "upload.success": "Uploaded",
  "upload.successTitle": "Uploaded successfully",
  "upload.successBody": "Your schedule photo is ready. Tap analyze to extract your shifts.",
  "upload.analyze": "Analyze schedule",
  "upload.uploadAnother": "Upload another",
  "upload.errorType": "Please choose a JPG, PNG, HEIC image or a PDF file.",
  "upload.errorSize": "This file is larger than 10MB. Please choose a smaller file.",
  "upload.errorGeneric": "We couldn't upload this file. Please try again.",
  "upload.analyzing": "Reading your schedule…",
  "upload.analyzeDone": "Analysis complete",
  "upload.analyzeFoundCount": "We found {count} employee row(s) in this schedule.",
  "upload.analyzeFoundNone": "We couldn't detect any employees in this image.",
  "upload.analyzeErrorGeneric": "We couldn't analyze this schedule. Please try again.",
  "upload.analyzeRetry": "Try analyzing again",
  "upload.reviewComingSoon": "Reviewing and confirming your shifts is coming in the next step.",
  "upload.continueToReview": "Continue to review",
  "review.title": "Review Schedule",
  "review.loading": "Loading…",
  "review.notReady": "This schedule hasn't been analyzed yet.",
  "review.backToUpload": "Back to upload",
  "review.selectTitle": "Which row is you?",
  "review.selectBody": "Select your name from the schedule we detected.",
  "review.noEmployees": "We couldn't detect any employees in this schedule.",
  "review.shiftCount": "{count} day(s) detected",
  "review.reviewTitle": "Review your shifts",
  "review.reviewBody": "Check the dates and shift codes before confirming.",
  "review.dayOff": "Day off",
  "review.removeRow": "Remove",
  "review.mapCodesTitle": "New shift codes found",
  "review.mapCodesBody": "Set the start and end time for each new shift code so we can calculate your reminders.",
  "review.startTime": "Start",
  "review.endTime": "End",
  "review.confirmButton": "Confirm schedule",
  "review.confirmSuccess": "Schedule confirmed",
  "review.confirmedCount": "{count} shift(s) added to your schedule.",
  "review.confirmError": "We couldn't confirm this schedule. Please try again.",
  "review.goHome": "Go to home",

  "settings.title": "Settings",
  "settings.profile": "Profile",
  "settings.preferences": "Preferences",
  "settings.more": "More",
  "settings.notifications": "Notification settings",
  "settings.notificationsBody": "Choose how early you get reminded.",
  "settings.templates": "Shift templates",
  "settings.templatesBody": "Define your shift codes and times.",
  "settings.subscription": "Subscription",
  "settings.subscriptionBody": "Plans and billing.",
  "settings.saved": "Profile updated",
  "settings.account": "Account",

  "schedule.emptyTitle": "No confirmed shifts yet",
  "schedule.emptyBody": "Upload and confirm a schedule to see it here.",
  "shiftTemplates.title": "Shift Templates",
  "shiftTemplates.subtitle": "Manage the shift types used to read your schedules.",
  "shiftTemplates.addNew": "Add new template",
  "addShift.title": "Add Shift",
  "addShift.subtitle": "Add a shift manually to your schedule.",
  "addShift.editTitle": "Edit Shift",
  "addShift.date": "Date",
  "addShift.template": "Shift type",
  "addShift.pickTemplate": "Please choose a shift type.",
  "addShift.noTemplates": "You don't have any shift templates yet.",
  "addShift.success": "Shift added",
  "addShift.deleted": "Shift deleted",
  "addShift.delete": "Delete shift",
  "shiftTemplates.name": "Name",
  "shiftTemplates.code": "Code",
  "shiftTemplates.empty": "No shift templates yet.",
  "shiftTemplates.crossesMidnight": "Crosses midnight",
  "shiftTemplates.cancel": "Cancel",
  "shiftTemplates.addSuccess": "Template added",
  "shiftTemplates.delete": "Delete",
  "shiftTemplates.deleteTitle": "Delete this template?",
  "shiftTemplates.deleteBody": "This will permanently remove the shift type.",
  "shiftTemplates.deleteInUse": "This template is used by existing shifts or code mappings, so it can't be deleted. You can turn it off instead.",
  "shiftTemplates.deleteSuccess": "Template deleted",

  "notificationSettings.title": "Notification Settings",
  "notificationSettings.subtitle": "Choose when you want to be reminded about your shifts.",
  "notificationSettings.shiftReminder": "Shift Reminder",
  "notificationSettings.punchIn": "Punch In",
  "notificationSettings.middlePunch": "Middle Punch",
  "notificationSettings.punchOut": "Punch Out",
  "notificationSettings.minutesFrom": "minutes from",
  "notificationSettings.shiftStart": "shift start",
  "notificationSettings.shiftEnd": "shift end",
  "notificationSettings.pushTitle": "Push notifications",
  "notificationSettings.pushBody": "Turn on notifications for this device to receive shift reminders.",
  "notificationSettings.pushEnable": "Enable",
  "notificationSettings.pushEnabling": "Enabling…",
  "notificationSettings.pushEnabled": "Enabled",
  "notificationSettings.pushError": "Couldn't enable notifications. Please try again.",
};

const ar: Dict = {
  "app.name": "شفتلي",
  "app.tagline": "صوّر جدول عملك، ولا تفوت تسجيل حضور مرة أخرى.",

  "common.loading": "جارٍ التحميل…",
  "common.retry": "إعادة المحاولة",
  "common.save": "حفظ التغييرات",
  "common.saving": "جارٍ الحفظ…",
  "common.cancel": "إلغاء",
  "common.continue": "متابعة",
  "common.comingSoon": "قريبًا",
  "common.error": "حدث خطأ ما",
  "common.errorBody": "لم نتمكن من تحميل هذه الصفحة الآن. حاول مرة أخرى.",
  "common.required": "هذا الحقل مطلوب",
  "common.language": "اللغة",
  "common.arabic": "العربية",
  "common.english": "English",

  "landing.getStarted": "ابدأ الآن",
  "landing.haveAccount": "لدي حساب بالفعل",
  "landing.f1": "ارفع صورة الجدول",
  "landing.f2": "أكّد شفتاتك الخاصة",
  "landing.f3": "استلم تنبيهات الحضور",

  "auth.login": "تسجيل الدخول",
  "auth.signup": "إنشاء حساب",
  "auth.welcomeBack": "مرحبًا بعودتك",
  "auth.welcomeBackBody": "سجّل الدخول لرؤية شفتاتك القادمة.",
  "auth.createAccount": "أنشئ حسابك",
  "auth.createAccountBody": "لن يستغرق الأمر دقيقة.",
  "auth.fullName": "الاسم الكامل",
  "auth.email": "البريد الإلكتروني",
  "auth.password": "كلمة المرور",
  "auth.confirmPassword": "تأكيد كلمة المرور",
  "auth.forgot": "نسيت كلمة المرور؟",
  "auth.noAccount": "جديد هنا؟ أنشئ حسابًا",
  "auth.hasAccount": "مسجّل مسبقًا؟ سجّل الدخول",
  "auth.passwordShort": "كلمة المرور يجب أن تكون ٨ أحرف على الأقل",
  "auth.passwordMismatch": "كلمتا المرور غير متطابقتين",
  "auth.emailInvalid": "أدخل بريدًا إلكترونيًا صحيحًا",
  "auth.logout": "تسجيل الخروج",
  "auth.loggedOut": "تم تسجيل خروجك",

  "forgot.title": "استعادة كلمة المرور",
  "forgot.body": "أدخل بريدك الإلكتروني وسنرسل لك رابط الاستعادة.",
  "forgot.send": "إرسال الرابط",
  "forgot.sent": "تحقق من بريدك الإلكتروني للحصول على الرابط.",
  "forgot.back": "العودة لتسجيل الدخول",

  "reset.title": "اختر كلمة مرور جديدة",
  "reset.body": "أدخل كلمة مرور جديدة لحسابك.",
  "reset.newPassword": "كلمة المرور الجديدة",
  "reset.submit": "تحديث كلمة المرور",
  "reset.done": "تم تحديث كلمة المرور. يمكنك استخدامها الآن.",
  "reset.invalid": "رابط الاستعادة غير صالح أو منتهي الصلاحية.",

  "verify.title": "أكّد بريدك الإلكتروني",
  "verify.body": "أرسلنا رابط التأكيد إلى {email}. افتحه لتنشيط حسابك.",
  "verify.resend": "إعادة إرسال الرسالة",
  "verify.resent": "تم إرسال رسالة التأكيد مرة أخرى.",
  "verify.check": "أكّدت بريدي — متابعة",
  "verify.notYet": "لم يتم التأكيد بعد. يرجى فتح الرابط في بريدك.",

  "onboarding.title": "لنجهّز ملفك الشخصي",
  "onboarding.body": "نستخدم هذه المعلومات لعرض الأوقات بدقة ومخاطبتك بلغتك.",
  "onboarding.timezone": "المنطقة الزمنية",
  "onboarding.detected": "تم تحديدها تلقائيًا",
  "onboarding.finish": "إتمام الإعداد",
  "onboarding.saved": "تم حفظ الملف الشخصي",

  "nav.home": "الرئيسية",
  "nav.schedule": "جدولي",
  "nav.upload": "رفع",
  "nav.settings": "الإعدادات",

  "greeting.morning": "صباح الخير",
  "greeting.afternoon": "مساء الخير",
  "greeting.evening": "مساء الخير",
  "greeting.night": "طابت ليلتك",
  "home.today": "هذه نظرة سريعة على يومك.",
  "home.nextShift": "الشفت القادم",
  "home.todayReminders": "تنبيهات اليوم",
  "home.noRemindersToday": "لا توجد تنبيهات مجدولة اليوم.",
  "home.colleaguesToday": "زملاء معاك في نفس الشفت اليوم",
  "home.noColleaguesToday": "لا توجد معلومات عن زملاء لهذا اليوم.",
  "home.emptyTitle": "لم ترفع أي جدول بعد",
  "home.emptyBody": "ارفع صورة جدول عملك وسنستخرج شفتاتك تلقائيًا.",
  "home.uploadCta": "ارفع الجدول",
  "home.quickActions": "إجراءات سريعة",
  "home.addManual": "إضافة شفت يدويًا",
  "home.remindersTitle": "تنبيهات الحضور",
  "home.remindersBody": "تُفعّل التنبيهات بعد تأكيد أول شفتاتك.",

  "schedule.title": "جدولي",
  "schedule.body": "ستظهر شفتاتك المؤكدة هنا في عرض تقويم وقائمة.",
  "upload.title": "رفع الجدول",
  "upload.body": "صوّر جدول الشفتات أو اختر ملفًا ليقرأه الذكاء الاصطناعي ويستخرج شفتاتك تلقائيًا.",
  "upload.takePhoto": "التقاط صورة",
  "upload.chooseFile": "اختيار ملف",
  "upload.preview": "معاينة",
  "upload.remove": "إزالة",
  "upload.confirm": "رفع الملف",
  "upload.uploading": "جارٍ الرفع…",
  "upload.success": "تم الرفع",
  "upload.successTitle": "تم الرفع بنجاح",
  "upload.successBody": "صورة الجدول جاهزة. اضغط على تحليل الجدول لاستخراج شفتاتك.",
  "upload.analyze": "تحليل الجدول",
  "upload.uploadAnother": "رفع جدول آخر",
  "upload.errorType": "من فضلك اختر صورة JPG أو PNG أو HEIC أو ملف PDF.",
  "upload.errorSize": "حجم الملف أكبر من ١٠ ميجابايت. اختر ملفًا أصغر.",
  "upload.errorGeneric": "لم نتمكن من رفع هذا الملف. حاول مرة أخرى.",
  "upload.analyzing": "جارٍ قراءة الجدول…",
  "upload.analyzeDone": "اكتمل التحليل",
  "upload.analyzeFoundCount": "وجدنا {count} صف موظف في هذا الجدول.",
  "upload.analyzeFoundNone": "لم نتمكن من اكتشاف أي موظفين في هذه الصورة.",
  "upload.analyzeErrorGeneric": "لم نتمكن من تحليل هذا الجدول. حاول مرة أخرى.",
  "upload.analyzeRetry": "إعادة محاولة التحليل",
  "upload.reviewComingSoon": "مراجعة وتأكيد شفتاتك ستكون متاحة في الخطوة القادمة.",
  "upload.continueToReview": "متابعة للمراجعة",
  "review.title": "مراجعة الجدول",
  "review.loading": "جارٍ التحميل…",
  "review.notReady": "هذا الجدول لم يتم تحليله بعد.",
  "review.backToUpload": "الرجوع للرفع",
  "review.selectTitle": "أي صف هو أنت؟",
  "review.selectBody": "اختر اسمك من الجدول الذي اكتشفناه.",
  "review.noEmployees": "لم نتمكن من اكتشاف أي موظفين في هذا الجدول.",
  "review.shiftCount": "تم اكتشاف {count} يوم",
  "review.reviewTitle": "راجع شفتاتك",
  "review.reviewBody": "تأكد من التواريخ ورموز الشفتات قبل الاعتماد.",
  "review.dayOff": "إجازة",
  "review.removeRow": "إزالة",
  "review.mapCodesTitle": "رموز شفتات جديدة",
  "review.mapCodesBody": "حدد وقت البداية والنهاية لكل رمز جديد عشان نقدر نحسب تنبيهاتك.",
  "review.startTime": "البداية",
  "review.endTime": "النهاية",
  "review.confirmButton": "اعتماد الجدول",
  "review.confirmSuccess": "تم اعتماد الجدول",
  "review.confirmedCount": "تمت إضافة {count} شفت لجدولك.",
  "review.confirmError": "لم نتمكن من اعتماد هذا الجدول. حاول مرة أخرى.",
  "review.goHome": "الذهاب للرئيسية",

  "settings.title": "الإعدادات",
  "settings.profile": "الملف الشخصي",
  "settings.preferences": "التفضيلات",
  "settings.more": "المزيد",
  "settings.notifications": "إعدادات التنبيهات",
  "settings.notificationsBody": "حدّد وقت التنبيه قبل الشفت.",
  "settings.templates": "قوالب الشفتات",
  "settings.templatesBody": "حدّد رموز شفتاتك وأوقاتها.",
  "settings.subscription": "الاشتراك",
  "settings.subscriptionBody": "الخطط والفواتير.",
  "settings.saved": "تم تحديث الملف الشخصي",
  "settings.account": "الحساب",

  "schedule.emptyTitle": "لا توجد شفتات مؤكدة بعد",
  "schedule.emptyBody": "ارفع جدولًا واعتمده لتظهر شفتاتك هنا.",
  "shiftTemplates.title": "قوالب الشفتات",
  "shiftTemplates.subtitle": "أدر أنواع الشفتات المستخدمة في قراءة جداولك.",
  "shiftTemplates.addNew": "إضافة قالب جديد",
  "addShift.title": "إضافة شفت",
  "addShift.subtitle": "أضف شفتًا يدويًا لجدولك.",
  "addShift.editTitle": "تعديل الشفت",
  "addShift.date": "التاريخ",
  "addShift.template": "نوع الشفت",
  "addShift.pickTemplate": "من فضلك اختر نوع الشفت.",
  "addShift.noTemplates": "لا توجد قوالب شفتات بعد.",
  "addShift.success": "تمت إضافة الشفت",
  "addShift.deleted": "تم حذف الشفت",
  "addShift.delete": "حذف الشفت",
  "shiftTemplates.name": "الاسم",
  "shiftTemplates.code": "الرمز",
  "shiftTemplates.empty": "لا توجد قوالب شفتات بعد.",
  "shiftTemplates.crossesMidnight": "يعبر منتصف الليل",
  "shiftTemplates.cancel": "إلغاء",
  "shiftTemplates.addSuccess": "تمت إضافة القالب",
  "shiftTemplates.delete": "حذف",
  "shiftTemplates.deleteTitle": "حذف هذا القالب؟",
  "shiftTemplates.deleteBody": "سيتم حذف نوع الشفت نهائيًا.",
  "shiftTemplates.deleteInUse": "هذا القالب مستخدم في شفتات موجودة أو رموز مسجّلة، لذلك لا يمكن حذفه. يمكنك إيقافه بدلًا من ذلك.",
  "shiftTemplates.deleteSuccess": "تم حذف القالب",

  "notificationSettings.title": "إعدادات التنبيهات",
  "notificationSettings.subtitle": "اختر متى تحب أن يتم تذكيرك بشفتاتك.",
  "notificationSettings.shiftReminder": "تذكير قبل الشفت",
  "notificationSettings.punchIn": "بصمة الحضور",
  "notificationSettings.middlePunch": "بصمة منتصف الشفت",
  "notificationSettings.punchOut": "بصمة الانصراف",
  "notificationSettings.minutesFrom": "دقيقة من",
  "notificationSettings.shiftStart": "بداية الشفت",
  "notificationSettings.shiftEnd": "نهاية الشفت",
  "notificationSettings.pushTitle": "الإشعارات الفورية",
  "notificationSettings.pushBody": "فعّل الإشعارات لهذا الجهاز لاستقبال تذكيرات الشفتات.",
  "notificationSettings.pushEnable": "تفعيل",
  "notificationSettings.pushEnabling": "جارٍ التفعيل…",
  "notificationSettings.pushEnabled": "مُفعّل",
  "notificationSettings.pushError": "لم نتمكن من تفعيل الإشعارات. حاول مرة أخرى.",
};

const dicts: Record<Language, Dict> = { ar, en };

type I18nValue = {
  language: Language;
  dir: "rtl" | "ltr";
  setLanguage: (lang: Language) => void;
  t: (key: string, vars?: Record<string, string>) => string;
};

// Keep one context instance across hot reloads so providers and consumers always match.
const globalKey = "__shiftly_i18n_context__";
const I18nContext: React.Context<I18nValue | null> =
  ((globalThis as Record<string, unknown>)[globalKey] as React.Context<I18nValue | null> | undefined) ??
  ((globalThis as Record<string, unknown>)[globalKey] = createContext<I18nValue | null>(null)) as React.Context<I18nValue | null>;

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>("ar");

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "ar" || stored === "en") setLanguageState(stored);
  }, []);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* storage unavailable */
    }
  }, []);

  const dir: "rtl" | "ltr" = language === "ar" ? "rtl" : "ltr";

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = dir;
  }, [language, dir]);

  const t = useCallback(
    (key: string, vars?: Record<string, string>) => {
      let value = dicts[language][key] ?? dicts.en[key] ?? key;
      if (vars) {
        for (const [k, v] of Object.entries(vars)) value = value.replace(`{${k}}`, v);
      }
      return value;
    },
    [language],
  );

  const memo = useMemo(() => ({ language, dir, setLanguage, t }), [language, dir, setLanguage, t]);

  return <I18nContext.Provider value={memo}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
