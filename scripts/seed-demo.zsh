#!/bin/zsh
set -e
cd "${0:A:h}/.."

target="${1:-local}"
case "$target" in
  local) env_file=.env ;;
  live) env_file=.env.production.local ;;
  *) echo "Usage: npm run demo:seed -- [local|live]"; exit 1 ;;
esac
set -a
source "./$env_file"
set +a
if [[ "$target" == live ]]; then
  export DATABASE_URL="${DIRECT_DATABASE_URL:-$DATABASE_URL}"
fi

echo "This creates (or resets) the demo company in the $target database."
echo "Accounts: manager@demo.test, sara@demo.test, omar@demo.test, mona@demo.test"
read -rs "DEMO_PASSWORD?One password for all demo accounts (at least 8 characters, hidden): "
echo
export DEMO_PASSWORD
npx tsx scripts/seed-demo.ts
unset DEMO_PASSWORD
