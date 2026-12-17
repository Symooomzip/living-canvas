import { findEntity } from './graph.ts'
import type { Resolution } from './resolver.ts'
import type { RadioResult } from './protocol.ts'

// Reviewed summaries of the two Dislog internships in four languages. They answer
// "what did he do at Dislog?" without an AI call. Which roles a question is about
// is decided by the resolver; this file only holds the wording.
const ids = ['role:software', 'role:data']
const summaries = {
  ma: [
    'فـ 2024، دار ستاج فـ Dislog Group كـ Full Stack Developer. طوّر تطبيق ويب لتتبّع تحصيل الديون وبرنامج كيكشف وكيصحّح الأخطاء فتوزيع المسارات على السائقين.',
    'فـ 2026، دار ستاج فـ Dislog Group كـ Data Scientist. بنى مستودع لبيانات المبيعات، قسّم الزبناء حسب عادات الشراء ودرّب موديل كيتوقّع شكون ممكن يوقف الشرا.',
  ],
  ar: [
    'في 2024، تدرب محمد في Dislog Group كمطوّر Full Stack. بنى تطبيق ويب لتحصيل الديون وبرنامجًا لتصحيح أخطاء توزيع المسارات على السائقين.',
    'في 2026، تدرب محمد في Dislog Group كعالم بيانات. بنى مستودعًا لبيانات المبيعات وصنّف العملاء حسب عادات الشراء ودرّب نموذجًا لتوقّع تسرّب العملاء.',
  ],
  fr: [
    'En 2024, Mohammed a effectué un stage de développeur full stack chez Dislog Group. Il a créé une application web de recouvrement et un outil de correction des affectations de trajets aux chauffeurs.',
    'En 2026, pendant son stage de data scientist chez Dislog Group, il a construit un entrepôt de données de vente, segmenté les clients et entraîné un modèle de prédiction de l’attrition.',
  ],
  en: [
    'In 2024, Mohammed interned at Dislog Group as a Full Stack Developer. He built a debt collection web app and a desktop tool to correct driver route assignments.',
    'In 2026, he interned at Dislog Group as a Data Scientist. He built a sales warehouse, segmented customers by buying habits and trained a churn prediction model.',
  ],
}
// Questions the summaries cannot answer go to the model: why, pay, people, counts.
const beyond = /\b(why|pourquoi|salary|salaire|pay|paid|manager|boss|how many|combien|3lach|ch7al)\b|علاش|لماذا|شحال|كم|الاجر|راتب/

/** The Dislog overview when the question is only about Dislog roles and asks what he did. */
export function dislogSummary(q: string, r: Resolution, lang: keyof typeof summaries): RadioResult | undefined {
  const roles = r.subjects.filter(id => findEntity(id)?.type === 'role')
  if (!roles.length || roles.length !== r.subjects.length || !roles.every(id => ids.includes(id))) return
  if (r.intent !== 'overview' || beyond.test(q)) return
  if (!['explicit', 'company', 'recency', 'other', 'compare', 'selection', 'category'].includes(r.via)) return
  const chosen = ids.filter(id => roles.includes(id))
  const intro = { ma: 'محمد دار جوج ستاجات مختلفين فـ Dislog Group.', ar: 'أجرى محمد تدريبين في Dislog Group.', fr: 'Mohammed a effectué deux stages chez Dislog Group.', en: 'Mohammed completed two internships at Dislog Group.' }
  const lines = chosen.map(id => summaries[lang][ids.indexOf(id)])
  if (chosen.length === 2) {
    lines.unshift(intro[lang])
    for (let i = 1; i < lines.length; i++) lines[i] = lines[i].replace(/(?: فـ | في | chez | at )Dislog Group/, '')
  }
  return { type: 'answer', text: lines.join('\n\n'), cards: chosen }
}
