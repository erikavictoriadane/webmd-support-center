---
slug: configuring-user-roles-and-access
title: Configuring User Roles and Team Access
excerpt: Understand role-based permissions, invite collaborators, and audit account access safely.
categories:
  - Account & Billing
tags:
  - security
  - permissions
  - teams
order: 4
featured: false
media_type: document
video_url: ""
gallery_images: []
related_articles:
  - getting-started
  - managing-invoices-and-payment-methods
---

# Configuring User Roles and Team Access

Granting least-privilege access helps protect billing settings and production content while letting contributors author drafts efficiently.

## Recommended Access Model

- **Workspace Owners:** Manage billing, single sign-on, and site-level plugin settings.
- **Content Editors:** Publish and categorize `support_article` items.
- **Support Authors:** Draft Markdown articles and upload supporting screenshots.

## Auditing Active Sessions

```json
{
  "auditPolicy": {
    "requireMfaForAdmins": true,
    "sessionTimeoutMinutes": 480,
    "notifyOnRoleChange": true
  }
}
```

Review team membership quarterly to revoke unused accounts promptly.
