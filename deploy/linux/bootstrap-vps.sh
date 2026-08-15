#!/usr/bin/env bash
set -euo pipefail

readonly SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)"
readonly TEMPLATE_PATH="${SCRIPT_DIR}/Caddyfile.template"
readonly TUNNEL_USER="employ26-tunnel"
readonly TUNNEL_HOME="/home/${TUNNEL_USER}"

print_plan() {
    cat <<'JSON'
{"mode":"plan","requiredOs":"ubuntu-24.04","sshPort":23421,"tunnelUser":"employ26-tunnel","tunnelAddress":"127.0.0.1","tunnelPort":28765,"domains":["xn--xkrsa875bzrciye600f.monster","xn--xkrsa0ti6rf4cf98d.monster"],"upstream":"127.0.0.1:28765","caddyChannel":"official-stable"}
JSON
}

render_caddy() {
    local password_hash="${1:-}"
    if [[ ! -f "${TEMPLATE_PATH}" ]]; then
        printf 'Missing Caddy template: %s\n' "${TEMPLATE_PATH}" >&2
        exit 2
    fi
    if [[ ! "${password_hash}" =~ ^\$2[aby]\$[0-9]{2}\$[./A-Za-z0-9]{53}$ ]]; then
        printf 'The Caddy Basic Auth hash is not a valid bcrypt hash.\n' >&2
        exit 2
    fi
    sed "s|__EMPLOY26_BASIC_AUTH_HASH__|${password_hash}|" "${TEMPLATE_PATH}"
}

assert_supported_host() {
    if [[ "$(id -u)" -ne 0 ]]; then
        printf 'VPS bootstrap must run as root.\n' >&2
        exit 3
    fi
    # shellcheck disable=SC1091
    source /etc/os-release
    if [[ "${ID:-}" != "ubuntu" || "${VERSION_ID:-}" != "24.04" ]]; then
        printf 'Expected Ubuntu 24.04, got %s %s.\n' "${ID:-unknown}" "${VERSION_ID:-unknown}" >&2
        exit 3
    fi
}

assert_listener_ownership() {
    local line port
    while IFS= read -r line; do
        [[ -z "${line}" ]] && continue
        port="$(awk '{print $4}' <<<"${line}" | sed -E 's/^.*:([0-9]+)$/\1/')"
        case "${port}" in
            80|443)
                [[ "${line}" == *'"caddy"'* ]] || { printf 'Unknown listener on %s: %s\n' "${port}" "${line}" >&2; exit 4; }
                ;;
            28765)
                [[ "${line}" == *'"sshd"'* ]] || { printf 'Unknown listener on 28765: %s\n' "${line}" >&2; exit 4; }
                ;;
        esac
    done < <(ss -H -lntp | awk '$4 ~ /:(80|443|28765)$/')
}

install_tunnel_user() {
    if ! id -u "${TUNNEL_USER}" >/dev/null 2>&1; then
        useradd --system --create-home --home-dir "${TUNNEL_HOME}" --shell /usr/sbin/nologin "${TUNNEL_USER}"
    fi
    usermod --lock --shell /usr/sbin/nologin "${TUNNEL_USER}"
    install -d -m 0700 -o "${TUNNEL_USER}" -g "${TUNNEL_USER}" "${TUNNEL_HOME}/.ssh"
    touch "${TUNNEL_HOME}/.ssh/authorized_keys"
    chown "${TUNNEL_USER}:${TUNNEL_USER}" "${TUNNEL_HOME}/.ssh/authorized_keys"
    chmod 0600 "${TUNNEL_HOME}/.ssh/authorized_keys"
}

install_caddy() {
    export DEBIAN_FRONTEND=noninteractive
    apt-get update
    apt-get install -y debian-keyring debian-archive-keyring apt-transport-https curl gnupg
    curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' \
        | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
    curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' \
        > /etc/apt/sources.list.d/caddy-stable.list
    chmod 0644 /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
    apt-get update
    apt-get install -y caddy
    systemctl disable --now caddy
}

apply_bootstrap() {
    assert_supported_host
    assert_listener_ownership
    install_tunnel_user
    install_caddy
    printf 'VPS_BOOTSTRAP_APPLIED\n'
}

case "${1:-}" in
    --plan-json)
        print_plan
        ;;
    --render-caddy)
        render_caddy "${2:-}"
        ;;
    --apply)
        apply_bootstrap
        ;;
    *)
        printf 'Usage: %s --plan-json | --render-caddy BCRYPT_HASH | --apply\n' "$0" >&2
        exit 2
        ;;
esac
