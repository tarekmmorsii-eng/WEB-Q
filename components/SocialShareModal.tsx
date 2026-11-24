import ModalLogo from './ModalLogo';
import SettingsDialogIcon from './SettingsDialogIcon';
import React from 'react';
import { X, MessageCircle, Send, Facebook, MessageSquare, Copy, Share, Share2 } from 'lucide-react';
import { translations, Language } from '../i18n/translations';

interface SocialShareModalProps {
    fromSettings?: boolean;
    isOpen: boolean;
    onClose: () => void;
    currentLanguage: Language;
    shareUrl?: string;
    shareTitle?: string;
    shareText?: string;
}

export default function SocialShareModal({
    isOpen,
    onClose,
    currentLanguage,
    shareUrl = 'https://play.google.com/store/apps/details?id=com.mushafalmurajaa.app',
    shareTitle,
    shareText,
    fromSettings
}: SocialShareModalProps) {
    const t = translations[currentLanguage];
    
    if (!isOpen) return null;

    const defaultTitle = t.shareAppTitle;
    const defaultText = t.shareAppText;

    const finalTitle = shareTitle || defaultTitle;
    const finalText = shareText || defaultText;
    const fullMessage = `${finalTitle}\n${finalText}\n${shareUrl}`;

    const shareOptions = [
        {
            name: 'WhatsApp',
            icon: MessageCircle,

            url: `https://wa.me/?text=${encodeURIComponent(fullMessage)}`
        },
        {
            name: 'Telegram',
            icon: Send,

            url: `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(finalText)}`
        },
        {
            name: 'Messenger',
            icon: MessageSquare,

            url: `fb-messenger://share/?link=${encodeURIComponent(shareUrl)}` // Note: Desktop might need a different handling
        },
        {
            name: 'Facebook',
            icon: Facebook,

            url: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`
        }
    ];

    const handleCopyLink = async () => {
        try {
            await navigator.clipboard.writeText(shareUrl);
            alert(t.linkCopied);
        } catch (err) {
            console.error('Failed to copy:', err);
        }
    };

    const handleNativeShare = async () => {
        if (navigator.share) {
            try {
                await navigator.share({
                    title: finalTitle,
                    text: finalText,
                    url: shareUrl
                });
                onClose();
            } catch (err) {
                console.error('Native share failed:', err);
            }
        }
    };

    return (
        <div className="app-modal dialog-harmonized fixed inset-0 bg-black/60 z-[110] flex items-center justify-center p-4 animate-in fade-in duration-300 backdrop-blur-sm">
            <div 
                className="bg-[var(--bg-card)] rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden border border-[var(--border-primary)] animate-in zoom-in duration-300"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="p-4 border-b border-[var(--border-primary)] flex justify-between items-center bg-[var(--bg-secondary)]">
                    <h3 className="modal-branded-title text-lg font-bold text-[var(--text-primary)]">{fromSettings ? <SettingsDialogIcon icon={Share2} /> : <ModalLogo />}
                        {t.shareAppNative}
                    </h3>
                    <button type="button" onClick={onClose} aria-label={t.close} className="modal-standard-close transition-colors">
                        <X size={20} aria-hidden="true" />
                    </button>
                </div>

                {/* Content */}
                <div className="p-6">
                    <div className="grid grid-cols-2 gap-4">
                        {shareOptions.map((opt) => (
                            <a
                                key={opt.name}
                                href={opt.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="dialog-action flex flex-col items-center gap-2 p-4 rounded-xl transition-colors"
                            >
                                <opt.icon size={32} />
                                <span className="text-sm font-bold">{opt.name}</span>
                            </a>
                        ))}
                    </div>

                    <div className="mt-6 flex flex-col gap-3">
                        <button
                            onClick={handleCopyLink}
                            className="w-full flex items-center justify-center gap-3 p-3 dialog-action rounded-xl transition-colors font-medium"
                        >
                            <Copy size={20} aria-hidden="true" />
                            <span>{t.copyLink}</span>
                        </button>

                        {navigator.share && (
                            <button
                                onClick={handleNativeShare}
                                className="w-full flex items-center justify-center gap-3 p-3 dialog-action dialog-action--primary rounded-xl transition-colors font-bold"
                            >
                                <Share size={20} />
                                <span>{t.otherOptions}</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* Footer Message */}
                <div className="p-4 bg-[var(--bg-secondary)] text-center">
                    <p className="text-[10px] dialog-muted px-4">
                        {t.shareAppDescNative}
                    </p>
                </div>
            </div>
        </div>
    );
}
