import type {
  SendResult,
  SendSessionReplyInput,
  SendTemplateInput,
  WhatsAppProvider,
} from "@/lib/whatsapp/types";

const FAST2SMS_TEMPLATE_ENDPOINT = "https://www.fast2sms.com/dev/whatsapp";
const FAST2SMS_SESSION_ENDPOINT =
  "https://www.fast2sms.com/dev/whatsapp-session";

interface Fast2SmsApiResponse {
  return?: boolean;
  request_id?: string;
  status_code?: number;
  message?: string | string[];
}

function extractMessage(msg: string | string[] | undefined): string {
  if (!msg) return "Unknown Fast2SMS error";
  return Array.isArray(msg) ? msg.join("; ") : msg;
}

export class Fast2SmsWhatsAppProvider implements WhatsAppProvider {
  public readonly name = "fast2sms";

  private getApiKey(): string | null {
    return process.env.FAST2SMS_API_KEY?.trim() || null;
  }

  /**
   * Sends a pre-approved Utility template via Fast2SMS WhatsApp Business API.
   * CRITICAL: Authorization header uses the raw FAST2SMS_API_KEY — NEVER "Bearer ".
   */
  async sendTemplate(input: SendTemplateInput): Promise<SendResult> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      return {
        ok: false,
        requestId: null,
        statusCode: 500,
        errorMessage: "FAST2SMS_API_KEY is not configured",
      };
    }

    const cleanPhone = input.toPhone10.replace(/\D/g, "").slice(-10);
    const params = new URLSearchParams({
      message_id: input.templateId,
      phone_number_id: input.phoneNumberId,
      numbers: cleanPhone,
      variables_values: input.variables
        .map((v) => v.replace(/\|/g, " ").trim())
        .join("|"),
    });

    const url = `${FAST2SMS_TEMPLATE_ENDPOINT}?${params.toString()}`;

    try {
      const res = await fetch(url, {
        method: "GET",
        headers: {
          Authorization: apiKey, // Raw key directly — NEVER prefix with "Bearer "
          Accept: "application/json",
        },
        cache: "no-store",
      });

      const data = (await res.json().catch(() => ({}))) as Fast2SmsApiResponse;
      const ok = res.ok && data.return === true;

      return {
        ok,
        requestId: data.request_id ?? null,
        statusCode: data.status_code ?? res.status,
        errorMessage: ok ? undefined : extractMessage(data.message),
        raw: data,
      };
    } catch (err) {
      return {
        ok: false,
        requestId: null,
        statusCode: 0,
        errorMessage:
          err instanceof Error ? err.message : "Network error calling Fast2SMS",
      };
    }
  }

  /**
   * Sends a free-form session reply inside an active 24-hour customer service window.
   */
  async sendSessionReply(input: SendSessionReplyInput): Promise<SendResult> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      return {
        ok: false,
        requestId: null,
        statusCode: 500,
        errorMessage: "FAST2SMS_API_KEY is not configured",
      };
    }

    const cleanPhone = input.toPhone10.replace(/\D/g, "").slice(-10);
    const params = new URLSearchParams({
      phone_number_id: input.phoneNumberId,
      to: `91${cleanPhone}`,
    });
    const url = `${FAST2SMS_SESSION_ENDPOINT}?${params.toString()}`;

    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: apiKey, // Raw key directly — NEVER prefix with "Bearer "
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          type: "text",
          text: input.text,
        }),
        cache: "no-store",
      });

      const data = (await res.json().catch(() => ({}))) as Fast2SmsApiResponse;
      const ok = res.ok && data.return === true;

      return {
        ok,
        requestId: data.request_id ?? null,
        statusCode: data.status_code ?? res.status,
        errorMessage: ok ? undefined : extractMessage(data.message),
        raw: data,
      };
    } catch (err) {
      return {
        ok: false,
        requestId: null,
        statusCode: 0,
        errorMessage:
          err instanceof Error
            ? err.message
            : "Network error sending Fast2SMS session reply",
      };
    }
  }
}

export const fast2smsProvider = new Fast2SmsWhatsAppProvider();
