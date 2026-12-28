// Demo owner replies until real owners answer in chat: pick the topic of the
// buyer's message and answer from the advert's own details. Never invent facts
// the advert doesn't have; say they'll be confirmed instead.
import type { Listing } from '../types'
import { cityName } from '../data/locations'
import { availabilityFor, availabilityText } from './inspection'
import { naira, unitLabel } from './format'

type Topic = 'documents' | 'fees' | 'price' | 'inspect' | 'location' | 'available' | 'thanks' | 'greeting' | 'other'

// Specific topics first, so "Hello, is the price negotiable?" is about price, not a greeting.
const RULES: [Topic, RegExp][] = [
  ['documents', /\b(documents?|docs?|papers?|title|c ?of ?o|cofo|survey|deed|allocation|consent|agreement|receipt)\b/i],
  ['fees', /\b(agent|agency|caution|legal|service charge|commission|fees?|extra|hidden)\b/i],
  ['price', /\b(price|negotiab\w*|last price|discount|reduce|cheaper|how much|cost|amount|final|budget|installments?)\b/i],
  ['inspect', /\b(inspect\w*|view(ing)?|visit|see (it|the|this)|come (and|to) see|tour|appointment|when can i)\b/i],
  ['location', /\b(where|location|address|street|landmark|close to|near|far|direction)\b/i],
  ['available', /\b(available|still (there|on)|taken|vacant|occupied|sold|let out)\b/i],
  ['thanks', /^\W*(thanks?|thank you|ok(ay)?|alright|noted|great|cool)\b/i],
  ['greeting', /^\W*(hi+|hello|hey|good (morning|afternoon|evening|day)|how far|howdy)\b/i],
]

export function topicOf(text: string): Topic {
  return RULES.find(([, re]) => re.test(text))?.[0] ?? 'other'
}

function feeLine(l: Listing) {
  const parts = [
    l.agentFee ? `an agency fee of ${l.agentFee}%` : '',
    l.cautionFee ? `a caution fee of ${naira(l.cautionFee)}` : '',
    l.serviceCharge ? `a service charge of ${naira(l.serviceCharge)}` : '',
  ].filter(Boolean)
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0]
  return list ? `Apart from the price, there's ${list}.` : 'No extra fees are listed on this advert.'
}

/** Two phrasings per topic so the same question twice doesn't get a word-for-word repeat. */
function variants(topic: Topic, l: Listing): string[] {
  const when = availabilityText(availabilityFor(l))
  const place = `${l.area}, ${cityName(l.city)}${l.estate ? ` (${l.estate})` : ''}`
  const price = `${naira(l.price)} ${unitLabel(l.priceUnit, l.category)}`
  const sale = l.category.includes('sale')
  switch (topic) {
    case 'greeting':
      return [
        `Hello! Thanks for your interest. It's still available. What would you like to know?`,
        `Hi, good to hear from you. Ask me anything about it, or book an inspection from the advert.`,
      ]
    case 'available':
      return [
        `Yes, it's still available. Inspections are ${when}. Would you like to come and see it?`,
        `It's available as of today. You can book an inspection on the advert and I'll confirm it here.`,
      ]
    case 'inspect':
      return [
        `You can inspect ${when}. Tap "Book inspection" on the advert to pick a time and I'll confirm it here.`,
        `Viewings are ${when}. Book a slot from the advert and I'll confirm it.`,
      ]
    case 'price':
      return l.negotiable
        ? [`The asking price is ${price}. It's slightly negotiable after inspection.`, `${price} is the asking price, but there's room to talk once you've seen it.`]
        : [`The price is ${price} and it's fixed, but we can talk about payment terms.`, `It's ${price}. The owner isn't reducing it, sorry.`]
    case 'fees':
      return [`${feeLine(l)} Please don't pay anything before you inspect.`, `${feeLine(l)} I'll confirm the full breakdown in writing before you pay.`]
    case 'documents':
      if (l.document)
        return [
          `It comes with ${l.document}. You're welcome to verify it at the land registry before paying.`,
          `The title is ${l.document}. I can show you the original at inspection.`,
        ]
      return sale
        ? [`I'll show you the title documents at inspection. Please verify them at the land registry before paying.`, `The papers will be available at inspection for you or your lawyer to check.`]
        : [`You'll sign a tenancy agreement and get a receipt for every payment.`, `It's a standard tenancy agreement, with receipts for every payment. I'll share a copy before you pay.`]
    case 'location':
      return [
        `It's in ${place}. I'll share the exact address when you book an inspection.`,
        `The property is in ${place}. Once your inspection is booked, I'll send directions.`,
      ]
    case 'thanks':
      return [`You're welcome! Let me know if you have any other questions.`, `No problem. I'm here if you need anything else.`]
    default:
      return [
        `Thanks for your message. I'll get back to you on that shortly. Inspections are ${when} if you'd like to see it.`,
        `Noted. Let me check and get back to you. In the meantime you can book an inspection from the advert.`,
      ]
  }
}

/** The owner's reply to `text`, avoiding a word-for-word repeat of `lastReply`. */
export function autoReply(text: string, l: Listing | undefined, lastReply?: string): string {
  if (!l) return 'Thanks for your message. I’ll get back to you shortly.'
  const options = variants(topicOf(text), l)
  return options.find((o) => o !== lastReply) ?? options[0]!
}
