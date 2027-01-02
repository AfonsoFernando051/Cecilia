#!/usr/bin/env bash
# Gera, assina e confere o AAB da tag atual e o envia à Google Play como rascunho numa faixa de
# teste. A chave de upload não sai desta máquina. Preparação única: docs/production/GOOGLE_PLAY.md.
#
#   scripts/release-android.sh NOTAS.txt      compila e envia, com as novidades em pt-BR
#   scripts/release-android.sh --build-only   só compila e assina
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd -P)
cd "$root"

block() {
  echo "Versão recusada: $1" >&2
  exit 1
}
need_file() { [[ -f "$2" ]] || block "$1 não encontrado. Confira $3."; }

target=${1:-}
[[ $# -eq 1 && -n "$target" ]] || block "informe o arquivo de notas ou --build-only."
if [[ "$target" != --build-only ]]; then
  need_file "arquivo de notas" "$target" "o caminho"
  notes=$(cd "$(dirname "$target")" && pwd -P)/$(basename "$target")
  node tooling/release/play-store.mjs notes "$notes" || block "corrija as notas."
fi

# A senha sai do ambiente antes de tudo: o build executa código de terceiros.
store_password=${CECILIA_UPLOAD_KEYSTORE_PASSWORD:-}
unset CECILIA_UPLOAD_KEYSTORE_PASSWORD

for tool in git gh node pnpm java keytool jarsigner unzip; do
  command -v "$tool" >/dev/null || block "falta instalar $tool."
done
[[ -d "${ANDROID_HOME:-}" ]] || block "ANDROID_HOME deve apontar para o SDK do Android."
google_services=${CECILIA_GOOGLE_SERVICES:-$root/apps/mobile/google-services.json}
need_file "google-services.json" "$google_services" "apps/mobile/google-services.json"
bundletool=${CECILIA_BUNDLETOOL:-}
need_file "bundletool" "$bundletool" "CECILIA_BUNDLETOOL"
keystore=${CECILIA_UPLOAD_KEYSTORE:-}
need_file "arquivo da chave de upload" "$keystore" "CECILIA_UPLOAD_KEYSTORE"
key_alias=${CECILIA_UPLOAD_KEY_ALIAS:-}
[[ -n "$key_alias" ]] || block "defina CECILIA_UPLOAD_KEY_ALIAS."

version=$(node -p "require('./apps/mobile/app.json').expo.version")
build=$(node -p "require('./apps/mobile/app.json').expo.android.versionCode")
package=$(node -p "require('./apps/mobile/app.json').expo.android.package")

git fetch --quiet origin main --tags
tag=$(git describe --exact-match --tags HEAD 2>/dev/null) || block "o commit atual não tem tag."
[[ "$tag" == "v$version" ]] || block "a tag é $tag, e o app.json está na versão $version."
[[ "$(git cat-file -t "refs/tags/$tag")" == tag ]] || block "a tag deve ser anotada."
[[ -z "$(git status --porcelain --untracked-files=all)" ]] || block "há mudanças fora do commit."
git merge-base --is-ancestor HEAD origin/main || block "a tag não está na main."
revision=$(git rev-parse HEAD)
gh run list --workflow CI --branch main --event push --commit "$revision" --limit 1 \
  --json status,conclusion |
  node -e 'const [run] = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
    process.exit(run?.status === "completed" && run.conclusion === "success" ? 0 : 1)' ||
  block "a CI da main não está verde neste commit."

if [[ -n "${CECILIA_PLAY_SERVICE_ACCOUNT:-}" ]]; then
  need_file "chave da conta de serviço" "$CECILIA_PLAY_SERVICE_ACCOUNT" "CECILIA_PLAY_SERVICE_ACCOUNT"
  last_build=$(node tooling/release/play-store.mjs last-build) || block "a Google Play não respondeu."
elif [[ "$target" == --build-only ]]; then
  last_build=${CECILIA_LAST_BUILD:-}
else
  block "defina CECILIA_PLAY_SERVICE_ACCOUNT ou use --build-only."
fi
[[ "$last_build" =~ ^(0|[1-9][0-9]*)$ ]] ||
  block "informe em CECILIA_LAST_BUILD o maior código já enviado."
((build > last_build)) ||
  block "o código $build já foi usado (o último é $last_build). Aumente android.versionCode e ios.buildNumber."

# O destino é fixo: nada do shell nem de um .env local pode levar o app a outro servidor.
for name in $(compgen -v EXPO_PUBLIC_ || true); do unset "$name"; done
origin=https://appcecilia.com.br
google_client=$(sed -n 's/^ *NEXT_PUBLIC_GOOGLE_CLIENT_ID = "\(.*\)"$/\1/p' apps/web/fly.production.toml)
[[ -n "$google_client" ]] || block "falta o Client ID do Google em apps/web/fly.production.toml."
export CECILIA_STORE_BUILD=1 CECILIA_LAST_BUILD="$last_build"
export CECILIA_STORE_API_ORIGIN="$origin" CECILIA_STORE_WEB_ORIGIN="$origin"
export EXPO_PUBLIC_API_MODE=real EXPO_PUBLIC_OFFLINE_DOWNLOADS=true
export EXPO_PUBLIC_API_URL="$origin/api/v1" EXPO_PUBLIC_INVITATION_ORIGIN="$origin"
export EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID="$google_client"
node tooling/release/check.mjs store

if [[ -z "$store_password" ]]; then
  read -rsp "Senha da chave de upload: " store_password
  echo
fi
STORE_PASSWORD="$store_password" keytool -list -keystore "$keystore" -alias "$key_alias" \
  -storepass:env STORE_PASSWORD >/dev/null 2>&1 || block "senha ou alias da chave de upload."

# Só celulares: x86 e x86_64 são de emulador e quase dobravam o APK do site.
abis=arm64-v8a,armeabi-v7a

work=$(mktemp -d "${TMPDIR:-/var/tmp}/cecilia-android.XXXXXX")
work=$(cd "$work" && pwd -P)
clean_up() {
  git worktree remove --force "$work/source" || true
  rm -rf "$work"
}
trap clean_up EXIT

echo "Compilando $tag ($build) para $origin. Costuma levar mais de 15 minutos."
git worktree add --detach "$work/source" "$revision"
cp "$google_services" "$work/source/apps/mobile/google-services.json"
(
  cd "$work/source"
  pnpm install --frozen-lockfile
  cd apps/mobile
  CI=1 pnpm exec expo prebuild --platform android --no-install
  cd android
  NODE_ENV=production ./gradlew --max-workers=2 --no-daemon \
    -PreactNativeArchitectures="$abis" app:bundleRelease
)
unsigned=$work/source/apps/mobile/android/app/build/outputs/bundle/release/app-release.aab

output=${CECILIA_ANDROID_OUTPUT:-$root/dist/android}
mkdir -p "$output"
signed=$work/signed.aab
STORE_PASSWORD="$store_password" jarsigner -keystore "$keystore" -storepass:env STORE_PASSWORD \
  -signedjar "$signed" "$unsigned" "$key_alias"
STORE_PASSWORD="$store_password" jarsigner -verify -strict -keystore "$keystore" \
  -storepass:env STORE_PASSWORD "$signed" "$key_alias" || block "a assinatura não confere."

manifest() {
  java -jar "$bundletool" dump manifest --bundle="$signed" --module=base --xpath="$1"
}
java -jar "$bundletool" validate --bundle="$signed" >/dev/null || block "o pacote é inválido."
[[ "$(manifest /manifest/@package)" == "$package" ]] || block "o pacote compilado não é $package."
[[ "$(manifest /manifest/@android:versionCode)" == "$build" ]] ||
  block "o código compilado não é $build."
built_abis=$(unzip -Z1 "$signed" 'base/lib/*' | cut -d/ -f3 | sort -u | paste -sd, -) || true
[[ "$built_abis" == "$abis" ]] ||
  block "o pacote tem os processadores ${built_abis:-(nenhum)}, e o esperado é $abis."
unzip -p "$signed" base/assets/index.android.bundle | grep -acF "$origin/api/v1" >/dev/null ||
  block "o app compilado não aponta para $origin."

bundle=$output/cecilia-$version-$build.aab
mv -f "$signed" "$bundle"
echo "AAB assinado: $bundle"
[[ "$target" != --build-only ]] || exit 0

if ! node tooling/release/play-store.mjs send "$bundle" "$notes"; then
  echo "O AAB está pronto. Para enviar sem compilar de novo:" >&2
  echo "  node tooling/release/play-store.mjs send '$bundle' '$notes'" >&2
  exit 1
fi
echo "Falta publicar no console. Antes, desligue a proteção automática se o APK for para o site."
