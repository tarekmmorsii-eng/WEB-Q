import ModalTitleIcon from './ModalTitleIcon';
import React from 'react';
import { X, MessageCircle, Send, Facebook, MessageSquare, Copy, Share, Share2 } from 'lucide-react';
import { translations, Language } from '../i18n/translations';
import { GOOGLE_PLAY_URL, WEBSITE_SHARE_URL, websiteShareLabels, websiteShareText } from '../i18n/websiteShareText';

interface SocialShareModalProps {
    isOpen: boolean;
    onClose: () => void;
    currentLanguage: Language;
    isWebsite: boolean;
}

export default function SocialShareModal({
    isOpen,
    onClose,
    currentLanguage,
    isWebsite
}: SocialShareModalProps) {
    const t = translations[currentLanguage];
    
    if (!isOpen) return null;

    const shareUrl = isWebsite ? WEBSITE_SHARE_URL : GOOGLE_PLAY_URL;
    const shareTitle = isWebsite ? t.mushafAlMurajaa : t.shareAppTitle;
    const shareText = isWebsite ? websiteShareText[currentLanguage] : t.shareAppText;
    const labels = isWebsite ? websiteShareLabels[currentLanguage] : undefined;
    const fullMessage = isWebsite
        ? `${shareUrl}\n\n${shareText}`
        : `${shareTitle}\n${shareText}\n${shareUrl}`;
    const encodedUrl = encodeURIComponent(shareUrl);

    const shareOptions = [
        {
            name: 'WhatsApp',
            icon: MessageCircle,

            url: `https://wa.me/?text=${encodeURIComponent(fullMessage)}`
        },
        {
            name: 'Telegram',
            icon: Send,

            url: `https://t.me/share/url?url=${encodedUrl}&text=${encodeURIComponent(shareText)}`
        },
        ...(isWebsite ? [] : [{
            name: 'Messenger',
            icon: MessageSquare,
            url: `fb-messenger://share/?link=${encodedUrl}`
        }]),
        {
            name: 'Facebook',
            icon: Facebook,

            url: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`
        }
    ];

    const handleCopyLink = async () => {
        try {
            await navigator.clipboard.writeText(shareUrl);
            alert(labels?.linkCopied ?? t.linkCopied);
        } catch (err) {
            console.error('Failed to copy:', err);
        }
    };

    const handleNativeShare = async () => {
        if (navigator.share) {
            try {
                await navigator.share({
                    title: shareTitle,
                    text: shareText,
                    url: shareUrl
                });
                onClose();
            } catch (err) {
                if (isWebsite && err instanceof DOMException && err.name === 'AbortError') return;
                console.error('Native share failed:', err);
            }
        }
    };

    return (
        <div dir={t.dir} className="app-modal dialog-harmonized fixed inset-0 bg-black/60 z-[110] flex items-center justify-center p-4 animate-in fade-in duration-300 backdrop-blur-sm">
            <div 
                role="dialog" aria-modal="true" aria-labelledby="social-share-title"
                className="bg-[var(--bg-card)] rounded-2xl shadow-2xl modal-size-small border border-[var(--border-primary)] animate-in zoom-in duration-300"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="p-4 border-b border-[var(--border-primary)] flex justify-between items-center bg-[var(--bg-secondary)]">
                    <h3 id="social-share-title" className="modal-branded-title text-lg font-bold text-[var(--text-primary)]"><ModalTitleIcon icon={Share2} />
                        {t.shareWebsite}
                    </h3>
                    <button type="button" onClick={onClose} aria-label={t.close} className="modal-standard-close transition-colors">
                        <X size={20} aria-hidden="true" />
                    </button>
                </div>

                {/* Content */}
                <div className="p-6">
                    <div className={isWebsite ? 'grid grid-cols-3 gap-2' : 'grid grid-cols-2 gap-4'}>
                        {shareOptions.map((opt) => (
                            <a
                                key={opt.name}
                                href={opt.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`dialog-action flex flex-col items-center gap-2 rounded-xl transition-colors ${isWebsite ? 'px-1 py-4' : 'p-4'}`}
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
                            <span>{labels?.copyLink ?? t.copyLink}</span>
                        </button>

                        {navigator.share && (
                            <button
                                onClick={handleNativeShare}
                                className="w-full flex items-center justify-center gap-3 p-3 dialog-action dialog-action--primary rounded-xl transition-colors font-bold"
                            >
                                <Share size={20} />
                                <span>{labels?.deviceShare ?? t.otherOptions}</span>
                            </button>
                        )}
                    </div>
                </div>

                {!isWebsite && (
                    <div className="p-4 bg-[var(--bg-secondary)] text-center">
                        <p className="text-[10px] dialog-muted px-4">
                            {t.shareAppDescNative}
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}
