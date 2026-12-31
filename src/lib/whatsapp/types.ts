export interface SendTemplateInput {
  phoneNumberId: string;
  templateId: string;
  toPhone10: string;
  variables: string[];
}

export interface SendSessionReplyInput {
  phoneNumberId: string;
  toPhone10: string;
  text: string;
}

export interface SendResult {
  ok: boolean;
  requestId: string | null;
  statusCode: number;
  errorMessage?: string;
  raw?: unknown;
}

export interface WhatsAppProvider {
  readonly name: string;
  sendTemplate(input: SendTemplateInput): Promise<SendResult>;
  sendSessionReply(input: SendSessionReplyInput): Promise<SendResult>;
}
