// Test stand-in for next/font/local. In Next, the compiler replaces each call with the font files
// and their @font-face rules; outside Next the module is empty. This records each call's options
// and returns what the compiler would: a class name that sets the font's CSS variable.
export interface FontCall {
  src: { path: string; weight: string; style?: string }[];
  style?: string;
  display: string;
  preload?: boolean;
  declarations: { prop: string; value: string }[];
  adjustFontFallback: false;
  fallback: string[];
  variable: string;
}

export const fontCalls: FontCall[] = [];

export default function localFont(options: FontCall) {
  fontCalls.push(options);
  return {
    className: `font${options.variable}`,
    variable: `var-${options.variable}`,
    style: { fontFamily: options.variable },
  };
}
