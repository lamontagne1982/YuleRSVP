# Supabase Auth email templates (YuleRSVP)

These links go to **/auth/confirm** with a `token_hash`. The app checks the link with
`verifyOtp`, so it works in **any browser or device**. This fixes
"code challenge does not match previously saved code verifier".

## Where to paste them

Supabase Dashboard → **Authentication → Emails → Templates**. For each template, set the
**Subject**, then replace the **Message body** with the whole file (Source view), and click **Save**.

| Supabase template       | Subject                             | File                  |
| ----------------------- | ----------------------------------- | --------------------- |
| Confirm sign up         | Confirm your YuleRSVP account       | `confirm-signup.html` |
| Magic link              | Your YuleRSVP sign-in link          | `magic-link.html`     |
| Reset password          | Reset your YuleRSVP password        | `reset-password.html` |
| Change email address    | Confirm your new YuleRSVP email     | `change-email.html`   |
| Invite user (optional)  | You're invited to YuleRSVP          | `invite-user.html`    |

## The links, if you'd rather edit your own templates

Use these as the button `href` (and the plain link under it):

- Confirm sign up: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/dashboard`
- Magic link: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/dashboard`
- Reset password: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery`
- Change email address: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email_change&next=/account?notice=email_changed`
- Invite user: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/account/password`

`{{ .SiteURL }}` is **Authentication → URL Configuration → Site URL**. It's
`http://localhost:3000` while you develop. Change it to `https://yulersvp.com` when you go live,
or the links will point at localhost.
