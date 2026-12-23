const DOMAIN_PATTERN = /(?:https?:\/\/)?(?:www\.)?[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*\.[a-z]{2,63}/gi;
const REFERENCE_DOMAINS = [
  { brand: "Microsoft", domain: "microsoft.com" },
  { brand: "Google", domain: "google.com" },
  { brand: "Apple", domain: "apple.com" },
  { brand: "PayPal", domain: "paypal.com" },
  { brand: "Zásilkovna", domain: "zasilkovna.cz" },
  { brand: "DHL", domain: "dhl.com" }
];

function editDistance(left, right) {
  const previous = Array.from({ length: right.length + 1 }, (_, index) => index);

  for (let leftIndex = 1; leftIndex <= left.length; leftIndex++) {
    let diagonal = previous[0];
    previous[0] = leftIndex;

    for (let rightIndex = 1; rightIndex <= right.length; rightIndex++) {
      const above = previous[rightIndex];
      const substitutionCost = left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1;
      previous[rightIndex] = Math.min(
        previous[rightIndex] + 1,
        previous[rightIndex - 1] + 1,
        diagonal + substitutionCost
      );
      diagonal = above;
    }
  }

  return previous[right.length];
}

function containsMisplacedOfficialDomain(labels, domainLabels) {
  for (let start = 0; start <= labels.length - domainLabels.length; start++) {
    const matches = domainLabels.every((label, offset) => labels[start + offset] === label);
    if (matches && start + domainLabels.length !== labels.length) return true;
  }
  return false;
}

function compareHost(host, brand) {
  const labels = host.split(".");
  const brandLabels = brand.domain.split(".");
  const brandName = brandLabels[brandLabels.length - 2];
  const brandTld = brandLabels[brandLabels.length - 1];
  const hostName = labels[labels.length - 2];
  const hostTld = labels[labels.length - 1];

  if (host === brand.domain || host.endsWith(`.${brand.domain}`)) return null;

  if (containsMisplacedOfficialDomain(labels, brandLabels)) {
    return { host, ...brand, reason: "The listed brand domain appears before a different domain ending." };
  }

  const distance = editDistance(hostName, brandName);
  const maxDistance = brandName.length >= 8 ? 2 : 1;
  const sameNameDifferentEnding = hostName === brandName && hostTld !== brandTld;
  if (sameNameDifferentEnding || (distance > 0 && distance <= maxDistance)) {
    return { host, ...brand, reason: "The domain spelling is unusually close to the listed brand domain." };
  }

  return null;
}

export function findLookalikeDomains(text) {
  const findings = new Map();
  const source = String(text);

  for (const match of source.matchAll(DOMAIN_PATTERN)) {
    if (source[match.index - 1] === "@") continue;

    const host = match[0]
      .replace(/^https?:\/\//i, "")
      .replace(/^www\./i, "")
      .toLowerCase();
    const labels = host.split(".");
    if (labels.length < 2 || labels.some((label) => label.length === 0)) continue;

    for (const brand of REFERENCE_DOMAINS) {
      const finding = compareHost(host, brand);
      if (finding) findings.set(`${host}:${brand.domain}`, finding);
    }
  }

  return [...findings.values()];
}
