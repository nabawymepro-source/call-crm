#!/bin/zsh
set -e
cd "${0:A:h}/.."

target="${1:-local}"
case "$target" in
  local) env_file=.env ;;
  live) env_file=.env.production.local ;;
  *) echo "Usage: npm run workspace:create -- [local|live]"; exit 1 ;;
esac
if [[ ! -f "$env_file" ]]; then
  echo "Missing $env_file. For live, run: vercel env pull .env.production.local --environment=production"
  exit 1
fi

set -a
source "./$env_file"
set +a
if [[ "$target" == live ]]; then
  export DATABASE_URL="${DIRECT_DATABASE_URL:-$DATABASE_URL}"
fi

echo "Creating a new workspace in the $target database."
read -r "SEED_TENANT_NAME?Company name: "
read -r "DEFAULT_TENANT_SLUG?Short id (letters, numbers and dashes, e.g. nile-export): "
if [[ ! "$DEFAULT_TENANT_SLUG" =~ '^[a-z0-9][a-z0-9-]{1,40}$' ]]; then
  echo "Use lowercase letters, numbers and dashes only."
  exit 1
fi
read -r "SEED_TENANT_TIMEZONE?Time zone [Africa/Cairo]: "
SEED_TENANT_TIMEZONE="${SEED_TENANT_TIMEZONE:-Africa/Cairo}"
read -r "SEED_MANAGER_NAME?Manager name: "
read -r "SEED_MANAGER_EMAIL?Manager email: "
read -rs "SEED_MANAGER_PASSWORD?Manager password (at least 8 characters, hidden): "
echo
if (( ${#SEED_MANAGER_PASSWORD} < 8 )); then
  echo "Password is too short. Run this again."
  exit 1
fi

export SEED_TENANT_NAME DEFAULT_TENANT_SLUG SEED_TENANT_TIMEZONE SEED_MANAGER_NAME SEED_MANAGER_EMAIL SEED_MANAGER_PASSWORD
npx prisma db seed
unset SEED_MANAGER_PASSWORD
echo "Done. The manager signs in with their email and password on the usual sign-in page."
