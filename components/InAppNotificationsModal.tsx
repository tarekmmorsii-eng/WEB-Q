import DeleteIcon from './DeleteIcon';
import ModalLogo from './ModalLogo';
import SettingsDialogIcon from './SettingsDialogIcon';
import React from 'react';
import { X, Bell, BellOff, Inbox, CheckCheck, Info, Lightbulb, Sparkles, Gift, Megaphone, Settings } from 'lucide-react';
import clsx from 'clsx';
import { InAppNotification } from '../hooks/useNotifications';
import { formatRelativeTime, Language } from '../i18n/translations';

interface InAppNotificationsModalProps {
    isOpen: boolean;
    fromSettings?: boolean;
    onClose: () => void;
    notifications: InAppNotification[];
    unreadCount: number;
    onMarkAsRead: (id: string) => void;
    onMarkAllAsRead: () => void;
    onDeleteNotification: (id: string) => void;
    onClearAll: () => void;
    language: string;
    onOpenAlarmSettings?: () => void;
    onNavigateToPage?: (page?: number, ayahNumber?: number, surahNumber?: number) => void;
    t: any;
}

/**
 * الحصول على أيقونة نوع الإشعار
 */
const getTypeIcon = (type: InAppNotification['type'], customIcon?: string) => {
    if (customIcon) {
        return <span className="text-lg">{customIcon}</span>;
    }
    switch (type) {
        case 'info': return <Info size={18} />;
        case 'tip': return <Lightbulb size={18} />;
        case 'update': return <Megaphone size={18} />;
        case 'welcome': return <Sparkles size={18} />;
        case 'achievement': return <Gift size={18} />;
        default: return <Bell size={18} />;
    }
};

