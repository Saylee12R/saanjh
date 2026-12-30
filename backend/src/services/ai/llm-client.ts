export interface LlmToolParameterSchema {
  type: 'OBJECT' | 'STRING' | 'NUMBER' | 'INTEGER' | 'BOOLEAN' | 'ARRAY';
  description?: string;
  enum?: string[];
  items?: LlmToolParameterSchema;
  properties?: Record<string, LlmToolParameterSchema>;
  required?: string[];
}

export interface LlmToolDeclaration {
  name: string;
  description: string;
  parameters: LlmToolParameterSchema;
}

export interface LlmToolCall {
  name: string;
  args: Record<string, unknown>;
}

export interface LlmToolResponse {
  name: string;
  result: unknown;
}

export type LlmChatTurn =
  | {
      role: 'user' | 'model';
      text: string;
    }
  | {
      role: 'model';
      toolCalls: LlmToolCall[];
    }
  | {
      role: 'tool';
      responses: LlmToolResponse[];
    };

export interface LlmGenerateParams {
  systemInstruction: string;
  turns: LlmChatTurn[];
  tools: LlmToolDeclaration[];
}

export interface LlmGenerateResult {
  text?: string;
  toolCalls?: LlmToolCall[];
}

export interface LlmClient {
  isConfigured(): boolean;
  generateTurn(params: LlmGenerateParams): Promise<LlmGenerateResult>;
}
