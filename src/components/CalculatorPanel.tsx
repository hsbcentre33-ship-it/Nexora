import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  ArrowLeftRight,
  Check,
  Copy,
  Delete,
  History,
  Trash2,
} from 'lucide-react';

type CalcMode = 'standard' | 'scientific' | 'converter';
type AngleUnit = 'DEG' | 'RAD';
type ConvertCategory = 'length' | 'mass' | 'temp' | 'speed';

interface CalcHistoryItem {
  id: string;
  expr: string;
  result: string;
  ts: number;
}

const HISTORY_STORAGE_KEY = 'nexora_calc_history_v1';

const UNIT_DEFS: Record<
  ConvertCategory,
  {
    label: string;
    units: Array<{id: string; label: string}>;
    convert: (val: number, from: string, to: string) => number;
  }
> = {
  length: {
    label: 'Longueur',
    units: [
      {id: 'm', label: 'Mètres (m)'},
      {id: 'km', label: 'Kilomètres (km)'},
      {id: 'cm', label: 'Centimètres (cm)'},
      {id: 'mi', label: 'Miles (mi)'},
      {id: 'ft', label: 'Pieds (ft)'},
    ],
    convert: (val, from, to) => {
      const toMeters: Record<string, number> = {
        m: 1,
        km: 1000,
        cm: 0.01,
        mi: 1609.344,
        ft: 0.3048,
      };
      return (val * (toMeters[from] ?? 1)) / (toMeters[to] ?? 1);
    },
  },
  mass: {
    label: 'Masse',
    units: [
      {id: 'kg', label: 'Kilogrammes (kg)'},
      {id: 'g', label: 'Grammes (g)'},
      {id: 'lb', label: 'Livres (lb)'},
      {id: 'oz', label: 'Onces (oz)'},
    ],
    convert: (val, from, to) => {
      const toKg: Record<string, number> = {
        kg: 1,
        g: 0.001,
        lb: 0.45359237,
        oz: 0.0283495,
      };
      return (val * (toKg[from] ?? 1)) / (toKg[to] ?? 1);
    },
  },
  temp: {
    label: 'Température',
    units: [
      {id: 'C', label: 'Celsius (°C)'},
      {id: 'F', label: 'Fahrenheit (°F)'},
      {id: 'K', label: 'Kelvin (K)'},
    ],
    convert: (val, from, to) => {
      let c = val;
      if (from === 'F') c = ((val - 32) * 5) / 9;
      else if (from === 'K') c = val - 273.15;
      if (to === 'C') return c;
      if (to === 'F') return (c * 9) / 5 + 32;
      return c + 273.15;
    },
  },
  speed: {
    label: 'Vitesse',
    units: [
      {id: 'kmh', label: 'km/h'},
      {id: 'ms', label: 'm/s'},
      {id: 'mph', label: 'mph'},
      {id: 'kt', label: 'Nœuds (kt)'},
    ],
    convert: (val, from, to) => {
      const toMs: Record<string, number> = {
        ms: 1,
        kmh: 1 / 3.6,
        mph: 0.44704,
        kt: 0.514444,
      };
      return (val * (toMs[from] ?? 1)) / (toMs[to] ?? 1);
    },
  },
};

function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return 'Erreur';
  if (Math.abs(n) < 1e-12 && n !== 0) return n.toExponential(6);
  const rounded = Math.round(n * 1e12) / 1e12;
  if (Math.abs(rounded) >= 1e13) return rounded.toExponential(6);
  return String(rounded);
}

function factorial(n: number): number {
  if (n < 0 || !Number.isInteger(n) || n > 170) return NaN;
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}

type Token =
  | {type: 'num'; value: number}
  | {type: 'op'; value: string}
  | {type: 'fn'; value: string}
  | {type: 'lparen'}
  | {type: 'rparen'}
  | {type: 'postfix'; value: string};

