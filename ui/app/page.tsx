import Link from "next/link";

import { domains } from "@/domains";
import { Item, Screen } from "@/stage";

// Index: the domains, and an invitation in. This page is data, not
// markup — the list lives in `src/domains.ts`, so when a domain joins
// it has a place on the index without the index being touched.
// The lede and each domain card cascade in on the Stage; the movement
// itself is the shared seam (src/stage.tsx).
export default function IndexPage() {
  return (
    <Screen>
      <Item>
        <p className="lede">
          Victor is a set of small domains, each behind a stable contract. A
          face follows each. Pick one:
        </p>
      </Item>
      <div className="cards">
        {domains.map((domain) => (
          <Item key={domain.name}>
            <Link href={domain.href} className="card">
              <span className="card-title">{domain.label}</span>
              <span className="card-body">{domain.blurb}</span>
            </Link>
          </Item>
        ))}
      </div>
    </Screen>
  );
}
