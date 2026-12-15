# Ella Bennison Tutoring: website and admin

- `index.html`: the public website. The private admin also lives in this file, at **yoursite/#admin**.
- `api/`: Vercel serverless functions (sign-in, your data, website enquiries).
- `package.json`: tells Vercel the functions use ES modules. No packages to install.

## One-time setup on Vercel (about 10 minutes)

1. **Upload the files.** Put `index.html`, `package.json` and the whole `api` folder in your project's repo (or drag the folder into Vercel), at the top level.
2. **Add a database.** In your Vercel project, go to **Storage**, then **Create Database** (or the Marketplace), choose **Upstash Redis**, and connect it to this project. The free tier is plenty. This adds the `KV_REST_API_URL` and `KV_REST_API_TOKEN` environment variables for you.
3. **Add two environment variables.** Go to **Settings**, then **Environment Variables**, and add:
   - `ADMIN_PASSWORD`: the password you'll use to sign in. Make it long.
   - `SESSION_SECRET`: any long random string, for example a random 40-character string from a password manager. Don't reuse your password.
4. **Redeploy.** Go to **Deployments**, open the menu on the latest deployment, and choose **Redeploy** so it picks up the new variables.
5. **Sign in.** Go to `https://your-site/#admin` and enter your password. You stay signed in for 30 days on that device.
6. **Activate email alerts (once).** Send yourself a test enquiry from the website's contact form. FormSubmit will email ellaabennison@gmail.com an activation link. Click it.

## How it works

- Website enquiries are saved straight into **Admin → Enquiries**, and are also emailed to you through FormSubmit.
- Everything else (students, lessons, payments, expenses, setup) is saved to your Upstash database whenever you make a change, and syncs across devices.
- A safety copy of your data is kept for each day you make changes, for 60 days. You can also download your own backup in **Admin → Setup**.
- Sign-in attempts are rate-limited, and the session cookie is HttpOnly, Secure and SameSite=Strict.

## Data protection

You're storing personal details of students and parents, so you count as a data controller. Only keep what you need, keep the admin password private, and check whether you need to pay the ICO data protection fee.
