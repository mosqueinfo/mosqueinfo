// Mosque Info settings.
// Leave the keys empty to run in DEMO mode with sample data.
// Fill them in to go live. These values are public by design (never put the
// Supabase service_role key here).
window.MF_CONFIG = {
  SUPABASE_URL: 'https://rpvayzpdjfcpnmpsxpbk.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_1FtVV5P0VrvgJtk8nWxw2Q_HUkeojwn', // publishable key (safe to be public)
  GOOGLE_MAPS_KEY: 'AIzaSyBRHYE84NQlgUEzQBgyDHDpRjE3rxi6i6E', // restricted to the Mosque Info site in Google Cloud
  SITE_URL: 'https://mosqueinfo.in',   // your domain, used in share links and QR posters
  CITY_CENTER: { lat: 12.8452, lng: 77.6602 }, // Electronic City, Bengaluru
  DEFAULT_TZ: 'Asia/Kolkata', // used for mosques without their own time zone
  CONTACT_EMAIL: '', // shown on the Privacy and Terms pages, e.g. 'support@mosqueinfo.in'
  OPERATOR_NAME: '', // who runs the service, shown on the Privacy and Terms pages, e.g. 'Morfosis, Bengaluru'
  // Firebase Cloud Messaging for notifications (Firebase console > Project settings > General > Web app config,
  // and Cloud Messaging > Web Push certificates > key pair). Leave empty to switch notifications off.
  FIREBASE: { apiKey: '', authDomain: '', projectId: '', messagingSenderId: '', appId: '', vapidKey: '' }
};
