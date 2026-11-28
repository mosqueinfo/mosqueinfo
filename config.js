// Mosque Info settings.
// Leave the keys empty to run in DEMO mode with sample data.
// Fill them in to go live. These values are public by design (never put the
// Supabase service_role key here).
window.MF_CONFIG = {
  SUPABASE_URL: 'https://dikzppnpzwzvumekkses.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_gsV25D3rDp13wfz8hVjgWQ_1SFrdiY8', // publishable key (safe to be public)
  GOOGLE_MAPS_KEY: 'AIzaSyBRHYE84NQlgUEzQBgyDHDpRjE3rxi6i6E', // restricted to the Mosque Info site in Google Cloud
  SITE_URL: 'https://mosqueinfo.zeoez.io',   // your domain, used in share links and QR posters
  CITY_CENTER: { lat: 12.8452, lng: 77.6602 }, // Electronic City, Bengaluru
  DEFAULT_TZ: 'Asia/Kolkata', // used for mosques without their own time zone
  CONTACT_EMAIL: 'support@zeoez.io', // shown on the Privacy and Terms pages
  OPERATOR_NAME: 'zeoez', // who runs the service, shown on the Privacy and Terms pages, e.g. 'Morfosis, Bengaluru'
  GOOGLE_CLIENT_ID: '861237533844-0f59j2d76l0ogmvf5itad4vafiev9hc8.apps.googleusercontent.com', // Web client ID from Google Cloud (ends in .apps.googleusercontent.com). Public, safe to put here.
  GOOGLE_LOGIN: true, // set to true after turning on Google in Supabase > Authentication > Sign In / Providers
  // Firebase Cloud Messaging for notifications (Firebase console > Project settings > General > Web app config,
  // and Cloud Messaging > Web Push certificates > key pair). Leave empty to switch notifications off.
  FIREBASE: { apiKey: 'AIzaSyAb-9g65v8GlaKS_zcs1chjeEPfKblzmvY', authDomain: 'mosque-info.firebaseapp.com', projectId: 'mosque-info', storageBucket: 'mosque-info.firebasestorage.app', messagingSenderId: '861237533844', appId: '1:861237533844:web:9dd61acc2c0af316aa2881', vapidKey: 'BKO12UOUXcxYHjv8Qx0qSGXDzClZFD7myzL-byU5YG9n904qJpRADlrbn--cZdQanWHfDGb0GDjydW0Fc0BjO1g' }
};
