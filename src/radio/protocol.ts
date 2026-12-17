
import { cards as allCards, findCard } from './knowledge.ts'
import { findEntity, profileText } from './graph.ts'

// answer:  a fact about Mohammed, backed by 1–3 portfolio cards.
// chat:    small talk about the conversation itself (hello, thanks, "are you a bot?"). No facts, no cards.
// clarify: one short question back when the visitor's question has several readings. No cards.
// unknown: the portfolio does not say. The client shows a fixed message in the visitor's language.
export const replyTypes = ['answer', 'chat', 'clarify', 'unknown'] as const
export type ReplyType = typeof replyTypes[number]
export type RadioResult = { type: ReplyType; text: string; cards: string[] }
export const unknownReply = 'I couldn’t find that in Mohammed’s portfolio. Ask him directly for details.'
export const deadlineMs = 10000

// Count standalone numbers only: "3D", "3-D" or "YOLOv8" are names, not claims.
const numbers = (s: string) =>
  s.replace(/(\d),(?=\d{3}\b)/g, '$1').match(/(?<![\p{L}\d.]|\p{L}[-\u2010\u2011])\d+(?:\.\d+)?%?(?![\p{L}\d]|[-\u2010\u2011]\p{L})/gu) ?? []
// Every figure the portfolio states anywhere. Casual replies may repeat one; they cannot invent one.
const portfolioNumbers = new Set(numbers(allCards.map(c => c.text).join(' ')))
// The reviewed profile of a cited card's subject, without its unverified claims: its figures
// count as evidence, so the model can use them while citing that subject's card.
function reviewed(cardId: string) {
  const entity = findEntity(cardId.replace(/^(result|stack):/, 'project:'))
  if (!entity || entity.type === 'skill') return ''
  return profileText(entity).split('\n').filter(line => !line.startsWith('Not verified')).join(' ')
}
// Providers sometimes cite a project by its bare slug ("fasl"): map it to the project's card.
const cardId = (id: unknown) => typeof id !== 'string' ? undefined : findCard(id) ? id : findCard('project:' + id) ? 'project:' + id : undefined

const arabicLetters = (s: string) => s.match(/\p{Script=Arabic}/gu)?.length ?? 0
const words = (s: string, script: RegExp) => s.split(/\s+/).filter(w => script.test(w)).length

const attachable = new Set(['و', 'ف', 'ب', 'ل', 'ك', 'د', 'ال', 'وال', 'فال', 'بال', 'كال', 'لل', 'دال', 'ول', 'وب', 'وف'])
// Shared by Worker and browser. Never accept a link from a provider.
// replyLanguage, when given, rejects an English or French reply written in Arabic script.
export function parseResult(value: unknown, replyLanguage?: string): RadioResult | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return
  const raw = value as Partial<RadioResult>
  const keys = Object.keys(value)
  if (keys.some(k => k !== 'type' && k !== 'text' && k !== 'cards') || !keys.includes('text') || !keys.includes('cards')) return
  const { text } = raw
  const cards = Array.isArray(raw.cards) ? raw.cards.map(id => cardId(id) ?? id) : raw.cards
  if (!Array.isArray(cards) || cards.length > 3 || typeof text !== 'string' || text.length > 500) return
  // Older providers may omit the type: cards mean an answer, nothing at all means unknown.
  const type = raw.type ?? (cards.length ? 'answer' : text.trim() ? undefined : 'unknown')
  if (!type || !replyTypes.includes(type)) return
  if (type === 'unknown') return cards.length ? undefined : { type, text: unknownReply, cards: [] }

  if (!text.trim() || /[<>]|https?:|www\.|mailto:|\]\(|[\u0000-\u0008]/i.test(text)) return
  // Arabic touching Latin is usually a broken token ("تطبيقQLB"), except the short prefixes Darija
  // and Arabic attach to any word: "وK-Means", "الschema", "فSQL", "بPython".
  if (/[a-zA-Z]\p{Script=Arabic}/u.test(text)) return
  for (const [, run] of text.matchAll(/(\p{Script=Arabic}+)(?=[a-zA-Z])/gu)) if (!attachable.has(run)) return
  if (/[\p{Script=Han}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Cyrillic}]/u.test(text)) return
  if ((replyLanguage === 'en' || replyLanguage === 'fr') && arabicLetters(text) > 8) return
  // Arabic and Darija replies are written in Arabic script; technical names may stay in Latin letters.
  if (replyLanguage === 'ar' || replyLanguage === 'ma') {
    const arabic = words(text, /\p{Script=Arabic}/u), latin = words(text, /\p{Script=Latin}/u)
    if (arabic < 2 || arabic * 3 < latin) return
  }

  if (type === 'chat' || type === 'clarify') {
    if (cards.length || text.length > 300) return
    // Chat cites nothing, so it may name a project ("happy to tell you about Qalb") but may not
    // carry a figure the portfolio never states. A clarifying question may name options and years.
    if (type === 'chat' && numbers(text).some(n => !portfolioNumbers.has(n) && !/^20[12]\d$/.test(n))) return
    if (type === 'clarify' && (!/[?؟]\s*$/.test(text) || numbers(text).some(n => !/^20[12]\d$/.test(n)))) return
    return { type, text: text.trim(), cards: [] }
  }

  if (!cards.length || new Set(cards).size !== cards.length || !cards.every(id => typeof id === 'string' && findCard(id))) return
  // Invented figures: like Fasl, remove the sentence that carries a number the cited cards do not
  // state, and keep the rest. If that removes most of the reply, the reply is rejected.
  // Matching numbers alone cannot prove a statement; it only stops invented ones.
  const evidence = new Set(numbers(cards.map(id => findCard(id)!.text + ' ' + reviewed(id)).join(' ')))
  const sentences = text.trim().split(/(?<=[.!?؟])\s+/)
  const kept = sentences.filter(s => numbers(s).every(n => evidence.has(n)))
  if (!kept.length || kept.length * 2 < sentences.length) return
  return { type, text: kept.join(' '), cards }
}
