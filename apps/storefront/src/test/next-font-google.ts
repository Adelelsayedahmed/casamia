// Test stand-in for next/font/google. In Next, the compiler replaces each call with the
// downloaded font; outside Next the module is empty. This records each call's options and returns
// what the compiler would: a class name that sets the font's CSS variable.
export interface FontCall {
  family: string;
  options: {
    subsets: string[];
    weight: string[];
    style?: string[];
    display: string;
    preload?: boolean;
    variable: string;
  };
}

export const fontCalls: FontCall[] = [];

function font(family: string) {
  return (options: FontCall["options"]) => {
    fontCalls.push({ family, options });
    return {
      className: `font-${family}`,
      variable: `var-${options.variable}`,
      style: { fontFamily: family },
    };
  };
}

export const Cormorant_Garamond = font("Cormorant Garamond");
export const Hanken_Grotesk = font("Hanken Grotesk");
export const IBM_Plex_Sans_Arabic = font("IBM Plex Sans Arabic");
