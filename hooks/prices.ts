// USD per million tokens. Source: https://platform.claude.com/docs/en/about-claude/pricing
export const PRICES_REVIEWED = '2026-12-01'

export type Price = { in: number; out: number; w5m: number; w1h: number; read: number }

const p = (i: number, o: number, w5m: number, w1h: number, read: number): Price => ({
  in: i, out: o, w5m, w1h, read,
})

export const OPUS_5 = p(4, 20, 5, 8, 0.2)
const HAIKU_5_LOW = p(0.1, 0.5, 0.125, 0.2, 0.01)
const HAIKU_5_HIGH = p(0.5, 2.5, 0.625, 1, 0.05)
// Haiku 5.x is priced by the size of the request's prompt
export const HAIKU_TIER_TOKENS = 100_000

// first match wins: version before family
const TABLE: [RegExp, Price | ((prompt: number) => Price)][] = [
  [/opus-4/, p(5, 25, 6.25, 10, 0.5)],
  [/sonnet-4/, p(3, 15, 3.75, 6, 0.3)],
  [/haiku-4/, p(1, 5, 1.25, 2, 0.1)],
  [/opus/, OPUS_5],
  [/sonnet/, p(2, 10, 2.5, 4, 0.1)],
  [/haiku/, n => (n > HAIKU_TIER_TOKENS ? HAIKU_5_HIGH : HAIKU_5_LOW)],
  [/fable/, p(8, 40, 10, 16, 0.2)],
]

export function priceOf(model: string, promptTokens: number): { price: Price; isKnown: boolean } {
  for (const [re, price] of TABLE) {
    if (re.test(model)) {
      return { price: typeof price === 'function' ? price(promptTokens) : price, isKnown: true }
    }
  }
  return { price: OPUS_5, isKnown: false }
}
