import { HIGH_CONTRAST_THEME_ID, type Theme } from '../constants/themes';

type Rgb = [number, number, number];

function rgb(hex: string): Rgb {
    const value = hex.length === 4 ? hex.slice(1).replace(/./g, digit => digit.repeat(2)) : hex.slice(1);
    return [0, 2, 4].map(index => Number.parseInt(value.slice(index, index + 2), 16)) as Rgb;
}

function luminance([red, green, blue]: Rgb): number {
    function linear(channel: number) {
        const srgb = channel / 255;
        return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
    }
    return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
}

function contrast(foreground: Rgb, background: Rgb): number {
    const first = luminance(foreground);
    const second = luminance(background);
    return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

function mix(from: Rgb, to: Rgb, amount: number): Rgb {
    return from.map((channel, index) => Math.round(channel + (to[index] - channel) * amount)) as Rgb;
}

export function applyDialogTheme(root: HTMLElement, theme: Theme) {
    const highContrast = theme.id === HIGH_CONTRAST_THEME_ID;
    root.toggleAttribute('data-dialog-high-contrast', highContrast);
    if (highContrast) {
        root.style.removeProperty('--reader-dialog-accent');
        return;
    }

    // Match the neutral surface, pressed surface and selected tint in modalDesign.css.
    const surface = rgb(theme.isDark ? '#0f172a' : '#ffffff');
    const pressed = rgb(theme.isDark ? '#334155' : '#e2e8f0');
    const ink = rgb(theme.isDark ? '#f1f5f9' : '#0f172a');
    const accent = rgb(theme.colors.accent);
    for (let step = 0; step <= 20; step += 1) {
        const candidate = mix(accent, ink, step / 20);
        const selected = mix(surface, candidate, 0.08);
        if ([surface, pressed, selected].every(background => contrast(candidate, background) >= 4.5)) {
            root.style.setProperty('--reader-dialog-accent', `rgb(${candidate.join(' ')})`);
            return;
        }
    }

    root.style.removeProperty('--reader-dialog-accent');
}
