export interface ToolProperty {
    type: string;
    description?: string;
    enum?: string[];
    // UI specific hints
    uiLabel?: string;
    uiEnumLabels?: Record<string, string>;
}

export interface ToolSchema {
    name: string;
    description: string;
    parameters: {
        type: string;
        properties: Record<string, ToolProperty>;
        required?: string[];
    }
}

// Format expected by OpenAI
export interface OpenAITool {
    type: "function";
    function: ToolSchema;
}

export const toolRegistry: OpenAITool[] = [
    {
        type: "function",
        function: {
            name: "get_current_weather",
            description: "Get the current weather in a given location",
            parameters: {
                type: "object",
                properties: {
                    city: {
                        type: "string",
                        description: "The city name, e.g. Jakarta",
                        uiLabel: "City"
                    },
                    country: {
                        type: "string",
                        description: "The country name, e.g. Indonesia",
                        uiLabel: "Country"
                    },
                    unit: {
                        type: "string",
                        enum: ["C", "F"],
                        description: "The temperature unit to use.",
                        uiLabel: "Temperature Unit",
                        uiEnumLabels: {
                            "C": "°C — Celsius",
                            "F": "°F — Fahrenheit"
                        }
                    }
                },
                required: ["city", "country"]
            }
        }
    },
    {
        type: "function",
        function: {
            name: "get_weather_forecast",
            description: "Get the weather forecast for a given location for the next few days",
            parameters: {
                type: "object",
                properties: {
                    location: {
                        type: "string",
                        description: "The city and state, e.g. San Francisco, CA",
                        uiLabel: "Location"
                    },
                    days: {
                        type: "number",
                        description: "Number of days to forecast (1-7)",
                        uiLabel: "Forecast Days"
                    }
                },
                required: ["location", "days"]
            }
        }
    },
    {
        type: "function",
        function: {
            name: "get_current_time",
            description: "Get the current local time for a specific timezone",
            parameters: {
                type: "object",
                properties: {
                    timezone: {
                        type: "string",
                        description: "The IANA timezone string, e.g. Asia/Jakarta",
                        uiLabel: "Timezone"
                    }
                },
                required: ["timezone"]
            }
        }
    },
    {
        type: "function",
        function: {
            name: "calculator",
            description: "Evaluate a mathematical expression",
            parameters: {
                type: "object",
                properties: {
                    expression: {
                        type: "string",
                        description: "The mathematical expression to evaluate, e.g. 25 * 4 + 10",
                        uiLabel: "Expression"
                    }
                },
                required: ["expression"]
            }
        }
    },
    {
        type: "function",
        function: {
            name: "search_web",
            description: "Search the web for real-time information",
            parameters: {
                type: "object",
                properties: {
                    query: {
                        type: "string",
                        description: "The search query",
                        uiLabel: "Search Query"
                    },
                    num_results: {
                        type: "number",
                        description: "Number of results to return",
                        uiLabel: "Number of Results"
                    }
                },
                required: ["query"]
            }
        }
    }
];

