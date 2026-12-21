# Security

Keep backend credentials in a local environment file or deployment secret store. Never put secrets in frontend variables, screenshots, issues or logs. Only sanitized examples belong in version control. Use HTTPS and a unique randomly generated signing secret in production.

## Before committing

Install Node 22 and Gitleaks v8.30 or compatible. Review the hook and enable it for your trusted checkout with `git config --local core.hooksPath .githooks`. The hook checks staged files against sensitive paths, credential patterns and local secret values, then runs Gitleaks. It cannot detect every credential. Review `git diff --cached` locally before pushing.

## Reporting

Use GitHub's private vulnerability reporting feature under Security when available. Do not publish credentials, real user data or exploit details in public issues. If a credential gets exposed, revoke and replace it immediately, check access logs and remove it from affected files and repository history.
