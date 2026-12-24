#!/bin/bash
# Menguji supabase/schema.sql di Postgres sekali pakai (Docker). Tidak menyentuh Supabase.
# Pakai: .claude/skills/uji-skema/scripts/uji-skema.sh [berkas-skema]
# Ganti versi Postgres: PG_IMAGE=postgres:17-alpine .claude/skills/uji-skema/scripts/uji-skema.sh
set -euo pipefail
sini=$(cd "$(dirname "$0")" && pwd)
skema=${1:-$sini/../../../../supabase/schema.sql}
image=${PG_IMAGE:-postgres:18-alpine}
nama="nalar-uji-skema-$$"

[ -f "$skema" ] || { echo "Berkas skema tidak ditemukan: $skema" >&2; exit 2; }
docker info >/dev/null 2>&1 || { echo "Docker belum berjalan. Buka Docker Desktop lalu ulangi." >&2; exit 2; }
docker image inspect "$image" >/dev/null 2>&1 || { echo "Image $image belum ada. Unduh dulu: docker pull $image" >&2; exit 2; }

trap 'docker rm -f "$nama" >/dev/null 2>&1 || true' EXIT
docker run -d --rm --name "$nama" --network none -e POSTGRES_HOST_AUTH_METHOD=trust "$image" >/dev/null

# Lewat TCP: server sementara saat initdb hanya membuka soket, jadi tidak salah dianggap siap
siap=
for _ in $(seq 60); do
  if docker exec "$nama" pg_isready -q -h 127.0.0.1 -U postgres; then siap=1; break; fi
  sleep 0.5
done
[ -n "$siap" ] || { echo "Postgres tidak siap dalam 30 detik." >&2; exit 2; }

sql() { docker exec -i "$nama" psql -X -q -v ON_ERROR_STOP=1 -h 127.0.0.1 -U postgres "$@"; }
pasang() { sql --single-transaction -c 'set client_min_messages = warning' -f - < "$skema" >/dev/null; }

sql < "$sini/tiruan-supabase.sql"
echo "1. Memasang skema pada database kosong"; pasang
echo "2. Memasang ulang (harus aman diulang)"; pasang
echo "3. Menguji perilaku"
if ! hasil=$(sql < "$sini/uji.sql" 2>&1); then
  printf '%s\n' "$hasil" | grep -E 'LULUS|ERROR|GAGAL|DETAIL|HINT' >&2 || printf '%s\n' "$hasil" >&2
  exit 1
fi
printf '%s\n' "$hasil" | sed -nE 's/^.*NOTICE: +(LULUS - .*)$/   \1/p'
echo "4. Memasang ulang di atas data yang sudah final"; pasang
utuh=$(sql -At -c "select set_config('request.jwt.claims', '{\"sub\":\"00000000-0000-4000-8000-0000000000a1\"}', false)" \
  -c "select bool_and(v.valid) and (select valid from public.verify_audit_chain()) from public.meetings m, public.verify_meeting(m.id) v where m.status = 'final'" | tail -1)
[ "$utuh" = t ] || { echo "GAGAL - sidik digital notulen final atau rantai audit berubah setelah skema dipasang ulang" >&2; exit 1; }
echo "   LULUS - sidik digital dan rantai audit tetap cocok"
echo "Selesai: $(printf '%s\n' "$hasil" | grep -c 'LULUS - ') uji perilaku + uji pasang ulang lulus ($image)."