// safeEvalArithmetic mengevaluasi ekspresi aritmetika tanpa eval()/Function.
// Hanya mendukung: angka, desimal, tanda kurung, spasi, dan operator
// binary + - * / % ^ (pangkat). Input selain itu akan menolak ekspresi
// sehingga tidak ada kode arbitrer yang dieksekusi.
export function safeEvalArithmetic(expr: string): number {
    if (!/^[\d\s().,+\-*/%^]+$/.test(expr)) {
        throw new Error('Ekspresi mengandung karakter ilegal');
    }
    const norm = expr.replace(/\s+/g, '')
        // Koma pemisah ribuan ("1,000,000") dibuang; koma lain dianggap desimal ("1,5").
        .replace(/(?<![\d.,])[1-9]\d{0,2}(?:,\d{3})+(?![\d,])/g, m => m.replace(/,/g, ''))
        .replace(/,/g, '.');
    let i = 0;
    const s = norm;

    function peek(): string { return s[i]; }
    function next(): string { return s[i++]; }

    function parsePrimary(): number {
        const c = peek();
        if (c === '(') {
            next();
            const v = parseExpr();
            if (next() !== ')') throw new Error('Kurung tidak seimbang');
            return v;
        }
        const m = /^(\d+(?:\.\d*)?|\.\d+)/.exec(s.slice(i));
        if (!m) throw new Error('Ekspresi salah');
        i += m[0].length;
        return parseFloat(m[0]);
    }

    function parsePower(): number {
        let v = parsePrimary();
        while (peek() === '^') { next(); v = Math.pow(v, parseUnary()); }
        return v;
    }

    // Unary minus/plus diletakkan di atas pangkat agar mengikuti konvensi
    // matematika: -2^2 === -(2^2) (pangkat lebih tinggi dari negasi).
    function parseUnary(): number {
        if (peek() === '-') { next(); return -parseUnary(); }
        if (peek() === '+') { next(); return parseUnary(); }
        return parsePower();
    }

    function parseTerm(): number {
        let v = parseUnary();
        for (;;) {
            const c = peek();
            if (c === '*') { next(); v *= parseUnary(); }
            else if (c === '/') { next(); const d = parseUnary(); if (d === 0) throw new Error('Pembagian nol'); v /= d; }
            else if (c === '%') { next(); const d = parseUnary(); if (d === 0) throw new Error('Modulo nol'); v %= d; }
            else break;
        }
        return v;
    }

    function parseExpr(): number {
        let v = parseTerm();
        for (;;) {
            const c = peek();
            if (c === '+') { next(); v += parseTerm(); }
            else if (c === '-') { next(); v -= parseTerm(); }
            else break;
        }
        return v;
    }

    const result = parseExpr();
    if (peek()) throw new Error('Ekspresi salah'); // ada sisa simbol
    return result;
}

export const toolExecutors: Record<string, (args: any) => Promise<any> | any> = {
    get_current_weather: (args) => {
        // Mock weather data. Menerima skema registry (city/country, C/F) maupun
        // skema contoh OpenAI (location, celsius/fahrenheit).
        const unit = /^f/i.test(String(args.unit ?? '')) ? 'F' : 'C';
        const temp = unit === 'F' ? Math.floor(Math.random() * 40 + 50) : Math.floor(Math.random() * 15 + 20);
        const condition = ["Sunny", "Rainy", "Cloudy", "Thunderstorm"][Math.floor(Math.random() * 4)];
        return {
            location: args.location || [args.city, args.country].filter(Boolean).join(', ') || 'unknown',
            temperature: temp,
            unit,
            condition: condition
        };
    },
    get_weather_forecast: (args) => {
        const days = Math.min(Math.max(Math.trunc(Number(args.days)) || 3, 1), 14);
        const forecast = [];
        for (let i = 0; i < days; i++) {
            forecast.push({
                day: i + 1,
                temperature: Math.floor(Math.random() * 15 + 20),
                condition: ["Sunny", "Rainy", "Cloudy"][Math.floor(Math.random() * 3)]
            });
        }
        return { location: args.location, forecast };
    },
    get_current_time: (args) => {
        try {
            const time = new Date().toLocaleString("en-US", { timeZone: args.timezone });
            return { timezone: args.timezone, current_time: time };
        } catch (e) {
            return { error: `Invalid timezone: ${args.timezone}` };
        }
    },
    calculator: (args) => {
        try {
            // Sandbox evaluator aritmetika; TIDAK memakai eval()/Function.
            // Hanya angka, tanda kurung, dan operator + - * / % ^.
            const result = safeEvalArithmetic(String(args.expression ?? ''));
            return { result };
        } catch (e) {
            return { error: `Failed to evaluate expression: ${args.expression}` };
        }
    },
    search_web: (args) => {
        return {
            query: args.query,
            results: [
                { title: `Result 1 for ${args.query}`, url: "https://example.com/1" },
                { title: `Result 2 for ${args.query}`, url: "https://example.com/2" }
            ]
        };
    }
};
