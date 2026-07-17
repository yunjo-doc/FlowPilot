import { buildPrompt } from './prompt.js';

export function generateWorkflowPlan(context = {}) {
  return {
    id: crypto.randomUUID(),
    prompt: buildPrompt(context),
    context,
    status: 'prepared',
    createdAt: new Date().toISOString(),
  };
}
