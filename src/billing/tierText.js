// The text colour that sits INSIDE a tier-coloured chart bar (owner, 2026-11-30: "use dark text, not white, inside
// Visibility chart bars"). Pure: the one with the higher WCAG contrast against the fill wins, so each tier gets ink or
// white by its own colour, in light and in dark. index.css holds the result as --tier-on-<tier> (tierText.test.js checks
// the tokens against this function and that every pair reaches 4.5:1).
export const INK_TEXT = '#171412'
export const WHITE_TEXT = '#FFFFFF'
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
export const luminance = (hex) => { const [r, g, b] = rgb(hex).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
export const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05) }
export const textOn = (fill) => (contrast(fill, INK_TEXT) > contrast(fill, WHITE_TEXT) ? INK_TEXT : WHITE_TEXT)
