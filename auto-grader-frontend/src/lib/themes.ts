export type ThemeType =
    | 'default'
    | 'anime'
    | 'cyber'
    | 'pixel'
    | 'math'
    | 'aurora'
    | 'matcha'
    | 'sunset';

export interface ThemeOption {
    id: ThemeType;
    name: string;
    badge: string;
    desc: string;
    previewClass: string;
    bannerClass: string;
    isNew?: boolean;
}

export const THEME_OPTIONS: ThemeOption[] = [
    {
        id: 'default',
        name: 'Mặc Định',
        badge: '✨ Glass',
        desc: 'Kính mờ hiện đại, sáng sủa',
        previewClass: 'bg-gradient-to-br from-indigo-500 to-blue-500 text-white',
        bannerClass: 'from-emerald-500 to-teal-600'
    },
    {
        id: 'anime',
        name: 'Anime Sakura',
        badge: '🌸 Anime',
        desc: 'Hồng anh đào & tím pastel mộng mơ',
        previewClass: 'bg-gradient-to-br from-pink-400 via-rose-400 to-purple-500 text-white',
        bannerClass: 'from-pink-500 via-rose-500 to-purple-600'
    },
    {
        id: 'cyber',
        name: 'Công Nghệ Hóa',
        badge: '⚡ Sci-Fi',
        desc: 'Mạch điện tử & viền Neon phát sáng',
        previewClass: 'bg-gradient-to-br from-slate-900 via-cyan-900 to-blue-950 text-cyan-300 border border-cyan-400',
        bannerClass: 'from-slate-900 via-cyan-900 to-indigo-950 border border-cyan-400/50'
    },
    {
        id: 'pixel',
        name: 'Pixel 8-Bit',
        badge: '👾 Retro',
        desc: 'Phong cách game 8-bit cổ điển',
        previewClass: 'bg-amber-400 text-slate-900 border-2 border-slate-900 shadow-[2px_2px_0px_#0f172a]',
        bannerClass: 'from-amber-500 to-orange-600 border-2 border-slate-900'
    },
    {
        id: 'math',
        name: 'Số Học & Logic',
        badge: '📐 π ∑ √x',
        desc: 'Giấy kẻ ô kỹ thuật & ký hiệu toán học',
        previewClass: 'bg-gradient-to-br from-blue-600 to-teal-600 text-white',
        bannerClass: 'from-blue-600 via-indigo-600 to-teal-600'
    },
    {
        id: 'aurora',
        name: 'Cực Quang Đêm',
        badge: '🌌 Aurora',
        desc: 'Nền đêm sâu thẳm & ánh cực quang ngọc bích',
        previewClass: 'bg-gradient-to-br from-slate-950 via-emerald-900 to-violet-900 text-emerald-300 border border-emerald-400/50',
        bannerClass: 'from-slate-950 via-emerald-900 to-violet-950 border border-emerald-400/40',
        isNew: true
    },
    {
        id: 'matcha',
        name: 'Matcha Tối Giản',
        badge: '🍵 Matcha',
        desc: 'Xanh trà dịu mắt, tối giản cho phiên làm việc dài',
        previewClass: 'bg-gradient-to-br from-emerald-700 to-lime-700 text-white',
        bannerClass: 'from-emerald-700 via-green-700 to-teal-700',
        isNew: true
    },
    {
        id: 'sunset',
        name: 'Hoàng Hôn Ấm',
        badge: '🌅 Sunset',
        desc: 'Giấy kem ấm áp kết hợp sắc cam san hô',
        previewClass: 'bg-gradient-to-br from-orange-500 to-rose-500 text-white',
        bannerClass: 'from-orange-500 via-amber-500 to-rose-600',
        isNew: true
    }
];

