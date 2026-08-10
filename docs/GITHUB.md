# GitHub — Push SentraGuard to Your Repository

Target repository: **[SentraGuard-Raandit](https://github.com/Josaphat12-tech/SentraGuard-Raandit)**

The remote repo is currently empty. Follow these steps from your project folder.

---

## Before you push (important)

1. **Do not commit secrets.** `.env` is already in `.gitignore`. Verify:

   ```bash
   git status
   # .env should NOT appear as a tracked file
   ```

2. **Install GitHub CLI (optional but convenient):**

   ```bash
   # Ubuntu/Debian
   sudo apt install gh

   # Then authenticate once
   gh auth login
   ```

3. **Or use HTTPS + Personal Access Token** from GitHub → Settings → Developer settings → Personal access tokens.

---

## Option A — First-time push (project not yet a Git repo)

Run these commands **inside** `/home/josaphat/Projects/SentraGuard`:

```bash
# 1. Go to project root
cd /home/josaphat/Projects/SentraGuard

# 2. Initialize Git
git init

# 3. Set default branch to main (GitHub standard)
git branch -M main

# 4. Stage all files (respects .gitignore — skips .env, node_modules, etc.)
git add .

# 5. Review what will be committed
git status

# 6. Create first commit
git commit -m "$(cat <<'EOF'
Initial commit: SentraGuard AI email fraud defense platform.

Raandit Enterprise case study — FastAPI, Next.js, MLOps, Docker stack.
EOF
)"

# 7. Add GitHub remote
git remote add origin https://github.com/Josaphat12-tech/SentraGuard-Raandit.git

# 8. Push to GitHub
git push -u origin main
```

If GitHub asks for credentials:

- **Username:** your GitHub username (`Josaphat12-tech`)
- **Password:** use a **Personal Access Token** (not your GitHub password)

---

## Option B — Using SSH (recommended after setup)

```bash
cd /home/josaphat/Projects/SentraGuard

git init
git branch -M main
git add .
git commit -m "Initial commit: SentraGuard platform"

# SSH remote (requires SSH key added to GitHub)
git remote add origin git@github.com:Josaphat12-tech/SentraGuard-Raandit.git

git push -u origin main
```

Generate SSH key if needed:

```bash
ssh-keygen -t ed25519 -C "your-email@example.com"
cat ~/.ssh/id_ed25519.pub
# Copy output → GitHub → Settings → SSH and GPG keys → New SSH key
```

---

## Option C — Using GitHub CLI (`gh`)

```bash
cd /home/josaphat/Projects/SentraGuard

git init
git branch -M main
git add .
git commit -m "Initial commit: SentraGuard platform"

# Link to existing empty repo and push
gh repo set-default Josaphat12-tech/SentraGuard-Raandit
git remote add origin https://github.com/Josaphat12-tech/SentraGuard-Raandit.git
git push -u origin main
```

Or create + push in one step (only if repo did not exist):

```bash
gh repo create SentraGuard-Raandit --public --source=. --remote=origin --push
```

---

## After the first push — daily workflow

```bash
# See changes
git status
git diff

# Stage and commit
git add .
git commit -m "Describe your change"

# Push updates
git push origin main
```

## Pull latest (on another machine)

```bash
git clone https://github.com/Josaphat12-tech/SentraGuard-Raandit.git
cd SentraGuard-Raandit
cp .env.example .env
./run.sh --dev --migrate --seeds
```

---

## Verify on GitHub

After push, open:

https://github.com/Josaphat12-tech/SentraGuard-Raandit

You should see:

- `README.md`
- `docs/` folder
- `apps/api`, `apps/web`, `apps/ml`
- `infra/docker-compose.yml`
- `run.sh`

You should **not** see:

- `.env`
- `node_modules/`
- `apps/web/.next/`

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| `remote origin already exists` | `git remote set-url origin https://github.com/Josaphat12-tech/SentraGuard-Raandit.git` |
| `rejected (fetch first)` | `git pull origin main --rebase` then `git push` |
| `Permission denied` | Use PAT or SSH key; run `gh auth login` |
| Accidentally staged `.env` | `git reset HEAD .env` and confirm `.gitignore` |

---

## Related docs

- [SETUP.md](./SETUP.md) — local install
- [DEPLOYMENT.md](./DEPLOYMENT.md) — production
- [ARCHITECTURE.md](./ARCHITECTURE.md) — system design
