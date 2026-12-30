import { Content, FunctionDeclaration, GoogleGenAI, Schema, Type } from '@google/genai';
import { config } from '@/config';
import {
  LlmClient,
  LlmGenerateParams,
  LlmGenerateResult,
  LlmToolParameterSchema,
} from '@/services/ai/llm-client';

function mapType(t: LlmToolParameterSchema['type']): Type {
  switch (t) {
    case 'OBJECT':
      return Type.OBJECT;
    case 'ARRAY':
      return Type.ARRAY;
    case 'INTEGER':
      return Type.INTEGER;
    case 'NUMBER':
      return Type.NUMBER;
    case 'BOOLEAN':
      return Type.BOOLEAN;
    case 'STRING':
    default:
      return Type.STRING;
  }
}

function mapSchema(schema: LlmToolParameterSchema): Schema {
  return {
    type: mapType(schema.type),
    ...(schema.description && { description: schema.description }),
    ...(schema.enum && { enum: schema.enum }),
    ...(schema.items && { items: mapSchema(schema.items) }),
    ...(schema.properties && {
      properties: Object.fromEntries(
        Object.entries(schema.properties).map(([k, v]) => [k, mapSchema(v)])
      ),
    }),
    ...(schema.required && { required: schema.required }),
  };
}

function toGeminiContents(turns: LlmGenerateParams['turns']): Content[] {
  return turns.map((turn): Content => {
    if ('text' in turn) {
      return {
        role: turn.role,
        parts: [{ text: turn.text }],
      };
    }

    if ('toolCalls' in turn) {
      return {
        role: 'model',
        parts: turn.toolCalls.map((call) => ({
          functionCall: {
            name: call.name,
            args: call.args,
          },
        })),
      };
    }

    return {
      role: 'user',
      parts: turn.responses.map((res) => ({
        functionResponse: {
          name: res.name,
          response:
            typeof res.result === 'object' && res.result !== null
              ? (res.result as Record<string, unknown>)
              : { value: res.result },
        },
      })),
    };
  });
}

export class GeminiLlmClient implements LlmClient {
  private client: GoogleGenAI | null = null;

  isConfigured(): boolean {
    return Boolean(config.external.geminiApiKey);
  }

  private getClient(): GoogleGenAI {
    if (!this.client) {
      this.client = new GoogleGenAI({
        apiKey: config.external.geminiApiKey,
      });
    }
    return this.client;
  }

  async generateTurn(params: LlmGenerateParams): Promise<LlmGenerateResult> {
    const ai = this.getClient();

    const functionDeclarations: FunctionDeclaration[] = params.tools.map((t) => ({
      name: t.name,
      description: t.description,
      parameters: mapSchema(t.parameters),
    }));

    const response = await ai.models.generateContent({
      model: config.external.geminiModel,
      contents: toGeminiContents(params.turns),
      config: {
        systemInstruction: params.systemInstruction,
        temperature: 0.3,
        tools: [{ functionDeclarations }],
      },
    });

    const functionCalls = response.functionCalls;
    if (functionCalls && functionCalls.length > 0) {
      return {
        toolCalls: functionCalls.map((fc) => ({
          name: fc.name ?? '',
          args: (fc.args as Record<string, unknown>) ?? {},
        })),
      };
    }

    return {
      text: response.text ?? '',
    };
  }
}

export const geminiLlmClient = new GeminiLlmClient();
