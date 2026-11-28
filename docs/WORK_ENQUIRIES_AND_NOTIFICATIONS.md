# Work enquiries and opportunity notifications

## Public contact channel

AetherOS includes a Work & Collaboration section on its landing page. It displays an email link only when the public build variable `VITE_PUBLIC_CONTACT_EMAIL` is set.

1. Create a new professional inbox that you can sign in to and recover.
2. Enable two-factor authentication and recovery methods.
3. Verify the address by sending a test message to and from it.
4. Add `VITE_PUBLIC_CONTACT_EMAIL` to the Vercel project environment variables for Preview first. It is a public address and will be embedded in the browser bundle; never put a password, API key, or private token in a `VITE_*` variable.
5. Redeploy a preview, test the mail link on mobile, then add the same variable to Production only after the user approves the production update.

## Where to watch for opportunities

- Check the new inbox daily and enable mobile push notifications.
- Check Spam/Junk, Promotions, and any quarantine folder.
- Add a filter/label for messages containing AetherOS, JWST, NASA, STScI, KBR, contract, supplier, procurement, collaboration, interview, and job.
- Keep GitHub notifications enabled for the AetherOS repository and pull request reviews. GitHub is useful for technical feedback, but private job offers should be handled by email or a verified company contact.
- Check Vercel deployment and project notifications for deployment failures, not as a substitute for monitoring the contact inbox.
- Keep an enquiry log with date, organisation, contact name, role/opportunity, next action, and follow-up date. Do not publish private correspondence in the public repository.

## Current account-email caution

The user has said they cannot access `flowstatefm26@gmail.com`. Do not configure this address as the public contact channel or change GitHub/Vercel sign-in addresses to it. Previous account checks indicated that GitHub already had a different verified primary email and a secondary address that still needed verification. Confirm the currently verified addresses privately in each service before changing sign-in details. Preserve working account access and recovery methods.

## Outreach safety

Do not promise NASA employment, NASA endorsement, or a contract. Verify the sender's company domain and identity before sharing personal information, signing documents, or paying any recruitment/supplier fee. Never send passwords, recovery codes, API keys, or identity documents in response to an unsolicited message.
