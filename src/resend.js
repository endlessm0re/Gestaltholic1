const TEST_FROM = 'hello@gestaltholic.test';
const TEST_RECIPIENT = 'gestaltholic@example.test';
const TEST_API_KEY = 'fake-resend-key';
const RESEND_URL = 'https://api.resend.com/emails';
const emailAddress = value => typeof value === 'string' && value.length <= 254 &&
  /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value) && !/@(?:example\.test|invalid\.example|test)$/i.test(value);

export class EmailDeliveryError extends Error {
  constructor(code, retryable) {
    super(code);
    this.name = 'EmailDeliveryError';
    this.code = code;
    this.retryable = retryable;
  }
}

export function emailMode(env) {
  const mode = env.AUTH_EMAIL_MODE;
  return mode === undefined || mode === 'local-preview'
    ? 'local-preview'
    : mode === 'resend-test' ? 'resend-test' : 'unavailable';
}

export function resendReady(env) {
  return env.ENVIRONMENT === 'local' &&
    emailMode(env) === 'resend-test' &&
    env.RESEND_FROM === TEST_FROM &&
    env.RESEND_TEST_RECIPIENT === TEST_RECIPIENT &&
    env.RESEND_API_KEY === TEST_API_KEY;
}

function validMessage(message) {
  return message &&
    message.from === TEST_FROM &&
    typeof message.subject === 'string' &&
    typeof message.text === 'string' &&
    Array.isArray(message.to) &&
    message.to.length > 0 &&
    message.to.every(recipient =>
      recipient === TEST_RECIPIENT || /^[^@\s]+@example\.test$/.test(recipient)
    );
}

export function productionEmailReady(env) {
  return env.ENVIRONMENT === 'production' &&
    env.PUBLIC_LEGAL_APPROVED === 'true' &&
    env.PRODUCTION_AUTH_ENABLED === 'true' &&
    env.PRODUCTION_EMAIL_ENABLED === 'true' &&
    typeof env.RESEND_API_KEY === 'string' && env.RESEND_API_KEY.trim().length >= 16 &&
    env.RESEND_API_KEY !== TEST_API_KEY &&
    emailAddress(env.RESEND_FROM) && !env.RESEND_FROM.toLowerCase().endsWith('.test');
}

function validProductionMessage(message, env) {
  return message &&
    message.from === env.RESEND_FROM &&
    typeof message.subject === 'string' && message.subject.length > 0 && message.subject.length <= 180 &&
    typeof message.text === 'string' && message.text.length > 0 && message.text.length <= 2000 &&
    Array.isArray(message.to) && message.to.length === 1 &&
    message.to.every(emailAddress);
}

export function createResendAdapter(env, mockFetch) {
  return Object.freeze({
    async send(message, { idempotencyKey } = {}) {
      if (env.ENVIRONMENT === 'production') {
        if (!productionEmailReady(env) || !validProductionMessage(message, env) ||
            (idempotencyKey !== undefined && (typeof idempotencyKey !== 'string' || idempotencyKey.length > 200))) {
          throw new EmailDeliveryError('email_not_configured', false);
        }
        let response;
        try {
          response = await (mockFetch || globalThis.fetch)(RESEND_URL, {
            method: 'POST',
            headers: {
              authorization: `Bearer ${env.RESEND_API_KEY.trim()}`,
              'content-type': 'application/json',
              ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {})
            },
            body: JSON.stringify({
              from: message.from,
              to: message.to,
              subject: message.subject,
              text: message.text
            }),
            redirect: 'manual',
            signal: AbortSignal.timeout(8000)
          });
        } catch (error) {
          if (mockFetch) throw error;
          throw new EmailDeliveryError('provider_unreachable', true);
        }
        if (!response.ok) {
          if ([400,403,422].includes(response.status)) {
            let providerCode='';
            try {
              const details=await response.json();
              providerCode=[details?.name,details?.code,details?.message]
                .filter(value=>typeof value==='string').join(' ').slice(0,240).toLowerCase();
            } catch {}
            if (/suppress|bounc|complain/.test(providerCode)) {
              throw new EmailDeliveryError('recipient_suppressed', false);
            }
          }
          throw new EmailDeliveryError(
            response.status === 429 || response.status >= 500 ? 'provider_temporary_failure' : 'provider_rejected',
            response.status === 429 || response.status >= 500
          );
        }
        let result;
        try { result = await response.json(); } catch { result = null; }
        if (typeof result?.id !== 'string' || !result.id) {
          throw new EmailDeliveryError('provider_response_invalid', true);
        }
        return { id: result.id, status: 'sent' };
      }

      if (env.ENVIRONMENT !== 'local' || !validMessage(message)) {
        throw Error('Simulated email not permitted');
      }

      if (mockFetch) {
        if (!resendReady(env) || message.to.some(to => to !== TEST_RECIPIENT)) {
          throw Error('Resend mock not permitted');
        }
        const response = await mockFetch(RESEND_URL, {
          method: 'POST',
          headers: {
            authorization: `Bearer ${env.RESEND_API_KEY.trim()}`,
            'content-type': 'application/json'
          },
          body: JSON.stringify(message),
          redirect: 'manual'
        });
        if (!response.ok) throw Error('Resend mock failed');
        const result = await response.json();
        if (typeof result.id !== 'string' || !result.id) {
          throw Error('Resend mock response invalid');
        }
        return { id: result.id, status: 'simulated' };
      }

      return { id: `simulated-${crypto.randomUUID()}`, status: 'simulated' };
    }
  });
}

export async function sendTestCode(env, recipient, code, mockFetch) {
  if (!resendReady(env) || recipient !== TEST_RECIPIENT ||
      recipient !== env.RESEND_TEST_RECIPIENT || !/^\d{6}$/.test(code)) {
    throw Error('Resend test not permitted');
  }

  const adapter = createResendAdapter(env, mockFetch);
  return adapter.send({
    from: env.RESEND_FROM,
    to: [recipient],
    subject: 'Gestaltholic test sign-in code',
    text: `Your local test code is ${code}. It expires in 10 minutes. Do not share it. If you did not request it, ignore this email.`
  });
}

export async function sendProductionCode(env, recipient, code, idempotencyKey, language='en', mockFetch) {
  if (!productionEmailReady(env) || !emailAddress(recipient) || !/^\d{6}$/.test(code)) {
    throw new EmailDeliveryError('email_not_configured', false);
  }
  const copy={
    ka:{subject:'Gestaltholic — შესვლის კოდი',text:`თქვენი შესვლის კოდია ${code}. კოდი მოქმედებს 10 წუთის განმავლობაში. არავის გაუზიაროთ. თუ კოდი თქვენ არ მოგითხოვიათ, უგულებელყავით ეს წერილი.`},
    en:{subject:'Gestaltholic sign-in code',text:`Your sign-in code is ${code}. It expires in 10 minutes. Do not share it. If you did not request it, ignore this email.`},
    ru:{subject:'Gestaltholic — код для входа',text:`Ваш код для входа: ${code}. Срок действия — 10 минут. Не сообщайте его другим. Если вы не запрашивали код, проигнорируйте это письмо.`}
  }[language]||{
    subject:'Gestaltholic sign-in code',
    text:`Your sign-in code is ${code}. It expires in 10 minutes. Do not share it. If you did not request it, ignore this email.`
  };
  const adapter = createResendAdapter(env, mockFetch);
  return adapter.send({
    from: env.RESEND_FROM,
    to: [recipient],
    subject: copy.subject,
    text: copy.text
  }, { idempotencyKey });
}
