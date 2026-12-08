// Used before persistence, analytics or model access. Secure forms use their own APIs.
export function redactConversationText(value){
 return String(value??"").normalize("NFKC")
  .replace(/[٠-٩]/g,d=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
  .replace(/\b(?:sk-[A-Za-z0-9_-]{12,}|Bearer\s+[A-Za-z0-9._-]{12,})/gi,"[secret]")
  .replace(/((?:otp|cvv|cvc|password|verification code|رمز التحقق|كلمة المرور)\s*(?:is|هو|:|=)?\s*)\S+/gi,"$1[private]")
  .replace(/\b(?:\d[ -]?){12,19}\b/g,"[private number]")
  .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,"[email]")
  .replace(/(?<![\p{L}\p{N}])(?:\+?965[ -]?)?[4569]\d{3}[ -]?\d{4}(?!\d)/gu,"[mobile]");
}

export const containsPrivateInput=value=>redactConversationText(value)!==String(value??"").normalize("NFKC").replace(/[٠-٩]/g,d=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
export function privateInputReply(lang="en"){
 return lang==="ar"?"لحماية خصوصيتك، استخدم نموذج التحقق أو الدفع المخصص. لا تكتب الرقم المدني أو رمز التحقق أو بيانات البطاقة في المحادثة.":"For your privacy, use the dedicated verification or payment form. Please keep Civil IDs, verification codes and card details out of chat.";
}
