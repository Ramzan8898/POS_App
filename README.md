# Geo Medical Store mobile app

An Expo / React Native mobile client for the Geo Medical Store business manager. It includes the launch and sign-in flow, dashboard, point of sale, sales, inventory, customer and supplier records, team tools, receipts, and account actions.

## Run on a phone

1. Install Node.js LTS and Expo Go on the phone.
2. Copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_URL` to the reachable API root, ending in `/api` (for example, `http://192.168.1.20:8000/api`). On a phone, use the computer's LAN IP; `localhost` points to the phone itself.
3. From this folder run:

   ```bash
   npm install
   npx expo start
   ```

4. Scan the QR code with Expo Go. Keep the phone and API server on a network that can reach each other.

For an Android development build, run `npx expo run:android` with Android Studio and its SDK installed.

## API and shared data

The app expects the existing Laravel-style REST API routes for login, products, orders, customers, employees and related business tools. The API URL can be configured with `EXPO_PUBLIC_API_URL`.

The desktop manager currently stores data in a local SQLite database and does not expose this API. A mobile installation cannot directly open the desktop app's SQLite file. Shared live data requires a server/API that both the desktop app and mobile app use, plus authentication and a deployment reachable by the devices. Until that backend exists, the mobile app and desktop app do not sync their records.

Before a production release, configure a public HTTPS API, verify each endpoint and authorization rule, and create signed Android/iOS builds with production credentials.
"# native_POS" 