function tokenize(raw: string): Token[] | null {
  const s = raw
    .replace(/,/g, '.')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/\s+/g, '');

  if (!s) return null;

  const rawTokens: Token[] = [];
  let i = 0;

  while (i < s.length) {
    const ch = s[i];

    // Numbers
    if (/\d|\./.test(ch)) {
      let numStr = '';
      let dotCount = 0;
      while (i < s.length && (/\d/.test(s[i]) || s[i] === '.')) {
        if (s[i] === '.') dotCount++;
        if (dotCount > 1) return null;
        numStr += s[i];
        i++;
      }
      const val = parseFloat(numStr);
      if (Number.isNaN(val)) return null;
      rawTokens.push({type: 'num', value: val});
      continue;
    }

    // Constants
    if (ch === 'π') {
      rawTokens.push({type: 'num', value: Math.PI});
      i++;
      continue;
    }
    if (ch === 'e') {
      rawTokens.push({type: 'num', value: Math.E});
      i++;
      continue;
    }

    // Functions
    if (/[a-z√]/i.test(ch)) {
      if (ch === '√') {
        rawTokens.push({type: 'fn', value: 'sqrt'});
        i++;
        continue;
      }
      let ident = '';
      while (i < s.length && /[a-z]/i.test(s[i])) {
        ident += s[i].toLowerCase();
        i++;
      }
      if (ident === 'pi') {
        rawTokens.push({type: 'num', value: Math.PI});
      } else if (['sin', 'cos', 'tan', 'ln', 'log', 'sqrt', 'abs'].includes(ident)) {
        rawTokens.push({type: 'fn', value: ident});
      } else {
        return null;
      }
      continue;
    }

    if (ch === '(') {
      rawTokens.push({type: 'lparen'});
      i++;
      continue;
    }
    if (ch === ')') {
      rawTokens.push({type: 'rparen'});
      i++;
      continue;
    }
    if (ch === '!' || ch === '%') {
      rawTokens.push({type: 'postfix', value: ch});
      i++;
      continue;
    }
    if ('+-*/^'.includes(ch)) {
      rawTokens.push({type: 'op', value: ch});
      i++;
      continue;
    }
    return null;
  }

  // Insert implicit multiplication (e.g. 2π, 2(3+4), (1+2)(3+4), 2sin(30))
  const out: Token[] = [];
  for (let idx = 0; idx < rawTokens.length; idx++) {
    const cur = rawTokens[idx];
    const prev = out[out.length - 1];
    if (prev) {
      const prevProducesValue =
        prev.type === 'num' || prev.type === 'rparen' || prev.type === 'postfix';
      const curStartsValue =
        cur.type === 'num' || cur.type === 'lparen' || cur.type === 'fn';
      if (prevProducesValue && curStartsValue) {
        out.push({type: 'op', value: '*'});
      }
    }
    out.push(cur);
  }
  return out;
}

