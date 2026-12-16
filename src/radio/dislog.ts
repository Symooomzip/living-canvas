import type { Memory } from './conversation.ts'
import type { RadioResult } from './protocol.ts'

const company = /(?:\b(?:f|b)?dislog\b|ديسلو[گڭغجكقڨݣ]|ديسلوج)/u
const dev = /full ?stack|software dev|developpeur|development|debt|recouvrement|driver|route assignment|node js|\bnet\b|الديون|تطوير|فول ستاك/
const data = /data scien|scientifique des donnees|churn|segmentation|lifetime value|\bclv\b|sales warehouse|البيانات|المعطيات|المبيعات|داتا/
const both = ['role:software','role:data']

// Use the employer AND the role. The separate freelance chapter also says Full Stack Developer.
export function dislogRoles(q:string,memory:Memory):string[] {
  const last=memory.recent[memory.recent.length-1]
  const previous=last?.cards.filter(id=>both.includes(id)) ?? []
  const named=company.test(q)
  if(/freelance|jersey|قميص/.test(q)) return []
  const first=/\b(2024|first|premier|1er)\b|الاول|لول/.test(q)
  const second=/\b(2026|second|deuxieme|2eme|latest)\b|الثاني|التاني/.test(q)
  if (!named && previous.length===1 && /^(and |what about |et |و)?(the other one|the other internship|l autre|الاخر|لاخر)$/.test(q))
    return both.filter(id=>id!==previous[0])
  if(!named && !(previous.length && (first||second||dev.test(q)||data.test(q)||
      /^(and |what about |tell me more|what tech|what tools|et |quelles techn|و|شنو|اش |زيد|والاخر)/.test(q)))) return []
  if(first || second) return first&&second ? both : [first?'role:software':'role:data']
  if(dev.test(q)!==data.test(q)) return [dev.test(q)?'role:software':'role:data']
  return named ? both : previous
}

const summaries={
  ma:[
    'فـ 2024، دار ستاج فـ Dislog Group كـ Full Stack Developer. طوّر تطبيق ويب لتتبّع تحصيل الديون وبرنامج كيكشف وكيصحّح الأخطاء فتوزيع المسارات على السائقين.',
    'فـ 2026، دار ستاج فـ Dislog Group كـ Data Scientist. بنى مستودع لبيانات المبيعات، قسّم الزبناء حسب عادات الشراء ودرّب موديل كيتوقّع شكون ممكن يوقف الشرا.',
  ],
  ar:[
    'في 2024، تدرب محمد في Dislog Group كمطوّر Full Stack. بنى تطبيق ويب لتحصيل الديون وبرنامجًا لتصحيح أخطاء توزيع المسارات على السائقين.',
    'في 2026، تدرب محمد في Dislog Group كعالم بيانات. بنى مستودعًا لبيانات المبيعات وصنّف العملاء حسب عادات الشراء ودرّب نموذجًا لتوقّع تسرّب العملاء.',
  ],
  fr:[
    'En 2024, Mohammed a effectué un stage de développeur full stack chez Dislog Group. Il a créé une application web de recouvrement et un outil de correction des affectations de trajets aux chauffeurs.',
    'En 2026, pendant son stage de data scientist chez Dislog Group, il a construit un entrepôt de données de vente, segmenté les clients et entraîné un modèle de prédiction de l’attrition.',
  ],
  en:[
    'In 2024, Mohammed interned at Dislog Group as a Full Stack Developer. He built a debt collection web app and a desktop tool to correct driver route assignments.',
    'In 2026, he interned at Dislog Group as a Data Scientist. He built a sales warehouse, segmented customers by buying habits and trained a churn prediction model.',
  ],
}
export function dislogSummary(q:string, memory:Memory, lang:keyof typeof summaries):RadioResult|undefined {
  const ids=dislogRoles(q,memory)
  if (!ids.length || /salary|pay|compensation|salaire|الاجر|خلص|اجرة|شحال|why |pourquoi|علاش|manager|contact|2025|where |tech|tool|stack used|metrics|results|score|project|projet|مشروع|how many|combien|python|sql|node js|power bi|react/.test(q)) return
  if (!/^(?:[fb]?dislog(?: group)?|ديسلو\S+)$/.test(q) && !/the other one|the other internship|l autre|الاخر|لاخر/.test(q) &&
      !/what (?:did|does|was|were)|worked at|tell me about|internships?|stage|experience|role|responsabilit|fait|travail|شنو|اش دار|ماذا|خدم|ستاج|(?:chno|ach) dar|full ?stack|data scientist|2024|2026|الاول|الثاني|التاني/.test(q)) return
  const intro={ma:'محمد دار جوج ستاجات مختلفين فـ Dislog Group.',ar:'أجرى محمد تدريبين في Dislog Group.',fr:'Mohammed a effectué deux stages chez Dislog Group.',en:'Mohammed completed two internships at Dislog Group.'}
  const lines=ids.map(id=>summaries[lang][both.indexOf(id)])
  if(ids.length===2) {
    lines.unshift(intro[lang])
    for(let i=1;i<lines.length;i++) lines[i]=lines[i].replace(/(?: فـ | في | chez | at )Dislog Group/,'')
  }
  return {text:lines.join('\n\n'),cards:ids}
}
