export const LOCALES = ["ar", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "ar";

const en = {
  appName: "Call CRM",
  nav: { home: "Home", staff: "Staff", signOut: "Sign out", language: "العربية" },
  login: {
    title: "Sign in",
    subtitle: "Use the email and password your manager gave you.",
    email: "Email",
    password: "Password",
    submit: "Sign in",
    submitting: "Signing in…",
    invalid: "Wrong email or password.",
  },
  home: {
    welcome: "Welcome, {name}",
    roleLabel: "Your role",
    comingSoon: "Call logging, company search and reports are coming in the next phases.",
  },
  roles: { MANAGER: "Manager", STAFF: "Sales staff" },
  staff: {
    title: "Staff",
    subtitle: "Add sales staff and managers, or deactivate people who left.",
    name: "Name",
    email: "Email",
    role: "Role",
    status: "Status",
    actions: "Actions",
    active: "Active",
    inactive: "Inactive",
    you: "You",
    deactivate: "Deactivate",
    activate: "Activate",
    addTitle: "Add a person",
    password: "Temporary password",
    passwordHint: "At least 8 characters. Share it with them privately.",
    add: "Add",
    adding: "Adding…",
    added: "Added.",
    emailTaken: "Someone with this email already exists.",
    invalid: "Check the fields and try again.",
  },
};

export type Dictionary = typeof en;

const ar: Dictionary = {
  appName: "نظام متابعة المكالمات",
  nav: { home: "الرئيسية", staff: "الموظفين", signOut: "تسجيل الخروج", language: "English" },
  login: {
    title: "تسجيل الدخول",
    subtitle: "استخدم الإيميل وكلمة المرور اللي أعطاها لك المدير.",
    email: "الإيميل",
    password: "كلمة المرور",
    submit: "دخول",
    submitting: "جاري الدخول…",
    invalid: "الإيميل أو كلمة المرور غلط.",
  },
  home: {
    welcome: "أهلًا، {name}",
    roleLabel: "دورك",
    comingSoon: "تسجيل المكالمات والبحث عن الشركات والتقارير جاية في المراحل الجاية.",
  },
  roles: { MANAGER: "مدير", STAFF: "موظف مبيعات" },
  staff: {
    title: "الموظفين",
    subtitle: "أضف موظفين مبيعات أو مديرين، أو أوقف حساب اللي مشي.",
    name: "الاسم",
    email: "الإيميل",
    role: "الدور",
    status: "الحالة",
    actions: "إجراءات",
    active: "نشط",
    inactive: "موقوف",
    you: "أنت",
    deactivate: "إيقاف",
    activate: "تفعيل",
    addTitle: "إضافة شخص",
    password: "كلمة مرور مؤقتة",
    passwordHint: "٨ حروف على الأقل. ابعتها له بشكل خاص.",
    add: "إضافة",
    adding: "جاري الإضافة…",
    added: "تمت الإضافة.",
    emailTaken: "فيه حد بنفس الإيميل ده.",
    invalid: "راجع الحقول وحاول تاني.",
  },
};

const dictionaries: Record<Locale, Dictionary> = { ar, en };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}

export function isLocale(value: unknown): value is Locale {
  return LOCALES.includes(value as Locale);
}

export function dirFor(locale: Locale) {
  return locale === "ar" ? "rtl" : "ltr";
}

export function format(template: string, values: Record<string, string>) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");
}
