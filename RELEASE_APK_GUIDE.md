# Legend Turf Tournament — How to Build & Release the Android APK

This guide shows you **3 easy ways** to build, sign, and release your **Legend Turf** Android APK — including a **zero-Android-Studio cloud build** via GitHub Actions!

---

## Step 1: Deploy the Live Backend (Required for Real-Time Updates to ALL Phones)

So that every player & spectator phone receives **instant ball-by-ball updates** over 4G/5G/Wi-Fi, host the backend online (free tier works great for tournaments!):

### Option A: One-Click Deploy on Render (Recommended — Free)
1. Push `e:\cricscore` to a GitHub repository.
2. Go to [https://render.com](https://render.com) → **New** → **Blueprint** → select your GitHub repo.
3. Render automatically reads `render.yaml`, builds both backend + web scoreboard, and gives you a live HTTPS URL like:
   ```
   https://legend-turf-cricscore.onrender.com
   ```
4. Change `SCORER_PIN` in Render Environment Variables from `1234` to your private organizer PIN.

> **Note:** On Render Free Tier, the server serves both the live API **and** the installable Web/PWA scoreboard. For persistent tournament data across restarts, upgrade to a Render Starter disk or mount `/data`.

### Option B: Local Turf Wi-Fi Server (No Internet Required)
1. Connect organizer laptop & all scorer/spectator phones to the same Wi-Fi hotspot/router.
2. Run on the laptop:
   ```powershell
   npm --prefix app run build
   npm --prefix backend start
   ```
3. Find the laptop's IP using `ipconfig` (e.g. `192.168.1.10`).
4. Everyone opens `http://192.168.1.10:4000` in Chrome or enters that URL in the **Legend Turf APK → Admin → Live Server Connection**.

---

## Step 2: Build the Android APK

### Method 1: Automatic Cloud APK Build via GitHub Actions (No Android Studio Needed!)
1. Push this project to GitHub.
2. Open your repo on GitHub → **Actions** tab → **Build Legend Turf Android APK**.
3. Click **Run workflow** (optionally paste your live Render URL in `api_url`).
4. Wait ~4 minutes for the green checkmark.
5. Scroll to **Artifacts** → download **`legend-turf-debug-apk`** (unzip it to get `app-debug.apk`).
6. Share `app-debug.apk` directly on WhatsApp, Telegram, or Google Drive and install on any Android phone!

### Method 2: Build Locally on Windows (With Android Studio)
1. Install **Android Studio** (includes Java JDK + Android SDK).
2. Open PowerShell inside `e:\cricscore\app`:
   ```powershell
   # Optional: bake your live backend URL directly into the APK
   $env:VITE_API_URL="https://legend-turf-cricscore.onrender.com"

   npm install
   npm run build
   npx cap add android
   npx --yes @capacitor/assets generate --android
   npx cap sync android
   npx cap open android
   ```
3. In Android Studio:
   - Wait for Gradle sync to finish.
   - To test quickly: **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
   - Your APK is saved at:
     `e:\cricscore\app\android\app\build\outputs\apk\debug\app-debug.apk`

---

## Step 3: Create a Signed Release APK (For Public Sharing & Updates)

A **signed release APK** is smaller, faster, doesn't show debug warnings, and lets users install future updates directly over the old version without uninstalling.

### 3A. Generate Your Signing Keystore (Do This Once & Back It Up!)
In PowerShell or Terminal (requires Java `keytool`, included with Android Studio / JDK):
```powershell
keytool -genkey -v -keystore legend-turf-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias legendturf
```
> **IMPORTANT:** Keep `legend-turf-release.jks` and your passwords completely safe and never commit the `.jks` file to GitHub.

### 3B. Sign & Export Release APK in Android Studio
1. Open `e:\cricscore\app\android` in Android Studio.
2. Go to **Build → Generate Signed App Bundle / APK...**
3. Choose **APK** (for direct WhatsApp/website download) or **Android App Bundle (.aab)** (for Google Play Store).
4. Select `legend-turf-release.jks`, enter keystore password, alias `legendturf`, and key password.
5. Select **release** build variant → click **Create**.
6. Your signed release APK is generated at:
   ```
   e:\cricscore\app\android\app\release\app-release.apk
   ```

### 3C. Automated Signed Release APK on GitHub Actions
Add these 4 repository secrets in **GitHub Repo → Settings → Secrets and variables → Actions**:
| Secret Name | Value |
|---|---|
| `KEYSTORE_BASE64` | Base64 string of `legend-turf-release.jks` (`[Convert]::ToBase64String([IO.File]::ReadAllBytes("legend-turf-release.jks"))`) |
| `KEYSTORE_PASSWORD` | Your keystore password |
| `KEY_ALIAS` | `legendturf` |
| `KEY_PASSWORD` | Your key password |

Every time you push to `main`, GitHub Actions automatically outputs a signed **`legend-turf-release-apk`**!

---

## Step 4: How to Release & Distribute the APK

1. **Direct Tournament Distribution (Fastest — Free):**
   - Upload `app-release.apk` to **GitHub Releases**, **Google Drive**, or **WhatsApp group**.
   - Players tap the APK → allow **"Install from unknown sources"** → open **Legend Turf**.
2. **Instant PWA Install (Works on iPhone + Android too!):**
   - Share your live HTTPS URL (e.g. `https://legend-turf-cricscore.onrender.com`).
   - On Android Chrome: tap **⋮ → Add to Home screen / Install app**.
   - On iPhone Safari: tap **Share → Add to Home Screen**.
3. **Google Play Store (Optional Official Release):**
   - Register a Google Play Console developer account (\$25 one-time).
   - Export **`app-release.aab`** (Android App Bundle) from Android Studio.
   - Upload under **Production** (or **Closed Testing** for instant tournament testing), add your **Legend Turf Tournament** icon, screenshots, and privacy policy URL, then submit for review.

---

## Versioning Checklist Before Every Update
In `app/android/app/build.gradle`, bump both values for each new APK release:
```gradle
defaultConfig {
    applicationId "com.legendturf.cricscore"
    versionCode 2      // increase by 1 every release (1, 2, 3...)
    versionName "1.1"  // user-visible version
}
```