export const PRESET_AVATARS = [
    { label: 'Anime Boy', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Haru&backgroundColor=ffdfbf' },
    { label: 'Anime Girl', url: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Sakura&backgroundColor=ffd5dc' },
    { label: 'Cyber Bot', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=CyberAI&backgroundColor=b6e3f4' },
    { label: 'Mecha Tech', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=Nexus&backgroundColor=c0aede' },
    { label: 'Pixel Hero', url: 'https://api.dicebear.com/7.x/pixel-art/svg?seed=Knight&backgroundColor=ffdfbf' },
    { label: 'Pixel Mage', url: 'https://api.dicebear.com/7.x/pixel-art/svg?seed=Wizard&backgroundColor=d1d4f9' },
    { label: 'Nhà Toán Học', url: 'https://api.dicebear.com/7.x/notionists/svg?seed=Euler&backgroundColor=c0aede' },
    { label: 'Giáo Sư Số', url: 'https://api.dicebear.com/7.x/notionists/svg?seed=Gauss&backgroundColor=b6e3f4' },
];

// Exclusion guard: never clobber dark/gradient hero cards, status bars, or explicit colored pills
const LIGHT_CARD_SAFE_TARGET =
    'div.rounded-\\[2rem\\]:not([class*="bg-gradient-"]):not([class*="from-"]):not([class*="bg-slate-8"]):not([class*="bg-slate-9"]):not([class*="bg-indigo-6"]):not([data-ag-keep-surface]), ' +
    'div.rounded-3xl:not([class*="bg-gradient-"]):not([class*="from-"]):not([class*="bg-slate-8"]):not([class*="bg-slate-9"]):not([class*="bg-indigo-6"]):not([data-ag-keep-surface]), ' +
    '[role="dialog"]';

const DARK_THEME_COMMON_OVERRIDES = (accent: string, accentSoftBg: string, accentBorder: string, headingColor: string, btnGrad: string, btnShadow: string) => `
    h1, h2, h3:not([class*="text-white"]), h4 {
        letter-spacing: 0.01em !important;
        color: ${headingColor} !important;
    }
    .text-4xl, .text-3xl, .text-2xl, td span.font-black {
        font-family: 'JetBrains Mono', monospace !important;
    }
    ${LIGHT_CARD_SAFE_TARGET} {
        background: rgba(10, 18, 36, 0.94) !important;
        border: 1.5px solid ${accentBorder} !important;
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35), inset 0 0 12px ${accentSoftBg} !important;
    }
    /* Bảo toàn màu chữ sáng cho card gradient (Hồ sơ XP, Banner, Trạng thái máy chủ) */
    [class*="bg-gradient-"] .text-white,
    [class*="from-slate-8"] .text-white,
    [data-ag-keep-surface] .text-white,
    [data-ag-keep-surface] h3 {
        color: #ffffff !important;
    }
    [data-ag-keep-surface] .bg-white {
        background-color: #ffffff !important;
    }
    [data-ag-keep-surface] .bg-white\\/20 {
        background-color: rgba(255, 255, 255, 0.2) !important;
    }
    [class*="from-slate-8"] .bg-white\\/10 {
        background-color: rgba(255, 255, 255, 0.12) !important;
        color: #e2e8f0 !important;
    }
    /* Đưa toàn bộ nền sáng (bg-white, bg-slate-50/100, bg-indigo-50...) về nền tối đồng bộ */
    [class*="bg-white"]:not([class*="bg-white/10"]):not([class*="bg-white/20"]):not([data-ag-keep-surface] *):not([class*="bg-gradient-"] button),
    [class*="bg-slate-50"],
    [class*="bg-slate-100"],
    [class*="bg-indigo-50"],
    [class*="bg-blue-50"],
    [class*="bg-purple-50"] {
        background-color: rgba(15, 23, 42, 0.92) !important;
        border-color: ${accentBorder} !important;
    }
    /* Trạng thái đang chọn của nút chế độ OMR/AI, Avatar, Theme, Tab Modal */
    [data-ag-tab-active="true"],
    [data-ag-choice-active="true"],
    button.border-indigo-600 {
        background-color: ${accentSoftBg} !important;
        border-color: ${accent} !important;
        color: #f8fafc !important;
    }
    [data-ag-tab-active="false"] {
        background-color: rgba(15, 23, 42, 0.95) !important;
        color: #cbd5e1 !important;
    }
    [data-ag-tab-active="false"]:hover {
        background-color: rgba(30, 41, 59, 0.95) !important;
        color: #ffffff !important;
    }
    div.rounded-2xl:not([data-ag-keep-surface]):not([class*="bg-white/20"]),
    div.rounded-xl:not([class*="bg-white/10"]):not([data-ag-keep-surface]),
    table, thead tr, tbody tr, select, input, textarea {
        background-color: rgba(15, 23, 42, 0.92) !important;
        border-color: ${accentBorder} !important;
        color: #f8fafc !important;
    }
    .text-slate-900, .text-slate-800, .text-slate-700, label {
        color: #f1f5f9 !important;
    }
    .text-slate-600, .text-slate-500, .text-slate-400 {
        color: #cbd5e1 !important;
    }
    .text-indigo-600, .text-indigo-700, .text-indigo-800, .text-indigo-900, td.text-indigo-600 {
        color: ${accent} !important;
    }
    /* Giữ chữ đậm rõ nét cho các badge nhỏ nền pastel */
    span.bg-amber-100, span.bg-emerald-100, span.bg-blue-100, span.bg-red-100, span.bg-indigo-100,
    span.bg-emerald-50, button.bg-slate-100 {
        color: #0f172a !important;
        font-weight: 700 !important;
    }
    button.bg-indigo-600, button.from-indigo-600, button.bg-slate-900 {
        background: ${btnGrad} !important;
        border: 1px solid ${accent} !important;
        color: #040914 !important;
        font-weight: 800 !important;
        box-shadow: ${btnShadow} !important;
    }
`;

export function applyThemeToDocument(theme: ThemeType) {
    const fontId = 'autograder-google-fonts';
    if (!document.getElementById(fontId)) {
        const link = document.createElement('link');
        link.id = fontId;
        link.rel = 'stylesheet';
        link.href = 'https://fonts.googleapis.com/css2?family=Chakra+Petch:ital,wght@0,500;0,600;0,700;1,600&family=JetBrains+Mono:wght@500;700;800&family=Lora:ital,wght@0,500;0,600;0,700;1,600&family=Plus+Jakarta+Sans:wght@500;600;700;800&family=Quicksand:wght@600;700&display=swap';
        document.head.appendChild(link);
    }

    const styleId = 'autograder-custom-theme';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = styleId;
        document.head.appendChild(styleEl);
    }

    document.documentElement.setAttribute('data-ag-theme', theme);

    if (theme === 'default') {
        styleEl.innerHTML = '';
        return;
    }

    if (theme === 'anime') {
        styleEl.innerHTML = `
            body, div.fixed.inset-0.-z-20 {
                background: linear-gradient(135deg, #ffe4e6 0%, #fae8ff 50%, #e0e7ff 100%) !important;
                font-family: 'Quicksand', sans-serif !important;
            }
            body::before {
                content: "🌸  ✨  🎀  🌸  ✨  🎀  🌸";
                position: fixed;
                top: 4px;
                left: 50%;
                transform: translateX(-50%);
                font-size: 13px;
                letter-spacing: 10px;
                opacity: 0.55;
                pointer-events: none;
                z-index: 5;
            }
            ${LIGHT_CARD_SAFE_TARGET} {
                background: rgba(255, 250, 252, 0.95) !important;
                border: 2px solid #f9a8d4 !important;
                box-shadow: 0 12px 32px rgba(236, 72, 153, 0.14) !important;
            }
            h1, h2, h3:not(.text-white):not([class*="text-indigo-4"]):not([data-ag-keep-surface] h3) {
                color: #9d174d !important;
                font-family: 'Quicksand', sans-serif !important;
            }
            button.bg-indigo-600, button.from-indigo-600 {
                background: linear-gradient(135deg, #ec4899 0%, #a855f7 100%) !important;
                border-color: #f472b6 !important;
                color: #ffffff !important;
            }
        `;
    } else if (theme === 'cyber') {
        styleEl.innerHTML = `
            body, div.fixed.inset-0.-z-20 {
                background-color: #040914 !important;
                background-image:
                    radial-gradient(circle at 50% 0%, rgba(6, 182, 212, 0.22), transparent 65%),
                    linear-gradient(to right, rgba(6, 182, 212, 0.08) 1px, transparent 1px),
                    linear-gradient(to bottom, rgba(6, 182, 212, 0.08) 1px, transparent 1px) !important;
                background-size: 100% 100%, 36px 36px, 36px 36px !important;
                color: #e2e8f0 !important;
                font-family: 'Chakra Petch', sans-serif !important;
            }
            h1, h2, h3, h4 {
                font-family: 'Chakra Petch', sans-serif !important;
                text-shadow: 0 0 10px rgba(56, 189, 248, 0.25) !important;
            }
            ${DARK_THEME_COMMON_OVERRIDES(
                '#22d3ee',
                'rgba(6, 182, 212, 0.18)',
                'rgba(34, 211, 238, 0.4)',
                '#38bdf8',
                'linear-gradient(90deg, #0284c7 0%, #06b6d4 100%)',
                '0 0 15px rgba(34, 211, 238, 0.4)'
            )}
        `;
    } else if (theme === 'aurora') {
        styleEl.innerHTML = `
            body, div.fixed.inset-0.-z-20 {
                background-color: #070b19 !important;
                background-image:
                    radial-gradient(ellipse at 15% 10%, rgba(16, 185, 129, 0.22), transparent 50%),
                    radial-gradient(ellipse at 85% 20%, rgba(139, 92, 246, 0.22), transparent 55%) !important;
                color: #e2e8f0 !important;
                font-family: 'Plus Jakarta Sans', sans-serif !important;
            }
            ${DARK_THEME_COMMON_OVERRIDES(
                '#34d399',
                'rgba(16, 185, 129, 0.16)',
                'rgba(52, 211, 153, 0.35)',
                '#6ee7b7',
                'linear-gradient(90deg, #059669 0%, #10b981 100%)',
                '0 0 16px rgba(16, 185, 129, 0.35)'
            )}
        `;
    } else if (theme === 'pixel') {
        styleEl.innerHTML = `
            body, div.fixed.inset-0.-z-20 {
                background-color: #fef3c7 !important;
                background-image: radial-gradient(#d97706 1.2px, transparent 1.2px) !important;
                background-size: 18px 18px !important;
                font-family: 'Courier New', Courier, monospace !important;
            }
            /* Chỉ đổi nền kem cho surface sáng, KHÔNG ghi đè thẻ gradient/tối hay pill bg-indigo-600 */
            ${LIGHT_CARD_SAFE_TARGET},
            div.rounded-2xl:not([class*="bg-gradient-"]):not([class*="from-"]):not([class*="bg-indigo-"]):not([class*="bg-emerald-"]):not([class*="bg-white/20"]):not([data-ag-keep-surface]),
            div.rounded-xl:not([class*="bg-gradient-"]):not([class*="from-"]):not([class*="bg-indigo-"]):not([class*="bg-emerald-"]):not([class*="bg-white/10"]):not([data-ag-keep-surface]) {
                border-radius: 0.35rem !important;
                border: 2px solid #0f172a !important;
                box-shadow: 3px 3px 0px #0f172a !important;
                background-color: #fffbeb !important;
            }
            [class*="bg-gradient-"], [data-ag-keep-surface] {
                border-radius: 0.35rem !important;
                border: 2px solid #0f172a !important;
                box-shadow: 3px 3px 0px #0f172a !important;
            }
            [class*="from-slate-8"] .bg-white\\/10 {
                background-color: rgba(15, 23, 42, 0.75) !important;
                color: #f8fafc !important;
                border-color: rgba(255, 255, 255, 0.25) !important;
            }
            [data-ag-keep-surface] [class*="bg-white/20"] {
                background-color: rgba(255, 255, 255, 0.22) !important;
            }
            button, a.rounded-full, select, input {
                border-radius: 0.3rem !important;
                border: 2px solid #0f172a !important;
                box-shadow: 2px 2px 0px #0f172a !important;
            }
            button.bg-slate-900, button.bg-indigo-600, button.from-indigo-600, div.bg-indigo-600, span.bg-indigo-600 {
                background-color: #4f46e5 !important;
                color: #ffffff !important;
            }
        `;
    } else if (theme === 'math') {
        styleEl.innerHTML = `
            body, div.fixed.inset-0.-z-20 {
                background-color: #f4f9fd !important;
                background-image:
                    linear-gradient(to right, rgba(2, 132, 199, 0.1) 1px, transparent 1px),
                    linear-gradient(to bottom, rgba(2, 132, 199, 0.1) 1px, transparent 1px),
                    linear-gradient(to right, rgba(2, 132, 199, 0.2) 1.5px, transparent 1.5px),
                    linear-gradient(to bottom, rgba(2, 132, 199, 0.2) 1.5px, transparent 1.5px) !important;
                background-size: 20px 20px, 20px 20px, 100px 100px, 100px 100px !important;
                font-family: 'Lora', serif !important;
            }
            h1, h2, h3:not(.text-white):not([class*="text-indigo-4"]):not([data-ag-keep-surface] h3), h4 {
                font-family: 'Lora', serif !important;
            }
            .text-4xl, .text-3xl, .text-2xl {
                font-family: 'JetBrains Mono', 'Lora', monospace !important;
            }
            ${LIGHT_CARD_SAFE_TARGET} {
                background: rgba(255, 255, 255, 0.96) !important;
                border: 2px solid #0284c7 !important;
                border-radius: 0.85rem !important;
                box-shadow: 4px 4px 0px rgba(2, 132, 199, 0.18) !important;
            }
            /* Giữ watermark toán học gọn gàng dưới góc, không đè vào các thẻ nội dung */
            body::after {
                content: "📐 Hệ trục Oxy   •   e^(iπ) + 1 = 0   •   ∫₀^∞ e^(−x²) dx = √π/2   •   ∇²φ = 0";
                position: fixed;
                bottom: 6px;
                right: 20px;
                font-family: 'Lora', serif;
                font-style: italic;
                font-weight: 700;
                font-size: 11px;
                color: #0369a1;
                opacity: 0.35;
                pointer-events: none;
                z-index: 5;
            }
            div.rounded-2xl:not([data-ag-keep-surface]):not([class*="bg-white/20"]) {
                border: 1.5px dashed #38bdf8 !important;
                border-radius: 0.6rem !important;
            }
            button.bg-indigo-600, button.from-indigo-600, button.bg-slate-900 {
                background: linear-gradient(135deg, #0369a1 0%, #0d9488 100%) !important;
                border-radius: 0.5rem !important;
                color: #ffffff !important;
                box-shadow: 2px 2px 0px #0c4a6e !important;
            }
        `;
    } else if (theme === 'matcha') {
        styleEl.innerHTML = `
            body, div.fixed.inset-0.-z-20 {
                background: linear-gradient(135deg, #f1f6ef 0%, #e7f2e4 55%, #f5f7f0 100%) !important;
                font-family: 'Plus Jakarta Sans', sans-serif !important;
            }
            ${LIGHT_CARD_SAFE_TARGET} {
                background: rgba(252, 254, 251, 0.96) !important;
                border: 1.5px solid #a7d7b8 !important;
                box-shadow: 0 10px 28px rgba(21, 128, 61, 0.08) !important;
            }
            h1, h2, h3:not(.text-white):not([class*="text-indigo-4"]):not([data-ag-keep-surface] h3) {
                color: #14532d !important;
            }
            button.bg-indigo-600, button.from-indigo-600 {
                background: linear-gradient(135deg, #15803d 0%, #0d9488 100%) !important;
                border-color: #22c55e !important;
                color: #ffffff !important;
            }
        `;
    } else if (theme === 'sunset') {
        styleEl.innerHTML = `
            body, div.fixed.inset-0.-z-20 {
                background: linear-gradient(135deg, #fff7ed 0%, #ffedd5 45%, #ffe4e6 100%) !important;
                font-family: 'Plus Jakarta Sans', sans-serif !important;
            }
            ${LIGHT_CARD_SAFE_TARGET} {
                background: rgba(255, 252, 249, 0.96) !important;
                border: 1.5px solid #fdba74 !important;
                box-shadow: 0 10px 30px rgba(234, 88, 12, 0.1) !important;
            }
            h1, h2, h3:not(.text-white):not([class*="text-indigo-4"]):not([data-ag-keep-surface] h3) {
                color: #9a3412 !important;
            }
            button.bg-indigo-600, button.from-indigo-600 {
                background: linear-gradient(135deg, #ea580c 0%, #e11d48 100%) !important;
                border-color: #fb923c !important;
                color: #ffffff !important;
            }
        `;
    }
}

export function applySavedTheme(): ThemeType {
    let username = localStorage.getItem('username') || '';
    if (!username) {
        const token = localStorage.getItem('token');
        if (token) {
            try {
                const payload = JSON.parse(atob(token.split('.')[1]));
                username = payload.sub || payload.unique_name || payload.name || '';
            } catch {
                // ignore
            }
        }
    }
    const saved =
        (username ? (localStorage.getItem(`appTheme_${username}`) as ThemeType | null) : null) ||
        (localStorage.getItem('appTheme') as ThemeType | null) ||
        'default';
    applyThemeToDocument(saved);
    return saved;
}
