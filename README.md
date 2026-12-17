# ProDev Hub

Aplicación móvil de ProDev Hub desarrollada con **Next.js, React y Capacitor**, con soporte para Android.

## Requisitos
- Node.js 20 o superior.
- npm.
- Android Studio y Android SDK para compilar Android.
- JDK compatible con la versión de Gradle del proyecto.

## Instalación
```bash
npm install
```

## Desarrollo web
```bash
npm run dev
```

La aplicación utiliza la API de ProDev Hub: `https://hub.prodev.cl/api/v1`

## Compilación
Generar la versión estática:
```bash
npm run build
```

Sincronizar los recursos y plugins con Android:
```bash
npx cap sync android
```

Abrir el proyecto en Android Studio:
```bash
npx cap open android
```

Compilar un APK de depuración desde la carpeta `android`:
```powershell
.\gradlew assembleDebug
```

## Configuración Android
- **Nombre:** ProDev Hub
- **Application ID:** `cl.prodev.hubmobile`
- **Framework nativo:** Capacitor
- **Directorio web:** `out`

## Notas
Los recursos web y archivos de configuración generados por Capacitor no se versionan. Se regeneran mediante `npx cap sync android`.

Las credenciales de firma y otros secretos de producción deben mantenerse fuera del repositorio.

