---
slug: connecting-webhook-integrations
title: Connecting Webhook and REST API Integrations
excerpt: Subscribe external systems to article updates and verify signed webhook payloads using standard HMAC headers.
categories:
  - Integrations
tags:
  - api
  - webhooks
  - automation
order: 6
featured: false
media_type: document
video_url: ""
gallery_images: []
related_articles:
  - getting-started
  - understanding-engagement-metrics
---

# Connecting Webhook and REST API Integrations

Use the WordPress REST API and outbound webhooks to keep downstream search indexes or static caches synchronized whenever support content changes.

## Verifying Webhook Signatures

Every outbound webhook request includes an `X-Support-Signature` HMAC-SHA256 header computed over the raw request body.

```ts
import crypto from 'node:crypto';

export function verifySignature(payload: string, secret: string, header: string): boolean {
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(header));
}
```

> **Security Note:** Always use constant-time comparison (`timingSafeEqual`) when validating webhook signatures.

## Retry Behavior

| Attempt | Delay After Failure | Notes |
| :---: | :---: | :--- |
| 1 | Immediate | Initial delivery |
| 2 | 1 minute | Retried on non-2xx status |
| 3 | 5 minutes | Final retry before alert |
