# Launch Guide — Utkarshh Abhinaya

This guide gets **Utkarshh Abhinaya** live on the internet with a shareable Android APK for every club member (no demo accounts in production).

---

## 1. Push the Project to GitHub

From `D:\Projects\Utkarsh`:

```powershell
git init
git add .
git commit -m "Initial launch: Utkarshh Abhinaya"
# Create a private/public repo on GitHub, then:
git remote add origin https://github.com/<your-username>/utkarshh-abhinaya.git
git branch -M main
git push -u origin main
```

---

## 2. Deploy the Backend (Railway or Render)

### Option A — Render (Blueprints via `render.yaml`)
1. Go to [render.com](https://render.com) → **New** → **Blueprint**.
2. Connect your GitHub repo (`utkarshh-abhinaya`). Render detects [render.yaml](render.yaml) and [Dockerfile](Dockerfile) automatically.
3. Set the **`HEAD_EMAILS`** environment variable to your real Head email(s), comma-separated:
   ```text
   president@college.edu,secretary@college.edu
   ```
4. Click **Apply**. On boot, `scripts/start-prod.mjs` automatically:
   - pushes the Prisma schema to the persistent `/data/prod.db` SQLite volume,
   - creates a default practice area with **zero demo accounts**,
   - exposes `GET /api/health` for health checks.
5. Copy your live HTTPS URL (e.g. `https://utkarshh-abhinaya-api.onrender.com`).

### Option B — Railway
1. Go to [railway.app](https://railway.app) → **New Project** → **Deploy from GitHub repo**.
2. Railway automatically builds using [Dockerfile](Dockerfile).
3. Add a **Volume** mounted at `/data`.
4. Add environment variables:
   - `NODE_ENV=production`
   - `DATABASE_URL=file:/data/prod.db`
   - `AUTH_SECRET=<random-long-string>`
   - `HEAD_EMAILS=president@college.edu,secretary@college.edu`
5. Generate a public domain under **Settings → Networking** (e.g. `https://utkarshh-api.up.railway.app`).

---

## 3. First Login & Pin Your Rehearsal Hall

1. Open your live HTTPS URL in a browser (or in the app).
2. Register using an email listed in **`HEAD_EMAILS`** — you are automatically granted Head access (no invite code or Head Login button is shown to anyone else).
3. Open **Area Map**, tap **Pin to My Current GPS** (or click your college auditorium on the map), set the radius, and tap **Save Area**.

---

## 4. Build the Shareable Android APK

Replace the URL with your live Railway/Render HTTPS URL:

```powershell
cd "D:\Projects\Utkarsh\mobile"
flutter build apk --release --dart-define=API_BASE_URL=https://YOUR-LIVE-APP-URL
```

Your ready-to-share APK is created at:

```text
D:\Projects\Utkarsh\mobile\build\app\outputs\flutter-apk\app-release.apk
```

Share `app-release.apk` with your club members (via Google Drive, WhatsApp group, or GitHub Releases). Anyone can install it, register with their role (`Set`, `Property`, `Costume`, `Makeup`, `Instruments`, `Social Media`), and immediately get their unique QR pass!

*(Optional)* For a permanent release keystore for Google Play, generate a keystore with `keytool` and update `signingConfigs` in `mobile/android/app/build.gradle.kts`.
