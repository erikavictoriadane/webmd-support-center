---
slug: getting-started
title: Getting Started with Your Support Workspace
excerpt: Configure your workspace profile, invite team members, and verify initial publishing settings in under ten minutes.
categories:
  - Getting Started
tags:
  - onboarding
  - setup
  - workspace
order: 1
featured: true
media_type: document
video_url: ""
gallery_images:
  - https://placehold.co/1200x720/png?text=Workspace+Setup+Overview
  - https://placehold.co/1200x720/png?text=Team+Permissions+Panel
related_articles:
  - configuring-user-roles-and-access
  - connecting-webhook-integrations
---

# Getting Started with Your Support Workspace

Welcome to your support workspace. Follow this checklist to verify core settings before inviting teammates or publishing external documentation.

> **Tip:** All workspace settings are scoped per site, so you can test drafts safely before enabling public access.

## Initial Setup Checklist

1. Open **Settings → General** and confirm your site title and timezone.
2. Review **Team & Access** permissions:
   - Assign at least two administrators for backup coverage.
   - Verify contributor roles can submit drafts without publishing directly.
3. Publish a test article and confirm it appears in the REST index.

## Role Capability Summary

| Role | Create Drafts | Publish Articles | Manage Settings |
| :--- | :---: | :---: | :---: |
| Contributor | Yes | No | No |
| Editor | Yes | Yes | No |
| Administrator | Yes | Yes | Yes |

## Verifying the Public REST Endpoint

Run a quick check from your terminal using `curl`:

```bash
curl -sf "https://example.com/wp-json/wp/v2/support-articles?per_page=10" | head -c 400
```

Once the endpoint returns `200 OK`, your knowledge base index is ready for frontend consumers.