function evaluateExpression(raw: string, angleUnit: AngleUnit): number | null {
  const tokens = tokenize(raw);
  if (!tokens || tokens.length === 0) return null;

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const toRad = (v: number) => (angleUnit === 'DEG' ? (v * Math.PI) / 180 : v);

  const parseExpr = (): number => parseAddSub();

  const parseAddSub = (): number => {
    let left = parseMulDiv();
    while (peek()?.type === 'op' && (peek() as {value: string}).value.match(/^[+-]$/)) {
      const op = (consume() as {value: string}).value;
      const right = parseMulDiv();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseMulDiv = (): number => {
    let left = parsePower();
    while (peek()?.type === 'op' && (peek() as {value: string}).value.match(/^[*/]$/)) {
      const op = (consume() as {value: string}).value;
      const right = parsePower();
      if (op === '/') {
        if (right === 0) return NaN;
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  };

  const parsePower = (): number => {
    const base = parseUnary();
    if (peek()?.type === 'op' && (peek() as {value: string}).value === '^') {
      consume();
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  };

  const parseUnary = (): number => {
    if (peek()?.type === 'op' && (peek() as {value: string}).value === '-') {
      consume();
      return -parseUnary();
    }
    if (peek()?.type === 'op' && (peek() as {value: string}).value === '+') {
      consume();
      return parseUnary();
    }
    return parsePostfix();
  };

  const parsePostfix = (): number => {
    let val = parsePrimary();
    while (peek()?.type === 'postfix') {
      const pf = (consume() as {value: string}).value;
      if (pf === '%') val = val / 100;
      else if (pf === '!') val = factorial(val);
    }
    return val;
  };

  const parsePrimary = (): number => {
    const tok = peek();
    if (!tok) return NaN;

    if (tok.type === 'num') {
      consume();
      return tok.value;
    }

    if (tok.type === 'lparen') {
      consume();
      const val = parseExpr();
      if (peek()?.type === 'rparen') consume();
      return val;
    }

    if (tok.type === 'fn') {
      consume();
      let arg: number;
      if (peek()?.type === 'lparen') {
        consume();
        arg = parseExpr();
        if (peek()?.type === 'rparen') consume();
      } else {
        arg = parseUnary();
      }
      switch (tok.value) {
        case 'sin':
          return Math.sin(toRad(arg));
        case 'cos':
          return Math.cos(toRad(arg));
        case 'tan': {
          const rad = toRad(arg);
          if (Math.abs(Math.cos(rad)) < 1e-12) return NaN;
          return Math.tan(rad);
        }
        case 'ln':
          return arg <= 0 ? NaN : Math.log(arg);
        case 'log':
          return arg <= 0 ? NaN : Math.log10(arg);
        case 'sqrt':
          return arg < 0 ? NaN : Math.sqrt(arg);
        case 'abs':
          return Math.abs(arg);
        default:
          return NaN;
      }
    }

    return NaN;
  };

  try {
    const result = parseExpr();
    if (pos !== tokens.length || !Number.isFinite(result)) return null;
    return result;
  } catch {
    return null;
  }
}

export const CalculatorPanel: React.FC = () => {
  const [mode, setMode] = useState<CalcMode>('standard');
  const [angleUnit, setAngleUnit] = useState<AngleUnit>('DEG');
  const [expression, setExpression] = useState<string>('');
  const [justEvaluated, setJustEvaluated] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [history, setHistory] = useState<CalcHistoryItem[]>(() => {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CalcHistoryItem[]) : [];
    } catch {
      return [];
    }
  });

  // Offline Converter state
  const [convCat, setConvCat] = useState<ConvertCategory>('length');
  const [convInput, setConvInput] = useState<string>('1');
  const [convFrom, setConvFrom] = useState<string>('km');
  const [convTo, setConvTo] = useState<string>('mi');

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // ignore quota
    }
  }, [history]);

  useEffect(() => {
    const units = UNIT_DEFS[convCat].units;
    setConvFrom(units[0].id);
    setConvTo(units[1]?.id ?? units[0].id);
  }, [convCat]);

  const liveResult = useMemo(() => {
    if (!expression.trim()) return null;
    const val = evaluateExpression(expression, angleUnit);
    return val === null ? null : formatNumber(val);
  }, [expression, angleUnit]);

  const appendToken = useCallback(
    (token: string, isOperator = false) => {
      setExpression((prev) => {
        if (justEvaluated && !isOperator && !token.startsWith('^')) {
          setJustEvaluated(false);
          return token;
        }
        setJustEvaluated(false);
        return prev + token;
      });
    },
    [justEvaluated],
  );

  const handleBackspace = useCallback(() => {
    setJustEvaluated(false);
    setExpression((prev) => {
      const fns = ['sin(', 'cos(', 'tan(', 'log(', 'ln(', '√('];
      for (const fn of fns) {
        if (prev.endsWith(fn)) return prev.slice(0, -fn.length);
      }
      return prev.slice(0, -1);
    });
  }, []);

  const handleClear = useCallback(() => {
    setExpression('');
    setJustEvaluated(false);
  }, []);

  const handleToggleSign = useCallback(() => {
    setJustEvaluated(false);
    setExpression((prev) => {
      if (!prev) return '-';
      if (prev.startsWith('-(') && prev.endsWith(')')) {
        return prev.slice(2, -1);
      }
      if (/^-?\d+(\.\d+)?$/.test(prev)) {
        return prev.startsWith('-') ? prev.slice(1) : `-${prev}`;
      }
      return `-(${prev})`;
    });
  }, []);

  const handleEquals = useCallback(() => {
    if (!expression.trim()) return;
    const val = evaluateExpression(expression, angleUnit);
    if (val === null) return;
    const formatted = formatNumber(val);
    if (formatted !== expression) {
      setHistory((prev) => [
        {id: `${Date.now()}`, expr: expression, result: formatted, ts: Date.now()},
        ...prev.slice(0, 29),
      ]);
    }
    setExpression(formatted);
    setJustEvaluated(true);
  }, [angleUnit, expression]);

  const handleSmartParen = useCallback(() => {
    const openCount = (expression.match(/\(/g) || []).length;
    const closeCount = (expression.match(/\)/g) || []).length;
    const lastChar = expression.slice(-1);
    if (openCount > closeCount && /[\d)πe!%]/.test(lastChar)) {
      appendToken(')', true);
    } else {
      appendToken('(');
    }
  }, [appendToken, expression]);

  // Keyboard bindings when in standard or scientific mode
  useEffect(() => {
    if (mode === 'converter') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        appendToken(e.key);
      } else if (e.key === '.' || e.key === ',') {
        e.preventDefault();
        appendToken('.');
      } else if (e.key === '+') {
        e.preventDefault();
        appendToken('+', true);
      } else if (e.key === '-') {
        e.preventDefault();
        appendToken('-', true);
      } else if (e.key === '*') {
        e.preventDefault();
        appendToken('×', true);
      } else if (e.key === '/') {
        e.preventDefault();
        appendToken('÷', true);
      } else if (e.key === '^') {
        e.preventDefault();
        appendToken('^', true);
      } else if (e.key === '%') {
        e.preventDefault();
        appendToken('%', true);
      } else if (e.key === '(' || e.key === ')') {
        e.preventDefault();
        appendToken(e.key, e.key === ')');
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        handleEquals();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handleClear();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [appendToken, handleBackspace, handleClear, handleEquals, mode]);

  const handleCopyResult = async () => {
    const textToCopy = liveResult ?? expression;
    if (!textToCopy) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  const convValue = parseFloat(convInput.replace(',', '.'));
  const convResult = Number.isFinite(convValue)
    ? formatNumber(UNIT_DEFS[convCat].convert(convValue, convFrom, convTo))
    : '—';

  const sciButtons: Array<{label: string; onClick: () => void}> = [
    {label: 'sin', onClick: () => appendToken('sin(')},
    {label: 'cos', onClick: () => appendToken('cos(')},
    {label: 'tan', onClick: () => appendToken('tan(')},
    {label: 'ln', onClick: () => appendToken('ln(')},
    {label: 'log', onClick: () => appendToken('log(')},
    {label: '√', onClick: () => appendToken('√(')},
    {label: 'x²', onClick: () => appendToken('^2', true)},
    {label: 'xʸ', onClick: () => appendToken('^', true)},
    {label: 'π', onClick: () => appendToken('π')},
    {label: 'e', onClick: () => appendToken('e')},
    {label: 'n!', onClick: () => appendToken('!', true)},
    {label: '1/x', onClick: () => appendToken('1÷(')},
  ];

  const keypadButtons: Array<{
    label: React.ReactNode;
    ariaLabel: string;
    variant: 'utility' | 'operator' | 'number' | 'equals';
    onClick: () => void;
  }> = [
    {label: 'AC', ariaLabel: 'Tout effacer', variant: 'utility', onClick: handleClear},
    {label: '( )', ariaLabel: 'Parenthèses', variant: 'utility', onClick: handleSmartParen},
    {label: '%', ariaLabel: 'Pourcent', variant: 'utility', onClick: () => appendToken('%', true)},
    {label: '÷', ariaLabel: 'Diviser', variant: 'operator', onClick: () => appendToken('÷', true)},

    {label: '7', ariaLabel: '7', variant: 'number', onClick: () => appendToken('7')},
    {label: '8', ariaLabel: '8', variant: 'number', onClick: () => appendToken('8')},
    {label: '9', ariaLabel: '9', variant: 'number', onClick: () => appendToken('9')},
    {label: '×', ariaLabel: 'Multiplier', variant: 'operator', onClick: () => appendToken('×', true)},

    {label: '4', ariaLabel: '4', variant: 'number', onClick: () => appendToken('4')},
    {label: '5', ariaLabel: '5', variant: 'number', onClick: () => appendToken('5')},
    {label: '6', ariaLabel: '6', variant: 'number', onClick: () => appendToken('6')},
    {label: '−', ariaLabel: 'Soustraire', variant: 'operator', onClick: () => appendToken('-', true)},

    {label: '1', ariaLabel: '1', variant: 'number', onClick: () => appendToken('1')},
    {label: '2', ariaLabel: '2', variant: 'number', onClick: () => appendToken('2')},
    {label: '3', ariaLabel: '3', variant: 'number', onClick: () => appendToken('3')},
    {label: '+', ariaLabel: 'Additionner', variant: 'operator', onClick: () => appendToken('+', true)},

    {label: '±', ariaLabel: 'Changer le signe', variant: 'number', onClick: handleToggleSign},
    {label: '0', ariaLabel: '0', variant: 'number', onClick: () => appendToken('0')},
    {label: '.', ariaLabel: 'Virgule', variant: 'number', onClick: () => appendToken('.')},
    {label: '=', ariaLabel: 'Égal', variant: 'equals', onClick: handleEquals},
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
      {/* Main Calculator Card */}
      <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 flex flex-col justify-between space-y-4">
        {/* Top Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              Calculatrice
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Fonctionne hors ligne · Clavier et tactile
            </p>
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
            {(
              [
                ['standard', 'Standard'],
                ['scientific', 'Scientifique'],
                ['converter', 'Convertisseur'],
              ] as Array<[CalcMode, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap min-h-[36px] transition-colors cursor-pointer ${
                  mode === id
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {mode === 'converter' ? (
          <div className="space-y-4 py-2">
            {/* Category selector */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(Object.keys(UNIT_DEFS) as ConvertCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setConvCat(cat)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap min-h-[40px] cursor-pointer ${
                    convCat === cat
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {UNIT_DEFS[cat].label}
                </button>
              ))}
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-3 items-end">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                    De
                  </label>
                  <select
                    value={convFrom}
                    onChange={(e) => setConvFrom(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-900 dark:text-white min-h-[44px]"
                  >
                    {UNIT_DEFS[convCat].units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={convInput}
                    onChange={(e) => setConvInput(e.target.value)}
                    aria-label="Valeur à convertir"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-3 text-xl font-mono font-semibold text-slate-900 dark:text-white min-h-[52px]"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const prevFrom = convFrom;
                    setConvFrom(convTo);
                    setConvTo(prevFrom);
                  }}
                  aria-label="Inverser les unités"
                  className="inline-flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[48px] min-w-[48px] cursor-pointer"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                </button>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                    Vers
                  </label>
                  <select
                    value={convTo}
                    onChange={(e) => setConvTo(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-900 dark:text-white min-h-[44px]"
                  >
                    {UNIT_DEFS[convCat].units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                  <div className="w-full rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 px-3.5 py-3 text-xl font-mono font-bold text-blue-700 dark:text-blue-300 min-h-[52px] flex items-center select-all">
                    {convResult}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Digital Screen Display */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 sm:p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {mode === 'scientific' && (
                    <button
                      type="button"
                      onClick={() => setAngleUnit((u) => (u === 'DEG' ? 'RAD' : 'DEG'))}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-mono font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      {angleUnit}
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopyResult}
                    disabled={!expression}
                    aria-label="Copier le résultat"
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copié' : 'Copier'}
                  </button>
                  <button
                    type="button"
                    onClick={handleBackspace}
                    disabled={!expression}
                    aria-label="Effacer le dernier caractère"
                    className="inline-flex items-center justify-center rounded-lg px-2.5 py-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 disabled:opacity-40 min-h-[36px] min-w-[36px] cursor-pointer"
                  >
                    <Delete className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="text-right font-mono text-2xl sm:text-4xl font-semibold text-slate-900 dark:text-white break-all min-h-[44px] flex items-center justify-end select-all">
                {expression || '0'}
              </div>

              <div className="text-right font-mono text-base sm:text-lg text-slate-500 dark:text-slate-400 min-h-[28px]">
                {liveResult && liveResult !== expression ? `= ${liveResult}` : ''}
              </div>
            </div>

            {/* Scientific Pad */}
            {mode === 'scientific' && (
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                {sciButtons.map((btn) => (
                  <button
                    key={btn.label}
                    type="button"
                    onClick={btn.onClick}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-mono text-sm font-medium min-h-[44px] active:scale-[0.97] transition-transform cursor-pointer"
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            )}

            {/* Main Numeric & Operator Keypad */}
            <div className="grid grid-cols-4 gap-2.5">
              {keypadButtons.map((btn) => {
                const styles =
                  btn.variant === 'equals'
                    ? 'bg-blue-600 hover:bg-blue-700 text-white font-bold'
                    : btn.variant === 'operator'
                      ? 'bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-900/60 font-semibold'
                      : btn.variant === 'utility'
                        ? 'bg-slate-200/80 dark:bg-slate-800 hover:bg-slate-300/80 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold'
                        : 'bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-semibold';

                return (
                  <button
                    key={btn.ariaLabel}
                    type="button"
                    aria-label={btn.ariaLabel}
                    onClick={btn.onClick}
                    className={`rounded-xl min-h-[54px] sm:min-h-[58px] text-lg sm:text-xl font-mono active:scale-[0.97] transition-transform flex items-center justify-center cursor-pointer ${styles}`}
                  >
                    {btn.label}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Calculation History Panel */}
      <aside className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 flex flex-col">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-slate-500" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Historique des calculs
            </h2>
          </div>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => setHistory([])}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-red-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Vider
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto pt-3 space-y-2 max-h-[380px] lg:max-h-[540px]">
          {history.length === 0 ? (
            <div className="py-12 text-center space-y-1">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                Aucun calcul enregistré
              </p>
              <p className="text-xs text-slate-400">
                Appuyez sur « = » pour sauvegarder un calcul hors ligne.
              </p>
            </div>
          ) : (
            history.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMode('standard');
                  setExpression(item.result);
                  setJustEvaluated(true);
                }}
                className="w-full text-right rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 hover:bg-slate-100 dark:hover:bg-slate-800 px-3.5 py-2.5 transition-colors cursor-pointer"
              >
                <div className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                  {item.expr}
                </div>
                <div className="text-lg font-mono font-bold text-slate-900 dark:text-white">
                  = {item.result}
                </div>
              </button>
            ))
          )}
        </div>
      </aside>
    </div>
  );
};
