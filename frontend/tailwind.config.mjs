import forms from '@tailwindcss/forms';
import containerQueries from '@tailwindcss/container-queries';

// Font ditanam lewat @fontsource-variable (lihat src/style.css).
const sans = ['Inter Variable', 'Segoe UI', 'sans-serif'];
const mono = ['JetBrains Mono Variable', 'Consolas', 'monospace'];

export default {
    content: ['./index.html', './src/**/*.ts'],
    darkMode: 'class',
    plugins: [forms, containerQueries],
    theme: {
        extend: {
            "colors": {
                "surface-container-low": "#f3f3f3",
                "on-surface-variant": "#404752",
                "primary-container": "#0078d4",
                "on-primary-container": "#ffffff",
                "on-secondary-fixed-variant": "#464747",
                "surface-tint": "#0060ab",
                "inverse-on-surface": "#f1f1f1",
                "on-error-container": "#93000a",
                "tertiary": "#974700",
                "secondary": "#5e5e5e",
                "outline": "#717783",
                "primary-fixed": "#d3e3ff",
                "secondary-fixed-dim": "#c7c6c6",
                "on-primary": "#ffffff",
                "on-background": "#1a1c1c",
                "surface-container": "#eeeeee",
                "surface": "#f9f9f9",
                "secondary-container": "#e1dfdf",
                "error": "#ba1a1a",
                "error-container": "#ffdad6",
                "on-surface": "#1a1c1c",
                "on-primary-fixed": "#001c39",
                "on-secondary-container": "#636262",
                "surface-container-lowest": "#ffffff",
                "surface-container-high": "#e8e8e8",
                "surface-container-highest": "#e2e2e2",
                "primary": "#005faa",
                "inverse-primary": "#a3c9ff",
                "surface-dim": "#dadada",
                "on-tertiary-container": "#ffffff",
                "on-tertiary-fixed": "#311300",
                "on-secondary-fixed": "#1b1c1c",
                "surface-bright": "#f9f9f9",
                "tertiary-fixed-dim": "#ffb689",
                "tertiary-fixed": "#ffdbc8",
                "on-tertiary-fixed-variant": "#743500",
                "primary-fixed-dim": "#a3c9ff",
                "background": "#f9f9f9",
                "on-secondary": "#ffffff",
                "inverse-surface": "#2f3131",
                "outline-variant": "#c0c7d4",
                "secondary-fixed": "#e4e2e2",
                "on-primary-fixed-variant": "#004883",
                "on-error": "#ffffff",
                "tertiary-container": "#bc5b00",
                "on-tertiary": "#ffffff",
                "surface-variant": "#e2e2e2"
            },
            "borderRadius": {
                "DEFAULT": "0.25rem",
                "lg": "0.5rem",
                "xl": "0.75rem",
                "full": "9999px"
            },
            "spacing": {
                "container-padding": "24px",
                "sidebar": "280px",
                "unit": "4px",
                "stack-gap": "8px",
                "gutter": "12px"
            },
            "fontFamily": {
                "body-lg": sans,
                "label-md": sans,
                "headline-lg": sans,
                "headline-md": sans,
                "code-md": mono,
                "display": sans,
                "body-md": sans,
                "body-sm": sans
            },
            "fontSize": {
                "body-lg": ["16px", { "lineHeight": "24px", "fontWeight": "400" }],
                "label-md": ["12px", { "lineHeight": "16px", "letterSpacing": "0.02em", "fontWeight": "500" }],
                "headline-lg": ["28px", { "lineHeight": "36px", "fontWeight": "600" }],
                "headline-md": ["20px", { "lineHeight": "28px", "fontWeight": "600" }],
                "code-md": ["13px", { "lineHeight": "20px", "fontWeight": "400" }],
                "display": ["40px", { "lineHeight": "52px", "letterSpacing": "-0.02em", "fontWeight": "600" }],
                "body-md": ["14px", { "lineHeight": "20px", "fontWeight": "400" }],
                "body-sm": ["12px", { "lineHeight": "16px", "fontWeight": "400" }]
            }
        }
    }
};
