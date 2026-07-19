/** Split tutor replies into spoken text + optional easy mind map block. */

export type MessageParts = {
  spoken: string;
  mindmap: string | null;
};

const MINDMAP_RE = /MINDMAP:\s*\n?([\s\S]*)$/i;

export function splitLearningMessage(content: string): MessageParts {
  const text = content || '';
  const match = text.match(MINDMAP_RE);
  if (!match) {
    return { spoken: text.trim(), mindmap: null };
  }
  const idx = text.search(/MINDMAP:\s*\n?/i);
  const spoken = text.slice(0, idx).trim();
  const mindmap = (match[1] || '').trim();
  return {
    spoken: spoken || 'Here is a simple mind map for you.',
    mindmap: mindmap || null,
  };
}

/** Text safe to send to browser speech synthesis (no ASCII trees). */
export function spokenForTts(content: string): string {
  return splitLearningMessage(content).spoken;
}
