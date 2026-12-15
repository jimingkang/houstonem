import { CAPABILITY_CATEGORIES } from './capabilities';

/** Old service pages with no technique of their own go to the closest capability. */
const EXTRA: Record<string, string> = { 'elemental-mapping': 'eds', 'combined-characterization': 'ftir' };

/**
 * The Services catalog was folded into Capabilities: this gives the capability page that
 * replaces /services/<slug>, or the Capabilities overview when there is no close match.
 */
export function capabilityLink(serviceSlug: string | null | undefined): string {
  if (!serviceSlug) return '/capabilities';
  for (const category of CAPABILITY_CATEGORIES) {
    const match = category.items.find(item => item.service === serviceSlug);
    if (match) return '/capabilities/' + match.slug;
  }
  return EXTRA[serviceSlug] ? '/capabilities/' + EXTRA[serviceSlug] : '/capabilities';
}
