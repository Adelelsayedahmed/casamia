/**
 * What someone typed or pasted, without the characters no one can see and the backend refuses, such as
 * the line break Word copies; a note's own new lines and tabs stay.
 */
export const readable = (text: string): string => text.replace(/[^\P{Cc}\n\r\t]/gu, "");
