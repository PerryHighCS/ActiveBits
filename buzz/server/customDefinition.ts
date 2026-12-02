/**
 * `<custom>` definition documents for Agilix Buzz Type C questions.
 *
 * Buzz XML-parses the response and uses the text content of `<body>` as the question's
 * HTML, so the body must be one CDATA section (docs/PROTOCOL.md §0.3).
 */

export const BUZZ_DISPLAY_MODES = 'Active,Review,Print,ShowBody'

/** Wrap body HTML in a `<custom>` definition. The body must not contain the CDATA terminator. */
export function buildCustomDefinition(bodyHtml: string): Buffer {
  if (bodyHtml.includes(']]>')) throw new Error('Custom question body must not contain "]]>"')
  return Buffer.from(
    '<?xml version="1.0" encoding="utf-8"?>\n'
      + '<custom>\n'
      + `<display>${BUZZ_DISPLAY_MODES}</display>\n`
      + `<body><![CDATA[\n${bodyHtml}\n]]></body>\n`
      + '</custom>\n',
    'utf8',
  )
}
