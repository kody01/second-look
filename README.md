# Second Look

**A private, explainable message-safety checker built for SLAY HACKS 2026.**

Second Look helps people pause before acting on a suspicious SMS, email, or social message. Paste text into the checker to see a scam-language signal, the phrases that influenced it, and a safer way to verify an unexpected request.

## Why it exists

Scam messages often create urgency, impersonate familiar services, or ask for money and sign-in details. Many people have no easy way to get a second opinion without forwarding a private message to someone else. Second Look offers a quick, private first check without claiming it can prove who sent the message. Its custom eye-and-check logo represents that second look: inspect before you trust.

## AI implementation

- A multinomial Naive Bayes text classifier is trained in JavaScript when the page loads.
- The starter training set contains 52 synthetic examples: 26 scam-like and 26 ordinary messages.
- The model uses informative word tokens and adjacent word pairs, skips common stop words, and applies Laplace smoothing.
- A feature's displayed contribution comes from its log-likelihood difference between the two classes.
- A separate heuristic compares domains in the message with a short local reference list (including Microsoft and Zásilkovna) and flags close spellings such as `ricrosoft.com`. It does not query DNS or a domain-reputation service.
- A user can label a checked message as a scam or legitimate. That example updates the model for later checks in the current tab only; it is not written to storage.
- The classifier is intentionally small and inspectable. It is not a language model, sender-authentication system, or source of calibrated probabilities.

## Privacy and limitations

All analysis runs locally in the browser. The app has no backend, analytics, external model, or network API calls. It does not open links or connect to messages, email, or contacts. The built-in examples are synthetic. The text and any feedback corrections exist only in page memory and disappear when the tab is closed or reloaded.

A low signal does not establish that a sender is genuine. The model checks wording only, can miss new scam tactics, and may flag ordinary text. Verify unexpected requests independently using an official app, known website, or contact method.

## Run it

This is a static app with no package installation or build step. From this folder run:

```bash
python -m http.server 8000
```

Then open <http://localhost:8000>.

## Suggested demo

1. Start with the included delivery-fee example and review its signal and phrases.
2. Switch to the ordinary team update and compare the result.
3. Paste a message of your own (remove personal details first).
4. Choose the lookalike-domain example to see `zasilkovaa.me` and `ricrosoft.com` compared with the local reference list.
5. Use the feedback buttons and analyze a follow-up message to demonstrate a correction held only in the current tab.
6. Explain the Naive Bayes model and why its estimate is a prompt to verify, not a verdict.
