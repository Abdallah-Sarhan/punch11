importScripts("https://www.gstatic.com/firebasejs/10.13.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.13.0/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyCeZCm2sp1ARJ59CSWKoH4ekT64Afg9PU8",
  authDomain: "punch-remember.firebaseapp.com",
  projectId: "punch-remember",
  storageBucket: "punch-remember.firebasestorage.app",
  messagingSenderId: "801078193637",
  appId: "1:801078193637:web:9539a4ab3619435cdd930c",
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title || "Shiftly";
  const options = {
    body: payload.notification?.body || "",
    icon: "/icon-192.png",
  };
  self.registration.showNotification(title, options);
});
