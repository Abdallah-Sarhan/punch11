import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.lovable.shiftly",
  appName: "Shiftly",
  webDir: "dist/client",
  server: {
    // Native shell loads the published web app so updates ship without store releases.
    url: "https://punch11.lovable.app",
    cleartext: false,
  },
  plugins: {
    LocalNotifications: {
      smallIcon: "ic_stat_icon",
      iconColor: "#0d9488",
    },
  },
};

export default config;
