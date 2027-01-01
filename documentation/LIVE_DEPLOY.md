# Live Cloud Deployment Guide (Free Tier)

Your repository is ready at: **https://github.com/vanshgajera/SmartTextileERP**

## Step 1: Create Free MongoDB Atlas Database (2 minutes)
1. Go to https://www.mongodb.com/atlas and create a free **M0 Cluster**.
2. Create a database user & password, and under **Network Access** allow `0.0.0.0/0`.
3. Copy your connection string (`MONGO_URI`):
   ```text
   mongodb+srv://<user>:<password>@<cluster>.mongodb.net/smart_textile_erp?retryWrites=true&w=majority
   ```

## Step 2: Deploy All 3 Services on Render.com (Blueprint — 1 Click)
1. Go to https://dashboard.render.com/blueprints → **New Blueprint Instance**.
2. Select repository **`vanshgajera/SmartTextileERP`** (it automatically reads `render.yaml`!).
3. Paste these env variables when prompted:
   - **`MONGO_URI`** (for both `smart-textile-erp-backend` and `smart-textile-erp-ai`): your Atlas URI from Step 1
   - **`CORS_ORIGIN`**: your deployed frontend URL (e.g. `https://smart-textile-erp-frontend.onrender.com`)
   - **`VITE_API_URL`**: `https://<your-backend-service>.onrender.com/api`
   - **`VITE_ASSET_URL`**: `https://<your-backend-service>.onrender.com`
   - **`REDIS_URL`** *(optional)*: Upstash free Redis URL, or leave blank (graceful fallback built in!)
4. Note: On `smart-textile-erp-backend`, make sure `PYTHON_AI_URL` starts with `https://` (`https://<your-ai-service>.onrender.com`).

## Step 3: Seed Demo Data on Live DB (Optional)
Open Render **Shell** on `smart-textile-erp-backend` and run:
```bash
npm run seed
```
Or just click **Register New Factory** on your live website to create a clean private workspace with a Unique Factory ID!

## Alternative: Deploy Frontend on Vercel
- Import `vanshgajera/SmartTextileERP` at https://vercel.com/new
- **Root Directory:** `frontend`
- **Env Variables:** `VITE_API_URL` and `VITE_ASSET_URL` pointing to your Render backend URL.
- `frontend/vercel.json` is already included for React Router SPA routes!
