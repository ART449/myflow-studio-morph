# MyFlow Studio · Grabación y mezcla

## Manual de uso

Desde la raíz del repositorio, ejecuta `python api/server.py --host 127.0.0.1 --port 8774` y abre http://127.0.0.1:8774 en Chromium. Para reconstruir, usa Node 24 y ejecuta `npm ci && npm run build` dentro de `myflow-studio` antes de iniciar el servidor. En un teléfono remoto se necesita HTTPS.

1. Ponte audífonos, baja el volumen, pulsa INICIAR y autoriza cámara y micrófono. El micrófono vuelve a los audífonos en vivo.
2. Prueba el afinador con el botón de audífonos y sal del calentamiento. Desliza la barra vertical para mezclar voz natural y procesada. Si no carga el modelo de manos, siguen disponibles los controles táctiles.
3. Para acompañamiento generado, inicia por separado el servicio MusicGen del repositorio en el puerto 7071. Abre el tambor, describe la pista, genera y pulsa Probar. Ajusta el volumen y cierra el panel. Sin ese servicio puedes grabar voz.
4. Pulsa REC, canta, vuelve a pulsar y espera la vista previa. Detén el beat antes de escuchar el clip si sigue en bucle. Guarda video o WAV. Para aplicar EQ o recorte usa Editar audio, Procesar y Exportar WAV. Guarda tu toma antes de iniciar otra.

## Arquitectura

```mermaid
flowchart TD
  M[Micrófono] --> G[Puerta de ruido]
  G --> D[Voz natural]
  G --> H[Afinación y armonías]
  D --> F[Mezcla vocal]
  H --> F
  B[Beat] --> V[Volumen]
  F --> A[Audífonos]
  V --> A
  F --> R[Mezcla grabada]
  V --> R
  R --> C[Video con cámara]
  R --> W[Audio y editor WAV]
```

## Manifiesto y alcance

Base ab5521b0fa38a8a64f9c7432a1fa3e4b53d66ceb. React y Web Audio en el navegador, API Python sin cambios. La grabación espera ambos eventos de cierre. Se usa el formato que admita MediaRecorder. El archivo conserva el encuadre de la cámara. No se garantiza un recorte vertical. El control gestual requiere descargar recursos externos. No se incluyeron pesos ni grabaciones personales.

## Evidencia del 24 de diciembre de 2026

Chromium en ventana 390 × 844. Se bloqueó HTTPS externo para simular MediaPipe inaccesible. Cámara simulada, micrófono sintético de 220 Hz y servicio de prueba de 733 Hz conectado a la API Python real. Magnitud media en ventanas de 100 ms del primer canal del WAV, sin unidades. Los tamaños varían con la duración.

| Toma | 220 Hz | 733 Hz | WAV bytes | Video bytes |
|---|---:|---:|---:|---:|
| Beat activo | 0.14081 | 0.18230 | 338728 | 131085 |
| Beat detenido | 0.11961 | 0.00093 | 359896 | 144971 |

Pasaron la lectura A3, cambio de mezcla, calentamiento, dos ciclos de REC, descarga de ambos formatos, procesamiento y exportación WAV. Se midió el audio de los WAV. En video se verificó la descarga y tamaño. Pendientes de prueba física en Android, reconocimiento de manos, latencia, calidad vocal y generación MusicGen real.

## Reproducción de QA

Desde myflow-studio, en Linux con Python 3 y Node 24, ejecuta lo siguiente. El script inicia dos servidores locales temporales. Usa los puertos 17071 y 8775. Para un Chromium instalado puedes definir CHROMIUM con la ruta del ejecutable y omitir la instalación del navegador.

```sh
npm ci
npm run build
node_modules/.bin/oxlint src qa
node qa/pitch.mjs
npm install --no-save --package-lock=false playwright@1.62.1
npx playwright install chromium
bash qa/run.sh
```

La prueba de frecuencias cubre silencio y cinco tonos a dos tasas de muestreo con tolerancia de 0.5 Hz. Para revertir, vuelve a la revisión base y reconstruye dist.
