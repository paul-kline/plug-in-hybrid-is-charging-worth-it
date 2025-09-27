// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  devtools: { enabled: true },

  modules: ["vuetify-nuxt-module"],

  vuetify: {
    // Vuetify options go directly here
    vuetifyOptions: {
      theme: {
        defaultTheme: "dark",
        themes: {
          light: {
            dark: false,
            colors: {
              primary: "#1976D2",
              secondary: "#424242",
              accent: "#82B1FF",
            },
          },
          dark: {
            dark: true,
            colors: {
              primary: "#2196F3",
              secondary: "#424242",
              accent: "#FF4081",
            },
          },
        },
      },
    },
  },
});
