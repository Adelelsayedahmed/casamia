/**
 * What someone typed or pasted into a note, without the characters no one can see and the backend
 * refuses, such as the line break Word copies; its own new lines and tabs stay.
 */
export const readableNote = (text: string): string => text.replace(/[^\P{Cc}\n\r\t]/gu, "");
