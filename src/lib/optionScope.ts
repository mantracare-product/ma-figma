/**
 * optionScope.ts
 * Option-level admin scope for List fields.
 *
 * A single list can be reused across industries/countries: each option may carry
 * its own ScopingRule[] (industry category + industries + countries) which must be a
 * subset of the field's admin scope. An option with no rules inherits the field scope.
 */
import { useMemo } from "react";
import { useOrganization } from "../app/context/OrganizationContext";
import type { FieldOption, ScopingRule } from "../app/context/FieldRegistryContext";
import { INITIAL_CATEGORIES, STANDARD_LOCATIONS, getIndustriesForCategory } from "../data/industryReferenceData";

const ALL_RE = /^(all|all\s+categor(y|ies)|all\s+industr(y|ies)|all\s+locations|all\s+countries)$/i;
const norm = (s?: string) => (s || "").trim().toLowerCase();
const isAll = (s?: string) => !s || ALL_RE.test(s.trim());

/** Minimal ISO 3166-1 alpha-2 lookup for the countries we surface most. Unknown -> undefined. */
const ISO: Record<string, string> = {
  "united states": "US", "united kingdom": "GB", canada: "CA", australia: "AU", india: "IN",
  germany: "DE", france: "FR", "united arab emirates": "AE", singapore: "SG", ireland: "IE",
  netherlands: "NL", spain: "ES", italy: "IT", switzerland: "CH", sweden: "SE", "new zealand": "NZ",
  brazil: "BR", mexico: "MX", japan: "JP", "south korea": "KR", "south africa": "ZA", "saudi arabia": "SA",
  china: "CN", russia: "RU", turkey: "TR", egypt: "EG", nigeria: "NG", kenya: "KE", pakistan: "PK",
  bangladesh: "BD", "sri lanka": "LK", nepal: "NP", malaysia: "MY", indonesia: "ID", thailand: "TH",
  vietnam: "VN", philippines: "PH", qatar: "QA", kuwait: "KW", oman: "OM", bahrain: "BH", israel: "IL",
  argentina: "AR", chile: "CL", colombia: "CO", peru: "PE", poland: "PL", portugal: "PT", norway: "NO",
  denmark: "DK", finland: "FI", belgium: "BE", austria: "AT", greece: "GR",
};
export function countryIso(name: string): string | undefined {
  return ISO[norm(name)];
}

function ruleCategoryActive(r: ScopingRule) {
  return !isAll(r.industryCategory);
}

export interface ScopeAllowance {
  /** null = unrestricted (field is global) */
  categories: string[] | null;
  industriesFor: (category: string) => string[];
  locationsFor: (category: string) => string[];
}

/** What an option-level rule may choose from, given the field's admin scope (parent rules). */
export function getScopeAllowance(parentRules: ScopingRule[] = []): ScopeAllowance {
  const active = parentRules.filter(
    (r) => ruleCategoryActive(r) || (r.industries || []).length > 0 || (r.locations || []).length > 0
  );
  if (active.length === 0) {
    return {
      categories: null,
      industriesFor: (c) => getIndustriesForCategory(c).filter((i) => !isAll(i)),
      locationsFor: () => STANDARD_LOCATIONS,
    };
  }
  const cats = Array.from(
    new Set(
      active.flatMap((r) => (ruleCategoryActive(r) ? [r.industryCategory as string] : INITIAL_CATEGORIES.map((c) => c.name)))
    )
  );
  const forCat = (c: string) => active.filter((r) => !ruleCategoryActive(r) || norm(r.industryCategory) === norm(c));
  return {
    categories: cats,
    industriesFor: (c) => {
      const all = getIndustriesForCategory(c).filter((i) => !isAll(i));
      const rules = forCat(c);
      if (rules.some((r) => (r.industries || []).length === 0)) return all;
      const allowed = new Set(rules.flatMap((r) => (r.industries || []).map(norm)));
      return all.filter((i) => allowed.has(norm(i)));
    },
    locationsFor: (c) => {
      const rules = forCat(c);
      if (rules.some((r) => (r.locations || []).length === 0)) return STANDARD_LOCATIONS;
      return Array.from(new Set(rules.flatMap((r) => r.locations || [])));
    },
  };
}

export interface OrgScope {
  category?: string;
  industry?: string;
  locations?: string[];
}

function ruleMatchesOrg(rule: ScopingRule, org: OrgScope): boolean {
  if (ruleCategoryActive(rule) && org.category && norm(rule.industryCategory) !== norm(org.category)) return false;
  const inds = (rule.industries || []).filter((i) => !isAll(i));
  if (inds.length > 0 && org.industry && !inds.some((i) => norm(i) === norm(org.industry))) return false;
  const locs = (rule.locations || []).filter((l) => !isAll(l));
  if (locs.length > 0) {
    const orgLocs = (org.locations || []).map(norm);
    if (orgLocs.length > 0 && !locs.some((l) => orgLocs.includes(norm(l)))) return false;
  }
  return true;
}

/** True when the option should be visible to the org. No option rules => inherits the field scope. */
export function isOptionVisibleToOrg(opt: FieldOption, org: OrgScope): boolean {
  const rules = opt.scopingRules;
  if (!rules || rules.length === 0) return true;
  return rules.some((r) => ruleMatchesOrg(r, org));
}

export function filterOptionsForOrg<T extends FieldOption>(options: T[], org: OrgScope): T[] {
  return options.filter((o) => isOptionVisibleToOrg(o, org));
}

/** Short human summary, e.g. "Healthcare · Cardiology, Ophthalmology · US, IN". */
export function summarizeOptionScope(rules?: ScopingRule[]): string {
  if (!rules || rules.length === 0) return "Inherits field scope";
  return rules
    .map((r) => {
      const inds = (r.industries || []).filter((i) => !isAll(i));
      const locs = (r.locations || []).filter((l) => !isAll(l)).map((l) => countryIso(l) || l);
      return [ruleCategoryActive(r) ? r.industryCategory : "All categories", inds.length ? inds.join(", ") : "All industries", locs.length ? locs.join(", ") : "All countries"].join(" · ");
    })
    .join(" | ");
}


/** Hook: drop options that fall outside the active organization's industry/country scope. */
export function useScopedOptions<T extends FieldOption>(options: T[]): T[] {
  const { activeOrganization: org } = useOrganization();
  return useMemo(
    () =>
      filterOptionsForOrg(options, {
        category: org?.industryCategory,
        industry: org?.industry,
        locations: [...(org?.locations || []), ...(org?.country ? [org.country] : [])],
      }),
    [options, org?.industryCategory, org?.industry, org?.country, org?.locations]
  );
}
