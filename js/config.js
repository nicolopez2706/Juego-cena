/* ============================================================
   CONFIGURACIÓN DEL JUEGO  ·  Cena de Fin de Año SERVELEC
   ============================================================
   1) ADMIN_PIN: clave para entrar al panel de la tablet (admin.html).
   2) FIREBASE: pegá acá los datos de tu proyecto (ver README.md).
      Mientras databaseURL esté vacío, la app funciona en "modo local"
      (sirve para probar en un mismo navegador, NO conecta celulares).
   ============================================================ */
window.CENA_CONFIG = {
  TITULO: "Cena de Fin de Año",
  EMPRESA: "SERVELEC",
  ADMIN_PIN: "1111",

  FIREBASE: {
    apiKey: "",
    authDomain: "",
    databaseURL: "",   // ej: "https://servelec-cena-default-rtdb.firebaseio.com"
    projectId: "",
    appId: ""
  }
};
