const TOKEN_PATTERN = /[a-z0-9]+(?:'[a-z0-9]+)?/g;
const STOP_WORDS = new Set([
  "a", "about", "after", "an", "and", "are", "as", "at", "be", "before",
  "but", "by", "for", "from", "here", "i", "if", "in", "is", "it", "me",
  "my", "of", "on", "or", "our", "please", "so", "that", "the", "their",
  "them", "there", "this", "to", "us", "we", "with", "you", "your"
]);
const SMOOTHING = 1;

function extractFeatures(text) {
  const normalized = String(text)
    .toLowerCase()
    .replace(/https?:\/\/[^\s]+/g, " link ")
    .replace(/\bwww\.[^\s]+/g, " link ");
  const words = normalized.match(TOKEN_PATTERN) || [];
  const informativeWords = words.filter((word) => !STOP_WORDS.has(word));
  const features = informativeWords.slice();

  for (let index = 0; index < words.length - 1; index++) {
    if (!STOP_WORDS.has(words[index]) && !STOP_WORDS.has(words[index + 1])) {
      features.push(`${words[index]} ${words[index + 1]}`);
    }
  }

  return features;
}

export function trainClassifier(examples) {
  const classes = {
    scam: { documents: 0, tokenTotal: 0, tokenCounts: new Map() },
    legitimate: { documents: 0, tokenTotal: 0, tokenCounts: new Map() }
  };
  const vocabulary = new Set();

  for (const example of examples) {
    const target = classes[example.label];
    if (!target) {
      throw new Error(`Unsupported training label: ${example.label}`);
    }

    target.documents++;
    for (const feature of extractFeatures(example.text)) {
      vocabulary.add(feature);
      target.tokenTotal++;
      target.tokenCounts.set(feature, (target.tokenCounts.get(feature) || 0) + 1);
    }
  }

  if (classes.scam.documents === 0 || classes.legitimate.documents === 0 || vocabulary.size === 0) {
    throw new Error("The local classifier needs examples from both classes.");
  }

  return { classes, vocabularySize: vocabulary.size, documentTotal: examples.length };
}

export function scoreMessage(classifier, text) {
  const features = extractFeatures(text);
  const featureCounts = new Map();
  for (const feature of features) {
    featureCounts.set(feature, (featureCounts.get(feature) || 0) + 1);
  }

  const { scam, legitimate } = classifier.classes;
  let logOdds = Math.log(scam.documents / classifier.documentTotal)
    - Math.log(legitimate.documents / classifier.documentTotal);
  const contributions = [];

  for (const [feature, count] of featureCounts) {
    const scamProbability = (
      (scam.tokenCounts.get(feature) || 0) + SMOOTHING
    ) / (scam.tokenTotal + SMOOTHING * classifier.vocabularySize);
    const legitimateProbability = (
      (legitimate.tokenCounts.get(feature) || 0) + SMOOTHING
    ) / (legitimate.tokenTotal + SMOOTHING * classifier.vocabularySize);
    const contribution = count * (Math.log(scamProbability) - Math.log(legitimateProbability));

    logOdds += contribution;
    if (contribution > 0.08) {
      contributions.push({ term: feature, weight: contribution });
    }
  }

  const probability = logOdds >= 0
    ? 1 / (1 + Math.exp(-logOdds))
    : Math.exp(logOdds) / (1 + Math.exp(logOdds));

  return {
    score: Math.round(probability * 100),
    signals: contributions.sort((left, right) => right.weight - left.weight).slice(0, 5),
    featureCount: features.length
  };
}
