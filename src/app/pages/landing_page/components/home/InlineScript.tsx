export const ENHANCE_TYPE = 'application/x-enhance';

/**
 * Ships a section's enhancement script in the HTML without running it during page load.
 * Running it before React hydrates would change the DOM React is about to hydrate (hydration error #418),
 * so <RunEnhancements /> executes these after hydration. The review preview's router runs them directly.
 */
export default function InlineScript({ code }: { code: string }) {
  return <script type={ENHANCE_TYPE} dangerouslySetInnerHTML={{ __html: code }} />;
}