export default function InAppNotificationsModal({
    isOpen,
    fromSettings,
    onClose,
    notifications,
    unreadCount,
    onMarkAsRead,
    onMarkAllAsRead,
    onDeleteNotification,
    onClearAll,
    language,
    onOpenAlarmSettings,
    onNavigateToPage,
    t,
}: InAppNotificationsModalProps) {
    if (!isOpen) return null;

    const isRTL = language === 'ar' || language === 'fa' || language === 'ur';

    // ⭐ حل مفاتيح الترجمة - إذا كان العنوان/الرسالة مفتاح ترجمة (يحتوي على _) استخدمه
    const resolveText = (text: string, notification?: InAppNotification): string => {
        let resolved = text;
        if (t && t[text]) resolved = t[text];

        // استبدال {surahName} باسم السورة من المصدر الأصلي t.surahNames
        if (notification?.surahNumber && t?.surahNames) {
            const surahName = t.surahNames[notification.surahNumber - 1] || '';
            resolved = resolved.replace('{surahName}', surahName);
        }

        return resolved;
    };

    // ⭐ حذف الإشعار تلقائياً عند الضغط والانتقال للصفحة المطلوبة
    const handleNotificationClick = (notification: InAppNotification) => {
        console.log('Clicked Notification:', notification);
        
        if (onNavigateToPage) {
            // @ts-ignore - محاولة استخراج البيانات بمرونة عالية
            const payload = notification.data || notification.extra || notification || {};
            
            const page = payload.page ? Number(payload.page) : payload.targetPage ? Number(payload.targetPage) : undefined;
            const surah = payload.surah ? Number(payload.surah) : payload.surahNumber ? Number(payload.surahNumber) : undefined;
            const ayah = payload.ayah ? Number(payload.ayah) : payload.ayahNumber ? Number(payload.ayahNumber) : undefined;
            
            if (page || surah) {
                onNavigateToPage(page || undefined, ayah, surah);
                onDeleteNotification(notification.id);
                onClose();
                return;
            }
        }
        
        onMarkAsRead(notification.id);
    };

    return (
        <div
            className="app-modal dialog-harmonized fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-200"
            data-notification-inbox
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div
                className={clsx(
                    "bg-[var(--bg-card)] rounded-2xl shadow-2xl w-full flex flex-col overflow-hidden border border-[var(--border-primary)]",
                    "max-w-md max-h-[85vh] animate-in zoom-in-95 slide-in-from-bottom-4 duration-300"
                )}
            >
                {/* Header */}
                <div className="dialog-surface-subtle border-b border-[var(--border-primary)] p-4 flex justify-between items-center gap-2 shrink-0">
                    <div className="flex flex-wrap items-center gap-3 min-w-0">
                        {!fromSettings && (
                            <div className="relative">
                                <Bell size={22} className="text-[var(--dialog-accent)]" aria-hidden="true" />
                                {unreadCount > 0 && (
                                    <span aria-hidden="true" className="absolute -top-1.5 -right-1.5 min-w-4 h-4 px-0.5 bg-[var(--dialog-primary)] text-[var(--dialog-on-primary)] text-[9px] font-bold rounded-full flex items-center justify-center">
                                        {unreadCount > 9 ? '9+' : unreadCount}
                                    </span>
                                )}
                            </div>
                        )}
                        <h2 className="modal-branded-title text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
                            {fromSettings ? <SettingsDialogIcon icon={Inbox} /> : <ModalLogo />}
                            {t.inAppNotifModalTitle}
                            {onOpenAlarmSettings && (
                                <button
                                    type="button"
                                    onClick={onOpenAlarmSettings}
                                    className="dialog-action p-1.5 rounded-full"
                                    title={t.notificationManagerTitle}
                                    aria-label={t.notificationManagerTitle}
                                >
                                    <Settings size={16} />
                                </button>
                            )}
                        </h2>
                        {unreadCount > 0 && (
                            <span className="border border-[var(--dialog-edge)] bg-[var(--dialog-selected)] text-[var(--dialog-ink)] text-xs font-bold px-2 py-0.5 rounded-full">
                                {unreadCount} {t.inAppNotifNewBadge}
                            </span>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={t.close}
                        className="modal-standard-close"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Actions Bar */}
                {notifications.length > 0 && (
                    <div className={clsx(
                        "dialog-surface-subtle flex flex-wrap items-center gap-2 px-4 py-2 border-b border-[var(--border-primary)] shrink-0",
                        isRTL ? "flex-row-reverse" : ""
                    )}>
                        {unreadCount > 0 && (
                            <button
                                type="button"
                                onClick={onMarkAllAsRead}
                                className="dialog-action flex min-h-10 items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs"
                            >
                                <CheckCheck size={14} />
                                <span>{t.inAppNotifMarkAllRead}</span>
                            </button>
                        )}
                        <div className="flex-1" />
                        {notifications.length > 0 && (
                            <button
                                type="button"
                                onClick={onClearAll}
                                className="dialog-action dialog-action--danger flex min-h-10 items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs"
                            >
                                <DeleteIcon size={14} />
                                <span>{t.inAppNotifClearAll}</span>
                            </button>
                        )}
                    </div>
                )}

                {/* Notifications List */}
                <div className="flex-1 overflow-y-auto min-h-0">
                    {notifications.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
                            <div className="dialog-surface-subtle w-16 h-16 rounded-full flex items-center justify-center mb-4">
                                <BellOff size={28} className="dialog-muted" aria-hidden="true" />
                            </div>
                            <p className="text-[var(--text-primary)] font-medium text-sm mb-1">
                                {t.inAppNotifEmpty}
                            </p>
                            <p className="dialog-muted text-xs">
                                {t.inAppNotifEmptyDesc}
                            </p>
                        </div>
                    ) : (
                        <div className="divide-y divide-[var(--border-primary)]">
                            {[...notifications]
                                .filter((n, _, self) => {
                                    // إخفاء الإشعار القديم المكرر (الذي يحمل عنوان "إشعارات" فقط) إذا كان هناك إشعار حديث ومفصل وصل في نفس الوقت
                                    const isLegacyDuplicate = (n.title === t.notifications || n.title === 'إشعارات') &&
                                        self.some(other => 
                                            other.id !== n.id && 
                                            other.title !== t.notifications &&
                                            other.title !== 'إشعارات' &&
                                            Math.abs(other.createdAt - n.createdAt) < 60000
                                        );
                                    return !isLegacyDuplicate;
                                })
                                .sort((a, b) => b.createdAt - a.createdAt).map((notification) => (
                                <div
                                    key={notification.id}
                                    onClick={() => handleNotificationClick(notification)}
                                    className={clsx(
                                        "relative p-4 transition-colors duration-200 cursor-pointer hover:bg-[var(--dialog-pressed)]",
                                        notification.isRead
                                            ? "bg-[var(--bg-card)]"
                                            : "bg-[var(--dialog-selected)]"
                                    )}
                                >
                                    {/* Unread indicator dot */}
                                    {!notification.isRead && (
                                        <div aria-hidden="true" className="absolute top-2 end-2 w-2 h-2 bg-[var(--dialog-accent)] rounded-full" />
                                    )}

                                    <div className="flex gap-3">
                                        {/* Icon */}
                                        <div className="dialog-surface-subtle w-9 h-9 rounded-full flex items-center justify-center shrink-0 text-[var(--dialog-accent)]">
                                            {getTypeIcon(notification.type, notification.icon)}
                                        </div>

                                        {/* Content */}
                                        <div className="flex-1 min-w-0">
                                            <h3 className={clsx(
                                                "text-sm mb-0.5 leading-tight line-clamp-1 text-[var(--dialog-ink)]",
                                                notification.isRead ? "font-medium" : "font-bold"
                                            )}>
                                                {resolveText(notification.title || notification.message, notification)}
                                            </h3>
                                            {notification.message && notification.title && notification.message !== notification.title && (
                                                <p className="dialog-muted text-xs mb-0.5 leading-tight line-clamp-2">
                                                    {resolveText(notification.message, notification)}
                                                </p>
                                            )}
                                            <span className="dialog-muted text-xs mt-1 inline-block">
                                                {formatRelativeTime(notification.createdAt, language as Language)}
                                            </span>
                                        </div>

                                        {/* Delete button */}
                                        <button
                                            type="button"
                                            aria-label={t.delete}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onDeleteNotification(notification.id);
                                            }}
                                            className="dialog-action dialog-action--danger inline-flex justify-center items-center size-10 rounded-lg shrink-0 self-center"
                                        >
                                            <DeleteIcon size={14} />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
