import Groq from 'groq-sdk';
import { config as configDotenv } from 'dotenv';

// Load environment variables from .env file
configDotenv();

// Lazy-load the Groq client - don't initialize until first use
let groqInstance: Groq | null = null;

function getGroqClient(): Groq {
  if (!groqInstance) {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      throw new Error('GROQ_API_KEY environment variable is required');
    }
    groqInstance = new Groq({ apiKey });
  }
  return groqInstance;
}

export async function summarizePolicy(text: string): Promise<string> {
  const groq = getGroqClient();
  const messages = [
    { 
      role: 'system' as const, 
      content: 'You are a helpful assistant for HR policy analysis. Provide concise summaries focusing on purpose, scope, obligations, and effective dates.' 
    },
    { 
      role: 'user' as const, 
      content: `Summarize the HR policy (purpose, scope, obligations, effective date if present).
       Text:\n${text}` 
    }
  ];
  
  const completion = await groq.chat.completions.create({
    model: 'llama-3.3-70b-versatile',
    messages,
    temperature: 0.2,
    max_tokens: 300
  });
  
  return completion.choices[0].message?.content?.trim() ?? '';
}

export async function policyKey(text: string): Promise<string> {
  const groq = getGroqClient();
  const messages = [
    { 
      role: 'system' as const, 
      content: 'Return a short canonical key capturing policy identity (title, department, effective date, key obligations). Keep under 60 tokens. This will be used for duplicate detection, so be consistent.' 
    },
    { 
      role: 'user' as const, 
      content: `Text:\n${text}` 
    }
  ];
  
  const completion = await groq.chat.completions.create({
    model: 'llama-3.3-70b-versatile',
    messages,
    temperature: 0.0,
    max_tokens: 120
  });
  
  return completion.choices[0].message?.content?.trim() ?? '';
}