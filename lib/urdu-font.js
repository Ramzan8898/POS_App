export const URDU_FONT = 'JameelNooriNastaliq';

export function urduFontStyle(value, fontSize = 14) {
  if (typeof value !== 'string' || !/[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff]/.test(value)) return null;
  return { fontFamily: URDU_FONT, fontWeight: 'normal', lineHeight: Math.ceil(fontSize * 1.9) };
}
