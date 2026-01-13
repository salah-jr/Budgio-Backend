/**
 * Notification content helper with EN/AR translations
 * Centralized notification content for push notifications
 */

export type SupportedLanguage = 'en' | 'ar';

export interface NotificationContent {
    title: string;
    body: string;
}

export const BUDGET_NOTIFICATIONS = {
    50: {
        en: {
            title: 'Half your budget used 💡',
            body: "You've used 50%. Keep tracking to stay in control.",
        },
        ar: {
            title: 'استخدمت نص الميزانية 💡',
            body: 'صرفت 50٪. كمل متابعة عشان تفضل مسيطر.',
        },
    },
    90: {
        en: {
            title: 'Budget almost reached ⚠️',
            body: '90% spent. Review before your next expense.',
        },
        ar: {
            title: 'الميزانية قربت تخلص ⚠️',
            body: 'صرفت 90٪. راجع قبل أي صرف جديد.',
        },
    },
    100: {
        en: {
            title: 'Budget limit reached 🚨',
            body: "You've hit your limit. Let's review your spending.",
        },
        ar: {
            title: 'وصلت لحد الميزانية 🚨',
            body: 'الميزانية خلصت. تعالى نراجع المصروفات.',
        },
    },
} as const;

export const DAILY_REMINDERS: Record<SupportedLanguage, string[]> = {
    en: [
        "Logged today's expenses yet? It takes 30 seconds.",
        'Small expenses add up. Track today\'s spend 💸',
        'One habit. Big control. Track your expenses today.',
        'Your future self will thank you — log today\'s spend 🙌',
        "Missed anything today? Let's capture it now.",
        'Just checking in 👀 Did you spend anything today?',
        'Tracking today = smarter choices tomorrow 📊',
        'Keep your money story accurate — log today\'s expenses.',
        'One tap closer to financial clarity ✨',
        'Your budget works better when you track daily.',
        "Today's spending matters — even the small stuff.",
        'Build the habit. Track your expenses now 🔁',
    ],
    ar: [
        'سجلت مصروفاتك النهارده؟ 30 ثانية بس.',
        'المصاريف الصغيرة بتكبر. سجل صرفك النهارده 💸',
        'عادة بسيطة = تحكم كبير. سجل مصروفاتك النهارده.',
        'نفسك في المستقبل هتشكرَك — سجل صرفك 🙌',
        'نسيت تسجل حاجة؟ تعالى نضيفها دلوقتي.',
        'بنفكرك بس 👀 صرفت حاجة النهارده؟',
        'تسجيل النهارده = قرارات أذكى بكرة 📊',
        'خليك متحكم في قصة فلوسك — سجل مصروفاتك.',
        'ضغطة واحدة وتبقى أوضح ماليًا ✨',
        'الميزانية بتشتغل أحسن لما تتابع يوميًا.',
        'صرف النهارده مهم — حتى الحاجات الصغيرة.',
        'ابني العادة. سجل مصروفاتك دلوقتي 🔁',
    ],
};

export const MONTHLY_REPORT_NOTIFICATION: Record<
    SupportedLanguage,
    NotificationContent
> = {
    en: {
        title: 'Monthly report ready 📊',
        body: 'See where your money went this month.',
    },
    ar: {
        title: 'تقريرك الشهري جاهز 📊',
        body: 'شوف فلوسك اتصرفت فين الشهر ده.',
    },
};

export const NO_SPENDING_NOTIFICATION: Record<
    SupportedLanguage,
    NotificationContent
> = {
    en: {
        title: 'No expenses today? 👀',
        body: "If you didn't spend anything, great! If you did, let's log it.",
    },
    ar: {
        title: 'مفيش مصروفات النهارده؟ 👀',
        body: 'لو ما صرفتش حاجة تمام! ولو صرفت، تعالى نسجلها.',
    },
};

export const DAILY_REMINDER_TITLE: Record<SupportedLanguage, string> = {
    en: 'Daily Reminder',
    ar: 'تذكير يومي',
};

/**
 * Get budget threshold notification content
 */
export function getBudgetNotification(
    threshold: 50 | 90 | 100,
    language: SupportedLanguage = 'en',
): NotificationContent {
    return BUDGET_NOTIFICATIONS[threshold][language];
}

/**
 * Get daily reminder message based on day of year (rotating through 12 messages)
 */
export function getDailyReminder(
    language: SupportedLanguage = 'en',
    dayOfYear?: number,
): NotificationContent {
    const day = dayOfYear ?? getDayOfYear(new Date());
    const messageIndex = day % DAILY_REMINDERS[language].length;

    return {
        title: DAILY_REMINDER_TITLE[language],
        body: DAILY_REMINDERS[language][messageIndex],
    };
}

/**
 * Get monthly report notification content
 */
export function getMonthlyReportNotification(
    language: SupportedLanguage = 'en',
): NotificationContent {
    return MONTHLY_REPORT_NOTIFICATION[language];
}

/**
 * Get no spending notification content
 */
export function getNoSpendingNotification(
    language: SupportedLanguage = 'en',
): NotificationContent {
    return NO_SPENDING_NOTIFICATION[language];
}

/**
 * Get day of year (1-366)
 */
function getDayOfYear(date: Date): number {
    const start = new Date(date.getFullYear(), 0, 0);
    const diff = date.getTime() - start.getTime();
    const oneDay = 1000 * 60 * 60 * 24;
    return Math.floor(diff / oneDay);
}
