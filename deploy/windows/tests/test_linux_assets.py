from __future__ import annotations

import asyncio
import json
from pathlib import Path
import posixpath
import sys
import uuid

import asyncssh


REPO_ROOT = Path(__file__).resolve().parents[3]
BOOTSTRAP = REPO_ROOT / "deploy" / "linux" / "bootstrap-vps.sh"
CADDY_TEMPLATE = REPO_ROOT / "deploy" / "linux" / "Caddyfile.template"
ADMIN_KEY = Path(r"C:\ProgramData\Employ26\SSH\admin_ed25519")
KNOWN_HOSTS = Path(r"C:\ProgramData\Employ26\SSH\known_hosts")
HOST = "207.56.8.8"
PORT = 23421
async def verify() -> None:
    if not BOOTSTRAP.is_file():
        raise AssertionError(f"missing bootstrap asset: {BOOTSTRAP}")
    if not CADDY_TEMPLATE.is_file():
        raise AssertionError(f"missing Caddy template: {CADDY_TEMPLATE}")

    remote_root = f"/tmp/employ26-asset-test-{uuid.uuid4().hex}"
    remote_bootstrap = posixpath.join(remote_root, "bootstrap-vps.sh")
    remote_template = posixpath.join(remote_root, "Caddyfile.template")
    async with asyncssh.connect(
        HOST,
        port=PORT,
        username="root",
        client_keys=[str(ADMIN_KEY)],
        known_hosts=str(KNOWN_HOSTS),
        password_auth=False,
    ) as conn:
        await conn.run(f"install -d -m 0700 {remote_root}", check=True)
        try:
            async with conn.start_sftp_client() as sftp:
                await sftp.put(str(BOOTSTRAP), remote_bootstrap)
                await sftp.put(str(CADDY_TEMPLATE), remote_template)
            await conn.run(f"chmod 0700 {remote_bootstrap}", check=True)
            await conn.run(f"bash -n {remote_bootstrap}", check=True)

            plan_result = await conn.run(
                f"cd {remote_root} && ./bootstrap-vps.sh --plan-json",
                check=True,
                timeout=20,
            )
            plan = json.loads(plan_result.stdout)
            assert plan == {
                "mode": "plan",
                "requiredOs": "ubuntu-24.04",
                "sshPort": 23421,
                "tunnelUser": "employ26-tunnel",
                "tunnelAddress": "127.0.0.1",
                "tunnelPort": 28765,
                "domains": [
                    "xn--xkrsa875bzrciye600f.monster",
                    "xn--xkrsa0ti6rf4cf98d.monster",
                ],
                "upstream": "127.0.0.1:28765",
                "caddyChannel": "official-stable",
            }

            render_result = await conn.run(
                f"cd {remote_root} && ./bootstrap-vps.sh --render-caddy",
                check=True,
                timeout=20,
            )
            rendered = render_result.stdout
            assert "basic_auth" not in rendered
            assert "$2a$" not in rendered
            assert "admin 127.0.0.1:2019" in rendered
            assert "xn--xkrsa875bzrciye600f.monster, xn--xkrsa0ti6rf4cf98d.monster" in rendered
            assert "reverse_proxy 127.0.0.1:28765" in rendered
            assert "X-Content-Type-Options nosniff" in rendered
            assert "X-Frame-Options DENY" in rendered
            assert "Referrer-Policy no-referrer" in rendered
            assert 'X-Robots-Tag "noindex, nofollow, noarchive"' in rendered
            assert "__EMPLOY26_BASIC_AUTH_HASH__" not in rendered
            assert "0.0.0.0:28765" not in rendered
            extra_argument = await conn.run(
                f"cd {remote_root} && ./bootstrap-vps.sh --render-caddy unexpected",
                check=False,
                timeout=20,
            )
            assert extra_argument.exit_status == 2
        finally:
            await conn.run(f"rm -rf -- {remote_root}", check=True)


if __name__ == "__main__":
    try:
        asyncio.run(verify())
    except Exception as exc:
        print(f"FAIL: {exc}", file=sys.stderr)
        raise
    print("PASS: Linux VPS and Caddy assets behave as specified")
