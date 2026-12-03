/**
 * The handoff: a link that opens the owner's Claude with the request already written. ADR 0001
 * keeps Claude out of the app, so this is a link and nothing more. The web link carries the
 * text in `q`; the desktop app documents the same parameter, so the text is also copied to the
 * clipboard as a backstop for a client that ignores it.
 */
import { type PromptName, promptText } from '@core/index'

export const CLAUDE_NEW = 'https://claude.ai/new'

export function claudeLink(name: PromptName, args?: Record<string, string | undefined>): string {
  return `${CLAUDE_NEW}?q=${encodeURIComponent(promptText(name, args))}`
}
