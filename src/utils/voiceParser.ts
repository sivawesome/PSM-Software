import type { OutputMode, StandardPaperSize, ThermalWidthMm } from '../types/receipt';

export type VoiceActionIntent = 'none' | 'print' | 'save' | 'reset' | 'new';

export interface VoiceCommandResult {
  transcript: string;
  donorName?: string;
  donorPan?: string;
  amount?: string;
  paymentMode?: string;
  receiptNo?: string;
  outputMode?: OutputMode;
  thermalWidthMm?: ThermalWidthMm;
  standardSize?: StandardPaperSize;
  copies?: number;
  action: VoiceActionIntent;
  matchedFields: string[];
  summary: string;
}

const NUMBER_WORDS: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

const MULTIPLIERS: Record<string, number> = {
  hundred: 100,
  thousand: 1000,
  lakh: 100000,
  lakhs: 100000,
};

const PAYMENT_KEYWORDS: Array<{ pattern: RegExp; canonical: string }> = [
  { pattern: /\bicici\b/i, canonical: 'ICICI' },
  { pattern: /\bsbi\b/i, canonical: 'SBI' },
  { pattern: /\bhdfc\b/i, canonical: 'HDFC' },
  { pattern: /\baxis\b/i, canonical: 'AXIS' },
  { pattern: /\b(?:gpay|google\s*pay)\b/i, canonical: 'GPay' },
  { pattern: /\b(?:phonepe|phone\s*pay)\b/i, canonical: 'PhonePe' },
  { pattern: /\bpaytm\b/i, canonical: 'Paytm' },
  { pattern: /\bupi\b/i, canonical: 'UPI' },
  { pattern: /\bneft\b/i, canonical: 'NEFT' },
  { pattern: /\brtgs\b/i, canonical: 'RTGS' },
  { pattern: /\bimps\b/i, canonical: 'IMPS' },
  { pattern: /\b(?:cheque|check)\b/i, canonical: 'Cheque' },
  { pattern: /\bcard\b/i, canonical: 'Card' },
  { pattern: /\bcash\b/i, canonical: 'Cash' },
];

/**
 * Converts spoken English number words (e.g., "two thousand five hundred") into a number.
 */
export function wordsToNumber(phrase: string): number | null {
  const tokens = phrase
    .toLowerCase()
    .replace(/[-,]/g, ' ')
    .split(/\s+/)
    .filter((t) => t && t !== 'and');

  if (tokens.length === 0) return null;

  let total = 0;
  let current = 0;
  let foundAny = false;

  for (const token of tokens) {
    if (token in NUMBER_WORDS) {
      current += NUMBER_WORDS[token];
      foundAny = true;
    } else if (token in MULTIPLIERS) {
      const mult = MULTIPLIERS[token];
      if (current === 0) current = 1;
      if (mult === 100) {
        current *= mult;
      } else {
        total += current * mult;
        current = 0;
      }
      foundAny = true;
    } else if (/^\d+(\.\d+)?$/.test(token)) {
      current += Number.parseFloat(token);
      foundAny = true;
    } else if (foundAny) {
      break;
    }
  }

  if (!foundAny) return null;
  const result = total + current;
  return result > 0 ? result : null;
}

/**
 * Parses natural hands-free voice commands into structured receipt edits,
 * paper/printer format switches, and print actions.
 */
