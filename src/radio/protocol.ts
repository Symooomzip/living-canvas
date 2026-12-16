import { findCard } from './knowledge.ts'

export type RadioResult = { text: string; cards: string[] }
export const unknownReply = 'I couldn’t find that in Mohammed’s portfolio. Ask him directly for details.'
export const deadlineMs = 10000

// Shared by Worker and browser. Never accept a link from a provider.
export function parseResult(value: unknown): RadioResult | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return
  const { text, cards } = value as Partial<RadioResult>
  if (Object.keys(value).length !== 2 || !Array.isArray(cards) || cards.length > 3 ||
      typeof text !== 'string' || text.length > 500) return
  if (!cards.length) return { text: unknownReply, cards: [] }
  if (/\p{Script=Arabic}[a-zA-Z]|[a-zA-Z]\p{Script=Arabic}/u.test(text)) return
  if (!text.trim() || /[<>]|https?:|www\.|mailto:|\]\(|[\u0000-\u0008]/i.test(text)) return
  if (new Set(cards).size !== cards.length || !cards.every(id => typeof id === 'string' && findCard(id))) return

  // Reject invented numeric claims. Matching numbers alone cannot prove a statement.
  const numbers = (s: string) => s.replace(/(\d),(?=\d{3}\b)/g, '$1').match(/\d+(?:\.\d+)?%?/g) ?? []
  const evidence = new Set(numbers(cards.map(id => findCard(id)!.text).join(' ')))
  if (numbers(text).some(n => !evidence.has(n))) return
  return { text: text.trim(), cards }
}
