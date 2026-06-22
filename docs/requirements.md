# Requirements

## Goal

Build a self-use Xiaohongshu demand radar that helps discover market demand from visible note comments and sync useful leads to Feishu.

## Functional Requirements

- Search or browse Xiaohongshu notes by a source keyword.
- Collect visible note metadata and visible comments from authorized pages.
- Score notes using high-intent comment keywords and engagement thresholds.
- Keep private Feishu Webhook configuration out of Git.
- Sync qualified leads or run summaries to Feishu.

## Non-Functional Requirements

- Do not bypass login, CAPTCHA, or platform access controls.
- Do not automate likes, comments, private messages, or account actions.
- Do not commit secrets, environment files, Webhooks, API keys, or private tokens.
