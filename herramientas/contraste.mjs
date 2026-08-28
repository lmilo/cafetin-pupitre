// OKLCH → linear sRGB → luminancia relativa → contraste WCAG.
// Se calcula, no se estima: un token que "parece" accesible no lo es.
function oklchALinear(L, C, h) {
  const hr = (h * Math.PI) / 180
  const a = C * Math.cos(hr)
  const b = C * Math.sin(hr)
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b
  const s_ = L - 0.0894841775 * a - 1.291485548 * b
  const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
  ]
}
function luminancia(L, C, h) {
  const [r, g, b] = oklchALinear(L, C, h).map((v) => Math.max(0, Math.min(1, v)))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export function contraste(a, b) {
  const la = luminancia(...a), lb = luminancia(...b)
  const [hi, lo] = la > lb ? [la, lb] : [lb, la]
  return (hi + 0.05) / (lo + 0.05)
}
export function fueraDeGama(L, C, h) {
  return oklchALinear(L, C, h).some((v) => v < -0.001 || v > 1.001)
}
