# Last Planner Beyond Spaces

Seguimiento de compromisos semanales, restricciones y lookahead. Funciona sin internet y se sincroniza entre el teléfono (Android) y la computadora (Windows) con una cuenta de Firebase.

- `www/index.html`: la app completa (una sola página).
- `www/seed.json`: datos iniciales; solo se usan para la primera carga si la nube está vacía.
- `cloud/cloud.js`: inicio de sesión y sincronización con Firebase (se empaqueta al compilar).
- `electron/main.js`: ventana de escritorio para Windows.
- `.github/workflows/build-apk.yml`: compila el `.apk` y el instalador de Windows y los publica en **Releases**.

## Instalar
- **Android:** descarga `LastPlanner.apk` desde Releases e instálalo (encima de la versión anterior se conservan los datos).
- **Windows:** descarga `LastPlanner-Setup.exe` desde Releases y ejecútalo. Si Windows avisa "protegió su PC", toca **Más información → Ejecutar de todas formas**.

## Primera vez
1. Abre la app en el teléfono e inicia sesión. Si la nube está vacía, toca **Subir datos de este aparato**.
2. Instala la app en Windows e inicia sesión con la misma cuenta: descarga los mismos datos.

## Reglas de Firestore
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```
