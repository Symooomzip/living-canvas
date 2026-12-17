// Text helpers shared by the browser and the Worker. No imports, so any module can use them.

/** Lowercase, strip accents and punctuation: "Mécatrack?" → "mecatrack". Arabic letters are kept. */
export const canonical = (q: string) =>
  q.toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}+#]+/gu, ' ').trim()

/** Edit distance with transpositions, stopping early once it exceeds max. */
export function distance(a: string, b: string, max = 2) {
  if (Math.abs(a.length - b.length) > max) return max + 1
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) {
    let best = max + 1
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
      best = Math.min(best, d[i][j])
    }
    if (best > max) return max + 1
  }
  return d[a.length][b.length]
}

/** A typo-tolerant word match: exact for short words, one edit from 5 letters, two from 9.
 *  Under 9 letters a single substituted letter is not a typo match, because real words
 *  differ that way ("reach" is not "react"); a missing, extra or swapped letter is. */
export function sameWord(typed: string, word: string) {
  if (typed === word) return true
  // Plurals: "llms", "dashboards", "classes".
  if (word.length >= 3 && (typed === word + 's' || typed === word + 'es')) return true
  if (typed.length >= 4 && typed.endsWith('s') && sameWord(typed.slice(0, -1), word)) return true
  if (/\d/.test(word) || /\p{Script=Arabic}/u.test(word)) return false
  const allowed = word.length >= 9 ? 2 : word.length >= 5 ? 1 : 0
  if (!allowed || distance(typed, word, allowed) > allowed) return false
  const swapped = [...typed].sort().join('') === [...word].sort().join('')
  return allowed === 2 || typed.length !== word.length || swapped
}

/** Does a phrase occur in the question, word by word, allowing small typos?
 *  Arabic phrases match inside words too, so "فديسلوگ" (in Dislog) finds "ديسلوگ". */
export function mentions(words: readonly string[], text: string, phrase: string) {
  const target = canonical(phrase)
  if (!target) return false
  if (/\p{Script=Arabic}/u.test(target)) return text.includes(target)
  const parts = target.split(' ')
  for (let i = 0; i + parts.length <= words.length; i++)
    if (parts.every((p, k) => sameWord(words[i + k], p))) return true
  return false
}