export function parseVoiceCommand(rawTranscript: string): VoiceCommandResult {
  const transcript = rawTranscript.trim();
  const normalized = transcript.replace(/\s+/g, ' ');
  const result: VoiceCommandResult = {
    transcript,
    action: 'none',
    matchedFields: [],
    summary: '',
  };

  if (!normalized) {
    result.summary = 'No speech detected.';
    return result;
  }

  // 1. Donor Name
  const nameMatch = normalized.match(
    /(?:donor(?:\s+name)?|received\s+(?:thanks\s+)?from|name|from)\s+(?:is\s+)?([a-zA-Z][a-zA-Z.\s]{1,40}?)(?=\s*(?:,|amount|rupees|rs\b|pan\b|by\b|via\b|payment|mode|receipt|copies|switch|thermal|standard|print\b|save\b|$))/i,
  );
  if (nameMatch && nameMatch[1]) {
    const cleanName = nameMatch[1].trim().replace(/[.,]+$/, '').toUpperCase();
    if (cleanName) {
      result.donorName = cleanName;
      result.matchedFields.push(`Donor: ${cleanName}`);
    }
  }

  // 2. PAN Number (alphanumeric, e.g. "PAN AMTP12345" or "PAN A B C D E 1 2 3 4 F")
  const panMatch = normalized.match(
    /\bpan(?:\s+number|\s+no)?\s*(?:is\s*)?([a-zA-Z0-9][a-zA-Z0-9\s-]{4,16}?)(?=\s*(?:,|amount|rupees|rs\b|by\b|via\b|payment|mode|donor|name|switch|thermal|standard|print\b|save\b|$))/i,
  );
  if (panMatch && panMatch[1]) {
    const cleanedPan = panMatch[1].replace(/[\s-]+/g, '').toUpperCase();
    if (cleanedPan.length >= 5 && cleanedPan.length <= 12) {
      result.donorPan = cleanedPan;
      result.matchedFields.push(`PAN: ${cleanedPan}`);
    }
  }

  // 3. Amount (numeric or spoken words)
  const numericAmountMatch =
    normalized.match(/(?:amount|rupees|rs\.?|donation)\s*(?:of\s+|is\s+)?₹?\s*([\d,]+(?:\.\d{1,2})?)/i) ||
    normalized.match(/₹\s*([\d,]+(?:\.\d{1,2})?)/i) ||
    normalized.match(/\b([\d,]+(?:\.\d{1,2})?)\s*(?:rupees|rs\b|inr\b)/i);

  if (numericAmountMatch && numericAmountMatch[1]) {
    const numericStr = numericAmountMatch[1].replace(/,/g, '');
    if (Number.parseFloat(numericStr) > 0) {
      result.amount = numericStr;
      result.matchedFields.push(`Amount: Rs. ${numericStr}`);
    }
  } else {
    const wordAmountMatch = normalized.match(
      /(?:amount|donation|rs\.?)\s*(?:of\s+|is\s+)?([a-z\s-]+?)(?=\s*(?:rupees|rs\b|pan\b|by\b|via\b|payment|mode|cash|upi|icici|sbi|hdfc|gpay|switch|thermal|standard|print\b|save\b|,|$))/i,
    );
    if (wordAmountMatch && wordAmountMatch[1]) {
      const converted = wordsToNumber(wordAmountMatch[1]);
      if (converted && converted > 0) {
        result.amount = String(converted);
        result.matchedFields.push(`Amount: Rs. ${converted}`);
      }
    }
  }

  // 4. Payment Mode
  let matchedPayment: string | undefined;
  for (const item of PAYMENT_KEYWORDS) {
    if (item.pattern.test(normalized)) {
      matchedPayment = item.canonical;
      break;
    }
  }
  if (!matchedPayment) {
    const byMatch = normalized.match(
      /\b(?:by|via|paid\s+by|payment\s+(?:mode|by))\s+([a-zA-Z0-9\s]{2,20}?)(?=\s*(?:,|pan\b|amount|receipt|copies|switch|thermal|standard|print\b|save\b|$))/i,
    );
    if (byMatch && byMatch[1]) {
      matchedPayment = byMatch[1].trim().replace(/[.,]+$/, '');
    }
  }
  if (matchedPayment) {
    result.paymentMode = matchedPayment;
    result.matchedFields.push(`Payment: ${matchedPayment}`);
  }

  // 5. Receipt Number
  const rcptNoMatch = normalized.match(/\breceipt\s+(?:number|no\.?)\s*(?:is\s+)?(\d+)/i);
  if (rcptNoMatch && rcptNoMatch[1]) {
    result.receiptNo = rcptNoMatch[1];
    result.matchedFields.push(`Receipt #${rcptNoMatch[1]}`);
  }

  // 6. Copies
  const copiesMatch =
    normalized.match(/\b(\d+)\s*copies\b/i) || normalized.match(/\bcopies\s*(?:to\s+)?(\d+)\b/i);
  if (copiesMatch && copiesMatch[1]) {
    const c = Number.parseInt(copiesMatch[1], 10);
    if (c >= 1 && c <= 10) {
      result.copies = c;
      result.matchedFields.push(`Copies: ${c}`);
    }
  }

  // 7. Output Mode & Paper Sizes
  if (/\b(?:58\s*mm|58mm)\b/i.test(normalized)) {
    result.outputMode = 'thermal';
    result.thermalWidthMm = 58;
    result.matchedFields.push('Mode: 58mm Thermal');
  } else if (/\b(?:80\s*mm|80mm)\b/i.test(normalized)) {
    result.outputMode = 'thermal';
    result.thermalWidthMm = 80;
    result.matchedFields.push('Mode: 80mm Thermal');
  } else if (/\b(?:110\s*mm|110mm)\b/i.test(normalized)) {
    result.outputMode = 'thermal';
    result.thermalWidthMm = 110;
    result.matchedFields.push('Mode: 110mm Thermal');
  } else if (/\bthermal\b/i.test(normalized)) {
    result.outputMode = 'thermal';
    result.matchedFields.push('Mode: Thermal Roll');
  } else if (/\bhalf[\s-]*a4\b/i.test(normalized)) {
    result.outputMode = 'standard';
    result.standardSize = 'Half-A4';
    result.matchedFields.push('Mode: Half-A4 Printout');
  } else if (/\ba5\b/i.test(normalized)) {
    result.outputMode = 'standard';
    result.standardSize = 'A5';
    result.matchedFields.push('Mode: A5 Printout');
  } else if (/\ba4\b/i.test(normalized)) {
    result.outputMode = 'standard';
    result.standardSize = 'A4';
    result.matchedFields.push('Mode: A4 Printout');
  } else if (/\b(?:standard|printout|paper\s+mode)\b/i.test(normalized)) {
    result.outputMode = 'standard';
    result.matchedFields.push('Mode: Standard Printout');
  }

  // 8. Action Intent
  if (/\b(?:print\s+receipt|print\s+now|print\s+label|start\s+print|print)\b/i.test(normalized) && !/\bprintout\b/i.test(normalized.replace(/\bprint\s+(?:receipt|now|label)\b/i, ''))) {
    result.action = 'print';
    result.matchedFields.push('Action: Print');
  } else if (/\b(?:reset\s+form|clear\s+form|clear\s+all)\b/i.test(normalized)) {
    result.action = 'reset';
    result.matchedFields.push('Action: Reset');
  } else if (/\b(?:new\s+receipt|next\s+receipt)\b/i.test(normalized)) {
    result.action = 'new';
    result.matchedFields.push('Action: New Receipt');
  } else if (/\b(?:save\s+receipt|log\s+receipt|save)\b/i.test(normalized)) {
    result.action = 'save';
    result.matchedFields.push('Action: Save');
  }

  if (result.matchedFields.length === 0) {
    result.summary = `Could not recognize fields in "${transcript}". Try: "Donor Rajesh, amount 2500, by ICICI, print".`;
  } else {
    result.summary = `Applied: ${result.matchedFields.join(' · ')}`;
  }

  return result;
}
