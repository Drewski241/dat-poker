# Deploy DAT POKER on AWS (beta host)

This kit deploys the **web client + REST API** on one Amazon Linux 2023 EC2
instance (nginx on `:80`, API on `:4000`). Treasury Sage and
`pnpm dev:treasury` stay on a **separate** machine ([docs/TREASURY.md](../../docs/TREASURY.md)).

**Current beta branch** (poker, Spirit Slots, accounts, the casino floor, and the arcade waiting room):
`cursor/arcade-on-beta-11e5`.

Paste this in Session Manager. It checks out that branch and keeps `.env`, `data/` (accounts, ledger, jackpots, casino tables, NFT races):

```bash
sudo bash -c 'export DAT_POKER_REPO_REF=cursor/arcade-on-beta-11e5; curl -fsSL "https://raw.githubusercontent.com/Drewski241/dat-poker/cursor/arcade-on-beta-11e5/deploy/aws-ec2/up.sh" | bash'
```

Do not point `DAT_POKER_REPO_REF` at `cursor/california-poker-750d` or an older poker-only branch. Those trees do not contain Spirit Slots, accounts, or the treasury client, and `redeploy.sh` will refuse the build. Wait for **`beta redeploy ok`**.

## Option A — EC2 console (recommended)

Follow [docs/BETA.md](../../docs/BETA.md). Summary:

1. IAM role `dat-poker-beta-ssm` (SSM core policy).
2. Launch **Amazon Linux 2023**, **t3.small**, HTTP + HTTPS open, **20 GiB** disk.
3. Paste [console-user-data.sh](./console-user-data.sh) into **User data** (not base64).
4. Allocate and **associate an Elastic IP**.
5. Session Manager → `tail -f /var/log/dat-poker-bootstrap.log` until bootstrap finishes.
6. Open `http://<Elastic-IP>/` → Play; check `http://<Elastic-IP>/health`.

## Option B — CloudFormation

From a machine with AWS CLI configured:

```bash
git clone https://github.com/Drewski241/dat-poker.git
cd dat-poker
aws cloudformation deploy \
  --stack-name dat-poker-beta \
  --template-file deploy/aws-ec2/beta-cloudformation.yaml \
  --capabilities CAPABILITY_IAM \
  --parameter-overrides \
    InstanceType=t3.small \
    RepoRef=cursor/fix-final-table-deal-stuck-7c36

aws cloudformation describe-stacks --stack-name dat-poker-beta \
  --query 'Stacks[0].Outputs'
```

Use the **ElasticIp** output as your public URL.

## Quick redeploy (Session Manager terminal — not AWS search)

Open **EC2 → Instances → select beta host → Connect → Session Manager**.

Spirit Slots and the tournament pool coin ship on **`cursor/fix-stampede-bigint-payout-6e1e`**.
Do **not** redeploy `cursor/trust-rails-fairness-7c36` if you want the slot machine — that branch is
the MTT/lobby client without slots. Do **not** redeploy `cursor/tournament-pool-coin-b930` by itself:
that branch has the Chialisp puzzle but not Spirit Slots.

**First time / `pull-spirit-slots.sh` missing** — paste this single line (downloads `up.sh` from GitHub):

```bash
sudo bash -c 'export DAT_POKER_REPO_REF=cursor/fix-stampede-bigint-payout-6e1e; curl -fsSL "https://raw.githubusercontent.com/Drewski241/dat-poker/cursor/fix-stampede-bigint-payout-6e1e/deploy/aws-ec2/up.sh" | bash'
```

Later deploys (after this branch is checked out on the host):

```bash
sudo bash /opt/dat-poker/deploy/aws-ec2/pull-spirit-slots.sh
```

Wait for **`beta redeploy ok`**, then open **`/slots`** (five games, five separate progressives) or use **DAT Slots** at **`/play`**.

If `up.sh` is missing locally, bootstrap once with `git fetch` + `checkout`, or paste
[console-user-data.sh](./console-user-data.sh) on a new instance (see [docs/BETA.md](../../docs/BETA.md)).

## After the box is up

| Step | Command / doc |
|------|----------------|
| HTTPS (WalletConnect) | [enable-https.sh](./enable-https.sh) — [BETA.md § HTTPS](../../docs/BETA.md) |
| Sage project + DAT asset | [enable-sage.sh](./enable-sage.sh) |
| Redeploy latest code | `sudo bash -c 'export DAT_POKER_REPO_REF=<branch>; bash /opt/dat-poker/deploy/aws-ec2/up.sh'` |
| NFT payouts (20× 16-player wins) | Treasury host: `pnpm dev:treasury`, NFT in treasury wallet; game `.env`: `DAT_TREASURY_PAYOUT_URL` → treasury `:4200/payout` (NFT uses `:4200/nft-payout`) |

## Verify SNG + NFT promo

```bash
curl -s "http://127.0.0.1/health" | jq .
curl -s "http://127.0.0.1/v1/lobby/mtt16-nft-promo" | jq .
curl -s "http://127.0.0.1/v1/lobby/mtt500-nft-promo" | jq .
```

After the 16-player SNG / 500 MTT split, `/health` should include
`lobby.mtt16Sng: true`, `lobby.mttFieldSize: 500`, and `lobby.mtt16FieldSize: 16`
when `DAT_POKER_STAGE=beta`.

## Tear down

```bash
aws cloudformation delete-stack --stack-name dat-poker-beta
```

Or EC2 → terminate instance and release the Elastic IP if you are done.
