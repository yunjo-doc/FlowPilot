export function buildPrompt(context = {}) {
  const title = context.title ?? '';
  const heading = context.heading ?? '';
  const snippet = context.snippet ?? '';

  return [
    'You are FlowPilot.',
    'The current page is a Google Labs FX workflow.',
    title ? `Page title: ${title}` : '',
    heading ? `Heading: ${heading}` : '',
    snippet ? `Context: ${snippet}` : '',
    'Prepare the page context for downstream automation.',
  ]
    .filter(Boolean)
    .join('\n');
}
