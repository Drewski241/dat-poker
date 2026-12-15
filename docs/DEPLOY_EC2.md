# Deploy / redeploy on EC2

Production deploys use the kit under **`deploy/aws-ec2/`** (Caddy/nginx, systemd, bootstrap).

Full runbook: **[deploy/aws-ec2/DEPLOY.md](../deploy/aws-ec2/DEPLOY.md)** and **[docs/BETA.md](./BETA.md)**.

## Redeploy (current beta)

Poker, Spirit Slots, accounts, the casino, and the arcade waiting room ship together on
`cursor/arcade-on-beta-11e5`. Redeploying an older poker-only or slots-only branch
replaces the live UI and drops whatever that branch does not contain. `up.sh` copies
`/opt/dat-poker/data` and `.env` aside before `git checkout` and puts them back, so
accounts, the ledger, jackpots, casino tables, and NFT race files stay on the host.

On the beta host (Session Manager or SSH):

```bash
sudo bash -c 'export DAT_POKER_REPO_REF=cursor/arcade-on-beta-11e5; curl -fsSL "https://raw.githubusercontent.com/Drewski241/dat-poker/cursor/arcade-on-beta-11e5/deploy/aws-ec2/up.sh" | bash'
```

Wait for **`beta redeploy ok`**. Spirit Slots stays at `/slots`. The arcade waiting room is `/arcade`.

Then open **https://datspiritpoker.com/slots** (or **/play** → click **✨ Spirit Slots** in the top nav).

Verify the build on the box:

```bash
grep -l 'Spirit Slots' /usr/share/nginx/html/assets/*.js
curl -s http://127.0.0.1:4000/v1/play/config
```

## Spirit Slots env (appended on redeploy if missing)

- `DAT_DAILY_REDEEM_MOJOS=5000000` — 5000 DAT play chips / UTC day
- `DAT_SPIN_COST_MOJOS=1000` — 1 DAT per spin

See root `.env.example` for WalletConnect, DAT asset id, and treasury URL.
