import type { TajweedWordCorrection } from '../services/webTajweedFont';
import './webTajweedCorrections.css';

export default function TajweedWordGlyph({ correction, glyph, plainFamily, stopColor, hidden }: {
    correction: TajweedWordCorrection;
    glyph: string;
    plainFamily: string;
    stopColor?: string;
    hidden?: boolean;
}) {
    const visibility = hidden ? 'hidden' : undefined;
    if (correction === 'wasla' && glyph === '\ufc57') {
        return <span data-web-tajweed-correction="wasla" style={{ fontFamily: plainFamily, visibility }}>
            <span className="tajweed-wasla-word">{glyph}</span>
            <span className="tajweed-wasla-mark" aria-hidden="true">{glyph}</span>
        </span>;
    }

    if (correction === 'stop' && glyph === '\ufcc9\ufcca') {
        // The V2 sign has zero advance and a negative left bearing from the end of the word.
        return <span data-web-tajweed-correction="stop" dir="ltr" style={{ visibility }}>
            {'\ufcc9'}<span data-web-tajweed-stop-mark aria-hidden="true"
                style={{ fontFamily: plainFamily, color: stopColor }}>{'\ufcca'}</span>
        </span>;
    }

    if (correction === 'haq' && glyph === '\ufccb') {
        // This word and the stop sign occupy exchanged code slots in the source V4.
        return <span data-web-tajweed-correction="haq" style={{ visibility }}>{'\ufcca'}</span>;
    }

    return <span style={{ fontFamily: plainFamily, visibility }}>{glyph}</span>;
}
