import { BedrockRuntimeClient, InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime';
import type { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';

const bedrock = new BedrockRuntimeClient({
  region: process.env.AWS_REGION || 'ap-southeast-2',
});

const MODEL_ID =
  process.env.BEDROCK_MODEL_ID || 'anthropic.claude-3-haiku-20240307-v1:0';

/**
 * Invokes Amazon Bedrock to provide preliminary pet symptom guidance.
 */
export async function handler(
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> {
  try {
    const body = event.body ? JSON.parse(event.body) : {};
    const { species = 'pet', symptoms = '' } = body as {
      species?: string;
      symptoms?: string;
    };

    if (!symptoms.trim()) {
      return {
        statusCode: 400,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
        },
        body: JSON.stringify({ error: 'symptoms is required' }),
      };
    }

    const command = new InvokeModelCommand({
      modelId: MODEL_ID,
      contentType: 'application/json',
      accept: 'application/json',
      body: JSON.stringify({
        anthropic_version: 'bedrock-2023-05-31',
        max_tokens: 512,
        messages: [
          {
            role: 'user',
            content: `You are a helpful veterinary triage assistant for Pawfect. A pet parent reports the following symptoms for their ${species}: "${symptoms}". Provide concise, safe guidance and always remind them to consult a licensed veterinarian.`,
          },
        ],
      }),
    });

    const response = await bedrock.send(command);
    const decoded = JSON.parse(new TextDecoder().decode(response.body));

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
      body: JSON.stringify({
        guidance: decoded?.content?.[0]?.text ?? '',
      }),
    };
  } catch (err) {
    console.error('Bedrock invocation failed:', err);
    return {
      statusCode: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
      body: JSON.stringify({ error: 'Failed to process symptom check' }),
    };
  }
}
